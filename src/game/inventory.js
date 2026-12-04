// What's in your hand. One thing at a time: gloved hands for sand, the mug, or your sand tool (spoon, shovel…).
// Pure rules, no DOM: the hotbar UI and the first-person hands read from this.

export const SLOTS = [
  { id: 'hands', key: '1' },
  { id: 'mug', key: '2' },
  { id: 'tool', key: '3' }, // locked until you make your first tool at the workbench
  { id: 'wall', key: '4' }, // locked until you buy the wall upgrade. Wall not placed: the wall. Placed: the scoop pail (free with the wall) until
  // you own the hand pump; then the pump while you carry it and your free hand once it stands on the wall (the pail is gone for good).
];

/** wallPlaced: the wall stands in the water; pump: you own the hand pump; pumpPlaced: it stands on the wall (not in your hand). */
export function newInventory() { return { slot: 0, tool: null, wall: null, wallPlaced: false, pump: false, pumpPlaced: false }; }
/** Slot 4: 'wall' until the wall is placed; then, once you own the hand pump, 'pump' while you carry it and 'hand' (your empty hand,
 *  which works the placed pump) once it stands on the wall; without the pump, the scoop pail. */
export function slot4(inv) {
  if (!inv.wallPlaced) return 'wall';
  return inv.pump ? (inv.pumpPlaced ? 'hand' : 'pump') : 'pail';
}
export function held(inv) { const id = SLOTS[inv.slot].id; return id === 'wall' ? slot4(inv) : id; }
/** Is slot i usable yet? */
export function unlocked(inv, i) {
  const id = SLOTS[i].id;
  return id === 'tool' ? !!inv.tool : id === 'wall' ? !!inv.wall : true;
}
/** Hands and tools hold sand; the mug doesn't. */
export const holdsSand = (id) => id === 'hands' || id === 'tool';

/** Try to put slot i in your hand. Returns {ok:true} or {ok:false, reason:'handFull'|'locked'}. */
export function selectSlot(inv, i, sand) {
  if (i === inv.slot) return { ok: true };
  if (!unlocked(inv, i)) return { ok: false, reason: 'locked' };
  if (holdsSand(held(inv)) && sand.carried > 0) return { ok: false, reason: 'handFull' };
  inv.slot = i;
  return { ok: true };
}

/** Mouse wheel: next/previous usable slot (skips locked ones), wrapping around. */
export function cycleSlot(inv, dir, sand) {
  const n = SLOTS.length;
  let i = inv.slot;
  for (let k = 0; k < n; k++) {
    i = (i + (dir > 0 ? 1 : -1) + n) % n;
    if (unlocked(inv, i)) return selectSlot(inv, i, sand);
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
  if (action === 'pickUpWall') return h === 'pail' || h === 'pump' || h === 'hand' ? null : 'needWall';
  return null;
}
