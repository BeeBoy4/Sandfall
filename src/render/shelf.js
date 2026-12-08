// The trophy shelf (design §7.19): a wooden three-tier shelf inside the shop hut, against its left wall, with one spot for each of the eight finds (the sunken crown has the place of honour on top). An
// empty spot shows the kind as a dark see-through silhouette on a pale backboard; a displayed find shows its model.
import * as THREE from 'three';
import { HUT_INSIDE } from '../world/landmarks.js';
import { buildModel, buildSilhouette } from './treasureModels.js';
import { KIND_IDS } from '../game/treasure.js';

const WOOD = new THREE.MeshLambertMaterial({ color: '#9a6a3c' });
const DARK = new THREE.MeshLambertMaterial({ color: '#6b4524' });
const BOARD = new THREE.MeshLambertMaterial({ color: '#efe0b8', emissive: '#8c7b52' });
const PLAQUE = new THREE.MeshLambertMaterial({ color: '#f2c14e' });

// the eight spots (x along the shelf, tier): the tall things (idol, anchor, chest) on the lower shelf, the small ones above, the crown on top
const W = 2.5, TOP = 1.46, TIERS = [0.22, 0.92, TOP + 0.06]; // the third 'tier' is the top of the unit
const AIM_RADIUS = 0.32; // metres: how close a spot's middle must be to where you look to aim at it (the spots are 0.6 m apart or more)
export const SHELF_SPOTS = {
  idol: [-0.8, 0], anchor: [0, 0], chest: [0.8, 0],
  shell: [-0.92, 1], bottle: [-0.3, 1], coins: [0.32, 1], compass: [0.92, 1],
  crown: [0, 2],
};

/** `hut` is the hut's group (the shelf is its child, so it stands on the hut's floor). */
export function createShelf(hut) {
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
    if (tier === 2) box(0.2, 0.03, 0.012, PLAQUE, x, TOP + 0.02, D / 2 + 0.036); // the crown's brass plate on the front of the top cap
    else box(0.2, 0.012, 0.02, PLAQUE, x, y - 0.045, D / 2 - 0.0); // a little brass plate on the shelf edge
    spots[id] = { model, ghost };
  }
  const at = HUT_INSIDE.shelf; // against the left wall, front facing into the room, a bit smaller than it was outside to fit
  g.position.set(at.x, 0, at.z); g.rotation.y = at.rot; g.scale.setScalar(at.scale);
  hut.add(g);
  g.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(), eyeL = new THREE.Vector3(), viewL = new THREE.Vector3(), q = new THREE.Vector3();
  const centre = Object.fromEntries(KIND_IDS.map((id) => [id, new THREE.Vector3(SHELF_SPOTS[id][0], TIERS[SHELF_SPOTS[id][1]] + 0.13, 0.05)])); // the middle of each spot (shelf space)
  return {
    /** Show the kinds in `shelf` as models, the rest as silhouettes. */
    sync(shelf) { for (const id of KIND_IDS) { const on = shelf.includes(id); spots[id].model.visible = on; spots[id].ghost.visible = !on; } },
    /** Which spot is the view ray (eye + unit view direction, world space) pointing at: the kind whose spot lies closest to the ray (within
     *  `AIM_RADIUS`, in front of you, no further than `maxDist`), or null. */
    aim(eye, view, maxDist = 6) {
      eyeL.copy(eye).applyMatrix4(inv); viewL.copy(view).transformDirection(inv);
      let best = null, bd = AIM_RADIUS;
      for (const id of KIND_IDS) {
        const t = q.copy(centre[id]).sub(eyeL).dot(viewL);
        if (t < 0.2 || t > maxDist) continue;
        const d = q.copy(centre[id]).sub(eyeL).addScaledVector(viewL, -t).length();
        if (d < bd) { bd = d; best = id; }
      }
      return best;
    },
  };
}
