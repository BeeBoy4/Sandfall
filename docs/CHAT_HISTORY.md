# Sandfall — chat history (compact)

A summary of the conversation that built Sandfall: what the designer asked for, what was decided, and what was
built, in order. Errors and debugging are left out. For the game overview see `docs/PROJECT.md`.

---

## 1. The idea and the design
- **The idea:** a first-person game on an ocean planet. A broken hourglass on a tropical island pours sand; you
  throw it into the sea until the whole planet is land. It should be relaxing but fun, and long (several hours).
- **Designed together:**
  - **Rings:** shallows → deep → very deep → the Abyss.
  - **Tool ladder:** bare hands → … → shovel → bucket → wheelbarrow → sand cannon → sand truck → the big machine.
  - **Survival:** heat and thirst; the mug and the pond.
  - **Money loop:** octagonal wall → pumps (7 kinds) → evaporator → steam sold for money; treasure on the drained seabed.
  - **Shop**, **suit** ladder, **water stations** in each ring.
  - **Night:** monsters wash away small patches; you fight them with a sand gun and its mods.
  - **Ending:** a boss in the Abyss.
- **Decisions:**
  - Browser game with Three.js, built in playable stages.
  - Performance matters: culling, chunks, nothing drawn past the horizon.
- The design was written to `docs/superpowers/specs/2026-12-03-sand-planet-design.md`.

## 2. Stage 1 — the core
- **The world:** a round planet with a curving horizon, the home island, the hourglass and its sand pile, the pond and mug.
- **Sand:** scoop and throw sand, land rising out of the water, walk on the new land.
- **Survival:** the water meter.
- **Under the hood:** chunked terrain with culling, and save/load.

## 3. Part 1 / 1b — playtest fixes
- **Movement:** no invisible walls, jumping, sliding around palm trunks.
- **Sand:** slower sand; thin sand strips are walkable.
- **New:** an admin view (F3) that colours the ground walk / wade / almost / water.

## 4. Playtest 3 and 4 changes
- **The grid:** cells 4× smaller. Small throws make small bumps, the landing circle is smaller, and thrown sand looks smaller.
- **Wading:** only literally next to the island. Boots will come as an upgrade to wade further.
- **Movement:**
  - You can jump over small water.
  - You slide along the deep-water edge without bouncing.
  - Landing in deep water puts you back where you jumped from.
- **Pause:** Esc in the pause menu continues.
- **The hourglass:** its base is flat on the ground.
- **A slow start:** 2 sand every 15 s, and you carry 2 at a time.
- **Shade:** stops thirst but doesn't refill water.
- **Saving:** progress was lost on reload; now it's safe.
- **Main menu:** Continue / New game.

## 5. Part 2 — hands and hotbar
- **Hands:** a first-person gloved hand that holds one thing at a time.
- **Hotbar:** 1 hands, 2 mug, 3 locked (tools later).
- **Animations:** scooping sand, scooping water with the mug, throwing, drinking.
- **The mug:** many rounds to hold it like a real one, by the handle in an upright fist with the thumb on top, no
  gaps and nothing poking inside; a relaxed hand when reaching for sand.
- **The HUD:** a cleaner water bar in one colour, our own drawn icons instead of emoji, and the shade hint removed.

## 6. Order of the remaining parts
- The graphics pass moves to the end.
- The "land stuff" (workbench) comes before the water part.

## 7. Part 5 — workbench and skill tree
- **The workbench:** on the island near where you wake up. You pay with sand you bring to it (money comes later).
- **Ladders:** hourglass crack, tools, boots, mug.
- **The tools:** the original tool ladder replaced a simple "throw" upgrade (the designer's catch). The spoon and
  later tools unlock slot 3 and are drawn in your hand. The wall will get its own slot 4 later; the sand gun goes in slot 5.
- **Throwing:** throw reach cut to a quarter (3.5 m).
- **Thirst:** half as fast on the island's green grass.
- **Keys:** F puts sand into the bench; E opens it.
- **Pause:** a click anywhere, Enter or Space continues (browsers don't let Esc grab the mouse).
- **Upgrades show on you:**
  - bare skin until the work gloves;
  - a mirrored left hand with Both hands;
  - a sand sack over the shoulder;
  - a bigger blue enamel mug, a see-through water bottle, and a canteen held flat against the palm with its edge in the fingers;
  - matching hotbar icons and a carry counter.
- **The hourglass:**
  - The lower bulb and glass shards are gone.
  - The hole and sand stream grow with each crack upgrade.
  - An empty pile looks empty.
- **Carry merged into Sand tools:** One hand → Both hands → Work gloves → Spoon → Toy shovel on the workbench. The
  shovel, sand sack and bucket move to the money shop later. Old saves are refunded.
- **Drinking:** hold the button to drink a slurp (a quarter sip) at a time; let go to stop.

## 8. The latest requests
- **Title menu:** a normal menu with a painted island picture behind it, not the live game.
- **Loading screen:** an hourglass flipping over while its sand runs through.
- **Project overview:** the plan, the goal and every file — written to `docs/PROJECT.md`.
- **This chat as a markdown file:** this document.
- **A new way of working:** Opus plans, advises, steps in on repeat errors and signs off; Sonnet writes the code;
  Haiku searches and checks in parallel. Saved in `CLAUDE.md`.

## 9. Standing preferences from the designer
- Push finished work to both `main` and the dev branch.
- Graphics polish comes last.
- Keep it relaxing: small, steady upgrades, nothing that wipes out lots of work.
- Upgrades should be *visible* on the character, not just numbers.

## 10. What's next
1. ✅ Title menu and loading screen (built by Sonnet, signed off by Opus).
2. **Part 4 — water:** fall in, swim, take damage (later a monster pulls you under).
3. The money loop and the shop.
4. Stations, rings and the planet meter.
5. Night, monsters and the sand gun.
6. The boss and the ending.
7. The graphics pass.
