import { test, expect } from 'vitest';
import { beyondHorizon, pickLod } from '../src/render/visibility.js';
import { LOD_FAR_DISTANCE } from '../src/config.js';

const v = (x, y, z) => ({ x, y, z });
const atAngle = (a) => ({ x: Math.sin(a), y: Math.cos(a), z: 0 });

test('chunk under camera is visible', () => { expect(beyondHorizon(v(0, 402, 0), v(0, 1, 0), 0.05, 1, 400)).toBe(false); });
test('chunk on far side is hidden', () => { expect(beyondHorizon(v(0, 402, 0), v(0, -1, 0), 0.05, 1, 400)).toBe(true); });
test('just past horizon is hidden, just inside is visible', () => {
  const R = 400, cam = v(0, R + 1.7, 0);
  const lim = Math.acos(R / (R + 1.7)) + Math.acos(R / (R + 1));
  expect(beyondHorizon(cam, atAngle(lim - 0.05 + 0.01), 0.01, 1, R)).toBe(false);
  expect(beyondHorizon(cam, atAngle(lim + 0.05 + 0.01), 0.01, 1, R)).toBe(true);
});
test('low chunks use a small minimum height', () => {
  expect(beyondHorizon(v(0, 450, 0), atAngle(Math.acos(400 / 450) + 0.05), 0.01, -20, 400)).toBe(true);
});
test('pickLod switches at LOD_FAR_DISTANCE', () => {
  expect(pickLod(100)).toBe(0); expect(pickLod(LOD_FAR_DISTANCE + 10)).toBe(1);
});
