// Admin mode helpers: what kind of ground each cell is, for the F3 overlay.
import { cellsInDisc } from '../world/heightfield.js';
import { cellToDir } from '../world/cubeSphere.js';

/** 'walk' = you can stand there; 'almost' = nearly land (or land cell whose surface is still under water); 'water' = sea. */
export function classifyCell(hf, idx) {
  if (hf.standable(cellToDir(idx))) return 'walk';
  if (hf.height(idx) > -0.25) return 'almost';
  return 'water';
}

export function cellsAround(dir, radiusMetres) {
  return [...cellsInDisc(dir, radiusMetres).keys()];
}
