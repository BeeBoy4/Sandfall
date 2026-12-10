import { test, expect } from 'vitest';
import { FUEL, PUMP_FUEL } from '../src/config.js';
import { newCauldron, missing, isComplete, phase, pourPlan, pourBlock, pourIn, stirBlock, stirTick, takeBlock, takeFuel, fuelPumpFromCauldron, cauldronHint, cauldronToSave, cauldronFromSave } from '../src/game/cauldron.js';
import { newPump, setPumpStep, addFuel, pumpTick } from '../src/game/pump.js';
import { serialize, deserialize } from '../src/game/save.js';
import { Heightfield } from '../src/world/heightfield.js';
import { spawnState } from '../src/player/controller.js';
import { newUpgrades } from '../src/game/upgrades.js';
import { makeWall } from '../src/game/wall.js';

const src = (o = {}) => ({ sand: { carried: 3, sack: 9 }, sandKey: 'sack', surv: { mugSips: 4 }, pail: { sips: 4 }, pump: { sack: 12 }, seaFrom: 'pump', ...o });
const full = () => { const c = newCauldron(); pourIn(c, src({ sand: { sack: 50 }, surv: { mugSips: 5 }, pump: { sack: 50 } })); return c; };

test('the recipe in config: 5 sand + 1 drink + 5 sea = 10 fuel, 3 s stir, can of 10', () => {
  expect(FUEL.recipe).toEqual({ sand: 5, drink: 1, sea: 5 }); expect(FUEL.batch).toBe(10); expect(FUEL.stirTime).toBe(3); expect(FUEL.canMax).toBe(10);
});

test('F takes only what is missing, from the right sources', () => {
  const c = newCauldron(), s = src();
  const r = pourIn(c, s);
  expect(r.ok).toBe(true); expect(r.added).toEqual({ sand: 5, drink: 1, sea: 5 });
  expect(s.sand).toEqual({ carried: 3, sack: 4 }); expect(s.surv.mugSips).toBe(3); expect(s.pump.sack).toBe(7); expect(s.pail.sips).toBe(4); // sack sand, pump sack, not the scoop or the tool's load
  expect(isComplete(c)).toBe(true); expect(phase(c)).toBe('ready');
  expect(pourIn(c, s)).toMatchObject({ ok: false, reason: 'complete' }); expect(s.sand.sack).toBe(4); // nothing more goes in
});
test('partial adds: what you have, nothing extra, the rest later', () => {
  const c = newCauldron(), s = src({ sand: { sack: 2 }, surv: { mugSips: 0 }, seaFrom: 'pail', pail: { sips: 4 } });
  expect(pourIn(c, s).added).toEqual({ sand: 2, drink: 0, sea: 4 }); expect(s.sand.sack).toBe(0); expect(s.pail.sips).toBe(0);
  expect(missing(c)).toEqual({ sand: 3, drink: 1, sea: 1 }); expect(phase(c)).toBe('filling');
  const s2 = src({ sand: { sack: 20 }, surv: { mugSips: 0.5 }, seaFrom: 'pail', pail: { sips: 4 } });
  expect(pourIn(c, s2).added).toEqual({ sand: 3, drink: 0.5, sea: 1 }); expect(s2.sand.sack).toBe(17); expect(s2.surv.mugSips).toBe(0); expect(s2.pail.sips).toBe(3);
  expect(missing(c).drink).toBeCloseTo(0.5);
  expect(pourIn(newCauldron(), src({ sand: { sack: 0 }, surv: { mugSips: 0 }, seaFrom: null }))).toMatchObject({ ok: false, reason: 'empty' });
});
test('sand comes from the pool you name (the tool pool too); no sea source means no seawater', () => {
  const c = newCauldron(), s = src({ sandKey: 'carried', seaFrom: null });
  expect(pourIn(c, s).added).toEqual({ sand: 3, drink: 1, sea: 0 }); expect(s.sand).toEqual({ carried: 0, sack: 9 }); expect(s.pump.sack).toBe(12); expect(s.pail.sips).toBe(4);
  expect(pourPlan(c, { sand: 99, drink: 99, sea: 99 })).toEqual({ sand: 2, drink: 0, sea: 5 });
});

test('stirring needs a complete batch; 3 s of it makes 10 fuel and empties the ingredients', () => {
  const c = newCauldron(); pourIn(c, src({ surv: { mugSips: 0 } }));
  expect(stirBlock(c)).toBe('incomplete'); expect(stirTick(c, 5)).toBe(false); expect(c.stir).toBe(0); expect(c.fuel).toBe(0);
  const d = full(); expect(stirBlock(d)).toBeNull();
  expect(stirTick(d, 1)).toBe(false); expect(d.stir).toBeCloseTo(1 / 3); expect(phase(d)).toBe('stirring');
  expect(stirTick(d, 1.5)).toBe(false); expect(d.fuel).toBe(0); // (only ticks while held count: nothing else moves it)
  expect(stirTick(d, 0.6)).toBe(true);
  expect(d).toMatchObject({ sand: 0, drink: 0, sea: 0, stir: 0, fuel: 10 }); expect(phase(d)).toBe('done');
  expect(stirBlock(d)).toBe('busy'); expect(pourBlock(d, { sand: 9, drink: 9, sea: 9 })).toBe('busy'); expect(stirTick(d, 5)).toBe(false); expect(d.fuel).toBe(10);
});

test('E fills the can up to 10; the rest waits in the pot', () => {
  const c = full(); expect(takeBlock(c)).toBe('empty'); expect(takeFuel(c)).toMatchObject({ ok: false, reason: 'empty' });
  stirTick(c, 3);
  c.can = 4; expect(takeFuel(c)).toEqual({ ok: true, taken: 6 }); expect(c.can).toBe(10); expect(c.fuel).toBe(4);
  expect(takeFuel(c)).toMatchObject({ ok: false, reason: 'full' }); expect(c.fuel).toBe(4);
  c.can = 0; expect(takeFuel(c).taken).toBe(4); expect(c.fuel).toBe(0); expect(c.can).toBe(4); expect(phase(c)).toBe('filling'); // empty pot takes a new batch
  expect(pourIn(c, src()).ok).toBe(true);
});

test('the motor takes only fuel from the can, and burns 1 per 16 sips', () => {
  const w = makeWall({ x: 0, y: 1, z: 0 }, 0, { water: 200, cap: 200, floor: -1 }), p = newPump(3); p.placed = { x: 0, y: 0, n: 0 };
  const c = newCauldron(); c.can = 7;
  expect(addFuel(p, c)).toEqual({ ok: true, added: 7 }); expect(p.fuel).toBe(7); expect(c.can).toBe(0);
  expect(pumpTick(p, w, 1)).toBeCloseTo(8); expect(p.fuel).toBeCloseTo(6.5);
  expect(addFuel(p, c)).toMatchObject({ ok: false, reason: 'empty' });
});

test('the pot fills a carried motor pump directly, up to its tank', () => {
  const c = newCauldron(), p = newPump(3); c.fuel = 4;
  expect(fuelPumpFromCauldron(c, p, 10)).toEqual({ ok: true, taken: 4 }); expect(p.fuel).toBe(4); expect(c.fuel).toBe(0);
  expect(fuelPumpFromCauldron(c, p, 10)).toMatchObject({ ok: false, reason: 'empty' });
  c.fuel = 40; expect(fuelPumpFromCauldron(c, p, 10)).toEqual({ ok: true, taken: 6 }); expect(p.fuel).toBe(10); expect(c.fuel).toBe(34);
  expect(fuelPumpFromCauldron(c, p, 10)).toMatchObject({ ok: false, reason: 'full', taken: 0 }); expect(c.fuel).toBe(34);
  expect(c.can).toBe(0); // the can is untouched
  expect(cauldronHint(c, false, false, undefined, { fuel: 10, max: 10 })).toBe('E — fuel the pump (10/10) · fuel ready 34');
});

test('prompt shows what is in the pot', () => {
  const c = newCauldron(); pourIn(c, src({ sand: { sack: 2 }, surv: { mugSips: 0 }, seaFrom: null }));
  expect(cauldronHint(c, true)).toBe('F — add sand 2/5 · water 0/1 · sea 0/5');
  expect(cauldronHint(c, false)).toBe('Needs sand 2/5 · water 0/1 · sea 0/5');
  const d = full(); expect(cauldronHint(d, false)).toBe('Hold click — stir'); stirTick(d, 1.5); expect(cauldronHint(d, false, true)).toBe('Stirring… 50%');
  stirTick(d, 2); expect(cauldronHint(d, false)).toMatch(/^E — fill the can \(0\/10\)/);
});

test('save round trip: pot, stir progress, finished fuel, the can and the motor tank; old saves load empty and keep the motor fuel 1:1', () => {
  const c = full(); stirTick(c, 1); c.can = 3.5;
  expect(cauldronFromSave(JSON.parse(JSON.stringify(cauldronToSave(c))))).toMatchObject({ sand: 5, drink: 1, sea: 5, fuel: 0, can: 3.5 });
  expect(cauldronFromSave(cauldronToSave(c)).stir).toBeCloseTo(1 / 3, 3);
  const done = full(); stirTick(done, 3); done.can = 2;
  expect(cauldronFromSave(cauldronToSave(done))).toEqual(done);
  expect(cauldronFromSave({ sand: 99, drink: -1, sea: NaN, fuel: 99, can: 99 })).toEqual({ sand: 0, drink: 0, sea: 0, stir: 0, fuel: FUEL.batch, can: FUEL.canMax });
  expect(cauldronFromSave(null)).toEqual(newCauldron());
  const hf = new Heightfield(), up = newUpgrades(); up.levels.tool = 4; up.levels.wall = 1; up.shop.pump = 3;
  const str = serialize({ heightfield: hf, player: spawnState(hf), sand: { pile: 1, carried: 0 }, surv: { water: 50, mugSips: 3 }, upgrades: up, wallet: { money: 1 }, pump: { ...newPump(3), fuel: 4.5 }, cauldron: c });
  const l = deserialize(str, new Heightfield());
  expect(l.cauldron).toMatchObject({ sand: 5, sea: 5, can: 3.5 }); expect(l.cauldron.stir).toBeCloseTo(1 / 3, 3); expect(l.pump.fuel).toBe(4.5);
  const old = JSON.parse(str); delete old.cauldron; // an older save: the pump's sand fuel (same field) becomes fuel 1:1, no cauldron
  const o = deserialize(JSON.stringify(old), new Heightfield());
  expect(o.cauldron).toEqual(newCauldron()); expect(o.pump.fuel).toBe(4.5);
});
