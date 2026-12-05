// The hand pump (design §7.18): a placed device. Put it on the wall top (a ghost shows where); its intake hose runs down into the
// water inside. Stand next to it with slot 5 (your free hand) out and hold the click: the handle goes up and down and PUMP_RATE sips/s move from
// the enclosure into its water sack (PUMP_TANK sips). E picks the pump up together with its sack; F at the evaporator dumps the sack.
// Pure rules, no DOM and no rendering.
import { PLANET_RADIUS as R, PUMP_RANGE, PUMP_PLACE_REACH, PUMP_RATE, PUMP_TANK, WALL_TOP } from '../config.js';
import { corners, localToDir, drain } from './wall.js';
import { pourAmount, evapStats } from './evaporator.js';

/** sack: sips of seawater in the water sack. placed: null while you carry the pump, else { x, y, n } where (x, y) is the spot on
 *  the wall's outline in the wall's local metres (see wall.js) and n the angle of the outline's outward normal there. */
export function newPump() { return { sack: 0, placed: null }; }

/** The world direction (unit {x,y,z}) of a placed pump, or null. */
/** Height (m above sea level) of the pump's foot: the drawn wall top (WALL_TOP), or the land if that is higher. The heightfield's
 *  ground under the wall's band can be lower than the bags once the inside is filled with sand (the band cells under it are raised
 *  to the beach height, and groundHeight only says "wall top" over water), which would sink the pump into the sand. */
export const pumpFootHeight = (ground) => Math.max(ground, WALL_TOP);
export function pumpDir(w, placed, out = { x: 0, y: 0, z: 0 }) { return w && placed ? localToDir(w, placed.x, placed.y, out) : null; }

/** Ground distance (metres) from a position to the placed pump, or Infinity when none is placed. */
export function distanceToPump(w, pump, pos) {
  if (!w || !pump.placed) return Infinity;
  const d = localToDir(w, pump.placed.x, pump.placed.y), l = Math.hypot(pos.x, pos.y, pos.z);
  return Math.acos(Math.max(-1, Math.min(1, (d.x * pos.x + d.y * pos.y + d.z * pos.z) / l))) * R;
}
export const nearPump = (w, pump, pos) => distanceToPump(w, pump, pos) <= PUMP_RANGE;

/** How far the pump's parts reach along the wall from its foot: the lever's grip on one side (-x of the pump frame), the spout and the
 *  water sack on the other (+x), metres. The whole footprint has to be on the wall top, or the pump would hang in the air or sink into the bags. */
export const PUMP_BACK = 0.9, PUMP_FWD = 0.6;
const SNAP = 1.5; // the ghost may slide this far (metres) along the outline to the nearest spot that fits

/** Where the pump would go if you looked at `view` (unit vector) from `eye` (world metres) standing at `pos`: the point of the
 *  wall's outline nearest to where your view meets the wall-top height. `ground` (dir -> height above sea level, i.e. the heightfield's
 *  groundHeight) tells where the wall top really is: over a stretch where the wall meets the land the ground is lower than the top, so
 *  those spots (and ones whose lever or sack would hang off the end of the wall) are skipped for the nearest spot that fits.
 *  Returns { x, y, n, dir, dist, valid, why } (valid: on the wall top and close enough to you, `dist` metres on the ground; why: null,
 *  'far' or 'land') or null when there is no wall. */
export function pumpSpot(w, eye, view, pos, reach = PUMP_PLACE_REACH, ground = null) {
  if (!w) return null;
  // where the view ray comes down to the wall-top height (or its far end when it never does)
  let t = 0.3, px = eye.x, py = eye.y, pz = eye.z;
  for (; t <= reach + 3; t += 0.2) {
    px = eye.x + view.x * t; py = eye.y + view.y * t; pz = eye.z + view.z * t;
    if (Math.hypot(px, py, pz) - R <= WALL_TOP) break;
  }
  const l = Math.hypot(px, py, pz), k = R / l;
  const ox = (px * w.t1.x + py * w.t1.y + pz * w.t1.z) * k, oy = (px * w.t2.x + py * w.t2.y + pz * w.t2.z) * k;
  // candidate spots along the octagon's outline, nearest to the aimed point first (keep off the very corners)
  const cs = corners(w), cand = [];
  for (let i = 0; i < 8; i++) {
    const [ax, ay] = cs[i], [cx, cy] = cs[(i + 1) % 8], dx = cx - ax, dy = cy - ay, n = w.rot + (i + 0.5) * Math.PI / 4;
    const steps = Math.max(4, Math.round(Math.hypot(dx, dy) / 0.05));
    for (let j = 1; j < steps; j++) {
      const u = 0.04 + 0.92 * j / steps, qx = ax + dx * u, qy = ay + dy * u;
      cand.push({ x: qx, y: qy, n, d: Math.hypot(ox - qx, oy - qy) });
    }
  }
  cand.sort((a, b) => a.d - b.d);
  // the nearest spot whose whole footprint is on the wall top (when the ground is known), at most SNAP metres farther than the nearest of all
  let spot = cand[0], onTop = true;
  if (ground) {
    onTop = false;
    for (const c of cand) {
      if (c.d > cand[0].d + SNAP) break;
      if (footOnWall(w, c, ground)) { spot = c; onTop = true; break; }
    }
  }
  const dir = localToDir(w, spot.x, spot.y);
  const pl = Math.hypot(pos.x, pos.y, pos.z);
  const dist = Math.acos(Math.max(-1, Math.min(1, (dir.x * pos.x + dir.y * pos.y + dir.z * pos.z) / pl))) * R;
  const why = !onTop ? 'land' : dist > reach ? 'far' : null;
  return { x: spot.x, y: spot.y, n: spot.n, dir, dist, valid: !why, why };
}
const _g = { x: 0, y: 0, z: 0 };
/** Is the ground at the pump's foot, its lever grip and its sack all the wall top (not the lower land or the sea)? */
function footOnWall(w, c, ground) {
  const tx = Math.sin(c.n), ty = -Math.cos(c.n); // the pump frame's +x (the spout side) along the wall, in the wall's local metres
  for (const o of [0, -PUMP_BACK, PUMP_FWD]) {
    localToDir(w, c.x + tx * o, c.y + ty * o, _g);
    if (ground(_g) < WALL_TOP - 1e-3) return false;
  }
  return true;
}

/** null when the pump can be put down at `spot` (from pumpSpot), else why not: 'none' (no wall / spot), 'placed', 'land', 'far'. */
export function placeBlock(pump, w, spot) {
  if (!w || !spot) return 'none';
  if (pump.placed) return 'placed';
  if (!spot.valid) return spot.why || 'far';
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
