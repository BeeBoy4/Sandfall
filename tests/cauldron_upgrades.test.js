import { test, expect } from 'vitest';
import { FUEL } from '../src/config.js';
import { newCauldron, cauldronStats, pourIn, stirTick, autoStirTick, takeFuel, cauldronHint, cauldronToSave, cauldronFromSave, syncCauldron, isComplete, phase, missing } from '../src/game/cauldron.js';
import { newUpgrades, statsFor, sanitizeUpgrades } from '../src/game/upgrades.js';
import { SHOP_ITEMS, buyItem, itemState, shopItem } from '../src/game/shop.js';
import { serialize, deserialize } from '../src/game/save.js';
import { Heightfield } from '../src/world/heightfield.js';
import { spawnState } from '../src/player/controller.js';
import { newPump } from '../src/game/pump.js';

const rich = () => { const up = Object.assign(newUpgrades(), { bank: 1000 }); up.shop.pump = 3; return { up, w: { money: 100000 } }; }; // the cauldron stands (and its shop section shows) only with the motor pump
const src = () => ({ sand: { sack: 999 }, sandKey: 'sack', surv: { mugSips: 99 }, pail: { sips: 0 }, pump: { sack: 999 }, seaFrom: 'pump' });
const cs = (o) => cauldronStats(o);

test('base stats are the old fixed recipe', () => {
  expect(cs()).toMatchObject({ batch: 10, recipe: { sand: 5, drink: 1, sea: 5 }, canMax: 10, auto: false, scale: 1 });
  expect(statsFor(newUpgrades()).cauldron).toEqual(cs());
});
test('Pot size 10 -> 20 -> 40 -> 80, drink and sea scale with it, sand per 10 stays', () => {
  expect(cs({ size: 1 })).toMatchObject({ batch: 20, recipe: { sand: 10, drink: 2, sea: 10 }, scale: 1.15 });
  expect(cs({ size: 2 })).toMatchObject({ batch: 40, recipe: { sand: 20, drink: 4, sea: 20 }, scale: 1.3 });
  expect(cs({ size: 3 })).toMatchObject({ batch: 80, recipe: { sand: 40, drink: 8, sea: 40 }, scale: 1.45 });
});
test('Recipe 5 -> 4 -> 3 -> 2 sand and sea per 10 fuel, drink 1 -> .75 -> .5 -> .5 (batch = per10 x batch/10, water in whole sips, at least 1)', () => {
  expect([0, 1, 2, 3].map((r) => cs({ recipe: r }).recipe.sand)).toEqual([5, 4, 3, 2]);
  expect([0, 1, 2, 3].map((r) => cs({ recipe: r }).recipe.sea)).toEqual([5, 4, 3, 2]);
  expect([0, 1, 2, 3].map((r) => cs({ recipe: r }).recipe.drink)).toEqual([1, 1, 1, 1]); // a 10-fuel batch never needs less than one sip
  expect([0, 1, 2, 3].map((r) => cs({ recipe: r, size: 3 }).recipe.drink)).toEqual([8, 6, 4, 4]);
  expect([0, 1, 2, 3].map((r) => cs({ recipe: r, size: 1 }).recipe.drink)).toEqual([2, 2, 1, 1]);
  for (const r of [0, 1, 2, 3]) for (const s of [0, 1, 2, 3]) { const { drink, sea } = cs({ recipe: r, size: s }).recipe; expect([Number.isInteger(drink), Number.isInteger(sea), drink >= 1, sea >= 1]).toEqual([true, true, true, true]); }
  expect(cs({ recipe: 3, size: 3 }).recipe).toEqual({ sand: 16, drink: 4, sea: 16 });
  expect(cs({ recipe: 2, size: 1 }).recipe).toEqual({ sand: 6, drink: 1, sea: 6 });
});
test('Fuel can 10 -> 20 -> 40 -> 80, and the can caps there', () => {
  expect([0, 1, 2, 3].map((c) => cs({ can: c }).canMax)).toEqual([10, 20, 40, 80]);
  const k = cs({ size: 3, can: 2 }), c = newCauldron(); c.fuel = 80; c.can = 30;
  expect(takeFuel(c, k)).toEqual({ ok: true, taken: 10 }); expect(c.can).toBe(40); expect(c.fuel).toBe(70);
  expect(takeFuel(c, k)).toMatchObject({ ok: false, reason: 'full' });
  expect(takeFuel(Object.assign(newCauldron(), { fuel: 80 }), cs({ size: 3, can: 3 })).taken).toBe(80);
});
test('a bigger pot stirs a full batch of its own size in the same 3 s', () => {
  const k = cs({ size: 2 }), c = newCauldron(); pourIn(c, src(), k);
  expect(c).toMatchObject({ sand: 20, drink: 4, sea: 20 }); expect(stirTick(c, 3, k)).toBe(true); expect(c.fuel).toBe(40);
});
test('self-stirring paddle: stirs by itself once complete, 3 s, nothing when incomplete or without the paddle', () => {
  const k = cs({ stir: 1 }), c = newCauldron();
  expect(autoStirTick(c, 5, k)).toEqual({ active: false, done: false }); expect(c.stir).toBe(0); // empty pot
  pourIn(c, { ...src(), sand: { sack: 2 } }, k); expect(autoStirTick(c, 5, k).active).toBe(false); expect(c.stir).toBe(0); // missing things
  pourIn(c, src(), k);
  expect(autoStirTick(c, 5, cs()).active).toBe(false); expect(c.stir).toBe(0); // no paddle: nothing
  expect(autoStirTick(c, 1, k)).toEqual({ active: true, done: false }); expect(c.stir).toBeCloseTo(1 / 3);
  expect(autoStirTick(c, 1.5, k).done).toBe(false);
  expect(autoStirTick(c, 0.6, k)).toEqual({ active: true, done: true }); expect(c.fuel).toBe(10); expect(phase(c, k)).toBe('done');
  expect(autoStirTick(c, 9, k).active).toBe(false); // fuel waits: busy
});
test('partial batch is kept across a size upgrade; the pot just asks for more', () => {
  const c = newCauldron(); pourIn(c, { ...src(), sand: { sack: 5 }, surv: { mugSips: 1 }, pump: { sack: 5 } }); // complete at size 0
  stirTick(c, 1); expect(c.stir).toBeGreaterThan(0);
  const k = cs({ size: 1 }); syncCauldron(c, k);
  expect(c).toMatchObject({ sand: 5, drink: 1, sea: 5, stir: 0 }); expect(isComplete(c, k)).toBe(false); expect(missing(c, k)).toEqual({ sand: 5, drink: 1, sea: 5 });
  pourIn(c, src(), k); expect(c).toMatchObject({ sand: 10, drink: 2, sea: 10 });
  // finished fuel is untouched by a recipe change
  const d = newCauldron(); d.fuel = 10; d.can = 4; syncCauldron(d, cs({ size: 3, can: 3 })); expect(d).toMatchObject({ fuel: 10, can: 4 });
});
test('the recipe cards show the per-10 numbers', () => {
  expect(['recipe1', 'recipe2', 'recipe3'].map((id) => shopItem(id).stat)).toEqual(['per 10: sand 4 · sea 4 · drink 0.75', 'per 10: sand 3 · sea 3 · drink 0.5', 'per 10: sand 2 · sea 2 · drink 0.5']);
});
test('a saved pot is clamped to the better recipe (less water, whole sips)', () => {
  const k = cs({ size: 2, recipe: 3 });
  expect(cauldronFromSave({ sand: 99, drink: 4, sea: 20, stir: 0.5 }, k)).toMatchObject({ sand: 8, drink: 2, sea: 8, stir: 0.5 });
  expect(cauldronFromSave({ drink: 1, sea: -3, sand: 'x' }, k)).toMatchObject({ drink: 1, sea: 0, sand: 0 });
});
test('prompts show the new numbers', () => {
  const k = cs({ size: 2, recipe: 3 }), c = newCauldron(); pourIn(c, { ...src(), sand: { sack: 2 }, surv: { mugSips: 0 }, seaFrom: null }, k);
  expect(cauldronHint(c, true, false, k)).toBe('F — add sand 2/8 · water 0/2 · sea 0/8');
  c.fuel = 40; expect(cauldronHint(c, false, false, cs({ size: 2, can: 2 }))).toBe('E — fill the can (0/40) · fuel ready 40');
  expect(cauldronHint(Object.assign(newCauldron(), { sand: 8, drink: 2, sea: 8 }), false, true, k)).toBe('Stirring… 0%');
});

test('shop: ids, prices (coins and sand), order, both deducted', () => {
  const price = (id) => { const i = shopItem(id); return [i.price, i.sand]; };
  expect(['pot1', 'pot2', 'pot3'].map(price)).toEqual([[150, 20], [400, 50], [1000, 100]]);
  expect(['recipe1', 'recipe2', 'recipe3'].map(price)).toEqual([[120, 15], [300, 40], [700, 80]]);
  expect(['can1', 'can2', 'can3'].map(price)).toEqual([[80, 10], [200, 30], [500, 60]]);
  expect(price('paddle1')).toEqual([250, 40]);
  expect(SHOP_ITEMS.filter((i) => i.group === 'cauldron').length).toBe(10);
  const { up, w } = rich();
  expect(buyItem(up, w, 'pot2')).toEqual({ ok: false, reason: 'locked' }); // needs the step before on its own ladder
  expect(buyItem(up, w, 'can1')).toEqual({ ok: true }); // ladders are independent
  expect(up.shop.cauldron).toEqual({ size: 0, recipe: 0, can: 1, stir: 0 }); expect(w.money).toBe(100000 - 80); expect(up.bank).toBe(990);
  expect(buyItem(up, w, 'can1')).toMatchObject({ reason: 'owned' });
  for (const id of ['pot1', 'pot2', 'pot3', 'recipe1', 'recipe2', 'recipe3', 'can2', 'can3', 'paddle1']) expect(buyItem(up, w, id).ok).toBe(true);
  expect(up.shop.cauldron).toEqual({ size: 3, recipe: 3, can: 3, stir: 1 });
  expect(w.money).toBe(100000 - (150 + 400 + 1000 + 120 + 300 + 700 + 80 + 200 + 500 + 250)); expect(up.bank).toBe(1000 - (20 + 50 + 100 + 15 + 40 + 80 + 10 + 30 + 60 + 40));
  expect(up.shop.furnace).toEqual({ size: 0, speed: 0, money: 0, reserve: 0 }); // not mixed up with the furnace's 'size'
  expect(statsFor(up).cauldron).toMatchObject({ batch: 80, canMax: 80, auto: true, recipe: { sand: 16, drink: 4, sea: 16 } });
});
test('shop: either coins or sand short means poor, and nothing is taken', () => {
  const up = newUpgrades(), w = { money: 1000 }; up.shop.pump = 3;
  up.bank = 5; expect(itemState(up, w.money, shopItem('can1'))).toBe('poor'); expect(buyItem(up, w, 'can1')).toMatchObject({ ok: false, reason: 'poor' }); expect(w.money).toBe(1000); expect(up.bank).toBe(5);
  up.bank = 50; w.money = 79; expect(buyItem(up, w, 'can1').reason).toBe('poor');
  w.money = 80; up.bank = 10; expect(buyItem(up, w, 'can1').ok).toBe(true); expect(up.bank).toBe(0);
});

test('save round trip, clamping and old saves', () => {
  const hf = new Heightfield(), up = newUpgrades(); up.shop.cauldron = { size: 2, recipe: 1, can: 3, stir: 1 };
  const k = statsFor(up).cauldron, c = newCauldron(); pourIn(c, src(), k); stirTick(c, 1, k); c.can = 55;
  const str = serialize({ heightfield: hf, player: spawnState(hf), sand: { pile: 1, carried: 0 }, surv: { water: 50, mugSips: 3 }, upgrades: up, wallet: { money: 1 }, pump: newPump(), cauldron: c });
  const l = deserialize(str, new Heightfield());
  expect(l.upgrades.shop.cauldron).toEqual({ size: 2, recipe: 1, can: 3, stir: 1 });
  expect(l.cauldron).toMatchObject({ sand: 16, drink: 3, sea: 16, can: 55 }); expect(l.cauldron.stir).toBeCloseTo(1 / 3, 3);
  const old = JSON.parse(str); delete old.upgrades.shop.cauldron;
  expect(deserialize(JSON.stringify(old), new Heightfield()).upgrades.shop.cauldron).toEqual({ size: 0, recipe: 0, can: 0, stir: 0 });
  expect(sanitizeUpgrades({ shop: { cauldron: { size: 99, recipe: -2, can: 1.5, stir: 5, bogus: 3 } } }).shop.cauldron).toEqual({ size: 3, recipe: 0, can: 0, stir: 1 });
  expect(sanitizeUpgrades({ shop: { cauldron: 'x' } }).shop.cauldron).toEqual({ size: 0, recipe: 0, can: 0, stir: 0 });
  // an over-full saved pot / can is clamped to what the owned upgrades allow
  expect(cauldronFromSave({ sand: 50, drink: 50, sea: 50, fuel: 0, can: 500 }, cs({ size: 1, can: 1 }))).toMatchObject({ sand: 10, drink: 2, sea: 10, can: 20 });
  expect(FUEL.upgrades.size.length).toBe(3);
});
