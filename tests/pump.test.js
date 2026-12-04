import { test, expect } from 'vitest';
import { newPump, pumpAim, pumpBlock, pumpTick, pumpPourBlock, pourPump, pumpFromSave, pumpToSave } from '../src/game/pump.js';
import { makeWall, level } from '../src/game/wall.js';
import { newEvaporator, pour, pourAmount } from '../src/game/evaporator.js';
import { newInventory, held, selectSlot, cycleSlot } from '../src/game/inventory.js';
import { PUMP_RATE, PUMP_TANK, PUMP_REACH, EVAP_TANK, PLANET_RADIUS as R } from '../src/config.js';

const wallAt = (water = 40) => { const w = makeWall({ x: 0, y: 1, z: 0 }, 0, { water, cap: 40, floor: -1 }); return w; };

test('pumping takes PUMP_RATE sips per second from the wall into the tank', () => {
  const w = wallAt(), p = newPump();
  expect(pumpTick(p, w, 1)).toBeCloseTo(PUMP_RATE); expect(p.tank).toBeCloseTo(2.5); expect(w.water).toBeCloseTo(37.5);
  pumpTick(p, w, 0.2); expect(p.tank).toBeCloseTo(3); expect(w.water).toBeCloseTo(37);
});
test('the tank caps at PUMP_TANK, and the pump stops when full', () => {
  const w = wallAt(), p = newPump(); p.tank = PUMP_TANK - 1;
  expect(pumpTick(p, w, 5)).toBeCloseTo(1); expect(p.tank).toBe(PUMP_TANK); expect(w.water).toBeCloseTo(39);
  expect(pumpBlock(p, w)).toBe('full'); expect(pumpTick(p, w, 1)).toBe(0);
});
test('an empty enclosure gives only what is left; no wall gives nothing', () => {
  const w = wallAt(1), p = newPump();
  expect(pumpTick(p, w, 2)).toBeCloseTo(1); expect(w.water).toBe(0); expect(p.tank).toBeCloseTo(1);
  expect(pumpBlock(p, w)).toBe('dry'); expect(pumpTick(p, w, 1)).toBe(0);
  expect(pumpBlock(newPump(), null)).toBe('dry');
});

test('aim: a ray down into the water inside the wall finds the surface point; outside or too far finds nothing', () => {
  const w = wallAt(), lv = level(w);
  const eye = { x: 0, y: R + 2, z: 1 }, down = (dz, dy) => { const l = Math.hypot(dz, dy); return { x: 0, y: -dy / l, z: dz / l }; };
  const hit = pumpAim(w, eye, down(0.4, 1));
  expect(hit).not.toBeNull();
  expect(Math.hypot(hit.x, hit.y, hit.z) - R).toBeCloseTo(lv, 1);
  expect(pumpAim(w, eye, down(6, 1))).toBeNull(); // lands outside the octagon
  expect(pumpAim(w, { x: 0, y: R + 2, z: 0 }, down(0.01, 1), 1)).toBeNull(); // out of reach
  expect(pumpAim(w, eye, { x: 0, y: 1, z: 0 })).toBeNull(); // looking up
  expect(pumpAim(null, eye, down(0.4, 1))).toBeNull();
  expect(pumpAim(wallAt(0), eye, down(0.4, 1))).toBeNull(); // nothing left to pump
  expect(PUMP_REACH).toBe(5);
});

test('emptying the pump into the evaporator pours what fits', () => {
  const e = newEvaporator(), p = newPump(); p.tank = 12;
  expect(pumpPourBlock(e, newPump())).toBe('empty');
  expect(pourPump(e, p)).toEqual({ ok: true, poured: 12 }); expect(e.tank).toBe(12); expect(p.tank).toBe(0); expect(e.used).toBe(true);
  p.tank = 20; const r = pourPump(e, p); // only 18 fit
  expect(r.poured).toBe(18); expect(e.tank).toBe(EVAP_TANK); expect(p.tank).toBe(2);
  expect(pourPump(e, p)).toEqual({ ok: false, reason: 'full', poured: 0 });
});
test('the mug still pours as before (shared pourAmount)', () => {
  const e = newEvaporator(), surv = { mugSips: 3, mugSalt: true };
  expect(pour(e, surv)).toEqual({ ok: true, poured: 3 }); expect(surv.mugSips).toBe(0); expect(surv.mugSalt).toBe(false); expect(e.tank).toBe(3);
  expect(pourAmount(e, 100)).toBe(EVAP_TANK - 3);
});

test('slot 4: the wall until it is placed, then the pump (if owned)', () => {
  const inv = newInventory(), sand = { carried: 0 };
  inv.wall = 'sandbag'; inv.slot = 3;
  expect(held(inv)).toBe('wall');
  inv.wallPlaced = true; expect(held(inv)).toBe('wall'); // no pump owned: still the wall slot ("placed" look)
  inv.pump = true; expect(held(inv)).toBe('pump');
  inv.wallPlaced = false; expect(held(inv)).toBe('wall'); // picked up: the bag again, the pump stays in your tank-less hand
  inv.slot = 0; expect(held(inv)).toBe('hands');
  inv.wallPlaced = true; expect(selectSlot(inv, 3, sand).ok).toBe(true); expect(held(inv)).toBe('pump');
  expect(cycleSlot(inv, 1, sand).ok).toBe(true);
});

test('pump save data: round trip, bad data repaired', () => {
  expect(pumpFromSave(pumpToSave({ tank: 4.2 })).tank).toBeCloseTo(4.2);
  expect(pumpFromSave(null).tank).toBe(0); expect(pumpFromSave({ tank: 'x' }).tank).toBe(0);
  expect(pumpFromSave({ tank: 999 }).tank).toBe(PUMP_TANK); expect(pumpFromSave({ tank: -3 }).tank).toBe(0);
});
