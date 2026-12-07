// The fuel cauldron (design §7.21): a black iron cauldron in the work yard. F pours the recipe's three ingredients in (sand, a mug sip of
// drinking water, seawater); once all are in, hold click nearby for FUEL.stirTime seconds to stir; then it holds FUEL.batch fuel and E
// fills your fuel can (max FUEL.canMax) from it. The can feeds the motor pumps (game/pump.js addFuel). Pure rules, no DOM, no rendering.
import { FUEL } from '../config.js';

const fin = (x) => typeof x === 'number' && Number.isFinite(x);
const EPS = 1e-6;

/** sand / drink / sea: what is in the pot (units, mug sips, sips). stir: stirring progress 0..1 (only once the recipe is complete).
 *  fuel: finished fuel waiting in the pot. can: fuel in your jerrycan (you carry it; 0..FUEL.canMax). */
export function newCauldron() { return { sand: 0, drink: 0, sea: 0, stir: 0, fuel: 0, can: 0 }; }

/** What is still missing for a batch: { sand, drink, sea } (all 0 when complete). */
export function missing(c) {
  const r = FUEL.recipe;
  return { sand: Math.max(0, r.sand - c.sand), drink: Math.max(0, r.drink - c.drink), sea: Math.max(0, r.sea - c.sea) };
}
export function isComplete(c) { const m = missing(c); return m.sand < EPS && m.drink < EPS && m.sea < EPS; }
/** 'filling' (ingredients going in) | 'ready' (complete, not stirred yet) | 'stirring' (some progress) | 'done' (fuel waiting). */
export function phase(c) {
  if (c.fuel > EPS) return 'done';
  if (!isComplete(c)) return 'filling';
  return c.stir > EPS ? 'stirring' : 'ready';
}

/** What F can put in right now, from the sources you have: `have` = { sand, drink, sea } (what you could give of each).
 *  Returns { sand, drink, sea }: only what the batch still lacks, never more than you have. */
export function pourPlan(c, have) {
  if (c.fuel > EPS) return { sand: 0, drink: 0, sea: 0 };
  const m = missing(c);
  return { sand: Math.min(m.sand, Math.max(0, have.sand || 0)), drink: Math.min(m.drink, Math.max(0, have.drink || 0)), sea: Math.min(m.sea, Math.max(0, have.sea || 0)) };
}
/** null when F can pour something in (with `have`, see pourPlan), else why not: 'busy' (the pot holds fuel) | 'complete' (nothing more to add: stir it) | 'empty' (you have none of what it needs). */
export function pourBlock(c, have) {
  if (c.fuel > EPS) return 'busy';
  if (isComplete(c)) return 'complete';
  const p = pourPlan(c, have);
  return p.sand + p.drink + p.sea > EPS ? null : 'empty';
}

/** F: pour in what is missing, taking it from your sources. `src`:
 *    sand: the pool object (`sand`) and `sandKey` the pool to take from ('sack' / 'carried', see main.js fuelPool),
 *    surv: the survival state (its mugSips are the drinking water),
 *    seaFrom: 'pail' (the bailing scoop, before you own a pump) | 'pump' (the pump you carry) | null, with `pail` / `pump` objects (their sips / sack).
 *  Returns { ok, added: { sand, drink, sea }, reason }. */
export function pourIn(c, src) {
  const have = { sand: src.sand[src.sandKey] || 0, drink: src.surv.mugSips || 0, sea: src.seaFrom === 'pail' ? src.pail.sips : src.seaFrom === 'pump' ? src.pump.sack : 0 };
  const reason = pourBlock(c, have);
  if (reason) return { ok: false, reason, added: { sand: 0, drink: 0, sea: 0 } };
  const p = pourPlan(c, have);
  c.sand += p.sand; c.drink += p.drink; c.sea += p.sea;
  src.sand[src.sandKey] = Math.max(0, have.sand - p.sand); if (src.sand[src.sandKey] < EPS) src.sand[src.sandKey] = 0;
  src.surv.mugSips = Math.max(0, have.drink - p.drink); if (src.surv.mugSips < EPS) src.surv.mugSips = 0;
  if (src.seaFrom === 'pail') { src.pail.sips = Math.max(0, have.sea - p.sea); if (src.pail.sips < EPS) src.pail.sips = 0; }
  else if (src.seaFrom === 'pump') { src.pump.sack = Math.max(0, have.sea - p.sea); if (src.pump.sack < EPS) src.pump.sack = 0; }
  return { ok: true, added: p };
}

/** null when stirring works (a complete batch, no fuel waiting yet), else 'busy' | 'incomplete'. */
export function stirBlock(c) {
  if (c.fuel > EPS) return 'busy';
  return isComplete(c) ? null : 'incomplete';
}
/** Stir for dt seconds (call only while click is held near the cauldron). A full stir (FUEL.stirTime) turns the ingredients into FUEL.batch fuel.
 *  Returns true on the tick that finishes the batch. */
export function stirTick(c, dt) {
  if (stirBlock(c) || !(dt > 0)) return false;
  c.stir += dt / FUEL.stirTime;
  if (c.stir < 1 - 1e-9) return false;
  c.sand = c.drink = c.sea = 0; c.stir = 0; c.fuel = FUEL.batch;
  return true;
}

/** null when E can fill the can, else 'empty' (no fuel in the pot) | 'full' (the can is full). */
export function takeBlock(c) {
  if (c.fuel <= EPS) return 'empty';
  if (c.can >= FUEL.canMax - EPS) return 'full';
  return null;
}
/** E: pour fuel from the pot into your can, up to FUEL.canMax. Returns { ok, taken }. */
export function takeFuel(c) {
  const reason = takeBlock(c);
  if (reason) return { ok: false, reason, taken: 0 };
  const taken = Math.min(c.fuel, FUEL.canMax - c.can);
  c.fuel -= taken; c.can += taken;
  if (c.fuel < EPS) c.fuel = 0;
  if (c.can > FUEL.canMax - EPS) c.can = FUEL.canMax;
  return { ok: taken > 0, taken };
}

const n1 = (x) => String(Math.round(x * 10) / 10);
/** The prompt near the cauldron. `canPour`: F would add something now. Short: what is in it, what it still wants. */
export function cauldronHint(c, canPour, stirring = false) {
  const ph = phase(c), r = FUEL.recipe;
  if (ph === 'done') return `E — fill the can (${n1(c.can)}/${FUEL.canMax}) · fuel ready ${n1(c.fuel)}`;
  if (ph === 'ready' || ph === 'stirring') {
    const pct = Math.round(c.stir * 100);
    return stirring ? `Stirring… ${pct}%` : ph === 'ready' ? 'Hold click — stir' : `Hold click — stir (${pct}%)`;
  }
  return `${canPour ? 'F — add ' : 'Needs '}sand ${n1(c.sand)}/${r.sand} · water ${n1(c.drink)}/${r.drink} · sea ${n1(c.sea)}/${r.sea}`;
}

const r3 = (x) => Math.round(x * 1000) / 1000;
export function cauldronToSave(c) { return { sand: r3(c.sand), drink: r3(c.drink), sea: r3(c.sea), stir: r3(c.stir), fuel: r3(c.fuel), can: r3(c.can) }; }
/** Read a saved cauldron (older saves have none: empty). Every number is clamped to what the recipe / the can allows. */
export function cauldronFromSave(d) {
  const c = newCauldron();
  if (!d || typeof d !== 'object') return c;
  const cl = (x, max) => (fin(x) ? Math.max(0, Math.min(max, x)) : 0);
  const r = FUEL.recipe;
  c.sand = cl(d.sand, r.sand); c.drink = cl(d.drink, r.drink); c.sea = cl(d.sea, r.sea);
  c.fuel = cl(d.fuel, FUEL.batch); c.can = cl(d.can, FUEL.canMax);
  c.stir = isComplete(c) ? cl(d.stir, 0.999) : 0;
  if (c.fuel > EPS) { c.sand = c.drink = c.sea = 0; c.stir = 0; }
  return c;
}
