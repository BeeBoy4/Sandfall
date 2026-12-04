// The evaporator: seawater poured into the tank boils away at EVAP_RATE sips/s; each boiled sip pays MONEY_PER_SIP coins.
import { EVAP_TANK, EVAP_RATE, MONEY_PER_SIP, EVAP_OFFLINE_MAX } from '../config.js';

/** tank: sips of seawater waiting to boil; coinFrac: coins earned but not yet whole; used: has ever been poured into. */
export function newEvaporator() { return { tank: 0, coinFrac: 0, used: false }; }

export function pourBlock(evap, surv) {
  if (!surv.mugSalt || surv.mugSips <= 1e-6) return 'noSeawater';
  if (evap.tank >= EVAP_TANK - 1e-6) return 'full';
  return null;
}

/** Pour `amount` sips of seawater into the tank (only what fits). Returns how much went in. */
export function pourAmount(evap, amount) {
  const poured = Math.max(0, Math.min(amount, EVAP_TANK - evap.tank));
  if (poured > 0) { evap.tank += poured; evap.used = true; }
  return poured;
}

/** Pour all the seawater in the mug into the tank (only what fits). The mug empties when everything went in. */
export function pour(evap, surv) {
  const block = pourBlock(evap, surv);
  if (block) return { ok: false, reason: block, poured: 0 };
  const poured = pourAmount(evap, surv.mugSips);
  surv.mugSips -= poured;
  if (surv.mugSips < 1e-6) { surv.mugSips = 0; surv.mugSalt = false; }
  return { ok: true, poured };
}

export const isBoiling = (evap) => evap.tank > 1e-6;

/** Boil for dt seconds. Returns the whole coins made. */
export function tickEvaporator(evap, dt) {
  if (!(dt > 0) || evap.tank <= 0) return 0;
  const boiled = Math.min(evap.tank, EVAP_RATE * dt);
  evap.tank -= boiled;
  if (evap.tank < 1e-6) evap.tank = 0;
  evap.coinFrac += boiled * MONEY_PER_SIP;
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
  return { tank: Math.round(evap.tank * 1000) / 1000, coinFrac: Math.round(evap.coinFrac * 1000) / 1000, used: !!evap.used, at: nowMs };
}
/** Read a saved evaporator; anything missing or odd gives an empty one. Returns {evap, at}. */
export function evapFromSave(d) {
  const e = newEvaporator();
  if (!d || typeof d !== 'object') return { evap: e, at: null };
  if (fin(d.tank)) e.tank = Math.max(0, Math.min(EVAP_TANK, d.tank));
  if (fin(d.coinFrac)) e.coinFrac = Math.max(0, Math.min(0.999, d.coinFrac));
  e.used = d.used === true || e.tank > 0;
  return { evap: e, at: fin(d.at) ? d.at : null };
}
