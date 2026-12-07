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
/** The work yard: the workbench, shop stall and evaporator stand together in a small triangle (about 6.6 m a side) to
 *  the left of the straight way out from where you wake up (spawn is 11 m from the pole, facing outward), 7 to 15 m
 *  from the spawn spot. The way ahead stays open, so is the way back to the hourglass. Use circles (2.6 / 3.2 / 2.8 m)
 *  never overlap; every station is 4 m or more from palms, pond and pillars. */
export const WORKBENCH_SPOT = [18.55, 0.245];
export const WORKBENCH_DIR = dirFromPole(...WORKBENCH_SPOT);
export const SHOP_SPOT = [21.15, 0.5547];
export const SHOP_DIR = dirFromPole(...SHOP_SPOT);
export const EVAPORATOR_SPOT = [24.95, 0.3181];
export const EVAPORATOR_DIR = dirFromPole(...EVAPORATOR_SPOT);
/** The trophy shelf (§7.19): left of the workbench, 6 m from it, its front facing the hourglass. */
export const SHELF_SPOT = [18.61, -0.1077];
export const SHELF_DIR = dirFromPole(...SHELF_SPOT);

/** The fuel cauldron (§7.21): at the back of the yard, behind the gap between the workbench and the trophy shelf: 5 m or more from every station's circle and 12 m from any palm. */
export const CAULDRON_SPOT = [23, 0.1];
export const CAULDRON_DIR = dirFromPole(...CAULDRON_SPOT);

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
