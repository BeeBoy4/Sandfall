// The workbench screen (skill tree): one column per upgrade branch, bottom to top. Owned levels are filled, the next
// one can be bought with the sand you've put into the bench, later ones are shown greyed out.
import { BRANCHES, SHOP_TOOLS, nextCost } from '../game/upgrades.js';

const ICONS = {
  // cracked hourglass
  crack: `<svg viewBox="0 0 32 32"><path d="M8 4h16M8 28h16" stroke="#6b4524" stroke-width="2.4" stroke-linecap="round"/><path d="M10 5c0 6 5 8 5 11s-5 5-5 11h12c0-6-5-8-5-11s5-5 5-11z" fill="#dff3f7" stroke="#5c7d86" stroke-width="1.4"/><path d="M12 26c1-3 3-4 4-6 1 2 3 3 4 6z" fill="#f1c96f"/><path d="M19 7l-2 3 2 1-2 3" fill="none" stroke="#2c4a52" stroke-width="1.2"/></svg>`,
  // sack of sand
  carry: `<svg viewBox="0 0 32 32"><path d="M12 9c-4 4-7 9-7 13 0 4 3 6 11 6s11-2 11-6c0-4-3-9-7-13z" fill="#c9a36a" stroke="#5c4123" stroke-width="1.4" stroke-linejoin="round"/><path d="M11 6l3 3h4l3-3" fill="none" stroke="#5c4123" stroke-width="1.6"/><path d="M12 9h8" stroke="#5c4123" stroke-width="2"/></svg>`,
  // shovel: the sand-tool ladder
  tool: `<svg viewBox="0 0 32 32"><path d="M5 28L18 15" stroke="#a8743f" stroke-width="2.8" stroke-linecap="round"/><path d="M3 27l3 3M3.5 30.5l3-3" stroke="#6b4524" stroke-width="2" stroke-linecap="round"/><path d="M16 13l6-6c2-2 6-2 7 1s-1 5-3 7l-6 6z" fill="#c4ccd1" stroke="#5f6a70" stroke-width="1.3" stroke-linejoin="round"/><circle cx="24" cy="9" r="2.4" fill="#e9cf8f"/></svg>`,
  // rubber boot
  boots: `<svg viewBox="0 0 32 32"><path d="M10 4h9v15l7 3c2 1 2 3 2 5v1H8V24c0-2 2-4 2-6z" fill="#e0b13a" stroke="#5a4313" stroke-width="1.4" stroke-linejoin="round"/><path d="M8 25h20" stroke="#5a4313" stroke-width="1.4"/><path d="M10 8h9" stroke="#5a4313" stroke-width="1.2"/></svg>`,
  // a stack of sandbags
  wall: `<svg viewBox="0 0 32 32"><g stroke="#5c4123" stroke-width="1.3" stroke-linejoin="round"><path d="M3 24c0-3 2-4.500 6-4.500h5c4 0 6 1.500 6 4.500v2c0 1.600-2 2.500-6 2.500H9c-4 0-6-.9-6-2.500z" fill="#c9a36a"/><path d="M15 24c0-3 2-4.500 6-4.500h2c4 0 6 1.500 6 4.500v2c0 1.600-2 2.500-6 2.500h-2c-4 0-6-.9-6-2.500z" fill="#b8925a"/><path d="M7 15.500c0-3 2-4.500 6-4.500h4c4 0 6 1.500 6 4.500v2c0 1.600-2 2.500-6 2.500h-4c-4 0-6-.9-6-2.500z" fill="#d6b27a"/><path d="M11 7c0-2.500 2-3.500 5-3.500s5 1 5 3.500v1.500c0 1.400-2 2.200-5 2.200s-5-.8-5-2.200z" fill="#c9a36a"/></g></svg>`,
  mug: `<svg viewBox="0 0 32 32"><path d="M7 8h15l-1.4 19a2 2 0 0 1-2 1.8H10.4a2 2 0 0 1-2-1.8z" fill="#c26b43" stroke="#5a2c16" stroke-width="1.4" stroke-linejoin="round"/><path d="M21.6 12h2.4a3.2 3.2 0 0 1 0 6.4h-2.8" fill="none" stroke="#5a2c16" stroke-width="1.6"/><ellipse cx="14.5" cy="8" rx="7.5" ry="1.8" fill="#6cc6ea" stroke="#5a2c16" stroke-width="1.2"/></svg>`,
};
const GRAIN = `<svg class="grain" viewBox="0 0 16 16"><path d="M2 13c2-6 4-9 6-9s4 3 6 9z" fill="#f1d79a" stroke="#8a6a35" stroke-width="1.2" stroke-linejoin="round"/></svg>`;

export function createSkillTree({ onBuy, onClose }) {
  const el = document.createElement('div');
  el.id = 'skilltree';
  el.innerHTML = `<style>
    #skilltree { position: fixed; inset: 0; display: none; place-items: center; z-index: 9; background: rgba(25,35,30,.45);
      font-family: "Trebuchet MS", system-ui, sans-serif; color: #fff; }
    #skilltree .board { background: linear-gradient(180deg, #a8774a, #8a5d34); border: 4px solid #5e3c1e; border-radius: 16px;
      padding: 18px 22px 16px; box-shadow: 0 14px 50px rgba(0,0,0,.35); max-width: min(940px, 96vw); max-height: 94vh; overflow: auto; }
    #skilltree header { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 12px; }
    #skilltree h2 { margin: 0; font-size: 26px; text-shadow: 0 2px 3px rgba(0,0,0,.35); }
    #skilltree .bank { display: flex; align-items: center; gap: 6px; font-size: 20px; font-weight: 700; background: rgba(0,0,0,.22);
      padding: 6px 12px; border-radius: 10px; }
    #skilltree .grain { width: 18px; height: 18px; }
    #skilltree .msg { min-height: 20px; margin: -4px 0 10px; color: #fff3c4; font-size: 15px; }
    #skilltree .cols { display: grid; grid-template-columns: repeat(${BRANCHES.length}, minmax(140px, 1fr)); gap: 12px; }
    #skilltree .col { background: rgba(0,0,0,.18); border-radius: 12px; padding: 10px 8px; display: flex; flex-direction: column; align-items: center; }
    #skilltree .col h3 { margin: 4px 0 2px; font-size: 16px; }
    #skilltree .col .now { font-size: 12px; opacity: .85; margin-bottom: 8px; text-align: center; }
    #skilltree .col > svg { width: 40px; height: 40px; }
    #skilltree .nodes { display: flex; flex-direction: column-reverse; gap: 6px; width: 100%; }
    #skilltree .node { position: relative; border-radius: 9px; padding: 6px 8px; font-size: 13px; background: rgba(255,255,255,.08);
      border: 2px solid transparent; text-align: left; color: #fff; font-family: inherit; }
    #skilltree .node b { display: block; font-size: 13px; }
    #skilltree .node span { font-size: 12px; opacity: .85; }
    #skilltree .node.owned { background: #e8c27a; color: #3a2a10; }
    #skilltree .node.owned span { opacity: .75; }
    #skilltree .node.later { opacity: .45; }
    #skilltree .node.shop { font-size: 12px; font-style: italic; border: 2px dashed rgba(255,255,255,.4); }
    #skilltree button.node { cursor: pointer; border-color: #ffe08a; background: rgba(255,224,138,.18); }
    #skilltree button.node:hover { background: rgba(255,224,138,.32); }
    #skilltree button.node.poor { border-color: rgba(255,255,255,.3); background: rgba(255,255,255,.08); cursor: not-allowed; }
    #skilltree .cost { display: flex; align-items: center; gap: 3px; margin-top: 3px; font-weight: 700; font-size: 13px; }
    #skilltree .cost .grain { width: 13px; height: 13px; }
    #skilltree .poor .cost { color: #ffb38a; }
    #skilltree footer { display: flex; justify-content: space-between; align-items: center; margin-top: 14px; font-size: 13px; opacity: .9; gap: 12px; }
    #skilltree .close { font-family: inherit; font-weight: 700; font-size: 15px; color: #3a2a10; background: #ffe08a; border: none;
      border-radius: 9px; padding: 8px 16px; cursor: pointer; }
    #skilltree.shake .bank { animation: st-shake .3s; }
    @keyframes st-shake { 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
  </style>
  <div class="board">
    <header><h2>Workbench</h2><div class="bank">${GRAIN}<span class="n">0</span>&nbsp;sand</div></header>
    <div class="msg"></div>
    <div class="cols"></div>
    <footer><span>Bring sand here to pay for upgrades: press F at the bench to put in the sand you're holding.</span>
      <button class="close">Back to work (E)</button></footer>
  </div>`;
  document.body.append(el);
  const cols = el.querySelector('.cols'), bankN = el.querySelector('.bank .n'), msg = el.querySelector('.msg');
  el.querySelector('.close').onclick = () => onClose();
  let up = null, msgTimer = 0;

  function render() {
    bankN.textContent = String(Math.floor(up.bank + 1e-6));
    cols.innerHTML = BRANCHES.map((b) => {
      const lvl = up.levels[b.id], cost = nextCost(up, b.id);
      const nodes = b.levels.map((l, i) => {
        const body = `<b>${l.name}</b><span>${b.show(l)}</span>`;
        if (i <= lvl) return `<div class="node owned">${body}</div>`;
        if (i === lvl + 1) {
          const poor = up.bank + 1e-9 < cost;
          return `<button class="node ${poor ? 'poor' : ''}" data-b="${b.id}">${body}<div class="cost">${GRAIN}${cost}</div></button>`;
        }
        return `<div class="node later">${body}<div class="cost">${GRAIN}${b.costs[i - 1]}</div></div>`;
      }).join('');
      // the steps after the bench's last one are sold in the shop (for money): shown as dashed "in the shop" nodes, filled in once bought
      const later = b.shopAfter ? SHOP_TOOLS.map((l, i) => `<div class="node shop ${(up.shop?.tool || 0) > i ? 'owned' : 'later'}"><b>${l.name}</b><span>carry ${l.carryMax} · throw ${l.toolAmount} · in the shop</span></div>`).join('')
        : b.later ? `<div class="node later shop">${b.later}</div>` : '';
      return `<div class="col">${ICONS[b.id]}<h3>${b.title}</h3><div class="now">${cost === null ? (b.later || b.shopAfter ? 'Next: the shop' : 'Fully upgraded') : `Level ${lvl + 1} of ${b.levels.length}`}</div><div class="nodes">${nodes}${later}</div></div>`;
    }).join('');
    cols.querySelectorAll('button.node').forEach((btn) => { btn.onclick = () => onBuy(btn.dataset.b); });
  }
  function say(text) {
    msg.textContent = text; clearTimeout(msgTimer);
    msgTimer = setTimeout(() => { msg.textContent = ''; }, 2500);
  }

  return {
    get open() { return el.style.display !== 'none' && el.style.display !== ''; },
    show(upgrades) {
      up = upgrades; el.style.display = 'grid'; render();
      say(up.bank < 3 ? 'Scoop sand at the hourglass, bring it here and press F to put it in.' : '');
    },
    hide() { el.style.display = 'none'; },
    /** After a buy attempt: redraw, or shake the bank when there isn't enough sand. */
    result(r, id) {
      if (r.ok) { const b = BRANCHES.find((x) => x.id === id), l = b.levels[up.levels[id]]; say(`${b.title}: ${l.name}!${l.tool ? ' Press 3 to hold it.' : ''}`); }
      else if (r.reason === 'poor') { say('Not enough sand in the bench yet.'); el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
      render();
    },
  };
}
