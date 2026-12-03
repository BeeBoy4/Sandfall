import { test, expect } from 'vitest';
import { serialize, deserialize, saveGame, loadGame, clearSave } from '../src/game/save.js';
import { Heightfield } from '../src/world/heightfield.js';
import { spawnState, stepPlayer } from '../src/player/controller.js';
import { newSurvival } from '../src/game/survival.js';
import { dirFromPole } from '../src/world/landmarks.js';
import { PLANET_RADIUS as R } from '../src/config.js';
import { CELL_COUNT } from '../src/world/cubeSphere.js';

function makeGame() {
  const heightfield = new Heightfield();
  return { heightfield, player: spawnState(heightfield), sand: { pile: 42.5, carried: 7 }, surv: { ...newSurvival(), water: 61, mugSips: 1 } };
}
const memStore = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };

test('round trip restores terrain and player', () => {
  const g = makeGame();
  g.heightfield.addSand(dirFromPole(60, 1), 40, 4);
  stepPlayer(g.player, { moveZ: 1, moveX: 0, lookDX: 0.3, lookDY: 0.2 }, 0.1, g.heightfield);
  const hf2 = new Heightfield();
  const back = deserialize(serialize(g), hf2);
  expect(back).not.toBeNull();
  for (const i of g.heightfield.changedCells()) expect(hf2.height(i)).toBeCloseTo(g.heightfield.height(i), 2);
  expect(back.player.pos.distanceTo(g.player.pos)).toBeLessThan(1e-6);
  expect(back.player.forward.distanceTo(g.player.forward)).toBeLessThan(1e-6);
  expect(back.player.pitch).toBeCloseTo(g.player.pitch);
  expect(back.sand).toEqual(g.sand);
  expect(back.surv).toMatchObject({ water: 61, mugSips: 1, passedOut: false });
});
test('only changed cells are stored', () => {
  expect(JSON.parse(serialize(makeGame())).cells.length).toBe(0);
});
test('deserialize rejects garbage', () => {
  const hf = new Heightfield();
  const good = JSON.parse(serialize(makeGame()));
  const bad = ['', 'nope', 'null', '{"v":99}', '{"v":1,"cells":"x"}',
    JSON.stringify({ ...good, cells: [[CELL_COUNT, 10]] }),
    JSON.stringify({ ...good, cells: [[5, 'x']] }),
    JSON.stringify({ ...good, player: { ...good.player, pos: [0, 0] } }),
    JSON.stringify({ ...good, sand: null })];
  for (const s of bad) expect(deserialize(s, hf)).toBeNull();
  expect([...hf.changedCells()].length).toBe(0);
});
test('rejected save does not partly modify terrain', () => {
  const hf = new Heightfield();
  const good = JSON.parse(serialize(makeGame()));
  expect(deserialize(JSON.stringify({ ...good, cells: [[5, 10], [6, 'oops']] }), hf)).toBeNull();
  expect(hf.height(5)).toBe(hf.seabed(5));
});
test('saveGame/loadGame use storage', () => {
  const st = memStore(), g = makeGame();
  expect(loadGame(new Heightfield(), st)).toBeNull();
  saveGame(g, st);
  expect(loadGame(new Heightfield(), st)).not.toBeNull();
  clearSave(st);
  expect(loadGame(new Heightfield(), st)).toBeNull();
});
test('storage errors do not throw', () => {
  const boom = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }, removeItem() { throw new Error('x'); } };
  expect(() => saveGame(makeGame(), boom)).not.toThrow();
  expect(loadGame(new Heightfield(), boom)).toBeNull();
  expect(() => clearSave(boom)).not.toThrow();
  expect(loadGame(new Heightfield(), undefined)).toBeNull();
  expect(R).toBeGreaterThan(0);
});
test('a cell just under the sea stays sea after save/load', () => {
  const g = makeGame();
  const i = g.heightfield.cellAt(dirFromPole(200, 1));
  g.heightfield.setHeight(i, -0.003);
  const hf2 = new Heightfield();
  deserialize(serialize(g), hf2);
  expect(hf2.isLand(i)).toBe(false);
});
