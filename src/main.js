import * as THREE from 'three';
import { Heightfield } from './world/heightfield.js';
import { TerrainChunks } from './render/terrainChunks.js';
import { createScenery } from './render/scenery.js';
import { MAX_DT } from './config.js';
import { spawnState, stepPlayer, cameraFromPlayer } from './player/controller.js';
import { createInput } from './player/input.js';

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 1500);
createScenery(scene);

const heightfield = new Heightfield();
const terrain = new TerrainChunks(scene, heightfield);

const input = createInput(canvas);
canvas.addEventListener('click', () => { if (!input.locked) input.requestLock(); });
const player = spawnState(heightfield);
window.__debug = { player, heightfield, autoWalk: false };

function syncCamera() {
  const c = cameraFromPlayer(player);
  camera.position.copy(c.position);
  camera.quaternion.copy(c.quaternion);
}
syncCamera();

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
  const inp = input.sample();
  if (window.__debug.autoWalk) { inp.moveZ = 1; inp.lookDX = 0.6 * dt; }
  stepPlayer(player, inp, dt, heightfield);
  syncCamera();
  terrain.update(camera);
  renderer.render(scene, camera);
  fpsAcc += dt; fpsN++;
  if (fpsAcc > 0.5) { window.__stats.fps = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; }
  window.__stats.drawCalls = renderer.info.render.calls;
  window.__stats.chunksVisible = terrain.stats().visible;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
