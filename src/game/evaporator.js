// The evaporator: seawater poured into the tank boils away at EVAP_RATE sips/s; each boiled sip pays MONEY_PER_SIP coins.
import { FURNACE, FURNACE_MAX, RESERVE_MAX, EVAP_OFFLINE_MAX } from '../config.js';

/** tank: sips of seawater waiting to boil; reserve: sips in the reserve water tank (it tops the pot up by itself); sipFrac: the part of the sip boiling right now (a sip pays its coins when it has boiled whole);
 *  coinFrac: coins earned but not yet whole; used: has ever been poured into;
 *  levels: the furnace ladders you own ({ size, speed, money } each 0..5, reserve 0..4, mirrored from `upgrades.shop.furnace` by the game),
 *  which set the tank size, the boil rate, the coins per sip and the reserve tank's size (FURNACE in config.js). */
export function newEvaporator() { return { tank: 0, reserve: 0, sipFrac: 0, coinFrac: 0, used: false, levels: { size: 0, speed: 0, money: 0, reserve: 0 } }; }

const lv = (x) => Math.max(0, Math.min(FURNACE_MAX, x | 0));
const rlv = (x) => Math.max(0, Math.min(RESERVE_MAX, x | 0));
/** { tank, rate, money, reserve } for the evaporator's current levels (reserve: sips the reserve water tank holds, 0 = none bought). */
export function evapStats(evap) { const l = evap.levels || {}; return { tank: FURNACE.size[lv(l.size)], rate: FURNACE.speed[lv(l.speed)], money: FURNACE.money[lv(l.money)], reserve: FURNACE.reserve[rlv(l.reserve)] }; }
/** Which look the furnace has: the average of the three ladders (0 cauldron on a campfire … 5 a steam plant). */
export function lookStage(levels) { return Math.min(FURNACE_MAX, Math.floor((lv(levels?.size) + lv(levels?.speed) + lv(levels?.money)) / 3)); }

/** Pour `amount` sips of seawater in (only what fits): the pot fills first and the overflow goes into the reserve tank if you own one;
 *  `reserveOnly` pours straight into the reserve tank. Returns how much went in. */
export function pourAmount(evap, amount, reserveOnly = false) {
  const st = evapStats(evap);
  const toTank = reserveOnly ? 0 : Math.max(0, Math.min(amount, st.tank - evap.tank));
  const toReserve = Math.max(0, Math.min(amount - toTank, st.reserve - (evap.reserve || 0)));
  if (toTank > 0) evap.tank += toTank;
  if (toReserve > 0) evap.reserve = (evap.reserve || 0) + toReserve;
  if (toTank + toReserve > 0) evap.used = true;
  return toTank + toReserve;
}
/** Is there no room left to pour into? (`reserveOnly`: only the reserve tank counts; with no reserve tank that is always true.) */
export function pourFull(evap, reserveOnly = false) {
  const st = evapStats(evap);
  return (reserveOnly || evap.tank >= st.tank - 1e-6) && (evap.reserve || 0) >= st.reserve - 1e-6;
}

export const isBoiling = (evap) => evap.tank > 1e-6;

/** Boil for dt seconds; the reserve tank first tops the pot up (FURNACE.feedRate sips/s). Returns the whole coins made. */
export function tickEvaporator(evap, dt) {
  if (!(dt > 0) || (evap.tank <= 0 && !(evap.reserve > 0))) return 0;
  const st = evapStats(evap);
  let coins = 0, left = dt;
  const chunk = Math.max(0.05, st.tank / st.rate); // a long stretch (offline) goes in pot-fulls: top up, boil the pot dry, repeat
  while (left > 1e-9 && (evap.tank > 0 || evap.reserve > 0)) {
    const step = Math.min(left, chunk); left -= step;
    const fed = Math.max(0, Math.min(evap.reserve || 0, st.tank - evap.tank, FURNACE.feedRate * step));
    if (fed > 0) { evap.tank += fed; evap.reserve -= fed; if (evap.reserve < 1e-6) evap.reserve = 0; }
    coins += boil(evap, st, step);
  }
  return coins;
}
function boil(evap, st, dt) {
  const boiled = Math.min(evap.tank, st.rate * dt);
  evap.tank -= boiled;
  if (evap.tank < 1e-6) evap.tank = 0;
  evap.sipFrac = (evap.sipFrac || 0) + boiled;
  // each whole sip pays its coins in one go (so a 2-coin sip shows +2); the last part-sip of an emptied tank is paid pro rata
  const dry = evap.tank <= 0 && !(evap.reserve > 0);
  const sips = dry ? evap.sipFrac : Math.floor(evap.sipFrac + 1e-9);
  evap.sipFrac = dry ? 0 : Math.max(0, evap.sipFrac - sips);
  evap.coinFrac += sips * st.money;
  const coins = Math.floor(evap.coinFrac + 1e-9);
  evap.coinFrac -= coins;
  if (evap.coinFrac < 0) evap.coinFrac = 0;
  return coins;
}

/** Boiling that went on while the game was closed: seconds since the save (capped). Returns the coins made. */
export function catchUp(evap, savedAtMs, nowMs = Date.now()) {
  if (!Number.isFinite(savedAtMs)) return 0;
  return tickEvaporator(evap, Math.min(EVAP_OFFLINE_MAX, Math.max(0, (nowMs - savedAtMs) / 1000)));
}

const fin = (x) => typeof x === 'number' && Number.isFinite(x);
export function evapToSave(evap, nowMs = Date.now()) {
  return { tank: Math.round(evap.tank * 1000) / 1000, reserve: Math.round((evap.reserve || 0) * 1000) / 1000, sipFrac: Math.round((evap.sipFrac || 0) * 1000) / 1000, coinFrac: Math.round(evap.coinFrac * 1000) / 1000, used: !!evap.used, at: nowMs };
}
/** Read a saved evaporator; anything missing or odd gives an empty one. `levels` are the furnace steps you own (they cap the tank and the reserve). Returns {evap, at}. */
export function evapFromSave(d, levels = null) {
  const e = newEvaporator();
  if (levels) e.levels = { size: lv(levels.size), speed: lv(levels.speed), money: lv(levels.money), reserve: rlv(levels.reserve) };
  if (!d || typeof d !== 'object') return { evap: e, at: null };
  if (fin(d.tank)) e.tank = Math.max(0, Math.min(evapStats(e).tank, d.tank));
  if (fin(d.reserve)) e.reserve = Math.max(0, Math.min(evapStats(e).reserve, d.reserve)); // (older saves: none)
  if (fin(d.sipFrac)) e.sipFrac = Math.max(0, Math.min(0.999, d.sipFrac));
  if (fin(d.coinFrac)) e.coinFrac = Math.max(0, Math.min(0.999, d.coinFrac));
  e.used = d.used === true || e.tank > 0 || e.reserve > 0;
  return { evap: e, at: fin(d.at) ? d.at : null };
}
