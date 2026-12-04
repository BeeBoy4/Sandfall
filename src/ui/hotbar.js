// Hotbar: what's in your hand. Three slots with our own drawn icons (no emoji), the selected one highlighted.
import { SLOTS } from '../game/inventory.js';
import { MUG_SIPS, PUMP_TANK } from '../config.js';

const ICONS = {
  // work glove, palm facing us, fingers up
  hands: `<svg viewBox="0 0 32 32"><path d="M9 29v-5c-2-2-4-5-4-8 0-1.6 2-1.8 3-.4l2 3V7.5a1.7 1.7 0 0 1 3.4 0V14V5.2a1.7 1.7 0 0 1 3.4 0V14V6a1.7 1.7 0 0 1 3.4 0v8.5V9a1.6 1.6 0 0 1 3.2 0v9c0 4-1.5 6-3 7.5V29z" fill="#d2ae74" stroke="#5c4123" stroke-width="1.4" stroke-linejoin="round"/><path d="M9 26.5h11.4" stroke="#5c4123" stroke-width="1.4"/></svg>`,
  // clay mug with handle
  mug: `<svg viewBox="0 0 32 32"><path d="M7 8h15l-1.4 19a2 2 0 0 1-2 1.8H10.4a2 2 0 0 1-2-1.8z" fill="#c26b43" stroke="#5a2c16" stroke-width="1.4" stroke-linejoin="round"/><path d="M21.6 12h2.4a3.2 3.2 0 0 1 0 6.4h-2.8" fill="none" stroke="#5a2c16" stroke-width="1.6"/><ellipse cx="14.5" cy="8" rx="7.5" ry="1.8" fill="#8a3f22" stroke="#5a2c16" stroke-width="1.2"/></svg>`,
  // padlock: the tool slot before you've made a tool
  wall: `<svg viewBox="0 0 32 32"><path d="M11 14v-3.5a5 5 0 0 1 10 0V14" fill="none" stroke="#e9e2d2" stroke-width="2"/><rect x="8.5" y="14" width="15" height="11" rx="2" fill="#e9e2d2"/><circle cx="16" cy="19" r="1.6" fill="#4a5a60"/></svg>`, // padlock until you own the wall
  tool: `<svg viewBox="0 0 32 32"><path d="M11 14v-3.5a5 5 0 0 1 10 0V14" fill="none" stroke="#e9e2d2" stroke-width="2"/><rect x="8.5" y="14" width="15" height="11" rx="2" fill="#e9e2d2"/><circle cx="16" cy="19" r="1.6" fill="#4a5a60"/></svg>`,
};

// bare hand (before the work glove) and the bigger things to drink from
const HAND_BARE = `<svg viewBox="0 0 32 32"><path d="M9 29v-5c-2-2-4-5-4-8 0-1.6 2-1.8 3-.4l2 3V7.5a1.7 1.7 0 0 1 3.4 0V14V5.2a1.7 1.7 0 0 1 3.4 0V14V6a1.7 1.7 0 0 1 3.4 0v8.5V9a1.6 1.6 0 0 1 3.2 0v9c0 4-1.5 6-3 7.5V29z" fill="#e8b98f" stroke="#7a4f30" stroke-width="1.4" stroke-linejoin="round"/><path d="M8.6 26.5h12.2v2.8H8.6z" fill="#4a87b5"/></svg>`;
const MUG_ICONS = {
  bigMug: `<svg viewBox="0 0 32 32"><path d="M5 6h17l-1 20a2.4 2.4 0 0 1-2.4 2.2H8.4A2.4 2.4 0 0 1 6 26z" fill="#3d7fc1" stroke="#1d4a78" stroke-width="1.4" stroke-linejoin="round"/><path d="M21.6 10h3a3.8 3.8 0 0 1 0 7.6h-3.4" fill="none" stroke="#1d4a78" stroke-width="1.8"/><ellipse cx="13.5" cy="6" rx="8.5" ry="2" fill="#6cc6ea" stroke="#f2f4f5" stroke-width="1.4"/></svg>`,
  bottle: `<svg viewBox="0 0 32 32"><path d="M13 3h6v3h-6z" fill="#d9473a"/><path d="M13.5 6h5v3l3 3v15a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2V12l3-3z" fill="#e3f5fc" stroke="#4d8aa3" stroke-width="1.3" stroke-linejoin="round"/><path d="M10.6 17h10.8v10a1.6 1.6 0 0 1-1.6 1.6h-7.6a1.6 1.6 0 0 1-1.6-1.6z" fill="#6cc6ea"/><path d="M10.6 14h10.8v4H10.6z" fill="#3d7fc1"/></svg>`,
  canteen: `<svg viewBox="0 0 32 32"><path d="M14 3h4v4h-4z" fill="#b9c2c8" stroke="#5f6a70" stroke-width="1"/><circle cx="16" cy="18" r="10.5" fill="#7d8a4c" stroke="#4a5428" stroke-width="1.4"/><circle cx="16" cy="18" r="7.5" fill="none" stroke="#9aa767" stroke-width="1.2" stroke-dasharray="2 2"/><path d="M26 15c3 0 3 6 0 6" fill="none" stroke="#6e5232" stroke-width="1.8"/></svg>`,
};
// carry counter: what you carry sand in
export const CARRY_ICONS = {
  one: ICONS_HAND(), both: `<svg viewBox="0 0 32 32"><g transform="translate(-4 2) scale(.8)">${ICONS_HAND_PATH()}</g><g transform="translate(36 2) scale(-.8 .8)">${ICONS_HAND_PATH()}</g></svg>`,
  pockets: `<svg viewBox="0 0 32 32"><path d="M5 5h22v13c0 6-5 10-11 10S5 24 5 18z" fill="#4f6f8f" stroke="#26394c" stroke-width="1.4" stroke-linejoin="round"/><path d="M5 10h22" stroke="#26394c" stroke-width="1.4" stroke-dasharray="2 1.6"/><path d="M11 14h10" stroke="#e9cf8f" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  pouch: `<svg viewBox="0 0 32 32"><path d="M13 7h6l-1 4c5 2 8 6 8 10 0 5-4 8-10 8S6 26 6 21c0-4 3-8 8-10z" fill="#8a5432" stroke="#4d2c16" stroke-width="1.4" stroke-linejoin="round"/><path d="M12 10.5h8" stroke="#6e5232" stroke-width="2"/><path d="M11 6l2-3M21 6l-2-3" stroke="#6e5232" stroke-width="1.5"/></svg>`,
  sack: `<svg viewBox="0 0 32 32"><path d="M12 9c-4 4-7 9-7 13 0 4 3 6 11 6s11-2 11-6c0-4-3-9-7-13z" fill="#c9a36a" stroke="#5c4123" stroke-width="1.4" stroke-linejoin="round"/><path d="M11 6l3 3h4l3-3" fill="none" stroke="#5c4123" stroke-width="1.6"/><path d="M12 9h8" stroke="#5c4123" stroke-width="2"/><rect x="17" y="17" width="5" height="5" fill="#a9864f" transform="rotate(12 19 19)"/></svg>`,
};
function ICONS_HAND_PATH() { return '<path d="M9 29v-5c-2-2-4-5-4-8 0-1.6 2-1.8 3-.4l2 3V7.5a1.7 1.7 0 0 1 3.4 0V14V5.2a1.7 1.7 0 0 1 3.4 0V14V6a1.7 1.7 0 0 1 3.4 0v8.5V9a1.6 1.6 0 0 1 3.2 0v9c0 4-1.5 6-3 7.5V29z" fill="#d2ae74" stroke="#5c4123" stroke-width="1.6" stroke-linejoin="round"/>'; }
function ICONS_HAND() { return `<svg viewBox="0 0 32 32">${ICONS_HAND_PATH()}</svg>`; }

// the hand pump for slot 4 once the wall stands: a red nozzle grip with a black ring and silver end, a coiled hose with red cuffs
export const PUMP_ICON = `<svg viewBox="0 0 32 32"><path d="M5 25c0 3 3 4 7 4 6 0 11-2 11-6s-5-5-9-5-8-1-8-4 4-4 9-4" fill="none" stroke="#cfd8dc" stroke-width="3.6" stroke-linecap="round"/><path d="M5 25c0 3 3 4 7 4 6 0 11-2 11-6s-5-5-9-5-8-1-8-4 4-4 9-4" fill="none" stroke="#6f7f86" stroke-width="1" stroke-linecap="round" opacity=".7"/><g stroke="#8e1f1a" stroke-width="1"><rect x="3.600" y="22" width="3.600" height="2.400" rx=".8" fill="#e5483b"/><rect x="18" y="28.600" width="2.400" height="2.800" rx=".8" fill="#e5483b" transform="rotate(-70 19 30)"/><rect x="21" y="17" width="2.400" height="3.200" rx=".8" fill="#e5483b" transform="rotate(-20 22 18)"/></g><g stroke="#1d1d1d" stroke-width="1" stroke-linejoin="round"><path d="M17 5.500l5-1.800 4.600 6.800-5 2.400z" fill="#e5483b"/><path d="M13 7.800l5-1.700 1.400 3.600-4.800 2z" fill="#2b2b2b"/><path d="M6.500 9.600l6.600-2.300 1.300 3.300-6.200 2.700z" fill="#c9d1d6" stroke="#5f6a70"/></g></svg>`;

// the sandbag wall for slot 4: a short run of stacked burlap bags
const WALL_ICON = `<svg viewBox="0 0 32 32"><g stroke="#5c4123" stroke-width="1.3" stroke-linejoin="round"><path d="M3 24c0-3 2-4.5 6-4.5h5c4 0 6 1.500 6 4.500v2c0 1.600-2 2.500-6 2.500H9c-4 0-6-.9-6-2.500z" fill="#c9a36a"/><path d="M15 24c0-3 2-4.500 6-4.500h2c4 0 6 1.500 6 4.500v2c0 1.600-2 2.500-6 2.500h-2c-4 0-6-.9-6-2.500z" fill="#b8925a"/><path d="M7 15.500c0-3 2-4.500 6-4.500h4c4 0 6 1.500 6 4.500v2c0 1.600-2 2.500-6 2.500h-4c-4 0-6-.9-6-2.500z" fill="#d6b27a"/><path d="M11 7c0-2.500 2-3.500 5-3.500s5 1 5 3.500v1.500c0 1.400-2 2.200-5 2.200s-5-.8-5-2.200z" fill="#c9a36a"/></g></svg>`;

// sand tools for slot 3
export const TOOL_ICONS = {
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
    #hotbar .carry { align-self: center; display: flex; align-items: center; gap: 4px; margin-right: 6px; padding: 4px 9px 4px 5px;
      border-radius: 10px; background: rgba(30,45,50,.55); color: #fff; font-weight: 700; font-size: 14px; text-shadow: 0 1px 2px #000; }
    #hotbar .carry svg { width: 28px; height: 28px; }
    #hotbar .slot.sel { border-color: #ffe08a; transform: translateY(-4px); background: rgba(30,45,50,.72); }
    #hotbar .slot.locked { opacity: .5; }
    #hotbar .slot.placed .icon { opacity: .35; filter: grayscale(.6); }
    #hotbar .key { position: absolute; left: 5px; top: 2px; font-size: 11px; color: rgba(255,255,255,.75); }
    #hotbar .count { position: absolute; right: 6px; bottom: 3px; font-size: 13px; font-weight: 700; color: #fff; text-shadow: 0 1px 2px #000; }
    #hotbar .sips { position: absolute; left: 0; right: 0; bottom: 4px; display: flex; justify-content: center; gap: 2px; }
    #hotbar .sips b { width: 6px; height: 6px; border-radius: 50%; background: rgba(255,255,255,.25); }
    #hotbar .sips b.full { background: #6cc6ea; }
    #hotbar .sips.salt b.full { background: #8aa592; }
    #hotbar .pumpbar { position: absolute; left: 8px; right: 8px; bottom: 4px; height: 6px; border-radius: 3px; background: rgba(255,255,255,.22); overflow: hidden; display: none; }
    #hotbar .pumpbar i { display: block; height: 100%; width: 0; background: #8aa592; }
    #hotbar .slot.haspump .pumpbar { display: block; }
    #hotbar.shake .slot.sel { animation: hb-shake .3s; }
    @keyframes hb-shake { 25% { transform: translate(-3px,-4px); } 75% { transform: translate(3px,-4px); } }
  </style>` + SLOTS.map((s) => `<div class="slot ${s.id === 'tool' || s.id === 'wall' ? 'locked' : ''}" data-id="${s.id}"><span class="key">${s.key}</span><span class="icon">${ICONS[s.id]}</span>${
    s.id === 'hands' || s.id === 'tool' ? '<span class="count"></span>' : s.id === 'wall' ? '<span class="pumpbar"><i></i></span>' : s.id === 'mug' ? `<span class="sips">${'<b></b>'.repeat(MUG_SIPS)}</span>` : ''}</div>`).join('');
  document.body.append(el);
  const slots = [...el.querySelectorAll('.slot')];
  const counts = [...el.querySelectorAll('.count')], sipBox = el.querySelector('.sips');
  const toolSlot = el.querySelector('[data-id="tool"]'), wallSlot = el.querySelector('[data-id="wall"]');
  const handSlot = el.querySelector('[data-id="hands"] .icon'), mugSlot = el.querySelector('[data-id="mug"] .icon');
  // carry counter, left of the slots: what you carry sand in, and how full it is
  const carryBox = document.createElement('div');
  carryBox.className = 'carry'; carryBox.innerHTML = '<span class="icon"></span><span class="n"></span>';
  el.prepend(carryBox);
  let toolShown = null, wallShown = null, gloveShown = null, mugShown = null, carryShown = null;
  let sips = [...sipBox.querySelectorAll('b')];
  let shakeTimer = 0;
  return {
    update({ slot, carried, mugSips, mugSalt = false, wall = null, wallPlaced = false, pump = false, pumpTank = 0, mugMax = MUG_SIPS, tool = null, glove = true, mug = 'mug', carry = 'one', carryMax = 2 }) {
      if (glove !== gloveShown) { gloveShown = glove; handSlot.innerHTML = glove ? ICONS.hands : HAND_BARE; }
      if (mug !== mugShown) { mugShown = mug; mugSlot.innerHTML = MUG_ICONS[mug] || ICONS.mug; }
      if (carry !== carryShown) { carryShown = carry; carryBox.querySelector('.icon').innerHTML = CARRY_ICONS[carry]; }
      carryBox.querySelector('.n').textContent = `${Math.floor(carried + 1e-6)} / ${carryMax}`;
      if (tool !== toolShown) {
        // padlock until you own a tool, then that tool's picture
        toolShown = tool;
        toolSlot.querySelector('.icon').innerHTML = tool ? TOOL_ICONS[tool] : ICONS.tool;
        toolSlot.classList.toggle('locked', !tool);
      }
      // slot 4: padlock until you buy the wall, then the sandbag wall; once it stands and you own the hand pump, the pump with its tank bar
      const wallLook = !wall ? 'lock' : pump && wallPlaced ? 'pump' : 'wall';
      if (wallLook !== wallShown) {
        wallShown = wallLook;
        wallSlot.querySelector('.icon').innerHTML = wallLook === 'lock' ? ICONS.wall : wallLook === 'pump' ? PUMP_ICON : WALL_ICON;
        wallSlot.classList.toggle('locked', !wall);
        wallSlot.classList.toggle('haspump', wallLook === 'pump');
      }
      if (wallLook === 'pump') wallSlot.querySelector('.pumpbar i').style.width = `${Math.max(0, Math.min(1, pumpTank / PUMP_TANK)) * 100}%`;
      wallSlot.classList.toggle('placed', !!wall && wallPlaced && !pump); // dimmed while the wall stands in the water and there is no pump to hold
      sipBox.classList.toggle('salt', !!mugSalt);
      if (sips.length !== mugMax) { sipBox.innerHTML = '<b></b>'.repeat(mugMax); sips = [...sipBox.querySelectorAll('b')]; }
      slots.forEach((s, i) => s.classList.toggle('sel', i === slot));
      const c = Math.floor(carried + 1e-6);
      // the sand count shows on whatever is holding the sand (the selected hands or tool slot)
      counts.forEach((el) => { el.textContent = carried > 0 && el.parentElement === slots[slot] ? String(Math.max(1, c)) : ''; });
      // a dot per sip; a half-drunk sip shows as a fainter dot
      sips.forEach((b, i) => {
        const part = Math.max(0, Math.min(1, mugSips - i));
        b.classList.toggle('full', part > 0);
        b.style.opacity = part > 0 && part < 1 ? String(0.35 + 0.65 * part) : '';
      });
    },
    /** Little shake of the selected slot when a switch is refused. */
    shake() {
      el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
      clearTimeout(shakeTimer); shakeTimer = setTimeout(() => el.classList.remove('shake'), 320);
    },
    setVisible(on) { el.style.display = on ? '' : 'none'; },
  };
}
