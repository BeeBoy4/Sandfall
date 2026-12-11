import { test, expect } from 'vitest';
import { newEvaporator, pourAmount, pourFull, evapStats, lookStage, tickEvaporator, catchUp, evapToSave, evapFromSave } from '../src/game/evaporator.js';
import { EVAP_TANK, EVAP_RATE, MONEY_PER_SIP, FURNACE } from '../src/config.js';

test('level 0 stats are the base numbers', () => {
  expect(evapStats(newEvaporator())).toEqual({ tank: EVAP_TANK, rate: EVAP_RATE, money: MONEY_PER_SIP, reserve: 0 });
});
test('each ladder sets its own stat; look stage is the average', () => {
  const e = newEvaporator(); e.levels = { size: 5, speed: 2, money: 1, reserve: 3 };
  expect(evapStats(e)).toEqual({ tank: FURNACE.size[5], rate: FURNACE.speed[2], money: FURNACE.money[1], reserve: 400 });
  expect(lookStage({ size: 0, speed: 0, money: 0 })).toBe(0);
  expect(lookStage({ size: 3, speed: 0, money: 0 })).toBe(1);
  expect(lookStage({ size: 5, speed: 5, money: 5 })).toBe(5);
  expect(lookStage(undefined)).toBe(0);
});
test('pouring only puts in what fits', () => {
  const e = newEvaporator(); e.tank = EVAP_TANK - 2;
  expect(pourAmount(e, 5)).toBe(2); expect(e.tank).toBe(EVAP_TANK); expect(e.used).toBe(true);
  expect(pourAmount(e, 5)).toBe(0);
  e.levels.size = 1; expect(pourAmount(e, 100)).toBe(FURNACE.size[1] - EVAP_TANK);
});
test('boiling pays coins per sip and stops when empty', () => {
  const e = newEvaporator(); e.tank = 4;
  let coins = 0;
  for (let t = 0; t < 600; t++) coins += tickEvaporator(e, 0.1);
  expect(e.tank).toBe(0); expect(coins).toBe(Math.round(4 * MONEY_PER_SIP));
  expect(tickEvaporator(e, 5)).toBe(0);
});
test('fractional coins (1.5 per sip) are kept between ticks', () => {
  const e = newEvaporator(); e.levels.money = 1; e.tank = 10;
  let coins = 0; for (let i = 0; i < 10; i++) coins += tickEvaporator(e, 1 / EVAP_RATE); // one sip each
  expect(coins).toBe(15); expect(e.tank).toBe(0);
  const f = newEvaporator(); f.tank = 10;
  const secPerCoin = 1 / (EVAP_RATE * MONEY_PER_SIP);
  expect(tickEvaporator(f, secPerCoin * 0.6)).toBe(0); expect(tickEvaporator(f, secPerCoin * 0.6)).toBe(1);
});
test('catch-up boils for the time away, capped by what is in the tank', () => {
  const e = newEvaporator(); e.tank = 10;
  expect(catchUp(e, 1000, 1000 + 4000)).toBe(Math.floor(4 * EVAP_RATE * MONEY_PER_SIP));
  expect(catchUp(e, 0, 1e12)).toBe(Math.round(8 * MONEY_PER_SIP));
  expect(e.tank).toBe(0); expect(catchUp(e, undefined)).toBe(0);
});
test('save round trip, the tank is capped by the owned size', () => {
  const lv = { size: 0, speed: 0, money: 0, reserve: 0 };
  const e = newEvaporator(); e.tank = 12.5; e.sipFrac = 0.5; e.coinFrac = 0.25; e.used = true;
  const r = evapFromSave(JSON.parse(JSON.stringify(evapToSave(e, 5))), lv);
  expect(r.evap).toEqual(e); expect(r.at).toBe(5);
  expect(evapFromSave(undefined, lv).evap).toEqual(newEvaporator());
  expect(evapFromSave({ tank: 999, coinFrac: 7 }, lv).evap.tank).toBe(EVAP_TANK);
  expect(evapFromSave({ tank: 999 }, { size: 5, speed: 0, money: 0 }).evap.tank).toBe(FURNACE.size[5]);
  expect(evapFromSave({ tank: 'x' }, lv).evap.tank).toBe(0);
});
test('a sip pays all its coins at once: 2 coins a sip gives +2 per whole sip, 1.5 alternates +1 / +2', () => {
  const e = newEvaporator(); e.levels.money = 2; e.tank = 10; // FURNACE.money[2]
  expect(FURNACE.money[2]).toBe(2);
  const dt = 1 / EVAP_RATE, got = []; // one sip per tick
  for (let i = 0; i < 4; i++) got.push(tickEvaporator(e, dt));
  expect(got).toEqual([2, 2, 2, 2]);
  const f = newEvaporator(); f.levels.money = 1; f.tank = 10; const g = [];
  for (let i = 0; i < 4; i++) g.push(tickEvaporator(f, dt));
  expect(g).toEqual([1, 2, 1, 2]);
  // half a sip pays nothing yet
  const h = newEvaporator(); h.levels.money = 2; h.tank = 10;
  expect(tickEvaporator(h, 0.5 * dt)).toBe(0); expect(tickEvaporator(h, 0.5 * dt)).toBe(2);
});
test('the last part-sip of an emptied tank is paid pro rata, nothing is lost', () => {
  const e = newEvaporator(); e.levels.money = 2; e.tank = 2.5;
  let coins = 0; for (let i = 0; i < 100; i++) coins += tickEvaporator(e, 0.37);
  expect(e.tank).toBe(0); expect(e.sipFrac).toBe(0); expect(coins).toBe(5);
});
test('old saves without sipFrac load with 0', () => {
  const lv = { size: 0, speed: 0, money: 0, reserve: 0 };
  expect(evapFromSave({ tank: 3, coinFrac: 0.5, used: true }, lv).evap.sipFrac).toBe(0);
  expect(evapFromSave({ tank: 3, sipFrac: 5 }, lv).evap.sipFrac).toBeLessThan(1);
});

// ---- the reserve water tank ----
const withTank = (lvl, extra = {}) => { const e = newEvaporator(); e.levels = { size: 0, speed: 0, money: 0, reserve: lvl, ...extra }; return e; };
test('the reserve tank: none at the start, 100 / 200 / 400 / 800 sips at steps 1..4', () => {
  expect(evapStats(newEvaporator()).reserve).toBe(0);
  expect([1, 2, 3, 4].map((l) => evapStats(withTank(l)).reserve)).toEqual([100, 200, 400, 800]);
  expect(FURNACE.reservePrices).toEqual([[100, 15], [250, 35], [600, 70], [1400, 120]]);
});
test('pouring fills the pot first, the overflow goes into the reserve tank', () => {
  const e = withTank(1); e.tank = EVAP_TANK - 5;
  expect(pourAmount(e, 20)).toBe(20); expect(e.tank).toBe(EVAP_TANK); expect(e.reserve).toBe(15);
  expect(pourAmount(e, 500)).toBe(85); expect(e.reserve).toBe(100); // only what fits
  expect(pourAmount(e, 5)).toBe(0); expect(pourFull(e)).toBe(true);
});
test('with no tank there is no overflow', () => {
  const e = newEvaporator(); e.tank = EVAP_TANK - 5;
  expect(pourAmount(e, 20)).toBe(5); expect(e.reserve).toBe(0);
  expect(pourFull(e)).toBe(true); expect(pourFull(e, true)).toBe(true); expect(pourAmount(e, 5, true)).toBe(0);
});
test('pouring straight into the reserve tank leaves the pot alone; a full tank blocks it while the pot has room', () => {
  const e = withTank(1);
  expect(pourAmount(e, 30, true)).toBe(30); expect(e.tank).toBe(0); expect(e.reserve).toBe(30); expect(e.used).toBe(true);
  e.reserve = 100; expect(pourFull(e, true)).toBe(true); expect(pourFull(e)).toBe(false); // the pot still has room
});
test('the reserve feeds the pot by itself at FURNACE.feedRate while it has room, and the pot keeps boiling', () => {
  const e = withTank(1); e.reserve = 100;
  tickEvaporator(e, 0.5); // feeds 5 sips, boils 0.25
  expect(e.reserve).toBeCloseTo(95, 6); expect(e.tank).toBeCloseTo(5 - EVAP_RATE * 0.5, 6);
  for (let i = 0; i < 20; i++) tickEvaporator(e, 0.1);
  expect(e.tank).toBeGreaterThan(0); expect(e.tank).toBeLessThanOrEqual(EVAP_TANK); // never over the pot's size
  expect(e.reserve + e.tank).toBeCloseTo(100 - EVAP_RATE * 2.5, 4); // water is conserved: only the boiling takes it
});
test('a pot that is full takes nothing from the reserve', () => {
  const e = withTank(2); e.tank = EVAP_TANK; e.reserve = 50;
  for (let i = 0; i < 10; i++) tickEvaporator(e, 0.1);
  expect(e.tank).toBeGreaterThan(EVAP_TANK - 0.1); expect(e.reserve + e.tank).toBeCloseTo(50 + EVAP_TANK - EVAP_RATE, 6); // it only tops up what the boiling took
});
test('the reserve tank empties into coins: all its sips boil, the last part-sip pro rata', () => {
  const e = withTank(1); e.reserve = 100; let coins = 0;
  for (let i = 0; i < 6000; i++) coins += tickEvaporator(e, 0.1);
  expect(coins).toBe(100 * MONEY_PER_SIP); expect(e.tank).toBe(0); expect(e.reserve).toBe(0);
});
test('catchUp counts the reserve: a full tank keeps boiling while you are away (and a minute away boils a minute)', () => {
  const e = withTank(1); e.reserve = 100; e.tank = EVAP_TANK; // 130 sips = 260 s at 0.5/s
  expect(catchUp(e, 0, 1000 * 1000)).toBe(130 * MONEY_PER_SIP); expect(e.reserve).toBe(0); expect(e.tank).toBe(0);
  const f = withTank(4); f.reserve = 800; f.tank = EVAP_TANK; // 830 sips would take 1660 s: a minute away boils only 30
  const got = catchUp(f, 0, 60 * 1000); // one minute
  expect(got).toBe(30 * MONEY_PER_SIP); expect(f.tank + f.reserve).toBeCloseTo(800, 6);
});
test('save: the reserve round trips, is clamped to the tank you own, and old saves have none', () => {
  const lv = { size: 0, speed: 0, money: 0, reserve: 2 };
  const e = withTank(2); e.reserve = 123.5; e.tank = 4; e.used = true;
  const r = evapFromSave(JSON.parse(JSON.stringify(evapToSave(e, 5))), lv);
  expect(r.evap).toEqual(e);
  expect(evapFromSave({ reserve: 99999 }, lv).evap.reserve).toBe(200);
  expect(evapFromSave({ reserve: 50 }, { ...lv, reserve: 0 }).evap.reserve).toBe(0);
  expect(evapFromSave({ reserve: -3 }, lv).evap.reserve).toBe(0);
  expect(evapFromSave({ tank: 3, used: true }, lv).evap.reserve).toBe(0); // an older save
});
