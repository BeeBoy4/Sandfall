# Hangar, phases 1–2 (suction swirl, hangar + key, wheelbarrow) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give every pump hose a suction swirl, add a locked hangar on the far side of the island whose key is sold in the shop, and sell the wheelbarrow inside it.

**Architecture:**
- **The swirl** is one small reusable render component (`src/render/swirl.js`), driven by the pump station.
- **The hangar lock** reuses the hut's lock rules (`src/game/hut.js` functions work on any `{ key, unlocked }`) through a new `src/game/hangar.js` for its save and load.
- **The hangar** gets its own landmark, model and collision walls, plus a new skill-tree station `'hangar'`.
- **The wheelbarrow** is a coin-priced branch `'barrow'` at that station. It overrides the sand-tool stats.

**Tech Stack:** Vite 5, Three.js 0.160, plain ES modules, Vitest, Playwright for screenshots.

**Spec:** `docs/superpowers/specs/2026-12-11-hangar-machine-design.md` (phases 1 and 2). The main design is `docs/superpowers/specs/2026-12-03-sand-planet-design.md`.

## Global Constraints

- No new runtime dependencies. Pure rules go in `src/game/*` with tests, rendering in `src/render/*`, and tuning numbers in `src/config.js` / `src/game/upgrades.js`.
- `node scripts/perf-check.mjs` must still PASS. No per-frame geometry rebuilds and no per-frame allocations in the new render code.
- No tutorial text. Only short key prompts and labels: `E — unlock`, `Locked`, `E — open the hangar`.
- Saves stay backward compatible: old saves load with no hangar key, the hangar locked, and no wheelbarrow.
- **Hangar key:** sold in the shop for **2500 coins + 500 banked sand**. You carry it and use it at the hangar's padlock (`E — unlock`), and it is used up.
- **Wheelbarrow:** sold in the hangar for **1500 coins**, only after the shop's Big sack (`up.shop.tool >= 4`).
  - It carries **60** sand.
  - It tips the whole 60 in one click, in a circle of about **4 m** radius, under the same `canBuildAt` rule.
  - You walk at **80%** speed while it is out.
  - E at the hourglass fills it, and F at the workbench pays its load in.
- **Hangar:** a large metal building on the far side of the island from the shop hut, on land near the shore. Its front door is wide enough for the later giant machine (at least **8 m** wide). It is solid, with collision walls like the hut's.
- **Swirl:** while a pump pumps, a turning spiral ring sits on the water surface at each intake hose end; the double pump gets two. It fades out when pumping stops and isn't shown when the wall is dry. It uses one mesh and a few droplet meshes per hose, and at most one small canvas texture.
- Commits end with the session trailer:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
  `Claude-Session: https://claude.ai/code/session_012uYzbGZUJgKcfcUmpkfkcm`

  The controller commits after review; implementers do not commit.
- Every task updates the main spec, README (controls) and docs/PROJECT.md for what it changes.

## Review Focus

1. **An old save:** the hangar is locked, there's no key and no wheelbarrow, and the shop shows the Hangar key as buyable. Nothing crashes on a missing `hangar` field. Tested in Task 2.
2. **Buying the Hangar key when you already have it or the hangar is open:** the shop card shows owned and can't be bought twice. Tested in Task 2.
3. **The wheelbarrow before the Big sack:** the hangar card is locked and `buy` refuses with `'locked'`. A save claiming `barrow: 1` without the Big sack loads as 0. Tested in Task 4.
4. **A placed pump on a dry wall, or a pump picked up while pumping:** no swirl is left floating in the air or on dry sand. Tested in Task 1 through the pure `swirlState` helper.
5. **Walking slowly with the wheelbarrow:** the 80% applies only while the wheelbarrow is the held item (slot 3). It doesn't apply in the water. Tested in Task 4.

---

### Task 1: The suction swirl on the pumps

**Files:**
- Create: `src/render/swirl.js`
- Modify: `src/render/pumpStation.js` (create two swirls next to `hoses`; position each at its strainer end at the water level; drive them from `update`)
- Modify: `src/config.js` (a `SWIRL` block: `radius: 0.35`, `spin: 2.4` rad/s, `fade: 0.4` s, `drops: 4`)
- Test: `tests/swirl.test.js`

**Interfaces:**
- Produces:
  - `swirlState(on: boolean, prev: number, dt: number, fade = SWIRL.fade) → number`: a pure fade value from 0 to 1. It rises to 1 while on and falls to 0 over `fade` seconds when off.
  - `createSwirl(parent: THREE.Object3D, { color = '#cfeffc', kind = 'water' }) → { setAt(pos: THREE.Vector3, up: THREE.Vector3), update(dt: number, on: boolean), dispose() }`.
  - `kind`: `'water'` has droplets, `'sand'` has sand grains in a sand colour (`#d9c48d`), and `'oil'` is dark (`#2a2622`). Phase 3 will use the sand and oil kinds; build them now since they're just colours.

- [ ] **Step 1: Write the failing test** (`tests/swirl.test.js`)

```js
import { swirlState } from '../src/render/swirl.js';
test('swirl fades in while pumping and out when it stops', () => {
  let f = 0;
  f = swirlState(true, f, 0.2, 0.4); expect(f).toBeCloseTo(0.5, 5);
  f = swirlState(true, f, 1, 0.4); expect(f).toBe(1);
  f = swirlState(false, f, 0.2, 0.4); expect(f).toBeCloseTo(0.5, 5);
  f = swirlState(false, f, 1, 0.4); expect(f).toBe(0);
});
```

- [ ] **Step 2: Run it to see it fail.** Run `npx vitest run tests/swirl.test.js`. Expected: FAIL, because the module isn't found.

- [ ] **Step 3: Implement `swirl.js`**
  - The spiral ring is a flat ring mesh with a canvas spiral texture (an alpha spiral drawn once). It is transparent with `depthWrite: false`, and it rotates around `up` at `SWIRL.spin` while scaling between 0.9 and 1.1.
  - The droplets (or grains) are `SWIRL.drops` small icosahedra hopping in a circle.
  - Opacity is the fade times 0.85. Hide everything at fade 0.

- [ ] **Step 4: Wire it into the pump station**
  - In `createPumpStation`, make one swirl per hose (two).
  - Each frame in `update`, place swirl k at hose k's strainer end, on the water surface `visualLevel(w)`, with `up` = the planet normal there.
  - Turn it on when `(isMotorLook() ? running : pumping) && w.water > 1e-6 && k < hose count`.
  - When the pump isn't placed (`!placed || !w`), call `update(dt, false)` so the swirls fade out.

- [ ] **Step 5: Run the tests and the build.** Run `npx vitest run` and `npx vite build`. Expected: all pass.

- [ ] **Step 6: Screenshot.** Make a Playwright shot of a placed hand pump and a double pump while pumping on a wall with water: `scratch/swirl_hand.png`, `scratch/swirl_double.png`. Look at them: the swirl sits on the water at the hose ends, not floating and not z-fighting.

- [ ] **Step 7: Docs.** Add one line about the swirl to the pump section of the main spec (§7.20).

---

### Task 2: The hangar lock rules, its save, and the Hangar key in the shop

**Files:**
- Create: `src/game/hangar.js`
- Modify:
  - `src/game/save.js` (`serialize` and `deserialize` take and return `hangar`, like `hut`);
  - `src/game/shop.js` (a new item `hangarKey`);
  - `src/ui/shop.js` (the card: a key icon, its own small "Hangar" column or row at the end, your call);
  - `src/main.js` (`const hangar = newHangar()`, add it to `game`, load it, and on buying `hangarKey` call `giveKey(hangar)`);
  - `src/config.js` (`HANGAR_KEY_PRICE = { coins: 2500, sand: 500 }`).
- Test: `tests/hangar.test.js`, `tests/shop.test.js`, `tests/save.test.js`

**Interfaces:**
- Consumes: `giveKey`, `unlock`, `unlockBlock`, `doorPrompt` from `src/game/hut.js`. They operate on any `{ key, unlocked }`; use them as they are.
- Produces:
  - `newHangar() → { key: false, unlocked: false }`;
  - `hangarToSave(h) → { key, unlocked }`;
  - `hangarFromSave(d) → { key, unlocked }`: anything missing or odd loads locked with no key;
  - `hangarKeyOwned(up, hangar) → boolean`: true once bought, i.e. when `hangar.key || hangar.unlocked`;
  - the shop item `{ id: 'hangarKey', group: 'key', name: 'Hangar key', price: 2500, sand: 500 }`.
  - Its `itemState` is `'owned'` when `hangarKeyOwned`, and `'poor'` / `'ready'` by coins and sand otherwise. `priceParts` works on it as it does on furnace cards.
  - Buying it takes 2500 coins and 500 from `up.bank`, and sets `up.shop.hangarKey = 1`. Then main.js calls `giveKey(hangar)`.

- [ ] **Step 1: Write the failing tests**

```js
// tests/hangar.test.js
import { newHangar, hangarToSave, hangarFromSave, hangarKeyOwned } from '../src/game/hangar.js';
import { giveKey, unlock, doorPrompt } from '../src/game/hut.js';
test('the hangar starts locked; the key opens it once and is used up', () => {
  const h = newHangar(); expect(doorPrompt(h)).toBe('Locked');
  giveKey(h); expect(doorPrompt(h)).toBe('E — unlock');
  expect(unlock(h).ok).toBe(true); expect(h).toEqual({ key: false, unlocked: true }); expect(doorPrompt(h)).toBe('');
});
test('old or broken saves load the hangar locked', () => {
  expect(hangarFromSave(undefined)).toEqual({ key: false, unlocked: false });
  expect(hangarFromSave({ key: 'yes', unlocked: 1 })).toEqual({ key: false, unlocked: false });
  expect(hangarFromSave(hangarToSave({ key: true, unlocked: false }))).toEqual({ key: true, unlocked: false });
});
test('hangarKeyOwned: carried or used', () => {
  expect(hangarKeyOwned({}, { key: false, unlocked: false })).toBe(false);
  expect(hangarKeyOwned({}, { key: true, unlocked: false })).toBe(true);
  expect(hangarKeyOwned({}, { key: false, unlocked: true })).toBe(true);
});
```

Also add these tests:
- **`tests/shop.test.js`:**
  - the `hangarKey` item exists with price 2500 and sand 500;
  - `'poor'` with 2500 coins and 499 sand, and `priceParts` gives `{ coins: false, sand: true }`;
  - buying it with 3000 coins and 600 sand leaves 500 coins and 100 sand;
  - once owned, it shows `'owned'` and `buy` refuses.
- **`tests/save.test.js`:** a round trip keeps `hangar`, and a save without `hangar` loads it locked.

- [ ] **Step 2: Run them to see them fail.** Run `npx vitest run tests/hangar.test.js tests/shop.test.js tests/save.test.js`. Expected: FAIL.

- [ ] **Step 3: Implement `hangar.js`, the shop item, the save fields and the main.js wiring above.** `itemState` needs the hangar object. Pass it the way the shop already receives what it needs (e.g. an optional `ctx` argument), or store ownership as `up.shop.hangarKey` and have `hangarKeyOwned` read either; your call. Keep `sanitizeUpgrades` clamping `up.shop.hangarKey` to 0..1.

- [ ] **Step 4: Run the tests and the build.** Run `npx vitest run` and `npx vite build`. Expected: all pass.

- [ ] **Step 5: Screenshot.** Take `scratch/hangar_key_shop.png`: the shop with the Hangar key card, with enough coins but not enough sand, so the sand part shows as missing.

- [ ] **Step 6: Docs.** Add the Hangar key to the shop section of the main spec (§7.18), the README and PROJECT.md.

---

### Task 3: The hangar building, its door, and the hangar menu

**Files:**
- Create: `src/render/hangar.js`
- Modify:
  - `src/world/landmarks.js` (`HANGAR_SPOT`, `HANGAR_DIR`, `HANGAR`, `hangarPoint(x, z)`, `HANGAR_DOOR_DIR`, `HANGAR_MENU_DIR`, in the style of `HUT_SPOT` / `HUT` / `hutPoint`);
  - `src/world/collision.js` (hangar wall segments and a door blocker `HANGAR_DOOR_ID`, like `hutObstacles()`);
  - `src/game/upgrades.js` (`STATIONS.hangar = { title: 'Hangar', columns: ['barrow'] }`; Task 4 adds the branch);
  - `src/main.js` (the door prompt and unlock, the open door, the `E — open the hangar` menu, the `HANGAR_*_RANGE` checks);
  - `src/config.js` (`HANGAR_DOOR_RANGE: 2.5`, `HANGAR_MENU_RANGE: 1.4`).
- Test: `tests/collision.test.js`, `tests/hangar_walls.test.js` (new)

**Interfaces:**
- Consumes: `hangar` and the lock functions from Task 2.
- Produces:
  - `HANGAR = { hw: 7, hd: 6, t: 0.25, wallH: 6, doorHalf: 4.2, doorH: 5 }` (metres; the builder may tune it, but `doorHalf * 2 >= 8`);
  - `HANGAR_SPOT = [27, HUT_SPOT[1] + Math.PI]`, with the door facing away from the pole, toward the sea;
  - `createHangar(scene, heightfield) → { group, setUnlocked(on: boolean), update(dt: number), doorBlocked(): boolean }`. The door rolls up when unlocked, like the hut door's open animation.
  - Collision: `hangarObstacles()` gives the side, back and front walls either side of the door gap, plus the door blocker with id `HANGAR_DOOR_ID`. The blocker is off once the hangar is unlocked and the door is open.

- [ ] **Step 1: Write the failing tests** (`tests/hangar_walls.test.js`)
  - Copy the approach of `tests/hut_walls.test.js`: drive the real `stepPlayer` into each hangar wall from inside and outside, at walk and sprint, at dt 1/60 and 0.1.
  - The player never crosses a wall.
  - With the door blocker on, the player can't enter through the door gap; with it off (`setObstacleEnabled(HANGAR_DOOR_ID, false)`), the player can walk in.
  - In `tests/collision.test.js`, check the hangar's footprint is at least 3 m clear of every palm (`PALM_SPOTS`), the pond and the hut, and is on land (ground ≥ 0 at its four corners in the real heightfield, the way the other landmark tests check).

- [ ] **Step 2: Run them to see them fail.** Run `npx vitest run tests/hangar_walls.test.js tests/collision.test.js`. Expected: FAIL.

- [ ] **Step 3: Implement the landmark and collision values above.** If the spot fails the clearance test, move it along the same side (other distance or a small angle change) until it passes, and keep the values in landmarks.js.

- [ ] **Step 4: Implement `render/hangar.js`**
  - A low-poly corrugated-metal hangar with a curved or pitched roof, light grey-blue walls with darker ribs, and a big roller door.
  - A chain and padlock on the door while it is locked.
  - A work counter or board inside at the back where the menu opens.
  - Build the geometry once and merge it per material.

- [ ] **Step 5: Wire it into main.js**
  - Outside the door: `doorPrompt(hangar)`; E with the key calls `unlock(hangar)`, then `setUnlocked(true)` and `save()`.
  - On load: `setUnlocked(hangar.unlocked)`.
  - Inside, at the menu spot: `E — open the hangar` calls `openBench('hangar')`.
  - The door blocker follows `doorBlocked()`, as the hut's does at main.js ~line 426.

- [ ] **Step 6: Run the tests, the build and perf.** Run `npx vitest run`, `npx vite build` and `pkill -f chromium; node scripts/perf-check.mjs`. Expected: all pass, and perf PASS.

- [ ] **Step 7: Screenshots.**
  - `scratch/hangar_locked.png`: the hangar from outside, door closed and padlocked.
  - `scratch/hangar_open.png`: the door open.
  - `scratch/hangar_inside.png`: inside, with the menu open (empty Wheelbarrow column until Task 4).

  Look at them: no floating parts, no z-fighting, nothing poking through the terrain.

- [ ] **Step 8: Docs.** Add a "Hangar" bullet to the main spec, a README controls line (E at the hangar door and its menu), and the PROJECT.md landmarks and file table.

---

### Task 4: The wheelbarrow

**Files:**
- Modify:
  - `src/game/upgrades.js`: a branch `barrow` with `station: 'hangar'` and levels `[{ name: 'No wheelbarrow' }, { name: 'Wheelbarrow', currency: 'coins', ... }]`, priced 1500 the same way the wall's coin levels are priced. Its tool stats are `tool: 'barrow'`, `toolCarry: 60`, `toolAmount: 60`, `toolRadius: 4`, `carrySlow: 0.8`.
  - `src/render/hands.js`: `buildTool('barrow')`, a one-wheel barrow pushed by both hands, with a sand heap whose height follows the load.
  - `src/ui/hotbar.js`: `TOOL_ICONS.barrow`.
  - `src/main.js`: the 80% walking speed while held.
- Test: `tests/upgrades.test.js`, `tests/controller.test.js`

**Interfaces:**
- Consumes: `STATIONS.hangar` (Task 3), and `buy(up, id, station, wallet)` with coins.
- Produces:
  - `statsFor(up)`: when `up.levels.barrow >= 1`, the barrow's tool fields override the `SHOP_TOOLS` tool fields. Apply them after the `SHOP_TOOLS` step at `statsFor` ~line 148. The sack (`carryLook`, `carryMax` 30) is unchanged.
  - `barrowLocked(up) → boolean`: true while `(up.shop?.tool || 0) < SHOP_TOOLS.length`. `buy(up, 'barrow', …)` returns `{ ok: false, reason: 'locked' }` then, and the skill-tree card shows locked.
  - `sanitizeUpgrades` clamps `barrow` to 0..1, and to 0 when the Big sack isn't owned.
  - `stats.carrySlow` (0.8, or undefined). main.js multiplies the player's walking speed by it only while `held(inv) === 'tool'` and not in water, e.g. `player.speedMult = stats.speedMult * (holdingBarrow ? stats.carrySlow : 1)` each frame, without allocating.

- [ ] **Step 1: Write the failing tests**

```js
// tests/upgrades.test.js
test('the wheelbarrow: hangar, 1500 coins, only after the Big sack, carries and tips 60 in a 4 m circle', () => {
  const up = newUpgrades(); up.levels.tool = BRANCHES.find((b) => b.id === 'tool').levels.length - 1;
  up.shop.tool = 3; const wallet = { money: 5000 };
  expect(barrowLocked(up)).toBe(true);
  expect(buy(up, 'barrow', 'hangar', wallet)).toEqual({ ok: false, reason: 'locked' });
  up.shop.tool = 4; expect(barrowLocked(up)).toBe(false);
  expect(buy(up, 'barrow', 'bench', wallet).ok).toBe(false); // only the hangar sells it
  expect(buy(up, 'barrow', 'hangar', wallet).ok).toBe(true); expect(wallet.money).toBe(3500);
  const s = statsFor(up);
  expect(s).toMatchObject({ tool: 'barrow', toolCarry: 60, toolAmount: 60, toolRadius: 4, carrySlow: 0.8, carryMax: 30 });
});
test('a save with a wheelbarrow but no Big sack loads without it', () => {
  const d = JSON.parse(JSON.stringify(newUpgrades())); d.levels.barrow = 1; d.shop.tool = 2;
  expect(sanitizeUpgrades(d).levels.barrow).toBe(0);
});
```

Also, in `tests/controller.test.js`: with `speedMult` 0.8 a walking step on land covers 80% of the distance of `speedMult` 1, and while swimming the `swimMult` path is unchanged.

- [ ] **Step 2: Run them to see them fail.** Run `npx vitest run tests/upgrades.test.js tests/controller.test.js`. Expected: FAIL.

- [ ] **Step 3: Implement the branch, `barrowLocked`, the `statsFor` override, the sanitize clamp and the slowdown.** Make sure the skill-tree menu shows the Wheelbarrow card as locked before the Big sack, through `barrowLocked`: give `skillTree.js` a generic per-branch lock check fed from upgrades.js.

- [ ] **Step 4: Implement the barrow model in `hands.js` and the hotbar icon.**
  - Held low in front with both hands on the handles.
  - The heap scales with `toolAmount` / `toolCarry` fill, like the bucket's load does.
  - The tip animation tilts it forward on a throw (`throwFlick`).

- [ ] **Step 5: Run the tests, the build and perf.** Run `npx vitest run`, `npx vite build` and `pkill -f chromium; node scripts/perf-check.mjs`. Expected: all pass, and perf PASS.

- [ ] **Step 6: Check in the browser and take screenshots.**
  - Set up a save with the Big sack and 2000 coins, unlock the hangar, and buy the Wheelbarrow in the hangar menu.
  - E at the hourglass fills it to 60.
  - One click into shallow water empties it.
  - Shots: `scratch/barrow_full.png` (held and full), `scratch/barrow_hangar_menu.png` (the card bought), `scratch/barrow_locked.png` (the card locked without the Big sack).

- [ ] **Step 7: Docs.** Update the main spec (§7.3 and the wheelbarrow section), the README (slot 3 tools) and PROJECT.md.
