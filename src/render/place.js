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

export { dirFromPole } from '../world/landmarks.js';
