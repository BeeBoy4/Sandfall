import { test, expect } from 'vitest';
import * as THREE from 'three';
import { spawnState, stepPlayer, cameraFromPlayer } from '../src/player/controller.js';
import { Heightfield } from '../src/world/heightfield.js';
import { angleFromPole } from '../src/world/seabed.js';
import { WALK_SPEED, PLANET_RADIUS, EYE_HEIGHT, ISLAND_ANGLE } from '../src/config.js';

const hf = new Heightfield();
const idle = { moveX: 0, moveZ: 0, sprint: false, lookDX: 0, lookDY: 0 };
const run = (s, input, seconds, h = hf, each, obstacles) => { for (let t = 0; t < seconds * 60; t++) { stepPlayer(s, input, 1 / 60, h, obstacles); each?.(s); } return s; };
const validFrame = (s) => {
  const up = s.pos.clone().normalize();
  expect(Number.isFinite(s.pos.x + s.pos.y + s.pos.z)).toBe(true);
  expect(s.forward.length()).toBeCloseTo(1, 4);
  expect(Math.abs(s.forward.dot(up))).toBeLessThan(1e-3);
};

test('spawn is on land near the pole', () => {
  const s = spawnState(hf);
  expect(hf.groundHeight(s.pos)).toBeGreaterThanOrEqual(0);
  expect(s.pos.length()).toBeCloseTo(PLANET_RADIUS + hf.groundHeight(s.pos), 3);
});
test('walking forward on land moves the player', () => {
  const s = spawnState(hf); const start = s.pos.clone();
  run(s, { ...idle, moveZ: 1 }, 1);
  expect(s.pos.distanceTo(start)).toBeGreaterThan(WALK_SPEED * 0.9);
  expect(s.pos.distanceTo(start)).toBeLessThan(WALK_SPEED * 1.1);
});
test('cannot walk onto water', () => {
  const s = spawnState(hf);
  run(s, { ...idle, moveZ: 1 }, 20, hf, (p) => expect(hf.groundHeight(p.pos)).toBeGreaterThanOrEqual(0));
  expect(angleFromPole(s.pos)).toBeLessThan(ISLAND_ANGLE + 0.01);
});
test('can walk onto new sand', () => {
  const h = new Heightfield();
  for (let a = ISLAND_ANGLE - 0.005; a < 0.2; a += 2 / PLANET_RADIUS) h.addSand({ x: 0, y: Math.cos(a), z: Math.sin(a) }, 50, 3);
  const s = spawnState(h);
  run(s, { ...idle, moveZ: 1 }, 40, h);
  expect(angleFromPole(s.pos)).toBeGreaterThan(0.15);
});
test('walking over the pole keeps a valid frame', () => {
  const s = spawnState(hf);
  run(s, { ...idle, lookDX: Math.PI / 30 }, 0.5); // turn around 180°
  run(s, { ...idle, moveZ: 1 }, 3, hf, validFrame, []); // no obstacles: the hourglass stands on the pole
  expect(s.pos.z).toBeLessThan(0); // crossed over the pole
});
test('walking across face seams keeps a valid frame', () => {
  const allLand = { groundHeight: () => 0.2, standable: () => true };
  const s = spawnState(hf);
  run(s, { ...idle, moveZ: 1, moveX: 0.3, sprint: true }, 120, allLand, validFrame, []);
});
test('pitch is clamped', () => {
  const s = spawnState(hf);
  stepPlayer(s, { ...idle, lookDY: 100 }, 1 / 60, hf);
  expect(Math.abs(s.pitch)).toBeLessThanOrEqual(1.45);
});
test('camera sits at eye height and looks along forward', () => {
  const s = spawnState(hf);
  const cam = cameraFromPlayer(s);
  expect(cam.position.distanceTo(s.pos)).toBeCloseTo(EYE_HEIGHT, 4);
  const look = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
  expect(look.dot(s.forward)).toBeCloseTo(1, 4);
});

// ---- Part 1: jump + shared surface ----
import { JUMP_SPEED, GRAVITY } from '../src/config.js';
import * as require_cs from '../src/world/cubeSphere.js';
const elev = (s) => s.pos.length() - PLANET_RADIUS;

test('jump rises about 0.9 m and lands within 1.2 s', () => {
  const s = spawnState(hf); const start = elev(s);
  let apex = 0, landedAt = -1;
  for (let t = 0; t < 90; t++) {
    stepPlayer(s, { ...idle, jump: t === 0 }, 1 / 60, hf);
    apex = Math.max(apex, elev(s) - start);
    if (t > 2 && s.grounded && landedAt < 0) landedAt = t;
  }
  expect(apex).toBeGreaterThan(0.75); expect(apex).toBeLessThan(1.0);
  expect(landedAt).toBeGreaterThan(0); expect(landedAt).toBeLessThanOrEqual(72);
  expect(JUMP_SPEED ** 2 / (2 * GRAVITY)).toBeCloseTo(0.882, 2);
});
test('no jump while airborne', () => {
  const s = spawnState(hf); const start = elev(s);
  let apex = 0, sawGrounded = false;
  for (let t = 0; t < 120; t++) {
    stepPlayer(s, { ...idle, jump: true }, 1 / 60, hf);
    apex = Math.max(apex, elev(s) - start);
    if (t > 5 && s.grounded) sawGrounded = true;
  }
  expect(apex).toBeLessThan(1.0); expect(sawGrounded).toBe(true);
});
test('jumping toward water stops at the shore and lands', () => {
  const s = spawnState(hf);
  run(s, { ...idle, moveZ: 1 }, 8);
  run(s, { ...idle, moveZ: 1, jump: true }, 3);
  run(s, idle, 1);
  expect(hf.standable(s.pos)).toBe(true); expect(s.grounded).toBe(true);
});
test('stepPlayer snaps a resting player onto the surface', () => {
  const s = spawnState(hf);
  s.pos.setLength(s.pos.length() - 0.4);
  stepPlayer(s, idle, 1 / 60, hf);
  expect(Math.abs(elev(s) - hf.groundHeight(s.pos))).toBeLessThan(1e-6);
});
test('walks through a sunken cell inside new land', () => {
  const h = new Heightfield();
  for (let a = ISLAND_ANGLE - 0.005; a < 0.12; a += 2 / PLANET_RADIUS) h.addSand({ x: 0, y: Math.cos(a), z: Math.sin(a) }, 50, 5);
  const sunk = { x: 0, y: Math.cos(0.07), z: Math.sin(0.07) };
  h.setHeight(h.cellAt(sunk), -0.05);
  const s = spawnState(h);
  run(s, { ...idle, moveZ: 1 }, 20, h);
  expect(angleFromPole(s.pos)).toBeGreaterThan(0.09);
});

test('can walk along a one-cell-wide strip of sand', () => {
  const { faceUVToDir } = require_cs;
  const N = 640, uc = ((320.5) / N) * 2 - 1;
  const h = new Heightfield();
  // column 320 on the +Y face, from inside the island outward (v decreasing = +z)
  const vIsland = -(30 / PLANET_RADIUS) / (Math.PI / 4); // ~30 m from the pole
  for (let k = 0; k < 40; k++) {
    const v = vIsland - (k * 2) / N;
    const c = h.cellAt(faceUVToDir(2, uc, v));
    if (h.seabed(c) < 0) h.setHeight(c, 0.5);
  }
  const s = spawnState(h);
  const d = faceUVToDir(2, uc, vIsland);
  s.pos.set(d.x, d.y, d.z).multiplyScalar(PLANET_RADIUS + h.groundHeight(d));
  s.forward.set(0, 0, 1).addScaledVector(s.pos.clone().normalize(), -s.pos.clone().normalize().z).normalize();
  run(s, { ...idle, moveZ: 1 }, 20, h, undefined, []);
  expect(angleFromPole(s.pos) * PLANET_RADIUS).toBeGreaterThan(80);
});
