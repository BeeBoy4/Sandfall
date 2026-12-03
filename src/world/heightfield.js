// Height of every grid cell, relative to sea level. Sand can raise cells up to BEACH_HEIGHT.
import { CELL_COUNT, dirToCell, cellToDir } from './cubeSphere.js';
import { seabedHeight } from './seabed.js';
import { BEACH_HEIGHT, PLANET_RADIUS, GRID_N } from '../config.js';

export const CELL_SIZE = (PLANET_RADIUS * Math.PI / 2) / GRID_N;

let sharedSeabed = null;
function buildSeabed() {
  if (sharedSeabed) return sharedSeabed;
  const s = new Float32Array(CELL_COUNT);
  const d = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < CELL_COUNT; i++) s[i] = seabedHeight(cellToDir(i, d));
  return (sharedSeabed = s);
}

export class Heightfield {
  constructor() {
    this.seabedArr = buildSeabed();
    this.heights = new Float32Array(this.seabedArr);
    this.changed = new Set();
    this.listeners = [];
  }
  height(i) { return this.heights[i]; }
  seabed(i) { return this.seabedArr[i]; }
  cellAt(dir) { return dirToCell(dir); }
  heightAtDir(dir) { return this.heights[dirToCell(dir)]; }
  isLand(i) { return this.heights[i] >= 0; }
  isPlayerSand(i) { return this.seabedArr[i] < 0 && this.heights[i] >= 0; }
  changedCells() { return this.changed.values(); }
  onChange(cb) { this.listeners.push(cb); }
  emit(list) { for (const cb of this.listeners) cb(list); }

  setHeight(i, h, silent = false) {
    this.heights[i] = h;
    if (this.heights[i] !== this.seabedArr[i]) this.changed.add(i); else this.changed.delete(i);
    if (!silent) this.emit([i]);
  }

  /** How much more sand cell i can take: only cells that were originally sea, up to BEACH_HEIGHT. */
  capacity(i) { return this.seabedArr[i] < 0 ? Math.max(0, BEACH_HEIGHT - this.heights[i]) : 0; }

  /** Spread `amount` sand around `dir` within `radius` metres. Returns amount actually used. */
  addSand(dir, amount, radius) {
    if (!(amount > 0)) return 0;
    const l = Math.hypot(dir.x, dir.y, dir.z);
    const n = { x: dir.x / l, y: dir.y / l, z: dir.z / l };
    // tangent basis
    const ref = Math.abs(n.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
    let t1 = { x: ref.y * n.z - ref.z * n.y, y: ref.z * n.x - ref.x * n.z, z: ref.x * n.y - ref.y * n.x };
    const tl = Math.hypot(t1.x, t1.y, t1.z); t1 = { x: t1.x / tl, y: t1.y / tl, z: t1.z / tl };
    const t2 = { x: n.y * t1.z - n.z * t1.y, y: n.z * t1.x - n.x * t1.z, z: n.x * t1.y - n.y * t1.x };

    const step = CELL_SIZE / 2;
    const falloff = radius + step;
    const weights = new Map();
    const steps = Math.ceil(radius / step);
    const p = { x: 0, y: 0, z: 0 };
    for (let a = -steps; a <= steps; a++) for (let b = -steps; b <= steps; b++) {
      const ox = a * step, oy = b * step, d = Math.hypot(ox, oy);
      if (d > radius) continue;
      p.x = n.x + (ox * t1.x + oy * t2.x) / PLANET_RADIUS;
      p.y = n.y + (ox * t1.y + oy * t2.y) / PLANET_RADIUS;
      p.z = n.z + (ox * t1.z + oy * t2.z) / PLANET_RADIUS;
      const c = dirToCell(p), w = 1 - d / falloff;
      if (!(weights.get(c) >= w)) weights.set(c, w);
    }

    let remaining = amount, used = 0;
    const touched = new Set();
    for (let pass = 0; pass < 6 && remaining > 1e-9; pass++) {
      let totalW = 0;
      for (const [c, w] of weights) if (this.capacity(c) > 0) totalW += w;
      if (totalW === 0) break;
      const budget = remaining;
      for (const [c, w] of weights) {
        const cap = this.capacity(c);
        if (cap <= 0) continue;
        const give = Math.min(cap, (budget * w) / totalW);
        const before = this.heights[c];
        this.heights[c] = Math.min(BEACH_HEIGHT, before + give);
        const actual = this.heights[c] - before;
        if (actual > 0) { used += actual; remaining -= actual; touched.add(c); this.changed.add(c); }
      }
    }
    if (touched.size) this.emit([...touched]);
    return used;
  }
}
