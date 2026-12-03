// Admin mode helpers: what kind of ground each cell is, for the F3 overlay.
import { cellsInDisc } from '../world/heightfield.js';
import { cellToDir } from '../world/cubeSphere.js';

/** 'walk' = dry ground; 'wade' = shallow water you can walk in; 'almost' = nearly land; 'water' = sea. */
export function classifyPoint(hf, dir) {
  const g = hf.groundHeight(dir);
  if (g >= 0) return 'walk';
  if (hf.walkable(dir)) return 'wade';
  if (Math.max(g, hf.heightAtDir(dir)) > -0.25) return 'almost';
  return 'water';
}
export function classifyCell(hf, idx) {
  return classifyPoint(hf, cellToDir(idx));
}

export function cellsAround(dir, radiusMetres) {
  return [...cellsInDisc(dir, radiusMetres).keys()];
}
