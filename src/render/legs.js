// Your own legs, seen when you look down: khaki shorts, knees, shins and feet that change with the Boots upgrade
// (bare feet, sandals, rubber boots, waders). A small low-poly body drawn in the world scene, standing at the
// player's feet and facing the way you face. The legs lean forward from hips just behind the camera so the feet sit about half a metre ahead
// of the camera: they only come into view when you pitch down past roughly 35-40 degrees. They swing when you walk.
import * as THREE from 'three';

const mat = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true });
const SKIN = mat('#e2b088');
const SKIN_DARK = mat('#c98f67');
const KHAKI = mat('#c8b27a');
const STRAP = mat('#8a5432');
const SOLE = mat('#4a3320');
const RUBBER = mat('#e8b92e');
const RUBBER_SOLE = mat('#3a3a32');
const WADER = mat('#2f5d3a');
const WADER_DARK = mat('#1f4228');

export const LOOKS = ['bare', 'sandals', 'rubber', 'waders'];

const HIP_Y = 0.74, THIGH = 0.42, SHIN = 0.42;
const LEAN = 0.65; // legs angled forward from the hips (rad): the feet end up about half a metre ahead of the camera
const BODY_Z = 0.06; // hips this far behind the camera (m)
const HIP_X = 0.1;

const cyl = (rt, rb, h, m, seg = 7) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };
/** A cylinder hanging from y = top down to y = top - h, added to g. */
const tube = (g, rt, rb, top, h, m) => { const c = cyl(rt, rb, h, m); c.position.y = top - h / 2; g.add(c); return c; };

function buildLeg(side) {
  const hip = new THREE.Group(); hip.position.set(side * HIP_X, HIP_Y, 0);
  const knee = new THREE.Group(); knee.position.y = -THIGH; hip.add(knee);
  const ankle = new THREE.Group(); ankle.position.y = -SHIN; knee.add(ankle);

  // parts per look: thigh (hangs from the hip), shin (from the knee), foot (at the ankle, y = 0 is the ground)
  const thigh = Object.fromEntries(LOOKS.map((l) => [l, new THREE.Group()]));
  const shin = Object.fromEntries(LOOKS.map((l) => [l, new THREE.Group()]));
  const foot = Object.fromEntries(LOOKS.map((l) => [l, new THREE.Group()]));
  for (const l of LOOKS) { hip.add(thigh[l]); knee.add(shin[l]); ankle.add(foot[l]); }

  // thighs: khaki shorts over bare skin; waders are one green tube up to the hip
  for (const l of ['bare', 'sandals', 'rubber']) {
    tube(thigh[l], 0.072, 0.068, 0, 0.17, KHAKI); // short shorts leg
    tube(thigh[l], 0.062, 0.052, -0.17, THIGH - 0.17, SKIN);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), SKIN); knob.position.y = -THIGH; thigh[l].add(knob); // knee
  }
  tube(thigh.waders, 0.09, 0.08, 0, THIGH, WADER);
  const wk = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 4), WADER); wk.position.y = -THIGH; thigh.waders.add(wk);

  // shins
  for (const l of ['bare', 'sandals']) tube(shin[l], 0.05, 0.04, 0, SHIN - 0.04, SKIN);
  tube(shin.rubber, 0.05, 0.042, 0, SHIN - 0.3, SKIN); // skin above the boot top...
  tube(shin.rubber, 0.072, 0.066, -(SHIN - 0.3), 0.3 + 0.04, RUBBER); // ...a yellow boot up to mid-shin
  tube(shin.rubber, 0.076, 0.076, -(SHIN - 0.3), 0.03, RUBBER_SOLE); // dark rim at the top
  tube(shin.waders, 0.08, 0.068, 0, SHIN, WADER);

  // feet: forward is -z, soles at ankle.y = -0.04 .. the ground
  const skinFoot = (g) => {
    g.add(box(0.1, 0.06, 0.26, SKIN, 0, -0.01, -0.06)); // foot
    g.add(box(0.09, 0.07, 0.09, SKIN_DARK, 0, 0.0, 0.07)); // heel
    for (let i = 0; i < 5; i++) { // toes
      const t = box(0.02 - i * 0.0015, 0.025 - i * 0.002, 0.03, SKIN_DARK, -0.04 + i * 0.02, -0.025, -0.2 - (i === 0 ? 0.01 : 0));
      g.add(t);
    }
  };
  skinFoot(foot.bare);
  skinFoot(foot.sandals);
  foot.sandals.add(box(0.115, 0.022, 0.31, SOLE, 0, -0.045, -0.07)); // sole
  foot.sandals.add(box(0.12, 0.02, 0.025, STRAP, 0, 0.025, -0.1)); // strap over the toes
  foot.sandals.add(box(0.12, 0.02, 0.025, STRAP, 0, 0.02, -0.0)); // strap over the instep
  foot.sandals.add(box(0.1, 0.05, 0.02, STRAP, 0, 0.0, 0.125)); // heel strap
  for (const [l, body, sole, w] of [['rubber', RUBBER, RUBBER_SOLE, 0.115], ['waders', WADER, WADER_DARK, 0.125]]) {
    foot[l].add(box(w, 0.085, 0.3, body, 0, -0.0, -0.06)); // boot foot
    foot[l].add(box(w + 0.01, 0.03, 0.33, sole, 0, -0.045, -0.065)); // thick sole
    foot[l].add(box(w - 0.01, 0.09, 0.1, body, 0, 0.0, 0.07)); // ankle part
  }
  return { hip, knee, ankle, thigh, shin, foot };
}

export function createLegs(scene) {
  const root = new THREE.Group(); root.matrixAutoUpdate = false; root.visible = false;
  const body = new THREE.Group(); body.position.z = BODY_Z; root.add(body); // the lean pivot is each hip
  const legs = [buildLeg(-1), buildLeg(1)];
  for (const l of legs) body.add(l.hip);
  scene.add(root);

  let look = 'bare', phase = 0, amp = 0;
  const applyLook = () => {
    for (const lg of legs) for (const part of ['thigh', 'shin', 'foot']) for (const l of LOOKS) lg[part][l].visible = l === look;
  };
  applyLook();

  const _up = new THREE.Vector3(), _right = new THREE.Vector3(), _back = new THREE.Vector3(), _m = new THREE.Matrix4();
  return {
    root,
    setLook(l) { if (LOOKS.includes(l) && l !== look) { look = l; applyLook(); } },
    get look() { return look; },
    /** Per playing frame. `swimming` also covers fainting: hidden there. */
    update(dt, { player, moving, sprint, swimming }) {
      // only worth drawing when the view reaches down to them (pitch is negative looking down)
      const show = !swimming && player.pitch < -0.15;
      root.visible = show;
      if (!show) return;
      const target = moving && player.grounded !== false ? (sprint ? 0.68 : 0.5) : 0;
      amp += (target - amp) * Math.min(1, dt * 10);
      if (amp > 0.01) phase += dt * Math.PI * 2 * (sprint ? 3.1 : 2.2) * (target > 0 ? 1 : 0.6);
      else { phase = 0; amp = 0; }
      legs.forEach((lg, i) => {
        const p = phase + (i ? Math.PI : 0);
        lg.hip.rotation.x = LEAN + Math.sin(p) * amp; // positive = foot forward (-z)
        lg.knee.rotation.x = -Math.max(0, Math.cos(p)) * amp * 1.3; // the leg swinging forward bends at the knee
        lg.ankle.rotation.x = -(lg.hip.rotation.x + lg.knee.rotation.x) * 0.9; // feet stay near flat
      });
      // stand at the player's feet, facing forward, upright along the local up
      _up.copy(player.pos).normalize();
      _right.crossVectors(player.forward, _up).normalize();
      _back.crossVectors(_right, _up); // = -forward, made exactly tangent
      _m.makeBasis(_right, _up, _back);
      root.matrix.copy(_m).setPosition(player.pos);
      root.matrixWorldNeedsUpdate = true;
      root.updateMatrixWorld(true);
    },
  };
}
