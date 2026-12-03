# Sandfall — Part 1: Fixes (invisible wall, admin mode, jump, slower sand)

Status: awaiting approval · 2026-12-03 · builds on `2026-12-03-sand-planet-design.md`

## Why
Playtesting stage 1, the designer got stuck on ground that looked flat ("invisible wall"),
wanted to see how the world works underneath (admin mode), wanted to jump, and felt sand
came out of the hourglass too fast.

## Root cause of the invisible wall
Rendering gives each grid corner the **max** of its four cells; walking checks the single
cell under the player (`height >= 0`). A cell still slightly under water can be drawn as sand,
so the player is blocked by ground that looks walkable.

## Approaches (invisible wall)
| Approach | Trade-off | Decision |
|---|---|---|
| **Shared ground surface**: corner = average of its 4 cells; `groundHeight(dir)` interpolates corners; renderer and movement both use it; standable where `groundHeight >= 0` | What you see = where you walk; smoother walking; a single lone sand cell won't hold you | **Chosen** |
| Blocky per-cell rendering | Exact match but looks like Minecraft | Rejected |
| Walk wherever it looks like sand (keep max) | Lets you stand on water | Rejected |

## Design
1. **Ground surface** — `groundHeight(dir)` on the heightfield: bilinear interpolation of corner
   heights, corner = average of the 4 touching cells (seam-safe). Terrain mesh vertices use the
   same corner heights. Player movement, camera height, jump landing and throw-ray hits use it.
   Cell heights (`isLand`, `isPlayerSand`, sand capacity) stay cell-based.
2. **Admin mode** — F3 toggles: a coloured overlay of cells within ~20 m (green = walkable surface,
   red = water, yellow = cell land but surface under water / nearly land), plus a text panel
   (position, ground height, cell index + cell height, pile, pile rate, carried, water, FPS).
   Off by default; not saved.
3. **Jump** — Space; jump speed ≈ 4.2 m/s, gravity ≈ 10 m/s² (≈ 0.9 m apex). Airborne horizontal
   moves still can't cross onto water; you land on ground surface.
4. **Slower sand** — `PILE_RATE` 3 → 1 per second; falling-stream particles slower.

## Non-goals
Hands/inventory, graphics, swimming, stations — later parts.
