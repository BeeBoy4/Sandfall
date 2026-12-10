import { test, expect } from 'vitest';
import * as THREE from 'three';
import { seabedColor } from '../src/render/seabedColor.js';

const at = (d) => seabedColor(d, { r: 0, g: 0, b: 0 });
const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

test('the ramp darkens with depth', () => {
  const l = [0, 1, 2.5, 5, 8].map((d) => lum(at(d)));
  for (let i = 1; i < l.length; i++) expect(l[i]).toBeLessThan(l[i - 1]);
});
test('8 m and deeper is the same deep colour', () => {
  const a = at(8), b = at(20);
  expect([b.r, b.g, b.b]).toEqual([a.r, a.g, a.b]);
});
test("the shallow end matches today's shallow sand", () => {
  const c = at(0), s = new THREE.Color('#d9c48d');
  for (const k of ['r', 'g', 'b']) expect(Math.abs(c[k] - s[k])).toBeLessThan(1 / 255);
});
