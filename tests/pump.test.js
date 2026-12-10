import { test, expect } from 'vitest';
import * as THREE from 'three';
import { newPump, pumpSpot, PUMP_BACK, PUMP_FWD, placeBlock, placePump, pickUpPump, pumpBlock, pumpTick, pumpPourBlock, pourPump, pumpFromSave, pumpToSave, nearPump, distanceToPump } from '../src/game/pump.js';
import { makeWall, localToDir, corners, pickupBlock } from '../src/game/wall.js';
import { newEvaporator } from '../src/game/evaporator.js';
import { newInventory, held, selectSlot, actionBlock } from '../src/game/inventory.js';
import { PUMP_RATE, PUMP_TANK, PUMP_RANGE, PLANET_RADIUS as R, WALL_TOP, EVAP_TANK } from '../src/config.js';

const wallAt = (water = 40) => makeWall({ x: 0, y: 1, z: 0 }, 0, { water, cap: 40, floor: -1 });
const placedPump = (w) => { const p = newPump(); p.placed = { x: corners(w)[2][0], y: corners(w)[2][1], n: 0 }; return p; };

test('pumping takes PUMP_RATE sips per second from the wall into the sack', () => {
  const w = wallAt(), p = placedPump(w);
  expect(pumpTick(p, w, 1)).toBeCloseTo(PUMP_RATE); expect(p.sack).toBeCloseTo(2.5); expect(w.water).toBeCloseTo(37.5);
});
test('the sack caps at PUMP_TANK; a carried pump or an empty enclosure gives nothing', () => {
  const w = wallAt(), p = placedPump(w); p.sack = PUMP_TANK - 1;
  expect(pumpTick(p, w, 5)).toBeCloseTo(1); expect(p.sack).toBe(PUMP_TANK);
  expect(pumpBlock(p, w)).toBe('full');
  const c = newPump(); expect(pumpBlock(c, w)).toBe('carried'); expect(pumpTick(c, w, 1)).toBe(0);
  const d = placedPump(wallAt(1)), w1 = wallAt(1);
  expect(pumpTick(d, w1, 2)).toBeCloseTo(1); expect(pumpBlock(d, w1)).toBe('dry');
  expect(pumpBlock(placedPump(w), null)).toBe('dry');
});

test('placement: the ghost sits on the outline nearest where you look; valid only within reach', () => {
  const w = wallAt(), [ax, ay] = corners(w)[2], [bx, by] = corners(w)[3];
  const top = localToDir(w, (ax + bx) / 2, (ay + by) / 2);
  const pos = new THREE.Vector3(top.x, top.y, top.z).multiplyScalar(R + WALL_TOP);
  const eye = pos.clone().multiplyScalar((R + WALL_TOP + 1.7) / (R + WALL_TOP));
  const c = localToDir(w, 0, 0), view = new THREE.Vector3(c.x, c.y, c.z).multiplyScalar(R).sub(eye).normalize();
  const spot = pumpSpot(w, eye, view, pos);
  expect(spot).not.toBeNull(); expect(spot.valid).toBe(true);
  const pump = newPump();
  expect(placeBlock(pump, w, spot)).toBeNull();
  expect(placeBlock(pump, null, spot)).toBe('none'); expect(placeBlock(pump, w, null)).toBe('none');
  expect(placeBlock(pump, w, { ...spot, valid: false })).toBe('far');
  expect(placePump(pump, w, spot).ok).toBe(true);
  expect(pump.placed).toEqual({ x: spot.x, y: spot.y, n: spot.n });
  expect(placeBlock(pump, w, spot)).toBe('placed');
  expect(pumpSpot(null, eye, view, pos)).toBeNull();
  // far from the spot: not valid
  const far = new THREE.Vector3(0, R + WALL_TOP, 40);
  expect(pumpSpot(w, eye, view, far).valid).toBe(false);
});

test('near the placed pump: within PUMP_RANGE', () => {
  const w = wallAt(), p = placedPump(w), d = localToDir(w, p.placed.x, p.placed.y);
  const at = new THREE.Vector3(d.x, d.y, d.z).multiplyScalar(R + WALL_TOP);
  expect(nearPump(w, p, at)).toBe(true); expect(distanceToPump(w, p, at)).toBeLessThan(0.01);
  const away = new THREE.Vector3(0, R, 0); expect(distanceToPump(w, p, away)).toBeLessThan(PUMP_RANGE + 10);
  expect(nearPump(w, newPump(), at)).toBe(false);
});

test('picking the pump up keeps its sack; it can be placed again', () => {
  const w = wallAt(), p = placedPump(w); p.sack = 7;
  expect(pickUpPump(p).ok).toBe(true); expect(p.placed).toBeNull(); expect(p.sack).toBe(7);
  expect(pickUpPump(p)).toEqual({ ok: false, reason: 'none' });
  expect(placePump(p, w, { x: 1, y: 2, n: 0.5, valid: true }).ok).toBe(true); expect(p.sack).toBe(7);
});

test('wall pickup is blocked while water is inside or a pump stands on it', () => {
  const w = wallAt(), p = placedPump(w);
  expect(pickupBlock(null)).toBe('none');
  expect(pickupBlock(w, newPump())).toBe('water');
  w.water = 0; expect(pickupBlock(w, p)).toBe('pump');
  expect(pickupBlock(w, newPump())).toBeNull(); expect(pickupBlock(w, null)).toBeNull();
});

test('emptying the sack into the evaporator pours what fits', () => {
  const e = newEvaporator(), p = newPump(); p.sack = 12;
  expect(pumpPourBlock(e, newPump())).toBe('empty');
  expect(pourPump(e, p)).toEqual({ ok: true, poured: 12 }); expect(e.tank).toBe(12); expect(p.sack).toBe(0);
  p.sack = 20; const r = pourPump(e, p);
  expect(r.poured).toBe(EVAP_TANK - 12); expect(p.sack).toBe(20 - (EVAP_TANK - 12));
  expect(pourPump(e, p)).toEqual({ ok: false, reason: 'full', poured: 0 });
});

test('slot 4: always the wall; slot 5: the bailing scoop until you own the pump, then the pump, then your free hand', () => {
  const inv = newInventory(), sand = { carried: 0 };
  inv.wall = 'sandbag'; inv.slot = 3;
  expect(held(inv)).toBe('wall');
  inv.wallPlaced = true; expect(held(inv)).toBe('wall'); // still the wall
  inv.slot = 4; expect(held(inv)).toBe('pail'); // no pump owned: the scoop
  inv.slot = 3; inv.pump = true; expect(held(inv)).toBe('wall');
  inv.slot = 4; expect(held(inv)).toBe('pump');
  inv.pumpPlaced = true; expect(held(inv)).toBe('hand'); // the pump stands on the wall: an empty hand, not a pail
  inv.pumpPlaced = false; expect(held(inv)).toBe('pump'); // picked up again
  inv.wallPlaced = false; expect(held(inv)).toBe('pump'); // no wall: you can still hold it
  inv.wallPlaced = true; inv.pumpPlaced = true; inv.slot = 0;
  expect(selectSlot(inv, 4, sand).ok).toBe(true); expect(held(inv)).toBe('hand');
  // the free hand works the pump and may pick the wall up, but it scoops nothing and carries no seawater
  expect(actionBlock(inv, 'pickUpWall')).toBeNull(); expect(actionBlock(inv, 'scoopSea')).toBe('needPail');
  expect(actionBlock(inv, 'throw')).toBe('needHands');
});

// a stretch of the wall that meets the land: there the ground is lower than the wall top, so no pump can stand on it
const landOnSide = (w, side) => (d) => (side * (d.x * w.t1.x + d.y * w.t1.y + d.z * w.t1.z) * R > 0.2 ? 0.3 : WALL_TOP);
const lookAt = (w, x, y) => {
  const d = localToDir(w, x, y), tp = new THREE.Vector3(d.x, d.y, d.z).multiplyScalar(R + WALL_TOP);
  const pos = new THREE.Vector3(0, 0, 0).copy(localToDir(w, 0, 0)).multiplyScalar(R + WALL_TOP); // standing in the middle of the enclosure
  const eye = pos.clone().multiplyScalar((R + WALL_TOP + 1.7) / (R + WALL_TOP));
  return { eye, pos, view: tp.clone().sub(eye).normalize() };
};

test('placement: where the wall meets the land the ghost goes to the nearest spot on the wall top, or is red (bug: it sank into the bags)', () => {
  const w = wallAt(), ground = landOnSide(w, 1);
  // without ground data nothing changes
  const a = lookAt(w, 2.9, 0); expect(pumpSpot(w, a.eye, a.view, a.pos).valid).toBe(true);
  // aiming deep in the land section: red, 'land' (it would have been placed on the low ground, inside the wall's bags)
  const deep = pumpSpot(w, a.eye, a.view, a.pos, 99, ground);
  expect(deep.valid).toBe(false); expect(deep.why).toBe('land'); expect(placeBlock(newPump(), w, deep)).toBe('land');
  // aiming at the wall top on the sea side: valid, and the whole footprint (foot, lever grip, sack) is on the wall top
  const b = lookAt(w, -2.9, 0), sea = pumpSpot(w, b.eye, b.view, b.pos, 99, ground);
  expect(sea.valid).toBe(true); expect(sea.why).toBeNull(); expect(Math.hypot(sea.x + 2.9, sea.y)).toBeLessThan(0.7);
  const tx = Math.sin(sea.n), ty = -Math.cos(sea.n);
  for (const o of [0, -PUMP_BACK, PUMP_FWD]) expect(ground(localToDir(w, sea.x + tx * o, sea.y + ty * o))).toBeGreaterThanOrEqual(WALL_TOP);
  // aiming just on the land side of the shore: the ghost slides to the nearest spot that fits instead of sinking
  const c = lookAt(w, 0.45, -2.85), edge = pumpSpot(w, c.eye, c.view, c.pos, 99, ground);
  if (edge.valid) for (const o of [0, -PUMP_BACK, PUMP_FWD]) expect(ground(localToDir(w, edge.x + Math.sin(edge.n) * o, edge.y - Math.cos(edge.n) * o))).toBeGreaterThanOrEqual(WALL_TOP);
});

test('pump save data: round trip, old tank becomes the sack, bad data repaired', () => {
  const p = { ...newPump(), sack: 4.2, placed: { x: 1.5, y: -2, n: 0.7 } };
  expect(pumpFromSave(JSON.parse(JSON.stringify(pumpToSave(p))))).toEqual(p);
  expect(pumpFromSave({ tank: 9 })).toEqual({ ...newPump(), sack: 9 });
  expect(pumpFromSave(null)).toEqual(newPump()); expect(pumpFromSave({ sack: 'x', placed: { x: NaN, y: 0, n: 0 } })).toEqual(newPump());
  expect(pumpFromSave({ sack: 999 }).sack).toBe(PUMP_TANK); expect(pumpFromSave({ sack: -3 }).sack).toBe(0);
});

test('the pump foot stands on the drawn wall top, also after the inside is filled with sand', async () => {
  const { pumpFootHeight, pumpDir } = await import('../src/game/pump.js');
  const { Heightfield } = await import('../src/world/heightfield.js');
  const { insideCells } = await import('../src/game/wall.js');
  expect(pumpFootHeight(-0.3)).toBe(WALL_TOP); expect(pumpFootHeight(0.3)).toBe(WALL_TOP); expect(pumpFootHeight(0.9)).toBe(0.9);
  // a wall over water, filled to beach height: the band cells at the pump's spot are raised, the ground there drops below the bags
  const hf = new Heightfield();
  const c = new THREE.Vector3(Math.sin(40.2 / R) * Math.sin(1), Math.cos(40.2 / R), Math.sin(40.2 / R) * Math.cos(1)); // the east shore, as in wall.test.js
  const w = makeWall(c, 0); w.water = 0; hf.setWall(w);
  hf.addSandCells(insideCells(hf, w), 1e6);
  let sunk = 0;
  for (const [x, y] of corners(w)) { // band points around the wall: wherever the ground fell below the top, the foot rule lifts it back
    const d = localToDir(w, x * 0.98, y * 0.98), g = hf.groundHeight(d);
    if (g < WALL_TOP - 1e-3) sunk++;
    expect(pumpFootHeight(g)).toBeGreaterThanOrEqual(WALL_TOP);
  }
  expect(sunk).toBeGreaterThanOrEqual(0);
});

test('frozen bag columns: the wall top stays at WALL_TOP over bags after filling; island columns keep the terrain; pump can be re-placed', async () => {
  const { Heightfield } = await import('../src/world/heightfield.js');
  const { insideCells, onBand, sideColumns, wallToSave, wallFromSave } = await import('../src/game/wall.js');
  const hf = new Heightfield();
  const c = new THREE.Vector3(Math.sin(40.2 / R) * Math.sin(1), Math.cos(40.2 / R), Math.sin(40.2 / R) * Math.cos(1));
  const w = makeWall(c, 0); w.water = 0; hf.setWall(w);
  expect(w.cols.length).toBe(8);
  const flat = w.cols.join('');
  expect(flat).toContain('1'); expect(flat).toContain('0'); // some columns over water, some on the island
  const colPoint = (k, i) => { const s = sideColumns(w, k), t = -s.ext + (i + 0.5) * s.step; return localToDir(w, s.ax + s.ux * t, s.ay + s.uy * t); };
  const find = (ch) => { for (let k = 0; k < 8; k++) for (let i = 0; i < w.cols[k].length; i++) if (w.cols[k][i] === ch) return [k, i]; };
  const [bk, bi] = find('1'), [ik, ii] = find('0');
  const bagged = colPoint(bk, bi), island = colPoint(ik, ii);
  expect(onBand(w, bagged.x, bagged.y, bagged.z)).toBe(true);
  const before = hf.groundHeight(island);
  hf.addSandCells(insideCells(hf, w), 1e6); // fill the inside; raises the band cells under it too
  hf.setHeight(hf.cellAt(bagged), 0.3, true);
  expect(hf.baseGroundHeight(bagged)).toBeGreaterThanOrEqual(0.2);
  expect(hf.groundHeight(bagged)).toBe(WALL_TOP); // still on the bags
  expect(hf.groundHeight(island)).toBeCloseTo(hf.baseGroundHeight(island), 5); // the island column is just terrain
  expect(hf.groundHeight(island)).toBeLessThan(WALL_TOP);
  void before;
  // save round trip keeps the frozen columns
  const back = wallFromSave(JSON.parse(JSON.stringify(wallToSave(w))));
  expect(back.cols).toEqual(w.cols);
  expect(wallFromSave({ ...JSON.parse(JSON.stringify(wallToSave(w))), cols: ['1'] }).cols).toBeUndefined(); // bad data: ignored
  // the pump can be re-placed on a filled wall: aim at a bagged column's top
  const ground = (d) => hf.groundHeight(d);
  const { pumpSpot: spot, placeBlock: pb, newPump: np } = await import('../src/game/pump.js');
  let found = false;
  for (let k = 0; k < 8 && !found; k++) for (let i = 0; i < w.cols[k].length && !found; i++) {
    if (w.cols[k][i] !== '1') continue;
    const s = sideColumns(w, k), t = -s.ext + (i + 0.5) * s.step, x = s.ax + s.ux * t, y = s.ay + s.uy * t;
    const d = localToDir(w, x, y), up = new THREE.Vector3(d.x, d.y, d.z);
    const eye = up.clone().multiplyScalar(R + WALL_TOP + 1.7), pos = up.clone().multiplyScalar(R);
    const sp = spot(w, eye, up.clone().negate(), pos, 99, ground);
    if (sp.valid) { found = true; expect(pb(np(), w, sp)).toBeNull(); }
  }
  expect(found).toBe(true);
});

// ---- the pump ladder (design §7.20) ----
import { PUMPS, PUMP_FUEL, PUMP_STEPS_FOR_SALE } from '../src/config.js';
import { setPumpStep, pumpSpec, isMotor, fuelMax, addFuel, fuelBlock } from '../src/game/pump.js';
import { SHOP_ITEMS, itemState, buyItem } from '../src/game/shop.js';
import { newUpgrades, statsFor, sanitizeUpgrades } from '../src/game/upgrades.js';
import { serialize, deserialize } from '../src/game/save.js';
import { Heightfield } from '../src/world/heightfield.js';
import { spawnState } from '../src/player/controller.js';

const stepPump = (w, step) => { const p = placedPump(w); setPumpStep(p, step); return p; };
const item = (id) => SHOP_ITEMS.find((i) => i.id === id);

test('the ladder: Hand 50, Foot 120, Motor 320 for sale; Double 750 and Giant 1800 for sale too', () => {
  expect(PUMPS.map((p) => [p.name, p.price, p.rate, p.tank])).toEqual([['Hand pump', 50, 2.5, 20], ['Foot pump', 120, 5, 40], ['Motor pump', 320, 8, 80], ['Double motor pump', 750, 16, 160], ['Giant pump', 1800, 40, 400]]);
  expect(PUMPS.map((p) => p.kind)).toEqual(['hand', 'foot', 'motor', 'motor', 'motor']);
  expect(PUMP_STEPS_FOR_SALE).toBe(5);
  expect(PUMPS.map((p) => p.fuel || 0)).toEqual([0, 0, 10, 20, 40]); // the motor's fuel tank (per step)
  expect(PUMPS.map((p) => p.look)).toEqual(['hand', 'foot', 'motor', 'motor2', 'motor2']);
  expect(SHOP_ITEMS.filter((i) => i.group === 'pump').map((i) => [i.id, i.step, i.price, !!i.soon])).toEqual([['pump', 1, 50, false], ['foot', 2, 120, false], ['motor', 3, 320, false], ['motor2', 4, 750, false], ['giant', 5, 1800, false]]);
  expect(PUMP_FUEL).toEqual({ sipsPerFuel: 16 });
});

test('each pump needs the one before it (and the wall); the giant needs the double motor pump', () => {
  const up = newUpgrades(), w = { money: 5000 };
  expect(buyItem(up, w, 'foot').reason).toBe('locked'); expect(buyItem(up, w, 'pump').reason).toBe('locked'); // no wall yet
  up.levels.wall = 1;
  expect(buyItem(up, w, 'motor').reason).toBe('locked'); expect(buyItem(up, w, 'foot').reason).toBe('locked');
  expect(buyItem(up, w, 'pump').ok).toBe(true); expect(w.money).toBe(4950); expect(up.shop.pump).toBe(1);
  expect(buyItem(up, w, 'motor').reason).toBe('locked');
  expect(buyItem(up, w, 'foot').ok).toBe(true); expect(w.money).toBe(4830); expect(up.shop.pump).toBe(2);
  expect(itemState(up, w.money, item('pump'))).toBe('owned'); expect(buyItem(up, w, 'pump').reason).toBe('owned');
  expect(buyItem(up, w, 'motor').ok).toBe(true); expect(w.money).toBe(4510); expect(up.shop.pump).toBe(3);
  expect(buyItem(up, w, 'giant').reason).toBe('locked'); expect(itemState(up, w.money, item('motor2'))).toBe('ready');
  expect(buyItem(up, w, 'motor2').ok).toBe(true); expect(w.money).toBe(3760); expect(up.shop.pump).toBe(4);
  expect(itemState(up, w.money, item('giant'))).toBe('ready'); expect(buyItem(up, w, 'giant').ok).toBe(true); expect(w.money).toBe(1960); expect(up.shop.pump).toBe(5);
  expect(statsFor(up).pumpStep).toBe(5); expect(statsFor(up).cauldronOn).toBe(true);
});

test('buying a new pump replaces the old one in place: the sack keeps its water (clamped), the spot stays', () => {
  const w = wallAt(), p = placedPump(w), spot = { ...p.placed };
  p.sack = 18; setPumpStep(p, 2);
  expect(p.sack).toBe(18); expect(p.placed).toEqual(spot); expect(pumpSpec(p).tank).toBe(40);
  setPumpStep(p, 3); expect(p.sack).toBe(18); expect(p.fuel).toBe(0);
  p.sack = 70; p.fuel = 4; setPumpStep(p, 1); expect(p.sack).toBe(20); expect(p.fuel).toBe(0); expect(p.step).toBe(1); // (a smaller sack clamps; only motors hold fuel)
  const c = newPump(); c.sack = 5; setPumpStep(c, 3); expect(c.placed).toBeNull(); expect(c.sack).toBe(5); // a carried one becomes the new one
});

test('foot pump: 5 sips/s, a sack of 40 (a whole wall in one trip)', () => {
  const w = wallAt(), p = stepPump(w, 2);
  expect(pumpTick(p, w, 1)).toBeCloseTo(5); expect(p.sack).toBeCloseTo(5); expect(isMotor(p)).toBe(false);
  expect(pumpTick(p, w, 100)).toBeCloseTo(35); expect(p.sack).toBe(40); expect(w.water).toBeCloseTo(0); expect(pumpBlock(p, w)).toBe('full');
});

test('motor pump: pumps 8 sips/s and burns 1 fuel per 16 sips; no fuel, no water', () => {
  const w = wallAt(), p = stepPump(w, 3);
  expect(pumpBlock(p, w)).toBe('fuel'); expect(pumpTick(p, w, 1)).toBe(0); expect(p.running).toBe(false);
  p.fuel = 10;
  expect(pumpTick(p, w, 1)).toBeCloseTo(8); expect(p.fuel).toBeCloseTo(9.5); expect(p.sack).toBeCloseTo(8); expect(p.running).toBe(true);
  expect(pumpTick(p, w, 0.5)).toBeCloseTo(4); expect(p.fuel).toBeCloseTo(9.25);
});
test('motor pump stops when the fuel runs out, when the sack is full and when the wall is dry', () => {
  const w = wallAt(), p = stepPump(w, 3);
  p.fuel = 0.75; // 12 sips of fuel
  expect(pumpTick(p, w, 5)).toBeCloseTo(12); expect(p.fuel).toBe(0); expect(p.running).toBe(true); // it pumped all it could this tick
  expect(pumpBlock(p, w)).toBe('fuel'); expect(pumpTick(p, w, 1)).toBe(0); expect(p.running).toBe(false);
  const w2 = wallAt(), q = stepPump(w2, 3); q.fuel = 10; q.sack = 78;
  expect(pumpTick(q, w2, 5)).toBeCloseTo(2); expect(q.sack).toBe(80); expect(q.fuel).toBeCloseTo(10 - 2 / 16); // only what fits is burnt for
  expect(pumpBlock(q, w2)).toBe('full'); expect(pumpTick(q, w2, 1)).toBe(0); expect(q.running).toBe(false);
  const w3 = wallAt(3), r = stepPump(w3, 3); r.fuel = 10;
  expect(pumpTick(r, w3, 2)).toBeCloseTo(3); expect(r.fuel).toBeCloseTo(10 - 3 / 16); expect(pumpBlock(r, w3)).toBe('dry'); expect(pumpTick(r, w3, 1)).toBe(0); expect(r.running).toBe(false);
  const c = newPump(3); c.fuel = 5; expect(pumpBlock(c, w)).toBe('carried'); expect(pumpTick(c, w, 1)).toBe(0); expect(c.fuel).toBe(5); // a carried motor does not run
});
test('a full tank pumps 80 sips (a full sack) on 5 of its 10 fuel', () => {
  const w = makeWall({ x: 0, y: 1, z: 0 }, 0, { water: 200, cap: 200, floor: -1 }), p = stepPump(w, 3); p.fuel = 10;
  let total = 0; for (let i = 0; i < 200; i++) total += pumpTick(p, w, 0.1);
  expect(total).toBeCloseTo(80); expect(p.sack).toBe(80); expect(p.fuel).toBeCloseTo(5, 6);
});

test('F adds fuel to the motor: from the can only, up to 10; sand is no fuel any more', () => {
  const w = wallAt(), p = stepPump(w, 3), c = { can: 6 }, sand = { carried: 9, sack: 15 };
  expect(addFuel(p, c)).toEqual({ ok: true, added: 6 }); expect(p.fuel).toBe(6); expect(c.can).toBe(0);
  expect(addFuel(p, c)).toMatchObject({ ok: false, reason: 'empty' });
  c.can = 10; expect(addFuel(p, c).added).toBe(4); expect(p.fuel).toBe(10); expect(c.can).toBe(6);
  expect(addFuel(p, c)).toMatchObject({ ok: false, reason: 'full' }); expect(c.can).toBe(6);
  expect(sand).toEqual({ carried: 9, sack: 15 }); // (addFuel never touches sand)
  expect(fuelBlock(stepPump(w, 2), 5)).toBe('none'); expect(fuelBlock(newPump(3), 5)).toBe('none'); // only a placed motor takes fuel
});

test('pump save: step, sack, fuel and spot round trip; the sack and fuel are capped to what you own; fuel only for motors', () => {
  const p = { ...newPump(3), sack: 33.3, fuel: 6.5, placed: { x: 1, y: 2, n: 0.5 } };
  expect(pumpFromSave(JSON.parse(JSON.stringify(pumpToSave(p))), 3)).toEqual(p);
  expect(pumpFromSave({ sack: 999, fuel: 99 }, 3)).toMatchObject({ sack: 80, fuel: 10 });
  expect(pumpFromSave({ sack: 999, fuel: 5 }, 2)).toMatchObject({ sack: 40, fuel: 0 });
  expect(pumpFromSave({ sack: 999 }, 1).sack).toBe(20); expect(pumpFromSave({ sack: 5, fuel: -3 }, 3).fuel).toBe(0);
  expect(pumpFromSave({ sack: 5 }, 0).step).toBe(1);
});
test('save and load: the pump step comes back with the upgrades; an old save with pump 1 stays a hand pump', () => {
  const hf = new Heightfield(), player = spawnState(hf);
  const up = newUpgrades(); up.levels.tool = 4; up.levels.wall = 1; up.shop.pump = 3;
  const str = serialize({ heightfield: hf, player, sand: { pile: 1, carried: 0 }, surv: { water: 50, mugSips: 3 }, upgrades: up, wallet: { money: 12 }, pump: { ...newPump(3), sack: 60, fuel: 7.25 } });
  const l = deserialize(str, new Heightfield());
  expect(l.upgrades.shop.pump).toBe(3); expect(l.pump).toMatchObject({ step: 3, sack: 60, fuel: 7.25, placed: null });
  const old = JSON.parse(str); old.upgrades.shop.pump = 1; delete old.pump.fuel; old.pump.sack = 12;
  const o = deserialize(JSON.stringify(old), new Heightfield());
  expect(o.upgrades.shop.pump).toBe(1); expect(o.pump).toMatchObject({ step: 1, sack: 12, fuel: 0 }); expect(statsFor(o.upgrades).pumpStep).toBe(1);
  // steps past the ladder, or a pump without the wall, are not loaded
  expect(sanitizeUpgrades({ bank: 0, levels: { tool: 4, wall: 1 }, shop: { pump: 6 } }).shop.pump).toBe(5);
  expect(sanitizeUpgrades({ bank: 0, levels: { tool: 4 }, shop: { pump: 2 } }).shop.pump).toBe(0);
});

test('placement footprint follows the pump: the ghost of a motor keeps its (longer) reach on the wall top', () => {
  const w = wallAt(), [ax, ay] = corners(w)[2], [bx, by] = corners(w)[3];
  const top = localToDir(w, (ax + bx) / 2, (ay + by) / 2);
  const pos = new THREE.Vector3(top.x, top.y, top.z).multiplyScalar(R + WALL_TOP);
  const eye = pos.clone().multiplyScalar((R + WALL_TOP + 1.7) / (R + WALL_TOP));
  const ground = (d) => WALL_TOP;
  const spec = PUMPS[2], s = pumpSpot(w, eye, new THREE.Vector3(0, -1, 0), pos, 5, ground, spec);
  expect(s.valid).toBe(true);
  const seen = []; pumpSpot(w, eye, new THREE.Vector3(0, -1, 0), pos, 5, (d) => { seen.push(d); return WALL_TOP; }, spec);
  expect(seen.length).toBeGreaterThan(0);
});

test('the double motor pump: 16 sips/s, sack 160, tank 20 fuel, burns 1 fuel/s, swaps in place, prompts and saves', () => {
  const w = wallAt(), p = placedPump(w), spot = { ...p.placed };
  setPumpStep(p, 3); p.sack = 50; p.fuel = 9;
  setPumpStep(p, 4);
  expect(p.sack).toBe(50); expect(p.fuel).toBe(9); expect(p.placed).toEqual(spot); expect(isMotor(p)).toBe(true); // swapped in place
  expect(pumpSpec(p)).toMatchObject({ rate: 16, tank: 160, fuel: 20, look: 'motor2' }); expect(fuelMax(p)).toBe(20); expect(fuelMax(newPump(3))).toBe(10);
  // the tank takes 20: F adds up to it
  const c = { can: 40 };
  expect(fuelBlock(p, c.can)).toBe(null); expect(addFuel(p, c).added).toBe(11); expect(p.fuel).toBe(20); expect(c.can).toBe(29);
  expect(fuelBlock(p, c.can)).toBe('full'); expect(addFuel(p, c).reason).toBe('full');
  // 16 sips a second, 1 fuel a second
  w.water = 40; p.sack = 0;
  expect(pumpTick(p, w, 1)).toBeCloseTo(16); expect(p.sack).toBeCloseTo(16); expect(p.fuel).toBeCloseTo(19); expect(p.running).toBe(true);
  // a full tank fills the 160 sack (10 of its 20 fuel x 16 sips) when the wall has the water
  const q = newPump(4); q.placed = { x: 0, y: 0, n: 0 }; q.fuel = 20; const big = { water: 1000 };
  let got = 0; for (let i = 0; i < 12; i++) got += pumpTick(q, big, 1);
  expect(got).toBeCloseTo(160); expect(q.sack).toBe(160); expect(q.fuel).toBeCloseTo(10); expect(q.running).toBe(false);
  // going down a step clamps the fuel to the smaller tank; the sack to the smaller sack
  const r = newPump(4); r.fuel = 18; r.sack = 150; setPumpStep(r, 3); expect(r.fuel).toBe(10); expect(r.sack).toBe(80);
  // save round trip clamps fuel to 20 and sack to 160
  expect(pumpFromSave({ sack: 999, fuel: 99 }, 4)).toMatchObject({ step: 4, sack: 160, fuel: 20 });
  expect(pumpFromSave({ sack: 150, fuel: 15.5 }, 4)).toMatchObject({ sack: 150, fuel: 15.5 });
  expect(pumpFromSave({ sack: 150, fuel: 15.5 }, 3)).toMatchObject({ sack: 80, fuel: 10 });
  const hf = new Heightfield(), player = spawnState(hf), up = newUpgrades(); up.levels.tool = 4; up.levels.wall = 1; up.shop.pump = 4;
  const str = serialize({ heightfield: hf, player, sand: { pile: 1, carried: 0 }, surv: { water: 50, mugSips: 3 }, upgrades: up, wallet: { money: 12 }, pump: { ...newPump(4), sack: 120, fuel: 17.5 } });
  const l = deserialize(str, new Heightfield());
  expect(l.upgrades.shop.pump).toBe(4); expect(l.pump).toMatchObject({ step: 4, sack: 120, fuel: 17.5, placed: null });
});
