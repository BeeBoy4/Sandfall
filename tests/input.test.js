import { test, expect } from 'vitest';
import { filterLook } from '../src/player/input.js';
const calm = { dx: 3, dy: 1 };
test('filterLook drops a sudden bogus spike', () => {
  expect(filterLook(900, 3, calm)).toEqual({ dx: 0, dy: 0 });
  expect(filterLook(2, -1400, calm)).toEqual({ dx: 0, dy: 0 });
});
test('filterLook keeps normal flicks', () => { expect(filterLook(200, -40, calm)).toEqual({ dx: 200, dy: -40 }); });
test('filterLook keeps a fast real flick that builds up', () => {
  expect(filterLook(500, 10, { dx: 420, dy: 5 })).toEqual({ dx: 500, dy: 10 });
  expect(filterLook(900, 0, { dx: 850, dy: 0 })).toEqual({ dx: 900, dy: 0 });
  expect(filterLook(350, 0, calm)).toEqual({ dx: 350, dy: 0 });
});
