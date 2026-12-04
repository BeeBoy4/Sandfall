# Sand Planet — Game Design

Status: awaiting final approval · 2026-12-03

## 1. Intent

A first-person game set on a small planet that is almost entirely ocean. The
player starts on a tropical island next to a giant hourglass whose bottom is
broken; sand pours out of it endlessly. The player's job is to turn the whole
planet into land by carrying sand and dumping it into the water.

The designer wants it to feel **relaxing but fun**: calm, satisfying building
by day, a bit of action at night, a clear long-term goal, and steady upgrades.
The game should be **long (several hours)**, not a 30-minute toy, and should
end with a boss fight and the last patch of ocean being filled.

## 2. Goals, non-goals, anti-goals

**Goals**
- Satisfying core loop: grab sand → throw into water → watch land rise → walk on it.
- Long upgrade ladders so progress keeps coming for hours.
- Survival pressure from heat/thirst that pulls you back home, softened over
  time by upgrades and water stations.
- Day/night rhythm: build by day, defend at night.
- Runs smoothly in a desktop browser (performance is an explicit requirement).
- Save/load so a multi-hour game can be played across sessions.

**Non-goals**
- Realistic graphics. Style is bright, colourful, simple low-poly 3D.
- Mobile/touch support, multiplayer, gamepad (can come later).
- Procedural infinite worlds. One handcrafted-ish planet.

**Anti-goals (would make it a failure even if it "works")**
- Night monsters that wipe out big areas of work — that kills the relaxing feel.
  Monsters only ever destroy a **small patch**.
- Lag / stuttering as the land grows.
- Grindy dead time where no upgrade is within reach.
- Getting the car early — the tool ladder must be long.

## 3. Constraints

- Plays in a desktop web browser with keyboard + mouse (pointer lock, WASD,
  mouse look). Nothing to install for the player.
- Built in stages; each stage must be playable on its own so the designer can
  try it and steer.
- Must stay performant as the amount of land grows (see §6).

## 4. Approaches considered

| Approach | Trade-off | Decision |
|---|---|---|
| **A. Browser 3D game (Three.js), built in playable stages** | Instant to play, easy to test & iterate; simpler visuals | **Chosen** — playing early and steering matters most |
| B. Godot engine | More polished potential, editor the designer can open; must install, harder for us to test remotely | Rejected |
| Build everything at once | — | Rejected: no feedback until the end, too risky for a game this size |

## 5. The world

### 5.1 The planet
- A sphere. The horizon visibly **curves**; walking far enough eventually
  circles the globe. Gravity points to the planet's centre; the player's "up"
  is away from the centre.
- A water sphere at sea level covers a seabed of varying depth.
- The **home island** sits at one pole. On it: the **broken hourglass** (sand
  source + shade), a **fresh-water pond**, the **shop**, the **evaporator**,
  palm trees, and a **trophy shelf**.

### 5.2 Rings (progression regions)
The ocean is divided into concentric **rings** around the home island,
measured by distance from home:

1. **Shallows** — needs little sand per spot, weak monsters, basic treasure.
2. **Deep water** — more sand per spot, tougher monsters, better treasure.
3. **Very deep water** — lots of sand, dangerous monsters, rare treasure.
4. **The Abyss / Boss lair** — far side of the planet; home of the giant sea monster.

Rings unlock as the **planet meter** fills (see §7.4). When a ring unlocks,
glowing outlines appear where water stations can be built there.

### 5.3 Filling water with sand
- Every spot of ocean has a depth. Dumping sand raises the seabed there.
- When a spot's seabed rises above sea level it becomes **land** you can walk
  on. Shallow spots need a little sand; deep spots need a lot.
- You **cannot walk on water** — you must throw sand ahead of you to extend land.
- Sand thrown spreads a little around where it lands so land grows in a
  natural blob, not single pixels.
- **Land stops rising at a low beach height** just above sea level — no hills.
  Sand thrown onto finished land rolls/spreads to the nearest water instead
  (or is not accepted), so every grain goes toward filling the ocean.
- **The hourglass is the only sand source.** The player can never dig sand back
  up from land or beaches. (The big machine only scoops from its own sand bed.)

## 6. Performance requirements (designer's explicit ask)

- **Not drawn when behind you / off-screen** (frustum culling).
- **Not drawn when past the horizon** — on a sphere, terrain beyond the
  horizon is skipped entirely.
- **Hidden things are deferred**: objects blocked from view (e.g. behind the
  island's trees or the hourglass) shouldn't cost rendering. A full occlusion
  system is expensive; builder may use a simpler approximation (e.g. coarse
  occluders, or simply distance-based detail levels) as long as the game stays
  smooth.
- Terrain split into **chunks**; only chunks near the player get full detail,
  distant ones get low detail.
- Target: smooth play (~60 fps) on an ordinary laptop, even late game.

## 7. Systems

### 7.1 Survival: heat and thirst
- The player has a **water meter**. It drains while outside shade; faster on
  sand/desert, and faster the further from home.
- On the home island's green grass the drain is halved (designer request).
- Shade (under the hourglass, at stations with shade) stops the drain but does **not** refill it;
  only drinking (pond, mug) refills.
- You drink from your **mug** (carried water). Fill the mug at the pond or at
  water stations.
- Running out of water → you pass out and wake at home (relaxing-friendly
  penalty: lose carried sand/unsold cargo, not money or upgrades).
  *Builder/our call — designer did not specify the death penalty.*

### 7.2 Sand source: the hourglass
Sand falls continuously from the broken bottom into a pile the player scoops
from. Upgrades make it fall faster and the pile bigger:
1. Small crack → 2. Bigger crack → 3. Second crack → 4. Bottom fully broken open.
Only the top bulb is left (no lower bulb, no shards on the ground); its hole and the sand stream get bigger with each
crack upgrade. The pile is not drawn when empty.

### 7.3 Sand tools (how much you carry/throw per action)
1. Bare hands — 1–2 grains
2. Glove — a full handful
3. Spoon
4. Toy shovel
5. Real shovel
6. Bucket
7. Wheelbarrow
8. Sand cannon — throws far
9. Sand truck (the car) — drivable, throws sand
10. **The big machine** — drivable; a digging arm at the front and a sand bed
    behind it. You load sand into the bed; the arm scoops from the bed and
    dumps it into the water. Late-game; biggest throughput.

### 7.4 Planet meter
Shows % of the planet turned into land. Filling it unlocks rings and reveals
new things (islands, wrecks, ruins to explore/loot).

### 7.5 The money loop: wall → pump → evaporator
(Slice A — wall, placing, scooping with the mug, walking on the drained seabed — is built: see §7.16. Slice B — evaporator and money — is built: see §7.17.)
1. **Wall**: an **octagonal (8-sided)** wall placed in the water touching your
   land. It traps the water inside.
   Stages: sandbags → stone → metal → giant octagon. Better walls can be placed
   in deeper water (deeper = better treasure).
2. **Pump** water out of the enclosure (7 types, faster each):
   1. Your mug  2. Bucket  3. Hand pump  4. Foot pump
   5. Motor pump — **burns sand as fuel**  6. Double motor pump  7. Giant pump
   Pump capacity/storage also grows.
3. Pumped water goes to the **evaporator** (furnace with chimney) on the home
   island. It boils water into **steam**; steam is sold for **money**.
   The evaporator is upgradeable (boils faster).
4. As the enclosure drains, the seabed is exposed: **treasure** may be found.
   Treasure can be **sold** or **kept and displayed on the shelf** at home.
5. Fill the now-empty hole with sand → it becomes land (counts toward the meter).
   Wall can then be picked up and reused.

### 7.6 Suit (how long you survive the heat)
1. T-shirt + cap → 2. Sun hat + light clothes → 3. Cooling vest →
4. Desert suit → 5. Desert suit with canteen belt →
6. **Water tank on your back** (final; lets you go much further).

**Boots (designer addition, playtest 4):** an upgrade line that lets you wade further out from
the shore (starts at 0.6 m past dry land; each boots level adds more).

### 7.7 Mug (water carried)
Small mug → big mug → water bottle → canteen. After that the suit's back tank
takes over.

### 7.8 Water stations
- When a ring unlocks, **outlines** appear at fixed spots.
- **Build** a station with **sand**; **upgrade** it with **money**:
  small water barrel → water station → big station with shade.
- Stations refill your mug and let you push further from home.
- Many spread across the planet.

### 7.9 Day / night and monsters
- Day: build, dig, treasure-hunt.
- Night: monsters climb out of the water and try to wash away land. Each
  monster can only turn a **small patch** back into water.
- Monsters get more dangerous the further out the ring.
- Weapon: **sand gun**, reloaded with sand. Upgrade mods:
  bigger magazine, scope, accuracy, faster fire, burst (hit several monsters).
  More mods may be added.

**Designer addition (playtest 2):** the player can fall into the water, but has only a short time
to get out before a monster grabs them and pulls them under. Build this with this stage.

### 7.10 Ending
- The giant sea monster lives in the Abyss.
- Defeat it, then fill its lair with sand → the planet is all land → game ends
  (ending screen).

### 7.11 Shop
On the home island. Sells all upgrades for money. (Some things — stations —
cost sand instead.) The first slice (sand tools after the toy shovel, and the hand pump) is built: see §7.18.

### 7.12 Hands and hotbar (part 2)
- First-person gloved right hand. One thing in hand at a time; hotbar slots: 1 hands (sand), 2 mug,
  3 sand tool (locked until you make one), 4 wall (locked until you buy the sandbag wall; a padlock until then, then a
  sandbag-wall icon; dimmed while the wall stands in the water; once the wall stands and you own the hand pump, the slot holds the pump, §7.18). Switch with 1/2/3/4 or the mouse wheel. Can't take the mug out with sand in hand.
- Hands: E scoops at the hourglass, click throws. Mug: E fills at the pond, click drinks (F removed).
- Hand poses: relaxed, pinching a heap of grains (size grows with carried sand, grains trickle), mug grip.
  Animations: walk bob, switch (drop and raise), throw flick with a spray of grains, drink (lift and tilt).

### 7.15 Falling in and swimming (part 4)
- **Walking is unchanged:** you slide along the edge of deep water and never fall in by walking. Only a jump that
  comes down over deep water (not walkable) drops you in: `swimming = true`, body at sea level, a small splash of
  white/blue droplets just ahead of you.
- **Swimming:** free movement over water (solid things still block), `SWIM_SPEED` 2.0 m/s, Shift `SWIM_SPRINT` 2.8 m/s.
  No jumping. The camera eye drops to `SWIM_EYE_HEIGHT` 0.25 m and bobs 0.05 m at 0.5 Hz. A light blue-green tint
  covers the screen edges. Thirst drains at the normal rate.
- **Climbing out:** a swim step onto a walkable cell (including wading cells) puts you on the ground there
  (`swimming = false`, `lastSafe` updated).
- **Hands:** lowered out of view while swimming; scooping, throwing (the hotbar shakes), drinking, filling the mug
  and depositing do nothing. The throw ring is hidden.
- **Health:** `health` 0..`HEALTH_MAX` (100) in the survival state, saved with the game (old saves load at full).
  Swimming drains `SWIM_DAMAGE` 10/s (a full bar lasts 10 s); on land it refills at `HEALTH_REGEN` 15/s. The red bar
  (heart icon) shows above the water bar only when health is below max; a red vignette grows as it drops.
  At 0 you pass out ("You were dragged under…", blue overlay), wake at home losing carried sand, with full health.
  The rules are pure functions in `game/survival.js` (`tickHealth`).
- **Saving:** the save keeps `lastSafe`. If the saved position isn't walkable (saved mid-swim) the game loads at
  `lastSafe`, or at home if that is gone too: it never loads into the water.
- Still to come with the monsters: a monster grabs and pulls you under if you stay in too long.

### 7.13 Saving
Auto-save to the browser regularly; continue from the main menu. Upgrades and banked sand are saved too.

### 7.14 Workbench and skill tree (part 5, designer request)
A workbench stands on the home island, 15 m from the hourglass, a little left of where you wake up. Walk up:
F puts the sand in your hand into the bench (the "bank"), E opens the skill tree.
While you're close enough to use it, a small counter floats above the table showing how much sand is in it.
The only on-screen text prompts in the game are these key prompts (E / F at the workbench, E at the hourglass
and at the pond with the mug out); there are no tutorial hints (designer request). You pay for
upgrades with banked sand for now; money from the steam loop (7.5) replaces this later.
While the screen is open you don't move or get thirsty, but the hourglass keeps dripping.
Five branches, each a ladder (first step cheap, then steadily more expensive):
- **Hourglass crack:** sand per minute 8 → 15 → 27 → 45 → 72 → 120 (costs 4, 12, 30, 70, 150)
- **Sand tools** (the §7.3 ladder with carrying merged in, designer request): each step carries more and throws more.
  On the workbench (paid with sand): One hand (carry 2, throw 1) → Both hands (4, 2) → Work gloves (5, 3) →
  Spoon (6, 4) → Toy shovel (8, 5); costs 3, 6, 12, 25. Then in the shop, paid with money (designer request):
  Shovel (10, 8) → Sand sack (20, shovel 8) → Bucket (24, 12), then wheelbarrow, cannon, truck, big machine. From the spoon on,
  the tool sits in hotbar slot 3 and is drawn in your hand with its own scoop and throw swing. A tool always holds at
  least one full load. Old saves: the tool moves to its new step and Carry upgrades are refunded as banked sand.
- **Boots:** wade 0.6 → 1.2 → 2 → 3 m out from land (5, 18, 45)
- **Mug:** 3 → 4 → 6 → 8 sips (5, 16, 40)
What you buy shows on you (designer request): bare skin and a shirt sleeve until the work gloves; Both hands adds a
mirrored left hand that carries, scoops and throws with the right; the sand sack sits over the left shoulder and
swells as it fills; a carry counter next to the hotbar shows what you carry in and how full it is (e.g. "5 / 8"); the big mug is bigger blue enamel, the bottle is see-through (water level visible), the canteen a round
cloth-covered flask. Hotbar icons change to match.
All numbers live in `src/game/upgrades.js`.

### 7.16 Wall and draining (money loop, slice A)
First half of the §7.5 loop: place the wall, pump (scoop) the water out with the mug, walk on the drained seabed. The
evaporator that turns the seawater into money comes next (slice B). No tutorial text: only short key prompts.
- **Buying:** a workbench branch `wall`: level 0 "No wall", level 1 **Sandbag wall**, 20 sand (`upgrades.js`). Gives
  `wall: 'sandbag'`, `wallRadius` 3.2 m (octagon circumradius), `wallWater` 40. Stone, metal and giant walls come with the
  money shop (a "later" note in the tree). Old saves have no wall level (load as 0).
- **Slot 4:** locked until bought. Held, it is a small burlap sandbag hanging from your fist. While the wall stands in
  the water the slot is dimmed and holding it shows the empty hand.
- **Placing:** with slot 4 out and no wall placed, a see-through octagon ghost shows on the water, a corner 0.6 m in front
  of you (centre `radius + 0.6` m ahead). It is green when **valid**: the centre is deep water (not walkable); part of the
  outline touches your land (a sample is walkable, or dry land is within 1.5 m); and at least 70 % of the inside is sea
  (checked every 0.1 s). Otherwise red. Click places it (invalid: the hotbar shakes). One wall exists for now.
- **The wall:** eight straight sides of stacked low-poly sandbags (0.55 × 0.2 × 0.7 m burlap pillows, one InstancedMesh),
  from the sea floor up to **+0.6 m**. Its **top is ground** you can walk on (a 0.7 m wide band on the outline, ground
  height 0.6 m), reached from the beach, and solid to swimming. A drop bigger than 0.8 m off a bag edge is a fall, a
  smaller one just follows the ground.
- **Water inside:** the enclosure holds `water` units ("sips"): **40** for the sandbag wall (`WALL_WATER`). The water
  surface inside sits between sea level (full) and the lowest sea floor inside (`floor`, empty): level = floor × (1 − water/40).
  A full enclosure is sea you cannot enter. Drained, every cell whose ground is above the level is dry and walkable
  (the seabed itself, below sea level). Sand thrown in works as normal. Picking the wall up puts the sea back (you
  end up swimming if you stood on it or inside).
- **Scooping:** mug out, looking at the water inside (a ray of up to 4.5 m meets the surface inside the octagon): E scoops
  `mugSips` units (as much as the mug takes and the wall has left) and fills the mug with **seawater** (`surv.mugSalt`).
  Hint `E — scoop seawater` while it applies. Seawater cannot be drunk (hold-click does nothing); the pond (E) replaces
  anything in the mug with fresh water; scooping into a mug that holds fresh water is refused (the hotbar shakes) unless it
  is empty; scooping into a salty, part-full mug tops it up. In the mug and on the hotbar dots seawater is grey-green
  instead of blue. Slice B pours `surv.mugSips` of it into the evaporator with F.
- **Drawing:** the ocean sphere's shader discards fragments inside the octagon while any water has been taken out, a small
  octagonal water disc is drawn at the current inner level (hidden when empty); the bags hide the seam.
- **Next to the island:** the island works as part of the wall. A bag column is not drawn when the terrain without the wall
  is at or above sea level (>= 0.05 m) at its centre and both ends (`columnOnLand`); shoreline columns stay so no gap shows
  where water meets land. Decided when the wall is placed or loaded. The walk band only raises ground that is below sea
  level, so on land the ground is unchanged and the wall top starts where the bags start.
- **Picking up:** E with slot 4 out within 3 m of the outline; hint `E — pick up the wall`.
- **Saving:** the placed wall (centre direction, rotation, water left, floor) and the mug's `mugSalt`; old saves load with no wall.
- **Admin (F3):** shows the water left in the wall and its current level.

### 7.17 Evaporator and money (money loop, slice B)
Second half of the loop for now: carry the seawater to the evaporator and turn it into coins. The shop that spends the
coins is the next slice; nothing spends them yet. No tutorial text: only a key prompt and small counters.
- **Where:** `EVAPORATOR_SPOT` = 13 m from the pole at compass 4.35 rad (west of the hourglass; clear of the pond, palms,
  pillars, the workbench and the spawn spot). Solid (circle obstacle, radius 0.95 m), like the workbench. Its front faces the hourglass.
- **Model** (`render/evaporator.js`): a brick furnace (1.3 × 0.8 × 1.0 m) with a stone top, a fire opening at the front,
  a grey metal boiling tank on top (with a lid and a side valve) and a chimney pipe rising behind it. While boiling the coals glow
  orange and a flame flickers; steam is a pool of 8 low-poly white puffs that rise from the chimney, grow and fade over 3.2 s.
  When the tank is empty the fire dies down and the steam stops (puffs finish their rise). Nothing is allocated per frame.
- **Pouring:** F within `EVAP_RANGE` = 2.8 m of the evaporator with the mug out holding **seawater** pours **all** of it in:
  `tank += mugSips`, the mug is empty (`mugSips` 0, `mugSalt` false), the hands play the throw flick. Only what fits goes in
  (tank `EVAP_TANK` = 30 sips); the rest stays in the mug. Fresh water, an empty mug or a full tank: nothing, the hotbar shakes.
- **Boiling:** `EVAP_RATE` = 0.5 sips/s, `MONEY_PER_SIP` = 1 coin, so a full 30-sip tank takes 60 s and pays 30 coins. It boils
  while you are at the workbench, in the menus, and **while the game is closed** (on load, the time since the save, capped at
  `EVAP_OFFLINE_MAX` = 12 h, is boiled). Pure rules in `game/evaporator.js`: `newEvaporator()`, `pour(evap, surv)`,
  `tickEvaporator(evap, dt)` (returns whole coins; fractions are kept in `coinFrac`), `catchUp`.
- **Money:** a top-level save value `money` (whole coins). The HUD shows a gold coin and the number at the top right once you
  have any money or have used the evaporator; a "+n" floats under it and the counter bounces when coins come in.
  The workbench still uses sand as its currency.
- **Floating label:** near the evaporator (within `EVAP_RANGE`, hidden in menus) a water-drop icon with "12 / 30" floats above
  it. It shares the generic `createFloatLabel` with the workbench's sand counter.
- **Key prompt:** `F — pour seawater in`, only with the mug out holding seawater, near the evaporator, with room in the tank.
- **Saving:** `money`, and `evap` = `{tank, coinFrac, used, at}`; old saves load with 0 money and an empty tank.
- **Admin (F3):** shows the tank level and the money.

### 7.18 Shop and hand pump (money loop, slice C)
Spend the coins: a market stall on the island sells the next sand tools and the first pump. No tutorial text: key prompts at
things, the shop cards, and small counters only.
- **Stall:** `SHOP_SPOT` = 14 m from the pole at compass 3.15 rad (south of the hourglass; at least 8 m from palms, pond,
  pillars, spawn, workbench and evaporator). Solid (circle obstacle, radius 1.5 m). `render/shop.js`: wooden counter, four posts,
  a striped red and cream cloth awning with a valance, goods on the counter (a small shovel, a sack of sand, a bucket) and a
  gold coin sign that sways on two cords. Its front faces the hourglass. About 45 meshes, nothing allocated per frame.
- **Opening it:** E within `SHOP_RANGE` = 3.2 m of the stall; the key prompt is `E — open the shop`. The screen (`ui/shop.js`) looks
  like the workbench: wooden board with a striped awning strip, a coin counter, two columns (Sand tools, Pump), cards with drawn
  icons, the price next to a coin, a Buy button. A card is greyed with a padlock while the step before it (or the wall) is missing,
  greyed price when you can't afford it (buying shakes the coin counter), a tick and "Owned" colouring once bought. The last
  workbench step (Toy shovel) and the mug are shown as the base of each ladder. Pointer lock and pause behave exactly like the
  workbench (the cursor is freed; E, Esc or the Close button leave; the world keeps running, you don't move or get thirsty).
- **Prices (coins, `SHOP_PRICES` in `config.js`):** Shovel 40, Sand sack 90, Bucket 180, Hand pump 50.
- **Sand tools:** bought in order after the workbench ladder is at its last step (Toy shovel): Shovel (carry 10, throw 8) →
  Sand sack (carry 20, throw 8, the sack look over your shoulder) → Bucket (carry 24, throw 12). They are `SHOP_TOOLS` in
  `game/upgrades.js`; what you own is `upgrades.shop.tool` (0..3) and `statsFor` lets the owned shop step override the tool stats
  (so the hands, hotbar and carry counter follow). The workbench column shows them as dashed "in the shop" nodes, filled once bought.
  The workbench's own `levels.tool` still ends at the toy shovel (old saves keep loading; the old refund of a bench-bought
  shovel/sack/bucket is unchanged).
- **Hand pump** (pump ladder step 1; the mug is step 0): needs the sandbag wall (`levels.wall >= 1`), `upgrades.shop.pump` 0 or 1.
  - **Slot 4 is shared:** until the wall is placed it holds the wall (as before). Once the wall stands, slot 4 holds the pump
    (if owned; if not owned it keeps the dimmed "placed" look). E near the wall with slot 4 out still picks the wall up either way
    (then slot 4 is the bag again). The hotbar slot shows a nozzle-and-coiled-hose icon with a fill bar for the tank.
    `game/inventory.js`: `held(inv)` returns `'pump'` for slot 4 when `inv.pump && inv.wallPlaced`.
  - **Pumping** (`game/pump.js`): aim at the water inside **your** wall within `PUMP_REACH` = 5 m (`pumpAim`, the same idea as the
    mug's scoop ray but it returns the surface point) and hold the click: `PUMP_RATE` = 2.5 sips/s move from the enclosure to the
    pump's own tank (`PUMP_TANK` = 20 sips, saved as top-level `pump.tank`), until the tank is full or the enclosure is empty.
    Not aimed at valid water: the hose hangs and the click does nothing (no text).
  - **Emptying:** F near the evaporator (`EVAP_RANGE`) with the pump out pours the tank in (only what fits; the rest stays in the
    pump) through the shared `pourAmount(evap, amount)`; the mug path is unchanged. Prompt: `F — empty the pump`.
  - **Look** (`render/hands.js` nozzle + `render/pumpView.js` hose): in the right hand a chunky red plastic nozzle grip with
    black ridges and a black ring and a short silver end. From its tip a translucent grey-white hose (28 segments × 8 sides, one
    CatmullRom curve rewritten in place every frame, no allocation) with red cuffs every 0.38 m runs down and forward to a metal
    intake pipe with a red collar standing on the water where you aim (or hanging in front of you, swaying, when nothing is aimed). The
    hose is drawn in the world scene; its start is the nozzle tip projected from the hands' camera (the fields of view differ, so the
    position is scaled to land on the same screen spot). While pumping: bright blue blobs run up the hose (a scrolling texture on a thinner
    inner tube), the hose wobbles, white specks swirl in toward the intake with a few hopping droplets and two ripple rings.
- **Saving:** `upgrades.shop` ({tool, pump}) and `pump` ({tank}); older saves load with nothing bought and an empty pump.
- **Not yet:** treasure and the shelf, more pumps (foot, motor, double, giant), wall and evaporator upgrades, the suit.

## 8. Build stages (each playable)

1. **Core**: planet with curved horizon, home island, hourglass sand pile,
   pond + mug, pick up and throw sand, land rising out of water, walk on new
   land, heat/water meter, chunked terrain + culling, save/load.
   **Test pace:** stage 1 uses a temporary generous throw (no tool ladder yet)
   so the designer can quickly see land grow and walk on it. The real slow
   start (bare hands, 1–2 grains) comes in with stage 2's tool ladder.
2. **Money & upgrades**: wall, pumps, evaporator, steam sales, treasure, shelf,
   shop, tool/suit/mug/hourglass ladders.
3. **Stations & rings**: planet meter, ring unlocks, station outlines/build/upgrade.
4. **Night & combat**: day/night cycle, monsters, sand gun + mods.
5. **Boss & ending**.

The first implementation plan covers **stage 1** only; later stages get their
own plans after the designer plays the previous one.

## 9. Decided by the designer
Everything in §3, §5.2 rings, §7 ladders (tools, pumps ×7, wall octagon &
sandbag start, motor pump burns sand, evaporator → steam → money, suit with back
tank, stations built with sand/upgraded with money, gun mods), small-patch
monsters, harder further out, boss + fill lair ending, long game, curved planet,
culling for performance.

## 10. Our calls (designer can override)
- Three.js in browser, keyboard + mouse, bright low-poly style.
- Specific suit/mug/hourglass/wall/station steps listed above were proposed by
  us and accepted in conversation; exact names may change.
- Evaporator is upgradeable.
- Death penalty: wake up at home, lose carried sand/cargo only.
- Home island at a pole; rings measured by distance from it.

## 11. Left to the builder
- Engine architecture, terrain data structure on the sphere, chunk sizes, LOD.
- All numbers: prices, drain rates, sand amounts, day length, planet size —
  tuned so the full game takes several hours.
- Exact occlusion approach, as long as performance targets hold.
- Art, sound, UI layout (keep it bright and calm).
