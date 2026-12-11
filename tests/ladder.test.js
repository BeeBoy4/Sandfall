import { test, expect } from 'vitest';
import * as THREE from 'three';
import { Heightfield } from '../src/world/heightfield.js';
import { dirFromPole } from '../src/world/landmarks.js';
import { stepPlayer } from '../src/player/controller.js';
import { makeWall, onBand, inside, ladderEdge, sideBagged, ladderSpot, ladderPoint, nearLadder, wallToSave, wallFromSave } from '../src/game/wall.js';
import { PLANET_RADIUS as R, WALL_TOP } from '../src/config.js';

const dir = dirFromPole(40.2, 1);
/** A deep pit with a stubbed heightfield: ground is WALL_TOP on the band, `floor` everywhere else; everything is walkable. */
function pit(rot = 0.3, floor = -5, kind = 'giant') {
  const w = makeWall(dir, rot, { floor, water: 0, kind });
  const hf = { wall: w, baseGroundHeight: () => floor, walkable: () => true, groundHeight: (d) => (onBand(w, d.x, d.y, d.z) ? WALL_TOP : floor) };
  return { w, hf };
}
const tangent = (v, at) => { const n = new THREE.Vector3().copy(at).normalize(); return v.clone().addScaledVector(n, -v.dot(n)).normalize(); };
/** A player in the pit `depth` m from the ladder's wall, on the floor, facing it (or away). */
function inPit(w, hf, { depth = 0.5, lat = 0, away = false } = {}) {
  const d = ladderPoint(w, depth, lat), p = new THREE.Vector3(d.x, d.y, d.z), e = ladderEdge(w);
  const o = new THREE.Vector3(e.out.x, e.out.y, e.out.z).multiplyScalar(away ? -1 : 1);
  p.multiplyScalar(R + hf.groundHeight(d));
  return { pos: p, forward: tangent(o, p), pitch: 0, vy: 0, grounded: true, swimming: false, lastSafe: p.clone() };
}
const run = (st, hf, input, n) => { for (let i = 0; i < n; i++) stepPlayer(st, input, 0.016, hf, []); return st; };
const elev = (st) => st.pos.length() - R;

test('ladderSpot picks the side that faces the island (the north pole), whatever the rotation', () => {
  for (const rot of [0, 0.3, 1.1, 2, 3.5, 5]) {
    const { w, hf } = pit(rot, -2);
    const sp = ladderSpot(w, hf), e = ladderEdge(w);
    // brute force: the side whose outward direction has the largest northward part
    let best = 0, bv = -Infinity;
    for (let k = 0; k < 8; k++) { const v = w.t1.y * w.nx[k] + w.t2.y * w.ny[k]; if (v > bv) { bv = v; best = k; } }
    expect(sp.k).toBe(best); expect(e.k).toBe(best);
    expect(e.out.y).toBeGreaterThan(0.9 * Math.max(...[...Array(8).keys()].map((k) => w.t1.y * w.nx[k] + w.t2.y * w.ny[k]))); // points north
    // it stands on the inner face (inside the octagon), from the pit floor to the wall top
    expect(inside(w, sp.dir.x, sp.dir.y, sp.dir.z)).toBe(true);
    expect(sp.bottom).toBeCloseTo(-2); expect(sp.top).toBe(WALL_TOP);
    expect(sp.normal.x * e.out.x + sp.normal.y * e.out.y + sp.normal.z * e.out.z).toBeCloseTo(-1);
  }
});
test('on the real island the ladder skips a side that is island (no wall there) and still faces the shore', () => {
  const hf = new Heightfield(), w = makeWall(dir, 0.7, { floor: -0.3, water: 0 });
  hf.setWall(w);
  const sp = ladderSpot(w, hf);
  expect(sp.top - sp.bottom).toBeGreaterThan(0.3); // a real wall there (not island), a pit to climb out of
  // no bagged side points more toward the pole than the one chosen
  const score = (k) => w.t1.y * w.nx[k] + w.t2.y * w.ny[k], e = ladderEdge(w);
  expect(sideBagged(w, e.k)).toBe(true);
  for (let k = 0; k < 8; k++) if (sideBagged(w, k)) expect(score(k)).toBeLessThanOrEqual(score(e.k) + 1e-9);
  expect(w.cols.some((c) => c.includes('0'))).toBe(true); // (the wall does touch the island: some sides are land)
});

test('climbing from the pit floor reaches the wall top and you stand on it, grounded', () => {
  const { w, hf } = pit();
  const st = inPit(w, hf);
  expect(nearLadder(w, st.pos, st.forward)).toBeTruthy();
  run(st, hf, { moveZ: 1 }, 5);
  expect(st.climbing).toBe(true); expect(st.grounded).toBe(false);
  const e1 = elev(st); expect(e1).toBeGreaterThan(-5);
  for (let i = 0; i < 400 && st.climbing; i++) stepPlayer(st, { moveZ: 1 }, 0.016, hf, []); // 5.6 m at 2 m/s is about 2.8 s
  expect(st.climbing).toBe(false); expect(st.grounded).toBe(true);
  expect(elev(st)).toBeCloseTo(WALL_TOP, 3);
  expect(onBand(w, st.pos.x, st.pos.y, st.pos.z)).toBe(true);
  run(st, hf, {}, 30); expect(elev(st)).toBeCloseTo(WALL_TOP, 3); expect(st.grounded).toBe(true); // stays up there
});
test('the climb is straight up at about 2 m/s', () => {
  const { w, hf } = pit();
  const st = inPit(w, hf);
  run(st, hf, { moveZ: 1 }, 1); const a = elev(st);
  run(st, hf, { moveZ: 1 }, 50);
  expect((elev(st) - a) / (50 * 0.016)).toBeCloseTo(2, 1);
});
test('releasing W holds you in place on the ladder (no gravity)', () => {
  const { w, hf } = pit();
  const st = inPit(w, hf);
  run(st, hf, { moveZ: 1 }, 60);
  const e = elev(st); expect(st.climbing).toBe(true);
  run(st, hf, {}, 120);
  expect(elev(st)).toBeCloseTo(e, 6); expect(st.climbing).toBe(true);
});
test('you do not climb facing away, too far from the wall, or off to the side', () => {
  const { w, hf } = pit();
  const away = inPit(w, hf, { away: true }); run(away, hf, { moveZ: 1 }, 20);
  expect(away.climbing).toBeFalsy(); expect(elev(away)).toBeCloseTo(-5, 3);
  const far = inPit(w, hf, { depth: 1.5 }); run(far, hf, { moveZ: 1 }, 5);
  expect(far.climbing).toBeFalsy();
  const side = inPit(w, hf, { lat: 1.1 }); run(side, hf, { moveZ: 1 }, 5);
  expect(side.climbing).toBeFalsy();
  const still = inPit(w, hf); run(still, hf, {}, 20); expect(still.climbing).toBeFalsy(); // standing there grabs nothing
});
test('looking away and moving, or jumping, lets go (you fall back to the floor)', () => {
  for (const how of ['look', 'jump']) {
    const { w, hf } = pit();
    const st = inPit(w, hf);
    run(st, hf, { moveZ: 1 }, 60); expect(st.climbing).toBe(true);
    if (how === 'look') stepPlayer(st, { lookDX: Math.PI * 0.9 }, 0.016, hf, []); else stepPlayer(st, { jump: true }, 0.016, hf, []);
    run(st, hf, how === 'look' ? { moveZ: 1 } : {}, 200);
    expect(st.climbing).toBe(false);
    expect(st.grounded).toBe(true);
    expect(elev(st)).toBeLessThan(WALL_TOP - 0.5);
  }
});
test('walking backward (S) at the ladder from the wall top climbs down it to the floor', () => {
  const { w, hf } = pit();
  const st = inPit(w, hf), d = ladderPoint(w, -0.35, 0);
  st.pos.set(d.x, d.y, d.z).multiplyScalar(R + WALL_TOP); st.lastSafe.copy(st.pos);
  run(st, hf, { moveZ: -1 }, 5);
  expect(st.climbing).toBe(true);
  expect(elev(st)).toBeGreaterThan(-4); // not a fall: S eased you onto the rungs
  for (let i = 0; i < 400 && st.climbing; i++) stepPlayer(st, { moveZ: -1 }, 0.016, hf, []);
  run(st, hf, {}, 60); // (a stepped-off player lands)
  expect(st.climbing).toBe(false); expect(st.grounded).toBe(true); expect(elev(st)).toBeCloseTo(-5, 1);
  expect(inside(w, st.pos.x, st.pos.y, st.pos.z)).toBe(true); // in the pit, LADDER_HOLD from the wall, not under it
});
test('on the wall top away from the ladder, S just walks (and falls) as before', () => {
  const { w, hf } = pit();
  const st = inPit(w, hf), d = ladderPoint(w, -0.35, 1.0);
  st.pos.set(d.x, d.y, d.z).multiplyScalar(R + WALL_TOP);
  run(st, hf, { moveZ: -1 }, 3); expect(st.climbing).toBeFalsy();
});
test('with the real heightfield: climb out of a drained pit onto the wall top', () => {
  const hf = new Heightfield(), w = makeWall(dir, 0.7, { floor: -0.3, water: 0 });
  hf.setWall(w);
  const st = inPit(w, hf);
  expect(hf.walkable(st.pos.clone().normalize())).toBe(true);
  for (let i = 0; i < 200 && (st.climbing || i < 3); i++) stepPlayer(st, { moveZ: 1 }, 0.016, hf, []);
  run(st, hf, {}, 10);
  expect(st.grounded).toBe(true); expect(elev(st)).toBeCloseTo(WALL_TOP, 2);
  expect(onBand(w, st.pos.x, st.pos.y, st.pos.z)).toBe(true);
});
test('the ladder is the same after a save and load', () => {
  const { w, hf } = pit(1.234);
  const back = wallFromSave(JSON.parse(JSON.stringify(wallToSave(w))));
  const a = ladderSpot(w, hf), b = ladderSpot(back, hf);
  expect(b.k).toBe(a.k);
  for (const key of ['x', 'y', 'bottom', 'top']) expect(b[key]).toBeCloseTo(a[key], 9);
  expect(b.dir.x).toBeCloseTo(a.dir.x, 9); expect(b.dir.y).toBeCloseTo(a.dir.y, 9); expect(b.dir.z).toBeCloseTo(a.dir.z, 9);
});
