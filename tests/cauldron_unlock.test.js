// The cauldron appears only with the motor pump (§7.21), and slot 5 becomes the fuel can once a motor pump stands (§7.20).
import { test, expect } from 'vitest';
import { PUMP_FUEL, FUEL } from '../src/config.js';
import { newUpgrades, statsFor } from '../src/game/upgrades.js';
import { buyItem, itemState, shopItem } from '../src/game/shop.js';
import { newInventory, held, slot5, selectSlot, actionBlock } from '../src/game/inventory.js';
import { newCauldron, takeFuel, takeBlock, cauldronStats } from '../src/game/cauldron.js';
import { newPump, setPumpStep, addFuel, fuelBlock, isMotor, pickUpPump } from '../src/game/pump.js';
import { blocked, setObstacleEnabled } from '../src/world/collision.js';
import { CAULDRON_DIR } from '../src/world/landmarks.js';

const owning = (step) => { const up = newUpgrades(); up.levels.tool = 4; up.levels.wall = 1; up.shop.pump = step; return statsFor(up); };

test('the cauldron is on only from pump step 3 (the motor), also for an old save that already owns it', () => {
  expect([0, 1, 2, 3, 4, 5].map((s) => owning(s).cauldronOn)).toEqual([false, false, false, true, true, true]);
});
test('buying the motor pump switches the cauldron on at once', () => {
  const up = newUpgrades(); up.levels.tool = 4; up.levels.wall = 1; const w = { money: 5000 };
  expect(buyItem(up, w, 'pump').ok).toBe(true); expect(statsFor(up).cauldronOn).toBe(false);
  expect(buyItem(up, w, 'foot').ok).toBe(true); expect(statsFor(up).cauldronOn).toBe(false);
  expect(buyItem(up, w, 'motor').ok).toBe(true); expect(statsFor(up).cauldronOn).toBe(true);
  expect(itemState(up, 0, shopItem('motor'))).toBe('owned');
});
test('the cauldron circle is solid only while it is switched on', () => {
  try {
    setObstacleEnabled(CAULDRON_DIR, false); expect(blocked(CAULDRON_DIR, 0)).toBe(false);
    setObstacleEnabled(CAULDRON_DIR, true); expect(blocked(CAULDRON_DIR, 0)).toBe(true);
  } finally { setObstacleEnabled(CAULDRON_DIR, true); }
});

const inv5 = (step, placed) => { const inv = newInventory(); inv.wall = 'sandbag'; inv.pump = true; inv.wallPlaced = true; inv.pumpPlaced = placed; inv.motor = step >= 3; inv.slot = 4; return inv; };
test('slot 5: carried pump, free hand for placed hand/foot pumps, fuel can for a placed motor', () => {
  expect(slot5(inv5(1, false))).toBe('pump'); expect(slot5(inv5(3, false))).toBe('pump');
  expect(held(inv5(1, true))).toBe('hand'); expect(held(inv5(2, true))).toBe('hand');
  expect(held(inv5(3, true))).toBe('can');
  const inv = inv5(3, true);
  expect(actionBlock(inv, 'pickUpWall')).toBeNull(); expect(actionBlock(inv, 'throw')).toBe('needHands');
  expect(selectSlot(newInventory(), 4, { carried: 0 }).ok).toBe(false);
});
test('picking the motor up gives slot 5 back to the pump; the can fuel stays in the inventory', () => {
  const inv = inv5(3, true), c = newCauldron(), p = newPump(3); p.placed = { x: 0, y: 0, n: 0 }; c.can = 6;
  expect(held(inv)).toBe('can');
  pickUpPump(p); inv.pumpPlaced = !!p.placed;
  expect(held(inv)).toBe('pump'); expect(c.can).toBe(6);
});
test('filling the can at the cauldron and pouring into the motor respect the can max and the tank of 10', () => {
  const cs = cauldronStats({ can: 0 }), c = newCauldron(), p = newPump(3); p.placed = { x: 0, y: 0, n: 0 };
  expect(isMotor(p)).toBe(true);
  c.fuel = 30; expect(takeFuel(c, cs).taken).toBe(cs.canMax); expect(c.can).toBe(cs.canMax); expect(c.fuel).toBe(30 - cs.canMax);
  expect(takeBlock(c, cs)).toBe('full');
  p.fuel = 6; expect(addFuel(p, c).added).toBe(PUMP_FUEL.tank - 6); expect(p.fuel).toBe(PUMP_FUEL.tank); expect(c.can).toBeCloseTo(cs.canMax - 4);
  expect(fuelBlock(p, c.can)).toBe('full');
  p.fuel = 0; c.can = 3; addFuel(p, c); expect(p.fuel).toBe(3); expect(c.can).toBe(0); expect(fuelBlock(p, c.can)).toBe('empty');
  const hand = newPump(1); hand.placed = { x: 0, y: 0, n: 0 }; expect(fuelBlock(hand, 5)).toBe('none');
});
test('a bigger can (Fuel can upgrade) holds more', () => { expect(cauldronStats({ can: 3 }).canMax).toBe(FUEL.canSteps[3]); });
test('cauldron upgrades cannot be bought before the motor pump', () => {
  const up = newUpgrades(); up.bank = 1000;
  expect(buyItem(up, { money: 99999 }, 'pot1')).toEqual({ ok: false, reason: 'locked' });
  up.shop.pump = 3; expect(buyItem(up, { money: 99999 }, 'pot1').ok).toBe(true);
});
