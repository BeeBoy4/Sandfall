// The shop (design §7.18): things bought with money. Pure rules, no DOM.
//   Sand tools continue the workbench ladder (Shovel → Sand sack → Bucket, in order, after the Toy shovel);
//   the hand pump is step 1 of the pump ladder and needs the sandbag wall.
// What you own is kept in `up.shop` ({ tool: 0..3, pump: 0|1 }, see upgrades.js); money is `wallet.money`.
import { SHOP_PRICES } from '../config.js';
import { SHOP_TOOLS, BRANCHES } from './upgrades.js';

const LAST_BENCH_TOOL = BRANCHES.find((b) => b.id === 'tool').levels.length - 1;

/** Everything on the shelf, in display order. `group` is the row it is shown in. */
export const SHOP_ITEMS = [
  { id: 'shovel', group: 'tool', step: 1, name: 'Shovel', price: SHOP_PRICES.shovel, icon: 'shovel', info: SHOP_TOOLS[0] },
  { id: 'sack', group: 'tool', step: 2, name: 'Sand sack', price: SHOP_PRICES.sack, icon: 'sack', info: SHOP_TOOLS[1] },
  { id: 'bucket', group: 'tool', step: 3, name: 'Bucket', price: SHOP_PRICES.bucket, icon: 'bucket', info: SHOP_TOOLS[2] },
  { id: 'pump', group: 'pump', step: 1, name: 'Hand pump', price: SHOP_PRICES.pump, icon: 'pump', info: null },
];
export const shopItem = (id) => SHOP_ITEMS.find((i) => i.id === id) || null;

export function owns(up, item) {
  return item.group === 'tool' ? (up.shop?.tool || 0) >= item.step : (up.shop?.pump || 0) >= item.step;
}

/** Can this be bought yet? true when the step before it is owned. */
export function unlocked(up, item) {
  if (item.group === 'tool') return item.step === 1 ? up.levels.tool >= LAST_BENCH_TOOL : (up.shop?.tool || 0) >= item.step - 1;
  return up.levels.wall >= 1; // the pump needs the sandbag wall
}

/** 'owned' | 'locked' | 'poor' | 'ready' */
export function itemState(up, money, item) {
  if (owns(up, item)) return 'owned';
  if (!unlocked(up, item)) return 'locked';
  return money + 1e-9 < item.price ? 'poor' : 'ready';
}

/** Buy by id with wallet.money. Returns {ok:true} or {ok:false, reason:'unknown'|'owned'|'locked'|'poor'}. */
export function buyItem(up, wallet, id) {
  const item = shopItem(id);
  if (!item) return { ok: false, reason: 'unknown' };
  const st = itemState(up, wallet.money, item);
  if (st !== 'ready') return { ok: false, reason: st };
  wallet.money -= item.price;
  if (item.group === 'tool') up.shop.tool = item.step; else up.shop.pump = item.step;
  return { ok: true };
}
