import { test, expect } from 'vitest';
import * as THREE from 'three';
import { blocked, OBSTACLES } from '../src/world/collision.js';
import { PALM_SPOTS, HOURGLASS_PILLARS, dirFromPole, groundDistance } from '../src/world/landmarks.js';
import { Heightfield } from '../src/world/heightfield.js';
import { spawnState, stepPlayer } from '../src/player/controller.js';
import { scoop } from '../src/game/sand.js';
import { PLANET_RADIUS as R } from '../src/config.js';

const hf = new Heightfield();
const idle = { moveX: 0, moveZ: 0, sprint: false, lookDX: 0, lookDY: 0, jump: false };
const run = (s, input, sec, each) => { for (let t = 0; t < sec * 60; t++) { stepPlayer(s, input, 1 / 60, hf); each?.(s); } };
const feet = (s) => s.pos.length() - R - hf.groundHeight(s.pos);
const fromPole = (s) => groundDistance(s.pos, { x: 0, y: 1, z: 0 });
/** Player standing at `m` metres from the pole at compass phi, facing the given world tangent. */
function standAt(m, phi, facePole = true) {
  const s = spawnState(hf);
  const d = dirFromPole(m, phi);
  s.pos.copy(d).multiplyScalar(R + hf.groundHeight(d));
  const toPole = new THREE.Vector3(0, 1, 0).addScaledVector(d, -d.y).normalize();
  s.forward.copy(facePole ? toPole : toPole.negate());
  return s;
}

test('palm and pillar block, open ground does not', () => {
  const [m, phi] = PALM_SPOTS[0];
  expect(blocked(dirFromPole(m, phi), 0)).toBe(true);
  expect(blocked(dirFromPole(11, 0), 0)).toBe(false);
  const [pm, pphi] = HOURGLASS_PILLARS[0];
  expect(blocked(dirFromPole(pm, pphi), 5)).toBe(true);
  expect(OBSTACLES.length).toBe(PALM_SPOTS.length + HOURGLASS_PILLARS.length + 1);
});
test('ring blocks on the ground but not above its top', () => {
  expect(blocked(dirFromPole(6.2, 1), 0)).toBe(true);
  expect(blocked(dirFromPole(6.2, 1), 0.8)).toBe(false);
});
test('slides around a palm', () => {
  const [m, phi] = PALM_SPOTS[0];
  const s = standAt(m + 3, phi);
  // aim slightly off-centre so the trunk is hit (contact radius 0.8 m), holding only W
  for (const off of [0.05, 0.15, 0.25]) {
    const t = standAt(m + 3, phi);
    t.forward.applyAxisAngle(t.pos.clone().normalize(), off);
    const start = t.pos.clone();
    run(t, { ...idle, moveZ: 1 }, 3, (p) => expect(blocked(p.pos, 0)).toBe(false));
    expect(t.pos.distanceTo(start)).toBeGreaterThan(8);
  }
});
test('can jump into and out of the ring', () => {
  const s = standAt(8, 0.3);
  run(s, { ...idle, moveZ: 1 }, 2);
  expect(fromPole(s)).toBeGreaterThan(6.6);
  run(s, { ...idle, moveZ: 1, jump: true }, 0.5);
  run(s, { ...idle, moveZ: 1 }, 0.3);
  run(s, idle, 1);
  expect(fromPole(s)).toBeLessThan(5.8);
  s.forward.negate();
  run(s, { ...idle, moveZ: 1 }, 0.2);
  run(s, { ...idle, moveZ: 1, jump: true }, 0.5);
  run(s, { ...idle, moveZ: 1 }, 0.5);
  expect(fromPole(s)).toBeGreaterThan(6.6);
  expect(feet(s)).toBeLessThan(1e-6);
});
test('spawn is not inside any obstacle', () => {
  expect(blocked(spawnState(hf).pos, 0)).toBe(false);
});
test('scoop works from outside the ring', () => {
  const s = { pile: 50, carried: 0 };
  scoop(s, dirFromPole(7, 0).multiplyScalar(R));
  expect(s.carried).toBeGreaterThan(0);
});

test('a player stuck inside a pillar (old save) can walk out', () => {
  const [pm, pphi] = HOURGLASS_PILLARS[1];
  const s = standAt(pm + 0.2, pphi, false); // inside the pillar's contact circle, facing away from the pole
  expect(blocked(s.pos, 0)).toBe(true);
  run(s, { ...idle, moveZ: 1 }, 1);
  expect(blocked(s.pos, 0)).toBe(false);
});
test('landing on the ring band still lets you walk off it', () => {
  const s = standAt(6.3, 0.3); // feet inside the ring band, facing the pole
  expect(blocked(s.pos, 0)).toBe(true);
  run(s, { ...idle, moveZ: 1 }, 1);
  expect(blocked(s.pos, 0)).toBe(false);
});
