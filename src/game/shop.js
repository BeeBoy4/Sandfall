// The shop (design §7.18): things bought with money. Pure rules, no DOM.
//   Sand tools continue the workbench ladder (Shovel → Sand sack → Bucket, in order, after the Toy shovel);
//   the pump ladder (Hand pump → Foot pump → Motor pump, then Double motor pump and Giant pump marked 'soon') needs the sandbag wall for its first step
//   and each step the one before it; a new pump replaces the old one; the furnace has three ladders (size, speed, money) of 5 steps,
//   each step bought in order on its own ladder and paid in coins AND sand (the workbench's bank, `up.bank`).
//   the treasure net has 3 steps (Small net, Fishing net, Big net: how many finds the bag holds, TREASURE.net), each needing the one before.
// What you own is kept in `up.shop` ({ tool: 0..3, pump: 0..5, net: 0..3, furnace: { size, speed, money } }, see upgrades.js); money is `wallet.money`.
import { SHOP_PRICES, FURNACE, FURNACE_MAX, TREASURE, PUMPS } from '../config.js';
import { SHOP_TOOLS, BRANCHES } from './upgrades.js';
import { sellOne, sellAll, bagCounts, bagValue } from './treasure.js';

const LAST_BENCH_TOOL = BRANCHES.find((b) => b.id === 'tool').levels.length - 1;

/** Everything on the shelf, in display order. `group` is the row it is shown in. */
export const SHOP_ITEMS = [
  { id: 'shovel', group: 'tool', step: 1, name: 'Shovel', price: SHOP_PRICES.shovel, icon: 'shovel', info: SHOP_TOOLS[0] },
  { id: 'sack', group: 'tool', step: 2, name: 'Sand sack', price: SHOP_PRICES.sack, icon: 'sack', info: SHOP_TOOLS[1] },
  { id: 'bucket', group: 'tool', step: 3, name: 'Bucket', price: SHOP_PRICES.bucket, icon: 'bucket', info: SHOP_TOOLS[2] },
];
PUMPS.forEach((p, i) => SHOP_ITEMS.push({ id: p.id, group: 'pump', step: i + 1, name: p.name, price: i === 0 ? SHOP_PRICES.pump : p.price, icon: p.kind === 'hand' ? 'pump' : p.kind, info: null, soon: !!p.soon, pump: p }));
TREASURE.net.forEach((n, i) => SHOP_ITEMS.push({ id: 'net' + (i + 1), group: 'net', step: i + 1, name: n.name, price: n.price, icon: 'net', stat: `carry ${n.capacity} finds` }));
// the furnace: ids size1..size5, speed1..speed5, money1..money5 (group 'furnace', `ladder` says which)
const LADDER_NAME = { size: 'Pot size', speed: 'Fire speed', money: 'Coin rate' };
const LADDER_STAT = { size: (v) => `tank ${v}`, speed: (v) => `${v} ${v === 1 ? 'sip' : 'sips'} / s`, money: (v) => `${v} ${v === 1 ? 'coin' : 'coins'} a sip` };
for (const ladder of ['size', 'speed', 'money']) {
  for (let step = 1; step <= FURNACE_MAX; step++) {
    const [price, sand] = FURNACE.prices[step - 1];
    SHOP_ITEMS.push({ id: ladder + step, group: 'furnace', ladder, step, name: `${LADDER_NAME[ladder]} ${step}`, price, sand, icon: ladder, stat: LADDER_STAT[ladder](FURNACE[ladder][step]) });
  }
}
/** What the three ladders give at a level, as the text on a card. */
export const furnaceText = (ladder, level) => LADDER_STAT[ladder](FURNACE[ladder][level]);
export const shopItem = (id) => SHOP_ITEMS.find((i) => i.id === id) || null;

/** How many steps of an item's ladder you own. */
export function ownedSteps(up, item) {
  if (item.group === 'furnace') return up.shop?.furnace?.[item.ladder] || 0;
  return up.shop?.[item.group] || 0;
}
export function owns(up, item) { return ownedSteps(up, item) >= item.step; }

/** Can this be bought yet? true when the step before it is owned. */
export function unlocked(up, item) {
  if (item.group === 'tool') return item.step === 1 ? up.levels.tool >= LAST_BENCH_TOOL : (up.shop?.tool || 0) >= item.step - 1;
  if (item.group === 'furnace' || item.group === 'net') return ownedSteps(up, item) >= item.step - 1; // each step needs the one before on its own ladder
  return item.step === 1 ? up.levels.wall >= 1 : ownedSteps(up, item) >= item.step - 1 && up.levels.wall >= 1; // the first pump needs the sandbag wall, each next one the pump before it
}

/** 'owned' | 'soon' (in the data, not for sale yet) | 'locked' | 'poor' | 'ready' ('poor': not enough coins, or for the furnace not enough banked sand) */
export function itemState(up, money, item) {
  if (owns(up, item)) return 'owned';
  if (item.soon) return 'soon';
  if (!unlocked(up, item)) return 'locked';
  if (money + 1e-9 < item.price || (item.sand && (up.bank || 0) + 1e-9 < item.sand)) return 'poor';
  return 'ready';
}

/** Buy by id with wallet.money (and, for the furnace, sand from up.bank). Returns {ok:true} or {ok:false, reason:'unknown'|'owned'|'soon'|'locked'|'poor'}. */
export function buyItem(up, wallet, id) {
  const item = shopItem(id);
  if (!item) return { ok: false, reason: 'unknown' };
  const st = itemState(up, wallet.money, item);
  if (st !== 'ready') return { ok: false, reason: st };
  wallet.money -= item.price;
  if (item.sand) up.bank = Math.max(0, up.bank - item.sand);
  if (item.group === 'furnace') up.shop.furnace[item.ladder] = item.step; else up.shop[item.group] = item.step;
  return { ok: true };
}

// ---- selling treasure (design §7.19): finds in the bag turn into coins at their value ----
export { bagCounts, bagValue };
/** Sell one find of a kind from the bag. Returns {ok:true, coins} or {ok:false}. */
export function sellFind(treasure, wallet, kind) { const coins = sellOne(treasure, wallet, kind); return coins > 0 ? { ok: true, coins } : { ok: false }; }
/** Sell everything in the bag. Returns {ok:true, coins} or {ok:false} when the bag is empty. */
export function sellEverything(treasure, wallet) { const coins = sellAll(treasure, wallet); return coins > 0 ? { ok: true, coins } : { ok: false }; }
