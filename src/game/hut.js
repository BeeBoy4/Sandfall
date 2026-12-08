// The shop hut's lock (pure rules, no DOM). The hut's door is chained and padlocked until you buy the Hut key at the
// workbench (60 sand, a normal workbench node: `key` in upgrades.js) and use it at the door. The key is used up for good.
//   hut = { key: bool (you carry the key), unlocked: bool (the door is open for good) }
export const newHut = () => ({ key: false, unlocked: false });

/** The workbench sold you the key. Nothing happens once the hut is open. */
export function giveKey(hut) {
  if (hut.unlocked) return false;
  hut.key = true;
  return true;
}

/** Does the workbench still offer the Hut key (its small buy row)? Not once you own it, carry it, or the hut is open. */
export function keyOffer(up, hut) {
  return !hut.unlocked && !hut.key && !((up?.levels?.key || 0) >= 1);
}

/** Why the door can't be unlocked right now: 'open' (already unlocked) or 'nokey', or null when it can. */
export function unlockBlock(hut) {
  if (hut.unlocked) return 'open';
  if (!hut.key) return 'nokey';
  return null;
}

/** Use the key on the padlock: the key is gone and the hut stays open. */
export function unlock(hut) {
  const why = unlockBlock(hut);
  if (why) return { ok: false, reason: why };
  hut.key = false; hut.unlocked = true;
  return { ok: true };
}

/** The door prompt: '' once open, 'E — unlock' with the key, else 'Locked'. */
export function doorPrompt(hut) {
  if (hut.unlocked) return '';
  return hut.key ? 'E — unlock' : 'Locked';
}

/** Did this save buy anything in the money shop (a tool, a pump, a net, any furnace or cauldron step)? Then the hut was open to them. */
export function hasShopPurchase(upgrades) {
  const s = upgrades?.shop;
  if (!s) return false;
  const sum = (o) => Object.values(o || {}).reduce((a, v) => a + (v > 0 ? v : 0), 0);
  return (s.tool || 0) > 0 || (s.pump || 0) > 0 || (s.net || 0) > 0 || sum(s.furnace) > 0 || sum(s.cauldron) > 0;
}

export function hutToSave(hut) { return { key: !!hut.key, unlocked: !!hut.unlocked }; }

/** Load the lock from a save (`d`, may be missing) with the loaded (sanitized) upgrades: an older save that already bought anything in the shop
 *  has the hut open; a key you paid for at the bench but did not use yet is still in your pocket. Also marks the bench's key node as owned when the hut is open. */
export function hutFromSave(d, upgrades) {
  const h = newHut();
  const unlocked = d?.unlocked === true || hasShopPurchase(upgrades);
  if (unlocked) {
    h.unlocked = true;
    if (upgrades?.levels && !(upgrades.levels.key >= 1)) upgrades.levels.key = 1; // the bench shows the key as owned (no refund, no charge)
  } else {
    h.key = d?.key === true || (upgrades?.levels?.key || 0) >= 1;
  }
  return h;
}
