// Sand: the hourglass pile (the only sand source), carrying, and throwing into the sea.
import * as THREE from 'three';
import { PILE_RATE, PILE_MAX, CARRY_MAX, SCOOP_RANGE, THROW_AMOUNT, THROW_RADIUS, THROW_RANGE, PLANET_RADIUS as R } from '../config.js';

export const PILE_START = 60;
const POLE = new THREE.Vector3(0, 1, 0);

export function newSandState() { return { pile: PILE_START, carried: 0 }; }

export function tickPile(sand, dt) {
  sand.pile = Math.min(PILE_MAX, sand.pile + PILE_RATE * dt);
  return sand;
}

/** Ground distance (metres) from the hourglass at the north pole. */
export function distanceToHourglass(pos) {
  return POLE.angleTo(pos) * R;
}

export function scoop(sand, playerPos) {
  if (distanceToHourglass(playerPos) > SCOOP_RANGE) return sand;
  const take = Math.min(sand.pile, CARRY_MAX - sand.carried);
  if (take > 0) { sand.pile -= take; sand.carried += take; }
  return sand;
}

const _p = new THREE.Vector3(), _up = new THREE.Vector3(), _h = new THREE.Vector3();

/** Where thrown sand lands: first point where the view ray meets ground/sea within range, else max range ahead. */
export function throwTarget(eyePos, viewDir, heightfield) {
  const v = viewDir.clone().normalize();
  for (let t = 0.5; t <= THROW_RANGE; t += 0.5) {
    _p.copy(eyePos).addScaledVector(v, t);
    const surface = R + Math.max(0, heightfield.groundHeight(_p));
    if (_p.length() <= surface) return _p.clone().normalize();
  }
  _up.copy(eyePos).normalize();
  _h.copy(v).addScaledVector(_up, -v.dot(_up));
  if (_h.lengthSq() < 1e-6) return _up.clone();
  _h.normalize();
  return _p.copy(eyePos).addScaledVector(_h, THROW_RANGE).normalize().clone();
}

/** Throw up to THROW_AMOUNT at targetDir. Sand that can't land stays in hand. */
export function throwSand(sand, targetDir, heightfield) {
  const amount = Math.min(sand.carried, THROW_AMOUNT);
  if (amount <= 0) return { sand, used: 0 };
  const used = Math.min(amount, heightfield.addSand(targetDir, amount, THROW_RADIUS));
  sand.carried = Math.max(0, sand.carried - used);
  if (sand.carried < 1e-4) sand.carried = 0; // float leftovers from Float32 heights

  return { sand, used };
}
