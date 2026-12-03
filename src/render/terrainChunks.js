// Terrain drawn as chunk meshes. Chunks past the horizon are hidden, far chunks use a low-detail mesh,
// and Three.js frustum culling skips chunks outside the view.
import * as THREE from 'three';
import { GRID_N, CHUNK_CELLS, PLANET_RADIUS } from '../config.js';
import { faceUVToDir, dirToCell, cellToDir } from '../world/cubeSphere.js';
import { beyondHorizon, pickLod } from './visibility.js';

const R = PLANET_RADIUS;
const PER_FACE = GRID_N / CHUNK_CELLS;
const MAX_BUILDS_PER_FRAME = 12;

/** Four points diagonally around direction d, offset by angle e (handles cube-face seams). */
function tangentOffsets(d, e) {
  const ref = Math.abs(d.y) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const n = new THREE.Vector3(d.x, d.y, d.z);
  const t1 = new THREE.Vector3(...ref).cross(n).normalize();
  const t2 = n.clone().cross(t1);
  return [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => ({
    x: d.x + (a * t1.x + b * t2.x) * e, y: d.y + (a * t1.y + b * t2.y) * e, z: d.z + (a * t1.z + b * t2.z) * e }));
}

const C_GRASS = new THREE.Color('#6cc56a');
const C_SAND = new THREE.Color('#f1d9a0');
const C_PLAYER = new THREE.Color('#ffe9a8');
const C_DEEP = new THREE.Color('#0b3c66');
const C_SHALLOW = new THREE.Color('#d9c48d');

export class TerrainChunks {
  constructor(scene, heightfield) {
    this.hf = heightfield;
    this.material = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.group = new THREE.Group();
    scene.add(this.group);
    this.chunks = [];
    this.byCell = new Map();
    const tmp = { x: 0, y: 0, z: 0 };
    for (let f = 0; f < 6; f++) for (let cj = 0; cj < PER_FACE; cj++) for (let ci = 0; ci < PER_FACE; ci++) {
      const uv = (k) => (k / GRID_N) * 2 - 1;
      const i0 = ci * CHUNK_CELLS, j0 = cj * CHUNK_CELLS, i1 = i0 + CHUNK_CELLS, j1 = j0 + CHUNK_CELLS;
      const c = faceUVToDir(f, uv((i0 + i1) / 2), uv((j0 + j1) / 2));
      let ar = 0;
      for (const [a, b] of [[i0, j0], [i1, j0], [i0, j1], [i1, j1]]) {
        const d = faceUVToDir(f, uv(a), uv(b), tmp);
        ar = Math.max(ar, Math.acos(Math.min(1, d.x * c.x + d.y * c.y + d.z * c.z)));
      }
      const chunk = { f, i0, j0, center: new THREE.Vector3(c.x, c.y, c.z), angR: ar, maxH: 0.1,
        meshes: [null, null], dirty: [true, true], lod: -1 };
      this.chunks.push(chunk);
    }
    heightfield.onChange((list) => this.markDirty(list));
  }

  chunkOfCell(idx) {
    const NN = GRID_N * GRID_N, f = Math.floor(idx / NN), r = idx - f * NN;
    const j = Math.floor(r / GRID_N), i = r - j * GRID_N;
    return f * PER_FACE * PER_FACE + Math.floor(j / CHUNK_CELLS) * PER_FACE + Math.floor(i / CHUNK_CELLS);
  }

  markDirty(idxList) {
    const seen = new Set();
    const d = { x: 0, y: 0, z: 0 };
    for (const idx of idxList) {
      seen.add(this.chunkOfCell(idx));
      // Border vertices sample neighbouring cells, so also mark chunks of cells around this one.
      cellToDir(idx, d);
      for (const o of tangentOffsets(d, 1.2 / GRID_N)) seen.add(this.chunkOfCell(dirToCell(o)));
    }
    for (const k of seen) { const c = this.chunks[k]; c.dirty[0] = c.dirty[1] = true; }
  }

  cornerDir(f, i, j, out) { return faceUVToDir(f, (i / GRID_N) * 2 - 1, (j / GRID_N) * 2 - 1, out); }

  /** Height at a grid corner: max of the (up to 4) cells touching it, so new land shows fully. */
  cornerHeight(d) {
    const hf = this.hf;
    let best = -Infinity, playerSand = false;
    for (const o of tangentOffsets(d, 0.35 / GRID_N)) {
      const idx = dirToCell(o);
      const h = hf.height(idx);
      if (h > best) { best = h; playerSand = hf.isPlayerSand(idx); }
    }
    return { h: best, playerSand };
  }

  build(chunk, lod) {
    const step = lod === 0 ? 1 : 4;
    const n = CHUNK_CELLS / step + 1;
    const pos = new Float32Array(n * n * 3), col = new Float32Array(n * n * 3);
    const d = { x: 0, y: 0, z: 0 }, c = new THREE.Color();
    let maxH = -Infinity;
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
      this.cornerDir(chunk.f, chunk.i0 + a * step, chunk.j0 + b * step, d);
      const { h, playerSand } = this.cornerHeight(d);
      maxH = Math.max(maxH, h);
      const r = R + h, k = (b * n + a) * 3;
      pos[k] = d.x * r; pos[k + 1] = d.y * r; pos[k + 2] = d.z * r;
      if (h >= 0) c.copy(playerSand ? C_PLAYER : h > 1.2 ? C_GRASS : C_SAND);
      else c.copy(C_SHALLOW).lerp(C_DEEP, Math.min(1, -h / 12));
      col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b;
    }
    const idx = [];
    for (let b = 0; b < n - 1; b++) for (let a = 0; a < n - 1; a++) {
      const p = b * n + a;
      idx.push(p, p + 1, p + n, p + 1, p + n + 1, p + n);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    chunk.maxH = maxH;
    const old = chunk.meshes[lod];
    if (old) { this.group.remove(old); old.geometry.dispose(); }
    const m = new THREE.Mesh(g, this.material);
    m.visible = false;
    chunk.meshes[lod] = m;
    chunk.dirty[lod] = false;
    this.group.add(m);
  }

  update(camera) {
    const cam = camera.position;
    let builds = 0, visible = 0;
    const tmp = new THREE.Vector3();
    for (const chunk of this.chunks) {
      const hidden = beyondHorizon(cam, chunk.center, chunk.angR, chunk.maxH, R);
      let want = -1;
      if (!hidden) want = pickLod(tmp.copy(chunk.center).multiplyScalar(R).distanceTo(cam) - chunk.angR * R);
      if (want >= 0 && chunk.dirty[want] && builds < MAX_BUILDS_PER_FRAME) {
        // Prefer near chunks first: near LOD0 always, far ones too while budget lasts.
        this.build(chunk, want); builds++;
      }
      for (let l = 0; l < 2; l++) {
        const m = chunk.meshes[l];
        if (!m) continue;
        // Show the wanted LOD; fall back to the other one while the wanted mesh is not built yet.
        const show = want >= 0 && (l === want ? !!m : !chunk.meshes[want]);
        m.visible = show;
        if (show) visible++;
      }
    }
    this.lastStats = { visible, total: this.chunks.length };
  }

  stats() { return this.lastStats || { visible: 0, total: this.chunks.length }; }
}
