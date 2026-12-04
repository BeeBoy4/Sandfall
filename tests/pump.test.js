import { test, expect } from 'vitest';
import * as THREE from 'three';
import { newPump, pumpSpot, placeBlock, placePump, pickUpPump, pumpBlock, pumpTick, pumpPourBlock, pourPump, pumpFromSave, pumpToSave, nearPump, distanceToPump } from '../src/game/pump.js';
import { makeWall, localToDir, corners, pickupBlock } from '../src/game/wall.js';
import { newEvaporator } from '../src/game/evaporator.js';
import { newInventory, held, selectSlot } from '../src/game/inventory.js';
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

test('slot 4: wall, then pump (owned, not placed), else pail', () => {
  const inv = newInventory(), sand = { carried: 0 };
  inv.wall = 'sandbag'; inv.slot = 3;
  expect(held(inv)).toBe('wall');
  inv.wallPlaced = true; expect(held(inv)).toBe('pail');
  inv.pump = true; expect(held(inv)).toBe('pump');
  inv.pumpPlaced = true; expect(held(inv)).toBe('pail');
  inv.pumpPlaced = false; inv.wallPlaced = false; expect(held(inv)).toBe('wall');
  inv.slot = 0; inv.wallPlaced = true; expect(selectSlot(inv, 3, sand).ok).toBe(true); expect(held(inv)).toBe('pump');
});

test('pump save data: round trip, old tank becomes the sack, bad data repaired', () => {
  const p = { sack: 4.2, placed: { x: 1.5, y: -2, n: 0.7 } };
  expect(pumpFromSave(JSON.parse(JSON.stringify(pumpToSave(p))))).toEqual(p);
  expect(pumpFromSave({ tank: 9 })).toEqual({ sack: 9, placed: null });
  expect(pumpFromSave(null)).toEqual(newPump()); expect(pumpFromSave({ sack: 'x', placed: { x: NaN, y: 0, n: 0 } })).toEqual(newPump());
  expect(pumpFromSave({ sack: 999 }).sack).toBe(PUMP_TANK); expect(pumpFromSave({ sack: -3 }).sack).toBe(0);
});
