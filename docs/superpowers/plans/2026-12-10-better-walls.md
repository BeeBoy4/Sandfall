# Better Walls Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the stone, metal and giant-octagon walls real: each one has a depth limit and a bigger size, and is bought with coins at the wall bench. Recolour the seabed so depth is visible. Make the Giant pump buyable.

**Architecture:**
- The wall ladder data in `src/game/upgrades.js` gains `maxDepth`, `wallRadius`, `wallWater` and `currency: 'coins'`.
- `buy()` takes an optional wallet. `checkPlacement()` gets a depth limit and reports the deepest point.
- The wall carries a `kind` from placement to save to render. `render/wall.js` picks the material and geometry per kind.
- The seabed colour comes from a pure ramp function used by `terrainChunks.js`.

**Tech Stack:** Vite 5, Three.js 0.160, plain ES modules, Vitest (`tests/*.test.js`, node environment).

**Spec:** `docs/superpowers/specs/2026-12-10-better-walls-design.md`

## Global Constraints
- Depth limits: sandbag **1.5 m**, stone **3 m**, metal **5 m**, giant octagon **8 m**. A placement is allowed when the deepest point is ≤ the limit.
- Radius: sandbag 3.2, stone 4, metal 5, giant 7 m.
- Base water is `round(40 × (r / 3.2)²)`: 40, 62, 98, 191.
- Prices: sandbag 20 sand at the outside workbench (unchanged); stone 150, metal 500, giant 1500 **coins** at the wall bench.
- The Giant pump costs 1800 coins and has no wall requirement.
- A wall that is already placed is never re-checked against the new limits, and it keeps its own kind and radius.
- No tutorial text in the game; only short labels (e.g. `2.4 m — too deep`).
- Checks before every commit (from CLAUDE.md):
  - `npx vitest run`
  - `npx vite build`
  - `node scripts/perf-check.mjs` → PASS
  - Playwright screenshots using Chromium args `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`, with the dev server on `npx vite --port 5199`.
- Tuning numbers live in `src/config.js` / `src/game/upgrades.js`. `scratch/` is not committed. No model names in commits.

## Review Focus
1. **Old save with a sandbag wall placed deeper than 1.5 m:** it loads, drains, fills and picks up as before. Test in Task 2.
2. **Buying stone while a sandbag wall stands:** the standing wall keeps radius 3.2 and kind `sandbag`. After pickup the next ghost is the stone wall at radius 4. Test in Task 2.
3. **Deepest point exactly at the limit (1.5 m):** valid. Just over it: `reason: 'deep'`. Test in Task 2.
4. **Wrong currency:** a coin purchase with too few coins is refused as `poor` and the sand bank is untouched; a sand purchase never touches coins. Test in Task 1.
5. **Save round trip of the wall kind:** a save without a kind loads as `sandbag`; an unknown kind string loads as `sandbag`. Test in Task 2.

---

### Task 1: Wall ladder data and buying with coins

**Files:**
- Modify: `src/game/upgrades.js`:
  - the wall branch (lines ~64–77);
  - `statsFor` (~138);
  - `buy` (~165);
  - `sanitizeUpgrades` (~186).
- Modify: `src/ui/skillTree.js`: cost rendering, ~94–110; `show(upgrades, which)`, ~129.
- Modify: `src/main.js`: `onBuy` ~193, `openBench` ~204.
- Test: `tests/upgrades.test.js`

**Interfaces:**
- Produces:
  - Wall levels:
    - `{ name, wall: 'sandbag'|'stone'|'metal'|'giant', wallRadius, wallWater, maxDepth, station?, currency? }`;
    - `costs: [20, 150, 500, 1500]`;
    - the levels for stone, metal and giant carry `currency: 'coins'` and `station: 'wallbench'`, and have no `soon`.
  - `statsFor(up)` exposes `stats.wall` (the kind string or null), `stats.wallRadius`, `stats.wallWater` and `stats.wallMaxDepth`. Name the level key `wallMaxDepth` so it doesn't clash.
  - `buy(up, id, station = null, wallet = null)`:
    - `{ok:true}`, or `{ok:false, reason:'max'|'soon'|'station'|'poor'}`;
    - a coin level takes `wallet.money`, and refuses as `poor` when `wallet` is null or short;
    - a sand level takes `up.bank` as today.
  - `levelCurrency(id, level) -> 'sand'|'coins'`, exported for the UI.
  - `skillTree.show(upgrades, which = 'bench', wallet = null)`.

- [ ] **Step 1: Write the failing tests** in `tests/upgrades.test.js`:
  - `test('wall ladder: depth limits, radii, water and coin prices')`:
    - `statsFor` at wall levels 1..4 gives `wallMaxDepth` [1.5, 3, 5, 8], `wallRadius` [3.2, 4, 5, 7], `wallWater` [40, 62, 98, 191] and `wall` ['sandbag','stone','metal','giant'];
    - `levelCurrency('wall', 1) === 'sand'` and `levelCurrency('wall', 2) === 'coins'`.
  - `test('stone wall is bought with coins at the wall bench, not sand')`:
    - up with wall 1, bank 1000, wallet `{money: 100}`: `buy(up,'wall','wallbench',wallet)` → `{ok:false, reason:'poor'}`, bank still 1000;
    - wallet.money 150 → ok, money 0, bank still 1000, level 2;
    - `buy` without a wallet → `poor`.
  - `test('sandbag wall still costs 20 sand at the workbench and ignores coins')`: wallet 999 and bank 20 → ok, bank 0, money 999.
  - `test('old saves keep wall levels up to 4')`: `sanitizeUpgrades({levels:{wall:4}})` gives level 4, and `{wall:9}` gives 4.
- [ ] **Step 2: Run** `npx vitest run tests/upgrades.test.js` and expect FAIL: the levels are `soon`, and `levelCurrency` is not defined.
- [ ] **Step 3: Implement** the data, `levelCurrency`, the coin branch in `buy` and the `statsFor` key.
  - Rename the level key `maxDepth` to `wallMaxDepth`.
  - Change the wall branch's `show` to `octagon ${r} m · ${maxDepth} m deep`.
- [ ] **Step 4: Wire the UI.**
  - `skillTree.show` takes `wallet`.
  - Coin levels render their cost with the coin icon used in `src/ui/shop.js`, and the `poor` state compares against `wallet.money`.
  - The header's sand total stays.
  - On the wall bench (`which === 'wallbench'`), the header also shows the coin total.
  - `main.js` `openBench` passes `wallet`, and `onBuy` passes `wallet` to `buy` and calls `save()` on success.
- [ ] **Step 5: Run** `npx vitest run` and expect all to pass. Fix any old test that expected the walls to be `soon`.
- [ ] **Step 6: Take a screenshot.** Open the wall bench with `__debug.input`, setting `__debug.wallet.money = 600` and the wall level to 1 → `scratch/walls_bench.png`. It shows stone affordable, metal and giant priced in coins, and the metal card "poor" once stone is bought.
- [ ] **Step 7: Commit** with the message "Wall bench: stone, metal and giant walls bought with coins; depth limits and sizes in the wall ladder".

### Task 2: Depth limit, wall kind through placement and save, ghost depth label

**Files:**
- Modify: `src/game/wall.js`:
  - `makeWall`, ~25;
  - `checkPlacement`, ~158;
  - `wallToSave`/`wallFromSave`, ~230.
- Modify: `src/render/wall.js`: `setGhost(w, valid)`, ~175.
- Modify: `src/main.js`: the ghost and placement code, ~515–530.
- Test: `tests/wall.test.js`

**Interfaces:**
- Consumes: `stats.wall`, `stats.wallRadius`, `stats.wallWater` and `stats.wallMaxDepth` from Task 1.
- Produces:
  - `makeWall(dir, rot, { radius, water, cap, floor, kind = 'sandbag' })`, with `w.kind` set.
  - `checkPlacement(hf, dir, rot, radius = WALL_RADIUS, maxDepth = Infinity, kind = 'sandbag')`:
    - returns `{ valid, reason: null|'centre'|'land'|'dry'|'deep', wall, deepest }`;
    - `deepest` = −(the minimum ground over the interior samples), in metres, and ≥ 0;
    - `'deep'` when `deepest > maxDepth + 1e-9`.
    - The `land` and `dry` checks keep running first; on those `deepest` may be `NaN`.
  - `WALL_KINDS = ['sandbag','stone','metal','giant']`, exported from `wall.js`.
  - The save holds `kind`. `wallFromSave` maps a missing or unknown kind to `'sandbag'`.
  - `wallView.setGhost(w, valid, label = '')`: draws a small text label (a canvas sprite) above the ghost centre.

- [ ] **Step 1: Write the failing tests** in `tests/wall.test.js`. Reuse the existing fake heightfield helpers there.
  - `test('a wall deeper than its limit is refused as deep; at the limit it is fine')`: a flat seabed at −1.5 with land touching.
    - `maxDepth` 1.5 → valid, and `deepest` ≈ 1.5 (±0.01);
    - seabed −1.6 → `{valid:false, reason:'deep'}` and `deepest` ≈ 1.6;
    - `maxDepth` 3 → valid.
  - `test('without a maxDepth placement works as before')`: the existing cases pass `Infinity` implicitly.
  - `test('wall kind survives a save; missing or unknown kind loads as sandbag')`:
    - a `makeWall` with `kind:'metal'` → `wallFromSave(wallToSave(w)).kind === 'metal'`;
    - deleting `kind` from the save gives `'sandbag'`, and `'lava'` gives `'sandbag'`.
  - `test('an old deep sandbag wall loads and keeps its radius and water')`: a save with radius 3.2, floor −2.5, water 120, cap 120 and no kind loads with kind `'sandbag'`, radius 3.2 and water 120, and `pickupBlock` follows the same rules as today.
- [ ] **Step 2: Run** `npx vitest run tests/wall.test.js` and expect FAIL.
- [ ] **Step 3: Implement** in `wall.js`:
  - `kind` on `makeWall`;
  - `deepest` and the `'deep'` reason in `checkPlacement`;
  - `kind` in the save.
- [ ] **Step 4: Wire `main.js`.**
  - The ghost passes `stats.wallMaxDepth` and `stats.wall`.
  - The label is `${deepest.toFixed(1)} m`, or `${deepest.toFixed(1)} m — too deep` when the reason is `'deep'`. No label for the other reasons.
  - Placement makes the wall with `kind: stats.wall`, and `cap = water = waterFor(stats.wallWater, depth)`.
  - `refuse('deep')` shakes like the other refusals.
  - A placed wall's own `w.radius`/`w.kind` drive everything after placement. Check pickup and the gauge for any leftover `stats.wallRadius` and use `heightfield.wall.radius` there.
- [ ] **Step 5: Implement** `setGhost(w, valid, label)` in `render/wall.js`:
  - one Sprite with a CanvasTexture, redrawn only when the label text changes;
  - about 1.6 m above the ghost centre at sea level;
  - white text on a dark pill, red text when `!valid`;
  - hidden when `label` is empty.
- [ ] **Step 6: Run** `npx vitest run` and expect all to pass.
- [ ] **Step 7: Take screenshots.**
  - Standing on the beach: a valid ghost with its depth label → `scratch/walls_ghost_ok.png`.
  - Teleport the player to a far seabed spot. Use a test-only path: call `checkPlacement` and `setGhost` from `page.evaluate`, with a large `maxDepth` and then with 1.5 → `scratch/walls_ghost_deep.png`, a red ghost labelled "… m — too deep".
- [ ] **Step 8: Commit** with the message "Walls: depth limit per wall, the ghost shows the depth, wall kind saved".

### Task 3: How each wall looks (world, hotbar, hand)

**Files:**
- Modify: `src/render/wall.js`: bag geometry and material, ~11–150.
- Modify: `src/ui/hotbar.js`: the wall icon, ~60 and ~154.
- Modify: `src/render/hands.js`: `buildSandbag`, ~286, and its use, ~558 and ~890.
- Modify: `src/main.js`: pass `wallKind` to the hotbar and hands updates.

**Interfaces:**
- Consumes: `w.kind` (Task 2), and `stats.wall` (Task 1) for the held or hotbar item before placement.
- Produces:
  - `hotbar.update({ ..., wall: kind })`, which already receives `stats.wall`; it now draws an icon per kind;
  - `hands.update(dt, { ..., wallKind })`.

- [ ] **Step 1: Implement the per-kind wall pieces in `render/wall.js`.** Keep the same `bagLayout` (positions and column heights) for every kind so collision and walking stay identical. Swap the per-instance geometry and material (still one InstancedMesh per wall):
  - `sandbag`: today's burlap pillow.
  - `stone`: a rough grey block (a box with jittered vertices, flat shading, colour around `#8d8a84` with per-instance tint variation).
  - `metal`: a corrugated sheet (a box with a few ridges along its length, `#5d6468` with a rust tint `#8a5a3a` on some instances).
  - `giant`: a thick concrete block (`#b9b2a6`) with a darker steel band; its instances may be scaled 1.2× in height so they look heavier. They must not change the walkable top height (`WALL_TOP`).
- [ ] **Step 2: Hotbar.** Add one small SVG icon per kind, in the style of the existing sandbag icon: a grey stone pile, a ridged grey sheet, a concrete block with a band. Slot 4 shows the kind of `stats.wall`.
- [ ] **Step 3: Hand.** While holding slot 4 before placing:
  - stone → a small grey stone block;
  - metal → a small folded sheet;
  - giant → a concrete brick;
  - sandbag → as today.
  Reuse the same grip and placement code.
- [ ] **Step 4: Run** `npx vitest run` and `npx vite build`, expecting PASS. Run `node scripts/perf-check.mjs` and expect PASS.
- [ ] **Step 5: Take screenshots** of each kind placed on the beach (force the kind through `__debug`): `scratch/walls_kind_{sandbag,stone,metal,giant}.png`. Also screenshot the hotbar and hand for each kind: `scratch/walls_hold_{kind}.png`.
- [ ] **Step 6: Commit** with the message "Walls: stone, metal and giant octagon each have their own look, hotbar icon and held piece".

### Task 4: Seabed colour shows depth

**Files:**
- Create: `src/render/seabedColor.js`
- Modify: `src/render/terrainChunks.js:14-15, 78-79`
- Test: `tests/seabedColor.test.js`

**Interfaces:**
- Produces: `seabedColor(depth: number, out: {r,g,b}) -> out`. `depth` is in metres, ≥ 0 (positive = underwater); the function writes linear 0..1 rgb and is a pure function with no `three` import needed.

- [ ] **Step 1: Write the failing tests** in `tests/seabedColor.test.js`:
  - `test('the ramp darkens with depth')`: luminance (0.2126r + 0.7152g + 0.0722b) strictly decreases across depths 0, 1, 2.5, 5, 8.
  - `test('8 m and deeper is the same deep colour')`: the colours at 8 and 20 are equal.
  - `test('the shallow end matches today\'s shallow sand')`: depth 0 equals `#d9c48d` (`C_SHALLOW`), within 1/255.
- [ ] **Step 2: Run** `npx vitest run tests/seabedColor.test.js` and expect FAIL (the module is missing).
- [ ] **Step 3: Implement** a piecewise-linear ramp over the stops below, interpolated in sRGB and then converted to linear the way `THREE.Color` does for hex. The colours are starting points to tune by screenshot:
  - 0 m `#d9c48d`;
  - 1 m `#9cc7b0`;
  - 2.5 m `#3f9a9a`;
  - 5 m `#1e6178`;
  - 8 m `#0b3c66`.
- [ ] **Step 4: Use it in `terrainChunks.js`.** Replace `c.copy(C_SHALLOW).lerp(C_DEEP, Math.min(1, -h / 12))` with `seabedColor(-h, c)`.
- [ ] **Step 5: Run** `npx vitest run` and `npx vite build` (PASS), then `node scripts/perf-check.mjs` (PASS).
- [ ] **Step 6: Take screenshots and tune the stops** until the shore, the shallows and the drained pit read cleanly:
  - looking out to sea from the beach: `scratch/seabed_shore.png`;
  - from high above the island (set `player.pos` far up, pitch down): `scratch/seabed_top.png`;
  - inside a drained wall: `scratch/seabed_pit.png`.
- [ ] **Step 7: Commit** with the message "Seabed colour follows depth across 0–8 m, so deeper water and deeper pits are visible".

### Task 5: Giant pump for sale, docs

**Files:**
- Modify: `src/config.js:87`: remove `soon: true` from the giant pump.
- Modify: `src/game/shop.js:3`: the comment.
- Modify: `src/game/upgrades.js`: `PUMP_STEPS_FOR_SALE` if it caps below the giant.
- Docs:
  - `docs/superpowers/specs/2026-12-03-sand-planet-design.md`: §7.16 (wall data and the depth rule), §7.20 (pump table: the giant is for sale), §7.22 (the wall bench sells with coins);
  - `README.md`: the controls/E row for the wall bench, plus a line on the depth label;
  - `docs/PROJECT.md`: the file list (`render/seabedColor.js`) and the upgrade table rows for walls and pumps.
- Test: `tests/shop.test.js` (or wherever `itemState` is tested).

- [ ] **Step 1: Write the failing test** `test('the giant pump can be bought after the double motor pump')`:
  - with `up.shop.pump = 4`, the wall owned and `wallet.money = 1800`, `itemState(giant)` is `'ready'`;
  - `buyItem` gives ok, and `up.shop.pump === 5`.
- [ ] **Step 2: Run it** and expect FAIL with `'soon'`.
- [ ] **Step 3: Implement.** Remove `soon` and raise any cap that keeps `shop.pump` below 5, including the one in `sanitizeUpgrades`.
- [ ] **Step 4: Run** `npx vitest run`, `npx vite build` and `node scripts/perf-check.mjs`, all PASS.
- [ ] **Step 5: Take a screenshot** of the shop's Pump column with 1800 coins → `scratch/walls_shop_giant.png`.
- [ ] **Step 6: Update the docs** as listed above.
- [ ] **Step 7: Commit** with the message "Shop: the Giant pump is for sale; docs for the better walls".
