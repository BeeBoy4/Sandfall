// Solid things on the island: palm trunks and hourglass pillars (always block) and the hourglass base ring
// (blocks unless you jump higher than its top).
import { PALM_SPOTS, HOURGLASS_PILLARS, dirFromPole, groundDistance } from './landmarks.js';

export const PLAYER_RADIUS = 0.35;
const POLE = { x: 0, y: 1, z: 0 };

export const OBSTACLES = [
  ...PALM_SPOTS.map(([m, phi]) => ({ kind: 'circle', dir: dirFromPole(m, phi), radius: 0.45, top: Infinity })),
  ...HOURGLASS_PILLARS.map(([m, phi]) => ({ kind: 'circle', dir: dirFromPole(m, phi), radius: 0.6, top: Infinity })),
  { kind: 'ring', inner: 5.8, outer: 6.6, top: 0.75 },
];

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
