// A small floating label (icon + text) that follows a point in the world; shown only when `show` is true and the point is on screen.
const CSS = `
.floatlabel { position: fixed; left: 0; top: 0; z-index: 5; pointer-events: none; display: flex; align-items: center; gap: 6px; padding: 4px 11px 4px 8px; border-radius: 999px; background: rgba(20,60,80,.45); color: #fff; font: 600 17px "Trebuchet MS", system-ui, sans-serif; text-shadow: 0 1px 3px rgba(0,0,0,.45); opacity: 0; transition: opacity .18s; will-change: transform; }
.floatlabel.on { opacity: 1; }
.floatlabel svg { width: 20px; height: 20px; flex: none; filter: drop-shadow(0 1px 2px rgba(0,0,0,.35)); }
`;
let styled = false;

export function createFloatLabel(icon, id) {
  if (!styled) { styled = true; const style = document.createElement('style'); style.textContent = CSS; document.head.append(style); }
  const el = document.createElement('div');
  el.className = 'floatlabel';
  if (id) el.id = id;
  el.innerHTML = `${icon}<span></span>`;
  document.body.append(el);
  const num = el.querySelector('span');
  let shownText = null, on = false;
  return {
    /** show: wanted at all; text: what to say; (sx, sy): pixel position of the anchor, or null when it's behind the camera. */
    update(show, text, sx, sy) {
      const vis = show && sx !== null;
      if (vis !== on) { on = vis; el.classList.toggle('on', vis); }
      if (!vis) return;
      if (text !== shownText) { shownText = text; num.textContent = text; }
      el.style.transform = `translate(${Math.round(sx)}px, ${Math.round(sy)}px) translate(-50%, -50%)`;
    },
  };
}
