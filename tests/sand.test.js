import { test, expect } from 'vitest';
import * as THREE from 'three';
import { tickPile, scoop, throwTarget, throwSand, newSandState, PILE_START } from '../src/game/sand.js';
import { Heightfield } from '../src/world/heightfield.js';
import { PILE_MAX, PILE_RATE, CARRY_MAX, PLANET_RADIUS as R, THROW_AMOUNT, THROW_RANGE, BEACH_HEIGHT } from '../src/config.js';

const atAngle = (a, h = 0) => new THREE.Vector3(0, Math.cos(a), Math.sin(a)).multiplyScalar(R + h);

test('pile grows and caps', () => {
  const s = newSandState();
  tickPile(s, 2); expect(s.pile).toBeCloseTo(Math.min(PILE_MAX, PILE_START + 2 * PILE_RATE));
  tickPile(s, PILE_MAX / PILE_RATE + 10); expect(s.pile).toBe(PILE_MAX);
});
test('scoop only near hourglass', () => {
  const far = { pile: 100, carried: 0 };
  scoop(far, atAngle(26 / R, 1)); expect(far.carried).toBe(0);
  const near = { pile: 100, carried: 0 };
  scoop(near, atAngle(2 / R, 1)); expect(near.carried).toBe(CARRY_MAX); expect(near.pile).toBe(100 - CARRY_MAX);
  const small = { pile: 2, carried: CARRY_MAX - 3 };
  scoop(small, atAngle(1 / R, 1)); expect(small.carried).toBe(CARRY_MAX - 1); expect(small.pile).toBe(0);
});
test('only the hourglass is a sand source', () => {
  const hf = new Heightfield();
  for (let k = 0; k < 6; k++) hf.addSand(atAngle(0.1).normalize(), 50, 3);
  const s = { pile: 100, carried: 0 };
  scoop(s, atAngle(0.1, 0.5)); // standing on player-made sand
  scoop(s, atAngle(30 / R, 1)); // island, away from the hourglass
  expect(s.carried).toBe(0);
});
test('throw into shallows raises land', () => {
  const hf = new Heightfield();
  const s = { pile: 0, carried: 20 };
  const d = atAngle(0.15).normalize();
  for (let k = 0; k < 20; k++) throwSand(s, d, hf);
  expect(hf.isLand(hf.cellAt(d))).toBe(true);
  expect(s.carried).toBeLessThan(20);
});
test('throw onto capped land keeps sand in hand', () => {
  const hf = new Heightfield();
  const d = atAngle(0.15).normalize();
  hf.addSand(d, 1e6, 6);
  const s = { pile: 0, carried: 20 };
  const { used } = throwSand(s, d, hf);
  expect(used).toBe(0); expect(s.carried).toBe(20);
});
test('throw with empty hands does nothing', () => {
  const hf = new Heightfield();
  const s = { pile: 0, carried: 0 };
  expect(throwSand(s, atAngle(0.15).normalize(), hf).used).toBe(0);
});
test('throw uses at most THROW_AMOUNT', () => {
  const hf = new Heightfield();
  const s = { pile: 0, carried: CARRY_MAX };
  const { used } = throwSand(s, atAngle(0.3).normalize(), hf);
  expect(used).toBeCloseTo(THROW_AMOUNT, 3); expect(s.carried).toBeCloseTo(CARRY_MAX - THROW_AMOUNT, 3);
});
test('throwTarget hits the sea ahead when looking down', () => {
  const hf = new Heightfield();
  const a = 0.06, eye = atAngle(a, 0.3 + 1.7);
  const fwd = new THREE.Vector3(0, -Math.sin(a), Math.cos(a));
  const up = eye.clone().normalize();
  const view = fwd.clone().multiplyScalar(Math.cos(0.3)).addScaledVector(up, -Math.sin(0.3));
  const t = throwTarget(eye, view, hf);
  const dist = eye.clone().normalize().angleTo(t) * R;
  expect(dist).toBeGreaterThan(2); expect(dist).toBeLessThanOrEqual(THROW_RANGE);
});
test('throwTarget looking at the sky lands at max range', () => {
  const hf = new Heightfield();
  const a = 0.06, eye = atAngle(a, 2);
  const up = eye.clone().normalize();
  const fwd = new THREE.Vector3(0, -Math.sin(a), Math.cos(a));
  const view = fwd.clone().addScaledVector(up, 1).normalize();
  const t = throwTarget(eye, view, hf);
  expect(up.angleTo(t) * R).toBeGreaterThan(THROW_RANGE * 0.5);
  expect(up.angleTo(t) * R).toBeLessThanOrEqual(THROW_RANGE + 0.01);
  expect(BEACH_HEIGHT).toBeGreaterThan(0);
});
test('tiny float leftovers in the hand snap to zero', () => {
  // Reviewer's case: open-sea throws until the hand is empty.
  for (let k = 32; k < 60; k++) {
    const hf = new Heightfield();
    const s = { pile: 0, carried: CARRY_MAX };
    const d = atAngle(0.1 + k * 0.013).normalize();
    for (let t = 0; t < 4; t++) throwSand(s, d, hf);
    expect(s.carried === 0 || s.carried >= 1e-4).toBe(true);
  }
});
test('a throw never uses more than was thrown, even at a cube corner', () => {
  const hf = new Heightfield();
  const c = new THREE.Vector3(-1, -1, 1).normalize();
  const s = { pile: 0, carried: THROW_AMOUNT };
  const { used } = throwSand(s, c, hf);
  expect(used).toBeLessThanOrEqual(THROW_AMOUNT);
  expect(s.carried).toBeGreaterThanOrEqual(0);
});

test('the start is slow: the pile starts empty, gives 2 sand in 15 s, and you carry 2', () => {
  const s = newSandState();
  expect(s.pile).toBe(0);
  tickPile(s, 15); expect(s.pile).toBeCloseTo(2, 5);
  expect(CARRY_MAX).toBe(2);
});

// ---- Round 2: deep water needs the wall ----
import { canBuildAt } from '../src/game/sand.js';
import { DEEP_SAND_LIMIT } from '../src/config.js';
import { makeWall, drain, localToDir, level } from '../src/game/wall.js';
import { cellsInDisc } from '../src/world/heightfield.js';
const dirAt = (m) => new THREE.Vector3(0, Math.cos(m / R), Math.sin(m / R));
test('sand only builds where the water is shallower than DEEP_SAND_LIMIT', () => {
  const hf = new Heightfield();
  for (const c of cellsInDisc(dirAt(60), 6).keys()) hf.setHeight(c, -1.0);
  for (const c of cellsInDisc(dirAt(80), 6).keys()) hf.setHeight(c, -2.5);
  expect(canBuildAt(hf, dirAt(10))).toBe(true); // land
  expect(canBuildAt(hf, dirAt(60))).toBe(true); // 1 m of water
  expect(canBuildAt(hf, dirAt(80))).toBe(false); // 2.5 m
  for (const c of cellsInDisc(dirAt(60), 6).keys()) hf.setHeight(c, -DEEP_SAND_LIMIT - 0.01);
  expect(canBuildAt(hf, dirAt(60))).toBe(false);
});
test('no sand in or on a wall that still has water in it; a drained wall can be built in anywhere', () => {
  const hf = new Heightfield();
  for (const c of cellsInDisc(dirAt(80), 8).keys()) hf.setHeight(c, -3);
  const w = makeWall(dirAt(80), 0, { water: 10, cap: 10, floor: -3 });
  hf.setWall(w);
  const mid = localToDir(w, 0, 0), outside = localToDir(w, 7, 0);
  expect(canBuildAt(hf, mid, w)).toBe(false); // full of water, 3 m
  expect(canBuildAt(hf, mid, null)).toBe(false);
  drain(w, 5); expect(level(w)).toBeCloseTo(-1.5, 5);
  expect(canBuildAt(hf, mid, w)).toBe(false); // 1.5 m of water left on a 3 m floor
  drain(w, 4.9); expect(canBuildAt(hf, mid, w)).toBe(false); // a little water left: still no
  expect(canBuildAt(hf, localToDir(w, w.apothem, 0.1), w)).toBe(false); // nor on the wall top
  drain(w, 10); expect(canBuildAt(hf, mid, w)).toBe(true); // dry
  expect(canBuildAt(hf, outside, w)).toBe(false); // outside the wall the deep sea is still too deep
});
test('a throw just outside a wet wall whose spread would reach over it is refused', () => {
  const hf = new Heightfield();
  for (const c of cellsInDisc(dirAt(80), 12).keys()) hf.setHeight(c, -0.5); // shallow all round
  const w = makeWall(dirAt(80), 0, { water: 10, cap: 10, floor: -0.5 });
  hf.setWall(w);
  const near = localToDir(w, w.apothem + 1.2, 0), far = localToDir(w, w.apothem + 5, 0);
  expect(canBuildAt(hf, near, w, 1.5)).toBe(false);
  expect(canBuildAt(hf, far, w, 1.5)).toBe(true);
  drain(w, 10); expect(canBuildAt(hf, near, w, 1.5)).toBe(true);
});
test('the wall top over deep water is not buildable, even though you can stand on it', () => {
  const hf = new Heightfield();
  for (const c of cellsInDisc(dirAt(80), 8).keys()) hf.setHeight(c, -3);
  const w = makeWall(dirAt(80), 0, { water: 0, cap: 10, floor: -3 });
  hf.setWall(w);
  const band = localToDir(w, w.apothem, 0.1);
  expect(hf.groundHeight(band)).toBeGreaterThan(0);
  expect(canBuildAt(hf, band, w)).toBe(false);
});
