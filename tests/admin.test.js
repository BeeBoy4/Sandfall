import { test, expect } from 'vitest';
import { classifyCell, classifyPoint, cellsAround } from '../src/game/admin.js';
import { Heightfield, CELL_SIZE } from '../src/world/heightfield.js';
import { cellToDir } from '../src/world/cubeSphere.js';
import { PLANET_RADIUS as R } from '../src/config.js';

const at = (a, phi = 0) => ({ x: Math.sin(a) * Math.sin(phi), y: Math.cos(a), z: Math.sin(a) * Math.cos(phi) });
const ang = (a, b) => { const la = Math.hypot(a.x, a.y, a.z), lb = Math.hypot(b.x, b.y, b.z); return Math.acos(Math.min(1, (a.x * b.x + a.y * b.y + a.z * b.z) / (la * lb))); };

test('classifyCell: island walk, open sea water, sunken-in-land cell walk', () => {
  const h = new Heightfield();
  expect(classifyCell(h, h.cellAt(at(0)))).toBe('walk');
  expect(classifyCell(h, h.cellAt(at(0.5)))).toBe('water');
  h.addSand(at(0.1), 1e5, 8);
  const c = h.cellAt(at(0.1));
  h.setHeight(c, -0.05);
  expect(classifyCell(h, c)).toBe('walk');
});
test('classifyCell: a cell just under water at the shore is almost', () => {
  const h = new Heightfield();
  const c = h.cellAt(at(0.3));
  h.setHeight(c, -0.1); // lone cell in the sea: surface stays under water
  expect(classifyCell(h, c)).toBe('almost');
});
test('cellsAround returns unique cells within the radius', () => {
  const d = at(0.2, 1), cells = cellsAround(d, 10);
  expect(new Set(cells).size).toBe(cells.length);
  expect(cells.length).toBeGreaterThan(20);
  for (const c of cells) expect(ang(cellToDir(c), d) * R).toBeLessThanOrEqual(10 + CELL_SIZE * 1.5);
});
test('classifyCell covers every cell around a seam and the pole', () => {
  const h = new Heightfield();
  for (const d of [{ x: Math.SQRT1_2, y: 0, z: Math.SQRT1_2 }, at(0), { x: 1, y: 1, z: 1 }]) {
    for (const c of cellsAround(d, 8)) expect(['walk', 'almost', 'water']).toContain(classifyCell(h, c));
  }
});

test('classifyPoint: shallow water right next to land is wade', () => {
  const h = new Heightfield();
  // walk out from the island along phi = 0 until the surface is just under water
  let a = 0.03; while (h.groundHeight(at(a)) >= 0) a += 0.05 / R;
  a += 0.2 / R;
  expect(classifyPoint(h, at(a))).toBe('wade');
  expect(classifyPoint(h, at(0.5))).toBe('water');
});
