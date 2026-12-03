import { test, expect } from 'vitest';
import { newInventory, SLOTS, selectSlot, cycleSlot, held, actionBlock } from '../src/game/inventory.js';

const sandOf = (n) => ({ pile: 0, carried: n });

test('starts with empty hands selected; three slots: hands, mug, locked', () => {
  const inv = newInventory();
  expect(SLOTS.map((s) => s.id)).toEqual(['hands', 'mug', 'locked']);
  expect(held(inv)).toBe('hands');
});
test('switching to the mug works with empty hands', () => {
  const inv = newInventory();
  expect(selectSlot(inv, 1, sandOf(0))).toEqual({ ok: true });
  expect(held(inv)).toBe('mug');
  expect(selectSlot(inv, 0, sandOf(0)).ok).toBe(true);
  expect(held(inv)).toBe('hands');
});
test('cannot take out the mug while sand is in your hand', () => {
  const inv = newInventory();
  const r = selectSlot(inv, 1, sandOf(1));
  expect(r.ok).toBe(false); expect(r.reason).toBe('handFull');
  expect(held(inv)).toBe('hands');
});
test('the locked slot cannot be selected yet', () => {
  const inv = newInventory();
  const r = selectSlot(inv, 2, sandOf(0));
  expect(r.ok).toBe(false); expect(r.reason).toBe('locked');
  expect(held(inv)).toBe('hands');
});
test('mouse wheel cycles through usable slots and wraps', () => {
  const inv = newInventory();
  cycleSlot(inv, 1, sandOf(0)); expect(held(inv)).toBe('mug');
  cycleSlot(inv, 1, sandOf(0)); expect(held(inv)).toBe('hands'); // skips the locked slot, wraps
  cycleSlot(inv, -1, sandOf(0)); expect(held(inv)).toBe('mug');
});
test('wheel with sand in hand stays on hands', () => {
  const inv = newInventory();
  expect(cycleSlot(inv, 1, sandOf(2)).reason).toBe('handFull');
  expect(held(inv)).toBe('hands');
});
test('actions need the right thing in hand', () => {
  const inv = newInventory();
  expect(actionBlock(inv, 'scoop')).toBe(null);
  expect(actionBlock(inv, 'throw')).toBe(null);
  expect(actionBlock(inv, 'drink')).toBe('needMug');
  expect(actionBlock(inv, 'fillMug')).toBe('needMug');
  selectSlot(inv, 1, sandOf(0));
  expect(actionBlock(inv, 'scoop')).toBe('needHands');
  expect(actionBlock(inv, 'throw')).toBe('needHands');
  expect(actionBlock(inv, 'drink')).toBe(null);
  expect(actionBlock(inv, 'fillMug')).toBe(null);
});
