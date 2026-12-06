// Finds lying on the drained seabed (design §7.19): each is its little model, turning slowly and bobbing a few cm, with a soft
// star-shaped glint that blinks now and then so you can spot it (one additive sprite, no lights). In admin mode (key 2) every find
// also gets a tall bright beacon and a label that show through the terrain.
import * as THREE from 'three';
import { kindOf, findPoint, KIND_IDS } from '../game/treasure.js';
import { buildModel } from './treasureModels.js';

const RARITY_COLOR = { common: '#8fe3ff', uncommon: '#7dff9a', rare: '#ffd24a', 'very rare': '#ff6bd6' };
const KIND_ORDER = KIND_IDS;
const SHOW_DIST = 90; // finds further away than this aren't drawn (the beacons always are)
const Y = new THREE.Vector3(0, 1, 0);

let starTex = null;
function starTexture() {
  if (starTex) return starTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), grd = g.createRadialGradient(32, 32, 0, 32, 32, 30);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.18, 'rgba(255,244,190,.85)'); grd.addColorStop(1, 'rgba(255,230,140,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  g.fillStyle = 'rgba(255,255,255,.95)';
  g.beginPath(); g.moveTo(32, 2); g.lineTo(36, 28); g.lineTo(62, 32); g.lineTo(36, 36); g.lineTo(32, 62); g.lineTo(28, 36); g.lineTo(2, 32); g.lineTo(28, 28); g.closePath(); g.fill();
  return (starTex = new THREE.CanvasTexture(c));
}
const labelTex = {};
function labelTexture(text, color) {
  const key = text + color;
  if (labelTex[key]) return labelTex[key];
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(15,25,35,.72)'; g.beginPath(); g.roundRect(4, 8, 248, 48, 22); g.fill();
  g.strokeStyle = color; g.lineWidth = 3; g.stroke();
  g.fillStyle = '#fff'; g.font = '600 26px "Trebuchet MS", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 33);
  return (labelTex[key] = new THREE.CanvasTexture(c));
}

export function createTreasureView(scene, hf) {
  const root = new THREE.Group();
  scene.add(root);
  const items = new Map(); // find id -> { find, g, model, glint, beacon, phase }
  const glintMat = new THREE.SpriteMaterial({ map: starTexture(), color: '#fff6c8', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const beamGeo = new THREE.CylinderGeometry(0.035, 0.035, 16, 6, 1, true).translate(0, 8, 0);
  const diamondGeo = new THREE.OctahedronGeometry(0.22, 0);
  let beaconsOn = false, clock = 0;
  const p = { x: 0, y: 0, z: 0 }, up = new THREE.Vector3();

  function makeBeacon(kind) {
    const k = kindOf(kind), color = RARITY_COLOR[k.rarity] || '#ffffff';
    const g = new THREE.Group();
    const mat = (o) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide });
    const beam = new THREE.Mesh(beamGeo, mat(0.8)), dia = new THREE.Mesh(diamondGeo, mat(1)); dia.position.y = 0.5;
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture(k.name, color), depthTest: false, depthWrite: false, fog: false }));
    label.scale.set(2.8, 0.7, 1); label.position.y = 2.6 + KIND_ORDER.indexOf(kind) * 0.45; // staggered so neighbours' labels don't overlap
    beam.renderOrder = dia.renderOrder = 20; label.renderOrder = 21;
    g.add(beam, dia, label); g.userData.dia = dia;
    return g;
  }
  function add(f) {
    const g = new THREE.Group(), model = buildModel(f.kind);
    model.rotation.y = (f.id.length * 1.7 + f.dir[0] * 977) % 6.28;
    const glint = new THREE.Sprite(glintMat);
    glint.position.set(0.06, 0.17, 0.05); glint.scale.setScalar(0.01);
    g.add(model, glint);
    root.add(g);
    const it = { find: f, g, model, glint, beacon: null, phase: (f.dir[1] * 5000 + f.dir[2] * 3000) % 6.28, spin: model.rotation.y };
    items.set(f.id, it);
    return it;
  }
  function remove(it) { root.remove(it.g); items.delete(it.find.id); }

  return {
    /** Make the drawn finds match the list. */
    sync(finds) {
      const ids = new Set(finds.map((f) => f.id));
      for (const [id, it] of items) if (!ids.has(id)) remove(it);
      for (const f of finds) if (!items.has(f.id)) add(f);
    },
    setBeacons(on) { beaconsOn = on; },
    get count() { return items.size; },
    update(dt, cam) {
      clock += dt;
      for (const it of items.values()) {
        findPoint(it.find, hf, p);
        it.g.position.set(p.x, p.y, p.z);
        it.g.quaternion.setFromUnitVectors(Y, up.set(it.find.dir[0], it.find.dir[1], it.find.dir[2]));
        const dist = cam.position.distanceTo(it.g.position);
        const near = dist < SHOW_DIST;
        it.model.visible = it.glint.visible = near;
        if (near) {
          it.model.position.y = 0.012 + Math.sin(clock * 1.4 + it.phase) * 0.012; // a gentle bob
          it.model.rotation.y = it.spin + clock * 0.35;
          // the glint blinks: about a third of the time it is a star that swells and fades
          const s = Math.max(0, Math.sin(clock * 1.3 + it.phase * 3));
          it.glint.scale.setScalar((0.04 + s * s * s * 0.26) * Math.min(2.6, 0.8 + dist * 0.1)); // bigger from far away so it can be spotted
        }
        const wantBeacon = beaconsOn;
        if (wantBeacon && !it.beacon) { it.beacon = makeBeacon(it.find.kind); it.g.add(it.beacon); }
        if (it.beacon) {
          it.beacon.visible = wantBeacon;
          if (wantBeacon) it.beacon.userData.dia.rotation.y = clock * 1.5;
        }
      }
    },
  };
}
