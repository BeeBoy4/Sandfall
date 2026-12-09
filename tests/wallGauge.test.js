import { test, expect } from 'vitest';
import { gaugePercent, gaugeScale } from '../src/render/wallGauge.js';
import { makeWall, pickupBlock } from '../src/game/wall.js';

test('gaugePercent: rounds, never shows 0 while water is left, clamps', () => {
  expect(gaugePercent(10, 10)).toBe(100);
  expect(gaugePercent(5, 10)).toBe(50);
  expect(gaugePercent(0.01, 100)).toBe(1);
  expect(gaugePercent(0, 10)).toBe(0);
  expect(gaugePercent(5, 0)).toBe(0);
  expect(gaugePercent(20, 10)).toBe(100);
});
test('gaugeScale: 0.7 m near, grows with distance, clamped', () => {
  expect(gaugeScale(2)).toBe(0.7);
  expect(gaugeScale(12)).toBeGreaterThan(0.7);
  expect(gaugeScale(500)).toBe(1.8);
});
test('pickupBlock is slot-independent: only water, sand and the pump block the pickup', () => {
  const w = makeWall({ x: 0, y: 1, z: 0 }, 0); w.water = 0;
  expect(pickupBlock(w, { placed: null })).toBeNull();
  expect(pickupBlock(w, { placed: { x: 0, y: 0 } })).toBe('pump');
});
