// The ocean is a low-detail sphere mesh (OCEAN_W × OCEAN_H segments), so its flat triangles sag below the nominal sea level
// (radius R) by up to ~19 cm between vertices (and ~9 cm in the meridian direction up at the pole where the island and the walls
// are). Anything that has to sit exactly ON the drawn water (the water inside the wall) must follow the real mesh, not R.
import * as THREE from 'three';
import { PLANET_RADIUS as R } from '../config.js';

export const OCEAN_W = 160, OCEAN_H = 120; // SphereGeometry(R, OCEAN_W, OCEAN_H), see scenery.js

const TAU = Math.PI * 2;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
const _ray = new THREE.Ray(new THREE.Vector3(), new THREE.Vector3());
/** Vertex (ix, iy) of THREE.SphereGeometry(R, W, H), written the way three.js does. */
function vert(ix, iy, out) {
  const phi = (ix / OCEAN_W) * TAU, th = (iy / OCEAN_H) * Math.PI;
  return out.set(-R * Math.cos(phi) * Math.sin(th), R * Math.cos(th), R * Math.sin(phi) * Math.sin(th));
}

/** The point where the unit direction `dir` {x,y,z} meets the drawn ocean mesh (written into `out`, a Vector3). */
export function oceanPoint(dir, out) {
  const th = Math.acos(Math.max(-1, Math.min(1, dir.y)));
  let phi = Math.atan2(dir.z, -dir.x); if (phi < 0) phi += TAU;
  const ix = Math.min(OCEAN_W - 1, Math.floor((phi / TAU) * OCEAN_W)), iy = Math.min(OCEAN_H - 1, Math.floor((th / Math.PI) * OCEAN_H));
  vert(ix, iy + 1, _a); vert(ix, iy, _b); vert(ix + 1, iy, _c); vert(ix + 1, iy + 1, _d);
  _ray.direction.set(dir.x, dir.y, dir.z);
  // three.js splits each cell into two triangles along the b-d diagonal (here _b = (ix,iy), _d = (ix+1,iy+1)). In the top row the
  // one with _c is a collapsed pole triangle, in the bottom row the one with _a is; testing a collapsed one just misses.
  if (_ray.intersectTriangle(_a, _b, _d, false, out) || _ray.intersectTriangle(_b, _c, _d, false, out)) return out;
  return out.set(dir.x * R, dir.y * R, dir.z * R); // numerically on an edge between triangles: the nominal surface is within a few cm
}
