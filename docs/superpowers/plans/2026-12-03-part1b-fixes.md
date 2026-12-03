# Sandfall Part 1b (Playtest Fixes) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make palms and the hourglass solid (with a jumpable base ring), shrink the island hill, slow the hourglass grains, and stop the random turn-around.

**Architecture:** A pure `src/world/collision.js` describes obstacles on the ground plane, using positions in `landmarks.js` that both props and collision read. `stepPlayer` rejects moves into obstacles, using the same slide logic as for water. Mouse spikes are filtered by a pure function in `input.js`.

**Tech Stack:** Existing — Vite 5, Three.js 0.160, Vitest 1.

**Spec:** `docs/superpowers/specs/2026-12-03-part1b-fixes-design.md`

## Global Constraints

- Palm trunk radius ≈ 0.45 m and hourglass pillar radius ≈ 0.6 m. Both block at any height.
- The hourglass base ring covers 5.8–6.6 m from the pole, with its top at 0.75 m. It blocks only while the player's feet are below 0.75 m above the ground.
- `SCOOP_RANGE` must reach the pile from outside the ring: set `SCOOP_RANGE = 7.5`.
- Island dome: `0.3 + 0.3·(1 − t²)`.
- Grain speed: `1 + rand·0.5` m/s.
- Mouse filter: drop a single event with |movementX| or |movementY| > 250.

## Review Focus

1. **Walking diagonally into a palm** — the player slides around it instead of sticking (Task 1 test `slides around a palm`).
2. **Jump over the ring, then stand inside it** — once inside, the player can still move and isn't trapped (Task 1 test `can jump into and out of the ring`).
3. **Spawn or respawn inside an obstacle** — `SPAWN_OFFSET` = 11 m is outside the ring (6.6 m) and clear of palms (Task 1 test `spawn is not inside any obstacle`).
4. **Hourglass shade (8 m) and scooping (7.5 m)** — both still work from just outside the ring (Task 1 test `scoop works from outside the ring`).
5. **A real fast mouse flick** (e.g. 200 px) is kept, not filtered (Task 2 test `filterLook keeps normal flicks`).

---

### Task 1: Solid palms and hourglass

**Files:**
- Modify: `src/world/landmarks.js`
  - Add `PALM_SPOTS = [[14,1.2],[20,2.0],[24,2.9],[17,3.7],[27,4.4],[12,5.1],[22,5.8],[30,0.6],[32,3.2],[9,2.5]]`, moved from `props.js`.
  - Add `HOURGLASS_PILLARS`: 4 entries of `[6, phi]`, where `phi = atan2(x, z)` of the hourglass pillar positions `(cos a·6, sin a·6)` with `a = k·π/2 + π/4`.
- Create: `src/world/collision.js`
- Modify: `src/render/props.js` (read `PALM_SPOTS`), `src/player/controller.js`, `src/config.js` (`SCOOP_RANGE = 7.5`)
- Test: `tests/collision.test.js`, `tests/controller.test.js`

**Interfaces:**
- Produces:
  - `OBSTACLES`: an array of `{ kind: 'circle', dir: Vector3, radius, top: Infinity } | { kind: 'ring', inner: 5.8, outer: 6.6, top: 0.75 }`
  - `blocked(dir, feetAboveGround) -> boolean`. Use ground distance from `groundDistance` in `landmarks.js`. The player radius `PLAYER_RADIUS = 0.35` is added to each circle radius and to both edges of the ring band.
  - `stepPlayer` and `tryMove` reject a candidate when `hf.standable` is false **or** when `blocked(candidate, e − groundHeight(candidate))` is true.

- [ ] **Step 1: Write failing tests**

```js
test('palm and pillar block, open ground does not', () => {/* blocked(palm dir, 0) true; blocked(dirFromPole(11,0), 0) false; blocked(pillar dir, 5) true */});
test('ring blocks on the ground but not above its top', () => {/* blocked(dirFromPole(6.2, 1), 0) true; blocked(…, 0.8) false */});
test('slides around a palm', () => {/* start 3 m before PALM_SPOTS[0], walk toward it at a 30° angle for 3 s → moved > 2 m and never inside blocked() */});
test('can jump into and out of the ring', () => {/* face the pole from 8 m: walking 2 s stops outside 6.6 m; jump + walk → inside 5.8 m; jump + walk back → outside */});
test('spawn is not inside any obstacle', () => {/* blocked(spawnState(hf).pos, 0) === false */});
test('scoop works from outside the ring', () => {/* scoop at dirFromPole(7, 0) → carried > 0 */});
```

- [ ] **Step 2:** Run `npx vitest run` → new tests FAIL.
- [ ] **Step 3:** Implement as above.
- [ ] **Step 4:** Run `npx vitest run` → all PASS.
- [ ] **Step 5:** Commit `feat: palms and hourglass are solid; base ring can be jumped`.

### Task 2: Smaller hill, slower grains, mouse spike filter

**Files:**
- Modify: `src/world/seabed.js` (dome), `src/render/terrainChunks.js` (grass threshold `h > 0.45`), `src/render/hourglass.js` (grain speed), `src/player/input.js`
- Test: `tests/seabed.test.js`, `tests/input.test.js`

**Interfaces:**
- Produces: `filterLook(dx, dy) -> {dx, dy}` in `input.js`. It returns `{0, 0}` when |dx| > 250 or |dy| > 250; otherwise it returns the values unchanged. The mousemove handler uses it. `requestLock` calls `canvas.requestPointerLock({ unadjustedMovement: true })`; if that throws or rejects, it falls back to `requestPointerLock()`.

- [ ] **Step 1: Write failing tests**

```js
test('island peak is at most 0.6 m', () => { expect(seabedHeight({x:0,y:1,z:0})).toBeLessThanOrEqual(0.6 + 1e-9); });
test('filterLook drops spikes', () => { expect(filterLook(900, 3)).toEqual({ dx: 0, dy: 0 }); });
test('filterLook keeps normal flicks', () => { expect(filterLook(200, -40)).toEqual({ dx: 200, dy: -40 }); });
```

- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. Run `npm run build` → OK. Run `node scripts/perf-check.mjs` → PASS. Take a screenshot facing the hourglass.
- [ ] **Step 5:** Commit `fix: smaller hill, slower grains, ignore mouse spikes` and push.
