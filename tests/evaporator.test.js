import { test, expect } from 'vitest';
import { newEvaporator, pourAmount, evapStats, lookStage, tickEvaporator, catchUp, evapToSave, evapFromSave } from '../src/game/evaporator.js';
import { EVAP_TANK, EVAP_RATE, MONEY_PER_SIP, FURNACE } from '../src/config.js';

test('level 0 stats are the base numbers', () => {
  expect(evapStats(newEvaporator())).toEqual({ tank: EVAP_TANK, rate: EVAP_RATE, money: MONEY_PER_SIP });
});
test('each ladder sets its own stat; look stage is the average', () => {
  const e = newEvaporator(); e.levels = { size: 5, speed: 2, money: 1 };
  expect(evapStats(e)).toEqual({ tank: FURNACE.size[5], rate: FURNACE.speed[2], money: FURNACE.money[1] });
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
  const lv = { size: 0, speed: 0, money: 0 };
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
  const lv = { size: 0, speed: 0, money: 0 };
  expect(evapFromSave({ tank: 3, coinFrac: 0.5, used: true }, lv).evap.sipFrac).toBe(0);
  expect(evapFromSave({ tank: 3, sipFrac: 5 }, lv).evap.sipFrac).toBeLessThan(1);
});
