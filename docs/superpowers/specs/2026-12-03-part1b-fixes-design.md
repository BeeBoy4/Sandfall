# Sandfall — Part 1b: playtest fixes

Status: awaiting approval · 2026-12-03

## Why
Second playtest feedback (designer, in Hungarian): grains in the hourglass fall too fast, the island
hill is too tall, you can walk through palms and the hourglass, and the character sometimes turns
around by itself.

## Design
1. **Slower falling grains** — hourglass stream particle speed ~1–1.5 m/s (was 3–5).
2. **Smaller hill** — island dome `0.3 + 0.3·(1 − t²)` (max ≈ 0.6 m, was 1.5); grass colour threshold
   lowered so the centre stays green.
3. **Solid props** — collision circles on the ground plane: palm trunks (r ≈ 0.45 m), hourglass pillars
   (r ≈ 0.6 m) block at any height; the hourglass base ring (annulus ≈ 5.8–6.6 m from the pole, top
   ≈ 0.75 m) blocks unless the player's feet are higher than its top — i.e. you can jump over it.
   Blocked moves slide like the shoreline. *Our call:* `SCOOP_RANGE` grows so sand can be scooped from
   outside the ring.
4. **Random turn-around fix** — ignore single mouse events with |movement| > 250 px (Chrome pointer-lock
   spikes) and request `unadjustedMovement` pointer lock when supported.

## Deferred (recorded for the monster stage)
Falling into the water is allowed; the player has only a short time to get out before a monster grabs
them and pulls them under. Add with the night/monster stage (stage 4).

## Playtest 3 changes (2026-12-03)

- **Smaller cells:** GRID_N 640 → 1280 (~1.23 m cells, 4 per old cell); chunks 64 cells. v1 saves convert each old cell to its 2×2 new cells (save v2 stores `grid`).
- **Corners on land take the highest touching cell** (mean only under water) so 1-cell strips are walkable. Hourglass base ring removed.
- **Bare-hands sand:** carry 5, throw 1 over a 1.2 m circle (a small bump). Tool/skill upgrades will raise these later. Smaller flying grains and landing ring.
- **Wading:** `walkable(dir)` = dry ground, or ground ≥ −0.6 m with a land cell centre within 1.5 cells (WADE_CELLS = 1, measured as a real distance so the edge is smooth, not a staircase). Deeper water is blocked when walking.
- **Sliding along deep water:** the move's part into the water is dropped; head-on (within ~15°) you stop; otherwise slide toward the side you're angled to (turning up to 75° that way on a snag) — never flipping sides, so no jitter.
- **Esc** in the pause menu continues (keyboard works at once; a click recaptures the mouse if the browser refuses from a key press).
- **Jumping over water:** in the air you can move over any water; landing in non-walkable water puts you back at the last place you stood (until swimming/damage in part 4).
- **Admin (F3):** colours each quarter-cell by the real surface: green walk, blue wade, yellow almost, red water.

## Playtest 4 changes

- Slow start: pile starts at 0 and grows 2 sand / 15 s; you carry 2 (hourglass and tool upgrades speed this up).
- Wading only WADE_DIST = 0.6 m past the dry shoreline (measured on the real sloped surface); boots upgrade will extend it.
- Hourglass shade stops the drain but no longer refills water.
- Hourglass has a flat wooden base platform flush with the ground (walk across it).
- Landing in deep water after a jump puts you back where you last stood — placeholder until part 4 (fall in, swim out, take damage).
