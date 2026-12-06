import { test, expect } from 'vitest';
import * as THREE from 'three';
import { Heightfield } from '../src/world/heightfield.js';
import { dirFromPole } from '../src/world/landmarks.js';
import { makeWall, inside, localToDir } from '../src/game/wall.js';
import { TREASURE, PLANET_RADIUS as R } from '../src/config.js';
import { KINDS, KIND_IDS, newTreasure, treasureKey, rollTreasure, rollForWall, rollKinds, seeded, valueOf, findInReach, findPoint, pickUp, bagCounts, bagValue,
  sellOne, sellAll, shelfNew, putOnShelf, treasureToSave, treasureFromSave } from '../src/game/treasure.js';
import { sellFind, sellEverything } from '../src/game/shop.js';
import { serialize, deserialize } from '../src/game/save.js';
import { spawnState } from '../src/player/controller.js';
import { newSurvival } from '../src/game/survival.js';
import { ADMIN_LAYERS, newAdminLayers, toggleAdminLayer, adminLayerLine, routeNumberKey } from '../src/game/admin.js';

const wallAt = (m, phi = 1, floor = -1) => makeWall(dirFromPole(m, phi), 0.3, { floor, water: 0 });

test('the seven kinds, with the designer\'s sell values', () => {
  expect(KINDS.map((k) => [k.id, k.value])).toEqual([['shell', 5], ['bottle', 8], ['coins', 20], ['compass', 35], ['anchor', 60], ['chest', 120], ['idol', 250]]);
  expect(KINDS.map((k) => k.rarity)).toEqual(['common', 'common', 'uncommon', 'uncommon', 'rare', 'rare', 'very rare']);
});

test('the roll is stable: the same spot always gives the same finds', () => {
  const a = rollTreasure(wallAt(41)), b = rollTreasure(wallAt(41)), c = rollTreasure(wallAt(80, 2));
  expect(b).toEqual(a);
  expect(c).not.toEqual(a);
  // a wall put back a few centimetres away is the same spot; one 20 m away is not
  const near = makeWall(dirFromPole(41.01, 1), 1.1, { floor: -1, water: 0 });
  expect(treasureKey(near)).toBe(treasureKey(wallAt(41)));
  expect(treasureKey(wallAt(61))).not.toBe(treasureKey(wallAt(41)));
});

test('0 to 3 finds, on the floor inside the wall, spread out and away from the bags', () => {
  const counts = new Set();
  for (let i = 0; i < 200; i++) {
    const w = wallAt(30 + i * 7, i * 0.37 % 6, -1 - (i % 5));
    const finds = rollTreasure(w);
    counts.add(finds.length);
    expect(finds.length).toBeLessThanOrEqual(3);
    for (const f of finds) {
      expect(KIND_IDS).toContain(f.kind);
      expect(inside(w, f.dir[0], f.dir[1], f.dir[2])).toBe(true);
      expect(Math.hypot(...f.dir)).toBeCloseTo(1, 6);
    }
    for (let a = 0; a < finds.length; a++) for (let b = a + 1; b < finds.length; b++) {
      const d = new THREE.Vector3(...finds[a].dir).angleTo(new THREE.Vector3(...finds[b].dir)) * R;
      expect(d).toBeGreaterThan(TREASURE.spacing - 0.05);
    }
  }
  expect([...counts].sort()).toEqual([0, 1, 2, 3]);
});

test('a deeper floor gives better finds on average (more of them, and more valuable)', () => {
  const avg = (floor) => {
    let value = 0, n = 0;
    const N = 3000, rnd = seeded('avg' + floor);
    for (let i = 0; i < N; i++) for (const k of rollKinds(floor, rnd)) { value += valueOf(k); n++; }
    return { perWall: value / N, count: n / N };
  };
  const shallow = avg(-0.5), mid = avg(-2), deep = avg(-6);
  expect(mid.perWall).toBeGreaterThan(shallow.perWall);
  expect(deep.perWall).toBeGreaterThan(mid.perWall * 1.5);
  expect(deep.count).toBeGreaterThan(shallow.count);
});

test('each wall spot rolls once: put back at the same spot it does not roll again', () => {
  const t = newTreasure(), w = wallAt(41);
  const first = rollForWall(t, w);
  const n = t.finds.length;
  expect(first.length).toBe(n);
  expect(rollForWall(t, w)).toEqual([]);
  expect(rollForWall(t, wallAt(41.01))).toEqual([]);
  expect(t.finds.length).toBe(n);
  expect(t.rolled.length).toBe(1);
  expect(rollForWall(t, wallAt(70, 2)).length).toBe(t.finds.length - n);
  expect(t.rolled.length).toBe(2);
});

test('pickup: in reach and roughly in front, nearest first; it goes into the bag', () => {
  const hf = new Heightfield(), t = newTreasure();
  const home = dirFromPole(40, 1);
  const f = { id: 'a', kind: 'idol', dir: [home.x, home.y, home.z] };
  t.finds.push(f);
  const pos = new THREE.Vector3();
  const stand = (m, phi = 1) => { const d = dirFromPole(m, phi); return pos.copy(d).multiplyScalar(R + hf.groundHeight(d)); };
  const fwdTo = (m) => { const a = dirFromPole(m, 1), b = dirFromPole(40, 1); const v = b.clone().sub(a); v.addScaledVector(a, -v.dot(a)); return v.normalize(); };
  expect(findInReach(t, hf, stand(38.5), fwdTo(38.5))).toBe(f); // 1.5 m away, looking at it
  expect(findInReach(t, hf, stand(38.5), fwdTo(38.5).negate())).toBeNull(); // looking away
  expect(findInReach(t, hf, stand(30), fwdTo(30))).toBeNull(); // too far
  expect(findInReach(t, hf, stand(39.7), fwdTo(39.7).negate())).toBe(f); // right at your feet always counts
  expect(pickUp(t, 'zzz')).toBeNull();
  expect(pickUp(t, 'a')).toBe('idol');
  expect(t.finds).toEqual([]); expect(t.bag).toEqual(['idol']);
  expect(findInReach(t, hf, stand(39.5), fwdTo(39.5))).toBeNull();
});

test('finds rest on top of the ground, wherever it is (sand that rises under them lifts them)', () => {
  const hf = new Heightfield(), d = dirFromPole(60, 1), f = { id: 'a', kind: 'shell', dir: [d.x, d.y, d.z] }, p = { x: 0, y: 0, z: 0 };
  findPoint(f, hf, p); const r0 = Math.hypot(p.x, p.y, p.z);
  hf.addSand(d, 40, 4);
  findPoint(f, hf, p); expect(Math.hypot(p.x, p.y, p.z)).toBeGreaterThan(r0 + 0.1);
});

test('bag value and selling: coins go to the wallet', () => {
  const t = newTreasure(), w = { money: 10 };
  t.bag.push('shell', 'shell', 'anchor', 'chest', 'bottle');
  expect(bagValue(t)).toBe(5 + 5 + 60 + 120 + 8);
  expect(bagCounts(t)).toEqual([{ kind: 'shell', count: 2 }, { kind: 'bottle', count: 1 }, { kind: 'anchor', count: 1 }, { kind: 'chest', count: 1 }]);
  expect(sellOne(t, w, 'shell')).toBe(5); expect(w.money).toBe(15); expect(t.bag.filter((k) => k === 'shell').length).toBe(1);
  expect(sellFind(t, w, 'idol')).toEqual({ ok: false }); expect(w.money).toBe(15);
  expect(sellFind(t, w, 'chest')).toEqual({ ok: true, coins: 120 }); expect(w.money).toBe(135);
  expect(sellEverything(t, w)).toEqual({ ok: true, coins: 5 + 60 + 8 }); expect(w.money).toBe(208);
  expect(t.bag).toEqual([]);
  expect(sellEverything(t, w)).toEqual({ ok: false }); expect(sellAll(t, w)).toBe(0);
});

test('the shelf: one per kind, extra copies stay in the bag, nothing new means nothing happens', () => {
  const t = newTreasure();
  expect(shelfNew(t)).toEqual([]); expect(putOnShelf(t)).toEqual([]);
  t.bag.push('shell', 'shell', 'idol', 'coins');
  expect(shelfNew(t)).toEqual(['shell', 'coins', 'idol']);
  expect(putOnShelf(t)).toEqual(['shell', 'coins', 'idol']);
  expect(t.shelf).toEqual(['shell', 'coins', 'idol']);
  expect(t.bag).toEqual(['shell']); // the second shell is left to sell
  expect(shelfNew(t)).toEqual([]); expect(putOnShelf(t)).toEqual([]);
  t.bag.push('idol', 'anchor');
  expect(putOnShelf(t)).toEqual(['anchor']); // the idol is already on display
  expect(t.bag).toEqual(['shell', 'idol']); expect(t.shelf.length).toBe(4);
});

test('treasure survives a save: finds, bag, shelf and rolled spots; old saves have none', () => {
  const heightfield = new Heightfield(), treasure = newTreasure();
  rollForWall(treasure, wallAt(41)); rollForWall(treasure, wallAt(70, 2));
  treasure.finds.push({ id: 'x', kind: 'chest', dir: [0, 1, 0] });
  treasure.bag.push('shell', 'coins'); treasure.shelf.push('idol', 'anchor');
  const g = { heightfield, player: spawnState(heightfield), sand: { pile: 1, carried: 0, sack: 0 }, surv: newSurvival(), treasure };
  const back = deserialize(serialize(g), new Heightfield());
  expect(back.treasure).toEqual(treasureFromSave(treasureToSave(treasure)));
  expect(back.treasure.finds.length).toBe(treasure.finds.length);
  expect(back.treasure.bag).toEqual(['shell', 'coins']); expect(back.treasure.shelf).toEqual(['idol', 'anchor']);
  expect(back.treasure.rolled).toEqual(treasure.rolled);
  const old = JSON.parse(serialize(g)); delete old.treasure;
  expect(deserialize(JSON.stringify(old), new Heightfield()).treasure).toEqual(newTreasure());
  // junk is dropped, not loaded
  expect(treasureFromSave({ finds: [{ id: 1 }, { id: 'a', kind: 'nope', dir: [0, 1, 0] }], bag: ['shell', 'bogus', 7], shelf: ['idol', 'idol'], rolled: ['k', 3] }))
    .toEqual({ finds: [], bag: ['shell'], shelf: ['idol'], rolled: ['k'] });
  expect(treasureFromSave(null)).toEqual(newTreasure());
});

test('an old save with a drained wall does not suddenly grow treasure on it', () => {
  const heightfield = new Heightfield(), w = wallAt(41);
  heightfield.setWall(w);
  const g = { heightfield, player: spawnState(heightfield), sand: { pile: 1, carried: 0, sack: 0 }, surv: newSurvival() };
  const back = deserialize(serialize(g), new Heightfield());
  expect(back.wall).not.toBeNull();
  expect(rollForWall(back.treasure, back.wall)).toEqual([]);
});

test('admin keys: 1 grid, 2 treasure; they never reach the hotbar while admin is on', () => {
  const l = newAdminLayers();
  expect(l).toEqual({ grid: true, treasure: false });
  expect(ADMIN_LAYERS.map((x) => x.id)).toEqual(['grid', 'treasure']);
  expect(adminLayerLine(l)).toBe('1 Grid ✓ · 2 Treasure ✗');
  expect(routeNumberKey(true, l, 1)).toEqual({ slot: -1, toggled: 'treasure' }); expect(l.treasure).toBe(true);
  expect(routeNumberKey(true, l, 0)).toEqual({ slot: -1, toggled: 'grid' }); expect(l.grid).toBe(false);
  expect(adminLayerLine(l)).toBe('1 Grid ✗ · 2 Treasure ✓');
  expect(routeNumberKey(true, l, 6)).toEqual({ slot: -1, toggled: null }); // no layer on that key
  expect(routeNumberKey(true, l, -1)).toEqual({ slot: -1, toggled: null });
  expect(toggleAdminLayer(l, 8)).toBeNull();
  // not in admin mode: slots 1..5 reach the hotbar, nothing toggles
  const before = { ...l };
  expect(routeNumberKey(false, l, 1)).toEqual({ slot: 1, toggled: null }); expect(routeNumberKey(false, l, 4)).toEqual({ slot: 4, toggled: null });
  expect(routeNumberKey(false, l, 7)).toEqual({ slot: -1, toggled: null }); expect(l).toEqual(before);
});
