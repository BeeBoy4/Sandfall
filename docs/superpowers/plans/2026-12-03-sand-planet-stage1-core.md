# Sand Planet — Stage 1 (Core) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A playable first-person browser game on a small round planet: scoop sand from the broken hourglass, throw it into the sea, watch land rise to beach height, walk on it, and survive heat with a mug and pond — saved across sessions.

**Architecture:** Pure, unit-tested logic modules (cube-sphere grid, heightfield, seabed, movement, survival, sand, save, visibility) with thin Three.js rendering and DOM UI layers on top. The planet surface is a cube-sphere grid of cells with a height each; terrain is drawn as chunk meshes that are culled behind the camera (frustum), past the horizon, and drawn at low detail when far.

**Tech Stack:** Vite 5, Three.js 0.160, Vitest 1, plain JavaScript ES modules, Playwright (pre-installed) for screenshot/perf checks.

**Spec:** `docs/superpowers/specs/2026-12-03-sand-planet-design.md`

## Global Constraints

- Desktop browser, keyboard + mouse with pointer lock. No install for the player.
- Bright, simple low-poly look; calm feel.
- Land never rises above **beach height**; the **hourglass is the only sand source** — no scooping from land or beaches.
- Stage 1 uses **test pace** (generous throw), not the tool ladder.
- Smooth play: terrain behind the camera and past the horizon is not drawn; far terrain is low detail. Objects hidden behind trees/hourglass: handled approximately by LOD + fog (spec §6 allows this); no full occlusion system in stage 1.
- Every tuning number lives in `src/config.js` (values below are the starting values).

`src/config.js` starting values:

```
PLANET_RADIUS = 400          // sea-level radius, metres
GRID_N = 320                 // cells per cube-face edge (~2 m cells)
CHUNK_CELLS = 32             // cells per chunk edge (10×10 chunks per face)
BEACH_HEIGHT = 0.5           // max height above sea level for thrown sand
LOD_FAR_DISTANCE = 120       // beyond this, chunk uses low-detail mesh (every 4th vertex)
ISLAND_ANGLE = 0.10          // rad from north pole (+Y) that is natural island
RING_ANGLES = [0.70, 1.57, 2.44]   // shallows | deep | very deep | abyss
EYE_HEIGHT = 1.7, WALK_SPEED = 6, SPRINT_SPEED = 10
CARRY_MAX = 30, THROW_AMOUNT = 10, THROW_RADIUS = 2.0, THROW_RANGE = 14
PILE_RATE = 3, PILE_MAX = 300, SCOOP_RANGE = 4
WATER_MAX = 100, DRAIN_BASE = 0.8, PLAYER_SAND_MULT = 1.5
SHADE_RADIUS = 8, SHADE_REFILL = 5
POND_OFFSET = 15, POND_RADIUS = 4, MUG_SIPS = 3, SIP_RESTORE = 35
SPAWN_OFFSET = 6, INTERACT_RANGE = 3
AUTOSAVE_SECONDS = 30, SAVE_KEY = "sandplanet.save.v1"
MAX_DT = 0.1
```

## Review Focus

1. **Sand thrown on a cube-face seam** — must spread onto both faces with no gap or crash (Task 2 test `addSand spreads across a face seam`).
2. **Throwing where nothing can take sand** (onto finished beach, or out of range) — sand stays in the hand, never vanishes (Task 5 test `throw onto capped land keeps sand in hand`).
3. **Walking over the pole and across face seams** — camera frame stays valid, no NaN/flip (Task 4 test `walking over the pole keeps a valid frame`).
4. **Corrupt, empty or old save in localStorage** — game starts fresh instead of crashing (Task 7 test `deserialize rejects garbage`).
5. **Tab switched away then back (huge dt)** — dt clamped to `MAX_DT`, so no instant death or teleport (Task 6 test `huge dt is clamped`).

---

### Task 1: Project scaffold + cube-sphere grid mapping

**Files:**
- Create: `package.json`, `vite.config.js`, `index.html`, `src/config.js`, `src/world/cubeSphere.js`, `.gitignore` (`node_modules`, `dist`, `scratch`)
- Test: `tests/cubeSphere.test.js`

**Interfaces:**
- Produces:
  - `dirToCell(dir: {x,y,z}) -> number` (cell index = `face*N*N + j*N + i`)
  - `cellToDir(index: number) -> {x,y,z}` unit vector at cell centre
  - `cellFace(index) -> 0..5`, `CELL_COUNT = 6*GRID_N*GRID_N`
  - Faces: 0=+X, 1=−X, 2=+Y, 3=−Y, 4=+Z, 5=−Z. Uses the tangent warp `u' = atan(u)·4/π` (inverse `u = tan(u'·π/4)`) so cells are near-uniform in size.

- [ ] **Step 1:** `npm init -y`; install `three@0.160.0`, dev `vite@5`, `vitest@1`. Scripts: `dev`, `build`, `test` (`vitest run`). `index.html` loads `/src/main.js` (empty file for now) with a full-window `<canvas id="game">`.
- [ ] **Step 2: Write the failing tests**

```js
import { dirToCell, cellToDir, cellFace, CELL_COUNT } from '../src/world/cubeSphere.js';
test('round trip cell -> dir -> cell', () => {
  for (const idx of [0, 1234, CELL_COUNT - 1, CELL_COUNT / 2 + 77]) expect(dirToCell(cellToDir(idx))).toBe(idx);
});
test('north pole is on face +Y', () => { expect(cellFace(dirToCell({x:0,y:1,z:0}))).toBe(2); });
test('cellToDir returns unit vectors', () => { const d = cellToDir(999); expect(Math.hypot(d.x,d.y,d.z)).toBeCloseTo(1, 6); });
test('cells are roughly uniform', () => { /* angle between neighbours at face centre vs face corner differ < 40% */ });
```

- [ ] **Step 3:** Run `npm test` → FAIL (module missing).
- [ ] **Step 4:** Implement `src/config.js` (all values above, named exports) and `src/world/cubeSphere.js`.
- [ ] **Step 5:** Run `npm test` → PASS.
- [ ] **Step 6:** Commit `feat: scaffold project and cube-sphere grid`.

### Task 2: Seabed + heightfield (adding sand)

**Files:**
- Create: `src/world/seabed.js`, `src/world/heightfield.js`
- Test: `tests/seabed.test.js`, `tests/heightfield.test.js`

**Interfaces:**
- Consumes: Task 1 mapping.
- Produces:
  - `seabedHeight(dir) -> number` (m relative to sea level; deterministic)
  - `ringOf(angleFromPole) -> 0..3` (island/shallows=0, deep=1, very deep=2, abyss=3)
  - `angleFromPole(dir) -> radians`
  - `class Heightfield { constructor(); height(idx); seabed(idx); isLand(idx) /* height >= 0 */; isPlayerSand(idx) /* seabed<0 && height>=0 */; heightAtDir(dir); addSand(dir, amount, radius) -> usedAmount; changedCells() -> Iterable<idx>; setHeight(idx, h); onChange(cb(idxList)) }`
  - Heights stored in `Float32Array(CELL_COUNT)`, seabed in a second one.

Seabed profile (by angle `a` from +Y):
- `a < ISLAND_ANGLE`: `0.3 + 2.7·(1 − (a/ISLAND_ANGLE)²)` (always ≥ 0.3)
- `ISLAND_ANGLE..0.14`: linear 0 → −0.5 (beach)
- to `0.70`: −0.5 → −3; to `1.57`: −3 → −10; to `2.44`: −10 → −25; to `π`: −25 → −40
- Outside the island add deterministic value-noise ±0.3, then clamp to ≤ −0.3.

`addSand` algorithm: sample points on the tangent plane around `dir` at spacing `cellSize/2` inside `radius`, map each via `dirToCell` to a unique cell set (this handles face seams). Weight `w = 1 − d/radius`. Capacity per cell is `BEACH_HEIGHT − height` (0 if ≥ cap). Distribute the amount ∝ weight, clipped to capacity; redistribute leftovers up to 4 passes. One unit raises one cell by 1 m. Return the total used (≤ amount). Fire `onChange` with touched cells.

- [ ] **Step 1: Write the failing tests**

```js
test('pole is island land, ring angles map to rings', () => {
  expect(seabedHeight({x:0,y:1,z:0})).toBeGreaterThanOrEqual(0.3);
  expect(ringOf(0.5)).toBe(0); expect(ringOf(1.0)).toBe(1); expect(ringOf(2.0)).toBe(2); expect(ringOf(3.0)).toBe(3);
});
test('ocean is never above -0.3 and gets deeper further out', () => { /* sample a=0.3,1.2,2.0,3.0 → strictly decreasing averages, all ≤ -0.3 */ });
test('addSand never exceeds BEACH_HEIGHT', () => { /* add 1e6 at a shallow dir; every touched cell ≤ BEACH_HEIGHT + 1e-6 */ });
test('addSand conserves sand', () => { /* sum of height deltas ≈ returned used amount */ });
test('addSand on capped land uses 0', () => { /* fill, then add again → returns 0 */ });
test('addSand spreads across a face seam', () => { /* dir on +X/+Z edge → touched cells on both faces 0 and 4 */ });
test('shallow spot becomes land after enough sand', () => { /* a=0.15, add 3×THROW_AMOUNT radius THROW_RADIUS → isLand at centre, isPlayerSand true */ });
```

- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement `seabed.js` and `heightfield.js` as above.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: seabed profile and heightfield with sand cap`.

### Task 3: Visibility rules + terrain chunks + water + scene

**Files:**
- Create: `src/render/visibility.js`, `src/render/terrainChunks.js`, `src/render/scenery.js` (water sphere, sky colour, sun light, fog), `src/main.js` (renderer, scene, loop with a temporary debug orbit camera), `scripts/screenshot.mjs`
- Test: `tests/visibility.test.js`

**Interfaces:**
- Consumes: `Heightfield`, `cellToDir`, config.
- Produces:
  - `beyondHorizon(camPos: Vector3, chunkCenterDir, chunkAngularRadius, chunkMaxHeight, R) -> bool` — hidden when `angle(camDir, chunkDir) − chunkAngularRadius > acos(R/|camPos|) + acos(R/(R + max(chunkMaxHeight, 0.1)))`.
  - `pickLod(distance) -> 0 | 1` (1 when `distance > LOD_FAR_DISTANCE`).
  - `class TerrainChunks { constructor(scene, heightfield); update(camera) /* horizon cull + LOD + rebuild dirty */; markDirty(idxList); stats() -> {visible, total} }`.
  - Each chunk: 33×33-vertex mesh (LOD0) and 9×9 (LOD1) built lazily, `boundingSphere` set so Three's frustum culling works; vertex positions `dir·(R + height)`; vertex colours: island green/sand by height, player sand pale yellow, seabed darkening with depth.
  - Rebuild at most 8 dirty chunks per frame.

- [ ] **Step 1: Write the failing tests**

```js
test('chunk under camera is visible', () => { expect(beyondHorizon(v(0,402,0), {x:0,y:1,z:0}, 0.05, 1, 400)).toBe(false); });
test('chunk on far side is hidden', () => { expect(beyondHorizon(v(0,402,0), {x:0,y:-1,z:0}, 0.05, 1, 400)).toBe(true); });
test('just past horizon is hidden, just inside is visible', () => { /* camera eye 1.7m: horizon ≈ acos(400/401.7) — test ±0.05 rad around it */ });
test('pickLod switches at LOD_FAR_DISTANCE', () => { expect(pickLod(100)).toBe(0); expect(pickLod(130)).toBe(1); });
```

- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement `visibility.js`. **Step 4:** Run → PASS.
- [ ] **Step 5:** Implement `terrainChunks.js`, `scenery.js`, `main.js` (orbit camera looking at the north pole from 60 m up).
- [ ] **Step 6:** `scripts/screenshot.mjs`: start `vite preview`/dev, open page in Playwright Chromium, wait 2 s, save `scratch/screenshot.png`, print `window.__stats` (`{fps, drawCalls: renderer.info.render.calls, chunksVisible}`). Run `npm run build && node scripts/screenshot.mjs`. Expected: island visible on a curved blue planet; `chunksVisible` well under 600.
- [ ] **Step 7:** Commit `feat: render planet terrain with horizon culling and LOD`.

### Task 4: First-person movement on the sphere

**Files:**
- Create: `src/player/controller.js` (pure math), `src/player/input.js` (keys, mouse, pointer lock)
- Modify: `src/main.js` (replace orbit camera with player camera)
- Test: `tests/controller.test.js`

**Interfaces:**
- Consumes: `Heightfield.heightAtDir`, `isLand` via `heightAtDir >= 0`.
- Produces:
  - Player state `{ pos: Vector3 /* feet */, forward: Vector3 /* unit tangent */, pitch: number }`
  - `stepPlayer(state, input: {moveX, moveZ, sprint, lookDX, lookDY}, dt, heightfield) -> state`
    - up = `normalize(pos)`; yaw rotates `forward` around up; pitch clamped ±1.45 rad.
    - Move in tangent plane; candidate position re-projected to radius `R + heightAtDir(dir)`.
    - If `heightAtDir(candidate) < 0` (water) the move is rejected; try sliding along each axis separately.
    - After moving, re-orthogonalise `forward` against new up (parallel transport) and normalise.
  - `cameraFromPlayer(state) -> {position, quaternion}` (eye at `EYE_HEIGHT` along up).
  - `input.js`: `createInput(canvas) -> { sample() -> input, locked: bool, onLockChange(cb) }`. WASD, Shift sprint, mouse look; E interact, F drink, left-click throw are exposed as one-shot flags `interact`, `drink`, `throw`.

- [ ] **Step 1: Write the failing tests**

```js
test('walking forward on land moves the player', () => {/* spawn at SPAWN_OFFSET from pole, moveZ=1 for 1 s → moved ≈ WALK_SPEED m */});
test('cannot walk onto water', () => {/* walk outward from island edge for 20 s → heightAtDir(pos) >= 0 always */});
test('can walk onto new sand', () => {/* add sand to make a strip past the beach → player reaches it */});
test('walking over the pole keeps a valid frame', () => {/* walk across pole and along a face seam; forward unit, ⟂ up, no NaN */});
test('pitch is clamped', () => {/* huge lookDY → |pitch| ≤ 1.45 */});
```

- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement `controller.js`. **Step 4:** Run → PASS.
- [ ] **Step 5:** Implement `input.js` and wire into `main.js`; spawn at `SPAWN_OFFSET` m from the pole. Screenshot script still shows the island from eye height with a curved horizon.
- [ ] **Step 6:** Commit `feat: first-person movement on the planet`.

### Task 5: Hourglass sand pile, scooping and throwing

**Files:**
- Create: `src/game/sand.js` (pure), `src/render/hourglass.js` (hourglass model, falling-sand particles, pile mesh scaled by pile amount), `src/render/props.js` (low-poly palm trees on the island, pond disc), `src/render/throwFx.js` (visual arc of thrown sand, 0.4 s)
- Modify: `src/main.js`
- Test: `tests/sand.test.js`

**Interfaces:**
- Consumes: `Heightfield.addSand`, `TerrainChunks.markDirty` (via `heightfield.onChange`), player state.
- Produces:
  - Sand state `{ pile: number, carried: number }`
  - `tickPile(sand, dt) -> sand` (+`PILE_RATE·dt`, max `PILE_MAX`)
  - `scoop(sand, playerPos) -> sand` — only if within `SCOOP_RANGE` of the hourglass base (pole); moves `min(pile, CARRY_MAX − carried)`.
  - `throwTarget(eyePos, viewDir, heightfield) -> dir | null` — march the view ray in 0.5 m steps up to `THROW_RANGE`; first point under `R + max(height, 0)` is the hit; if none, use the max-range point projected to the surface.
  - `throwSand(sand, targetDir, heightfield) -> {sand, used}` — `amount = min(carried, THROW_AMOUNT)`; `used = addSand(targetDir, amount, THROW_RADIUS)`; `carried -= used` (unused sand stays in hand).

- [ ] **Step 1: Write the failing tests**

```js
test('pile grows and caps', () => {/* tickPile 1000 s → PILE_MAX */});
test('scoop only near hourglass', () => {/* at SPAWN_OFFSET+20 m → unchanged; at 2 m → carried = min(pile, CARRY_MAX) */});
test('throw into shallows raises land', () => {/* carried 30, three throws at a=0.15 → isLand at target */});
test('throw onto capped land keeps sand in hand', () => {/* target already at BEACH_HEIGHT → used 0, carried unchanged */});
test('only the hourglass is a sand source', () => {/* scoop while standing on island far from pole or on player sand → carried unchanged */});
```

- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement `sand.js`. **Step 4:** Run → PASS.
- [ ] **Step 5:** Build hourglass, props, throw FX; wire E (scoop when near hourglass) and left-click (throw).
- [ ] **Step 6:** Commit `feat: scoop sand from the hourglass and throw it into the sea`.

### Task 6: Heat, thirst, mug, pond, HUD

**Files:**
- Create: `src/game/survival.js` (pure), `src/ui/hud.js`, `src/ui/hud.css`
- Modify: `src/main.js`
- Test: `tests/survival.test.js`

**Interfaces:**
- Consumes: `angleFromPole`, `Heightfield.isPlayerSand`, player pos, pond position (dir at `POND_OFFSET` m from pole along +Z).
- Produces:
  - Survival state `{ water: number, mugSips: number, passedOut: bool }`
  - `drainRate({inShade, onPlayerSand, angleFromHome}) -> number per s` = `0` in shade, else `DRAIN_BASE · (onPlayerSand ? PLAYER_SAND_MULT : 1) · (1 + angleFromHome/(π/2))`
  - `tickSurvival(surv, ctx, dt) -> surv` — `dt = min(dt, MAX_DT)`; in shade water += `SHADE_REFILL·dt` (to `WATER_MAX`); else drain; at 0 → `passedOut = true`.
  - `drink(surv)` (if `mugSips > 0`: `water += SIP_RESTORE`, sips−1), `usePond(surv, playerPos)` — within `POND_RADIUS + INTERACT_RANGE`: `mugSips = MUG_SIPS`, `water = WATER_MAX`.
  - `respawn(state)` — player to spawn, `carried = 0`, water full, mug full, `passedOut = false`.
  - HUD: water bar, mug sips (3 icons), carried sand count, context hint ("E: scoop sand", "E: fill mug", "Click: throw"), pass-out fade "You passed out from the heat…" for 2 s before respawn.

- [ ] **Step 1: Write the failing tests**

```js
test('no drain in shade, refills', () => {});
test('drains faster on player sand and further from home', () => {/* compare rates */});
test('pass out at zero, respawn resets', () => {/* carried → 0, water → WATER_MAX, money/upgrades n/a in stage 1 */});
test('drink uses a sip; empty mug does nothing', () => {});
test('pond fills mug and water only when near', () => {});
test('huge dt is clamped', () => {/* tickSurvival with dt=60 in sun → water drop ≤ DRAIN_BASE·max multipliers·MAX_DT */});
```

- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement `survival.js`. **Step 4:** Run → PASS.
- [ ] **Step 5:** Implement HUD and wire F (drink) and E (pond when nearest interactable). Clamp the main loop `dt` to `MAX_DT` too.
- [ ] **Step 6:** Commit `feat: heat, thirst, mug and pond`.

### Task 7: Save/load, menu, pause

**Files:**
- Create: `src/game/save.js` (pure serialize/deserialize + thin localStorage wrapper), `src/ui/menu.js`
- Modify: `src/main.js`
- Test: `tests/save.test.js`

**Interfaces:**
- Consumes: `Heightfield.changedCells/height/setHeight`, player/sand/survival state.
- Produces:
  - `serialize(game) -> string` JSON `{v:1, cells:[[idx, heightCm], …] /* only cells ≠ seabed */, player:{pos:[…], forward:[…], pitch}, sand:{pile, carried}, surv:{water, mugSips}}`
  - `deserialize(str, heightfield) -> game | null` (null on bad JSON, wrong `v`, or bad fields; heightfield untouched on null)
  - `saveGame(game)`, `loadGame(heightfield) -> game | null` — wrap localStorage in try/catch.
  - Auto-save every `AUTOSAVE_SECONDS` and on `beforeunload`/`visibilitychange` hidden.
  - Menu: title "Sand Planet", **Continue** (only when a save exists), **New game** (confirm if a save exists, then clear it), short controls list. Losing pointer lock (Esc) pauses and shows the menu with **Resume**.

- [ ] **Step 1: Write the failing tests**

```js
test('round trip restores terrain and player', () => {});
test('only changed cells are stored', () => {/* untouched world → cells.length === 0 */});
test('deserialize rejects garbage', () => { for (const s of ['', 'nope', '{"v":99}', '{"v":1,"cells":"x"}']) expect(deserialize(s, hf)).toBeNull(); });
test('storage errors do not throw', () => {/* stub localStorage that throws → saveGame/loadGame return quietly */});
```

- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement `save.js`. **Step 4:** Run → PASS.
- [ ] **Step 5:** Implement menu and pause; wire auto-save.
- [ ] **Step 6:** Commit `feat: save, load, menu and pause`.

### Task 8: Performance check and playtest pass

**Files:**
- Create: `scripts/perf-check.mjs`
- Modify: `src/main.js` (debug URL flag `?debugFill=1` fills a ring of shallows ~0.1–0.4 rad around the island with land at startup), `README.md` (how to run, controls)

- [ ] **Step 1:** `perf-check.mjs`: build, serve, open `/?debugFill=1` in Playwright, auto-walk the player in a circle for 10 s via `window.__debug.autoWalk = true`, then print `window.__stats` averages. Pass when draw calls < 300 and visible chunks < 200; print avg frame time for information (headless GPU timing is not reliable).
- [ ] **Step 2:** Run `node scripts/perf-check.mjs` → PASS. If not, lower `LOD_FAR_DISTANCE`, add fog distance culling, or merge LOD1 chunks — and re-run.
- [ ] **Step 3:** Playtest via screenshot script with a scripted sequence: scoop → three throws → walk onto new land. Screenshots saved to `scratch/`. Look at them.
- [ ] **Step 4:** `npm test` all PASS; `npm run build` succeeds.
- [ ] **Step 5:** README: `npm install`, `npm run dev`, controls (WASD, mouse, Shift, E, F, click, Esc).
- [ ] **Step 6:** Commit `chore: perf check, readme` and push.
