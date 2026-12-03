import { test, expect } from 'vitest';
import { filterLook } from '../src/player/input.js';
test('filterLook drops spikes', () => { expect(filterLook(900, 3)).toEqual({ dx: 0, dy: 0 }); expect(filterLook(2, -400)).toEqual({ dx: 0, dy: 0 }); });
test('filterLook keeps normal flicks', () => { expect(filterLook(200, -40)).toEqual({ dx: 200, dy: -40 }); });
