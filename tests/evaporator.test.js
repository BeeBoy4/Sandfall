import { test, expect } from 'vitest';
import { newEvaporator, pour, tickEvaporator, catchUp, evapToSave, evapFromSave } from '../src/game/evaporator.js';
import { EVAP_TANK, EVAP_RATE, MONEY_PER_SIP } from '../src/config.js';

const mug = (sips, salt = true) => ({ mugSips: sips, mugSalt: salt });

test('pouring seawater moves it all into the tank and empties the mug', () => {
  const e = newEvaporator(), s = mug(6);
  const r = pour(e, s);
  expect(r).toMatchObject({ ok: true, poured: 6 });
  expect(e.tank).toBe(6); expect(e.used).toBe(true);
  expect(s.mugSips).toBe(0); expect(s.mugSalt).toBe(false);
});

test('fresh water or an empty mug pours nothing', () => {
  const e = newEvaporator();
  const fresh = mug(3, false), empty = mug(0, true);
  expect(pour(e, fresh).ok).toBe(false); expect(fresh.mugSips).toBe(3);
  expect(pour(e, empty).ok).toBe(false);
  expect(e.tank).toBe(0); expect(e.used).toBe(false);
});

test('only what fits goes in; the rest stays in the mug as seawater', () => {
  const e = newEvaporator(); e.tank = EVAP_TANK - 2;
  const s = mug(5);
  expect(pour(e, s).poured).toBe(2);
  expect(e.tank).toBe(EVAP_TANK); expect(s.mugSips).toBe(3); expect(s.mugSalt).toBe(true);
  expect(pour(e, s)).toMatchObject({ ok: false, reason: 'full' });
});

test('boiling pays coins per sip and stops when empty', () => {
  const e = newEvaporator(); e.tank = 4;
  let coins = 0;
  for (let t = 0; t < 600; t++) coins += tickEvaporator(e, 0.1);
  expect(e.tank).toBe(0);
  expect(coins).toBe(Math.round(4 * MONEY_PER_SIP));
  expect(tickEvaporator(e, 5)).toBe(0);
});

test('fractional progress is kept between ticks', () => {
  const e = newEvaporator(); e.tank = 10;
  const secPerCoin = 1 / (EVAP_RATE * MONEY_PER_SIP);
  expect(tickEvaporator(e, secPerCoin * 0.6)).toBe(0);
  expect(tickEvaporator(e, secPerCoin * 0.6)).toBe(1);
});

test('catch-up boils for the time away, capped by what is in the tank', () => {
  const e = newEvaporator(); e.tank = 10;
  expect(catchUp(e, 1000, 1000 + 4000)).toBe(Math.floor(4 * EVAP_RATE * MONEY_PER_SIP));
  expect(catchUp(e, 0, 1e12)).toBe(Math.round(8 * MONEY_PER_SIP));
  expect(e.tank).toBe(0);
  expect(catchUp(e, undefined)).toBe(0);
});

test('save round trip and odd data', () => {
  const e = newEvaporator(); e.tank = 12.5; e.coinFrac = 0.25; e.used = true;
  const r = evapFromSave(JSON.parse(JSON.stringify(evapToSave(e, 5))));
  expect(r.evap).toEqual(e); expect(r.at).toBe(5);
  expect(evapFromSave(undefined).evap).toEqual(newEvaporator());
  expect(evapFromSave({ tank: 999, coinFrac: 7 }).evap.tank).toBe(EVAP_TANK);
  expect(evapFromSave({ tank: 'x' }).evap.tank).toBe(0);
});
