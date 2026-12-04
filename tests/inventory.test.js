import { test, expect } from 'vitest';
import { newInventory, SLOTS, selectSlot, cycleSlot, held, actionBlock, unlocked } from '../src/game/inventory.js';

const sandOf = (n) => ({ pile: 0, carried: n });

test('starts with empty hands selected; four slots: hands, mug, tool, wall', () => {
  const inv = newInventory();
  expect(SLOTS.map((s) => s.id)).toEqual(['hands', 'mug', 'tool', 'wall']);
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
test('the tool slot is locked until you have a tool', () => {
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

test('with a tool: slot 3 works, it scoops and throws, and sand on it keeps it in hand', () => {
  const inv = newInventory(); inv.tool = 'shovel';
  expect(selectSlot(inv, 2, sandOf(0)).ok).toBe(true);
  expect(held(inv)).toBe('tool');
  expect(actionBlock(inv, 'scoop')).toBe(null); expect(actionBlock(inv, 'throw')).toBe(null);
  expect(selectSlot(inv, 0, sandOf(3)).reason).toBe('handFull');
  selectSlot(inv, 0, sandOf(0));
  cycleSlot(inv, -1, sandOf(0)); expect(held(inv)).toBe('tool'); // wheel now reaches slot 3
});

test('the wall slot is locked until you own the wall, then it can be held', () => {
  const inv = newInventory();
  expect(unlocked(inv, 3)).toBe(false);
  expect(selectSlot(inv, 3, sandOf(0))).toEqual({ ok: false, reason: 'locked' });
  inv.wall = 'sandbag';
  expect(selectSlot(inv, 3, sandOf(0))).toEqual({ ok: true });
  expect(held(inv)).toBe('wall');
  expect(actionBlock(inv, 'placeWall')).toBeNull();
  expect(actionBlock(inv, 'scoopSea')).toBe('needPail');
  expect(actionBlock(inv, 'throw')).toBe('needHands');
});
test('the wheel reaches the wall slot once it is unlocked; sand in hand still blocks the switch', () => {
  const inv = newInventory(); inv.wall = 'sandbag';
  cycleSlot(inv, -1, sandOf(0)); expect(held(inv)).toBe('wall');
  cycleSlot(inv, 1, sandOf(0)); expect(held(inv)).toBe('hands');
  expect(selectSlot(inv, 3, sandOf(1)).reason).toBe('handFull');
});
