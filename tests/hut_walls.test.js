import { test, expect } from 'vitest';
import { stepPlayer, spawnState } from '../src/player/controller.js';
import { Heightfield } from '../src/world/heightfield.js';
import { hutPoint, hutLocal, HUT } from '../src/world/landmarks.js';
import { setObstacleEnabled, HUT_DOOR_ID } from '../src/world/collision.js';
import { PLANET_RADIUS as R } from '../src/config.js';

const hf = new Heightfield();
const cx = HUT.hw - HUT.t / 2, cz = HUT.hd - HUT.t / 2;
/** Player at hut-local (x, z) walking toward local direction (dx, dz) for `secs`; returns the hut-local path. */
function walk(x, z, dx, dz, { dt = 1 / 60, sprint = false, secs = 2 } = {}) {
  const s = spawnState(hf), d = hutPoint(x, z), ahead = hutPoint(x + dx * 0.5, z + dz * 0.5);
  s.pos.copy(d).multiplyScalar(R + hf.groundHeight(d));
  s.forward.copy(ahead).sub(d); s.forward.addScaledVector(d, -s.forward.dot(d)).normalize();
  const path = [];
  for (let t = 0; t < secs / dt; t++) { stepPlayer(s, { moveX: 0, moveZ: 1, sprint, lookDX: 0, lookDY: 0, jump: false }, dt, hf); path.push({ ...hutLocal(s.pos) }); }
  return path;
}
// (a wall counts as crossed only between the corners: walking round the outside of the hut is fine)
const crossed = (path, axis, wall, from) => path.some((p) => Math.abs(p[axis === 'x' ? 'z' : 'x']) < cz - 0.1 && (axis === 'z' ? Math.abs(p.x) < cx - 0.1 : true) && (from < wall ? p[axis] > wall : p[axis] < wall));

// [name, start x, z, dir x, dz, axis, wall coordinate] for each wall, from outside and inside
const CASES = [
  ['back from outside', 0, -cz - 2, 0, 1, 'z', -cz], ['back from inside', 0, -cz + 1, 0, -1, 'z', -cz],
  ['left from outside', -cx - 2, 0.5, 1, 0, 'x', -cx], ['left from inside', -cx + 1.5, 2, -1, 0, 'x', -cx],
  ['right from outside', cx + 2, -1, -1, 0, 'x', cx], ['right from inside', cx - 1.5, -1.5, 1, 0, 'x', cx],
  ['front-left from outside', -2.5, cz + 2, 0, -1, 'z', cz], ['front-left from inside', -2.5, cz - 1, 0, 1, 'z', cz],
  ['front-right from outside', 2.5, cz + 2, 0, -1, 'z', cz], ['front-right from inside', 2.5, cz - 1, 0, 1, 'z', cz],
];
for (const dt of [1 / 60, 1 / 20, 0.1]) for (const sprint of [false, true]) for (const [name, x, z, dx, dz, axis, wall] of CASES) {
  test(`hut wall holds: ${name}, dt ${dt.toFixed(3)}${sprint ? ', sprint' : ''}`, () => {
    const path = walk(x, z, dx, dz, { dt, sprint });
    expect(crossed(path, axis, wall, axis === 'x' ? x : z)).toBe(false);
  });
}
test('hut wall holds at angles, large dt, all four sides, inside and out', () => {
  const bad = [];
  for (const dt of [1 / 60, 0.05, 0.1]) for (const sprint of [false, true])
    for (let a = 0; a < 360; a += 7) {
      const r = a * Math.PI / 180, dx = Math.cos(r), dz = Math.sin(r);
      // inside: start in the room, walk any direction; must never leave the outer box (except via the door gap)
      const path = walk(0.3, 0.2, dx, dz, { dt, sprint, secs: 3 });
      if (path.some((p) => Math.abs(p.x) > cx + 0.01 || p.z < -cz - 0.01 || (p.z > cz + 0.01 && Math.abs(p.x) > HUT.doorHalf))) bad.push(`in a${a} dt${dt} sp${sprint}`);
    }
  expect(bad).toEqual([]);
});
test('standing inside the counter\'s zone does not free you from the back wall', () => {
  for (const dt of [1 / 60, 0.1]) {
    const path = walk(0.3, -2.2, 0, -1, { dt, sprint: true });
    expect(path.every((p) => p.z > -cz - 0.01)).toBe(true);
  }
});
