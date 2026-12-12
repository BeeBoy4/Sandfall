import { test, expect } from 'vitest';
import { swirlState } from '../src/render/swirl.js';
test('swirl fades in while pumping and out when it stops', () => {
  let f = 0;
  f = swirlState(true, f, 0.2, 0.4); expect(f).toBeCloseTo(0.5, 5);
  f = swirlState(true, f, 1, 0.4); expect(f).toBe(1);
  f = swirlState(false, f, 0.2, 0.4); expect(f).toBeCloseTo(0.5, 5);
  f = swirlState(false, f, 1, 0.4); expect(f).toBe(0);
});
