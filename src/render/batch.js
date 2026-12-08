// Shared by the shop hut and its furniture: the hut's colour palette and a pile of geometries merged into one vertex-coloured mesh.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const C = {
  wood1: '#c99660', wood2: '#b8854f', dark: '#6b4524', roof1: '#8a4a2a', roof2: '#79401f', floor1: '#a67b45', floor2: '#94693a',
  red: '#d9473a', cream: '#f4ead2', gold: '#f2c14e', goldDark: '#b98a1f', metal: '#c4ccd1', burlap: '#c9a36a', pail: '#3f9b6a',
  sand: '#f1d79a', navy: '#35557a', rubber: '#e0b13a', sandal: '#a8774a', stoneD: '#8c7b5c', plate: '#9aa4ab', plateD: '#6e777e', rope: '#6e5232', iron: '#5f666e', brass: '#d9a638', stone: '#b9a67f', glass: '#9fd3e6',
};

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _c = new THREE.Color();
/** A pile of geometries that are merged into one vertex-coloured mesh. */
export class Batch {
  constructor() { this.list = []; }
  /** Add a copy of `geo` with one colour, moved to (x,y,z), turned by the Euler angles (rx, ry, rz), optionally scaled. */
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, scale = null) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.deleteAttribute('uv');
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), scale || _s);
    g.applyMatrix4(_m);
    _c.set(color);
    const n = g.attributes.position.count, arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = _c.r; arr[i * 3 + 1] = _c.g; arr[i * 3 + 2] = _c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    this.list.push(g);
    return this;
  }
  box(w, h, d, color, x, y, z, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz); }
  cyl(rt, rb, h, seg, color, x, y, z, rx, ry, rz) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), color, x, y, z, rx, ry, rz); }
  mesh(mat) { const m = new THREE.Mesh(mergeGeometries(this.list), mat); m.frustumCulled = true; return m; }
}

