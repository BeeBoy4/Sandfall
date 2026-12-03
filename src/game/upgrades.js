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
    show: (l) => `${Math.round(l.pileRate * 60)} sand / min`,
  },
  {
    id: 'carry', title: 'Carry', unit: 'sand',
    levels: [
      { name: 'One hand', carryMax: CARRY_MAX },
      { name: 'Both hands', carryMax: 4 },
      { name: 'Pockets', carryMax: 7 },
      { name: 'Sand pouch', carryMax: 12 },
      { name: 'Sand sack', carryMax: 20 },
    ],
    costs: [3, 10, 25, 60],
    show: (l) => `carry ${l.carryMax} sand`,
  },
  {
    id: 'throw', title: 'Throw', unit: 'sand',
    levels: [
      { name: 'Pinch', throwAmount: THROW_AMOUNT, throwRadius: THROW_RADIUS },
      { name: 'Handful', throwAmount: 2, throwRadius: 1.4 },
      { name: 'Double handful', throwAmount: 3, throwRadius: 1.7 },
      { name: 'Big scoop', throwAmount: 5, throwRadius: 2.1 },
    ],
    costs: [6, 20, 50],
    show: (l) => `${l.throwAmount} sand per throw`,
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
    show: (l) => `wade ${l.wadeDist} m out`,
  },
  {
    id: 'mug', title: 'Mug', unit: 'sips',
    levels: [
      { name: 'Small mug', mugSips: MUG_SIPS },
      { name: 'Big mug', mugSips: 4 },
      { name: 'Water bottle', mugSips: 6 },
      { name: 'Canteen', mugSips: 8 },
    ],
    costs: [5, 16, 40],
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
  for (const b of BRANCHES) {
    const l = d.levels?.[b.id];
    if (Number.isInteger(l)) up.levels[b.id] = Math.max(0, Math.min(b.levels.length - 1, l));
  }
  return up;
}
