// The water gauge over a placed wall: one camera-facing sprite with a tiny pie chart (water / cap, from 12 o'clock, clockwise).
// The canvas is redrawn only when the rounded percentage changes. When the last water is out it shows a check mark for
// DONE_SECS and then hides. No tutorial text: just the wedge and the percentage.
import * as THREE from 'three';
import { PLANET_RADIUS as R, WALL_TOP } from '../config.js';

export const GAUGE_LIFT = 1.2;   // metres above the wall top
export const DONE_SECS = 1.6;    // how long the check mark stays
const SIZE = 128;

/** Rounded percentage of water left (0..100); any water at all shows at least 1. */
export function gaugePercent(water, cap) {
  if (!(cap > 0) || !(water > 1e-6)) return 0;
  return Math.max(1, Math.min(100, Math.round(100 * water / cap)));
}
/** World size of the sprite for a given distance: 0.7 m near, growing so it stays readable far off (clamped). */
export function gaugeScale(dist) { return Math.max(0.7, Math.min(1.8, dist * 0.07)); }

export function createWallGauge(scene) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true, depthWrite: false, fog: false }));
  sprite.visible = false; sprite.renderOrder = 5; scene.add(sprite);
  let drawn = -1, prevPct = null, done = 0, lastWall = null;

  function draw(pct, check) {
    const c = SIZE / 2, r = SIZE / 2 - 6;
    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.beginPath(); ctx.arc(c, c, r, 0, Math.PI * 2); ctx.fillStyle = 'rgba(8,20,28,0.62)'; ctx.fill();
    if (pct > 0 || check) {
      ctx.beginPath(); ctx.moveTo(c, c);
      ctx.arc(c, c, r - 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (check ? 1 : pct / 100), false); ctx.closePath();
      ctx.fillStyle = check ? '#7fe0a0' : '#3fb6c4'; ctx.fill();
    }
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.arc(c, c, r, 0, Math.PI * 2); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    if (check) {
      ctx.strokeStyle = '#0c2a1c'; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(c - 22, c + 2); ctx.lineTo(c - 6, c + 18); ctx.lineTo(c + 24, c - 16); ctx.stroke();
    } else {
      ctx.font = 'bold 34px sans-serif'; ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.fillStyle = '#fff';
      ctx.strokeText(pct + '%', c, c + 2); ctx.fillText(pct + '%', c, c + 2);
    }
    tex.needsUpdate = true;
  }

  return {
    sprite,
    /** Call every frame: `wall` is heightfield.wall (or null). */
    update(dt, wall, camera) {
      if (!wall) { sprite.visible = false; prevPct = null; done = 0; drawn = -1; lastWall = null; return; }
      if (wall !== lastWall) { lastWall = wall; prevPct = null; done = 0; drawn = -1; }
      const pct = gaugePercent(wall.water, wall.cap);
      if (pct === 0 && prevPct !== null && prevPct > 0) done = DONE_SECS; // the last water just went
      prevPct = pct;
      if (done > 0) done -= dt;
      const check = pct === 0 && done > 0;
      if (pct === 0 && !check) { sprite.visible = false; return; }
      const key = check ? 101 : pct;
      if (key !== drawn) { drawn = key; draw(pct, check); }
      const k = R + WALL_TOP + GAUGE_LIFT;
      sprite.position.set(wall.c.x * k, wall.c.y * k, wall.c.z * k);
      sprite.scale.setScalar(gaugeScale(camera.position.distanceTo(sprite.position)));
      sprite.visible = true;
    },
  };
}
