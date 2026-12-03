// Save format v2: only cells that differ from the natural seabed are stored (height in cm), plus the grid size.
// v1 saves (640-cell faces) are converted: each old cell becomes its k×k smaller cells.
import * as THREE from 'three';
import { SAVE_KEY, GRID_N } from '../config.js';
import { sanitizeUpgrades } from './upgrades.js';

const fin = (x) => typeof x === 'number' && Number.isFinite(x);
const vec3 = (a) => Array.isArray(a) && a.length === 3 && a.every(fin);

export function serialize({ heightfield, player, sand, surv, upgrades }) {
  const cells = [];
  for (const i of heightfield.changedCells()) {
    const h = heightfield.height(i);
    // Never round sea up to land: anything below 0 is stored as at most -1 cm.
    cells.push([i, h < 0 ? Math.min(-1, Math.round(h * 100)) : Math.round(h * 100)]);
  }
  return JSON.stringify({
    v: 2,
    grid: GRID_N,
    cells,
    player: { pos: player.pos.toArray(), forward: player.forward.toArray(), pitch: player.pitch },
    sand: { pile: sand.pile, carried: sand.carried },
    surv: { water: surv.water, mugSips: surv.mugSips },
    upgrades: upgrades ? { bank: upgrades.bank, levels: { ...upgrades.levels } } : undefined,
  });
}

/** Parse and apply a save. Returns {player, sand, surv, upgrades} or null (heightfield untouched) if invalid. */
export function deserialize(str, heightfield) {
  let d;
  try { d = JSON.parse(str); } catch { return null; }
  if (!d || (d.v !== 1 && d.v !== 2) || !Array.isArray(d.cells)) return null;
  const grid = d.v === 1 ? 640 : d.grid;
  const k = GRID_N / grid;
  if (!Number.isInteger(grid) || !Number.isInteger(k) || k < 1) return null;
  const oldCount = 6 * grid * grid;
  for (const c of d.cells) {
    if (!Array.isArray(c) || c.length !== 2 || !Number.isInteger(c[0]) || c[0] < 0 || c[0] >= oldCount || !fin(c[1])) return null;
  }
  const p = d.player, s = d.sand, w = d.surv;
  if (!p || !vec3(p.pos) || !vec3(p.forward) || !fin(p.pitch)) return null;
  if (!s || !fin(s.pile) || !fin(s.carried) || !w || !fin(w.water) || !fin(w.mugSips) || w.mugSips < 0) return null;
  const pos = new THREE.Vector3().fromArray(p.pos), forward = new THREE.Vector3().fromArray(p.forward);
  if (pos.lengthSq() === 0 || forward.lengthSq() === 0) return null;

  const touched = [];
  const NN = grid * grid;
  for (const [idx, cm] of d.cells) {
    const f = Math.floor(idx / NN), r = idx - f * NN, j = Math.floor(r / grid), i = r - j * grid;
    for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) {
      const n = f * GRID_N * GRID_N + (j * k + b) * GRID_N + (i * k + a);
      heightfield.setHeight(n, cm / 100, true); touched.push(n);
    }
  }
  if (touched.length) heightfield.emit(touched);
  return {
    player: { pos, forward: forward.normalize(), pitch: p.pitch },
    sand: { pile: s.pile, carried: s.carried },
    surv: { water: w.water, mugSips: w.mugSips, passedOut: false },
    upgrades: sanitizeUpgrades(d.upgrades), // older saves have none: start without upgrades
  };
}

const store = (s) => (s === undefined ? globalThis.localStorage : s);

export function saveGame(game, storage = store()) {
  try { storage.setItem(SAVE_KEY, serialize(game)); return true; } catch { return false; }
}
export function hasSave(storage = store()) {
  try { return !!storage.getItem(SAVE_KEY); } catch { return false; }
}
export function loadGame(heightfield, storage = store()) {
  try { const s = storage.getItem(SAVE_KEY); return s ? deserialize(s, heightfield) : null; } catch { return null; }
}
export function clearSave(storage = store()) {
  try { storage.removeItem(SAVE_KEY); } catch { /* storage unavailable */ }
}
