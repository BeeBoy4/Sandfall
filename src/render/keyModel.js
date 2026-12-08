// The brass Hut key: a ring bow, a short neck, a shaft along -z and two teeth. Used in the world (the unlock animation) and in your hand.
// Lies on the z axis: the bow at the origin, the tip at z = -LENGTH; the flat of the key is the y-z plane (teeth hang down, -y).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const KEY_LENGTH = 0.115; // metres, bow to tip
export const KEY_MAT = new THREE.MeshLambertMaterial({ color: '#d9a638', flatShading: true });

let geo = null;
export function keyGeometry() {
  if (geo) return geo;
  const parts = [];
  const add = (g, x = 0, y = 0, z = 0) => { g.translate(x, y, z); parts.push(g.index ? g.toNonIndexed() : g); };
  const ring = new THREE.TorusGeometry(0.02, 0.0072, 5, 8); ring.rotateY(Math.PI / 2); add(ring, 0, 0, 0.0);
  add(new THREE.BoxGeometry(0.012, 0.012, 0.026), 0, 0, -0.03); // neck
  add(new THREE.BoxGeometry(0.009, 0.009, 0.082), 0, 0, -0.074); // shaft
  add(new THREE.BoxGeometry(0.009, 0.026, 0.011), 0, -0.0125, -0.1); // long tooth
  add(new THREE.BoxGeometry(0.009, 0.017, 0.011), 0, -0.0085, -0.082); // short tooth
  geo = mergeGeometries(parts.map((g) => { g.deleteAttribute('uv'); return g; }));
  return geo;
}
