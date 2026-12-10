// Treasure (design §7.19): what lies on the seabed, the bag you carry it in, selling and the trophy shelf. Pure rules, no DOM and no
// rendering. The treasure lies on the whole seabed from the start (generated lazily and the same every time, see `generateCell`);
// you only see and pick up a find once the water over it has been pumped out. State: `{ finds, bag, shelf, collected, seen }`
//   finds      loose finds lying in the world: { id, kind, dir: [x, y, z] } (older saves and debug drops; the seabed's own are generated)
//   bag        the kinds you carry, one entry per item ('shell', 'shell', 'anchor', ...); the last one is the one in your hand
//   shelf      the kinds on display on the trophy shelf (each at most once)
//   collected  Set of the ids of seabed finds you already took (they never come back)
//   seen       Set of the ids of finds a pumped-out wall has fully uncovered: they stay visible even after the wall is gone
// A find is { id, kind, dir } (a unit direction; it rests on top of whatever the ground is there).
import { TREASURE, WALL_RADIUS, WALL_THICKNESS, PLANET_RADIUS as R, GRID_N } from '../config.js';
import { dirToFaceUV, faceUVToDir } from '../world/cubeSphere.js';
import { seabedHeight } from '../world/seabed.js';
import { localToDir, inside, onBand, level } from './wall.js';

export const KINDS = TREASURE.kinds;
export const KIND_IDS = KINDS.map((k) => k.id);
export const kindOf = (id) => KINDS.find((k) => k.id === id) || null;
export const valueOf = (id) => kindOf(id)?.value || 0;

export function newTreasure() { return { finds: [], bag: [], shelf: [], collected: new Set(), seen: new Set() }; }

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

/** 0 (`depthMin` metres deep or less) .. 1 (`depthFull` 1.4 m) .. `deep.fMax` 2 (`deep.depthMax` 3 m or more). `floor` is the sea-floor height (negative). */
export function depthFactor(floor) {
  const d = -floor, D = TREASURE.deep;
  if (d <= TREASURE.depthFull) return Math.max(0, (d - TREASURE.depthMin) / (TREASURE.depthFull - TREASURE.depthMin));
  return Math.min(D.fMax, 1 + (d - TREASURE.depthFull) / (D.depthMax - TREASURE.depthFull) * (D.fMax - 1));
}
/** The f the kinds' depthBoost works with: f itself up to 1, then only `deep.kindScale` of the pace beyond. */
export const weightF = (f) => (f <= 1 ? f : 1 + (f - 1) * TREASURE.deep.kindScale);

/** The roll weights of the eight kinds at a depth factor f (a kind is 0 below its `minF`). */
export const kindWeights = (f) => KINDS.map((k) => (f < k.minF ? 0 : k.weight * Math.max(0.05, 1 + k.depthBoost * weightF(f))));

/** The chance of 0, 1, 2, 3, 4 finds at a depth factor f: TREASURE.countAt at the depths TREASURE.countF, blended between neighbours. */
export function countWeights(f) {
  const rows = TREASURE.countAt, fs = TREASURE.countF, x = Math.max(fs[0], Math.min(fs[fs.length - 1], f));
  let i = 0; while (i < fs.length - 2 && x > fs[i + 1]) i++;
  const t = (x - fs[i]) / (fs[i + 1] - fs[i]);
  return rows[i].map((a, k) => a + (rows[i + 1][k] - a) * t);
}
/** The average number of finds a wall holds at depth factor f (the old per-wall table: 0.44 shallow, 1.1 middle, 2.0 deep). */
export function expectedCount(f) {
  const w = countWeights(f); let sum = 0, tot = 0;
  w.forEach((p, n) => { sum += p * n; tot += p; });
  return sum / tot;
}

function pick(weights, r) {
  let sum = 0; for (const x of weights) sum += x;
  let t = r * sum;
  for (let i = 0; i < weights.length; i++) { t -= weights[i]; if (t < 0) return i; }
  return weights.length - 1;
}

// ---- the treasure on the seabed ----
/** Inside area (m2) of the standard wall: the octagon within the bags (apothem minus half the bag thickness). Density = expectedCount / this. */
export const WALL_INSIDE_AREA = (() => { const a = WALL_RADIUS * Math.cos(Math.PI / 8) - WALL_THICKNESS / 2; return 8 * a * a * Math.tan(Math.PI / 8); })();
/** Finds per m2 at depth factor f. */
export const densityAt = (f) => expectedCount(f) / WALL_INSIDE_AREA;

const W = TREASURE.world, CPF = GRID_N / W.cellCells; // coarse cells per face edge
const SPACE_AREA = Math.PI * TREASURE.spacing * TREASURE.spacing; // the keep-out disc of a find
// Finds closer than `spacing` to an earlier one are dropped, which thins the crowd a little; the candidates are drawn denser by this to make up for it.
const candidateDensity = (rho) => -Math.log(1 - Math.min(0.9, rho * SPACE_AREA)) / SPACE_AREA;
const MAX_DENSITY = candidateDensity(densityAt(TREASURE.deep.fMax));
/** The share of the densest candidates kept at depth factor f. */
const keepShare = (f) => candidateDensity(densityAt(f)) / MAX_DENSITY;

export const cellKey = (face, I, J) => face * CPF * CPF + J * CPF + I;
/** The coarse cell holding a direction. */
export function cellOfDir(dir) {
  const { face, u, v } = dirToFaceUV(dir);
  const I = Math.min(CPF - 1, Math.max(0, Math.floor(((u + 1) / 2) * CPF))), J = Math.min(CPF - 1, Math.max(0, Math.floor(((v + 1) / 2) * CPF)));
  return cellKey(face, I, J);
}
const _c = { x: 0, y: 0, z: 0 };
/** Unit direction of the middle of a coarse cell. */
export function cellCentre(key, out = { x: 0, y: 0, z: 0 }) {
  const face = Math.floor(key / (CPF * CPF)), r = key - face * CPF * CPF, J = Math.floor(r / CPF), I = r - J * CPF;
  return faceUVToDir(face, ((I + 0.5) / CPF) * 2 - 1, ((J + 0.5) / CPF) * 2 - 1, out);
}

/** The finds of one coarse cell: the same every time (seeded by TREASURE.world.seed and the cell id), only on natural seabed (never on
 *  land), more and better the deeper the seabed there. `seabed(dir)` is the natural seabed height (the real one by default). Each find
 *  also carries `sea`, the natural seabed height under it. */
export function generateCell(key, seabed = seabedHeight) {
  const face = Math.floor(key / (CPF * CPF)), r = key - face * CPF * CPF, J = Math.floor(r / CPF), I = r - J * CPF;
  const rnd = seeded(`${W.seed}:${key}`);
  const at = (i, j) => faceUVToDir(face, (i / CPF) * 2 - 1, (j / CPF) * 2 - 1, { x: 0, y: 0, z: 0 });
  const p00 = at(I, J), p10 = at(I + 1, J), p01 = at(I, J + 1);
  const ax = p10.x - p00.x, ay = p10.y - p00.y, az = p10.z - p00.z, bx = p01.x - p00.x, by = p01.y - p00.y, bz = p01.z - p00.z;
  const area = Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) * R * R; // this cell's real area (m2)
  const K = area * MAX_DENSITY, n = Math.floor(K) + (rnd() < K - Math.floor(K) ? 1 : 0);
  const out = [];
  for (let k = 0; k < n; k++) {
    // all the random numbers of a candidate are drawn first, so one dropped candidate never shifts the others
    const ru = rnd(), rv = rnd(), rKeep = rnd(), rKind = rnd();
    const d = faceUVToDir(face, ((I + ru) / CPF) * 2 - 1, ((J + rv) / CPF) * 2 - 1, { x: 0, y: 0, z: 0 });
    const s = seabed(d);
    if (!(s < 0)) continue; // natural land: nothing there
    const f = depthFactor(s);
    if (rKeep >= keepShare(f)) continue;
    if (out.some((o) => Math.hypot(o.dir[0] - d.x, o.dir[1] - d.y, o.dir[2] - d.z) * R < TREASURE.spacing)) continue;
    out.push({ id: `w${key}:${k}`, kind: KINDS[pick(kindWeights(f), rKind)].id, dir: [d.x, d.y, d.z], sea: s });
  }
  return out;
}

/** The generated treasure around the player: coarse cells within `genRadius` are made a few per frame as you walk (and forgotten
 *  again beyond `dropRadius`; they come back identical). `list` holds every find of the cells that are loaded. */
export function createField(seabed = seabedHeight) {
  const cells = new Map(); // key -> finds
  let list = [], dirty = false, lastDir = null;
  const t1 = { x: 0, y: 0, z: 0 }, t2 = { x: 0, y: 0, z: 0 }, p = { x: 0, y: 0, z: 0 };
  const pending = [];
  function plan(dir, radius) {
    // sample the ground around you every ~half a cell and note which cells they fall in
    const l = Math.hypot(dir.x, dir.y, dir.z), n = { x: dir.x / l, y: dir.y / l, z: dir.z / l };
    const ref = Math.abs(n.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
    let ax = ref.y * n.z - ref.z * n.y, ay = ref.z * n.x - ref.x * n.z, az = ref.x * n.y - ref.y * n.x; const al = Math.hypot(ax, ay, az);
    t1.x = ax / al; t1.y = ay / al; t1.z = az / al;
    t2.x = n.y * t1.z - n.z * t1.y; t2.y = n.z * t1.x - n.x * t1.z; t2.z = n.x * t1.y - n.y * t1.x;
    const step = 10, m = Math.ceil((radius + 20) / step), seen = new Map();
    for (let a = -m; a <= m; a++) for (let b = -m; b <= m; b++) {
      const dx = a * step, dy = b * step, dist = Math.hypot(dx, dy);
      if (dist > radius + 12) continue;
      p.x = n.x + (dx * t1.x + dy * t2.x) / R; p.y = n.y + (dx * t1.y + dy * t2.y) / R; p.z = n.z + (dx * t1.z + dy * t2.z) / R;
      const key = cellOfDir(p);
      if (!(seen.get(key) <= dist)) seen.set(key, dist);
    }
    return [...seen].sort((x, y) => x[1] - y[1]).map((e) => e[0]);
  }
  const rebuild = () => { list = []; for (const f of cells.values()) for (const x of f) list.push(x); dirty = false; };
  return {
    cells,
    get list() { if (dirty) rebuild(); return list; },
    /** Generate the missing cells around `dir`: at most `budget` of them (nearest first). Returns how many are still waiting. */
    update(dir, budget = W.cellsPerFrame, radius = W.genRadius) {
      const l = Math.hypot(dir.x, dir.y, dir.z), nx = dir.x / l, ny = dir.y / l, nz = dir.z / l;
      // work out the wanted cells again only when you have moved a few metres
      if (!lastDir || Math.hypot(nx - lastDir.x, ny - lastDir.y, nz - lastDir.z) * R >= 6) {
        lastDir = { x: nx, y: ny, z: nz };
        pending.length = 0; for (const k of plan(dir, radius)) if (!cells.has(k)) pending.push(k);
        // forget what is far away
        for (const k of [...cells.keys()]) {
          cellCentre(k, _c);
          if (Math.acos(Math.max(-1, Math.min(1, _c.x * nx + _c.y * ny + _c.z * nz))) * R > W.dropRadius) { cells.delete(k); dirty = true; }
        }
      }
      for (let i = 0; i < budget && pending.length; i++) { const k = pending.shift(); if (!cells.has(k)) { cells.set(k, generateCell(k, seabed)); dirty = true; } }
      return pending.length;
    },
  };
}

// ---- placing loose finds (debug drops, tests) ----
/** Put `kinds` at random spots on the floor inside the wall (spread out). Returns loose finds. */
export function placeFinds(w, kinds, rnd, key = 'loose') {
  const rad = Math.max(0.5, w.apothem - WALL_THICKNESS / 2 - 0.35);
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

// ---- seeing and reaching finds: only what the pumping has uncovered ----
/** How far the water stands over a find (m, negative = the find is above it): the wall's current level inside a wall, the sea (0) elsewhere. */
export function waterOver(f, h, wall) {
  const d = f.dir;
  if (wall) {
    if (onBand(wall, d[0], d[1], d[2])) return Infinity; // under the bags: never uncovered
    if (inside(wall, d[0], d[1], d[2])) return level(wall) - h;
  }
  return -h; // open sea: covered while the ground there is below sea level (sand thrown over it lifts it out)
}
/** 0 (hidden) .. 1 (fully uncovered). Inside a wall a find fades in over the last `reveal` metres of water above it. On top of that any
 *  find under shallow water (0 < water <= `shallowDepth`, in the open sea or in a wall that still holds water) shows faintly: up to
 *  `shallowAlpha` right under the surface, 0 at `shallowDepth`; the larger of the two counts. Dry ground (sand thrown over the sea) stays
 *  hidden unless a wall uncovered it (`seen`), and the band under the bags never shows. The faint look is only a look: see `isExposed`. */
export function exposure(f, h, wall, seen) {
  if (seen && seen.has(f.id)) return 1;
  const wo0 = waterOver(f, h, wall);
  let faint = 0;
  if (wo0 > 0 && wo0 < W.shallowDepth) faint = W.shallowAlpha * (1 - wo0 / W.shallowDepth);
  const inWall = !!wall && inside(wall, f.dir[0], f.dir[1], f.dir[2]);
  if (!inWall) return faint;
  const wo = wo0 - W.slack;
  if (!(wo > 0)) return 1;
  return Math.max(faint, Math.min(1, 1 - wo / W.reveal));
}
/** Can this find be picked up: uncovered by a pumped-out wall (now or before)? */
export const isExposed = (f, h, wall, seen) => (seen && seen.has(f.id)) || (!!wall && inside(wall, f.dir[0], f.dir[1], f.dir[2]) && waterOver(f, h, wall) <= W.slack);

/** Where a find rests (a point on the ground there, `lift` metres up), written into `out`. */
export function findPoint(f, hf, out, lift = 0) {
  const g = hf.groundHeight({ x: f.dir[0], y: f.dir[1], z: f.dir[2] }) + lift;
  out.x = f.dir[0] * (R + g); out.y = f.dir[1] * (R + g); out.z = f.dir[2] * (R + g); return out;
}

const _p = { x: 0, y: 0, z: 0 }, _d = { x: 0, y: 0, z: 0 };
const NEAR_DOT = Math.cos((TREASURE.pickupRange + 1) / R);
/** The find you could pick up: uncovered, within `pickupRange` metres of your feet and roughly in front of you (`forward` is the unit
 *  tangent you face). The nearest wins. `extra` = more finds to look at (the generated ones near you); collected ones never count. */
export function findInReach(t, hf, pos, forward, extra = []) {
  let best = null, bd = Infinity;
  const l = Math.hypot(pos.x, pos.y, pos.z), ux = pos.x / l, uy = pos.y / l, uz = pos.z / l, wall = hf.wall;
  const test = (f) => {
    if (f.dir[0] * ux + f.dir[1] * uy + f.dir[2] * uz < NEAR_DOT) return; // nowhere near: one dot product
    if (t.collected.has(f.id)) return;
    _d.x = f.dir[0]; _d.y = f.dir[1]; _d.z = f.dir[2];
    const h = hf.groundHeight(_d);
    if (!isExposed(f, h, wall, t.seen)) return;
    findPoint(f, hf, _p);
    const dx = _p.x - pos.x, dy = _p.y - pos.y, dz = _p.z - pos.z, d = Math.hypot(dx, dy, dz);
    if (d > TREASURE.pickupRange || d >= bd) return;
    if (d > 0.8) {
      const up = dx * ux + dy * uy + dz * uz, hx = dx - ux * up, hy = dy - uy * up, hz = dz - uz * up, hl = Math.hypot(hx, hy, hz) || 1;
      if ((hx * forward.x + hy * forward.y + hz * forward.z) / hl < TREASURE.pickupDot) return;
    }
    best = f; bd = d;
  };
  for (const f of t.finds) test(f);
  for (const f of extra) test(f);
  return best;
}

/** How many finds the bag holds with this net level (0 = no net: TREASURE.bagStart). */
export const bagCapacity = (netLevel = 0) => (netLevel > 0 ? TREASURE.net[Math.min(netLevel, TREASURE.net.length) - 1].capacity : TREASURE.bagStart);
export const bagFull = (t, max) => t.bag.length >= max;

/** Put a find (the object, or the id of a loose one) in the bag (at most `max` finds). A loose find leaves the list; a seabed find is
 *  remembered in `collected` so it never comes back. Returns its kind, or null when the bag is full, the find is unknown or already taken. */
export function pickUp(t, find, max = Infinity) {
  if (typeof find === 'string') find = t.finds.find((f) => f.id === find);
  if (!find || t.bag.length >= max || t.collected.has(find.id)) return null;
  const i = t.finds.findIndex((f) => f.id === find.id);
  if (i >= 0) t.finds.splice(i, 1); else t.collected.add(find.id);
  t.bag.push(find.kind);
  return find.kind;
}

/** The bag as [{ kind, count }] in the kinds' order (for the shop's list). */
export function bagCounts(t) {
  return KINDS.map((k) => ({ kind: k.id, count: t.bag.filter((x) => x === k.id).length })).filter((e) => e.count > 0);
}
export const bagValue = (t) => t.bag.reduce((s, k) => s + valueOf(k), 0);
/** The kind in your hand: the one picked up last (null when the bag is empty). */
export const heldFind = (t) => (t.bag.length ? t.bag[t.bag.length - 1] : null);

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

// ---- the trophy shelf: one spot per kind; put an item there, or take it back ----
/** Kinds you hold that aren't on the shelf yet (one each: extra copies stay in the bag to sell). */
export function shelfNew(t) { return KIND_IDS.filter((k) => t.bag.includes(k) && !t.shelf.includes(k)); }
/** Put one item of `kind` from the bag on its spot. Returns the kind, or null when you hold none or it is on display already. */
export function shelfPut(t, kind) {
  const i = t.bag.lastIndexOf(kind);
  if (i < 0 || t.shelf.includes(kind) || !KIND_IDS.includes(kind)) return null;
  t.bag.splice(i, 1); t.shelf.push(kind);
  return kind;
}
/** Take `kind` off the shelf into the bag (it ends up in your hand). Returns the kind, or null when it isn't there or the bag is full (`max`). */
export function shelfTake(t, kind, max = Infinity) {
  const i = t.shelf.indexOf(kind);
  if (i < 0 || t.bag.length >= max) return null;
  t.shelf.splice(i, 1); t.bag.push(kind);
  return kind;
}
/** The kind a shelf aim should put: the one for the aimed spot if you hold it, else the newest kind you carry that is not on display (null = nothing to put). */
export function shelfPutKind(t, aimed) {
  if (aimed && !t.shelf.includes(aimed) && t.bag.includes(aimed)) return aimed;
  for (let i = t.bag.length - 1; i >= 0; i--) if (!t.shelf.includes(t.bag[i])) return t.bag[i];
  return null;
}

// ---- saving ----
const fin = (x) => typeof x === 'number' && Number.isFinite(x);
export function treasureToSave(t) {
  return { finds: t.finds.map((f) => ({ id: f.id, kind: f.kind, dir: f.dir.map((x) => Math.round(x * 1e8) / 1e8) })), bag: [...t.bag], shelf: [...t.shelf], collected: [...t.collected], seen: [...t.seen] };
}
/** Older saves (and bad data) give an empty treasure. Old saves' loose finds are kept; their `rolled` list is ignored (the seabed holds the treasure now). */
export function treasureFromSave(d) {
  const t = newTreasure();
  if (!d || typeof d !== 'object') return t;
  const known = (k) => typeof k === 'string' && KIND_IDS.includes(k);
  if (Array.isArray(d.finds)) for (const f of d.finds) {
    if (f && typeof f.id === 'string' && known(f.kind) && Array.isArray(f.dir) && f.dir.length === 3 && f.dir.every(fin) && Math.hypot(...f.dir) > 0.5 && !t.finds.some((o) => o.id === f.id)) t.finds.push({ id: f.id, kind: f.kind, dir: f.dir.slice() });
  }
  if (Array.isArray(d.bag)) t.bag = d.bag.filter(known);
  if (Array.isArray(d.shelf)) t.shelf = [...new Set(d.shelf.filter(known))];
  if (Array.isArray(d.collected)) t.collected = new Set(d.collected.filter((k) => typeof k === 'string'));
  if (Array.isArray(d.seen)) t.seen = new Set(d.seen.filter((k) => typeof k === 'string'));
  for (const f of t.finds) t.seen.add(f.id); // loose finds from older saves were already uncovered
  return t;
}
