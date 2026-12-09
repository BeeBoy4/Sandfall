import { describe, it, expect } from 'vitest';
import { clampPoint } from './vcursor.js';

describe('clampPoint', () => {
  it('keeps points inside the viewport', () => {
    expect(clampPoint(10, 20, 800, 600)).toEqual({ x: 10, y: 20 });
  });
  it('clamps to the edges', () => {
    expect(clampPoint(-5, 9999, 800, 600)).toEqual({ x: 0, y: 599 });
    expect(clampPoint(900, -1, 800, 600)).toEqual({ x: 799, y: 0 });
  });
});
