// Workbench upgrades (the skill tree). Pure rules, no DOM. For now upgrades are paid with sand delivered to the
// bench (the "bank"); money from the steam loop replaces that later.
import { PILE_RATE, CARRY_MAX, THROW_AMOUNT, THROW_RADIUS, WADE_DIST, MUG_SIPS } from '../config.js';

/** Each branch: levels[0] is what you start with; costs[i] buys levels[i + 1]. */
export const BRANCHES = [
  {
    id: 'crack', title: 'Hourglass crack', unit: 'sand / min',
    levels: [
      { name: 'Hairline crack', pileRate: PILE_RATE },
      { name: 'Small crack', pileRate: 0.25 },
      { name: 'Wider crack', pileRate: 0.45 },
      { name: 'Second crack', pileRate: 0.75 },
      { name: 'Split glass', pileRate: 1.2 },
      { name: 'Broken bottom', pileRate: 2 },
    ],
    costs: [4, 12, 30, 70, 150],
    value: (l) => l.pileRate,
    show: (l) => `${Math.round(l.pileRate * 60)} sand / min`,
  },
  {
    id: 'carry', title: 'Carry', unit: 'sand',
    levels: [
      { name: 'One hand', carryMax: CARRY_MAX, carryLook: 'one' },
      { name: 'Both hands', carryMax: 4, carryLook: 'both' },
      { name: 'Pockets', carryMax: 7, carryLook: 'pockets' },
      { name: 'Sand pouch', carryMax: 12, carryLook: 'pouch' },
      { name: 'Sand sack', carryMax: 20, carryLook: 'sack' },
    ],
    costs: [3, 10, 25, 60],
    value: (l) => l.carryMax,
    show: (l) => `carry ${l.carryMax} sand`,
  },
  {
    // The sand-tool ladder (design §7.3). Bare hands and the glove throw from slot 1; from the spoon on, the tool
    // sits in slot 3 and throws more. Wheelbarrow, cannon, truck and the big machine come with money later.
    id: 'tool', title: 'Sand tools',
    levels: [
      { name: 'Bare hands', glove: false, tool: null, handAmount: THROW_AMOUNT, handRadius: THROW_RADIUS, toolAmount: 0, toolRadius: 0 },
      { name: 'Work glove', glove: true, tool: null, handAmount: 2, handRadius: 1.4, toolAmount: 0, toolRadius: 0 },
      { name: 'Spoon', glove: true, tool: 'spoon', handAmount: 2, handRadius: 1.4, toolAmount: 3, toolRadius: 1.6 },
      { name: 'Toy shovel', glove: true, tool: 'toyShovel', handAmount: 2, handRadius: 1.4, toolAmount: 5, toolRadius: 1.9 },
      { name: 'Shovel', glove: true, tool: 'shovel', handAmount: 2, handRadius: 1.4, toolAmount: 8, toolRadius: 2.3 },
      { name: 'Bucket', glove: true, tool: 'bucket', handAmount: 2, handRadius: 1.4, toolAmount: 12, toolRadius: 2.8 },
    ],
    costs: [5, 12, 30, 70, 150],
    value: (l) => Math.max(l.handAmount, l.toolAmount),
    show: (l) => (l.tool ? `${l.toolAmount} sand per throw (slot 3)` : `${l.handAmount} sand per throw`),
  },
  {
    id: 'boots', title: 'Boots', unit: 'm',
    levels: [
      { name: 'Bare feet', wadeDist: WADE_DIST },
      { name: 'Sandals', wadeDist: 1.2 },
      { name: 'Rubber boots', wadeDist: 2 },
      { name: 'Wading boots', wadeDist: 3 },
    ],
    costs: [5, 18, 45],
    value: (l) => l.wadeDist,
    show: (l) => `wade ${l.wadeDist} m out`,
  },
  {
    id: 'mug', title: 'Mug', unit: 'sips',
    levels: [
      { name: 'Small mug', mugSips: MUG_SIPS, mugLook: 'mug' },
      { name: 'Big mug', mugSips: 4, mugLook: 'bigMug' },
      { name: 'Water bottle', mugSips: 6, mugLook: 'bottle' },
      { name: 'Canteen', mugSips: 8, mugLook: 'canteen' },
    ],
    costs: [5, 16, 40],
    value: (l) => l.mugSips,
    show: (l) => `${l.mugSips} sips`,
  },
];
const byId = Object.fromEntries(BRANCHES.map((b) => [b.id, b]));

export function newUpgrades() {
  return { bank: 0, levels: Object.fromEntries(BRANCHES.map((b) => [b.id, 0])) };
}

/** The numbers the game uses, from the current levels. */
export function statsFor(up) {
  const s = {};
  for (const b of BRANCHES) {
    const lvl = b.levels[Math.min(up.levels[b.id] || 0, b.levels.length - 1)];
    for (const [k, v] of Object.entries(lvl)) if (k !== 'name') s[k] = v;
  }
  return s;
}

/** Cost of the next level of a branch, or null if it's maxed. */
export function nextCost(up, id) {
  const b = byId[id], l = up.levels[id];
  return l < b.costs.length ? b.costs[l] : null;
}

/** Buy the next level of a branch with banked sand. Returns {ok} or {ok:false, reason:'max'|'poor'}. */
export function buy(up, id) {
  const cost = nextCost(up, id);
  if (cost === null) return { ok: false, reason: 'max' };
  if (up.bank + 1e-9 < cost) return { ok: false, reason: 'poor' };
  up.bank = Math.max(0, up.bank - cost);
  up.levels[id]++;
  return { ok: true };
}

/** Put all the sand in your hand into the bench. Returns how much was deposited. */
export function deposit(up, sand) {
  const n = sand.carried;
  up.bank += n;
  sand.carried = 0;
  return n;
}

/** Validate/repair loaded data: unknown branches dropped, levels clamped, bank non-negative. */
export function sanitizeUpgrades(d) {
  const up = newUpgrades();
  if (!d || typeof d !== 'object') return up;
  if (Number.isFinite(d.bank) && d.bank > 0) up.bank = d.bank;
  // the first version had a 'throw' ladder (pinch → big scoop): carry its level over to the tool ladder
  if (d.levels && d.levels.tool === undefined && Number.isInteger(d.levels.throw)) d = { ...d, levels: { ...d.levels, tool: d.levels.throw } };
  for (const b of BRANCHES) {
    const l = d.levels?.[b.id];
    if (Number.isInteger(l)) up.levels[b.id] = Math.max(0, Math.min(b.levels.length - 1, l));
  }
  return up;
}

/** How much sand you can hold right now: a tool always fits at least one full load of its own. */
export function carryLimit(stats, holding) {
  return holding === 'tool' ? Math.max(stats.carryMax, stats.toolAmount) : stats.carryMax;
}
