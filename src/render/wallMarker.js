// The throw marker for a drained wall: an octagon outline matching the inside of the wall (the sand you throw there fills
// exactly this shape). A thin ribbon draped on the ground just inside the wall's inner edge, same light colour as the ring (drawn over the bags so it stays visible).
import * as THREE from 'three';
import { PLANET_RADIUS as R, WALL_THICKNESS } from '../config.js';
import { localToDir } from '../game/wall.js';

const STEPS = 8, WIDTH = 0.22, LIFT = 0.07;
const _d = { x: 0, y: 0, z: 0 };

export function createWallMarker(scene) {
  const verts = 8 * STEPS * 2;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((verts + 2) * 3), 3));
  const idx = [];
  for (let i = 0; i < verts / 2; i++) { const a = i * 2, b = ((i + 1) % (verts / 2)) * 2; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, depthTest: false }));
  mesh.renderOrder = 2; mesh.frustumCulled = false; mesh.visible = false;
  scene.add(mesh);
  const pos = geo.attributes.position;

  /** Drape the octagon on the ground inside `wall` (heightfield `hf`). */
  function update(wall, hf) {
    const aIn = wall.apothem - WALL_THICKNESS / 2, rin = aIn / Math.cos(Math.PI / 8);
    let n = 0;
    for (let k = 0; k < 8; k++) {
      const a0 = wall.rot + k * Math.PI / 4, a1 = wall.rot + (k + 1) * Math.PI / 4;
      for (let s = 0; s < STEPS; s++) {
        const t = s / STEPS;
        const x = (Math.cos(a0) * (1 - t) + Math.cos(a1) * t) * rin, y = (Math.sin(a0) * (1 - t) + Math.sin(a1) * t) * rin;
        const len = Math.hypot(x, y);
        for (const f of [0.995, 1 - WIDTH / len]) { // outer edge (just inside the wall) and inner edge
          localToDir(wall, x * f, y * f, _d);
          const h = hf.groundHeight(_d) + LIFT;
          pos.setXYZ(n++, _d.x * (R + h), _d.y * (R + h), _d.z * (R + h));
        }
      }
    }
    pos.needsUpdate = true;
  }
  return { mesh, update };
}
