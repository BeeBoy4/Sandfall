// Fixed places on the home island. The hourglass stands on the north pole (+Y).
import * as THREE from 'three';
import { PLANET_RADIUS as R, POND_OFFSET } from '../config.js';

/** Direction `metres` away from the north pole, toward compass angle phi. */
export function dirFromPole(metres, phi = 0) {
  const a = metres / R;
  return new THREE.Vector3(Math.sin(a) * Math.sin(phi), Math.cos(a), Math.sin(a) * Math.cos(phi));
}

export const HOURGLASS_DIR = new THREE.Vector3(0, 1, 0);
export const POND_DIR = dirFromPole(POND_OFFSET, Math.PI * 0.75);

/** Ground distance in metres between two positions/directions on the planet. */
export function groundDistance(a, b) {
  return new THREE.Vector3(a.x, a.y, a.z).angleTo(new THREE.Vector3(b.x, b.y, b.z)) * R;
}
