// Keyboard + mouse (pointer lock). sample() returns movement and one-shot action flags since the last call.
const SENSITIVITY = 0.0022;
/** Drop bogus pointer-lock spikes (Chrome sometimes reports one huge jump — it spun the player around).
 *  A spike is a single big event far bigger than the previous one; a real fast flick builds up, so it's kept. */
export function filterLook(dx, dy, prev = { dx: 0, dy: 0 }) {
  const big = Math.max(Math.abs(dx), Math.abs(dy));
  const before = Math.max(Math.abs(prev.dx), Math.abs(prev.dy));
  if (big > 400 && big > 4 * before + 50) return { dx: 0, dy: 0 };
  return { dx, dy };
}

export function createInput(canvas) {
  const keys = new Set();
  let lastMove = { dx: 0, dy: 0 };
  let fireHeld = false; // left mouse button is being held down (drinking keeps going while held)
  let dx = 0, dy = 0, interact = false, deposit = false, throwing = false, admin = false, slot = -1, wheel = 0;
  const lockCbs = [], escCbs = [];
  const api = {
    locked: false,
    /** While a station menu or the shop is open the mouse drives this virtual cursor (move/click/wheel) instead of the look, throw and hotbar. */
    menuCursor: null,
    /** Set by the game while playing without pointer lock (resumed with Esc): keys work, mouse look needs a click. */
    keysWithoutLock: false,
    sample() {
      const k = (c) => keys.has(c);
      const out = {
        moveZ: (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0),
        moveX: (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0),
        sprint: k('ShiftLeft') || k('ShiftRight'),
        jump: k('Space'),
        lookDX: dx * SENSITIVITY, lookDY: dy * SENSITIVITY,
        interact, deposit, throw: throwing, fireHeld, admin, slot, slotDelta: wheel,
      };
      dx = dy = 0; interact = deposit = throwing = admin = false; slot = -1; wheel = 0;
      return out;
    },
    onLockChange(cb) { lockCbs.push(cb); },
    /** Esc pressed while the mouse is free (with pointer lock on, the browser uses Esc to release it). */
    onEscape(cb) { escCbs.push(cb); },
    requestLock() {
      // Raw mouse input avoids OS acceleration jumps; fall back where unsupported.
      // The browser refuses (rejects) right after the player released the lock (e.g. Esc twice) or without a click:
      // that's expected, the game then waits for a click on the canvas, so swallow every refusal quietly.
      const plain = () => { try { const q = canvas.requestPointerLock?.(); if (q && q.catch) q.catch(() => {}); } catch { /* refused */ } };
      try {
        const p = canvas.requestPointerLock?.({ unadjustedMovement: true });
        if (p && p.catch) p.catch((e) => { if (!e || e.name !== 'SecurityError') plain(); }); // unsupported option → try plain; a refusal stays refused
      } catch { plain(); }
    },
  };
  addEventListener('keydown', (e) => {
    if (e.code === 'F3') { e.preventDefault(); if (!e.repeat) admin = true; return; }
    if (e.code === 'Escape') { if (!e.repeat) escCbs.forEach((cb) => cb()); return; }
    if (!api.locked && !api.keysWithoutLock) return;
    keys.add(e.code);
    if (e.code === 'Space') e.preventDefault();
    if (e.code === 'KeyE' && !e.repeat) interact = true;
    if (e.code === 'KeyF' && !e.repeat) deposit = true;
    if (!e.repeat && /^Digit[1-9]$/.test(e.code)) slot = Number(e.code[5]) - 1;
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  addEventListener('mousemove', (e) => {
    if (!api.locked) return;
    if (api.menuCursor) { api.menuCursor.move(e.movementX, e.movementY); return; }
    const f = filterLook(e.movementX, e.movementY, lastMove);
    lastMove = { dx: e.movementX, dy: e.movementY };
    dx += f.dx; dy += f.dy;
  });
  addEventListener('wheel', (e) => {
    if (api.locked && api.menuCursor) { api.menuCursor.wheel(e.deltaY); return; }
    if (api.locked || api.keysWithoutLock) wheel += Math.sign(e.deltaY);
  }, { passive: true });
  addEventListener('mousedown', (e) => {
    if (!e.isTrusted && api.menuCursor) return; // the virtual cursor's own synthetic events
    if (api.locked && api.menuCursor) { if (e.button === 0) api.menuCursor.click(); return; }
    if (api.locked && e.button === 0) { throwing = true; fireHeld = true; }
  });
  addEventListener('mouseup', (e) => { if (e.button === 0) fireHeld = false; });
  addEventListener('blur', () => { fireHeld = false; });
  document.addEventListener('pointerlockchange', () => {
    api.locked = document.pointerLockElement === canvas;
    if (!api.locked) { keys.clear(); fireHeld = false; }
    lockCbs.forEach((cb) => cb(api.locked));
  });
  return api;
}
