// What's in your hand. One thing at a time: gloved hands for sand, the mug, or your sand tool (spoon, shovel…).
// Pure rules, no DOM: the hotbar UI and the first-person hands read from this.

export const SLOTS = [
  { id: 'hands', key: '1' },
  { id: 'mug', key: '2' },
  { id: 'tool', key: '3' }, // locked until you make your first tool at the workbench
  { id: 'wall', key: '4' }, // locked until you buy the wall upgrade. Wall not placed: the wall. Placed: the scoop pail (free with the wall) until
  // you own the hand pump; then the wall slot just shows the placed wall (dimmed) and you pick it up with E.
  { id: 'pump', key: '5' }, // locked until you own the hand pump: the pump while you carry it, your free hand (works the handle) once it stands on the wall
];

/** wallPlaced: the wall stands in the water; pump: you own the hand pump; pumpPlaced: it stands on the wall (not in your hand). */
export function newInventory() { return { slot: 0, tool: null, wall: null, wallPlaced: false, pump: false, pumpPlaced: false }; }
/** Slot 4: 'wall' until the wall is placed; once it stands, the scoop pail (no pump owned) or still 'wall' (pump owned: the pail is gone). */
export function slot4(inv) {
  if (!inv.wallPlaced) return 'wall';
  return inv.pump ? 'wall' : 'pail';
}
/** Slot 5: 'pump' while you carry the hand pump, 'hand' (your free hand, which works the handle) once it stands on the wall. */
export function slot5(inv) { return inv.pumpPlaced ? 'hand' : 'pump'; }
export function held(inv) { const id = SLOTS[inv.slot].id; return id === 'wall' ? slot4(inv) : id === 'pump' ? slot5(inv) : id; }
/** Is slot i usable yet? */
export function unlocked(inv, i) {
  const id = SLOTS[i].id;
  return id === 'tool' ? !!inv.tool : id === 'wall' ? !!inv.wall : id === 'pump' ? !!inv.pump : true;
}
/** Hands and tools hold sand; the mug doesn't. */
export const holdsSand = (id) => id === 'hands' || id === 'tool';

/** Try to put slot i in your hand. Returns {ok:true} or {ok:false, reason:'handFull'|'locked'|'tooMuch'}.
 *  toolLimit: what your sand tool can carry (upgrades.carryLimit(stats, 'tool')); more sand than that in hand keeps the tool out. */
export function selectSlot(inv, i, sand, toolLimit = Infinity, sackOwned = false) {
  if (i === inv.slot) return { ok: true };
  if (!unlocked(inv, i)) return { ok: false, reason: 'locked' };
  // with the sand sack the hands' sand lives in the sack (sand.sack) and stays there: only the tool's own load (sand.carried) keeps you from switching
  const loaded = sackOwned ? held(inv) === 'tool' && sand.carried > 0 : holdsSand(held(inv)) && sand.carried > 0;
  if (!sackOwned && SLOTS[i].id === 'tool' && sand.carried > toolLimit + 1e-9) return { ok: false, reason: 'tooMuch' };
  if (loaded) return { ok: false, reason: 'handFull' };
  inv.slot = i;
  return { ok: true };
}

/** Mouse wheel: next/previous usable slot (skips locked ones), wrapping around. */
export function cycleSlot(inv, dir, sand, toolLimit = Infinity, sackOwned = false) {
  const n = SLOTS.length;
  let i = inv.slot;
  for (let k = 0; k < n; k++) {
    i = (i + (dir > 0 ? 1 : -1) + n) % n;
    if (unlocked(inv, i)) return selectSlot(inv, i, sand, toolLimit, sackOwned);
  }
  return { ok: true };
}

/** null if the action is allowed with what's in hand, else why not ('needHands' | 'needMug'). */
export function actionBlock(inv, action) {
  const h = held(inv);
  if (action === 'scoop' || action === 'throw') return holdsSand(h) ? null : 'needHands';
  if (action === 'drink' || action === 'fillMug') return h === 'mug' ? null : 'needMug';
  if (action === 'scoopSea') return h === 'pail' ? null : 'needPail'; // seawater goes in the pail, never the mug
  if (action === 'placeWall') return h === 'wall' ? null : 'needWall';
  if (action === 'pickUpWall') return h === 'pail' || h === 'pump' || h === 'hand' || h === 'wall' ? null : 'needWall'; // (slot 4 with the wall placed and the pump owned reads 'wall')
  return null;
}
