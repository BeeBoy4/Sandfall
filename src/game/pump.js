// The hand pump (design §7.18): a placed device. Put it on the wall top (a ghost shows where); its intake hose runs down into the
// water inside. Stand next to it with slot 4 out and hold the click: the handle goes up and down and PUMP_RATE sips/s move from
// the enclosure into its water sack (PUMP_TANK sips). E picks the pump up together with its sack; F at the evaporator dumps the sack.
// Pure rules, no DOM and no rendering.
import { PLANET_RADIUS as R, PUMP_RANGE, PUMP_PLACE_REACH, PUMP_RATE, PUMP_TANK, WALL_TOP } from '../config.js';
import { corners, localToDir, drain } from './wall.js';
import { pourAmount, evapStats } from './evaporator.js';

/** sack: sips of seawater in the water sack. placed: null while you carry the pump, else { x, y, n } where (x, y) is the spot on
 *  the wall's outline in the wall's local metres (see wall.js) and n the angle of the outline's outward normal there. */
export function newPump() { return { sack: 0, placed: null }; }

/** The world direction (unit {x,y,z}) of a placed pump, or null. */
export function pumpDir(w, placed, out = { x: 0, y: 0, z: 0 }) { return w && placed ? localToDir(w, placed.x, placed.y, out) : null; }

/** Ground distance (metres) from a position to the placed pump, or Infinity when none is placed. */
export function distanceToPump(w, pump, pos) {
  if (!w || !pump.placed) return Infinity;
  const d = localToDir(w, pump.placed.x, pump.placed.y), l = Math.hypot(pos.x, pos.y, pos.z);
  return Math.acos(Math.max(-1, Math.min(1, (d.x * pos.x + d.y * pos.y + d.z * pos.z) / l))) * R;
}
export const nearPump = (w, pump, pos) => distanceToPump(w, pump, pos) <= PUMP_RANGE;

/** Where the pump would go if you looked at `view` (unit vector) from `eye` (world metres) standing at `pos`: the point of the
 *  wall's outline nearest to where your view meets the wall-top height. Returns { x, y, n, dir, dist, valid } (valid: close enough
 *  to you, `dist` metres on the ground) or null when there is no wall. Ground height needn't be read: the wall top is the ground. */
export function pumpSpot(w, eye, view, pos, reach = PUMP_PLACE_REACH) {
  if (!w) return null;
  // where the view ray comes down to the wall-top height (or its far end when it never does)
  let t = 0.3, px = eye.x, py = eye.y, pz = eye.z;
  for (; t <= reach + 3; t += 0.2) {
    px = eye.x + view.x * t; py = eye.y + view.y * t; pz = eye.z + view.z * t;
    if (Math.hypot(px, py, pz) - R <= WALL_TOP) break;
  }
  const l = Math.hypot(px, py, pz), k = R / l;
  const ox = (px * w.t1.x + py * w.t1.y + pz * w.t1.z) * k, oy = (px * w.t2.x + py * w.t2.y + pz * w.t2.z) * k;
  // nearest point on the octagon's outline
  const cs = corners(w);
  let best = Infinity, bx = 0, by = 0, bn = 0;
  for (let i = 0; i < 8; i++) {
    const [ax, ay] = cs[i], [cx, cy] = cs[(i + 1) % 8], dx = cx - ax, dy = cy - ay;
    const u = Math.max(0.1, Math.min(0.9, ((ox - ax) * dx + (oy - ay) * dy) / (dx * dx + dy * dy))); // keep off the very corners
    const qx = ax + dx * u, qy = ay + dy * u, d = Math.hypot(ox - qx, oy - qy);
    if (d < best) { best = d; bx = qx; by = qy; bn = w.rot + (i + 0.5) * Math.PI / 4; }
  }
  const dir = localToDir(w, bx, by);
  const pl = Math.hypot(pos.x, pos.y, pos.z);
  const dist = Math.acos(Math.max(-1, Math.min(1, (dir.x * pos.x + dir.y * pos.y + dir.z * pos.z) / pl))) * R;
  return { x: bx, y: by, n: bn, dir, dist, valid: dist <= reach };
}

/** null when the pump can be put down at `spot` (from pumpSpot), else why not: 'none' (no wall / spot), 'placed', 'far'. */
export function placeBlock(pump, w, spot) {
  if (!w || !spot) return 'none';
  if (pump.placed) return 'placed';
  if (!spot.valid) return 'far';
  return null;
}
/** Put the pump down at the spot. Returns {ok, reason}. */
export function placePump(pump, w, spot) {
  const why = placeBlock(pump, w, spot);
  if (why) return { ok: false, reason: why };
  pump.placed = { x: spot.x, y: spot.y, n: spot.n };
  return { ok: true };
}
/** Pick the placed pump up (its sack comes with it). */
export function pickUpPump(pump) {
  if (!pump.placed) return { ok: false, reason: 'none' };
  pump.placed = null;
  return { ok: true };
}

/** null when the pump can take water now, else why not: 'carried' (not on the wall) | 'full' (sack) | 'dry' (nothing left inside). */
export function pumpBlock(pump, w) {
  if (!pump.placed) return 'carried';
  if (pump.sack >= PUMP_TANK - 1e-6) return 'full';
  if (!w || w.water <= 1e-6) return 'dry';
  return null;
}
/** Work the handle for dt seconds: moves water from the enclosure into the sack. Returns the sips moved. */
export function pumpTick(pump, w, dt) {
  if (!(dt > 0) || pumpBlock(pump, w)) return 0;
  const taken = drain(w, Math.min(PUMP_RATE * dt, PUMP_TANK - pump.sack));
  pump.sack += taken;
  if (pump.sack > PUMP_TANK - 1e-6) pump.sack = PUMP_TANK;
  return taken;
}

/** null when F can dump the carried pump's sack into the evaporator, else 'empty' | 'full'. */
export function pumpPourBlock(evap, pump) {
  if (pump.sack <= 1e-6) return 'empty';
  if (evap.tank >= evapStats(evap).tank - 1e-6) return 'full';
  return null;
}
/** Dump the sack into the evaporator (only what fits; the rest stays in the sack). */
export function pourPump(evap, pump) {
  const block = pumpPourBlock(evap, pump);
  if (block) return { ok: false, reason: block, poured: 0 };
  const poured = pourAmount(evap, pump.sack);
  pump.sack -= poured;
  if (pump.sack < 1e-6) pump.sack = 0;
  return { ok: poured > 0, poured };
}

const fin = (x) => typeof x === 'number' && Number.isFinite(x);
export function pumpToSave(pump) {
  return { sack: Math.round(pump.sack * 1000) / 1000, placed: pump.placed ? { x: pump.placed.x, y: pump.placed.y, n: pump.placed.n } : null };
}
/** Read a saved pump. Old saves ({ tank }) become the sack's contents, and the pump is not placed. */
export function pumpFromSave(d) {
  const p = newPump();
  if (!d || typeof d !== 'object') return p;
  const sack = fin(d.sack) ? d.sack : fin(d.tank) ? d.tank : 0;
  p.sack = Math.max(0, Math.min(PUMP_TANK, sack));
  const pl = d.placed;
  if (pl && fin(pl.x) && fin(pl.y) && fin(pl.n) && Math.hypot(pl.x, pl.y) < 60) p.placed = { x: pl.x, y: pl.y, n: pl.n };
  return p;
}
