import { test, expect } from 'vitest';
import * as THREE from 'three';
import { TerrainChunks } from '../src/render/terrainChunks.js';
import { Heightfield } from '../src/world/heightfield.js';
import { GRID_N, CHUNK_CELLS } from '../src/config.js';

const PER = GRID_N / CHUNK_CELLS;
test('changing a cell at a chunk corner marks every chunk that shares its corners', () => {
  const hf = new Heightfield();
  const t = new TerrainChunks(new THREE.Scene(), hf);
  for (const c of t.chunks) c.dirty[0] = c.dirty[1] = false;
  const f = 3, i = 16 * CHUNK_CELLS, j = 4 * CHUNK_CELLS;
  t.markDirty([f * GRID_N * GRID_N + j * GRID_N + i]);
  for (const [ci, cj] of [[15, 3], [16, 3], [15, 4], [16, 4]]) expect(t.chunks[f * PER * PER + cj * PER + ci].dirty[0]).toBe(true);
});
