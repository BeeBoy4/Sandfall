import { test, expect } from 'vitest';
import { newPail, scoopBlock, scoopSeawater, pourBlock, pourPail, pailToSave, pailFromSave } from '../src/game/pail.js';
import { makeWall } from '../src/game/wall.js';
import { newEvaporator } from '../src/game/evaporator.js';
import { SCOOP_SIPS, EVAP_TANK } from '../src/config.js';

const wall = (water = 40) => makeWall({ x: 0, y: 1, z: 0 }, 0, { water, cap: 40, floor: -1 });

test('scooping fills the pail with one scoop and drains the wall', () => {
  const p = newPail(), w = wall();
  expect(scoopSeawater(p, w)).toEqual({ ok: true, taken: SCOOP_SIPS });
  expect(p.sips).toBe(SCOOP_SIPS); expect(w.water).toBe(40 - SCOOP_SIPS);
  expect(scoopSeawater(p, w)).toMatchObject({ ok: false, reason: 'full' });
});
test('only what is left is taken; a dry or missing wall gives nothing', () => {
  const p = newPail(), w = wall(1.5);
  expect(scoopSeawater(p, w).taken).toBe(1.5); expect(w.water).toBe(0);
  p.sips = 0; expect(scoopBlock(p, w)).toBe('dry'); expect(scoopBlock(p, null)).toBe('dry');
});
test('pouring puts the pail into the evaporator, only what fits', () => {
  const p = newPail(), e = newEvaporator(); p.sips = 4;
  expect(pourBlock(e, newPail())).toBe('empty');
  expect(pourPail(e, p)).toEqual({ ok: true, poured: 4 }); expect(e.tank).toBe(4); expect(p.sips).toBe(0); expect(e.used).toBe(true);
  e.tank = EVAP_TANK - 1; p.sips = 4;
  expect(pourPail(e, p).poured).toBe(1); expect(p.sips).toBe(3);
  expect(pourPail(e, p)).toMatchObject({ ok: false, reason: 'full' });
});
test('pail save round trip and bad data', () => {
  expect(pailFromSave(pailToSave({ sips: 2.5 })).sips).toBe(2.5);
  expect(pailFromSave(undefined).sips).toBe(0); expect(pailFromSave({ sips: 99 }).sips).toBe(SCOOP_SIPS); expect(pailFromSave({ sips: 'x' }).sips).toBe(0);
});
