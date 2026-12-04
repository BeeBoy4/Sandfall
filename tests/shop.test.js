import { test, expect } from 'vitest';
import { SHOP_ITEMS, itemState, buyItem } from '../src/game/shop.js';
import { newUpgrades, statsFor, sanitizeUpgrades, SHOP_TOOLS } from '../src/game/upgrades.js';
import { SHOP_PRICES } from '../src/config.js';
import { serialize, deserialize } from '../src/game/save.js';
import { Heightfield } from '../src/world/heightfield.js';
import { spawnState } from '../src/player/controller.js';

const item = (id) => SHOP_ITEMS.find((i) => i.id === id);
const fullBench = () => { const up = newUpgrades(); up.levels.tool = 4; return up; };

test('prices: shovel 40, sand sack 90, bucket 180, hand pump 50', () => {
  expect(SHOP_PRICES).toEqual({ shovel: 40, sack: 90, bucket: 180, pump: 50 });
  expect(SHOP_ITEMS.map((i) => [i.id, i.price])).toEqual([['shovel', 40], ['sack', 90], ['bucket', 180], ['pump', 50]]);
});

test('the shovel needs the workbench tool ladder at its last step (toy shovel)', () => {
  const up = newUpgrades(), w = { money: 1000 };
  expect(itemState(up, w.money, item('shovel'))).toBe('locked');
  expect(buyItem(up, w, 'shovel')).toEqual({ ok: false, reason: 'locked' });
  expect(w.money).toBe(1000);
  up.levels.tool = 3; expect(buyItem(up, w, 'shovel').reason).toBe('locked');
  up.levels.tool = 4; expect(itemState(up, w.money, item('shovel'))).toBe('ready');
});

test('shop tools go in order and raise the tool stats; money is deducted', () => {
  const up = fullBench(), w = { money: 400 };
  expect(buyItem(up, w, 'bucket').reason).toBe('locked'); expect(buyItem(up, w, 'sack').reason).toBe('locked');
  expect(buyItem(up, w, 'shovel')).toEqual({ ok: true }); expect(w.money).toBe(360);
  expect(statsFor(up).tool).toBe('shovel'); expect(statsFor(up).carryMax).toBe(SHOP_TOOLS[0].carryMax);
  expect(buyItem(up, w, 'shovel').reason).toBe('owned');
  expect(buyItem(up, w, 'bucket').reason).toBe('locked');
  expect(buyItem(up, w, 'sack').ok).toBe(true); expect(w.money).toBe(270);
  expect(statsFor(up).carryLook).toBe('sack');
  expect(buyItem(up, w, 'bucket').ok).toBe(true); expect(w.money).toBe(90);
  expect(statsFor(up).tool).toBe('bucket'); expect(statsFor(up).toolAmount).toBe(12);
});

test("can't afford: nothing is bought, nothing is spent", () => {
  const up = fullBench(), w = { money: 39 };
  expect(itemState(up, w.money, item('shovel'))).toBe('poor');
  expect(buyItem(up, w, 'shovel')).toEqual({ ok: false, reason: 'poor' });
  expect(w.money).toBe(39); expect(up.shop.tool).toBe(0);
  w.money = 40; expect(buyItem(up, w, 'shovel').ok).toBe(true); expect(w.money).toBe(0);
});

test('the hand pump needs the sandbag wall, then costs 50', () => {
  const up = newUpgrades(), w = { money: 80 };
  expect(buyItem(up, w, 'pump').reason).toBe('locked');
  expect(statsFor(up).pump).toBe(false);
  up.levels.wall = 1;
  expect(buyItem(up, w, 'pump')).toEqual({ ok: true }); expect(w.money).toBe(30);
  expect(statsFor(up).pump).toBe(true);
  expect(buyItem(up, w, 'pump').reason).toBe('owned');
});

test('unknown item', () => { expect(buyItem(newUpgrades(), { money: 9 }, 'jetpack')).toEqual({ ok: false, reason: 'unknown' }); });

test('sanitize: old saves have no shop; bad shop data is repaired', () => {
  expect(sanitizeUpgrades({ bank: 3, levels: { tool: 2 } }).shop).toEqual({ tool: 0, pump: 0 });
  expect(sanitizeUpgrades({ bank: 0, levels: { tool: 4 }, shop: { tool: 2, pump: 1 } }).shop).toEqual({ tool: 2, pump: 0 }); // pump needs the wall
  expect(sanitizeUpgrades({ bank: 0, levels: { tool: 4, wall: 1 }, shop: { tool: 9, pump: 1 } }).shop).toEqual({ tool: 3, pump: 1 });
  expect(sanitizeUpgrades({ bank: 0, levels: { tool: 3 }, shop: { tool: 2 } }).shop.tool).toBe(0); // shop tools only on top of the toy shovel
  expect(sanitizeUpgrades({ bank: 0, levels: { tool: 4 }, shop: { tool: 'x', pump: null } }).shop).toEqual({ tool: 0, pump: 0 });
  // the refund of the old workbench shovel/sack/bucket still only applies to old (level > 4) saves
  expect(sanitizeUpgrades({ bank: 0, levels: { tool: 6 } }).bank).toBe(45 + 80);
});

test('purchases and the pump tank survive save and load', () => {
  const hf = new Heightfield(), player = spawnState(hf);
  const up = fullBench(); up.levels.wall = 1; up.shop = { tool: 2, pump: 1 };
  const str = serialize({ heightfield: hf, player, sand: { pile: 1, carried: 0 }, surv: { water: 50, mugSips: 3 }, upgrades: up, wallet: { money: 12 }, pump: { tank: 7.5 } });
  const l = deserialize(str, new Heightfield());
  expect(l.upgrades.shop).toEqual({ tool: 2, pump: 1 }); expect(l.pump.tank).toBe(7.5); expect(l.money).toBe(12);
  const old = JSON.parse(str); delete old.pump; delete old.upgrades.shop;
  const o = deserialize(JSON.stringify(old), new Heightfield());
  expect(o.pump.tank).toBe(0); expect(o.upgrades.shop).toEqual({ tool: 0, pump: 0 });
});
