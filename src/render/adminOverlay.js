// F3 overlay: tints each grid cell around the player by what it is (walk / almost / water).
import * as THREE from 'three';
import { GRID_N, PLANET_RADIUS as R, ADMIN_RADIUS } from '../config.js';
import { faceUVToDir } from '../world/cubeSphere.js';
import { classifyCell, cellsAround } from '../game/admin.js';

const COLORS = { walk: new THREE.Color('#3ccf6e'), almost: new THREE.Color('#f2c94c'), water: new THREE.Color('#eb5757') };

export function createAdminOverlay(scene, hf) {
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  mesh.renderOrder = 3; mesh.frustumCulled = false; mesh.visible = false;
  scene.add(mesh);
  const lastPos = new THREE.Vector3(1e9, 0, 0);
  let timer = 0;
  const d = { x: 0, y: 0, z: 0 };

  function corner(face, i, j, out, k) {
    faceUVToDir(face, (i / GRID_N) * 2 - 1, (j / GRID_N) * 2 - 1, d);
    const r = R + Math.max(0, hf.cornerHeight(face, i, j)) + 0.04;
    out[k] = d.x * r; out[k + 1] = d.y * r; out[k + 2] = d.z * r;
  }

  function rebuild(pos) {
    const cells = cellsAround(pos, ADMIN_RADIUS);
    const p = new Float32Array(cells.length * 18), c = new Float32Array(cells.length * 18);
    const q = new Float32Array(12);
    cells.forEach((idx, n) => {
      const NN = GRID_N * GRID_N, f = Math.floor(idx / NN), r = idx - f * NN, j = Math.floor(r / GRID_N), i = r - j * GRID_N;
      corner(f, i, j, q, 0); corner(f, i + 1, j, q, 3); corner(f, i + 1, j + 1, q, 6); corner(f, i, j + 1, q, 9);
      // shrink a little toward the centre so cells read as a grid
      const cx = (q[0] + q[3] + q[6] + q[9]) / 4, cy = (q[1] + q[4] + q[7] + q[10]) / 4, cz = (q[2] + q[5] + q[8] + q[11]) / 4;
      for (let k = 0; k < 12; k += 3) { q[k] = cx + (q[k] - cx) * 0.9; q[k + 1] = cy + (q[k + 1] - cy) * 0.9; q[k + 2] = cz + (q[k + 2] - cz) * 0.9; }
      const order = [0, 3, 6, 0, 6, 9], col = COLORS[classifyCell(hf, idx)];
      order.forEach((o, m) => {
        p.set([q[o], q[o + 1], q[o + 2]], n * 18 + m * 3);
        c.set([col.r, col.g, col.b], n * 18 + m * 3);
      });
    });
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
