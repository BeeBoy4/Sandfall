// Cube-sphere grid: 6 faces × GRID_N × GRID_N cells.
// Faces: 0=+X, 1=−X, 2=+Y, 3=−Y, 4=+Z, 5=−Z. Index = face*N*N + j*N + i.
import { GRID_N } from '../config.js';

const N = GRID_N;
export const CELL_COUNT = 6 * N * N;
const Q = Math.PI / 4;

// Face basis: cube point = normal + u*U + v*V
const FACES = [
  { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0] },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1] },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
  { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] },
];

export function faceOf(x, y, z) {
  const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
  if (ax >= ay && ax >= az) return x >= 0 ? 0 : 1;
  if (ay >= az) return y >= 0 ? 2 : 3;
  return z >= 0 ? 4 : 5;
}

const dot = (a, x, y, z) => a[0] * x + a[1] * y + a[2] * z;

/** Continuous face coords (warped, in [-1,1]) for a direction. */
export function dirToFaceUV(dir) {
  const f = faceOf(dir.x, dir.y, dir.z);
  const F = FACES[f];
  const d = dot(F.n, dir.x, dir.y, dir.z);
  const u = dot(F.u, dir.x, dir.y, dir.z) / d;
  const v = dot(F.v, dir.x, dir.y, dir.z) / d;
  return { face: f, u: Math.atan(u) / Q, v: Math.atan(v) / Q };
}

export function dirToCell(dir) {
  const { face, u, v } = dirToFaceUV(dir);
  const i = Math.min(N - 1, Math.max(0, Math.floor(((u + 1) / 2) * N)));
  const j = Math.min(N - 1, Math.max(0, Math.floor(((v + 1) / 2) * N)));
  return face * N * N + j * N + i;
}

/** Unit direction for warped face coords (u,v in [-1,1]). */
export function faceUVToDir(face, u, v, out = { x: 0, y: 0, z: 0 }) {
  const F = FACES[face];
  const cu = Math.tan(u * Q), cv = Math.tan(v * Q);
  const x = F.n[0] + cu * F.u[0] + cv * F.v[0];
  const y = F.n[1] + cu * F.u[1] + cv * F.v[1];
  const z = F.n[2] + cu * F.u[2] + cv * F.v[2];
  const l = Math.hypot(x, y, z);
  out.x = x / l; out.y = y / l; out.z = z / l;
  return out;
}

export function cellFace(index) { return Math.floor(index / (N * N)); }

export function cellToDir(index, out) {
  const face = cellFace(index);
  const r = index - face * N * N;
  const j = Math.floor(r / N), i = r - j * N;
  return faceUVToDir(face, ((i + 0.5) / N) * 2 - 1, ((j + 0.5) / N) * 2 - 1, out);
}

