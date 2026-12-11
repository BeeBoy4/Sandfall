// First-person movement on a sphere. Pure math: no DOM, no rendering.
import * as THREE from 'three';
import { moveBlocked, obstacleNormal, OBSTACLES } from '../world/collision.js';
import { PLANET_RADIUS, EYE_HEIGHT, WALK_SPEED, SPRINT_SPEED, SPAWN_OFFSET, MAX_DT, JUMP_SPEED, GRAVITY,
  SWIM_SPEED, SWIM_SPRINT, SWIM_EYE_HEIGHT, SHALLOW_DEPTH, SHALLOW_SPEED, WALL_TOP, WALL_THICKNESS, LADDER_SPEED, LADDER_HOLD, LADDER_FACE_COS } from '../config.js';
import { ladderRel, nearLadder, ladderPoint, level } from '../game/wall.js';

const R = PLANET_RADIUS;
const PITCH_LIMIT = 1.45;
const SHALLOW_REENTRY = 0.15; // swimming back into water this much shallower than SHALLOW_DEPTH lets you stand (no flicker at the edge)
const SINK_SPEED = 4; // m/s you sink to the floor after landing in shallow water
const STEP_DOWN = 0.8; // a drop bigger than this (off the wall into the drained pit) is a fall, not a slope
const _up = new THREE.Vector3(), _right = new THREE.Vector3(), _move = new THREE.Vector3();
const _ld = { x: 0, y: 0, z: 0 };
const _cand = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion();

/** Player standing SPAWN_OFFSET metres from the pole, facing away from it (+Z). */
export function spawnState(heightfield) {
  const a = SPAWN_OFFSET / R;
  const dir = new THREE.Vector3(0, Math.cos(a), Math.sin(a));
  const pos = dir.clone().multiplyScalar(R + Math.max(0, heightfield.groundHeight(dir)));
  return { pos, forward: new THREE.Vector3(0, -Math.sin(a), Math.cos(a)), pitch: 0, vy: 0, grounded: true, swimming: false, inWater: null, lastSafe: pos.clone() };
}

/** Move sideways along the surface; keeps the current elevation (vertical is handled after). */
function tryMove(state, delta, hf, obstacles) {
  const e = state.pos.length() - R;
  _cand.copy(state.pos).add(delta).normalize();
  // On the ground you can only step onto walkable ground (or anywhere, if stuck off it, e.g. an old save).
  // In the air you can fly over water — landing decides what happens.
  if (state.grounded && !hf.walkable(_cand) && hf.walkable(state.pos)) return false;
  // Blocked by a solid thing — unless we're already inside one (old save, landing on the ring): then walk out freely.
  if (obstacles.length && moveBlocked(state.pos, _cand, e - hf.groundHeight(_cand), obstacles)) return false;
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

/** You are in water that isn't walkable ground: standing on the sea floor when it is shallow (inWater 'shallow', you wade
 *  and sink to the floor), otherwise swimming at sea level (inWater 'swim'). `limit` = how deep still counts as shallow. */
function enterWater(state, hf, limit = SHALLOW_DEPTH) {
  state.grounded = true; state.vy = 0;
  if (hf.groundHeight(state.pos) > -limit) { state.inWater = 'shallow'; state.swimming = false; }
  else { state.inWater = 'swim'; state.swimming = true; }
}
/** Public: put a player who is in the water at their position into the right water state (wall pick-up uses it). */
export function settleInWater(state, hf) {
  enterWater(state, hf);
  if (state.swimming) state.pos.setLength(R);
}

/** One step in the water (swimming at sea level, or wading on the sea floor): free over water (obstacles still apply).
 *  Stepping onto walkable ground climbs you out; wading into deep water starts a swim; swimming into shallows stands you up. */
function waterMove(state, delta, hf, obstacles) {
  _cand.copy(state.pos).add(delta).normalize();
  const e = state.pos.length() - R, g = hf.groundHeight(_cand);
  if (obstacles.length && moveBlocked(state.pos, _cand, (state.swimming ? 0 : e) - g, obstacles)) return false;
  if (hf.walkable(_cand)) {
    // climb out: stand on the ground there
    state.swimming = false; state.inWater = null; state.grounded = true; state.vy = 0;
    state.pos.copy(_cand).multiplyScalar(R + g);
    return true;
  }
  if (state.swimming) {
    if (g > -(SHALLOW_DEPTH - SHALLOW_REENTRY)) { state.swimming = false; state.inWater = 'shallow'; state.pos.copy(_cand).multiplyScalar(R + e); return true; }
    state.pos.copy(_cand).multiplyScalar(R);
    return true;
  }
  if (g > -SHALLOW_DEPTH) { state.pos.copy(_cand).multiplyScalar(R + Math.max(e, g)); return true; } // still shallow: keep wading
  state.swimming = true; state.inWater = 'swim'; state.pos.copy(_cand).multiplyScalar(R); // stepped into deep water
  return true;
}

/** The wall's ladder (design §7.16). From the pit, close to it and facing it within 60 degrees, W climbs straight up at LADDER_SPEED with
 *  gravity off; at the top you step onto the wall top. W released holds you; S climbs down (at the bottom you step off); looking away
 *  and moving, or Space, lets go. From the wall top at the ladder, facing outward, S takes you down the ladder. Returns true when this
 *  frame was spent on the ladder (the normal walking and falling are skipped). */
function climbStep(state, input, dt, hf) {
  const w = hf.wall, mz = Math.max(-1, Math.min(1, input.moveZ || 0));
  const r = ladderRel(w, state.pos, state.forward);
  if (!r) { state.climbing = false; return false; }
  let e = state.pos.length() - R;
  if (!state.climbing) {
    if (mz === 0 || input.jump) return false;
    const up = mz > 0 && nearLadder(w, state.pos, state.forward);
    const down = mz < 0 && r.depth < 0 && r.depth > -0.5 && Math.abs(r.lat) < 0.45 && r.face >= LADDER_FACE_COS && e > WALL_TOP - 0.25;
    if (!(up && e < WALL_TOP - 0.1) && !down) return false;
    state.climbing = true; state.swimming = false; state.inWater = null; state.grounded = false; state.vy = 0;
    if (down) e = WALL_TOP - 0.05;
    ladderPoint(w, LADDER_HOLD, Math.max(-0.3, Math.min(0.3, r.lat)), _ld);
    state.pos.set(_ld.x, _ld.y, _ld.z).multiplyScalar(R + e);
    return true;
  }
  const len = Math.hypot(input.moveX || 0, mz);
  if (input.jump || Math.abs(r.lat) > 0.7 || r.depth < 0 || r.depth > 1 || (len > 0 && r.face < LADDER_FACE_COS)) { state.climbing = false; state.grounded = false; state.vy = 0; return false; }
  e += mz * LADDER_SPEED * dt;
  if (e >= WALL_TOP) { // over the top: step onto the wall top
    state.climbing = false; state.vy = 0;
    ladderPoint(w, -WALL_THICKNESS / 2, Math.max(-0.3, Math.min(0.3, r.lat)), _ld);
    state.pos.set(_ld.x, _ld.y, _ld.z).multiplyScalar(R + hf.groundHeight(_ld)); state.grounded = true; state.lastSafe.copy(state.pos);
    return true;
  }
  const floor = hf.walkable(state.pos) ? hf.groundHeight(state.pos) : Math.max(hf.groundHeight(state.pos), level(w));
  if (e <= floor + 0.02 && mz < 0) { state.climbing = false; state.grounded = false; state.vy = 0; e = Math.max(e, floor); } // bottom: step off (the normal fall lands you)
  state.pos.setLength(R + e);
  return state.climbing;
}

export function stepPlayer(state, input, dt, hf, obstacles = OBSTACLES) {
  dt = Math.min(dt, MAX_DT);
  _up.copy(state.pos).normalize();
  if (input.lookDX) state.forward.applyAxisAngle(_up, -input.lookDX);
  state.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, state.pitch - (input.lookDY || 0)));

  _right.crossVectors(state.forward, _up).normalize();
  _move.set(0, 0, 0).addScaledVector(state.forward, input.moveZ || 0).addScaledVector(_right, input.moveX || 0);
  if (hf.wall && climbStep(state, input, dt, hf)) return settleForward(state);
  const len = _move.length();
  // `swimming` is the deep case; `inWater` is 'swim' | 'shallow' | null (kept in step with it)
  if (state.swimming) state.inWater = 'swim'; else if (state.inWater === 'swim') state.inWater = null;
  if (state.inWater) {
    if (len > 0) {
      const speed = state.swimming ? (input.sprint ? SWIM_SPRINT : SWIM_SPEED) * (state.swimMult ?? 1) : SHALLOW_SPEED * (1 + ((state.speedMult ?? 1) - 1) * 0.5); // boots help a bit when wading (half the bonus) and swimming has its own, smaller swimMult
      _move.multiplyScalar((speed * dt) / Math.max(1, len));
      if (!waterMove(state, _move, hf, obstacles)) {
        const f = state.forward.clone().multiplyScalar(_move.dot(state.forward));
        const r = _right.clone().multiplyScalar(_move.dot(_right));
        if (!(f.lengthSq() > 1e-12 && waterMove(state, f, hf, obstacles))) if (r.lengthSq() > 1e-12) waterMove(state, r, hf, obstacles);
      }
    }
  } else if (len > 0) {
    _move.multiplyScalar(((input.sprint ? SPRINT_SPEED : WALK_SPEED) * (state.speedMult ?? 1) * dt) / Math.max(1, len));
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
  if (state.inWater === 'shallow' && hf.walkable(state.pos)) state.inWater = null; // (safety) already back on walkable ground
  if (state.grounded && !state.inWater && e - ground > STEP_DOWN) { state.grounded = false; state.vy = 0; }
  if (state.swimming) { state.vy = 0; e = 0; } // floats at sea level; Space does nothing
  else if (state.inWater === 'shallow') { state.vy = 0; } // wading: no jumping
  else if (state.grounded && input.jump) { state.vy = JUMP_SPEED; state.grounded = false; }
  if (state.swimming) { /* stays at sea level */ }
  else if (state.inWater === 'shallow') e = ground > e ? ground : Math.max(ground, e - SINK_SPEED * dt); // sink to the sea floor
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
        // Landed in the water: stand on the floor if it is shallow, else swim. (A shallow landing starts at the surface and sinks.)
        e = 0; enterWater(state, hf);
        state.splash = true; // one-shot flag for the splash effect (main clears it)
      }
    }
  }
  state.pos.setLength(R + e);
  if (state.grounded && !state.inWater && hf.walkable(state.pos)) state.lastSafe.copy(state.pos);

  return settleForward(state);
}

/** Keep forward tangent to the new surface (parallel transport). */
function settleForward(state) {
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
