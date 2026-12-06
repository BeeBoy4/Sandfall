// Treasure (design §7.19): what the drained seabed holds, the bag you carry it in, selling and the trophy shelf. Pure rules,
// no DOM and no rendering. State: `{ finds, bag, shelf, rolled }`
//   finds   lying in the world: { id, kind, dir: [x, y, z] } (a unit direction; they rest on top of whatever the ground is there)
//   bag     the kinds you carry, one entry per item ('shell', 'shell', 'anchor', ...)
//   shelf   the kinds on display on the trophy shelf (each at most once)
//   rolled  keys of the wall spots that already rolled their treasure (a wall put back at the same spot doesn't roll again)
import { TREASURE, WALL_THICKNESS, PLANET_RADIUS as R } from '../config.js';
import { localToDir } from './wall.js';

export const KINDS = TREASURE.kinds;
export const KIND_IDS = KINDS.map((k) => k.id);
export const kindOf = (id) => KINDS.find((k) => k.id === id) || null;
export const valueOf = (id) => kindOf(id)?.value || 0;

export function newTreasure() { return { finds: [], bag: [], shelf: [], rolled: [] }; }

/** Where a wall sits, rounded to about 3 m: the same spot gives the same key (and so the same treasure, rolled once). */
export function treasureKey(w) {
  const s = TREASURE.keyStep;
  return `${Math.round(w.c.x / s)}_${Math.round(w.c.y / s)}_${Math.round(w.c.z / s)}`;
}

/** A small seeded random generator (mulberry32) started from a string. */
export function seeded(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = (Math.imul(h ^ (h >>> 16), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 0 (`depthMin` metres deep or less) .. 1 (`depthFull` metres deep or more). `floor` is the wall's lowest sea-floor height (negative). */
export const depthFactor = (floor) => Math.max(0, Math.min(1, (-floor - TREASURE.depthMin) / (TREASURE.depthFull - TREASURE.depthMin)));

/** The roll weights of the seven kinds at a depth factor f (a kind is 0 below its `minF`). */
export const kindWeights = (f) => KINDS.map((k) => (f < k.minF ? 0 : k.weight * Math.max(0.05, 1 + k.depthBoost * f)));

/** The chance of 0, 1, 2, 3 finds at a depth factor f: TREASURE.countAt (shallow, middle, deep), blended between neighbours. */
export function countWeights(f) {
  const rows = TREASURE.countAt, x = Math.max(0, Math.min(1, f)) * (rows.length - 1), i = Math.min(rows.length - 2, Math.floor(x)), t = x - i;
  return rows[i].map((a, k) => a + (rows[i + 1][k] - a) * t);
}

function pick(weights, r) {
  let sum = 0; for (const x of weights) sum += x;
  let t = r * sum;
  for (let i = 0; i < weights.length; i++) { t -= weights[i]; if (t < 0) return i; }
  return weights.length - 1;
}

/** How many finds (0..3) and which kinds, for a wall with this floor, from the random function `rnd`. */
export function rollKinds(floor, rnd) {
  const f = depthFactor(floor);
  const n = pick(countWeights(f), rnd()), kinds = [], kw = kindWeights(f);
  for (let i = 0; i < n; i++) kinds.push(KINDS[pick(kw, rnd())].id);
  return kinds;
}

/** Put `kinds` at random spots on the floor inside the wall (spread out, away from the bags). Returns the finds. */
export function placeFinds(w, kinds, rnd, key = treasureKey(w)) {
  const rad = Math.max(0.5, w.apothem - WALL_THICKNESS / 2 - TREASURE.edgeMargin);
  const pts = [], finds = [];
  kinds.forEach((kind, i) => {
    let best = null;
    for (let tries = 0; tries < 24; tries++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * rad, x = Math.cos(a) * r, y = Math.sin(a) * r;
      const clear = pts.every(([px, py]) => Math.hypot(px - x, py - y) >= TREASURE.spacing);
      if (!best || clear) best = [x, y];
      if (clear) break;
    }
    pts.push(best);
    const d = localToDir(w, best[0], best[1]);
    finds.push({ id: `${key}:${i}`, kind, dir: [d.x, d.y, d.z] });
  });
  return finds;
}

/** The treasure the wall at this spot holds: stable (seeded from the key), 0..3 finds, deeper floors better. */
export function rollTreasure(w) {
  const key = treasureKey(w), rnd = seeded('treasure:' + key);
  return placeFinds(w, rollKinds(w.floor, rnd), rnd, key);
}

/** The wall is dry: roll once per spot. Returns the new finds ([] when this spot rolled before). */
export function rollForWall(t, w) {
  const key = treasureKey(w);
  if (t.rolled.includes(key)) return [];
  t.rolled.push(key);
  const finds = rollTreasure(w);
  t.finds.push(...finds);
  return finds;
}

/** Where a find rests (a point on the ground there, `lift` metres up), written into `out`. */
export function findPoint(f, hf, out, lift = 0) {
  const g = hf.groundHeight({ x: f.dir[0], y: f.dir[1], z: f.dir[2] }) + lift;
  out.x = f.dir[0] * (R + g); out.y = f.dir[1] * (R + g); out.z = f.dir[2] * (R + g); return out;
}

const _p = { x: 0, y: 0, z: 0 };
/** The find you could pick up: within `pickupRange` metres of your feet and roughly in front of you (`forward` is the unit
 *  tangent you face). The nearest wins. */
export function findInReach(t, hf, pos, forward) {
  let best = null, bd = Infinity;
  const l = Math.hypot(pos.x, pos.y, pos.z), ux = pos.x / l, uy = pos.y / l, uz = pos.z / l;
  for (const f of t.finds) {
    findPoint(f, hf, _p);
    const dx = _p.x - pos.x, dy = _p.y - pos.y, dz = _p.z - pos.z, d = Math.hypot(dx, dy, dz);
    if (d > TREASURE.pickupRange || d >= bd) continue;
    if (d > 0.8) {
      const up = dx * ux + dy * uy + dz * uz, hx = dx - ux * up, hy = dy - uy * up, hz = dz - uz * up, hl = Math.hypot(hx, hy, hz) || 1;
      if ((hx * forward.x + hy * forward.y + hz * forward.z) / hl < TREASURE.pickupDot) continue;
    }
    best = f; bd = d;
  }
  return best;
}

/** How many finds the bag holds with this net level (0 = no net: TREASURE.bagStart). */
export const bagCapacity = (netLevel = 0) => (netLevel > 0 ? TREASURE.net[Math.min(netLevel, TREASURE.net.length) - 1].capacity : TREASURE.bagStart);
export const bagFull = (t, max) => t.bag.length >= max;

/** Put a find in the bag (at most `max` finds). Returns its kind, or null when it isn't lying in the world or the bag is full. */
export function pickUp(t, id, max = Infinity) {
  const i = t.finds.findIndex((f) => f.id === id);
  if (i < 0 || t.bag.length >= max) return null;
  const [f] = t.finds.splice(i, 1);
  t.bag.push(f.kind);
  return f.kind;
}

/** The bag as [{ kind, count }] in the kinds' order (for the shop's list). */
export function bagCounts(t) {
  return KINDS.map((k) => ({ kind: k.id, count: t.bag.filter((x) => x === k.id).length })).filter((e) => e.count > 0);
}
export const bagValue = (t) => t.bag.reduce((s, k) => s + valueOf(k), 0);

/** Sell one item of a kind from the bag; coins go to wallet.money. Returns the coins, or 0 when you hold none. */
export function sellOne(t, wallet, kind) {
  const i = t.bag.indexOf(kind);
  if (i < 0) return 0;
  t.bag.splice(i, 1);
  const v = valueOf(kind); wallet.money += v; return v;
}
/** Sell everything in the bag. Returns the coins. */
export function sellAll(t, wallet) {
  const v = bagValue(t); t.bag.length = 0; wallet.money += v; return v;
}

/** Kinds you hold that aren't on the shelf yet (one each: extra copies stay in the bag to sell). */
export function shelfNew(t) { return KIND_IDS.filter((k) => t.bag.includes(k) && !t.shelf.includes(k)); }
/** Put one of each new kind on the shelf. Returns the kinds put there. */
export function putOnShelf(t) {
  const added = shelfNew(t);
  for (const k of added) { t.bag.splice(t.bag.indexOf(k), 1); t.shelf.push(k); }
  return added;
}

// ---- saving ----
const fin = (x) => typeof x === 'number' && Number.isFinite(x);
export function treasureToSave(t) {
  return { finds: t.finds.map((f) => ({ id: f.id, kind: f.kind, dir: f.dir.map((x) => Math.round(x * 1e8) / 1e8) })), bag: [...t.bag], shelf: [...t.shelf], rolled: [...t.rolled] };
}
/** Older saves (and bad data) give an empty treasure. */
export function treasureFromSave(d) {
  const t = newTreasure();
  if (!d || typeof d !== 'object') return t;
  const known = (k) => typeof k === 'string' && KIND_IDS.includes(k);
  if (Array.isArray(d.finds)) for (const f of d.finds) {
    if (f && typeof f.id === 'string' && known(f.kind) && Array.isArray(f.dir) && f.dir.length === 3 && f.dir.every(fin) && Math.hypot(...f.dir) > 0.5 && !t.finds.some((o) => o.id === f.id)) t.finds.push({ id: f.id, kind: f.kind, dir: f.dir.slice() });
  }
  if (Array.isArray(d.bag)) t.bag = d.bag.filter(known);
  if (Array.isArray(d.shelf)) t.shelf = [...new Set(d.shelf.filter(known))];
  if (Array.isArray(d.rolled)) t.rolled = [...new Set(d.rolled.filter((k) => typeof k === 'string'))];
  return t;
}
