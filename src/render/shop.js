// The shop stall: a wooden counter under a striped cloth awning on four posts, a few goods on the counter (a small
// shovel, a sack of sand, a bucket) and a gold coin sign swinging from the awning. Low-poly and cheap (about 45 meshes).
import * as THREE from 'three';
import { placeOnPlanet } from './place.js';
import { SHOP_DIR, SHOP_SPOT } from '../world/landmarks.js';

const WOOD = new THREE.MeshLambertMaterial({ color: '#9a6a3c' });
const DARK = new THREE.MeshLambertMaterial({ color: '#6b4524' });
const RED = new THREE.MeshLambertMaterial({ color: '#d9473a', side: THREE.DoubleSide });
const CREAM = new THREE.MeshLambertMaterial({ color: '#f4ead2', side: THREE.DoubleSide });
const GOLD = new THREE.MeshLambertMaterial({ color: '#f2c14e' });
const GOLD_DARK = new THREE.MeshLambertMaterial({ color: '#b98a1f' });
const METAL = new THREE.MeshLambertMaterial({ color: '#c4ccd1' });
const BURLAP = new THREE.MeshLambertMaterial({ color: '#c9a36a' });
const PAIL = new THREE.MeshLambertMaterial({ color: '#3f9b6a' });
const SAND = new THREE.MeshLambertMaterial({ color: '#f1d79a' });
const ROPE = new THREE.MeshLambertMaterial({ color: '#6e5232' });

export function createShop(scene, heightfield) {
  const g = new THREE.Group();
  const box = (w, h, d, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); parent.add(m); return m; };
  const cyl = (rt, rb, h, seg, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); m.position.set(x, y, z); parent.add(m); return m; };
  const W = 1.2, D = 0.65; // half width / half depth of the stall (posts stand at the corners)
  // counter: a front panel with a top, and a low back shelf
  box(2.2, 0.86, 0.6, WOOD, 0, 0.43, 0.25);
  box(2.4, 0.07, 0.8, DARK, 0, 0.9, 0.25);
  for (const x of [-0.7, 0, 0.7]) box(0.5, 0.5, 0.02, DARK, x, 0.45, 0.56); // plank panels on the front
  box(2.2, 0.06, 0.4, WOOD, 0, 0.55, -0.45); // back shelf
  // four posts
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.1, 2.3, 0.1, DARK, sx * W, 1.15, sz * D);
  // awning: striped cloth sloping down toward the front (+z), with a scalloped valance
  const STRIPES = 8, sw = (2 * W + 0.4) / STRIPES, len = Math.hypot(2 * D + 0.4, 0.4), tilt = Math.atan2(0.4, 2 * D + 0.4);
  for (let i = 0; i < STRIPES; i++) {
    const s = box(sw, 0.04, len, i % 2 ? CREAM : RED, -(W + 0.2) + sw * (i + 0.5), 2.3, 0);
    s.rotation.x = tilt; s.position.y = 2.35;
    const v = box(sw, 0.2, 0.03, i % 2 ? CREAM : RED, s.position.x, 2.07, D + 0.2);
    v.rotation.x = 0;
  }
  // goods on the counter: a small shovel lying flat, a sack of sand, a bucket
  const shovel = new THREE.Group(); shovel.position.set(-0.7, 0.96, 0.32); shovel.rotation.y = 0.4; g.add(shovel);
  box(0.5, 0.025, 0.025, WOOD, -0.05, 0, 0, shovel);
  box(0.16, 0.012, 0.13, METAL, 0.28, 0, 0, shovel);
  const sack = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), BURLAP); sack.scale.set(1, 0.95, 0.85); sack.position.set(0.05, 1.12, 0.3); g.add(sack);
  cyl(0.05, 0.08, 0.1, 7, BURLAP, 0.05, 1.33, 0.3); box(0.13, 0.02, 0.13, ROPE, 0.05, 1.29, 0.3).rotation.y = 0.5;
  cyl(0.13, 0.1, 0.24, 10, PAIL, 0.72, 1.06, 0.3);
  const heap = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), SAND); heap.position.set(0.72, 1.17, 0.3); heap.scale.y = 0.5; g.add(heap);
  // coin sign hanging from the awning's front edge on two cords
  const sign = new THREE.Group(); sign.position.set(0, 2.0, D + 0.25); g.add(sign);
  for (const sx of [-1, 1]) cyl(0.008, 0.008, 0.28, 4, ROPE, sx * 0.12, 0.14, 0, sign);
  const coin = cyl(0.3, 0.3, 0.05, 20, GOLD, 0, -0.22, 0, sign); coin.rotation.x = Math.PI / 2;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 5, 20), GOLD_DARK); rim.position.set(0, -0.22, 0); sign.add(rim);
  const inner = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.014, 4, 18), GOLD_DARK); inner.position.set(0, -0.22, 0.03); sign.add(inner);
  box(0.06, 0.26, 0.02, GOLD_DARK, 0, -0.22, 0.035, sign); // a bar in the middle of the coin
  // face the hourglass (the stall's front, +z, toward the pole)
  placeOnPlanet(g, SHOP_DIR, heightfield.groundHeight(SHOP_DIR), Math.PI + SHOP_SPOT[1]);
  scene.add(g);
  g.updateMatrixWorld(true);
  let clock = 0;
  return { update(dt) { clock += dt; sign.rotation.z = Math.sin(clock * 1.3) * 0.05; } };
}
