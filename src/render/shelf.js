// The trophy shelf (design §7.19): a wooden three-tier shelf in the work yard with one spot for each of the seven finds. An
// empty spot shows the kind as a dark see-through silhouette on a pale backboard; a displayed find shows its model.
import * as THREE from 'three';
import { placeOnPlanet } from './place.js';
import { SHELF_DIR, SHELF_SPOT } from '../world/landmarks.js';
import { buildModel, buildSilhouette } from './treasureModels.js';
import { KIND_IDS } from '../game/treasure.js';

const WOOD = new THREE.MeshLambertMaterial({ color: '#9a6a3c' });
const DARK = new THREE.MeshLambertMaterial({ color: '#6b4524' });
const BOARD = new THREE.MeshLambertMaterial({ color: '#efe0b8', emissive: '#8c7b52' });
const PLAQUE = new THREE.MeshLambertMaterial({ color: '#f2c14e' });

// the seven spots (x along the shelf, tier): the tall things (idol, anchor, chest) on the lower shelf, the small ones above
const W = 2.5, TIERS = [0.22, 0.92], TOP = 1.46;
export const SHELF_SPOTS = {
  idol: [-0.8, 0], anchor: [0, 0], chest: [0.8, 0],
  shell: [-0.92, 1], bottle: [-0.3, 1], coins: [0.32, 1], compass: [0.92, 1],
};

export function createShelf(scene, heightfield) {
  const g = new THREE.Group();
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; };
  const D = 0.5;
  for (const s of [-1, 1]) box(0.08, TOP, D, DARK, s * (W / 2), TOP / 2, 0); // sides
  box(W + 0.16, 0.08, D + 0.06, DARK, 0, TOP + 0.02, 0); // top cap
  box(W, TOP - 0.1, 0.03, BOARD, 0, (TOP + 0.1) / 2, -D / 2 + 0.02); // backboard
  for (const y of TIERS) box(W, 0.05, D, WOOD, 0, y - 0.025, 0); // the two shelves
  box(W, 0.12, D, DARK, 0, 0.06, 0); // plinth
  for (const s of [-1, 1]) box(0.06, 0.05, 0.06, DARK, s * (W / 2), TOP + 0.09, 0);
  const spots = {};
  for (const id of KIND_IDS) {
    const [x, tier] = SHELF_SPOTS[id], y = TIERS[tier];
    const model = buildModel(id), ghost = buildSilhouette(id);
    for (const m of [model, ghost]) { m.position.set(x, y, 0.02); m.rotation.y = -0.25; g.add(m); }
    model.visible = false;
    box(0.2, 0.012, 0.02, PLAQUE, x, y - 0.045, D / 2 - 0.0); // a little brass plate on the shelf edge
    spots[id] = { model, ghost };
  }
  placeOnPlanet(g, SHELF_DIR, heightfield.groundHeight(SHELF_DIR), Math.PI + SHELF_SPOT[1]);
  scene.add(g);
  g.updateMatrixWorld(true);
  return {
    /** Show the kinds in `shelf` as models, the rest as silhouettes. */
    sync(shelf) { for (const id of KIND_IDS) { const on = shelf.includes(id); spots[id].model.visible = on; spots[id].ghost.visible = !on; } },
  };
}
