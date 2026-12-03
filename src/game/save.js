// Save format v1: only cells that differ from the natural seabed are stored (height in cm).
import * as THREE from 'three';
import { SAVE_KEY } from '../config.js';
import { CELL_COUNT } from '../world/cubeSphere.js';

const fin = (x) => typeof x === 'number' && Number.isFinite(x);
const vec3 = (a) => Array.isArray(a) && a.length === 3 && a.every(fin);

export function serialize({ heightfield, player, sand, surv }) {
  const cells = [];
  for (const i of heightfield.changedCells()) {
    const h = heightfield.height(i);
    // Never round sea up to land: anything below 0 is stored as at most -1 cm.
    cells.push([i, h < 0 ? Math.min(-1, Math.round(h * 100)) : Math.round(h * 100)]);
  }
  return JSON.stringify({
    v: 1,
    cells,
    player: { pos: player.pos.toArray(), forward: player.forward.toArray(), pitch: player.pitch },
    sand: { pile: sand.pile, carried: sand.carried },
    surv: { water: surv.water, mugSips: surv.mugSips },
  });
}

/** Parse and apply a save. Returns {player, sand, surv} or null (heightfield untouched) if invalid. */
export function deserialize(str, heightfield) {
  let d;
  try { d = JSON.parse(str); } catch { return null; }
  if (!d || d.v !== 1 || !Array.isArray(d.cells)) return null;
  for (const c of d.cells) {
    if (!Array.isArray(c) || c.length !== 2 || !Number.isInteger(c[0]) || c[0] < 0 || c[0] >= CELL_COUNT || !fin(c[1])) return null;
  }
  const p = d.player, s = d.sand, w = d.surv;
  if (!p || !vec3(p.pos) || !vec3(p.forward) || !fin(p.pitch)) return null;
  if (!s || !fin(s.pile) || !fin(s.carried) || !w || !fin(w.water) || !Number.isInteger(w.mugSips)) return null;
  const pos = new THREE.Vector3().fromArray(p.pos), forward = new THREE.Vector3().fromArray(p.forward);
  if (pos.lengthSq() === 0 || forward.lengthSq() === 0) return null;

  const touched = [];
  for (const [i, cm] of d.cells) { heightfield.setHeight(i, cm / 100, true); touched.push(i); }
  if (touched.length) heightfield.emit(touched);
  return {
    player: { pos, forward: forward.normalize(), pitch: p.pitch },
    sand: { pile: s.pile, carried: s.carried },
    surv: { water: w.water, mugSips: w.mugSips, passedOut: false },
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
