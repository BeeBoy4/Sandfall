// Drawing the sandbag wall: stacked bags (one InstancedMesh), the translucent placement ghost, the water surface inside the
// octagon at its current level, and a patch for the ocean sphere so it is not drawn inside the drained part.
import * as THREE from 'three';
import { PLANET_RADIUS as R, WALL_TOP, WALL_THICKNESS } from '../config.js';
import { corners, localToDir, visualLevel, columnOnLand, sideColumns, BAG_LEN } from '../game/wall.js';
import { oceanPoint } from './ocean.js';

const HALF = WALL_THICKNESS / 2;
const BAG_H = 0.2, MAX_LAYERS = 40;

/** A low-poly pillow of burlap: a box (w × h × d) with its top and bottom edges pulled in and the middle puffed up. */
export function makeBagGeometry(w = 1, h = 1, d = 1) {
  const g = new THREE.BoxGeometry(1, 1, 1, 2, 1, 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const ex = Math.abs(x) * 2, ez = Math.abs(z) * 2;
    const k = 1 - (ex > 0.99 || ez > 0.99 ? 0.12 * Math.abs(y) * 2 : 0); // top and bottom edges pulled in
    y += Math.sign(y) * 0.12 * (1 - ex) * (1 - ez); // the middle of the top and bottom faces puffed out
    p.setXYZ(i, x * k * w, y * h, z * k * d);
  }
  g.computeVertexNormals();
  return g;
}

const _e1 = new THREE.Vector3(), _e3 = new THREE.Vector3(), _up = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
const _pos = new THREE.Vector3(), _sc = new THREE.Vector3(), _d = { x: 0, y: 0, z: 0 }, _qj = new THREE.Quaternion();
/** Matrix for a box on the sphere at local (x, y) metres, `elev` above sea level, turned `ang` in the tangent plane. */
function placeBox(out, w, x, y, elev, ang, sx, sy, sz, yawJitter = 0) {
  localToDir(w, x, y, _d);
  _up.set(_d.x, _d.y, _d.z);
  _e1.set(w.t1.x * Math.cos(ang) + w.t2.x * Math.sin(ang), w.t1.y * Math.cos(ang) + w.t2.y * Math.sin(ang), w.t1.z * Math.cos(ang) + w.t2.z * Math.sin(ang));
  _e1.addScaledVector(_up, -_e1.dot(_up)).normalize();
  _e3.crossVectors(_e1, _up);
  _m.makeBasis(_e1, _up, _e3);
  _q.setFromRotationMatrix(_m);
  if (yawJitter) _q.multiply(_qj.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, yawJitter));
  _pos.copy(_up).multiplyScalar(R + elev);
  return out.compose(_pos, _q, _sc.set(sx, sy, sz));
}

/** All the bags of a wall: [{ x, y, elev, ang, len }] in local metres, stacked from the sea floor to WALL_TOP. */
export function bagLayout(w, hf) {
  const out = [];
  for (let k = 0; k < 8; k++) {
    const { ax, ay, ux, uy, n, step, ext } = sideColumns(w, k), ang = Math.atan2(uy, ux);
    for (let i = 0; i < n; i++) {
      const s = -ext + (i + 0.5) * step, x = ax + ux * s, y = ay + uy * s;
      // the island is the wall here: judged once, when the wall was placed (w.cols), not on the sand that has been filled in since
      if (w.cols ? w.cols[k][i] === '0' : columnOnLand(hf, w, x, y, ux, uy, step)) continue;
      const g = hf.baseGroundHeight(localToDir(w, x, y, _d));
      const layers = Math.max(1, Math.min(MAX_LAYERS, Math.ceil((WALL_TOP - g + 0.25) / BAG_H)));
      for (let j = 0; j < layers; j++) out.push({ x, y, elev: WALL_TOP - BAG_H / 2 - BAG_H * j, ang, len: step * 1.05, layer: j });
    }
  }
  return out;
}

export function createWallView(scene, ocean, hf) {
  // --- the ocean sphere: don't draw it inside the octagon while some water has been pumped out ---
  const uni = { uWallC: { value: new THREE.Vector3() }, uWallT1: { value: new THREE.Vector3() }, uWallT2: { value: new THREE.Vector3() },
    uWallP: { value: new THREE.Vector4(0, 0, 0, 0) } }; // x: on, y: rotation, z: apothem
  const mat = ocean.material;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWallPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWallPos = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWallPos;
uniform vec3 uWallC; uniform vec3 uWallT1; uniform vec3 uWallT2; uniform vec4 uWallP;`)
      .replace('void main() {', `void main() {
  if (uWallP.x > 0.5) {
    vec3 wd = normalize(vWallPos);
    if (dot(wd, uWallC) > 0.99) {
      vec2 wo = vec2(dot(wd, uWallT1), dot(wd, uWallT2)) * ${R.toFixed(1)};
      float wm = -1e9;
      for (int k = 0; k < 8; k++) { float a = uWallP.y + (float(k) + 0.5) * 0.7853982; wm = max(wm, dot(wo, vec2(cos(a), sin(a)))); }
      if (wm < uWallP.z) discard;
    }
  }`);
  };
  mat.customProgramCacheKey = () => 'ocean-wall';

  // --- the placed wall ---
  const bagGeo = makeBagGeometry(BAG_LEN, BAG_H, WALL_THICKNESS);
  const bagMat = new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true });
  const waterMat = mat.clone(); waterMat.side = THREE.DoubleSide; waterMat.onBeforeCompile = () => {}; waterMat.customProgramCacheKey = () => 'wall-water';
  let placed = null; // { group, bags, disc, wall }
  const col = new THREE.Color(), mm = new THREE.Matrix4(), rnd = mulberry(7);

  /** The water inside: an octagonal sheet that follows the real (faceted) ocean mesh exactly, so at full water it is the very
   *  surface the ocean would draw there. Built once per wall in world coordinates (radial normals, like the ocean's); the current
   *  level is just the sheet moved down along the wall's centre direction (see setWater). */
  function discGeometry(w) {
    const RINGS = 8, SEG = 64, pos = [], nor = [], idx = [], p = new THREE.Vector3();
    const push = (x, y) => {
      localToDir(w, x, y, _d); oceanPoint(_d, p);
      pos.push(p.x, p.y, p.z); nor.push(_d.x, _d.y, _d.z);
    };
    push(0, 0);
    for (let k = 1; k <= RINGS; k++) for (let j = 0; j < SEG; j++) {
      const th = w.rot + (j / SEG) * Math.PI * 2;
      const nearest = Math.round((th - w.rot - Math.PI / 8) / (Math.PI / 4)) * (Math.PI / 4) + w.rot + Math.PI / 8; // outward normal of the nearest side
      const r = (k / RINGS) * (w.apothem / Math.cos(th - nearest));
      push(Math.cos(th) * r, Math.sin(th) * r);
    }
    for (let j = 0; j < SEG; j++) idx.push(0, 1 + j, 1 + (j + 1) % SEG); // the centre fan
    for (let k = 1; k < RINGS; k++) for (let j = 0; j < SEG; j++) {
      const a0 = 1 + (k - 1) * SEG + j, a1 = 1 + (k - 1) * SEG + (j + 1) % SEG, b0 = 1 + k * SEG + j, b1 = 1 + k * SEG + (j + 1) % SEG;
      idx.push(a0, b0, a1, a1, b0, b1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    // wind the triangles so they face outward (up) whichever way t1 × t2 points
    const q = new THREE.Vector3().fromArray(pos, 3 * 1), r = new THREE.Vector3().fromArray(pos, 3 * (1 + 1)), o = new THREE.Vector3().fromArray(pos, 0);
    if (r.sub(o).cross(q.sub(o)).dot(o) > 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } }
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(w.c.x * R, w.c.y * R, w.c.z * R), w.radius + 2);
    return g;
  }
  function frameMatrix(w, elev, out = new THREE.Matrix4()) {
    _up.set(w.c.x, w.c.y, w.c.z); _e1.set(w.t1.x, w.t1.y, w.t1.z); _e3.set(w.t2.x, w.t2.y, w.t2.z);
    return out.makeBasis(_e1, _up, _e3).setPosition(_up.clone().multiplyScalar(R + elev));
  }
  function dispose() {
    if (!placed) return;
    scene.remove(placed.group); placed.bags.dispose(); placed.disc.geometry.dispose();
    placed = null;
  }
  function setWater(w) {
    if (!placed || !w) return;
    const lv = visualLevel(w);
    placed.disc.visible = w.water > 1e-6; // empty: nothing to see, the seabed shows
    placed.disc.position.set(w.c.x * lv, w.c.y * lv, w.c.z * lv); // the sheet follows the ocean mesh; lowering it is a move along the centre direction
  }
  function sync(w) {
    dispose();
    if (!w) { uni.uWallP.value.x = 0; return; }
    uni.uWallP.value.x = 1; // the ocean is never drawn inside the wall: the water sheet is (full or not), so nothing switches at the first scoop
    const list = bagLayout(w, hf);
    const bags = new THREE.InstancedMesh(bagGeo, bagMat, list.length);
    list.forEach((b, i) => {
      const r = rnd();
      placeBox(mm, w, b.x, b.y, b.elev + (rnd() - 0.5) * 0.012, b.ang, (b.len / BAG_LEN) * (0.97 + 0.05 * r), 1, 0.95 + 0.05 * rnd(), (rnd() - 0.5) * 0.12);
      bags.setMatrixAt(i, mm);
      bags.setColorAt(i, col.setHSL(0.105 + 0.015 * rnd(), 0.4 + 0.1 * rnd(), 0.46 + 0.12 * rnd() - (b.layer > 6 ? 0.05 : 0)));
    });
    bags.instanceMatrix.needsUpdate = true;
    if (bags.instanceColor) bags.instanceColor.needsUpdate = true; // (no colours when every bag column is on land: a wall in a bay of land)
    bags.frustumCulled = false;
    const disc = new THREE.Mesh(discGeometry(w), waterMat);
    disc.renderOrder = 1; disc.frustumCulled = false; disc.visible = false;
    const group = new THREE.Group(); group.add(bags, disc); scene.add(group);
    placed = { group, bags, disc, wall: w };
    uni.uWallC.value.set(w.c.x, w.c.y, w.c.z); uni.uWallT1.value.set(w.t1.x, w.t1.y, w.t1.z); uni.uWallT2.value.set(w.t2.x, w.t2.y, w.t2.z);
    uni.uWallP.value.set(1, w.rot, w.apothem - 0.1, 0);
    setWater(w);
  }

  // --- the ghost: eight see-through wall segments and a faint floor ---
  const ghostMat = new THREE.MeshBasicMaterial({ color: '#7ee08a', transparent: true, opacity: 0.4, depthWrite: false });
  const ghostFill = new THREE.MeshBasicMaterial({ color: '#7ee08a', transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide });
  const ghostSegs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), ghostMat, 8);
  const ghostDisc = new THREE.Mesh(new THREE.CircleGeometry(1, 8).rotateX(Math.PI / 2), ghostFill);
  ghostSegs.frustumCulled = false; ghostDisc.frustumCulled = false;
  ghostSegs.renderOrder = ghostDisc.renderOrder = 2;
  const ghost = new THREE.Group(); ghost.add(ghostSegs, ghostDisc); ghost.visible = false; scene.add(ghost);
  const _rot = new THREE.Matrix4();
  const GOOD = new THREE.Color('#7ee08a'), BAD = new THREE.Color('#ff6a5a');

  // the depth label: one sprite over the ghost centre, its canvas redrawn only when the text changes
  const lblCanvas = document.createElement('canvas'); lblCanvas.width = 256; lblCanvas.height = 64;
  const lblTex = new THREE.CanvasTexture(lblCanvas); lblTex.colorSpace = THREE.SRGBColorSpace;
  const lblSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: lblTex, transparent: true, depthTest: false, depthWrite: false }));
  lblSprite.scale.set(2.4, 0.6, 1); lblSprite.renderOrder = 3; lblSprite.frustumCulled = false; lblSprite.visible = false; scene.add(lblSprite);
  let lblKey = null;
  function drawLabel(text, valid) {
    const key = text + (valid ? '|ok' : '|bad');
    if (key === lblKey) return;
    lblKey = key;
    const g = lblCanvas.getContext('2d');
    g.clearRect(0, 0, 256, 64);
    g.fillStyle = 'rgba(20,18,16,0.75)'; g.beginPath(); if (g.roundRect) g.roundRect(4, 6, 248, 52, 26); else g.rect(4, 6, 248, 52); g.fill();
    g.font = 'bold 24px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = valid ? '#ffffff' : '#ff6a5a'; g.fillText(text, 128, 33);
    lblTex.needsUpdate = true;
  }

  return {
    sync, setWater,
    /** Show the ghost for wall `w` (from checkPlacement), green when valid, or hide it with null. */
    setGhost(w, valid, label = '') {
      ghost.visible = !!w;
      lblSprite.visible = !!w && !!label;
      if (!w) return;
      if (label) { drawLabel(label, valid); lblSprite.position.set(w.c.x * (R + 1.6), w.c.y * (R + 1.6), w.c.z * (R + 1.6)); }
      ghostMat.color.copy(valid ? GOOD : BAD); ghostFill.color.copy(valid ? GOOD : BAD);
      const cs = corners(w);
      for (let k = 0; k < 8; k++) {
        const [ax, ay] = cs[k], [bx, by] = cs[(k + 1) % 8], L = Math.hypot(bx - ax, by - ay);
        placeBox(mm, w, (ax + bx) / 2, (ay + by) / 2, WALL_TOP / 2, Math.atan2(by - ay, bx - ax), L + 2 * HALF * Math.tan(Math.PI / 8), WALL_TOP, WALL_THICKNESS);
        ghostSegs.setMatrixAt(k, mm);
      }
      ghostSegs.instanceMatrix.needsUpdate = true;
      frameMatrix(w, 0.04, mm);
      ghostDisc.matrixAutoUpdate = false;
      ghostDisc.matrix.copy(mm).multiply(_rot.makeRotationY(-w.rot)).scale(_sc.set(w.radius, 1, w.radius)); // corners at rot + k·π/4
      ghostDisc.matrixWorldNeedsUpdate = true;
    },
  };
}

function mulberry(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
