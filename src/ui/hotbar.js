// Hotbar: what's in your hand. Three slots with our own drawn icons (no emoji), the selected one highlighted.
import { SLOTS } from '../game/inventory.js';
import { MUG_SIPS } from '../config.js';

const ICONS = {
  // work glove, palm facing us, fingers up
  hands: `<svg viewBox="0 0 32 32"><path d="M9 29v-5c-2-2-4-5-4-8 0-1.6 2-1.8 3-.4l2 3V7.5a1.7 1.7 0 0 1 3.4 0V14V5.2a1.7 1.7 0 0 1 3.4 0V14V6a1.7 1.7 0 0 1 3.4 0v8.5V9a1.6 1.6 0 0 1 3.2 0v9c0 4-1.5 6-3 7.5V29z" fill="#d2ae74" stroke="#5c4123" stroke-width="1.4" stroke-linejoin="round"/><path d="M9 26.5h11.4" stroke="#5c4123" stroke-width="1.4"/></svg>`,
  // clay mug with handle
  mug: `<svg viewBox="0 0 32 32"><path d="M7 8h15l-1.4 19a2 2 0 0 1-2 1.8H10.4a2 2 0 0 1-2-1.8z" fill="#c26b43" stroke="#5a2c16" stroke-width="1.4" stroke-linejoin="round"/><path d="M21.6 12h2.4a3.2 3.2 0 0 1 0 6.4h-2.8" fill="none" stroke="#5a2c16" stroke-width="1.6"/><ellipse cx="14.5" cy="8" rx="7.5" ry="1.8" fill="#8a3f22" stroke="#5a2c16" stroke-width="1.2"/></svg>`,
  // padlock: the tool slot before you've made a tool
  tool: `<svg viewBox="0 0 32 32"><path d="M11 14v-3.5a5 5 0 0 1 10 0V14" fill="none" stroke="#e9e2d2" stroke-width="2"/><rect x="8.5" y="14" width="15" height="11" rx="2" fill="#e9e2d2"/><circle cx="16" cy="19" r="1.6" fill="#4a5a60"/></svg>`,
};

// sand tools for slot 3
const TOOL_ICONS = {
  spoon: `<svg viewBox="0 0 32 32"><path d="M8 26L19 13" stroke="#9aa5ac" stroke-width="2.6" stroke-linecap="round"/><ellipse cx="22.5" cy="9.5" rx="5" ry="6.5" transform="rotate(42 22.5 9.5)" fill="#c9d1d6" stroke="#5f6a70" stroke-width="1.3"/><ellipse cx="22.8" cy="9.2" rx="2.6" ry="3.6" transform="rotate(42 22.8 9.2)" fill="#e9cf8f"/></svg>`,
  toyShovel: `<svg viewBox="0 0 32 32"><path d="M6 27L17 15" stroke="#e5483b" stroke-width="3.2" stroke-linecap="round"/><path d="M15 12l7-7 6 6-7 7z" fill="#2f8fdc" stroke="#174e7a" stroke-width="1.3" stroke-linejoin="round"/><path d="M14.5 15.5l3-3 2 2-3 3z" fill="#f5c933"/></svg>`,
  shovel: `<svg viewBox="0 0 32 32"><path d="M5 28L18 15" stroke="#a8743f" stroke-width="2.8" stroke-linecap="round"/><path d="M3 27l3 3M3.5 30.5l3-3" stroke="#6b4524" stroke-width="2" stroke-linecap="round"/><path d="M16 13l6-6c2-2 6-2 7 1s-1 5-3 7l-6 6z" fill="#c4ccd1" stroke="#5f6a70" stroke-width="1.3" stroke-linejoin="round"/></svg>`,
  bucket: `<svg viewBox="0 0 32 32"><path d="M8 13c0-9 16-9 16 0" fill="none" stroke="#8d969c" stroke-width="1.6"/><path d="M6 12h20l-2.4 15a2 2 0 0 1-2 1.7H10.4a2 2 0 0 1-2-1.7z" fill="#3f9b6a" stroke="#1f5a3a" stroke-width="1.4" stroke-linejoin="round"/><ellipse cx="16" cy="12" rx="10" ry="2.2" fill="#e9cf8f" stroke="#1f5a3a" stroke-width="1.2"/></svg>`,
};

export function createHotbar() {
  const el = document.createElement('div');
  el.id = 'hotbar';
  el.innerHTML = `<style>
    #hotbar { position: fixed; left: 50%; bottom: 18px; transform: translateX(-50%); display: flex; gap: 8px; z-index: 5;
      font-family: "Trebuchet MS", system-ui, sans-serif; pointer-events: none; }
    #hotbar .slot { position: relative; width: 58px; height: 58px; border-radius: 10px; background: rgba(30,45,50,.55);
      border: 2px solid rgba(255,255,255,.18); display: grid; place-items: center; transition: transform .12s, border-color .12s; }
    #hotbar .slot svg { width: 36px; height: 36px; }
    #hotbar .slot .icon { display: grid; place-items: center; }
    #hotbar .slot.sel { border-color: #ffe08a; transform: translateY(-4px); background: rgba(30,45,50,.72); }
    #hotbar .slot.locked { opacity: .5; }
    #hotbar .key { position: absolute; left: 5px; top: 2px; font-size: 11px; color: rgba(255,255,255,.75); }
    #hotbar .count { position: absolute; right: 6px; bottom: 3px; font-size: 13px; font-weight: 700; color: #fff; text-shadow: 0 1px 2px #000; }
    #hotbar .sips { position: absolute; left: 0; right: 0; bottom: 4px; display: flex; justify-content: center; gap: 2px; }
    #hotbar .sips b { width: 6px; height: 6px; border-radius: 50%; background: rgba(255,255,255,.25); }
    #hotbar .sips b.full { background: #6cc6ea; }
    #hotbar.shake .slot.sel { animation: hb-shake .3s; }
    @keyframes hb-shake { 25% { transform: translate(-3px,-4px); } 75% { transform: translate(3px,-4px); } }
  </style>` + SLOTS.map((s) => `<div class="slot ${s.id === 'tool' ? 'locked' : ''}" data-id="${s.id}"><span class="key">${s.key}</span><span class="icon">${ICONS[s.id]}</span>${
    s.id === 'hands' || s.id === 'tool' ? '<span class="count"></span>' : s.id === 'mug' ? `<span class="sips">${'<b></b>'.repeat(MUG_SIPS)}</span>` : ''}</div>`).join('');
  document.body.append(el);
  const slots = [...el.querySelectorAll('.slot')];
  const counts = [...el.querySelectorAll('.count')], sipBox = el.querySelector('.sips');
  const toolSlot = el.querySelector('[data-id="tool"]');
  let toolShown = null;
  let sips = [...sipBox.querySelectorAll('b')];
  let shakeTimer = 0;
  return {
    update({ slot, carried, mugSips, mugMax = MUG_SIPS, tool = null }) {
      if (tool !== toolShown) {
        // padlock until you own a tool, then that tool's picture
        toolShown = tool;
        toolSlot.querySelector('.icon').innerHTML = tool ? TOOL_ICONS[tool] : ICONS.tool;
        toolSlot.classList.toggle('locked', !tool);
      }
      if (sips.length !== mugMax) { sipBox.innerHTML = '<b></b>'.repeat(mugMax); sips = [...sipBox.querySelectorAll('b')]; }
      slots.forEach((s, i) => s.classList.toggle('sel', i === slot));
      const c = Math.floor(carried + 1e-6);
      // the sand count shows on whatever is holding the sand (the selected hands or tool slot)
      counts.forEach((el) => { el.textContent = carried > 0 && el.parentElement === slots[slot] ? String(Math.max(1, c)) : ''; });
      sips.forEach((b, i) => b.classList.toggle('full', i < mugSips));
    },
    /** Little shake of the selected slot when a switch is refused. */
    shake() {
      el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
      clearTimeout(shakeTimer); shakeTimer = setTimeout(() => el.classList.remove('shake'), 320);
    },
    setVisible(on) { el.style.display = on ? '' : 'none'; },
  };
}
