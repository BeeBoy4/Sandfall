// What's in your hand. One thing at a time: gloved hands for sand, the mug, or your sand tool (spoon, shovel…).
// Pure rules, no DOM: the hotbar UI and the first-person hands read from this.

export const SLOTS = [
  { id: 'hands', key: '1' },
  { id: 'mug', key: '2' },
  { id: 'tool', key: '3' }, // locked until you make your first tool at the workbench
  { id: 'wall', key: '4' }, // locked until you buy the wall upgrade; once the wall stands (and you own the hand pump) it holds the pump
];

export function newInventory() { return { slot: 0, tool: null, wall: null, wallPlaced: false, pump: false }; }
/** Slot 4 is the wall until it is placed; after that it holds the hand pump (when you own one). */
export function slot4(inv) { return inv.pump && inv.wallPlaced ? 'pump' : 'wall'; }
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
  if (action === 'drink' || action === 'fillMug' || action === 'scoopSea') return h === 'mug' ? null : 'needMug';
  if (action === 'placeWall' || action === 'pickUpWall') return h === 'wall' ? null : 'needWall';
  return null;
}
