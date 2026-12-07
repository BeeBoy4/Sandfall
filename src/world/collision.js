// Solid things on the island: palm trunks, hourglass pillars, the workbench, the evaporator and the shop stall. Obstacles with a finite `top` (kind 'ring')
// can be jumped over; none are in use right now.
import * as THREE from 'three';
import { PALM_SPOTS, HOURGLASS_PILLARS, WORKBENCH_DIR, EVAPORATOR_DIR, SHOP_DIR, SHELF_DIR, CAULDRON_DIR, dirFromPole, groundDistance } from './landmarks.js';

export const PLAYER_RADIUS = 0.35;
const POLE = { x: 0, y: 1, z: 0 };

export const OBSTACLES = [
  ...PALM_SPOTS.map(([m, phi]) => ({ kind: 'circle', dir: dirFromPole(m, phi), radius: 0.45, top: Infinity })),
  ...HOURGLASS_PILLARS.map(([m, phi]) => ({ kind: 'circle', dir: dirFromPole(m, phi), radius: 0.6, top: Infinity })),
  { kind: 'circle', dir: WORKBENCH_DIR, radius: 0.75, top: Infinity },
  { kind: 'circle', dir: EVAPORATOR_DIR, radius: 0.95, top: Infinity },
  { kind: 'circle', dir: SHOP_DIR, radius: 1.5, top: Infinity }, // the counter and awning posts
  { kind: 'circle', dir: SHELF_DIR, radius: 1.2, top: Infinity }, // the trophy shelf
  { kind: 'circle', dir: CAULDRON_DIR, radius: 0.75, top: Infinity }, // the fuel cauldron on its fire
];

/** Change the radius of the solid circle at a landmark (the fuel cauldron grows with its Pot size upgrade). */
export function setObstacleRadius(dir, radius) { for (const o of OBSTACLES) if (o.dir === dir) o.radius = radius; }

/** Switch the solid circle at a landmark on or off (the fuel cauldron only stands once you own the motor pump): an off circle is never hit. */
export function setObstacleEnabled(dir, on) { for (const o of OBSTACLES) if (o.dir === dir) o.top = on ? Infinity : -Infinity; }

/** Is a player standing at dir (feet this high above the ground) inside an obstacle? */
export function blocked(dir, feetAboveGround, obstacles = OBSTACLES) {
  for (const o of obstacles) {
    if (feetAboveGround >= o.top) continue;
    if (o.kind === 'circle') {
      if (groundDistance(dir, o.dir) < o.radius + PLAYER_RADIUS) return true;
    } else {
      const d = groundDistance(dir, POLE);
      if (d > o.inner - PLAYER_RADIUS && d < o.outer + PLAYER_RADIUS) return true;
    }
  }
  return false;
}

const _n = new THREE.Vector3(), _up = new THREE.Vector3();
/** Outward direction (tangent to the ground at dir) away from the obstacle within `margin` metres of blocking dir, or null. */
export function obstacleNormal(dir, feetAboveGround, obstacles = OBSTACLES, margin = 0) {
  _up.set(dir.x, dir.y, dir.z).normalize();
  for (const o of obstacles) {
    if (feetAboveGround >= o.top) continue;
    if (o.kind === 'circle') {
      if (groundDistance(dir, o.dir) >= o.radius + PLAYER_RADIUS + margin) continue;
      _n.copy(_up).sub(o.dir);
    } else {
      const d = groundDistance(dir, POLE);
      if (!(d > o.inner - PLAYER_RADIUS - margin && d < o.outer + PLAYER_RADIUS + margin)) continue;
      _n.set(-_up.x, 1 - _up.y, -_up.z); // toward the pole
      if (d > (o.inner + o.outer) / 2) _n.negate();
    }
    _n.addScaledVector(_up, -_n.dot(_up));
    if (_n.lengthSq() < 1e-14) return null;
    return _n.normalize().clone();
  }
  return null;
}
