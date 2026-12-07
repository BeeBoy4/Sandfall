// Small low-poly models for the eight treasure kinds. Each is ONE merged, vertex-coloured, flat-shaded mesh (one draw call), about
// 0.1 to 0.4 m big, standing on y = 0 and facing +z. Used for finds lying on the seabed and for the trophy shelf (and, dark and
// see-through, for the shelf's empty spots). Built once per kind and shared.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const MODEL_MAT = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
export const SILHOUETTE_MAT = new THREE.MeshBasicMaterial({ color: '#241608', transparent: true, opacity: 0.6, depthWrite: false });

const SIZE = 1.3; // everything is drawn a little bigger than life so it reads from a few metres

/** Collects meshes in a group so a sub-group can be tilted; `bake` merges everything into one coloured geometry. */
function builder() {
  const root = new THREE.Group();
  const add = (geo, color, o = {}, parent = root) => {
    const m = new THREE.Mesh(geo, null);
    m.position.set(o.x || 0, o.y || 0, o.z || 0); m.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0); m.scale.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1);
    m.userData.color = new THREE.Color(color); parent.add(m); return m;
  };
  const box = (w, h, d, color, o, p) => add(new THREE.BoxGeometry(w, h, d), color, o, p);
  const cyl = (rt, rb, h, seg, color, o, p, ...rest) => add(new THREE.CylinderGeometry(rt, rb, h, seg, 1, false, ...rest), color, o, p);
  const ball = (r, w, h, color, o, p) => add(new THREE.SphereGeometry(r, w, h), color, o, p);
  const cone = (r, h, seg, color, o, p) => add(new THREE.ConeGeometry(r, h, seg), color, o, p);
  const ring = (r, t, color, o, p) => add(new THREE.TorusGeometry(r, t, 4, 10), color, o, p);
  const group = (o = {}) => { const g = new THREE.Group(); g.position.set(o.x || 0, o.y || 0, o.z || 0); g.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0); root.add(g); return g; };
  function bake() {
    root.updateMatrixWorld(true);
    const parts = [];
    root.traverse((m) => {
      if (!m.isMesh) return;
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      g.deleteAttribute('uv'); g.applyMatrix4(m.matrixWorld); g.scale(SIZE, SIZE, SIZE);
      const n = g.attributes.position.count, c = new Float32Array(n * 3), col = m.userData.color;
      for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      parts.push(g);
    });
    const merged = mergeGeometries(parts); parts.forEach((p) => p.dispose());
    merged.computeVertexNormals(); merged.computeBoundingSphere();
    return merged;
  }
  return { add, box, cyl, ball, cone, ring, group, bake };
}

const BUILD = {
  // a pink conch lying on its side: round body, white spire, orange lip, a few spikes
  shell() {
    const b = builder();
    b.ball(0.085, 7, 5, '#f2b3a0', { y: 0.07, sx: 1, sy: 0.85, sz: 1.25 });
    b.cone(0.07, 0.17, 6, '#fff1e2', { y: 0.075, z: -0.17, rx: -Math.PI / 2 });
    b.ball(0.055, 6, 4, '#f08c5c', { x: 0.03, y: 0.045, z: 0.1, sx: 1.4, sy: 0.55, sz: 1 });
    for (const [x, z] of [[-0.05, 0.02], [0.02, -0.04], [-0.02, 0.07]]) b.cone(0.02, 0.05, 4, '#fff1e2', { x, y: 0.15 - Math.abs(z) * 0.1, z });
    return b.bake();
  },
  // a green glass bottle lying tipped over, a rolled note with a red ribbon sticking out of its neck
  bottle() {
    const b = builder(), g = b.group({ y: 0.07, rz: -1.25 });
    b.cyl(0.055, 0.055, 0.22, 8, '#58c7a0', { y: 0.12 }, g);
    b.cyl(0.026, 0.055, 0.07, 8, '#58c7a0', { y: 0.265 }, g);
    b.cyl(0.026, 0.026, 0.07, 8, '#58c7a0', { y: 0.33 }, g);
    b.cyl(0.032, 0.032, 0.02, 8, '#2f8f72', { y: 0.37 }, g);
    b.cyl(0.017, 0.017, 0.13, 6, '#fff4d6', { y: 0.38 }, g);
    b.cyl(0.021, 0.021, 0.02, 6, '#d6402f', { y: 0.405 }, g);
    b.cyl(0.04, 0.04, 0.1, 6, '#fff4d6', { y: 0.1, sx: 0.8 }, g);
    return b.bake();
  },
  // a stack of old gold coins with one leaning on it and one lying beside
  coins() {
    const b = builder();
    const cols = ['#d6a52f', '#b88a1d', '#e3b93f', '#c79a26'];
    for (let i = 0; i < 4; i++) b.cyl(0.08, 0.08, 0.02, 10, cols[i], { x: (i % 2) * 0.006, y: 0.012 + i * 0.021, z: (i % 2) * -0.004 });
    b.cyl(0.056, 0.056, 0.005, 10, '#f3d36b', { y: 0.098 });
    b.cyl(0.08, 0.08, 0.02, 10, '#e3b93f', { x: 0.13, y: 0.011, z: 0.05 });
    b.cyl(0.075, 0.075, 0.02, 10, '#b88a1d', { x: -0.11, y: 0.065, z: 0.02, rz: 0.95 });
    b.cyl(0.056, 0.056, 0.005, 10, '#f3d36b', { x: 0.13, y: 0.023, z: 0.05 });
    return b.bake();
  },
  // a brass compass lying open: lid standing up behind, cream face, red and white needle
  compass() {
    const b = builder();
    b.cyl(0.105, 0.105, 0.04, 12, '#b98a2d', { y: 0.02 });
    b.cyl(0.085, 0.085, 0.006, 12, '#f7f0da', { y: 0.042 });
    for (const [x, z] of [[0, -0.07], [0, 0.07], [0.07, 0], [-0.07, 0]]) b.box(0.012, 0.008, 0.012, '#3a2b14', { x, y: 0.047, z });
    b.cone(0.016, 0.075, 4, '#d8362d', { y: 0.056, z: -0.035, rx: -Math.PI / 2 });
    b.cone(0.016, 0.075, 4, '#e8eef2', { y: 0.056, z: 0.035, rx: Math.PI / 2 });
    b.ball(0.014, 6, 4, '#8a6420', { y: 0.058 });
    b.ring(0.03, 0.009, '#b98a2d', { y: 0.03, z: 0.13, rx: 0.2 });
    b.cyl(0.105, 0.105, 0.014, 12, '#a47a26', { y: 0.1, z: -0.125, rx: Math.PI / 2 - 0.4 });
    b.cyl(0.082, 0.082, 0.014, 12, '#f2e6c4', { y: 0.1 + 0.004, z: -0.125 + 0.004, rx: Math.PI / 2 - 0.4 });
    return b.bake();
  },
  // a dark iron anchor with a ring on top, a stock bar and two curved arms with flukes
  anchor() {
    const b = builder(), g = b.group({ y: 0.01, rz: 0.28 });
    const IRON = '#46535f', LIGHT = '#6a7a88';
    b.box(0.04, 0.36, 0.04, IRON, { y: 0.2 }, g);
    b.box(0.22, 0.032, 0.032, LIGHT, { y: 0.32 }, g);
    b.ring(0.04, 0.011, LIGHT, { y: 0.41 }, g);
    b.ball(0.03, 6, 4, IRON, { y: 0.03 }, g);
    for (const sg of [-1, 1]) {
      b.box(0.16, 0.045, 0.045, IRON, { x: sg * 0.06, y: 0.09, rz: sg * 0.72 }, g);
      b.cone(0.05, 0.11, 4, LIGHT, { x: sg * 0.125, y: 0.145, rz: -sg * 0.95, ry: Math.PI / 4 }, g);
    }
    return b.bake();
  },
  // a small wooden chest with an arched lid, gold bands and a gold lock
  chest() {
    const b = builder();
    const WOOD = '#9a5a2a', DARKW = '#74421d', GOLD = '#f0c032';
    b.box(0.36, 0.16, 0.24, WOOD, { y: 0.08 });
    b.cyl(0.12, 0.12, 0.36, 8, WOOD, { y: 0.16, rz: Math.PI / 2 }, undefined, 0, Math.PI);
    for (const x of [-0.11, 0.11]) {
      b.box(0.035, 0.17, 0.25, GOLD, { x, y: 0.08 });
      b.cyl(0.126, 0.126, 0.035, 8, GOLD, { x, y: 0.16, rz: Math.PI / 2 }, undefined, 0, Math.PI);
    }
    b.box(0.37, 0.025, 0.25, DARKW, { y: 0.015 });
    b.box(0.06, 0.07, 0.02, GOLD, { y: 0.15, z: 0.125 });
    b.box(0.018, 0.03, 0.022, '#6b4a10', { y: 0.145, z: 0.128 });
    return b.bake();
  },
  // a golden idol on a stone base: tapered body, round head, red eyes, a tall crown, a teal necklace
  idol() {
    const b = builder();
    const GOLD = '#f6c935', GOLD2 = '#d9a21f';
    b.box(0.17, 0.05, 0.17, '#7a766c', { y: 0.025 });
    b.cyl(0.05, 0.08, 0.2, 6, GOLD, { y: 0.15 });
    for (const s of [-1, 1]) b.box(0.035, 0.13, 0.04, GOLD2, { x: s * 0.085, y: 0.15, rz: s * 0.18 });
    b.ring(0.062, 0.012, '#35b3a6', { y: 0.235, rx: Math.PI / 2 });
    b.ball(0.065, 7, 5, GOLD, { y: 0.31 });
    for (const s of [-1, 1]) b.box(0.018, 0.018, 0.012, '#e0342a', { x: s * 0.028, y: 0.32, z: 0.06 });
    b.cone(0.07, 0.15, 6, GOLD2, { y: 0.42 });
    b.ball(0.014, 5, 4, '#e0342a', { y: 0.5 });
    return b.bake();
  },
  // a sunken royal crown: gold band with eight points (a ball on each tip), red/blue/green gems on the band, a red velvet dome inside
  crown() {
    const b = builder();
    const GOLD = '#f6c935', GOLD2 = '#d9a21f', RIM = '#b9861a', RAD = 0.125, BAND = 0.085;
    b.cyl(RAD + 0.006, RAD + 0.006, 0.02, 8, RIM, { y: 0.01 }); // the bottom rim, a little wider
    b.cyl(RAD, RAD, BAND, 8, GOLD, { y: 0.02 + BAND / 2 });
    b.cyl(RAD + 0.006, RAD + 0.006, 0.014, 8, GOLD2, { y: 0.02 + BAND }); // the top rim
    b.add(new THREE.SphereGeometry(RAD * 0.92, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), '#b3202c', { y: 0.02 + BAND, sy: 1.05 }); // velvet cap, seen between the points
    b.ball(0.012, 5, 4, GOLD, { y: 0.02 + BAND + RAD * 0.92 * 1.05 + 0.006 });
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4, x = Math.sin(a) * (RAD - 0.004), z = Math.cos(a) * (RAD - 0.004), tall = i % 2 === 0;
      const h = tall ? 0.115 : 0.075; // tall points at the front, back and sides, short ones between
      b.cone(0.026, h, 4, GOLD, { x, y: 0.02 + BAND + h / 2, z, ry: Math.PI / 4 });
      b.ball(tall ? 0.013 : 0.01, 5, 4, i % 4 === 0 ? '#fff0b0' : GOLD2, { x, y: 0.02 + BAND + h + 0.004, z });
    }
    // the gems, set into the flat faces of the band (the faces lie between the points): big red and blue at the front, green, then small ones round the back
    const AP = RAD * Math.cos(Math.PI / 8); // the apothem: where a face is
    const gem = (a, col, sz) => b.box(sz, sz * 1.15, 0.016, col, { x: Math.sin(a) * (AP + 0.003), y: 0.02 + BAND / 2, z: Math.cos(a) * (AP + 0.003), ry: a, rz: Math.PI / 4 });
    const Q = Math.PI / 8;
    gem(Q, '#e0242e', 0.04); gem(-Q, '#2f6fe0', 0.04); gem(3 * Q, '#2fb866', 0.032); gem(-3 * Q, '#2fb866', 0.032);
    gem(5 * Q, '#2f6fe0', 0.03); gem(-5 * Q, '#e0242e', 0.03); gem(7 * Q, '#e0242e', 0.03); gem(-7 * Q, '#2f6fe0', 0.03);
    return b.bake();
  },
};

const cache = {};
/** The merged geometry of a kind (built once and shared). */
export function modelGeometry(kind) { return (cache[kind] ||= BUILD[kind]()); }
/** A fresh lit mesh of a kind. */
export function buildModel(kind) { return new THREE.Mesh(modelGeometry(kind), MODEL_MAT); }
/** The kind as a dark see-through silhouette (the shelf's empty spot). */
export function buildSilhouette(kind) { const m = new THREE.Mesh(modelGeometry(kind), SILHOUETTE_MAT); m.renderOrder = 1; return m; }
