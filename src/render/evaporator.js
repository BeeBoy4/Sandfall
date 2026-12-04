// The evaporator: a brick furnace with a glowing fire opening, a metal boiling tank on top and a chimney.
// While boiling, white steam puffs rise from the chimney (a small fixed pool, nothing allocated per frame) and the fire flickers.
import * as THREE from 'three';
import { placeOnPlanet } from './place.js';
import { EVAPORATOR_DIR, EVAPORATOR_SPOT } from '../world/landmarks.js';

const BRICK = new THREE.MeshLambertMaterial({ color: '#b5593a' });
const BRICK_DARK = new THREE.MeshLambertMaterial({ color: '#8a3f28' });
const STONE = new THREE.MeshLambertMaterial({ color: '#8f8b84' });
const METAL = new THREE.MeshLambertMaterial({ color: '#9aa7ae' });
const METAL_DARK = new THREE.MeshLambertMaterial({ color: '#4d5a61' });
const INSIDE = new THREE.MeshBasicMaterial({ color: '#1d0f0a' });
const PUFFS = 8, PUFF_LIFE = 3.2;
const COAL = new THREE.Color('#5a2410'), HOT = new THREE.Color('#ff8a1f'), HOTTER = new THREE.Color('#ffd25a');

export function createEvaporator(scene, heightfield) {
  const g = new THREE.Group();
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; };
  const cyl = (rt, rb, h, seg, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); m.position.set(x, y, z); g.add(m); return m; };
  // furnace body: base slab, brick box, a few darker brick courses, stone top
  box(1.5, 0.12, 1.2, STONE, 0, 0.06, 0);
  box(1.3, 0.8, 1.0, BRICK, 0, 0.52, 0);
  for (const y of [0.3, 0.55, 0.8]) box(1.34, 0.04, 1.04, BRICK_DARK, 0, y, 0);
  box(1.4, 0.1, 1.1, STONE, 0, 0.97, 0);
  // fire opening at the front (+z): dark recess, an arch lintel, glowing coals and a flame
  box(0.62, 0.46, 0.06, INSIDE, 0, 0.45, 0.5);
  box(0.76, 0.1, 0.1, STONE, 0, 0.74, 0.52);
  for (const sx of [-1, 1]) box(0.08, 0.5, 0.1, STONE, sx * 0.36, 0.47, 0.52);
  const fireMat = new THREE.MeshBasicMaterial({ color: COAL.clone() });
  const coals = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.12), fireMat); coals.position.set(0, 0.28, 0.5); g.add(coals);
  const flameMat = new THREE.MeshBasicMaterial({ color: HOTTER.clone(), transparent: true, opacity: 0.95 });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 5), flameMat); flame.position.set(0, 0.5, 0.5); g.add(flame);
  const flame2 = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 5), flameMat); flame2.position.set(0.14, 0.45, 0.5); g.add(flame2);
  // the boiling tank: a squat metal kettle with bands, a lid, a little valve on the side
  cyl(0.52, 0.52, 0.7, 10, METAL, -0.1, 1.37, 0);
  for (const y of [1.15, 1.6]) cyl(0.54, 0.54, 0.05, 10, METAL_DARK, -0.1, y, 0);
  const lid = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2), METAL); lid.position.set(-0.1, 1.72, 0); lid.scale.y = 0.55; g.add(lid);
  cyl(0.06, 0.06, 0.1, 6, METAL_DARK, -0.1, 1.9, 0);
  const valve = cyl(0.05, 0.05, 0.3, 6, METAL_DARK, 0.5, 1.3, 0.1); valve.rotation.z = Math.PI / 2;
  cyl(0.09, 0.09, 0.08, 6, METAL_DARK, 0.68, 1.3, 0.1).rotation.z = Math.PI / 2;
  // chimney: a pipe rising from the back-right corner of the furnace past the tank, with a rim
  const CH = { x: 0.48, z: -0.3 };
  cyl(0.12, 0.12, 2.0, 8, METAL_DARK, CH.x, 2.0, CH.z);
  cyl(0.17, 0.14, 0.12, 8, METAL, CH.x, 3.05, CH.z);
  const elbow = cyl(0.07, 0.07, 0.55, 6, METAL_DARK, 0.18, 1.52, -0.3); elbow.rotation.z = Math.PI / 2; // joins the tank to the pipe
  // steam pool
  const puffGeo = new THREE.IcosahedronGeometry(0.5, 0);
  const puffs = [];
  for (let i = 0; i < PUFFS; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false });
    const m = new THREE.Mesh(puffGeo, mat); m.visible = false; m.renderOrder = 3; g.add(m);
    puffs.push({ m, mat, age: -1, wait: (i / PUFFS) * PUFF_LIFE, ph: i * 2.3 });
  }
  placeOnPlanet(g, EVAPORATOR_DIR, heightfield.groundHeight(EVAPORATOR_DIR), Math.PI + EVAPORATOR_SPOT[1]); // front toward the hourglass
  scene.add(g);
  g.updateMatrixWorld(true);
  let clock = 0, glow = 0;
  return {
    /** World position just above the chimney and tank (for the floating tank level). */
    labelAnchor(out) { return g.localToWorld(out.set(0, 2.6, 0)); },
    /** boiling: the tank has water in it. dt in seconds. */
    update(dt, boiling) {
      clock += dt;
      glow += ((boiling ? 1 : 0) - glow) * Math.min(1, dt * 3);
      const flick = boiling ? 0.5 + 0.5 * Math.sin(clock * 17) * Math.sin(clock * 6.3 + 1) : 0;
      fireMat.color.copy(COAL).lerp(HOT, glow * (0.75 + 0.25 * flick));
      flame.visible = flame2.visible = glow > 0.05;
      if (flame.visible) {
        flameMat.opacity = 0.55 + 0.4 * glow;
        flame.scale.set(0.9 + 0.2 * flick, glow * (0.8 + 0.5 * flick), 1);
        flame2.scale.set(1, glow * (0.7 + 0.6 * (1 - flick)), 1);
        flame.position.y = 0.3 + 0.21 * flame.scale.y; flame2.position.y = 0.3 + 0.15 * flame2.scale.y;
      }
      for (const p of puffs) {
        if (p.age < 0) {
          if (!boiling) { continue; }
          p.wait -= dt;
          if (p.wait > 0) continue;
          p.age = 0; p.wait = 0; p.m.visible = true;
        }
        p.age += dt;
        if (p.age >= PUFF_LIFE) { p.age = -1; p.m.visible = false; continue; }
        const k = p.age / PUFF_LIFE;
        p.m.position.set(CH.x + Math.sin(p.ph + k * 3) * 0.12 + k * 0.5, 3.15 + k * 2.2, CH.z + Math.cos(p.ph) * 0.1);
        p.m.scale.setScalar(0.22 + k * 0.75);
        p.mat.opacity = 0.8 * Math.sin(Math.min(1, k * 4) * Math.PI / 2) * (1 - k);
        p.m.rotation.y = p.ph + k;
      }
    },
  };
}
