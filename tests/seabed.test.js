import { test, expect } from 'vitest';
import { seabedHeight, ringOf, angleFromPole } from '../src/world/seabed.js';
import { ISLAND_ANGLE } from '../src/config.js';

const atAngle = (a, phi = 0.3) => ({ x: Math.sin(a) * Math.cos(phi), y: Math.cos(a), z: Math.sin(a) * Math.sin(phi) });

test('pole is island land, ring angles map to rings', () => {
  expect(seabedHeight({ x: 0, y: 1, z: 0 })).toBeGreaterThanOrEqual(0.3);
  expect(ringOf(0.5)).toBe(0); expect(ringOf(1.0)).toBe(1); expect(ringOf(2.0)).toBe(2); expect(ringOf(3.0)).toBe(3);
});
test('angleFromPole', () => {
  expect(angleFromPole({ x: 0, y: 1, z: 0 })).toBeCloseTo(0);
  expect(angleFromPole({ x: 0, y: 0, z: 3 })).toBeCloseTo(Math.PI / 2);
});
test('island stays above 0.3 everywhere inside ISLAND_ANGLE*0.9', () => {
  for (let k = 0; k < 50; k++) expect(seabedHeight(atAngle(ISLAND_ANGLE * 0.9 * (k / 50), k))).toBeGreaterThanOrEqual(0.3);
});
test('ocean is never above -0.3 and gets deeper further out', () => {
  const avg = (a) => { let s = 0; for (let k = 0; k < 40; k++) { const h = seabedHeight(atAngle(a, k * 0.157)); expect(h).toBeLessThanOrEqual(-0.3); s += h; } return s / 40; };
  const r = [0.3, 1.2, 2.0, 3.0].map(avg);
  for (let i = 1; i < r.length; i++) expect(r[i]).toBeLessThan(r[i - 1]);
});
test('island peak is at most 0.6 m', () => { expect(seabedHeight({ x: 0, y: 1, z: 0 })).toBeLessThanOrEqual(0.6 + 1e-9); });
