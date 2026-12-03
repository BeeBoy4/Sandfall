// F3 overlay: tints each grid cell around the player by what it is (walk / almost / water).
import * as THREE from 'three';
import { GRID_N, PLANET_RADIUS as R, ADMIN_RADIUS } from '../config.js';
import { faceUVToDir } from '../world/cubeSphere.js';
import { classifyPoint, cellsAround } from '../game/admin.js';

const COLORS = { walk: new THREE.Color('#3ccf6e'), wade: new THREE.Color('#4cc3f2'), almost: new THREE.Color('#f2c94c'), water: new THREE.Color('#eb5757') };

export function createAdminOverlay(scene, hf) {
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  mesh.renderOrder = 3; mesh.frustumCulled = false; mesh.visible = false;
  scene.add(mesh);
  const lastPos = new THREE.Vector3(1e9, 0, 0);
  let timer = 0;
  const d = { x: 0, y: 0, z: 0 };

  // Corner (i, j) of a face in half-cell units: ii, jj in 0..2·GRID_N. Height = the real ground surface there.
  function point(face, ii, jj, out, k) {
    faceUVToDir(face, (ii / (2 * GRID_N)) * 2 - 1, (jj / (2 * GRID_N)) * 2 - 1, d);
    const r = R + Math.max(0, hf.groundHeight(d)) + 0.04;
    out[k] = d.x * r; out[k + 1] = d.y * r; out[k + 2] = d.z * r;
  }

  // Each cell is drawn as 4 quarter-squares, each coloured by what is under its own centre,
  // so the colours follow the real (sloped) shore instead of whole cells.
  function rebuild(pos) {
    const cells = cellsAround(pos, ADMIN_RADIUS);
    const p = new Float32Array(cells.length * 4 * 18), c = new Float32Array(cells.length * 4 * 18);
    const q = new Float32Array(12);
    let n = 0;
    for (const idx of cells) {
      const NN = GRID_N * GRID_N, f = Math.floor(idx / NN), r = idx - f * NN, j = Math.floor(r / GRID_N), i = r - j * GRID_N;
      for (let sb = 0; sb < 2; sb++) for (let sa = 0; sa < 2; sa++) {
        const ii = 2 * i + sa, jj = 2 * j + sb;
        point(f, ii, jj, q, 0); point(f, ii + 1, jj, q, 3); point(f, ii + 1, jj + 1, q, 6); point(f, ii, jj + 1, q, 9);
        const cx = (q[0] + q[3] + q[6] + q[9]) / 4, cy = (q[1] + q[4] + q[7] + q[10]) / 4, cz = (q[2] + q[5] + q[8] + q[11]) / 4;
        // shrink toward the centre so the quarters read as a grid
        for (let k = 0; k < 12; k += 3) { q[k] = cx + (q[k] - cx) * 0.88; q[k + 1] = cy + (q[k + 1] - cy) * 0.88; q[k + 2] = cz + (q[k + 2] - cz) * 0.88; }
        faceUVToDir(f, ((ii + 0.5) / (2 * GRID_N)) * 2 - 1, ((jj + 0.5) / (2 * GRID_N)) * 2 - 1, d);
        const col = COLORS[classifyPoint(hf, d)];
        for (const o of [0, 3, 6, 0, 6, 9]) {
          p[n] = q[o]; p[n + 1] = q[o + 1]; p[n + 2] = q[o + 2];
          c[n] = col.r; c[n + 1] = col.g; c[n + 2] = col.b;
          n += 3;
        }
      }
    }
    mesh.geometry.dispose();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    mesh.geometry = g;
  }

  return {
    setVisible(on) { mesh.visible = on; if (on) lastPos.set(1e9, 0, 0); },
    update(dt, playerPos, force = false) {
      if (!mesh.visible) return;
      timer += dt;
      if (force || playerPos.distanceTo(lastPos) > 1 || timer > 0.25) { timer = 0; lastPos.copy(playerPos); rebuild(playerPos); }
    },
  };
}
