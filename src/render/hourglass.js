// The giant broken hourglass at the north pole: frame, glass, falling sand and the pile it makes.
import * as THREE from 'three';
import { PILE_MAX } from '../config.js';
import { placeOnPlanet } from './place.js';

const WOOD = new THREE.MeshLambertMaterial({ color: '#9a6a3c' });
const GLASS = new THREE.MeshPhongMaterial({ color: '#d8f4ff', transparent: true, opacity: 0.28, shininess: 120, side: THREE.DoubleSide, depthWrite: false });
const BASE = new THREE.MeshLambertMaterial({ color: '#8a5d34' });
const SAND = new THREE.MeshLambertMaterial({ color: '#f3d58c' });

export function createHourglass(scene, groundH) {
  const g = new THREE.Group();
  const H = 16, NECK = 8, BULB = 5.5;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6.5, 0.8, 8), WOOD); top.position.y = H; g.add(top);
  // base: a flat wooden platform sunk into the ground (top 3 cm above it) — you walk straight across it
  const base = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 0.3, 8), BASE); base.position.y = -0.12; g.add(base);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, H, 6), WOOD);
    p.position.set(Math.cos(a) * 6, H / 2, Math.sin(a) * 6); g.add(p);
  }
  // upper bulb (intact) with sand inside
  const upper = new THREE.Mesh(new THREE.CylinderGeometry(BULB, 0.5, H - NECK - 0.4, 16, 1, true), GLASS);
  upper.position.y = (H + NECK) / 2 - 0.2; g.add(upper);
  const upperSand = new THREE.Mesh(new THREE.CylinderGeometry(BULB * 0.55, 0.45, (H - NECK) * 0.45, 16), SAND);
  upperSand.position.y = NECK + (H - NECK) * 0.25; g.add(upperSand);
  // lower bulb: broken — only part of the glass is left
  const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.5, BULB, NECK - 1.5, 16, 1, true, 0.3, Math.PI * 1.1), GLASS);
  lower.position.y = NECK / 2 + 0.75; g.add(lower);
  for (let k = 0; k < 6; k++) { // shards on the ground
    const s = new THREE.Mesh(new THREE.TetrahedronGeometry(0.6 + (k % 3) * 0.3), GLASS);
    const a = k * 1.9 + 2;
    s.position.set(Math.cos(a) * (4 + (k % 2)), 0.2, Math.sin(a) * (4 + (k % 2)));
    s.rotation.set(k, k * 2, k * 3); g.add(s);
  }
  // falling sand particles
  const N = 300, pos = new Float32Array(N * 3), speed = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos[i * 3 + 1] = Math.random() * NECK; speed[i] = 1 + Math.random() * 0.5; }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stream = new THREE.Points(pg, new THREE.PointsMaterial({ color: '#f3d58c', size: 0.045 }));
  stream.frustumCulled = false; g.add(stream);
  // pile
  const pile = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 16), SAND);
  g.add(pile);

  placeOnPlanet(g, { x: 0, y: 1, z: 0 }, groundH);
  scene.add(g);

  return {
    group: g,
    update(dt, pileAmount) {
      for (let i = 0; i < N; i++) {
        let y = pos[i * 3 + 1] - speed[i] * dt;
        if (y < 0.3) { y = NECK - Math.random() * 0.5; pos[i * 3] = (Math.random() - 0.5) * 0.4; pos[i * 3 + 2] = (Math.random() - 0.5) * 0.4; }
        pos[i * 3 + 1] = y;
      }
      pg.attributes.position.needsUpdate = true;
      const f = Math.max(0.05, pileAmount / PILE_MAX);
      const r = 1 + 3 * Math.sqrt(f), h = 0.4 + 2.2 * f;
      pile.scale.set(r, h, r); pile.position.y = h / 2;
    },
  };
}
