// First-person movement on a sphere. Pure math: no DOM, no rendering.
import * as THREE from 'three';
import { PLANET_RADIUS, EYE_HEIGHT, WALK_SPEED, SPRINT_SPEED, SPAWN_OFFSET, MAX_DT } from '../config.js';

const R = PLANET_RADIUS;
const PITCH_LIMIT = 1.45;
const _up = new THREE.Vector3(), _right = new THREE.Vector3(), _move = new THREE.Vector3();
const _cand = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion();

/** Player standing SPAWN_OFFSET metres from the pole, facing away from it (+Z). */
export function spawnState(heightfield) {
  const a = SPAWN_OFFSET / R;
  const dir = new THREE.Vector3(0, Math.cos(a), Math.sin(a));
  const pos = dir.clone().multiplyScalar(R + Math.max(0, heightfield.heightAtDir(dir)));
  return { pos, forward: new THREE.Vector3(0, -Math.sin(a), Math.cos(a)), pitch: 0 };
}

function tryMove(state, delta, hf) {
  _cand.copy(state.pos).add(delta).normalize();
  const h = hf.heightAtDir(_cand);
  if (h < 0) return false;
  state.pos.copy(_cand).multiplyScalar(R + h);
  return true;
}

export function stepPlayer(state, input, dt, hf) {
  dt = Math.min(dt, MAX_DT);
  _up.copy(state.pos).normalize();
  if (input.lookDX) state.forward.applyAxisAngle(_up, -input.lookDX);
  state.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, state.pitch - (input.lookDY || 0)));

  _right.crossVectors(state.forward, _up).normalize();
  _move.set(0, 0, 0).addScaledVector(state.forward, input.moveZ || 0).addScaledVector(_right, input.moveX || 0);
  const len = _move.length();
  if (len > 0) {
    _move.multiplyScalar(((input.sprint ? SPRINT_SPEED : WALK_SPEED) * dt) / Math.max(1, len));
    if (!tryMove(state, _move, hf)) {
      // slide: try forward part and sideways part separately
      const f = state.forward.clone().multiplyScalar(_move.dot(state.forward));
      const r = _right.clone().multiplyScalar(_move.dot(_right));
      if (!tryMove(state, f, hf)) tryMove(state, r, hf);
    }
  }
  // Keep forward tangent to the new surface (parallel transport).
  _up.copy(state.pos).normalize();
  state.forward.addScaledVector(_up, -state.forward.dot(_up));
  if (state.forward.lengthSq() < 1e-8) state.forward.copy(_right).cross(_up);
  state.forward.normalize();
  return state;
}

export function cameraFromPlayer(state, out = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() }) {
  _up.copy(state.pos).normalize();
  _right.crossVectors(state.forward, _up).normalize();
  const back = state.forward.clone().negate();
  _m.makeBasis(_right, _up, back);
  out.quaternion.setFromRotationMatrix(_m);
  _q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), state.pitch);
  out.quaternion.multiply(_q);
  out.position.copy(state.pos).addScaledVector(_up, EYE_HEIGHT);
  return out;
}
