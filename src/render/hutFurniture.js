// The furniture inside the shop hut (§7.22) that is not the counter: the wall bench (a sturdy table with sandbags, stone blocks and metal plates on it) and the closet
// (a tall wooden wardrobe with boots and suits inside and two doors that swing open while its menu is up). Both are added to the hut's ONE merged static mesh
// (the closet's two door leaves are two more small meshes). Hut-local coordinates, positions from HUT_INSIDE in world/landmarks.js.
import * as THREE from 'three';
import { HUT_INSIDE } from '../world/landmarks.js';
import { Batch, C } from './batch.js';

const SPH = new THREE.SphereGeometry(1, 8, 6);
const sphere = (S, r, color, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0) => S.add(SPH, color, x, y, z, 0, ry, 0, new THREE.Vector3(r * sx, r * sy, r * sz));

/** The wall bench against the right wall: its long side runs along z, you stand to its -x side. */
export function addWallBench(S) {
  const { x: cx, z: cz, len, d } = HUT_INSIDE.wallBench, TOP = 0.92;
  S.box(d + 0.06, 0.1, len + 0.06, C.wood1, cx, TOP - 0.05, cz); // thick top
  S.box(d + 0.1, 0.03, len + 0.1, C.dark, cx, TOP - 0.11, cz); // underside trim
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) S.box(0.14, TOP - 0.1, 0.14, C.dark, cx + sx * (d / 2 - 0.08), (TOP - 0.1) / 2, cz + sz * (len / 2 - 0.1)); // legs
  for (const sx of [-1, 1]) S.box(0.07, 0.09, len - 0.2, C.wood2, cx + sx * (d / 2 - 0.08), 0.24, cz); // rails along the length
  for (const sz of [-1, 1]) S.box(d - 0.16, 0.09, 0.07, C.wood2, cx, 0.24, cz + sz * (len / 2 - 0.1)); // rails across
  S.box(d - 0.12, 0.04, len - 0.22, C.wood2, cx, 0.3, cz); // lower shelf
  S.box(0.04, 0.2, len, C.dark, cx - d / 2 + 0.02, TOP - 0.22, cz); // front apron
  for (const sz of [-1, 1]) S.box(0.05, 0.05, 0.26, C.iron, cx - d / 2 - 0.005, TOP - 0.22, cz + sz * (len / 2 - 0.25)); // iron corner straps
  // under the table: two sandbags and a stone block
  sphere(S, 0.17, C.burlap, cx + 0.05, 0.4, cz - 0.55, 1.2, 0.6, 0.85, 0.3); sphere(S, 0.15, C.burlap, cx - 0.05, 0.39, cz - 0.15, 1.1, 0.6, 0.85, -0.2);
  S.box(0.3, 0.18, 0.22, C.stone, cx, 0.41, cz + 0.45, 0, 0.2, 0);
  // on top, from the back of the room to the front: sandbags, stone blocks, metal plates, the wall plan
  const bx = cx + 0.02;
  for (const [dz, dx, y, ry] of [[-0.82, 0.12, 0.09, 0.3], [-0.48, 0.1, 0.09, -0.2], [-0.66, 0.0, 0.24, 0.1]]) {
    sphere(S, 0.2, C.burlap, bx + dx, TOP + y, cz + dz, 1.15, 0.55, 0.85, ry);
    S.cyl(0.04, 0.06, 0.07, 6, C.burlap, bx + dx + 0.17, TOP + y + 0.03, cz + dz); S.box(0.03, 0.018, 0.1, C.rope, bx + dx + 0.19, TOP + y + 0.08, cz + dz, 0, ry, 0);
  }
  // two stone blocks side by side (a gap between them) and one laid across them, resting 1 mm above so no faces are coplanar and nothing cuts into anything
  for (const [dz, dx, ry, c] of [[-0.14, 0.0, 0.08, C.stone], [0.14, 0.03, -0.1, C.stoneD]]) S.box(0.34, 0.15, 0.2, c, bx + dx, TOP + 0.075, cz + dz, 0, ry, 0);
  S.box(0.3, 0.15, 0.2, C.stone, bx + 0.01, TOP + 0.226, cz, 0, 0.25, 0);
  for (let i = 0; i < 4; i++) S.box(0.5, 0.035, 0.34, i % 2 ? C.plateD : C.plate, bx - 0.02 + 0.02 * (i % 2), TOP + 0.02 + 0.037 * i, cz + 0.55, 0, 0.12 * (i - 1.5), 0); // a stack of metal plates
  for (const [px, pz] of [[-0.19, -0.12], [0.19, 0.12]]) S.cyl(0.02, 0.02, 0.02, 5, C.iron, bx - 0.02 + px, TOP + 0.17, cz + 0.55 + pz); // rivets on the top plate
  S.box(0.48, 0.02, 0.34, C.cream, bx - 0.1, TOP + 0.015, cz + 0.88, 0, -0.2, 0); // a plan of the wall: an octagon in red, drawn on a sheet
  S.cyl(0.13, 0.13, 0.01, 8, C.red, bx - 0.1, TOP + 0.03, cz + 0.88, 0, Math.PI / 8 - 0.2, 0);
  S.box(0.04, 0.03, 0.26, C.wood2, bx + 0.15, TOP + 0.03, cz + 0.88, 0, 0.5, 0); S.box(0.1, 0.05, 0.05, C.iron, bx + 0.15, TOP + 0.03, cz + 0.88 - 0.12, 0, 0.5, 0); // a small mallet
}

/** The closet's body (against the back wall, in the right corner, front facing +z): frame, back, shelves with boots on the left, a rail with suits on the right. */
export function addCloset(S) {
  const { x: cx, z: cz, w, d } = HUT_INSIDE.closet, H = 2.1, zf = cz + d / 2;
  S.box(w, 0.14, d, C.dark, cx, 0.07, cz); // plinth
  for (const s of [-1, 1]) S.box(0.07, H, d, C.wood2, cx + s * (w / 2 - 0.035), H / 2, cz); // sides
  S.box(w - 0.1, H - 0.1, 0.03, C.dark, cx, H / 2 + 0.05, cz - d / 2 + 0.02); // back (dark inside)
  S.box(w + 0.1, 0.09, d + 0.08, C.dark, cx, H + 0.03, cz + 0.02); S.box(w + 0.02, 0.06, d + 0.03, C.wood1, cx, H + 0.1, cz + 0.02); // cornice
  S.box(0.05, H - 0.12, d - 0.04, C.wood2, cx, H / 2 + 0.07, cz - 0.01); // the middle divider
  const lx = cx - w / 4 - 0.005, rx = cx + w / 4 + 0.005;
  // left: three shelves with footwear
  for (const y of [0.56, 1.02, 1.5]) S.box(w / 2 - 0.07, 0.035, d - 0.06, C.wood1, lx, y, cz - 0.01);
  const boot = (x, y, z, col, shaft, ry = 0) => { // a boot: a shaft and a foot
    S.cyl(0.055, 0.06, shaft, 7, col, x, y + shaft / 2, z - 0.04, 0, ry, 0); S.box(0.1, 0.07, 0.2, col, x, y + 0.035, z + 0.03, 0, ry, 0);
  };
  boot(lx - 0.12, 0.14, cz, C.rubber, 0.3); boot(lx + 0.08, 0.14, cz, C.rubber, 0.3, 0.1); // yellow rubber boots on the floor
  for (const dx of [-0.12, 0.1]) { S.box(0.1, 0.02, 0.24, C.sandal, lx + dx, 0.585, cz, 0, dx * 0.5, 0); S.box(0.1, 0.03, 0.04, C.sandal, lx + dx, 0.61, cz - 0.02, 0, dx * 0.5, 0); } // sandals
  boot(lx - 0.12, 1.04, cz, C.pail, 0.36); boot(lx + 0.08, 1.04, cz, C.pail, 0.36, -0.1); // tall wading boots
  S.box(0.32, 0.1, 0.24, C.cream, lx, 1.57, cz, 0, 0.1, 0); S.box(0.32, 0.06, 0.24, C.red, lx, 1.67, cz, 0, -0.05, 0); // folded towels
  // right: a rail with a wetsuit and a coat, a diving helmet on the floor
  S.cyl(0.015, 0.015, w / 2 - 0.08, 5, C.iron, rx, 1.92, cz - 0.02, 0, 0, Math.PI / 2);
  for (const [x, col] of [[rx - 0.13, C.navy], [rx + 0.13, '#2f7f95']]) {
    S.box(0.2, 0.46, 0.09, col, x, 1.6, cz - 0.02); S.box(0.06, 0.4, 0.07, col, x - 0.13, 1.62, cz - 0.02, 0, 0, 0.12); S.box(0.06, 0.4, 0.07, col, x + 0.13, 1.62, cz - 0.02, 0, 0, -0.12); // body and arms
    S.box(0.075, 0.38, 0.08, col, x - 0.05, 1.18, cz - 0.02); S.box(0.075, 0.38, 0.08, col, x + 0.05, 1.18, cz - 0.02); // legs
    S.box(0.05, 0.08, 0.04, C.iron, x, 1.86, cz - 0.02); // the hanger
  }
  sphere(S, 0.17, C.brass, rx, 0.3, cz, 1, 1, 1); S.cyl(0.18, 0.18, 0.05, 8, C.goldDark, rx, 0.17, cz); S.cyl(0.07, 0.07, 0.03, 7, C.glass, rx, 0.31, cz + 0.16, Math.PI / 2); // a brass diving helmet
  for (const s of [-1, 1]) S.box(0.07, 0.07, 0.07, C.brass, rx + s * 0.18, 0.28, cz); // its side bolts
  // frame bars across the front (the doors cover them when closed)
  S.box(w - 0.14, 0.05, 0.03, C.dark, cx, H - 0.06, zf - 0.015); S.box(w - 0.14, 0.05, 0.03, C.dark, cx, 0.17, zf - 0.015);
}

/** The closet's two door leaves, each a group whose origin is its hinge (so rotation.y swings it). `side` -1 = left leaf (extends +x), +1 = right leaf (extends -x). */
export function closetDoor(side, MAT) {
  const { w, d } = HUT_INSIDE.closet, lw = w / 2 - 0.01, H = 2.0, ex = -side, g = new THREE.Group(), B = new Batch();
  for (let i = 0; i < 3; i++) B.box(lw / 3, H, 0.05, i % 2 ? C.wood2 : C.wood1, ex * (lw / 3) * (i + 0.5), H / 2 + 0.14, 0); // three boards
  for (const y of [0.22, 1.2, 2.06]) B.box(lw, 0.07, 0.03, C.dark, ex * lw / 2, y, 0.03); // cross rails
  for (const [y0, y1] of [[0.3, 1.1], [1.3, 2.0]]) { // raised panels
    B.box(lw - 0.2, y1 - y0, 0.02, C.wood1, ex * lw / 2, (y0 + y1) / 2, 0.04); B.box(lw - 0.14, 0.03, 0.025, C.dark, ex * lw / 2, y1 + 0.01, 0.045); B.box(lw - 0.14, 0.03, 0.025, C.dark, ex * lw / 2, y0 - 0.01, 0.045);
  }
  for (const y of [0.4, 1.9]) B.box(0.28, 0.05, 0.03, C.iron, ex * 0.14, y, 0.035); // hinge straps
  B.cyl(0.018, 0.018, 0.2, 5, C.brass, ex * (lw - 0.07), 1.1, 0.07); B.add(new THREE.SphereGeometry(0.03, 6, 4), C.brass, ex * (lw - 0.07), 1.2, 0.075); B.add(new THREE.SphereGeometry(0.03, 6, 4), C.brass, ex * (lw - 0.07), 1.0, 0.075); // a brass pull
  g.add(B.mesh(MAT));
  g.position.set(HUT_INSIDE.closet.x + side * (w / 2 - 0.0), 0, HUT_INSIDE.closet.z + d / 2 + 0.025);
  return g;
}
