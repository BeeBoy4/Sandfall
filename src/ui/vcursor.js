// A virtual mouse cursor for the station menus and the shop. A web page can't move the real OS cursor, so the menus
// keep pointer lock and this draws its own arrow, which always starts in the middle of the screen.

/** Clamp a point to the viewport (pure; tested). */
export function clampPoint(x, y, w, h) {
  return { x: Math.min(Math.max(x, 0), Math.max(w - 1, 0)), y: Math.min(Math.max(y, 0), Math.max(h - 1, 0)) };
}

const ARROW = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="26" viewBox="0 0 20 26"><path d="M1.5 1.5 V20 L6.3 15.6 L9.8 23.6 L13.1 22.2 L9.7 14.4 H16.5 Z" fill="#fff" stroke="#1d2420" stroke-width="1.6" stroke-linejoin="round"/></svg>';

function scrollParent(el) {
  for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
    const oy = getComputedStyle(n).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight) return n;
  }
  return null;
}

export function createVirtualCursor() {
  const el = document.createElement('div');
  el.id = 'vcursor';
  el.style.cssText = 'position:fixed;left:0;top:0;width:20px;height:26px;pointer-events:none;z-index:1000;display:none;filter:drop-shadow(0 1px 2px rgba(0,0,0,.4));';
  el.innerHTML = ARROW;
  document.body.appendChild(el);
  let x = 0, y = 0, hovered = null, chain = [];

  const target = () => document.elementFromPoint(x, y);
  function setHover(t) {
    const next = [];
    for (let n = t; n; n = n.parentElement) next.push(n);
    for (const n of chain) if (!next.includes(n)) n.classList.remove('vhover');
    for (const n of next) n.classList.add('vhover');
    chain = next;
    if (t !== hovered) {
      const opts = (related) => ({ bubbles: true, cancelable: true, clientX: x, clientY: y, view: window, relatedTarget: related });
      if (hovered) hovered.dispatchEvent(new MouseEvent('mouseout', opts(t)));
      if (t) t.dispatchEvent(new MouseEvent('mouseover', opts(hovered)));
      hovered = t;
    }
  }
  function place() {
    el.style.transform = `translate(${x}px, ${y}px)`;
    setHover(target());
  }
  const api = {
    active: false,
    show() {
      x = Math.floor(innerWidth / 2); y = Math.floor(innerHeight / 2);
      api.active = true; el.style.display = 'block'; place();
    },
    hide() {
      api.active = false; el.style.display = 'none';
      for (const n of chain) n.classList.remove('vhover');
      chain = []; hovered = null;
    },
    move(dx, dy) {
      if (!api.active) return;
      ({ x, y } = clampPoint(x + dx, y + dy, innerWidth, innerHeight));
      place();
    },
    click() {
      if (!api.active) return;
      const t = target();
      if (!t) return;
      const o = { bubbles: true, cancelable: true, clientX: x, clientY: y, view: window, button: 0 };
      t.dispatchEvent(new MouseEvent('mousedown', { ...o, buttons: 1 }));
      t.dispatchEvent(new MouseEvent('mouseup', o));
      t.dispatchEvent(new MouseEvent('click', o)); // handlers may rebuild the DOM: re-hover afterwards
      if (api.active) setHover(target());
    },
    wheel(deltaY) {
      if (!api.active) return;
      const s = scrollParent(target());
      if (s) { s.scrollTop += deltaY; setHover(target()); }
    },
  };
  return api;
}
