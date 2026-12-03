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
test('natural land never accepts sand, even below beach height', () => {
  const h = new Heightfield();
  // island edge: natural land between 0 and BEACH_HEIGHT
  let idx = -1;
  for (let a = 0.03; a < 0.06 && idx < 0; a += 0.0002) {
    const d = { x: 0, y: Math.cos(a), z: Math.sin(a) }, i = h.cellAt(d);
    if (h.seabed(i) >= 0 && h.seabed(i) < BEACH_HEIGHT) idx = i;
  }
  expect(idx).toBeGreaterThanOrEqual(0);
  const before = h.height(idx);
  
  h.addSand(cellToDir(idx), 0.01, 0.1);
  expect(h.height(idx)).toBe(before);
});
