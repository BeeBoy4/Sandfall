// The hand pump's hose and intake, drawn in the world: a translucent grey-white flexible hose with red cuffs runs from
// the nozzle in your hand (bottom right of the screen) to a short metal intake pipe with a red collar that dips into the
// water you aim at (or hangs in front of you when nothing is aimed). While pumping, bright blue blobs run up the hose
// and white specks swirl at the intake. The tube is rebuilt in place every frame from one small CatmullRom curve
// (no allocation per frame).
import * as THREE from 'three';

const N = 28, SIDES = 8; // hose segments, sides round
const HOSE_R = 0.045, WATER_R = 0.029, PIPE_TOP = 0.38; // metres; PIPE_TOP: height of the intake pipe's hose end above the water
const CUFF_FIRST = 0.3, CUFF_EVERY = 0.38, CUFF_MAX = 14; // red rings: first one this far from the nozzle (metres along the hose), then one every so often
const SWIRL = 18, HOPS = 8;
const Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

function flowTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 8;
  const x = c.getContext('2d');
  x.fillStyle = 'rgba(90,170,225,0.28)'; x.fillRect(0, 0, 128, 8);
  for (const cx of [20, 84]) {
    const g = x.createRadialGradient(cx, 4, 0, cx, 4, 24); g.addColorStop(0, 'rgba(190,235,255,1)'); g.addColorStop(0.35, 'rgba(70,170,240,0.95)'); g.addColorStop(1, 'rgba(60,150,230,0)');
    x.fillStyle = g; x.save(); x.translate(cx, 4); x.scale(1, 0.34); x.translate(-cx, -4); x.fillRect(cx - 26, -30, 52, 70); x.restore();
    x.fillStyle = g; x.fillRect(cx - 24, 0, 48, 8);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A tube whose vertices are rewritten each frame: N+1 rings of SIDES vertices. */
function tubeGeometry() {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array((N + 1) * SIDES * 3), nor = new Float32Array((N + 1) * SIDES * 3), uv = new Float32Array((N + 1) * SIDES * 2);
  const idx = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < SIDES; j++) {
    const a = i * SIDES + j, b = i * SIDES + (j + 1) % SIDES, c = (i + 1) * SIDES + j, d = (i + 1) * SIDES + (j + 1) % SIDES;
    idx.push(a, c, b, b, c, d);
  }
  for (let i = 0; i <= N; i++) for (let j = 0; j < SIDES; j++) { uv[(i * SIDES + j) * 2] = i / N; uv[(i * SIDES + j) * 2 + 1] = j / SIDES; }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

export function createPumpView(scene, camera) {
  const group = new THREE.Group(); group.visible = false; scene.add(group);
  // --- the hose: outer translucent skin, inner water (only while pumping), red cuffs ---
  const outerGeo = tubeGeometry(), innerGeo = tubeGeometry();
  const skin = new THREE.MeshLambertMaterial({ color: '#e4eaec', transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide });
  const tex = flowTexture();
  const waterMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const outer = new THREE.Mesh(outerGeo, skin), inner = new THREE.Mesh(innerGeo, waterMat);
  outer.frustumCulled = inner.frustumCulled = false; outer.renderOrder = 6; inner.renderOrder = 5; inner.visible = false;
  group.add(inner, outer);
  const cuffMat = new THREE.MeshLambertMaterial({ color: '#d93a2f', flatShading: true });
  const cuffs = new THREE.InstancedMesh(new THREE.TorusGeometry(HOSE_R * 1.1, 0.012, 5, 10), cuffMat, CUFF_MAX);
  cuffs.frustumCulled = false; group.add(cuffs);
  // --- the intake pipe: metal tube with a red collar, standing on the water (root's local +y is up, y = 0 the surface) ---
  const root = new THREE.Group(); group.add(root);
  const metal = new THREE.MeshLambertMaterial({ color: '#c9d1d6', flatShading: true }), dark = new THREE.MeshLambertMaterial({ color: '#4d5a61', flatShading: true });
  const part = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; root.add(m); return m; };
  part(new THREE.CylinderGeometry(0.034, 0.034, 0.5, 9), metal, 0.13);
  part(new THREE.CylinderGeometry(0.054, 0.054, 0.08, 10), cuffMat, 0.3); // the red collar
  part(new THREE.CylinderGeometry(0.04, 0.044, 0.05, 9), dark, 0.355); // hose coupling
  part(new THREE.CylinderGeometry(0.044, 0.034, 0.04, 9), dark, -0.1); // intake mouth
  // --- swirl and splash at the intake ---
  const sPos = new Float32Array((SWIRL + HOPS) * 3);
  const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  const specks = new THREE.Points(sGeo, new THREE.PointsMaterial({ color: '#ffffff', size: 0.055, sizeAttenuation: true, transparent: true, opacity: 0.95, depthWrite: false }));
  specks.frustumCulled = false; specks.renderOrder = 7; specks.visible = false; root.add(specks);
  const ringGeo = new THREE.RingGeometry(0.1, 0.125, 20).rotateX(-Math.PI / 2);
  const ripples = [0, 1].map(() => { const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); m.position.y = 0.02; m.visible = false; m.renderOrder = 7; root.add(m); return m; });

  // --- scratch ---
  const curve = new THREE.CatmullRomCurve3([0, 1, 2, 3, 4].map(() => new THREE.Vector3()), false, 'centripetal');
  const cp = curve.points;
  const pts = Array.from({ length: N + 1 }, () => new THREE.Vector3()), tans = Array.from({ length: N + 1 }, () => new THREE.Vector3());
  const cur = new THREE.Vector3(), tgt = new THREE.Vector3(), u = new THREE.Vector3(), fwd = new THREE.Vector3(), right = new THREE.Vector3(), flat = new THREE.Vector3();
  const cum = new Float32Array(N + 1);
  const nrm = new THREE.Vector3(), bin = new THREE.Vector3(), tmp = new THREE.Vector3(), d0 = new THREE.Vector3(), pe = new THREE.Vector3();
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1);
  let clock = 0, wasShown = false, flow = 0, splashK = 0, pumpK = 0;

  /** Rewrite one tube's vertices from the sampled centreline (parallel-transported frame, so it never twists at the vertical end). */
  function fill(geo, radius, first) {
    const pos = geo.attributes.position.array, nor = geo.attributes.normal.array;
    nrm.copy(right); nrm.addScaledVector(tans[0], -nrm.dot(tans[0])).normalize();
    for (let i = 0; i <= N; i++) {
      if (i > 0) { nrm.addScaledVector(tans[i], -nrm.dot(tans[i])); if (nrm.lengthSq() < 1e-8) nrm.copy(tmp); nrm.normalize(); }
      bin.crossVectors(tans[i], nrm);
      const taper = i === 0 ? 0.85 : 1; // a hair thinner where it meets the nozzle
      for (let j = 0; j < SIDES; j++) {
        const a = (j / SIDES) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), o = (i * SIDES + j) * 3;
        const nx = nrm.x * c + bin.x * s, ny = nrm.y * c + bin.y * s, nz = nrm.z * c + bin.z * s;
        nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz;
        pos[o] = pts[i].x + nx * radius * taper; pos[o + 1] = pts[i].y + ny * radius * taper; pos[o + 2] = pts[i].z + nz * radius * taper;
      }
      tmp.copy(nrm);
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.normal.needsUpdate = true;
  }

  return {
    /** Call once per frame after the camera and the hands have moved.
     *  show: the pump is in your hand. nozzle: {pos, dir} the nozzle tip in the hands' camera space (or null).
     *  aim: the water point {x,y,z} the intake is aimed at, or null (it then hangs in front of you).
     *  pumping: water is being sucked right now. fovK: tan(world fov/2) / tan(hands fov/2). */
    update(dt, { show, nozzle, aim, pumping, fovK }) {
      if (!show || !nozzle) { group.visible = false; wasShown = false; return; }
      group.visible = true;
      clock += dt;
      camera.updateMatrixWorld();
      u.copy(camera.position).normalize();
      fwd.set(0, 0, -1).transformDirection(camera.matrixWorld); right.set(1, 0, 0).transformDirection(camera.matrixWorld);
      flat.copy(fwd).addScaledVector(u, -fwd.dot(u)); if (flat.lengthSq() < 1e-6) flat.copy(right).cross(u); flat.normalize();
      // the nozzle's tip: hands-camera space → the world camera sees the same screen spot (the two cameras differ in field of view)
      const P0 = cp[0].set(nozzle.pos.x * fovK, nozzle.pos.y * fovK, nozzle.pos.z).applyMatrix4(camera.matrixWorld);
      d0.copy(nozzle.dir).transformDirection(camera.matrixWorld);
      // where the intake stands: on the aimed water, or hanging in front of you (swings a little)
      if (aim) tgt.set(aim.x, aim.y, aim.z);
      else tgt.copy(camera.position).addScaledVector(flat, 0.95).addScaledVector(right, 0.1 + Math.sin(clock * 1.6) * 0.035).addScaledVector(u, -1.45);
      if (!wasShown) { cur.copy(tgt); wasShown = true; }
      else cur.lerp(tgt, 1 - Math.exp(-dt * (aim ? 16 : 7)));
      u.copy(cur).normalize();
      root.position.copy(cur); root.quaternion.setFromUnitVectors(Y, u);
      pe.copy(cur).addScaledVector(u, PIPE_TOP);
      // the hose: out of the nozzle, a sagging middle, and down onto the intake pipe from above
      pumpK += ((pumping ? 1 : 0) - pumpK) * Math.min(1, dt * 6);
      cp[1].copy(P0).addScaledVector(d0, 0.16).addScaledVector(u, -0.16); // it leaves the nozzle and drops under its own weight
      cp[3].copy(pe).addScaledVector(u, 0.32); cp[4].copy(pe);
      const span = cp[1].distanceTo(cp[3]);
      cp[2].addVectors(cp[1], cp[3]).multiplyScalar(0.5).addScaledVector(u, -(0.1 + 0.16 * span));
      const w = 0.03 * pumpK;
      cp[2].addScaledVector(right, Math.sin(clock * 9.5) * w).addScaledVector(u, Math.sin(clock * 13.1 + 1) * w * 0.8);
      cp[1].addScaledVector(right, Math.sin(clock * 11 + 2) * w * 0.4);
      let len = 0;
      for (let i = 0; i <= N; i++) { curve.getPoint(i / N, pts[i]); if (i) len += pts[i].distanceTo(pts[i - 1]); cum[i] = len; }
      for (let i = 0; i <= N; i++) tans[i].subVectors(pts[Math.min(N, i + 1)], pts[Math.max(0, i - 1)]).normalize();
      tmp.copy(right);
      fill(outerGeo, HOSE_R); fill(innerGeo, WATER_R);
      // red cuffs along it
      let nc = 0, ci = 0;
      for (let sd = CUFF_FIRST; sd < len - 0.12 && nc < CUFF_MAX; sd += CUFF_EVERY) {
        while (ci < N && cum[ci] < sd) ci++;
        _q.setFromUnitVectors(Z, tans[ci]); cuffs.setMatrixAt(nc++, _m.compose(pts[ci], _q, _s));
      }
      cuffs.count = nc; cuffs.instanceMatrix.needsUpdate = true;
      // water running up the hose (nozzle end is u = 0, so the blobs travel toward smaller u)
      inner.visible = pumpK > 0.02;
      if (inner.visible) {
        flow += dt * 2.4; tex.repeat.x = Math.max(1, len / 0.5); tex.offset.x = flow; waterMat.opacity = Math.min(1, pumpK * 1.4);
      }
      // swirl and ripples on the water
      splashK += (((aim && pumping) ? 1 : 0) - splashK) * Math.min(1, dt * 8);
      specks.visible = splashK > 0.03;
      ripples.forEach((r) => { r.visible = specks.visible; });
      if (specks.visible) {
        for (let k = 0; k < SWIRL; k++) {
          const ph = (clock * 0.9 + k / SWIRL) % 1, rr = 0.07 + 0.4 * (1 - ph), a = k * 2.4 + clock * (2.5 + 7 * (1 - rr));
          sPos[k * 3] = Math.cos(a) * rr; sPos[k * 3 + 1] = 0.02 + 0.03 * Math.sin(ph * 6.3 + k); sPos[k * 3 + 2] = Math.sin(a) * rr;
        }
        for (let k = 0; k < HOPS; k++) {
          const ph = (clock * 1.7 + k * 0.37) % 1, a = k * 2.1 + Math.floor(clock * 1.7 + k * 0.37) * 1.3, rr = 0.1 + 0.2 * ((k * 0.61) % 1) + 0.15 * ph;
          const o = (SWIRL + k) * 3;
          sPos[o] = Math.cos(a) * rr; sPos[o + 1] = 0.02 + 0.3 * 4 * ph * (1 - ph) * (0.6 + 0.4 * ((k * 0.43) % 1)); sPos[o + 2] = Math.sin(a) * rr;
        }
        sGeo.attributes.position.needsUpdate = true;
        specks.material.opacity = 0.95 * splashK;
        ripples.forEach((r, k) => { const ph = (clock * 0.9 + k * 0.5) % 1; r.scale.setScalar(0.7 + 3 * ph); r.material.opacity = 0.7 * (1 - ph) * splashK; });
      }
    },
  };
}
