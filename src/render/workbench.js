// The workbench: a wooden table with a sand tray. The sand in the tray grows with the sand you've put in.
import * as THREE from 'three';
import { placeOnPlanet } from './place.js';
import { WORKBENCH_DIR, WORKBENCH_SPIN } from '../world/landmarks.js';

const WOOD = new THREE.MeshLambertMaterial({ color: '#9a6a3c' });
const DARK = new THREE.MeshLambertMaterial({ color: '#6b4524' });
const SAND = new THREE.MeshLambertMaterial({ color: '#f1d79a' });
const METAL = new THREE.MeshLambertMaterial({ color: '#8d969c' });

export function createWorkbench(scene, heightfield) {
  const g = new THREE.Group();
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; };
  box(1.5, 0.1, 0.75, WOOD, 0, 0.85, 0); // top
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.1, 0.85, 0.1, DARK, sx * 0.65, 0.42, sz * 0.3); // legs
  box(1.35, 0.06, 0.06, DARK, 0, 0.25, 0.3); box(1.35, 0.06, 0.06, DARK, 0, 0.25, -0.3); // rails
  box(1.3, 0.04, 0.6, WOOD, 0, 0.27, 0); // lower shelf
  // sand tray on the left half
  box(0.62, 0.03, 0.5, DARK, -0.33, 0.915, 0);
  for (const [w, d, x, z] of [[0.62, 0.04, -0.33, 0.23], [0.62, 0.04, -0.33, -0.23], [0.04, 0.5, -0.62, 0], [0.04, 0.5, -0.04, 0]]) box(w, 0.1, d, DARK, x, 0.96, z);
  const heap = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), SAND);
  heap.position.set(-0.33, 0.93, 0); heap.scale.set(1, 0.01, 0.85); g.add(heap);
  // a hammer and a little saw on the right half
  box(0.05, 0.04, 0.34, DARK, 0.3, 0.92, 0.05).rotation.y = 0.4;
  box(0.16, 0.06, 0.06, METAL, 0.38, 0.93, -0.1).rotation.y = 0.4;
  const saw = box(0.34, 0.01, 0.12, METAL, 0.4, 0.906, 0.2); saw.rotation.y = -0.2;
  // stands against the hut's front wall beside the door, facing out the same way as the hut
  placeOnPlanet(g, WORKBENCH_DIR, heightfield.groundHeight(WORKBENCH_DIR), WORKBENCH_SPIN);
  scene.add(g);
  g.updateMatrixWorld(true);
  let shown = -1;
  return {
    /** World position 0.5 m above the middle of the table top (for the floating sand counter). */
    labelAnchor(out) { return g.localToWorld(out.set(0, 1.4, 0)); },
    /** Show how much sand is banked (heap grows quickly at first, then slowly). */
    update(bank) {
      const k = Math.min(1, Math.sqrt(bank / 60));
      if (k === shown) return;
      shown = k; heap.visible = bank > 0; heap.scale.y = 0.05 + 0.45 * k;
    },
  };
}
