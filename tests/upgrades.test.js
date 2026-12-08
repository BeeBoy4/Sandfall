import { test, expect } from 'vitest';
import { cauldronStats } from '../src/game/cauldron.js';
import { BRANCHES, SHOP_TOOLS, newUpgrades, statsFor, nextCost, buy, deposit, sanitizeUpgrades } from '../src/game/upgrades.js';
import { PILE_RATE, CARRY_MAX, THROW_AMOUNT, THROW_RADIUS, WADE_DIST, MUG_SIPS, WALL_RADIUS, WALL_WATER } from '../src/config.js';

test('starting stats are the slow-start config values', () => {
  expect(statsFor(newUpgrades())).toEqual({ pileRate: PILE_RATE, carryMax: CARRY_MAX, carryLook: 'one', mugLook: 'mug', bootsLook: 'bare', glove: false, tool: null, handAmount: THROW_AMOUNT, handRadius: THROW_RADIUS,
    toolAmount: 0, toolRadius: 0, toolCarry: 0, wadeDist: WADE_DIST, speedMult: 1, mugSips: MUG_SIPS, wall: null, wallRadius: 0, wallWater: 0, hutKey: false, pump: false, pumpStep: 0, cauldronOn: false, netLevel: 0, bagMax: 1, furnace: { size: 0, speed: 0, money: 0 }, cauldronLevels: { size: 0, recipe: 0, can: 0, stir: 0 }, cauldron: cauldronStats() });
});
test('every branch gets better each level and costs go up', () => {
  for (const b of BRANCHES) {
    expect(b.costs.length).toBe(b.levels.length - 1);
    for (let i = 1; i < b.costs.length; i++) expect(b.costs[i]).toBeGreaterThan(b.costs[i - 1]);
    for (let i = 1; i < b.levels.length; i++) expect(b.value(b.levels[i])).toBeGreaterThan(b.value(b.levels[i - 1]));
  }
});
test('the first upgrade of every branch is cheap (a few minutes of sand)', () => {
  for (const b of BRANCHES.filter((x) => x.id !== 'wall' && x.id !== 'key')) expect(b.costs[0]).toBeLessThanOrEqual(6); // the wall (20) and the hut key (60) are bigger first purchases
});
test('deposit moves the sand in your hand into the bank', () => {
  const up = newUpgrades(), sand = { pile: 0, carried: 2 };
  expect(deposit(up, sand)).toBe(2);
  expect(up.bank).toBe(2); expect(sand.carried).toBe(0);
});
test('buy: needs enough banked sand, pays, raises the level and the stat', () => {
  const up = newUpgrades();
  up.bank = 3;
  expect(buy(up, 'crack')).toEqual({ ok: false, reason: 'poor' });
  expect(up.levels.crack).toBe(0); expect(up.bank).toBe(3);
  up.bank = 5;
  expect(buy(up, 'crack')).toEqual({ ok: true });
  expect(up.levels.crack).toBe(1); expect(up.bank).toBe(1);
  expect(statsFor(up).pileRate).toBeGreaterThan(PILE_RATE);
});
test('buy stops at the last level', () => {
  const up = newUpgrades(); up.bank = 1e6;
  const b = BRANCHES.find((x) => x.id === 'boots');
  for (let i = 0; i < b.costs.length; i++) expect(buy(up, 'boots').ok).toBe(true);
  expect(nextCost(up, 'boots')).toBe(null);
  expect(buy(up, 'boots')).toEqual({ ok: false, reason: 'max' });
});
test('sanitizeUpgrades repairs bad data', () => {
  expect(sanitizeUpgrades(undefined)).toEqual(newUpgrades());
  const up = sanitizeUpgrades({ bank: -5, levels: { crack: 99, boots: 2, nope: 3, mug: 'x' } });
  expect(up.bank).toBe(0);
  expect(up.levels.crack).toBe(BRANCHES[0].levels.length - 1);
  expect(up.levels.boots).toBe(2); expect(up.levels.mug).toBe(0); expect(up.levels.nope).toBeUndefined();
});

// --- the game uses the upgraded numbers ---
import * as THREE from 'three';
import { tickPile, scoop, throwSand } from '../src/game/sand.js';
import { usePond, newSurvival } from '../src/game/survival.js';
import { POND_DIR } from '../src/world/landmarks.js';
import { Heightfield } from '../src/world/heightfield.js';

test('pile, carry, throw and mug follow the upgrade stats', () => {
  const s = tickPile({ pile: 0, carried: 0 }, 10, 1);
  expect(s.pile).toBeCloseTo(10);
  scoop(s, new THREE.Vector3(0, 1, 0), 7);
  expect(s.carried).toBe(7);
  const hf = { addSand: (dir, amt, r) => { hf.r = r; return amt; } };
  const r = throwSand(s, new THREE.Vector3(0, 1, 0), hf, 3, 1.7);
  expect(r.used).toBe(3); expect(hf.r).toBe(1.7); expect(s.carried).toBe(4);
  const w = newSurvival(); w.mugSips = 0;
  usePond(w, POND_DIR, 6);
  expect(w.mugSips).toBe(6);
});
test('boots: a wider wade distance lets you stand further out', () => {
  const hf = new Heightfield();
  // walk out from the island along a meridian until the ground is ~0.3 m under water
  let m = 20, p;
  for (; m < 200; m += 0.05) { p = dirFromPoleT(m); if (hf.groundHeight(p) < -0.3) break; }
  // find a spot 1.5 m past the last dry point
  let dry = m; while (hf.groundHeight(dirFromPoleT(dry)) < 0) dry -= 0.02;
  const spot = dirFromPoleT(dry + 1.5);
  if (hf.groundHeight(spot) < -0.6) return; // coast too steep here to test wading depth
  hf.wadeDist = 0.6; expect(hf.walkable(spot)).toBe(false);
  hf.wadeDist = 2; expect(hf.walkable(spot)).toBe(true);
});
import { dirFromPole } from '../src/world/landmarks.js';
const dirFromPoleT = (m) => dirFromPole(m, 0);

test('sand tools (carry merged in): workbench ladder goes up to the toy shovel; shovel, sack and bucket are for the shop', () => {
  const b = BRANCHES.find((x) => x.id === 'tool');
  expect(b.levels.map((l) => l.name)).toEqual(['One hand', 'Both hands', 'Work gloves', 'Spoon', 'Toy shovel']);
  expect(SHOP_TOOLS.map((l) => l.name)).toEqual(['Shovel', 'Sand sack', 'Bucket']);
  expect(BRANCHES.find((x) => x.id === 'carry')).toBeUndefined();
  const up = newUpgrades(); up.bank = 1e6;
  expect(statsFor(up).tool).toBe(null);
  buy(up, 'tool'); expect(statsFor(up).carryLook).toBe('both'); expect(statsFor(up).handAmount).toBe(2);
  buy(up, 'tool'); expect(statsFor(up).glove).toBe(true);
  buy(up, 'tool'); expect(statsFor(up).tool).toBe('spoon'); expect(statsFor(up).toolAmount).toBeGreaterThan(statsFor(up).handAmount);
  buy(up, 'tool'); expect(statsFor(up).tool).toBe('toyShovel');
  expect(buy(up, 'tool')).toEqual({ ok: false, reason: 'max' });
});
test('old saves: throw ladder → tool level; separate Carry → tool moved to its new step and carry refunded', () => {
  expect(sanitizeUpgrades({ bank: 1, levels: { throw: 2 } }).levels.tool).toBe(2);
  const up = sanitizeUpgrades({ bank: 5, levels: { crack: 1, carry: 2, tool: 3, boots: 0, mug: 0 } }); // old toy shovel, pockets
  expect(up.levels.tool).toBe(4); // toy shovel
  expect(up.bank).toBe(5 + 3 + 10); // carry refunded
  // a shovel/sack/bucket bought on the workbench moves to the shop: back to the toy shovel, its sand refunded
  const s2 = sanitizeUpgrades({ bank: 0, levels: { tool: 6 } });
  expect(s2.levels.tool).toBe(4); expect(s2.bank).toBe(45 + 80);
  expect(up.levels.carry).toBeUndefined();
});
import { carryLimit } from '../src/game/upgrades.js';
test('the carry limit follows what you hold: the tool its own capacity, hands the (sack) carryMax', () => {
  const up = newUpgrades(); up.bank = 1e6;
  for (let i = 0; i < 4; i++) buy(up, 'tool');
  expect([carryLimit(statsFor(up), 'tool'), carryLimit(statsFor(up), 'hands')]).toEqual([8, 8]); // toy shovel
  up.shop.tool = 1; expect([carryLimit(statsFor(up), 'tool'), carryLimit(statsFor(up), 'hands')]).toEqual([10, 10]); // shovel
  up.shop.tool = 2; expect([carryLimit(statsFor(up), 'tool'), carryLimit(statsFor(up), 'hands')]).toEqual([10, 20]); // sack: shovel still 10
  up.shop.tool = 3; expect([carryLimit(statsFor(up), 'tool'), carryLimit(statsFor(up), 'hands')]).toEqual([24, 20]); // bucket is a container holding its own 24; the sack stays 20
  expect(carryLimit(statsFor(newUpgrades()), 'hands')).toBe(2);
});

test('the sack stays at 20 once you own the bucket; the bucket has its own 24', () => {
  const up = newUpgrades(); up.bank = 1e6;
  for (let i = 0; i < 4; i++) buy(up, 'tool');
  up.shop.tool = 2; expect(statsFor(up).carryMax).toBe(20);
  up.shop.tool = 3;
  const s = statsFor(up);
  expect(s.tool).toBe('bucket'); expect(s.carryMax).toBe(20); expect(s.toolCarry).toBe(24);
  expect(SHOP_TOOLS[1].carryMax).toBe(SHOP_TOOLS[2].carryMax);
});

test('the wall branch: level 0 has no wall, the sandbag wall costs 20 sand and gives the wall stats', () => {
  const up = newUpgrades();
  expect(up.levels.wall).toBe(0);
  expect(statsFor(up).wall).toBeNull();
  expect(nextCost(up, 'wall')).toBe(20);
  up.bank = 19; expect(buy(up, 'wall')).toEqual({ ok: false, reason: 'poor' });
  up.bank = 25; expect(buy(up, 'wall').ok).toBe(true);
  expect(up.bank).toBe(5);
  expect(statsFor(up)).toMatchObject({ wall: 'sandbag', wallRadius: WALL_RADIUS, wallWater: WALL_WATER });
  expect(buy(up, 'wall')).toEqual({ ok: false, reason: 'max' });
});
test('old saves without a wall level load with no wall', () => {
  const up = sanitizeUpgrades({ bank: 3, levels: { crack: 2, tool: 1, boots: 0, mug: 1 } });
  expect(up.levels.wall).toBe(0);
  expect(up.levels.crack).toBe(2);
  expect(sanitizeUpgrades({ levels: { wall: 7 } }).levels.wall).toBe(1); // clamped
  expect(sanitizeUpgrades({ levels: { wall: -2 } }).levels.wall).toBe(0);
});

test('boots levels each have a look for the legs', () => {
  const up = newUpgrades();
  const looks = [];
  for (let i = 0; i < 4; i++) { looks.push(statsFor(up).bootsLook); up.levels.boots = i + 1; }
  expect(looks).toEqual(['bare', 'sandals', 'rubber', 'waders']);
});
test('boots: each level adds walking speed (level 0 = 1x, +8% per level)', () => {
  const up = newUpgrades();
  expect(statsFor(up).speedMult).toBe(1);
  const got = [];
  for (let i = 0; i < 3; i++) { up.levels.boots = i + 1; got.push(statsFor(up).speedMult); }
  expect(got).toEqual([1.08, 1.16, 1.24]);
  expect(BRANCHES.find((x) => x.id === 'boots').show({ wadeDist: 1.2, speedMult: 1.08 })).toContain('+8% speed');
});
