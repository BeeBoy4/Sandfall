import * as THREE from 'three';
import { Heightfield } from './world/heightfield.js';
import { TerrainChunks } from './render/terrainChunks.js';
import { createScenery } from './render/scenery.js';
import { MAX_DT } from './config.js';
import { spawnState, stepPlayer, cameraFromPlayer } from './player/controller.js';
import { createInput } from './player/input.js';
import { newSandState, tickPile, scoop, throwTarget, throwSand, distanceToHourglass } from './game/sand.js';
import { createHourglass } from './render/hourglass.js';
import { createProps } from './render/props.js';
import { createThrowFx } from './render/throwFx.js';
import { PLANET_RADIUS, SCOOP_RANGE, WATER_MAX, THROW_RADIUS } from './config.js';
import { newSurvival, survivalContext, tickSurvival, slurp, usePond, nearPond, respawn } from './game/survival.js';
import { createHud } from './ui/hud.js';
import { createHotbar } from './ui/hotbar.js';
import { createHands } from './render/hands.js';
import { newInventory, selectSlot, cycleSlot, held, actionBlock } from './game/inventory.js';
import { createAdminOverlay } from './render/adminOverlay.js';
import { createAdminPanel } from './ui/adminPanel.js';
import { classifyPoint } from './game/admin.js';
import { createMenu } from './ui/menu.js';
import { createWorkbench } from './render/workbench.js';
import { createSkillTree } from './ui/skillTree.js';
import { newUpgrades, statsFor, buy, deposit, carryLimit } from './game/upgrades.js';
import { WORKBENCH_DIR, groundDistance } from './world/landmarks.js';
import { saveGame, loadGame, hasSave, clearSave } from './game/save.js';
import { AUTOSAVE_SECONDS, ISLAND_ANGLE, BEACH_HEIGHT, SAVE_KEY } from './config.js';
import { CELL_COUNT, cellToDir } from './world/cubeSphere.js';
import { angleFromPole } from './world/seabed.js';

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 1500);
createScenery(scene);

const heightfield = new Heightfield();
const terrain = new TerrainChunks(scene, heightfield);

const input = createInput(canvas);
const player = spawnState(heightfield);
const sand = newSandState();
const hourglass = createHourglass(scene, heightfield.groundHeight({ x: 0, y: 1, z: 0 }));
createProps(scene, heightfield);
const throwFx = createThrowFx(scene);
const surv = newSurvival();
const hud = createHud();
const hotbar = createHotbar();
const hands = createHands();
const inv = newInventory();
// Short message when something is refused (e.g. switching to the mug with sand in your hand).
let flashText = '', flashTimer = 0;
const REFUSE = {
  handFull: 'Your hand is full — throw the sand first',
  locked: 'Make a sand tool at the workbench first',
  needHands: 'Put the mug away first (1)',
  needMug: 'Take out your mug (2)',
};
function refuse(reason) { flashText = REFUSE[reason] || ''; flashTimer = 1.8; hotbar.shake(); }
let faintTimer = 0;
const adminOverlay = createAdminOverlay(scene, heightfield);
const adminPanel = createAdminPanel();
let adminOn = false;
// Ring showing where thrown sand will land.
const marker = new THREE.Mesh(new THREE.RingGeometry(THROW_RADIUS * 0.75, THROW_RADIUS, 32), new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
marker.renderOrder = 2;
scene.add(marker);
const _Y = new THREE.Vector3(0, 0, 1);

// --- workbench and upgrades ---
const BENCH_RANGE = 2.6; // metres from the bench's centre where E opens it
const upgrades = newUpgrades();
let stats = statsFor(upgrades);
/** Recompute the upgraded numbers and push them to the parts of the game that use them. */
function applyStats() {
  stats = statsFor(upgrades);
  heightfield.wadeDist = stats.wadeDist;
  inv.tool = stats.tool; hands.setTool(stats.tool);
  hands.setLook({ glove: stats.glove, carry: stats.carryLook, mug: stats.mugLook }); // what you bought shows on you
  if (!inv.tool && held(inv) === 'tool') { inv.slot = 0; hands.setHeld('hands'); }
}
applyStats();
/** [sand per throw, spread radius] for what's in your hand: the tool in slot 3, or your (gloved) hands. */
const throwPower = () => (held(inv) === 'tool' ? [stats.toolAmount, stats.toolRadius] : [stats.handAmount, stats.handRadius]);
const workbench = createWorkbench(scene, heightfield);
let benchOpen = false;
const skillTree = createSkillTree({
  onBuy(id) {
    const r = buy(upgrades, id);
    if (r.ok) { applyStats(); save(); }
    skillTree.result(r, id);
  },
  onClose: () => closeBench(),
});
function openBench() {
  benchOpen = true; skillTree.show(upgrades);
  if (document.pointerLockElement) document.exitPointerLock(); // free the cursor to click upgrades
}
function closeBench() {
  benchOpen = false; skillTree.hide(); input.requestLock(); // relocks when closed by a click; after E the game asks for a click
}

// --- menu, pause, saving ---
const params = new URLSearchParams(location.search);
let playing = params.has('autoplay'); // test scripts skip the menu
let resetting = false, saveTimer = 0;
const game = { heightfield, player, sand, surv, upgrades };
if (params.has('debugFill')) {
  // Performance test: turn a wide ring of sea around the island into land.
  resetting = true; // never save this debug world
  const d = { x: 0, y: 0, z: 0 }, list = [];
  for (let i = 0; i < CELL_COUNT; i++) {
    const a = angleFromPole(cellToDir(i, d));
    if (a > ISLAND_ANGLE && a < 0.25 && heightfield.seabed(i) < 0) { heightfield.setHeight(i, BEACH_HEIGHT, true); list.push(i); }
  }
  heightfield.emit(list);
}
// Only save once a game is actually running (Continue / New game pressed). Saving from the title menu would write
// the fresh, not-yet-loaded world over the player's real save (e.g. reloading the page at the menu).
let gameStarted = playing;
const save = () => { if (gameStarted && !resetting) saveGame(game); };
function applyLoaded(l) {
  player.pos.copy(l.player.pos); player.forward.copy(l.player.forward); player.pitch = l.player.pitch;
  Object.assign(sand, l.sand); Object.assign(surv, l.surv); Object.assign(upgrades, l.upgrades);
  applyStats();
  sand.carried = Math.min(sand.carried, carryLimit(stats, held(inv))); // older saves allowed more
  surv.mugSips = Math.min(surv.mugSips, stats.mugSips);
}
const menu = createMenu({
  hasSave,
  onContinue() {
    const l = loadGame(heightfield);
    if (l) applyLoaded(l);
    else {
      // Couldn't read the save: keep a copy before the fresh game overwrites it.
      try { localStorage.setItem(SAVE_KEY + '.backup', localStorage.getItem(SAVE_KEY)); } catch { /* storage unavailable */ }
      alert('Your save could not be loaded, so a new game starts. A backup copy of the old save was kept.');
    }
    start();
  },
  onNew() {
    if (hasSave()) { resetting = true; clearSave(); location.reload(); return; }
    start();
  },
  onResume: () => start(),
  onMainMenu: () => save(), // the world stays in memory; Continue reloads it from the save
});
let pausedAt = 0;
function start() { gameStarted = true; menu.hide(); input.requestLock(); playing = true; input.keysWithoutLock = true; }
function pause() {
  playing = false; input.keysWithoutLock = false; pausedAt = performance.now(); save(); menu.show();
  if (document.pointerLockElement) document.exitPointerLock(); // free the cursor for the menu
}
input.onLockChange((locked) => { if (!locked && playing && !benchOpen) pause(); });
// Esc in the pause menu continues. The browser won't re-capture the mouse from a key press,
// so the game runs with the keyboard and asks for a click to look around.
// (Ignore an Esc right after pausing: some browsers also deliver the Esc that released the mouse.)
input.onEscape(() => {
  if (performance.now() - pausedAt < 400) return;
  if (benchOpen) { closeBench(); return; }
  if (menu.paused) start(); else if (playing) pause();
});
if (playing) menu.hide();
canvas.addEventListener('click', () => { if (!input.locked && playing) input.requestLock(); });
addEventListener('beforeunload', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
let readySent = false;
function signalReady() { if (!readySent) { readySent = true; window.__sandfallReady?.(); } } // hides the loading screen
const _view = new THREE.Vector3();
let slurpTimer = 0;
window.__debug = { player, heightfield, sand, surv, upgrades, autoWalk: false, queue: [] }; // queue: scripted inputs for test scripts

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
  hands.resize(w / h);
}
addEventListener('resize', resize);
resize();

// World first, then the first-person hands in their own scene on top (depth cleared so they never clip).
renderer.info.autoReset = false;
function renderAll(withHands) {
  renderer.info.reset();
  renderer.render(scene, camera);
  if (!withHands) return;
  renderer.autoClear = false;
  renderer.clearDepth();
  renderer.render(hands.scene, hands.camera);
  renderer.autoClear = true;
}

let last = performance.now(), fpsAcc = 0, fpsN = 0;
window.__stats = { fps: 0, drawCalls: 0, chunksVisible: 0 };
function frame(now) {
  const dt = Math.min((now - last) / 1000, MAX_DT);
  last = now;
  const inp = input.sample();
  if (window.__debug.queue.length) Object.assign(inp, window.__debug.queue.shift());
  if (window.__debug.autoWalk) { inp.moveZ = 1; inp.sprint = true; inp.lookDX = 0.08 * dt; }
  hud.setVisible(playing);
  if (inp.admin) { adminOn = !adminOn; adminOverlay.setVisible(adminOn); adminPanel.setVisible(adminOn); }
  if (adminOn) {
    adminOverlay.update(dt, player.pos);
    const cell = heightfield.cellAt(player.pos);
    adminPanel.update({ pos: player.pos, ground: heightfield.groundHeight(player.pos), grounded: player.grounded, cell,
      cellHeight: heightfield.height(cell), cls: classifyPoint(heightfield, player.pos), pile: sand.pile, pileRate: stats.pileRate,
      carried: sand.carried, water: surv.water, fps: window.__stats.fps });
  }
  hotbar.setVisible(playing);
  workbench.update(upgrades.bank);
  if (!playing) {
    hourglass.update(dt, sand.pile, upgrades.levels.crack); terrain.update(camera);
    if (!menu.title) renderAll(false); // the title menu's picture covers the canvas completely
    signalReady(); requestAnimationFrame(frame); return;
  }
  if (benchOpen) {
    // At the workbench: the world keeps going (the pile grows) but you don't move and don't get thirsty.
    tickPile(sand, dt, stats.pileRate);
    if (inp.interact) closeBench();
    hourglass.update(dt, sand.pile, upgrades.levels.crack); terrain.update(camera); renderAll(false);
    signalReady(); requestAnimationFrame(frame); return;
  }
  saveTimer += dt;
  if (saveTimer > AUTOSAVE_SECONDS) { saveTimer = 0; save(); }
  tickPile(sand, dt, stats.pileRate);
  if (surv.passedOut) {
    // Fade out, then wake up at home.
    hud.setFaint(true);
    faintTimer += dt;
    if (faintTimer > 2) { respawn({ player, sand, surv, heightfield }); surv.mugSips = stats.mugSips; faintTimer = 0; hud.setFaint(false); }
  } else {
    stepPlayer(player, inp, dt, heightfield);
    const nearGlass = distanceToHourglass(player.pos) <= SCOOP_RANGE, atPond = nearPond(player.pos);
    const nearBench = groundDistance(player.pos, WORKBENCH_DIR) <= BENCH_RANGE;
    // switch what's in hand (1/2/3, mouse wheel)
    if (inp.slot >= 0 || inp.slotDelta) {
      const r = inp.slot >= 0 ? selectSlot(inv, inp.slot, sand) : cycleSlot(inv, inp.slotDelta, sand);
      if (!r.ok) refuse(r.reason);
      hands.setHeld(held(inv));
    }
    if (inp.interact) {
      if (nearBench) openBench();
      else if (nearGlass) {
        const b = actionBlock(inv, 'scoop');
        if (b) refuse(b);
        else { const before = sand.carried; scoop(sand, player.pos, carryLimit(stats, held(inv))); if (sand.carried > before) hands.scoopSand(); }
      } else if (atPond) {
        const b = actionBlock(inv, 'fillMug');
        if (b) refuse(b);
        else { usePond(surv, player.pos, stats.mugSips); hands.scoopWater(); }
      }
    }
    // F at the workbench: put the sand you're holding into it
    if (inp.deposit && nearBench) {
      const n = deposit(upgrades, sand);
      flashText = n > 0 ? `+${Math.round(n)} sand in the workbench (${Math.floor(upgrades.bank + 1e-6)} total)` : 'Nothing to put in — bring sand from the hourglass';
      flashTimer = 1.8;
      if (n > 0) { hands.throwFlick(); save(); }
    }
    const ctx = survivalContext(player.pos, heightfield);
    tickSurvival(surv, ctx, dt);

    _view.set(0, 0, -1).applyQuaternion(camera.quaternion);
    const target = throwTarget(camera.position, _view, heightfield);
    // mug: hold the mouse button to drink — the mug stays at your mouth and you take a slurp now and then
    if (held(inv) === 'mug') {
      const thirsty = surv.water < WATER_MAX - 0.5;
      const drinking = !!inp.fireHeld && surv.mugSips > 0 && thirsty;
      hands.setDrinking(drinking);
      if (drinking) {
        slurpTimer -= dt;
        if (slurpTimer <= 0) { slurpTimer = 0.55; if (slurp(surv) > 0) hands.slurp(); }
      } else slurpTimer = 0.35; // first slurp once the mug is up at your mouth
      if (inp.throw && surv.mugSips <= 0) { flashText = 'Your mug is empty — fill it at the pond'; flashTimer = 1.8; }
      else if (inp.throw && !thirsty) { flashText = "You're not thirsty"; flashTimer = 1.4; }
    } else hands.setDrinking(false);
    // click: throw sand (hands or tool)
    if (inp.throw && held(inv) !== 'mug') {
      if (sand.carried > 0) {
        const land = target.clone().multiplyScalar(PLANET_RADIUS + Math.max(0, heightfield.groundHeight(target)));
        const { used } = throwSand(sand, target, heightfield, ...throwPower());
        if (used > 0) { throwFx.launch(camera.position.clone().addScaledVector(_view, 0.6), land); hands.throwFlick(); }
      }
    }
    marker.visible = sand.carried > 0 && held(inv) !== 'mug';
    marker.scale.setScalar(throwPower()[1] / THROW_RADIUS);
    if (marker.visible) {
      marker.position.copy(target).multiplyScalar(PLANET_RADIUS + Math.max(0, heightfield.groundHeight(target)) + 0.08);
      marker.quaternion.setFromUnitVectors(_Y, target);
    }
    const mugOut = held(inv) === 'mug';
    flashTimer -= dt;
    let hintText = '';
    if (!input.locked && playing && !params.has('autoplay')) hintText = 'Click to look around';
    else if (flashTimer > 0) hintText = flashText;
    else if (nearBench) hintText = sand.carried > 0 ? 'F — put your sand in the workbench · E — open it' : 'E — open the workbench';
    else if (nearGlass && sand.carried < carryLimit(stats, held(inv)) && !mugOut) hintText = sand.pile >= 1 ? 'E — scoop sand' : 'The pile is empty — wait for more sand';
    else if (nearGlass && sand.carried < carryLimit(stats, held(inv)) && sand.pile >= 1) hintText = 'Put the mug away (1) to scoop sand';
    else if (atPond && (surv.mugSips < stats.mugSips || surv.water < WATER_MAX - 1)) hintText = mugOut ? 'E — fill your mug and drink' : 'Take out your mug (2) to fill it';
    else if (sand.carried > 0) hintText = 'Click — throw sand into the water';
    else if (surv.water < 25 && surv.mugSips > 0) hintText = mugOut ? 'Hold click — drink from your mug' : 'Thirsty — take out your mug (2)';
    else if (surv.water < 25) hintText = 'You need water! Head to the pond';
    hud.update({ surv, hintText });
    hotbar.update({ slot: inv.slot, carried: sand.carried, mugSips: surv.mugSips, mugMax: stats.mugSips, tool: stats.tool,
      glove: stats.glove, mug: stats.mugLook, carry: stats.carryLook, carryMax: carryLimit(stats, held(inv)) });
  }
  syncCamera();
  hourglass.update(dt, sand.pile, upgrades.levels.crack);
  throwFx.update(dt);
  terrain.update(camera);
  hands.update(dt, { carried: sand.carried, mugSips: surv.mugSips, mugMax: stats.mugSips, toolAmount: stats.toolAmount, carryMax: carryLimit(stats, held(inv)), moving: !!(inp.moveZ || inp.moveX), sprint: !!inp.sprint });
  renderAll(!surv.passedOut);
  signalReady();
  fpsAcc += dt; fpsN++;
  if (fpsAcc > 0.5) { window.__stats.fps = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; }
  window.__stats.drawCalls = renderer.info.render.calls;
  window.__stats.chunksVisible = terrain.stats().visible;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
