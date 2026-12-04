// A small floating label over the workbench showing how much sand is stored in it (only when you're close enough to use it).
const CSS = `
#benchlabel { position: fixed; left: 0; top: 0; z-index: 5; pointer-events: none; display: flex; align-items: center; gap: 6px; padding: 4px 11px 4px 8px; border-radius: 999px; background: rgba(20,60,80,.45); color: #fff; font: 600 17px "Trebuchet MS", system-ui, sans-serif; text-shadow: 0 1px 3px rgba(0,0,0,.45); opacity: 0; transition: opacity .18s; will-change: transform; }
#benchlabel.on { opacity: 1; }
#benchlabel svg { width: 20px; height: 20px; flex: none; filter: drop-shadow(0 1px 2px rgba(0,0,0,.35)); }
`;
// a little heap of sand with a few loose grains
const ICON = `<svg viewBox="0 0 32 32"><path d="M3 26c2-1 4-7 8-10 2-1.6 3.5-5 5-5s3 3.4 5 5c4 3 6 9 8 10z" fill="#e9cf8f" stroke="#7a5a2a" stroke-width="1.4" stroke-linejoin="round"/><path d="M10 22c2-1 4-1 6-1M17 18c2 0 3 1 4 2" fill="none" stroke="#b9954f" stroke-width="1.2" stroke-linecap="round"/><circle cx="25" cy="9" r="1.2" fill="#e9cf8f" stroke="#7a5a2a" stroke-width=".8"/><circle cx="7" cy="12" r="1" fill="#e9cf8f" stroke="#7a5a2a" stroke-width=".8"/></svg>`;

export function createBenchLabel() {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const el = document.createElement('div');
  el.id = 'benchlabel';
  el.innerHTML = `${ICON}<span></span>`;
  document.body.append(el);
  const num = el.querySelector('span');
  let shownN = null, on = false;
  return {
    /** show: wanted at all; (sx, sy): pixel position of the point above the table, or null when it's behind the camera. */
    update(show, bank, sx, sy) {
      const vis = show && sx !== null;
      if (vis !== on) { on = vis; el.classList.toggle('on', vis); }
      if (!vis) return;
      const n = Math.floor(bank + 1e-6);
      if (n !== shownN) { shownN = n; num.textContent = String(n); }
      el.style.transform = `translate(${Math.round(sx)}px, ${Math.round(sy)}px) translate(-50%, -50%)`;
    },
  };
}
