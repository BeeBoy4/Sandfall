import { test, expect } from 'vitest';
import { newHut, giveKey, unlockBlock, unlock, doorPrompt, hasShopPurchase, keyOffer, hutToSave, hutFromSave } from '../src/game/hut.js';
import { BRANCHES, newUpgrades, buy, nextCost, statsFor, sanitizeUpgrades } from '../src/game/upgrades.js';
import { HUT_KEY_PRICE } from '../src/config.js';
import { serialize, deserialize } from '../src/game/save.js';
import { Heightfield } from '../src/world/heightfield.js';
import { spawnState } from '../src/player/controller.js';
import { newSurvival } from '../src/game/survival.js';

const KEY = BRANCHES.find((b) => b.id === 'key');

test('a new hut is locked and you have no key', () => {
  expect(newHut()).toEqual({ key: false, unlocked: false });
  expect(unlockBlock(newHut())).toBe('nokey');
  expect(doorPrompt(newHut())).toBe('Locked');
});
test('the Hut key costs 60 sand at the workbench, is available from the start and gates nothing else', () => {
  expect(HUT_KEY_PRICE).toBe(60);
  expect(KEY.costs).toEqual([60]);
  const up = newUpgrades();
  expect(nextCost(up, 'key')).toBe(60);
  expect(statsFor(up).hutKey).toBe(false);
  // the first tool, boots, mug and so on do not need it
  up.bank = 10; expect(buy(up, 'tool').ok).toBe(true);
});
test('buying the key spends 60 sand from the bank; upgrades are paid from what is left', () => {
  const up = newUpgrades(); up.bank = 59;
  expect(buy(up, 'key')).toEqual({ ok: false, reason: 'poor' }); expect(up.bank).toBe(59); expect(up.levels.key).toBe(0);
  up.bank = 65;
  expect(buy(up, 'key').ok).toBe(true);
  expect(up.bank).toBe(5); expect(up.levels.key).toBe(1); expect(statsFor(up).hutKey).toBe(true);
  expect(buy(up, 'key')).toEqual({ ok: false, reason: 'max' }); // only once
  expect(buy(up, 'boots').ok).toBe(true); expect(up.bank).toBe(0); // 5 sand left pays the first boots
});
test('the key can be given once and shows the prompt "E — unlock"', () => {
  const h = newHut();
  expect(giveKey(h)).toBe(true);
  expect(h).toEqual({ key: true, unlocked: false });
  expect(unlockBlock(h)).toBe(null);
  expect(doorPrompt(h)).toBe('E — unlock');
});
test('unlock uses up the key and opens the hut for good', () => {
  const h = newHut();
  expect(unlock(h)).toEqual({ ok: false, reason: 'nokey' });
  giveKey(h);
  expect(unlock(h)).toEqual({ ok: true });
  expect(h).toEqual({ key: false, unlocked: true });
  expect(unlock(h)).toEqual({ ok: false, reason: 'open' });
  expect(doorPrompt(h)).toBe('');
  expect(giveKey(h)).toBe(false); expect(h.key).toBe(false); // an open hut takes no key
});
test('hutToSave / hutFromSave round trip', () => {
  for (const h of [{ key: false, unlocked: false }, { key: true, unlocked: false }, { key: false, unlocked: true }]) {
    const up = newUpgrades(); if (h.key) up.levels.key = 1; if (h.unlocked) up.levels.key = 1;
    expect(hutFromSave(JSON.parse(JSON.stringify(hutToSave(h))), up)).toEqual(h);
  }
});
test('old saves: no hut data and no shop purchase: the hut is locked, no key', () => {
  expect(hutFromSave(undefined, newUpgrades())).toEqual({ key: false, unlocked: false });
  expect(hutFromSave(null, newUpgrades())).toEqual({ key: false, unlocked: false });
  expect(hutFromSave({}, newUpgrades())).toEqual({ key: false, unlocked: false });
});
test('old saves: any shop purchase (tool, pump, net, furnace, cauldron) means the hut is already open', () => {
  const cases = [{ tool: 1 }, { pump: 1 }, { net: 1 }, { furnace: { size: 0, speed: 1, money: 0 } }, { furnace: { size: 0, speed: 0, money: 2 } }, { cauldron: { size: 0, recipe: 0, can: 0, stir: 1 } }];
  for (const c of cases) {
    const up = newUpgrades(); Object.assign(up.shop, c);
    expect(hasShopPurchase(up)).toBe(true);
    expect(hutFromSave(undefined, up)).toEqual({ key: false, unlocked: true });
    expect(up.levels.key).toBe(1); // the bench shows the key as owned (nothing charged)
  }
  expect(hasShopPurchase(newUpgrades())).toBe(false);
});
test('a key you bought but did not use yet stays in your pocket (also if the hut data is missing)', () => {
  const up = newUpgrades(); up.levels.key = 1;
  expect(hutFromSave(undefined, up)).toEqual({ key: true, unlocked: false });
  expect(hutFromSave({ key: true, unlocked: false }, up)).toEqual({ key: true, unlocked: false });
});
test('save: the hut is stored and loaded; an old save with a shop tool loads as unlocked', () => {
  const hf = new Heightfield();
  const game = { heightfield: hf, player: spawnState(hf), sand: { pile: 1, carried: 0, sack: 0 }, surv: newSurvival(), upgrades: newUpgrades(), hut: { key: true, unlocked: false } };
  game.upgrades.levels.key = 1;
  let back = deserialize(serialize(game), new Heightfield());
  expect(back.hut).toEqual({ key: true, unlocked: false });
  game.hut = { key: false, unlocked: true };
  back = deserialize(serialize(game), new Heightfield());
  expect(back.hut).toEqual({ key: false, unlocked: true });
  // an old save: no `hut` field at all, a Shovel bought in the shop
  const old = JSON.parse(serialize({ ...game, hut: undefined })); delete old.hut;
  old.upgrades.levels.tool = 4; old.upgrades.shop = { ...old.upgrades.shop, tool: 1 };
  back = deserialize(JSON.stringify(old), new Heightfield());
  expect(back.hut).toEqual({ key: false, unlocked: true });
  expect(back.upgrades.levels.key).toBe(1);
  // an old save with nothing bought in the shop stays locked
  const fresh = JSON.parse(serialize({ ...game, hut: undefined, upgrades: newUpgrades() })); delete fresh.hut;
  expect(deserialize(JSON.stringify(fresh), new Heightfield()).hut).toEqual({ key: false, unlocked: false });
});
test('sanitizeUpgrades keeps the key level and clamps it', () => {
  const d = newUpgrades(); d.levels.key = 1;
  expect(sanitizeUpgrades(d).levels.key).toBe(1);
  d.levels.key = 9; expect(sanitizeUpgrades(d).levels.key).toBe(1);
});

test('the workbench offers the Hut key as a buy row until you own it or the hut is open', () => {
  const up = newUpgrades(), hut = newHut();
  expect(keyOffer(up, hut)).toBe(true);
  up.bank = HUT_KEY_PRICE; expect(buy(up, 'key').ok).toBe(true); giveKey(hut);
  expect(keyOffer(up, hut)).toBe(false); // bought: the row is gone
  unlock(hut); expect(keyOffer(up, hut)).toBe(false);
  expect(keyOffer(newUpgrades(), { key: false, unlocked: true })).toBe(false); // hut already open
});
