// The hand pump (design §7.18): hold the click with the intake aimed at the water inside your wall and it sucks
// seawater into its own tank (PUMP_RATE sips/s, PUMP_TANK sips); F at the evaporator pours the tank in. Pure rules.
import { PLANET_RADIUS as R, PUMP_REACH, PUMP_RATE, PUMP_TANK, EVAP_TANK } from '../config.js';
import { level, inside, drain } from './wall.js';
import { pourAmount } from './evaporator.js';

/** sips: how much seawater the pump holds. */
export function newPump() { return { tank: 0 }; }

/** Where the view ray meets the water inside the wall (within `reach` metres), as a point {x,y,z} on the surface, or null. */
export function pumpAim(w, eye, view, reach = PUMP_REACH, out = { x: 0, y: 0, z: 0 }) {
  if (!w || w.water <= 1e-6) return null;
  const lv = level(w), STEP = 0.1;
  let prev = null; // height above the water at the previous sample
  for (let t = 0.1; t <= reach + 1e-9; t += STEP) {
    const x = eye.x + view.x * t, y = eye.y + view.y * t, z = eye.z + view.z * t;
    const h = Math.hypot(x, y, z) - R - lv;
    if (h <= 0) {
      if (prev === null) return null; // the eye is already under the surface
      const k = prev / (prev - h), tt = t - STEP + STEP * k; // where the ray crosses the surface
      const px = eye.x + view.x * tt, py = eye.y + view.y * tt, pz = eye.z + view.z * tt;
      if (!inside(w, px, py, pz)) return null;
      const s = (R + lv) / Math.hypot(px, py, pz);
      out.x = px * s; out.y = py * s; out.z = pz * s;
      return out;
    }
    prev = h;
  }
  return null;
}

/** null when the pump can take water now, else why not: 'full' | 'dry' (no wall or nothing left inside). */
export function pumpBlock(pump, w) {
  if (pump.tank >= PUMP_TANK - 1e-6) return 'full';
  if (!w || w.water <= 1e-6) return 'dry';
  return null;
}

/** Pump for dt seconds: moves water from the enclosure into the tank. Returns the sips moved. */
export function pumpTick(pump, w, dt) {
  if (!(dt > 0) || pumpBlock(pump, w)) return 0;
  const taken = drain(w, Math.min(PUMP_RATE * dt, PUMP_TANK - pump.tank));
  pump.tank += taken;
  if (pump.tank > PUMP_TANK - 1e-6) pump.tank = PUMP_TANK;
  return taken;
}

/** null when F can empty the pump into the evaporator, else 'empty' | 'full'. */
export function pumpPourBlock(evap, pump) {
  if (pump.tank <= 1e-6) return 'empty';
  if (evap.tank >= EVAP_TANK - 1e-6) return 'full';
  return null;
}

/** Pour the pump's tank into the evaporator (only what fits; the rest stays in the pump). */
export function pourPump(evap, pump) {
  const block = pumpPourBlock(evap, pump);
  if (block) return { ok: false, reason: block, poured: 0 };
  const poured = pourAmount(evap, pump.tank);
  pump.tank -= poured;
  if (pump.tank < 1e-6) pump.tank = 0;
  return { ok: poured > 0, poured };
}

export function pumpToSave(pump) { return { tank: Math.round(pump.tank * 1000) / 1000 }; }
export function pumpFromSave(d) {
  const p = newPump();
  if (d && typeof d.tank === 'number' && Number.isFinite(d.tank)) p.tank = Math.max(0, Math.min(PUMP_TANK, d.tank));
  return p;
}
