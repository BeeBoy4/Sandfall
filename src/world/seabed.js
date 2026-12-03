// Natural seabed: home island at the north pole (+Y), ocean deepening outward in rings.
import { ISLAND_ANGLE, RING_ANGLES } from '../config.js';

export function angleFromPole(dir) {
  const l = Math.hypot(dir.x, dir.y, dir.z);
  return Math.acos(Math.max(-1, Math.min(1, dir.y / l)));
}

export function ringOf(angle) {
  for (let r = 0; r < RING_ANGLES.length; r++) if (angle < RING_ANGLES[r]) return r;
  return RING_ANGLES.length;
}

// Piecewise-linear depth profile (angle → height) outside the island.
const PROFILE = [
  [ISLAND_ANGLE, 0], [ISLAND_ANGLE + 0.02, -0.5], [0.70, -3], [1.57, -10], [2.44, -25], [Math.PI, -40],
];

function profile(a) {
  for (let k = 1; k < PROFILE.length; k++) {
    const [a1, h1] = PROFILE[k];
    if (a <= a1) { const [a0, h0] = PROFILE[k - 1]; return h0 + ((a - a0) / (a1 - a0)) * (h1 - h0); }
  }
  return PROFILE[PROFILE.length - 1][1];
}

// Deterministic 3D value noise in [-1, 1].
function hash(x, y, z) {
  let h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295 * 2 - 1;
}
const fade = (t) => t * t * (3 - 2 * t);
function valueNoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const tx = fade(x - xi), ty = fade(y - yi), tz = fade(z - zi);
  let r = 0;
  for (let dx = 0; dx < 2; dx++) for (let dy = 0; dy < 2; dy++) for (let dz = 0; dz < 2; dz++) {
    const w = (dx ? tx : 1 - tx) * (dy ? ty : 1 - ty) * (dz ? tz : 1 - tz);
    r += w * hash(xi + dx, yi + dy, zi + dz);
  }
  return r;
}

export function seabedHeight(dir) {
  const a = angleFromPole(dir);
  if (a < ISLAND_ANGLE) { const t = a / ISLAND_ANGLE; return 0.3 + 1.2 * (1 - t * t); }
  const l = Math.hypot(dir.x, dir.y, dir.z);
  const n = valueNoise((dir.x / l) * 40, (dir.y / l) * 40, (dir.z / l) * 40) * 0.3;
  return Math.min(-0.3, profile(a) + n);
}
