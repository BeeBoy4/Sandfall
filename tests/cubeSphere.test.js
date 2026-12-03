import { test, expect } from 'vitest';
import { dirToCell, cellToDir, cellFace, CELL_COUNT } from '../src/world/cubeSphere.js';
import { GRID_N } from '../src/config.js';

const ang = (a, b) => Math.acos(Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z));
const idx = (f, i, j) => f * GRID_N * GRID_N + j * GRID_N + i;

test('round trip cell -> dir -> cell', () => {
  for (const i of [0, 1234, CELL_COUNT - 1, CELL_COUNT / 2 + 77, idx(3, 5, 300)]) expect(dirToCell(cellToDir(i))).toBe(i);
});
test('north pole is on face +Y', () => {
  expect(cellFace(dirToCell({ x: 0, y: 1, z: 0 }))).toBe(2);
  expect(cellFace(dirToCell({ x: 0, y: 0, z: -1 }))).toBe(5);
});
test('cellToDir returns unit vectors', () => {
  const d = cellToDir(999);
  expect(Math.hypot(d.x, d.y, d.z)).toBeCloseTo(1, 6);
});
test('dirToCell accepts non-normalised input', () => {
  expect(dirToCell({ x: 0, y: 5, z: 0 })).toBe(dirToCell({ x: 0, y: 1, z: 0 }));
});
test('cells are roughly uniform', () => {
  const h = GRID_N / 2;
  const centre = ang(cellToDir(idx(0, h, h)), cellToDir(idx(0, h + 1, h)));
  const corner = ang(cellToDir(idx(0, 0, 0)), cellToDir(idx(0, 1, 0)));
  expect(Math.abs(centre - corner) / centre).toBeLessThan(0.4);
});
