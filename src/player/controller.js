// First-person movement on a sphere. Pure math: no DOM, no rendering.
import * as THREE from 'three';
import { blocked, obstacleNormal, OBSTACLES } from '../world/collision.js';
import { PLANET_RADIUS, EYE_HEIGHT, WALK_SPEED, SPRINT_SPEED, SPAWN_OFFSET, MAX_DT, JUMP_SPEED, GRAVITY,
  SWIM_SPEED, SWIM_SPRINT, SWIM_EYE_HEIGHT } from '../config.js';

const R = PLANET_RADIUS;
const PITCH_LIMIT = 1.45;
const STEP_DOWN = 0.8; // a drop bigger than this (off the wall into the drained pit) is a fall, not a slope
const _up = new THREE.Vector3(), _right = new THREE.Vector3(), _move = new THREE.Vector3();
const _cand = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion();

/** Player standing SPAWN_OFFSET metres from the pole, facing away from it (+Z). */
export function spawnState(heightfield) {
  const a = SPAWN_OFFSET / R;
  const dir = new THREE.Vector3(0, Math.cos(a), Math.sin(a));
  const pos = dir.clone().multiplyScalar(R + Math.max(0, heightfield.groundHeight(dir)));
  return { pos, forward: new THREE.Vector3(0, -Math.sin(a), Math.cos(a)), pitch: 0, vy: 0, grounded: true, swimming: false, lastSafe: pos.clone() };
}

/** Move sideways along the surface; keeps the current elevation (vertical is handled after). */
function tryMove(state, delta, hf, obstacles) {
  const e = state.pos.length() - R;
  _cand.copy(state.pos).add(delta).normalize();
  // On the ground you can only step onto walkable ground (or anywhere, if stuck off it, e.g. an old save).
  // In the air you can fly over water — landing decides what happens.
  if (state.grounded && !hf.walkable(_cand) && hf.walkable(state.pos)) return false;
  // Blocked by a solid thing — unless we're already inside one (old save, landing on the ring): then walk out freely.
  if (obstacles.length && blocked(_cand, e - hf.groundHeight(_cand), obstacles)
    && !blocked(state.pos, e - hf.groundHeight(state.pos), obstacles)) return false;
  state.pos.copy(_cand).multiplyScalar(R + e);
  return true;
}

const _f = new THREE.Vector3(), _side = new THREE.Vector3(), _target = new THREE.Vector3(), _p = new THREE.Vector3(), _best = new THREE.Vector3();
/** Slide along the edge of deep water (any coast shape): if the step would land in the water, step instead to the
 *  walkable spot nearest to where you wanted to go — as long as it still takes you forward. Rings of growing size
 *  around the wanted spot are searched; the first ring with a valid spot wins, so you hug the shore.
 *  Walking head-on into the water nothing goes forward enough, so you simply stop (no jitter). */
function slideAlongWater(state, move, hf, obstacles) {
  const len = move.length();
  _up.copy(state.pos).normalize();
  _f.copy(move).divideScalar(len);
  _side.crossVectors(_f, _up);
  _target.copy(state.pos).add(move);
  for (const r of [0.03, 0.06, 0.1, 0.15, 0.25, 0.4]) { // metres around the wanted spot
    let bestProg = 0.1 * len;
    let found = false;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      _p.copy(_target).addScaledVector(_f, Math.cos(a) * r).addScaledVector(_side, Math.sin(a) * r);
      const prog = _p.clone().sub(state.pos).dot(_f);
      if (prog <= bestProg) continue;
      _cand.copy(_p).normalize();
      if (!hf.walkable(_cand)) continue;
      bestProg = prog; _best.copy(_p); found = true;
    }
    if (found) {
      const step = _best.sub(state.pos);
      step.addScaledVector(_up, -step.dot(_up));
      // normally a step of the usual length toward that spot; if that still lands in the water (a sharp corner),
      // step right onto the spot itself (at most 3 normal steps — a tiny hop you won't notice)
      const full = step.length();
      if (full > len && tryMove(state, step.clone().setLength(len), hf, obstacles)) return true;
      if (full <= 3 * len && tryMove(state, step.clone(), hf, obstacles)) return true;
    }
  }
  return false;
}

/** One swim step: free over water (obstacles still apply). Stepping onto walkable ground climbs you out. */
function swimMove(state, delta, hf, obstacles) {
  _cand.copy(state.pos).add(delta).normalize();
  if (obstacles.length && blocked(_cand, -hf.groundHeight(_cand), obstacles)) return false;
  if (hf.walkable(_cand)) {
    // climb out: stand on the ground there
    state.swimming = false; state.grounded = true; state.vy = 0;
    state.pos.copy(_cand).multiplyScalar(R + hf.groundHeight(_cand));
    return true;
  }
  state.pos.copy(_cand).multiplyScalar(R);
  return true;
}

export function stepPlayer(state, input, dt, hf, obstacles = OBSTACLES) {
  dt = Math.min(dt, MAX_DT);
  _up.copy(state.pos).normalize();
  if (input.lookDX) state.forward.applyAxisAngle(_up, -input.lookDX);
  state.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, state.pitch - (input.lookDY || 0)));

  _right.crossVectors(state.forward, _up).normalize();
  _move.set(0, 0, 0).addScaledVector(state.forward, input.moveZ || 0).addScaledVector(_right, input.moveX || 0);
  const len = _move.length();
  if (state.swimming) {
    if (len > 0) {
      _move.multiplyScalar(((input.sprint ? SWIM_SPRINT : SWIM_SPEED) * dt) / Math.max(1, len));
      if (!swimMove(state, _move, hf, obstacles)) {
        const f = state.forward.clone().multiplyScalar(_move.dot(state.forward));
        const r = _right.clone().multiplyScalar(_move.dot(_right));
        if (!(f.lengthSq() > 1e-12 && swimMove(state, f, hf, obstacles))) if (r.lengthSq() > 1e-12) swimMove(state, r, hf, obstacles);
      }
    }
  } else if (len > 0) {
    _move.multiplyScalar(((input.sprint ? SPRINT_SPEED : WALK_SPEED) * dt) / Math.max(1, len));
    if (!tryMove(state, _move, hf, obstacles) && !(state.grounded && slideAlongWater(state, _move, hf, obstacles))) {
      // slide: try forward part and sideways part separately
      const f = state.forward.clone().multiplyScalar(_move.dot(state.forward));
      const r = _right.clone().multiplyScalar(_move.dot(_right));
      // (a zero-length part would "succeed" without moving, so skip those)
      const try_ = (v) => v.lengthSq() > 1e-12 && tryMove(state, v, hf, obstacles);
      if (!try_(f) && !try_(r) && obstacles.length) {
        // Slide around a trunk/pillar/ring: drop the part of the move that pushes into it.
        // Normal measured where we stand (just outside the obstacle), so the slide stays outside it.
        const n = obstacleNormal(state.pos, state.pos.length() - R - hf.groundHeight(state.pos), obstacles, _move.length() + 0.05);
        if (n && _move.dot(n) < 0) {
          const slide = _move.clone().addScaledVector(n, -_move.dot(n));
          if (slide.lengthSq() > 1e-12) tryMove(state, slide.setLength(_move.length()), hf, obstacles);
        }
      }
    }
  }
  // Vertical: jump, gravity, landing. Grounded players follow the ground surface.
  if (state.vy === undefined) { state.vy = 0; state.grounded = true; }
  if (!state.lastSafe) state.lastSafe = state.pos.clone();
  const ground = hf.groundHeight(state.pos);
  let e = state.pos.length() - R;
  if (state.grounded && !state.swimming && e - ground > STEP_DOWN) { state.grounded = false; state.vy = 0; }
  if (state.swimming) { state.vy = 0; e = 0; } // floats at sea level; Space does nothing
  else if (state.grounded && input.jump) { state.vy = JUMP_SPEED; state.grounded = false; }
  if (state.swimming) { /* stays at sea level */ }
  else if (state.grounded) e = ground;
  else {
    state.vy -= GRAVITY * dt;
    e += state.vy * dt;
    const walk = hf.walkable(state.pos);
    // Over ground you land on it; over deep water you hit the surface (sea level).
    if (e <= (walk ? ground : 0)) {
      state.vy = 0; state.grounded = true;
      if (walk) e = ground;
      else {
        // Fell in deep water: you land in it and swim.
        state.swimming = true; e = 0;
        state.splash = true; // one-shot flag for the splash effect (main clears it)
      }
    }
  }
  state.pos.setLength(R + e);
  if (state.grounded && !state.swimming && hf.walkable(state.pos)) state.lastSafe.copy(state.pos);

  // Keep forward tangent to the new surface (parallel transport).
  _up.copy(state.pos).normalize();
  state.forward.addScaledVector(_up, -state.forward.dot(_up));
  if (state.forward.lengthSq() < 1e-8) state.forward.copy(_right).cross(_up);
  state.forward.normalize();
  return state;
}

/** `eye` overrides the eye height (main eases it between walking and swimming). */
export function cameraFromPlayer(state, out = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() }, eye = state.swimming ? SWIM_EYE_HEIGHT : EYE_HEIGHT) {
  _up.copy(state.pos).normalize();
  _right.crossVectors(state.forward, _up).normalize();
  const back = state.forward.clone().negate();
  _m.makeBasis(_right, _up, back);
  out.quaternion.setFromRotationMatrix(_m);
  _q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), state.pitch);
  out.quaternion.multiply(_q);
  out.position.copy(state.pos).addScaledVector(_up, eye);
  return out;
}
