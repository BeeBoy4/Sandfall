// The scoop pail (design §7.16): a small tin pail that comes free with the sandbag wall. E at the water inside your wall scoops
// one scoop (SCOOP_SIPS sips) of seawater into it; F at the evaporator pours it in. The drinking mug never takes seawater. Pure rules.
import { SCOOP_SIPS } from '../config.js';
import { drain } from './wall.js';
import { pourAmount, evapStats } from './evaporator.js';

/** sips: seawater in the pail (0..SCOOP_SIPS). */
export function newPail() { return { sips: 0 }; }

/** null when the pail can scoop now, else why not: 'dry' (no wall, or nothing left inside) or 'full'. */
export function scoopBlock(pail, w) {
  if (!w || w.water <= 1e-6) return 'dry';
  if (pail.sips >= SCOOP_SIPS - 1e-6) return 'full';
  return null;
}
/** E at the inner water: fill the pail (up to SCOOP_SIPS) from the enclosure. */
export function scoopSeawater(pail, w) {
  const why = scoopBlock(pail, w);
  if (why) return { ok: false, reason: why, taken: 0 };
  const taken = drain(w, SCOOP_SIPS - pail.sips);
  pail.sips += taken;
  if (pail.sips > SCOOP_SIPS - 1e-6) pail.sips = SCOOP_SIPS;
  return { ok: true, taken };
}

/** null when F can pour the pail into the evaporator, else 'empty' | 'full'. */
export function pourBlock(evap, pail) {
  if (pail.sips <= 1e-6) return 'empty';
  if (evap.tank >= evapStats(evap).tank - 1e-6) return 'full';
  return null;
}
/** Pour the pail into the tank (only what fits; the rest stays in the pail). */
export function pourPail(evap, pail) {
  const why = pourBlock(evap, pail);
  if (why) return { ok: false, reason: why, poured: 0 };
  const poured = pourAmount(evap, pail.sips);
  pail.sips -= poured;
  if (pail.sips < 1e-6) pail.sips = 0;
  return { ok: poured > 0, poured };
}

const fin = (x) => typeof x === 'number' && Number.isFinite(x);
export function pailToSave(pail) { return { sips: Math.round(pail.sips * 1000) / 1000 }; }
export function pailFromSave(d) {
  const p = newPail();
  if (d && fin(d.sips)) p.sips = Math.max(0, Math.min(SCOOP_SIPS, d.sips));
  return p;
}
