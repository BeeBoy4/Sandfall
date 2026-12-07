import { test, expect } from 'vitest';
import * as THREE from 'three';
import { blocked, OBSTACLES } from '../src/world/collision.js';
import { PALM_SPOTS, HOURGLASS_PILLARS, WORKBENCH_DIR, EVAPORATOR_DIR, SHOP_DIR, SHELF_DIR, CAULDRON_DIR, POND_DIR, dirFromPole, groundDistance } from '../src/world/landmarks.js';
import { Heightfield } from '../src/world/heightfield.js';
import { spawnState, stepPlayer } from '../src/player/controller.js';
import { scoop } from '../src/game/sand.js';
import { PLANET_RADIUS as R, EVAP_RANGE, SHOP_RANGE, TREASURE, FUEL, HOPPER_RANGE } from '../src/config.js';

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
  expect(OBSTACLES.length).toBe(PALM_SPOTS.length + HOURGLASS_PILLARS.length + 5); // + workbench + evaporator + shop stall + trophy shelf + fuel cauldron
});
test('the workbench is solid, on dry land, and clear of palms, pond and spawn', () => {
  expect(blocked(WORKBENCH_DIR, 0)).toBe(true);
  expect(hf.groundHeight(WORKBENCH_DIR)).toBeGreaterThan(0);
  for (const [m, phi] of PALM_SPOTS) expect(groundDistance(WORKBENCH_DIR, dirFromPole(m, phi))).toBeGreaterThan(3);
  expect(groundDistance(WORKBENCH_DIR, POND_DIR)).toBeGreaterThan(8);
  expect(groundDistance(WORKBENCH_DIR, dirFromPole(11, 0))).toBeGreaterThan(3);
});
test('the work yard: five stations on dry land, close to spawn, clear of everything, use circles apart', () => {
  const BENCH_RANGE = 2.6; // main.js
  const st = [[WORKBENCH_DIR, BENCH_RANGE], [EVAPORATOR_DIR, EVAP_RANGE], [SHOP_DIR, SHOP_RANGE], [SHELF_DIR, TREASURE.shelfRange], [CAULDRON_DIR, FUEL.range]];
  const spawn = spawnState(hf).pos;
  const obstacles = [...PALM_SPOTS.map(([m, phi]) => dirFromPole(m, phi)), ...HOURGLASS_PILLARS.map(([m, phi]) => dirFromPole(m, phi)), POND_DIR];
  for (const [d, range] of st) {
    expect(hf.groundHeight(d)).toBeGreaterThan(0.3);
    expect(blocked(d, 0)).toBe(true);
    expect(groundDistance(d, spawn)).toBeLessThan(16); // a short walk from where you wake up
    expect(groundDistance(d, { x: 0, y: 1, z: 0 })).toBeGreaterThan(15); // not between spawn and the hourglass
    for (const o of obstacles) expect(groundDistance(d, o)).toBeGreaterThan(range + 1.2);
  }
  for (let i = 0; i < st.length; i++) for (let j = i + 1; j < st.length; j++) {
    expect(groundDistance(st[i][0], st[j][0])).toBeGreaterThan(st[i][1] + st[j][1] + 0.5); // standing at one is never in range of another
  }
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

test('the hourglass base has no ring: you can walk straight in between the pillars', () => {
  const s = standAt(8, 0.3);
  run(s, { ...idle, moveZ: 1 }, 1.2);
  expect(fromPole(s)).toBeLessThan(2);
});
test('a ring obstacle (generic) can be jumped but blocks on the ground', () => {
  const ring = [{ kind: 'ring', inner: 5.8, outer: 6.6, top: 0.75 }];
  expect(blocked(dirFromPole(6.2, 1), 0, ring)).toBe(true);
  expect(blocked(dirFromPole(6.2, 1), 0.8, ring)).toBe(false);
});

test('the fuel cauldron: solid, on dry land, 5 m clear of every other station circle and the evaporator funnel, 12 m from palms', () => {
  expect(blocked(CAULDRON_DIR, 0)).toBe(true);
  expect(hf.groundHeight(CAULDRON_DIR)).toBeGreaterThan(0.3);
  expect(groundDistance(CAULDRON_DIR, WORKBENCH_DIR)).toBeGreaterThan(5); expect(groundDistance(CAULDRON_DIR, SHELF_DIR)).toBeGreaterThan(5.5);
  expect(groundDistance(CAULDRON_DIR, EVAPORATOR_DIR)).toBeGreaterThan(FUEL.range + EVAP_RANGE + 0.5); expect(groundDistance(CAULDRON_DIR, SHOP_DIR)).toBeGreaterThan(FUEL.range + SHOP_RANGE + 0.5);
  for (const [m, phi] of PALM_SPOTS) expect(groundDistance(CAULDRON_DIR, dirFromPole(m, phi))).toBeGreaterThan(10);
});

test('the fully grown cauldron (Pot size 3, x1.45) is still reachable and clear of every other solid and use circle', () => {
  const r = 0.75 * Math.max(...FUEL.scaleSteps);
  expect(r + 0.35).toBeLessThan(FUEL.range - 0.5); // you can stand against it and still be in range
  for (const o of OBSTACLES) if (o.dir !== CAULDRON_DIR) expect(groundDistance(CAULDRON_DIR, o.dir)).toBeGreaterThan(r + o.radius + 1);
  for (const [d, range] of [[WORKBENCH_DIR, 2.6], [EVAPORATOR_DIR, EVAP_RANGE], [SHOP_DIR, SHOP_RANGE], [SHELF_DIR, TREASURE.shelfRange]]) expect(groundDistance(CAULDRON_DIR, d)).toBeGreaterThan(FUEL.range + range + 0.5);
});
