# Better walls (stone, metal, giant octagon), depth you can see, Giant pump — design

Date: 2026-12-10. Status: agreed with the designer in conversation; numbers marked *(call)* are Opus's proposals and can be tuned later.

## Intent
The wall bench in the hut shows three walls as "Soon" cards. Make them real. A better wall is what lets you go into
**deeper water** (where the treasure is better and there is more water to pump), and it is **a bit bigger** each step.
To make that choice readable, the player must **see how deep the water is**: through the sea, and in the drained pit
inside a wall once the water is out.

## Goals
- Each wall has a **maximum depth**. The sandbag wall gets a limit it does not have today.
- Stone, metal and giant walls can be bought at the wall bench **for coins** (money from the evaporator), not sand.
- The seabed colour clearly shows depth in the range the walls use (0–8 m), seen through the water and in the drained pit.
- The placing ghost tells you the depth and refuses walls that are too deep for the wall you own.
- Each wall looks different (material and model).
- The Giant pump in the shop becomes buyable (it was "soon").

## Decided after the builder check
- **Deep water stays where it is.** The seabed (src/world/seabed.js) gets deep slowly: about 1.5 m at 330 m out, 3 m at
  740 m, 5 m at 950 m and 8 m at 1300 m. The stone, metal and giant walls are **long-term goals** you grow into as your
  land spreads outward. The seabed shape and the treasure placement do not change.
- **The fill rule stays.** A wall can only be picked up once the pit is filled back to sea level (`pickupBlock`),
  whatever its size. Bigger sand tools (the big loader machine on the roadmap) are what will make big fills quick.

## Non-goals
- A new water shader (depth-based water colour, approach B): not now.
- Several walls at once. There is still one wall.
- Changing the treasure tables or the evaporator.
- The suit and the other closet items.

## Anti-goals (failure even if it "works")
- The game gets slower: perf-check must still PASS, and the walls stay one or a few instanced meshes each.
- Depth shading so dark or noisy that the shore, the island or the drained pit become ugly or hard to read.
- Old saves breaking: a placed wall that is deeper than its new limit must stay where it is and keep working.

## Decided by the designer
- **Maximum depth per wall:** sandbag **1.5 m**, stone **3 m**, metal **5 m**, giant octagon **8 m**.
- **Upgrades cost money (coins).** The sandbag wall stays 20 sand at the outside workbench. The later walls are paid
  with coins at the wall bench in the hut.
- **Depth is shown by recolouring the seabed** (approach A).

## Approaches considered (for showing depth)
- **A. Stronger seabed colour by depth (chosen).** The terrain already colours the seabed by depth (`terrainChunks.js`,
  `C_SHALLOW` → `C_DEEP` over 12 m). Re-map it so it changes strongly across 0–8 m. It costs nothing at run time, shows
  through the existing transparent sea, and still shows in the drained pit (where there is no water).
- **B. A water material that darkens with water depth.** Prettier water, but it needs a custom shader and depth
  reads, costs performance, and shows nothing in the drained pit. Rejected for now.

## Design
### Depth
- **Depth of a wall placement** = the deepest seabed point inside the outline (−min ground height over the samples
  `checkPlacement` already takes; it computes `floor` today). *(call: the deepest point, not the mean, because "can my
  wall stand there" should follow the deepest spot.)* The mean depth (`w.depth`) keeps driving how much water the wall
  holds (`waterFor`).
- `checkPlacement` gets the wall's `maxDepth` and returns `{ valid: false, reason: 'deep' }` when the depth is greater
  than that.
- Walls already placed in old saves are never re-checked.

### The four walls *(sizes and coin prices are calls)*
| Wall | Max depth | Radius (circumradius) | Holds (base sips, before the depth factor) | Price | Where |
|---|---|---|---|---|---|
| Sandbag | 1.5 m | 3.2 m | 40 | 20 sand | outside workbench (unchanged) |
| Stone | 3 m | 4 m | 62 | 150 coins | wall bench |
| Metal | 5 m | 5 m | 98 | 500 coins | wall bench |
| Giant octagon | 8 m | 7 m | 191 | 1500 coins | wall bench |
- Base water scales with the area: `40 × (r / 3.2)²`, rounded. The existing depth factor (`waterFor`) multiplies it as
  today.
- Buying a later wall replaces the one you own (as with every ladder step): slot 4 places the best wall you own.
- If you buy while a wall is placed, the placed wall stays the old type until you pick it up. *(call)*
- **Wall bench paying with coins:** the wall bench's Wall column shows coin prices (the coin icon, like the shop) and
  `buy` takes them from the wallet. The workbench column is unchanged (sand). The data needs a way to say a step is paid
  in coins (e.g. `currency: 'coins'` on those levels).

### Looks *(calls)*
- **Stone:** grey rough stone blocks stacked like the sandbags.
- **Metal:** dark corrugated steel sheets between posts, with a rusty tint.
- **Giant octagon:** thick concrete blocks with steel bands, visibly heavier.
- All keep the same top height (+0.6 m above the sea) and a walkable top; the thickness may grow a little with size.
- Hotbar slot 4 and the held item show the matching material.
- Each wall stays one InstancedMesh (or two at most) like the sandbags.

### Depth you can see
- New seabed colour ramp by depth *(the exact colours are the builder's, tuned by screenshot)*:
  - 0 m: today's shallow sand;
  - about 1 m: light sand with a turquoise tint;
  - about 2–3 m: blue-green;
  - about 5 m: deep teal-blue;
  - 8 m and below: dark navy.
  The same ramp is used under water and in the drained pit (the pit is seabed that is no longer covered).
  Dry land, player sand and grass are unchanged.
- **Placing ghost:** shows the depth (e.g. `1.2 m`) and, when too deep, turns red with a short marker (e.g.
  `2.4 m — too deep`). No tutorial text.

### Giant pump
- `PUMPS` giant loses `soon`, so it can be bought in the shop for 1800 coins like the others, with the stats already in
  the data. *(call: no wall requirement.)*

### Saves
- The wall level carries on (0..4). `sanitizeUpgrades` no longer clamps it at 1.
- A placed wall keeps its own type, radius and water. A saved wall with no type loads as sandbag.

## Left to the builder
- Screenshots at 3, 5 and 8 m need a debug way to stand there (e.g. teleport the player to a far point of the seabed and
  place the wall without the touch-land rule, test-only), because a real game won't reach those depths for a long time.
- The exact seabed colours and how they blend with today's shading. Check with screenshots at 0.5, 1.5, 3, 5 and 8 m,
  and of a drained pit.
- The wall models' details.
- How the wall bench card shows the coin price.
- Tests: the depth limit in `checkPlacement`, coin purchase at the wall bench, water scaling, the save round trip of
  the wall type, and the giant pump buyable.
- Doc updates: the spec §7.16 and §7.22, README, PROJECT.md.
