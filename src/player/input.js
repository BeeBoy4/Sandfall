// Keyboard + mouse (pointer lock). sample() returns movement and one-shot action flags since the last call.
const SENSITIVITY = 0.0022;
const SPIKE = 250; // px in one event: Chrome pointer-lock sometimes reports huge bogus jumps

/** Drop bogus single-event mouse spikes (they spun the player around); keep real flicks. */
export function filterLook(dx, dy) {
  if (Math.abs(dx) > SPIKE || Math.abs(dy) > SPIKE) return { dx: 0, dy: 0 };
  return { dx, dy };
}

export function createInput(canvas) {
  const keys = new Set();
  let dx = 0, dy = 0, interact = false, drink = false, throwing = false, admin = false;
  const lockCbs = [];
  const api = {
    locked: false,
    sample() {
      const k = (c) => keys.has(c);
      const out = {
        moveZ: (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0),
        moveX: (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0),
        sprint: k('ShiftLeft') || k('ShiftRight'),
        jump: k('Space'),
        lookDX: dx * SENSITIVITY, lookDY: dy * SENSITIVITY,
        interact, drink, throw: throwing, admin,
      };
      dx = dy = 0; interact = drink = throwing = admin = false;
      return out;
    },
    onLockChange(cb) { lockCbs.push(cb); },
    requestLock() {
      // Raw mouse input avoids OS acceleration jumps; fall back where unsupported.
      try {
        const p = canvas.requestPointerLock?.({ unadjustedMovement: true });
        if (p && p.catch) p.catch(() => canvas.requestPointerLock?.());
      } catch { canvas.requestPointerLock?.(); }
    },
  };
  addEventListener('keydown', (e) => {
    if (e.code === 'F3') { e.preventDefault(); if (!e.repeat) admin = true; return; }
    if (!api.locked) return;
    keys.add(e.code);
    if (e.code === 'Space') e.preventDefault();
    if (e.code === 'KeyE' && !e.repeat) interact = true;
    if (e.code === 'KeyF' && !e.repeat) drink = true;
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  addEventListener('mousemove', (e) => {
    if (!api.locked) return;
    const f = filterLook(e.movementX, e.movementY);
    dx += f.dx; dy += f.dy;
  });
  addEventListener('mousedown', (e) => { if (api.locked && e.button === 0) throwing = true; });
  document.addEventListener('pointerlockchange', () => {
    api.locked = document.pointerLockElement === canvas;
    if (!api.locked) keys.clear();
    lockCbs.forEach((cb) => cb(api.locked));
  });
  return api;
}
