// A suction swirl: a turning spiral ring lying on a surface with a few droplets (or sand grains, or oil beads) hopping around it.
// One ring mesh (one shared small canvas texture) and SWIRL.drops small icosahedra per swirl. Nothing is allocated per frame.
import * as THREE from 'three';
import { SWIRL } from '../config.js';

const COLORS = { water: '#cfeffc', sand: '#d9c48d', oil: '#2a2622' };
const Y = new THREE.Vector3(0, 1, 0);
const _q = new THREE.Quaternion(), _spin = new THREE.Quaternion();

/** The fade value 0..1: rises to 1 while `on`, falls to 0 over `fade` seconds when off. Pure. */
export function swirlState(on, prev, dt, fade = SWIRL.fade) {
  const step = fade > 0 ? dt / fade : 1;
  return Math.max(0, Math.min(1, prev + (on ? step : -step)));
}

let spiralTex = null; // the one shared alpha spiral (white on transparent, tinted by the material colour)
function spiralTexture() {
  if (spiralTex || typeof document === 'undefined') return spiralTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); g.translate(64, 64); g.lineCap = 'round'; g.strokeStyle = '#fff';
  for (let arm = 0; arm < 2; arm++) {
    g.beginPath();
    for (let i = 0; i <= 60; i++) {
      const t = i / 60, a = arm * Math.PI + t * Math.PI * 2.4, r = 8 + t * 52;
      g.lineWidth = 2 + t * 6; if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r); else g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.stroke();
  }
  spiralTex = new THREE.CanvasTexture(c);
  return spiralTex;
}

export function createSwirl(parent, { color, kind = 'water' } = {}) {
  const col = new THREE.Color(color || COLORS[kind] || COLORS.water);
  const group = new THREE.Group(); group.visible = false; parent.add(group);
  const ringMat = new THREE.MeshBasicMaterial({ color: col, map: spiralTexture(), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const ringGeo = new THREE.PlaneGeometry(1, 1); ringGeo.rotateX(-Math.PI / 2); // lies in the local xz plane, facing +y
  const ring = new THREE.Mesh(ringGeo, ringMat); ring.renderOrder = 3; ring.scale.setScalar(SWIRL.radius * 2); group.add(ring);
  const dropMat = new THREE.MeshLambertMaterial({ color: col, transparent: true, opacity: 0, depthWrite: false });
  const dropGeo = new THREE.IcosahedronGeometry(kind === 'water' ? 0.022 : 0.016, 0);
  const drops = [];
  for (let i = 0; i < SWIRL.drops; i++) { const d = new THREE.Mesh(dropGeo, dropMat); group.add(d); drops.push(d); }
  let fade = 0, clock = 0, angle = 0;
  return {
    /** Put the swirl at `pos` (on the surface) with its axis along `up`. */
    setAt(pos, up) { group.position.copy(pos); group.quaternion.setFromUnitVectors(Y, up); },
    update(dt, on) {
      fade = swirlState(on, fade, dt);
      group.visible = fade > 0;
      if (!group.visible) return;
      clock += dt; angle += SWIRL.spin * dt;
      const op = fade * 0.85;
      ringMat.opacity = op; dropMat.opacity = op;
      ring.rotation.y = -angle; // around the local up
      ring.scale.setScalar(SWIRL.radius * 2 * (1 + 0.1 * Math.sin(clock * 3.1)));
      for (let i = 0; i < drops.length; i++) {
        const k = (clock * 1.7 + i / drops.length) % 1, a = angle * 1.3 + (i / drops.length) * Math.PI * 2, r = SWIRL.radius * (0.75 - 0.4 * k);
        drops[i].position.set(Math.cos(a) * r, 0.02 + Math.sin(k * Math.PI) * 0.09, Math.sin(a) * r);
      }
    },
    dispose() { parent.remove(group); ringGeo.dispose(); ringMat.dispose(); dropGeo.dispose(); dropMat.dispose(); },
  };
}
