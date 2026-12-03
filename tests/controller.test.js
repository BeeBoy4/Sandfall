import { test, expect } from 'vitest';
import * as THREE from 'three';
import { spawnState, stepPlayer, cameraFromPlayer } from '../src/player/controller.js';
import { Heightfield } from '../src/world/heightfield.js';
import { angleFromPole } from '../src/world/seabed.js';
import { WALK_SPEED, PLANET_RADIUS, EYE_HEIGHT, ISLAND_ANGLE } from '../src/config.js';

const hf = new Heightfield();
const idle = { moveX: 0, moveZ: 0, sprint: false, lookDX: 0, lookDY: 0 };
const run = (s, input, seconds, h = hf, each) => { for (let t = 0; t < seconds * 60; t++) { stepPlayer(s, input, 1 / 60, h); each?.(s); } return s; };
const validFrame = (s) => {
  const up = s.pos.clone().normalize();
  expect(Number.isFinite(s.pos.x + s.pos.y + s.pos.z)).toBe(true);
  expect(s.forward.length()).toBeCloseTo(1, 4);
  expect(Math.abs(s.forward.dot(up))).toBeLessThan(1e-3);
};

test('spawn is on land near the pole', () => {
  const s = spawnState(hf);
  expect(hf.heightAtDir(s.pos)).toBeGreaterThanOrEqual(0);
  expect(s.pos.length()).toBeCloseTo(PLANET_RADIUS + hf.heightAtDir(s.pos), 3);
});
test('walking forward on land moves the player', () => {
  const s = spawnState(hf); const start = s.pos.clone();
  run(s, { ...idle, moveZ: 1 }, 1);
  expect(s.pos.distanceTo(start)).toBeGreaterThan(WALK_SPEED * 0.9);
  expect(s.pos.distanceTo(start)).toBeLessThan(WALK_SPEED * 1.1);
});
test('cannot walk onto water', () => {
  const s = spawnState(hf);
  run(s, { ...idle, moveZ: 1 }, 20, hf, (p) => expect(hf.heightAtDir(p.pos)).toBeGreaterThanOrEqual(0));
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
  run(s, { ...idle, moveZ: 1 }, 3, hf, validFrame);
  expect(s.pos.z).toBeLessThan(0); // crossed over the pole
});
test('walking across face seams keeps a valid frame', () => {
  const allLand = { heightAtDir: () => 0.2 };
  const s = spawnState(hf);
  run(s, { ...idle, moveZ: 1, moveX: 0.3, sprint: true }, 120, allLand, validFrame);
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
