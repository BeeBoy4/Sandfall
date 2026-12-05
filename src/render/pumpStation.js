// The placed hand pump (design §7.18): a classic cast-iron hand pump standing on the wall top with a long lever handle, a curved
// spout, and a canvas water sack under the spout that bulges as it fills. A static dark intake hose runs from the pump's foot over
// the inner edge of the wall and down to the middle of the enclosure, dipping in at the current inner water level (its end follows the
// level when it drops). While you pump, the handle goes up and down and water gushes from the spout into the sack in pulses.
// Also draws the placement ghost. The pump's frame: +y up, +x along the wall (the spout side), +z out of the enclosure.
import * as THREE from 'three';
import { PLANET_RADIUS as R, PUMP_TANK } from '../config.js';
import { visualLevel } from '../game/wall.js';
import { pumpDir, pumpFootHeight } from '../game/pump.js';

const lam = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
const REAL = { iron: lam('#5d6a73'), dark: lam('#343d43'), red: lam('#d0382c'), wood: lam('#b98349'), brass: lam('#d3a845') };
const SEA = '#9cc9bd';
const CANVAS_DRY = new THREE.Color('#d6c99f'), CANVAS_WET = new THREE.Color('#9fb3a2');
const HANDLE_REST = -0.42, HANDLE_MID = -0.08, HANDLE_AMP = 0.34, STROKE_HZ = 1.7; // radians about the pivot; strokes per second
const SPOUT = { x: 0.36, y: 0.33 }; // where the water leaves the spout
const SACK_X = SPOUT.x;

/** The pump itself (no sack, no hose) with its parts given by `m` (real materials, or one see-through ghost material). */
function buildPump(m) {
  const g = new THREE.Group();
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = g) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); parent.add(o); return o; };
  add(new THREE.CylinderGeometry(0.17, 0.2, 0.06, 10), m.dark, 0, 0.03, 0); // foot plate
  add(new THREE.CylinderGeometry(0.066, 0.082, 0.5, 10), m.iron, 0, 0.31, 0); // the barrel
  for (const y of [0.15, 0.5]) add(new THREE.CylinderGeometry(0.095, 0.095, 0.035, 10), m.dark, 0, y, 0); // collars
  add(new THREE.BoxGeometry(0.17, 0.12, 0.13), m.iron, 0.01, 0.6, 0); // the head
  add(new THREE.SphereGeometry(0.075, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), m.iron, 0, 0.66, 0); // domed top
  for (const sz of [-1, 1]) add(new THREE.BoxGeometry(0.07, 0.09, 0.025), m.dark, 0, 0.67, sz * 0.055); // the pivot lugs
  // the spout: out of the barrel, curving over and down
  add(new THREE.CylinderGeometry(0.032, 0.036, 0.3, 8), m.iron, 0.2, 0.42, 0, 0, 0, Math.PI / 2);
  add(new THREE.SphereGeometry(0.04, 8, 6), m.iron, SPOUT.x - 0.01, 0.4, 0);
  add(new THREE.CylinderGeometry(0.03, 0.022, 0.085, 8), m.iron, SPOUT.x, 0.36, 0);
  add(new THREE.CylinderGeometry(0.026, 0.026, 0.012, 8), m.brass, SPOUT.x, 0.318, 0);
  // the lever: a long arm on a pivot, a wooden grip at the far end, a short tail on the spout side
  const handle = new THREE.Group(); handle.position.set(0, 0.67, 0); g.add(handle);
  add(new THREE.BoxGeometry(0.8, 0.036, 0.03), m.red, -0.37, 0, 0, 0, 0, 0, handle);
  add(new THREE.BoxGeometry(0.14, 0.04, 0.034), m.red, 0.07, 0, 0, 0, 0, 0, handle);
  add(new THREE.CylinderGeometry(0.024, 0.024, 0.15, 8), m.wood, -0.79, 0, 0, Math.PI / 2, 0, 0, handle); // the grip, across the arm
  add(new THREE.CylinderGeometry(0.014, 0.014, 0.05, 6), m.brass, 0, 0, 0, Math.PI / 2, 0, 0, handle); // the pivot pin
  return { group: g, handle };
}

/** A tube from a list of [s, h] points (s metres along `inward`, h along `up`), rebuilt whenever the water level moves. */
function hoseGeometry(pts, inward, up) {
  const v = pts.map(([s, h]) => new THREE.Vector3().addScaledVector(inward, s).addScaledVector(up, h));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(v, false, 'centripetal'), 44, 0.026, 6, false);
}

export function createPumpStation(scene, hf) {
  // --- the real pump + sack + hose ---
  const root = new THREE.Group(); root.visible = false; scene.add(root);
  const pump = buildPump(REAL); root.add(pump.group);
  // the sack: a canvas bladder lying on the wall top under the spout; its size and colour show how full it is
  const sackMat = new THREE.MeshLambertMaterial({ color: CANVAS_DRY.clone(), flatShading: true });
  const sack = new THREE.Group(); sack.position.set(SACK_X, 0, 0); root.add(sack);
  const bag = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), sackMat); sack.add(bag);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.05, 8), sackMat); sack.add(neck);
  const tie = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.008, 4, 8), REAL.dark); tie.rotation.x = Math.PI / 2; sack.add(tie);
  // water coming out of the spout: a stream and a few drops (only in the pulses of the down stroke)
  const seaMat = new THREE.MeshLambertMaterial({ color: SEA, transparent: true, opacity: 0.9 });
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.018, 1, 6), seaMat); stream.visible = false; root.add(stream);
  const DROPS = 6, dropGeo = new THREE.IcosahedronGeometry(0.03, 0), drops = [];
  for (let i = 0; i < DROPS; i++) { const d = new THREE.Mesh(dropGeo, seaMat); d.visible = false; root.add(d); drops.push(d); }
  const hose = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ color: '#3d4a47', flatShading: true }));
  hose.frustumCulled = false; root.add(hose);
  const strainer = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.13, 8), new THREE.MeshLambertMaterial({ color: '#98a3a8', flatShading: true })); root.add(strainer);
  const strainerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 8), REAL.dark); strainer.add(strainerCap); strainerCap.position.y = 0.075;

  // --- the ghost ---
  const ghostMat = new THREE.MeshBasicMaterial({ color: '#7ee08a', transparent: true, opacity: 0.45, depthWrite: false });
  const ghostMats = { iron: ghostMat, dark: ghostMat, red: ghostMat, wood: ghostMat, brass: ghostMat };
  const ghost = new THREE.Group(); ghost.visible = false; scene.add(ghost);
  const gp = buildPump(ghostMats); ghost.add(gp.group); gp.handle.rotation.z = HANDLE_REST;
  const ghostSack = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), ghostMat); ghostSack.position.set(SACK_X, 0.06, 0); ghostSack.scale.set(0.9, 0.35, 0.9); ghost.add(ghostSack);
  ghost.traverse((o) => { if (o.isMesh) o.renderOrder = 4; });
  const GOOD = new THREE.Color('#7ee08a'), BAD = new THREE.Color('#ff6a5a');

  // --- state ---
  let wall = null, placed = null, base = new THREE.Vector3(), up = new THREE.Vector3(), inward = new THREE.Vector3(), reach = 3, groundH = 0.6;
  let hoseLevel = NaN, phase = 0, handleAngle = HANDLE_REST, pumpingNow = false, clock = 0, gush = 0;
  const _x = new THREE.Vector3(), _z = new THREE.Vector3(), _m = new THREE.Matrix4(), _d = { x: 0, y: 0, z: 0 }, _t = new THREE.Vector3();

  /** Put a group on the wall at the pump's spot: up = the planet's up there, +z out of the enclosure, +x along the wall. */
  function frame(g, w, p) {
    pumpDir(w, p, _d);
    const h = pumpFootHeight(hf.groundHeight(_d)); // always on the drawn wall top, also once the inside is filled with sand
    up.set(_d.x, _d.y, _d.z);
    _z.set(w.t1.x * Math.cos(p.n) + w.t2.x * Math.sin(p.n), w.t1.y * Math.cos(p.n) + w.t2.y * Math.sin(p.n), w.t1.z * Math.cos(p.n) + w.t2.z * Math.sin(p.n));
    _z.addScaledVector(up, -_z.dot(up)).normalize();
    _x.crossVectors(up, _z);
    _m.makeBasis(_x, up, _z).setPosition(up.clone().multiplyScalar(R + h));
    g.matrixAutoUpdate = false; g.matrix.copy(_m); g.matrixWorldNeedsUpdate = true;
    return h;
  }
  const _hp = new THREE.Vector3();
  let hoseGround = 0, hoseCheck = 0;
  /** The ground height under the hose's far end (a cheap check for sand thrown under it). */
  function hoseSignature() {
    if (!wall || !placed) return 0;
    const L = Math.hypot(placed.x, placed.y), mid = Math.max(1.2, L * 0.55);
    let sum = 0;
    for (const t of [0.8, mid, Math.max(mid + 0.2, L - 0.1)]) sum += hf.baseGroundHeight(_hp.copy(base).addScaledVector(inward, t).normalize());
    return sum;
  }
  function buildHose() {
    if (!wall || !placed) return;
    const dropM = Math.max(0.35, groundH - (hoseLevel + 0)); // metres from the pump's foot level down to the water
    const L = Math.hypot(placed.x, placed.y);
    // inward = toward the centre of the enclosure along the ground (the pump's foot to the middle)
    inward.set(-(wall.t1.x * placed.x + wall.t2.x * placed.y), -(wall.t1.y * placed.x + wall.t2.y * placed.y), -(wall.t1.z * placed.x + wall.t2.z * placed.y));
    inward.addScaledVector(up, -inward.dot(up)).normalize();
    const mid = Math.max(1.2, L * 0.55);
    const pts = [[0.07, 0.13], [0.3, 0.24], [0.52, 0.2], [0.64, -0.08 - dropM * 0.25], [0.78, -dropM * 0.7], [1.0, -dropM + 0.05], [mid, -dropM + 0.02], [Math.max(mid + 0.2, L - 0.1), -dropM - 0.03]];
    // never through the sand: where the inside is filled (or the floor is higher than the water), the hose lies on top of it
    for (let i = 3; i < pts.length; i++) {
      const q = _hp.copy(base).addScaledVector(inward, pts[i][0]).normalize();
      const surf = hf.baseGroundHeight(q) - groundH + 0.03; // the ground there, relative to the pump's foot
      if (pts[i][1] < surf) pts[i][1] = surf;
    }
    hoseGround = hoseSignature();
    hose.geometry.dispose();
    hose.geometry = hoseGeometry(pts, inward, up);
    // the strainer on the end, lying along the last stretch of hose and half under the surface
    const e = pts[pts.length - 1];
    strainer.position.copy(inward).multiplyScalar(e[0]).addScaledVector(up, e[1] - 0.01);
    strainer.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), inward);
    // everything in `root` is in the pump frame's parent (the world): the hose is world-oriented, placed at the foot
    hose.position.copy(base); strainer.position.add(base);
  }
  function setPlaced(w, p) {
    wall = w; placed = p && w ? p : null;
    root.visible = !!placed;
    if (!placed) return;
    groundH = frame(frameHolder, w, p);
    base.setFromMatrixPosition(frameHolder.matrix);
    hoseLevel = NaN; // rebuild the hose
  }
  // the pump, sack, stream and drops live in `frameHolder` (the pump frame); the hose and strainer live in the world
  const frameHolder = new THREE.Group(); root.add(frameHolder);
  frameHolder.add(pump.group, sack, stream, drops[0], drops[1], drops[2], drops[3], drops[4], drops[5]);

  return {
    setPlaced,
    /** Show the placement ghost at `spot` (from pumpSpot; green when spot.valid), or hide it with null. */
    setGhost(w, spot) {
      ghost.visible = !!(w && spot);
      if (!ghost.visible) return;
      ghostMat.color.copy(spot.valid ? GOOD : BAD);
      frame(ghost, w, spot);
    },
    /** Every frame: wall (for the water level), how full the sack is (sips), whether the handle is being worked. */
    update(dt, { w, sackSips = 0, pumping = false }) {
      if (!placed || !w) { pumpingNow = false; return; }
      clock += dt;
      if (pumping) phase += dt * Math.PI * 2 * STROKE_HZ;
      pumpingNow = pumping;
      const target = pumping ? HANDLE_MID + HANDLE_AMP * Math.sin(phase) : HANDLE_REST;
      handleAngle += (target - handleAngle) * Math.min(1, dt * (pumping ? 30 : 8));
      pump.handle.rotation.z = handleAngle;
      // water gushes on the down stroke (the arm end goes down while cos(phase) > 0)
      const push = pumping ? Math.max(0, Math.cos(phase)) : 0;
      gush += (push - gush) * Math.min(1, dt * 30);
      const f = Math.max(0, Math.min(1, sackSips / PUMP_TANK));
      const pulse = pumping ? 0.03 * Math.sin(phase * 2) : 0;
      const sx = 0.55 + 0.5 * f + pulse, sy = 0.16 + 0.86 * f + pulse * 0.5;
      bag.scale.set(sx, sy, sx); bag.position.y = 0.2 * sy - 0.012;
      neck.position.y = 0.4 * sy - 0.02; tie.position.y = neck.position.y + 0.02;
      sackMat.color.copy(CANVAS_DRY).lerp(CANVAS_WET, f * 0.9);
      const top = 0.4 * sy + 0.04;
      stream.visible = gush > 0.08 && f < 1 - 1e-6;
      if (stream.visible) {
        const hgt = Math.max(0.02, SPOUT.y - top - 0.02);
        stream.scale.set(0.6 + 0.8 * gush, hgt, 0.6 + 0.8 * gush); stream.position.set(SPOUT.x, SPOUT.y - 0.02 - hgt / 2, 0);
      }
      for (let i = 0; i < DROPS; i++) {
        const d = drops[i], k = (clock * 2.6 + i / DROPS) % 1;
        d.visible = stream.visible && gush > 0.3;
        if (d.visible) d.position.set(SPOUT.x + Math.sin(i * 2.1 + clock * 9) * 0.03 * k, top + 0.01 + Math.sin(k * Math.PI) * 0.07, Math.cos(i * 2.1) * 0.05 * k);
      }
      // the hose follows the inner water level
      const lv = visualLevel(w);
      if (!(Math.abs(lv - hoseLevel) < 0.003)) { hoseLevel = lv; buildHose(); }
      else if ((hoseCheck += dt) > 0.5) { hoseCheck = 0; if (Math.abs(hoseSignature() - hoseGround) > 0.01) buildHose(); } // sand thrown under it
    },
    /** For the first-person hand: is the handle being worked, and where in the stroke (-1 = top .. 1 = bottom). */
    stroke() { return { on: pumpingNow, lever: Math.sin(phase) }; },
    /** The pump's foot in world coordinates (null when not placed). */
    position(out) { return placed ? out.copy(base) : null; },
  };
}
