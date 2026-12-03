import * as THREE from 'three';
import { PLANET_RADIUS as R } from '../config.js';

const Y = new THREE.Vector3(0, 1, 0);
/** Put obj on the planet surface at direction dir (height h above sea), standing upright. */
export function placeOnPlanet(obj, dir, h, spin = 0) {
  const up = new THREE.Vector3(dir.x, dir.y, dir.z).normalize();
  obj.position.copy(up).multiplyScalar(R + h);
  obj.quaternion.setFromUnitVectors(Y, up);
  if (spin) obj.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(Y, spin));
  return obj;
}

/** Direction `metres` away from the north pole, toward compass angle phi. */
export function dirFromPole(metres, phi = 0) {
  const a = metres / R;
  return new THREE.Vector3(Math.sin(a) * Math.sin(phi), Math.cos(a), Math.sin(a) * Math.cos(phi));
}
