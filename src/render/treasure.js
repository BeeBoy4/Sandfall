// Finds lying on the drained seabed (design §7.19): each is its little model, turning slowly and bobbing a few cm, with a soft
// star-shaped glint that blinks now and then so you can spot it (one additive sprite, no lights). In admin mode (key 2) every find
// also gets a soft round glow, coloured by its rarity tier (TREASURE.tiers), that shows through the terrain and walls.
import * as THREE from 'three';
import { kindOf, findPoint } from '../game/treasure.js';
import { TREASURE } from '../config.js';
import { buildModel } from './treasureModels.js';

const GLOW_SIZE = 1.5; // metres across (it pulses a little around this)
const SHOW_DIST = 90; // finds further away than this aren't drawn (the glows always are)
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
let glowTex = null;
function glowTexture() { // a soft white disc: bright in the middle, fading smoothly to nothing (tinted per tier by the material colour)
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), grd = g.createRadialGradient(64, 64, 0, 64, 64, 62);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.25, 'rgba(255,255,255,.75)'); grd.addColorStop(0.6, 'rgba(255,255,255,.25)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  return (glowTex = new THREE.CanvasTexture(c));
}

export function createTreasureView(scene, hf) {
  const root = new THREE.Group();
  scene.add(root);
  const items = new Map(); // find id -> { find, g, model, glint, glow, phase }
  const glintMat = new THREE.SpriteMaterial({ map: starTexture(), color: '#fff6c8', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const glowMats = {}; // one material per tier colour
  const glowMat = (tier) => glowMats[tier] || (glowMats[tier] = new THREE.SpriteMaterial({ map: glowTexture(), color: TREASURE.tiers[tier]?.color || '#ffffff', transparent: true, opacity: 0.55,
    blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, fog: false }));
  let glowsOn = false, clock = 0;
  const p = { x: 0, y: 0, z: 0 }, up = new THREE.Vector3();

  function makeGlow(kind) {
    const glow = new THREE.Sprite(glowMat(kindOf(kind).rarity));
    glow.position.y = 0.12; glow.renderOrder = 20; glow.scale.setScalar(GLOW_SIZE);
    return glow;
  }
  function add(f) {
    const g = new THREE.Group(), model = buildModel(f.kind);
    model.rotation.y = (f.id.length * 1.7 + f.dir[0] * 977) % 6.28;
    const glint = new THREE.Sprite(glintMat);
    glint.position.set(0.06, 0.17, 0.05); glint.scale.setScalar(0.01);
    g.add(model, glint);
    root.add(g);
    const it = { find: f, g, model, glint, glow: null, phase: (f.dir[1] * 5000 + f.dir[2] * 3000) % 6.28, spin: model.rotation.y };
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
    setGlows(on) { glowsOn = on; },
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
        if (glowsOn && !it.glow) { it.glow = makeGlow(it.find.kind); it.g.add(it.glow); }
        if (it.glow) {
          it.glow.visible = glowsOn;
          if (glowsOn) it.glow.scale.setScalar(GLOW_SIZE * (1 + Math.sin(clock * 2.2 + it.phase) * 0.12)); // a gentle pulse
        }
      }
    },
  };
}
