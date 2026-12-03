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
