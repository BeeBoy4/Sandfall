import { test, expect } from 'vitest';
import * as THREE from 'three';
import { oceanPoint, OCEAN_W, OCEAN_H } from '../src/render/ocean.js';
import { PLANET_RADIUS as R } from '../src/config.js';

test('oceanPoint lies on the real SphereGeometry mesh (brute-force ray test)', () => {
  const geo = new THREE.SphereGeometry(R, OCEAN_W, OCEAN_H), pos = geo.attributes.position, idx = geo.index;
  const tri = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const dirs = [[0, 1, 0.0001], [0.01, 1, 0.02], [0.3, 0.9, 0.2], [1, 0.1, 0.4], [-0.5, 0.6, 0.7], [0.2, -0.8, 0.5]];
  for (const d of dirs) {
    const dir = new THREE.Vector3(...d).normalize(), ray = new THREE.Ray(new THREE.Vector3(), dir), hit = new THREE.Vector3();
    let best = null;
    for (let i = 0; i < idx.count; i += 3) {
      for (let k = 0; k < 3; k++) tri[k].fromBufferAttribute(pos, idx.getX(i + k));
      if (ray.intersectTriangle(tri[0], tri[1], tri[2], false, hit)) { best = hit.clone(); break; }
    }
    const got = oceanPoint(dir, new THREE.Vector3());
    expect(best).not.toBeNull();
    expect(got.distanceTo(best), JSON.stringify(d)).toBeLessThan(5e-3);
    expect(got.length()).toBeLessThanOrEqual(R + 1e-6); expect(got.length()).toBeGreaterThan(R - 0.25);
  }
});
