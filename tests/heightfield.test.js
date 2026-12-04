import { test, expect } from 'vitest';
import { Heightfield } from '../src/world/heightfield.js';
import { cellFace, CELL_COUNT, cellToDir } from '../src/world/cubeSphere.js';
import { BEACH_HEIGHT, THROW_AMOUNT, THROW_RADIUS } from '../src/config.js';

const atAngle = (a, phi = 0.3) => ({ x: Math.sin(a) * Math.cos(phi), y: Math.cos(a), z: Math.sin(a) * Math.sin(phi) });
const sumDelta = (h) => { let s = 0; for (const i of h.changedCells()) s += h.height(i) - h.seabed(i); return s; };

test('fresh heightfield equals seabed and has no changed cells', () => {
  const h = new Heightfield();
  expect([...h.changedCells()].length).toBe(0);
  expect(h.height(12345)).toBe(h.seabed(12345));
});
test('addSand never exceeds BEACH_HEIGHT', () => {
  const h = new Heightfield();
  const touched = [];
  h.onChange((l) => touched.push(...l));
  h.addSand(atAngle(0.2), 1e6, 3);
  expect(touched.length).toBeGreaterThan(0);
  for (const i of touched) expect(h.height(i)).toBeLessThanOrEqual(BEACH_HEIGHT + 1e-6);
});
test('addSand conserves sand', () => {
  const h = new Heightfield();
  let used = h.addSand(atAngle(0.3), 7, 2);
  used += h.addSand(atAngle(0.3), 1e5, 2);
  expect(sumDelta(h)).toBeCloseTo(used, 3);
});
test('addSand on capped land uses 0', () => {
  const h = new Heightfield();
  h.addSand(atAngle(0.25), 1e6, 2);
  expect(h.addSand(atAngle(0.25), 10, 2)).toBe(0);
});
test('addSand onto natural island uses 0 when island above beach height', () => {
  const h = new Heightfield();
  expect(h.addSand({ x: 0, y: 1, z: 0 }, 10, 2)).toBe(0);
});
test('addSand spreads across a face seam', () => {
  const h = new Heightfield();
  const faces = new Set();
  h.onChange((l) => l.forEach((i) => faces.add(cellFace(i))));
  const s = Math.SQRT1_2;
  h.addSand({ x: s, y: 0.01, z: s }, 50, 4);
  expect(faces.has(0)).toBe(true);
  expect(faces.has(4)).toBe(true);
});
test('shallow spot becomes land after enough sand', () => {
  const h = new Heightfield();
  const d = atAngle(0.15);
  for (let k = 0; k < 3; k++) h.addSand(d, THROW_AMOUNT, THROW_RADIUS);
  expect(h.heightAtDir(d)).toBeGreaterThanOrEqual(0);
  expect(h.isLand(h.cellAt(d))).toBe(true);
  expect(h.isPlayerSand(h.cellAt(d))).toBe(true);
});
test('setHeight marks a cell changed', () => {
  const h = new Heightfield();
  h.setHeight(42, h.seabed(42) + 1);
  expect([...h.changedCells()]).toEqual([42]);
  expect(CELL_COUNT).toBeGreaterThan(42);
});
test('natural land never accepts sand', () => {
  const h = new Heightfield();
  // island edge: natural land between 0 and BEACH_HEIGHT
  let idx = -1;
  for (let phi = 0; phi < 6.28 && idx < 0; phi += 0.05) for (let a = 0.03; a < 0.06 && idx < 0; a += 0.0002) {
    const d = { x: Math.sin(a) * Math.sin(phi), y: Math.cos(a), z: Math.sin(a) * Math.cos(phi) }, i = h.cellAt(d);
    if (h.seabed(i) >= 0) idx = i; // the shore edge (about 0.3 m, the same as BEACH_HEIGHT)
  }
  expect(idx).toBeGreaterThanOrEqual(0);
  const before = h.height(idx);
  
  h.addSand(cellToDir(idx), 0.01, 0.1);
  expect(h.height(idx)).toBe(before);
});

// ---- Part 1: shared ground surface ----
import { faceUVToDir } from '../src/world/cubeSphere.js';
import { GRID_N } from '../src/config.js';
const N = GRID_N;
const cidx = (f, i, j) => f * N * N + j * N + i;
const cornerDir = (f, i, j) => faceUVToDir(f, (i / N) * 2 - 1, (j / N) * 2 - 1);
const same = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z) < 1e-9;
function matchingCorners(f, i, j) {
  const d = cornerDir(f, i, j), out = [];
  for (let g = 0; g < 6; g++) if (g !== f) for (let a = 0; a <= N; a += N) for (let b = 0; b <= N; b++) {
    if (same(cornerDir(g, a, b), d)) out.push([g, a, b]);
    if (same(cornerDir(g, b, a), d)) out.push([g, b, a]);
  }
  return out;
}

test('cornerHeight is the mean of the 4 touching cells when all are under water', () => {
  const h = new Heightfield();
  h.setHeight(cidx(2, 99, 99), -0.4); h.setHeight(cidx(2, 100, 99), -2);
  const mean = (h.height(cidx(2, 99, 99)) + h.height(cidx(2, 100, 99)) + h.height(cidx(2, 99, 100)) + h.height(cidx(2, 100, 100))) / 4;
  expect(h.cornerHeight(2, 100, 100)).toBeCloseTo(mean, 5);
});
test('cornerHeight takes the highest cell when any touching cell is land', () => {
  const h = new Heightfield();
  h.setHeight(cidx(2, 99, 99), 0.4); h.setHeight(cidx(2, 100, 99), -0.2);
  expect(h.cornerHeight(2, 100, 100)).toBeCloseTo(0.4, 5);
});
test('seam corner is identical from both faces', () => {
  const h = new Heightfield();
  const m = matchingCorners(0, N, 200);
  expect(m.length).toBeGreaterThan(0);
  for (const [g, a, b] of m) expect(h.cornerHeight(g, a, b)).toBeCloseTo(h.cornerHeight(0, N, 200), 6);
  const c = matchingCorners(0, N, N);
  expect(c.length).toBeGreaterThanOrEqual(2);
  for (const [g, a, b] of c) expect(h.cornerHeight(g, a, b)).toBeCloseTo(h.cornerHeight(0, N, N), 6);
});
test('groundHeight equals cornerHeight at a corner and is continuous across a seam', () => {
  const h = new Heightfield();
  expect(h.groundHeight(cornerDir(3, 40, 77))).toBeCloseTo(h.cornerHeight(3, 40, 77), 5);
  const s = Math.SQRT1_2, e = 1e-6;
  const a = h.groundHeight({ x: s + e, y: 0.2, z: s - e }), b = h.groundHeight({ x: s - e, y: 0.2, z: s + e });
  expect(Math.abs(a - b)).toBeLessThan(0.01);
});
test('no invisible wall: a sunken cell inside new land is standable', () => {
  const h = new Heightfield();
  const d = { x: 0, y: Math.cos(0.1), z: Math.sin(0.1) };
  h.addSand(d, 1e5, 8);
  const c = h.cellAt(d);
  h.setHeight(c, -0.05);
  expect(h.isLand(c)).toBe(false);
  expect(h.standable(cellToDir(c))).toBe(true);
});
test('standable is false over open sea and true on the island', () => {
  const h = new Heightfield();
  expect(h.standable({ x: 0, y: 1, z: 0 })).toBe(true);
  expect(h.standable({ x: 0, y: Math.cos(0.5), z: Math.sin(0.5) })).toBe(false);
});
test('cornerInfo marks player sand', () => {
  const h = new Heightfield();
  const d = { x: 0, y: Math.cos(0.1), z: Math.sin(0.1) };
  h.addSand(d, 1e5, 8);
  const c = h.cellAt(d), f = Math.floor(c / (N * N)), r = c % (N * N);
  expect(h.cornerInfo(f, r % N, Math.floor(r / N)).playerSand).toBe(true);
  expect(h.cornerInfo(2, N / 2, N / 2).playerSand).toBe(false);
});

test('groundHeight uses the same two triangles as the terrain mesh (split along corner10–corner01)', () => {
  const h = new Heightfield();
  // make the 4 corners around cell (300,300) on face 2 uneven
  for (let i = 298; i <= 302; i++) for (let j = 298; j <= 302; j++) h.setHeight(cidx(2, i, j), ((i * 7 + j * 13) % 5) / 5 - 0.4);
  const h00 = h.cornerHeight(2, 300, 300), h10 = h.cornerHeight(2, 301, 300), h01 = h.cornerHeight(2, 300, 301), h11 = h.cornerHeight(2, 301, 301);
  for (const [fx, fy] of [[0.2, 0.3], [0.5, 0.5], [0.8, 0.7], [0.1, 0.85]]) {
    const want = fx + fy <= 1 ? h00 + (h10 - h00) * fx + (h01 - h00) * fy : h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fy);
    const d = faceUVToDir(2, ((300 + fx) / N) * 2 - 1, ((300 + fy) / N) * 2 - 1);
    expect(h.groundHeight(d)).toBeCloseTo(want, 5);
  }
});
