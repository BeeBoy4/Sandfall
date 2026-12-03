import * as THREE from 'three';
import { Heightfield } from './world/heightfield.js';
import { TerrainChunks } from './render/terrainChunks.js';
import { createScenery } from './render/scenery.js';
import { PLANET_RADIUS, MAX_DT } from './config.js';

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 1500);
createScenery(scene);

const heightfield = new Heightfield();
const terrain = new TerrainChunks(scene, heightfield);

// Temporary debug camera (replaced by the player in Task 4).
camera.position.set(0, PLANET_RADIUS + 60, 90);
camera.lookAt(0, PLANET_RADIUS, 0);

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

let last = performance.now(), fpsAcc = 0, fpsN = 0;
window.__stats = { fps: 0, drawCalls: 0, chunksVisible: 0 };
function frame(now) {
  const dt = Math.min((now - last) / 1000, MAX_DT);
  last = now;
  terrain.update(camera);
  renderer.render(scene, camera);
  fpsAcc += dt; fpsN++;
  if (fpsAcc > 0.5) { window.__stats.fps = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; }
  window.__stats.drawCalls = renderer.info.render.calls;
  window.__stats.chunksVisible = terrain.stats().visible;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
