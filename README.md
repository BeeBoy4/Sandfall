# Sandfall

A first-person browser game: turn an ocean planet into land, one handful of sand at a time.

Step 1 (the core) is playable: scoop sand from the giant broken hourglass, throw it into the sea,
watch new beach rise out of the water, walk on it — and keep an eye on your water in the heat.

## Play

```bash
npm install
npm run dev
```

On Windows PowerShell, if you get *"running scripts is disabled"*, use `npm.cmd install` and `npm.cmd run dev`.

Open the address Vite prints (usually http://localhost:5173) and click **Start**.

## Controls

| Key | Action |
|---|---|
| **W A S D** | Move |
| **Shift** | Run |
| **Mouse** | Look |
| **1 / 2 / 3 / 4** or **mouse wheel** | Hands / mug / sand tool (made at the workbench) / sandbag wall (bought at the workbench) — one thing in your hand at a time (you can't switch while holding sand) |
| **E** | Scoop sand at the hourglass (hands) · fill your mug at the pond (mug) · open the workbench (upgrades) · with the mug at the water inside your wall: scoop seawater · with the wall out near it: pick it up |
| **F** | At the workbench: put the sand you're holding into it (that sand pays for upgrades). At the evaporator with seawater in the mug: pour it all in (it boils into coins) |
| **Click** | Throw sand (hands or tool — the ring shows where it lands) · **hold** with the mug out to drink, a slurp at a time (not seawater) · with the wall out: place it where the ghost is (green = allowed) |
| **Space** | Jump (jump into deep water and you swim: swim back to land to climb out, health drains in the water) |
| **F3** | Admin view: green = walk, blue = wade, yellow = almost land, red = water, plus the numbers |
| **Esc** | Pause (the game saves) · continue with a **click anywhere**, **Enter** or **Space** (Esc also continues, but then click once to look around — browsers don't let Esc grab the mouse) · **Main menu** button → Continue / New game |

The game saves automatically every 30 seconds, when you pause, and when you close the tab.

## Developing

- `npm test` — unit tests (Vitest)
- `npm run build` then `node scripts/screenshot.mjs` — headless screenshot to `scratch/`
- `npm run build` then `node scripts/perf-check.mjs` — performance check
- All tuning numbers are in `src/config.js`.
- Design: `docs/superpowers/specs/2026-12-03-sand-planet-design.md`
