// Heat and thirst: a water meter that drains in the sun, a mug to drink from, the pond and shade to recover.
import {
  WATER_MAX, DRAIN_BASE, PLAYER_SAND_MULT, GRASS_MULT, GRASS_HEIGHT, SHADE_RADIUS, POND_RADIUS, INTERACT_RANGE,
  MUG_SIPS, SIP_RESTORE, MAX_DT, HEALTH_MAX, SWIM_DAMAGE, HEALTH_REGEN,
} from '../config.js';
import { HOURGLASS_DIR, POND_DIR, groundDistance } from '../world/landmarks.js';
import { angleFromPole } from '../world/seabed.js';
import { spawnState } from '../player/controller.js';

/** mugSalt: the mug holds seawater (true) instead of fresh water; it only means something while mugSips > 0.
 *  passedOut: you faint; faintCause says why ('heat' = thirst ran out, 'drowned' = health ran out). */
export function newSurvival() { return { water: WATER_MAX, mugSips: MUG_SIPS, mugSalt: false, health: HEALTH_MAX, passedOut: false, faintCause: null }; }

export function survivalContext(playerPos, heightfield) {
  const cell = heightfield.cellAt(playerPos), onPlayerSand = heightfield.isPlayerSand(cell);
  return {
    inShade: groundDistance(playerPos, HOURGLASS_DIR) <= SHADE_RADIUS,
    onPlayerSand,
    // the green part of the island (same rule as the terrain colour)
    onGrass: !onPlayerSand && heightfield.height(cell) > GRASS_HEIGHT,
    angleFromHome: angleFromPole(playerPos),
  };
}

export function drainRate({ inShade, onPlayerSand, onGrass = false, angleFromHome }) {
  if (inShade) return 0;
  const ground = onPlayerSand ? PLAYER_SAND_MULT : onGrass ? GRASS_MULT : 1;
  return DRAIN_BASE * ground * (1 + angleFromHome / (Math.PI / 2));
}

export function tickSurvival(surv, ctx, dt) {
  dt = Math.min(dt, MAX_DT);
  if (surv.passedOut) return surv;
  surv.water = Math.max(0, surv.water - drainRate(ctx) * dt);
  if (surv.water <= 0) { surv.passedOut = true; surv.faintCause = 'heat'; return surv; }
  return tickHealth(surv, !!ctx.swimming, dt);
}

/** Health drains in deep water (a full bar lasts HEALTH_MAX / SWIM_DAMAGE seconds) and refills on land.
 *  At 0 you pass out (cause 'drowned'). */
export function tickHealth(surv, swimming, dt) {
  dt = Math.min(dt, MAX_DT);
  if (surv.passedOut) return surv;
  if (!Number.isFinite(surv.health)) surv.health = HEALTH_MAX;
  surv.health = swimming
    ? Math.max(0, surv.health - SWIM_DAMAGE * dt)
    : Math.min(HEALTH_MAX, surv.health + HEALTH_REGEN * dt);
  if (surv.health <= 0) { surv.passedOut = true; surv.faintCause = 'drowned'; }
  return surv;
}

/** Drinking a little at a time (hold the mouse button): each slurp takes a quarter of a sip. */
export const SLURP = 0.25;
/** One slurp from the mug. Nothing happens when the mug is empty or you aren't thirsty. Returns how much was drunk. */
export function slurp(surv, amount = SLURP) {
  if (surv.mugSips <= 1e-6 || surv.mugSalt || surv.water >= WATER_MAX - 1e-6) return 0; // seawater can't be drunk
  const take = Math.min(amount, surv.mugSips);
  surv.mugSips -= take;
  if (surv.mugSips < 1e-6) surv.mugSips = 0;
  surv.water = Math.min(WATER_MAX, surv.water + SIP_RESTORE * take);
  return take;
}

export function drink(surv) {
  if (surv.mugSips <= 0 || surv.mugSalt) return surv;
  surv.mugSips--;
  surv.water = Math.min(WATER_MAX, surv.water + SIP_RESTORE);
  return surv;
}

export function nearPond(playerPos) { return groundDistance(playerPos, POND_DIR) <= POND_RADIUS + INTERACT_RANGE; }

export function usePond(surv, playerPos, mugSips = MUG_SIPS) {
  if (!nearPond(playerPos)) return surv;
  surv.mugSips = mugSips;
  surv.mugSalt = false; // the pond replaces whatever was in the mug
  surv.water = WATER_MAX;
  return surv;
}

/** After passing out: wake at home, lose carried sand only. */
export function respawn(game) {
  const fresh = spawnState(game.heightfield);
  game.player.pos.copy(fresh.pos); game.player.forward.copy(fresh.forward); game.player.pitch = 0;
  game.player.vy = 0; game.player.grounded = true; game.player.swimming = false;
  game.player.lastSafe?.copy(fresh.pos);
  game.sand.carried = 0;
  Object.assign(game.surv, newSurvival());
  return game;
}
