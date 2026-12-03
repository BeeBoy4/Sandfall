// What's in your hand. One thing at a time: bare (gloved) hands for sand, or the mug.
// Pure rules, no DOM: the hotbar UI and the first-person hands read from this.

export const SLOTS = [
  { id: 'hands', key: '1' },
  { id: 'mug', key: '2' },
  { id: 'locked', key: '3' }, // tools come later (spoon, shovel…)
];

export function newInventory() { return { slot: 0 }; }
export function held(inv) { return SLOTS[inv.slot].id; }

/** Try to put slot i in your hand. Returns {ok:true} or {ok:false, reason:'handFull'|'locked'}. */
export function selectSlot(inv, i, sand) {
  if (i === inv.slot) return { ok: true };
  if (SLOTS[i].id === 'locked') return { ok: false, reason: 'locked' };
  if (held(inv) === 'hands' && sand.carried > 0) return { ok: false, reason: 'handFull' };
  inv.slot = i;
  return { ok: true };
}

/** Mouse wheel: next/previous usable slot (skips locked ones), wrapping around. */
export function cycleSlot(inv, dir, sand) {
  const n = SLOTS.length;
  let i = inv.slot;
  for (let k = 0; k < n; k++) {
    i = (i + (dir > 0 ? 1 : -1) + n) % n;
    if (SLOTS[i].id !== 'locked') return selectSlot(inv, i, sand);
  }
  return { ok: true };
}

/** null if the action is allowed with what's in hand, else why not ('needHands' | 'needMug'). */
export function actionBlock(inv, action) {
  const h = held(inv);
  if (action === 'scoop' || action === 'throw') return h === 'hands' ? null : 'needHands';
  if (action === 'drink' || action === 'fillMug') return h === 'mug' ? null : 'needMug';
  return null;
}
