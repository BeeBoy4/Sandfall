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
/** The workbench: a little ahead and to the left of where you wake up, clear of palms and the pond. */
export const WORKBENCH_SPOT = [15, 0.4];
export const WORKBENCH_DIR = dirFromPole(...WORKBENCH_SPOT);
/** The evaporator: west of the hourglass, 13 m out, clear of the pond, palms, pillars, the workbench and the spawn spot. */
export const EVAPORATOR_SPOT = [13, 4.35];
export const EVAPORATOR_DIR = dirFromPole(...EVAPORATOR_SPOT);

/** The shop stall: south of the hourglass, 14 m out, 8 m or more from the palms, pond, pillars, spawn, workbench and evaporator. */
export const SHOP_SPOT = [14, 3.15];
export const SHOP_DIR = dirFromPole(...SHOP_SPOT);

/** Ground distance in metres between two positions/directions on the planet. */
export function groundDistance(a, b) {
  return new THREE.Vector3(a.x, a.y, a.z).angleTo(new THREE.Vector3(b.x, b.y, b.z)) * R;
}

/** Palm trees: [metres from pole, compass angle]. Used by both drawing and collision. */
export const PALM_SPOTS = [[14, 1.2], [20, 2.0], [24, 2.9], [17, 3.7], [27, 4.4], [12, 5.1], [22, 5.8], [30, 0.6], [32, 3.2], [9, 2.5]];

/** Hourglass pillars: drawn at (cos a·6, sin a·6) in the hourglass frame, a = k·π/2 + π/4. */
export const HOURGLASS_PILLARS = [0, 1, 2, 3].map((k) => {
  const a = (k * Math.PI) / 2 + Math.PI / 4;
  return [6, Math.atan2(Math.cos(a) * 6, Math.sin(a) * 6)];
});
