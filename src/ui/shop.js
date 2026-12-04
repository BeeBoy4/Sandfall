// The shop screen (design §7.18), styled like the workbench skill tree: wooden board, one column per ladder, cards with
// drawn icons, a coin price and a Buy button. A card is greyed with a padlock when the step before it (or the wall) is missing,
// shows "Owned" once bought. No instructions: the cards say it all.
import { SHOP_ITEMS, itemState } from '../game/shop.js';
import { BRANCHES } from '../game/upgrades.js';
import { TOOL_ICONS, CARRY_ICONS, PUMP_ICON } from './hotbar.js';
import { PUMP_RATE, PUMP_TANK } from '../config.js';

export const COIN = `<svg class="coin" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#f7c948" stroke="#fff" stroke-width="1.5"/><circle cx="12" cy="12" r="6.6" fill="none" stroke="#c98f1a" stroke-width="1.4"/><path d="M12 8v8M9.8 10.2c0-1 1-1.6 2.2-1.6s2.2.6 2.2 1.5c0 1.9-4.4 1.2-4.4 3.2 0 .9 1 1.5 2.2 1.5s2.2-.6 2.2-1.5" fill="none" stroke="#c98f1a" stroke-width="1.3" stroke-linecap="round"/></svg>`;
const LOCK = `<svg class="lock" viewBox="0 0 32 32"><path d="M11 14v-3.5a5 5 0 0 1 10 0V14" fill="none" stroke="#e9e2d2" stroke-width="2.4"/><rect x="8.500" y="14" width="15" height="11" rx="2" fill="#e9e2d2"/><circle cx="16" cy="19" r="1.800" fill="#4a5a60"/></svg>`;
const TICK = `<svg class="tick" viewBox="0 0 16 16"><path d="M3 8.500l3.300 3.300L13 4.800" fill="none" stroke="#3a2a10" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const ICONS = { shovel: TOOL_ICONS.shovel, sack: CARRY_ICONS.sack, bucket: TOOL_ICONS.bucket, pump: PUMP_ICON, toyShovel: TOOL_ICONS.toyShovel };
const MUG_ICON = `<svg viewBox="0 0 32 32"><path d="M7 8h15l-1.400 19a2 2 0 0 1-2 1.800H10.400a2 2 0 0 1-2-1.800z" fill="#c26b43" stroke="#5a2c16" stroke-width="1.400" stroke-linejoin="round"/><path d="M21.600 12h2.400a3.200 3.200 0 0 1 0 6.400h-2.800" fill="none" stroke="#5a2c16" stroke-width="1.600"/><ellipse cx="14.500" cy="8" rx="7.500" ry="1.800" fill="#8a3f22" stroke="#5a2c16" stroke-width="1.200"/></svg>`;

const stat = (item) => (item.info ? `carry ${item.info.carryMax} · throw ${item.info.toolAmount}` : `${PUMP_RATE} sips / s · holds ${PUMP_TANK}`);

export function createShopScreen({ onBuy, onClose }) {
  const el = document.createElement('div');
  el.id = 'shopscreen';
  el.innerHTML = `<style>
    #shopscreen { position: fixed; inset: 0; display: none; place-items: center; z-index: 9; background: rgba(25,35,30,.45);
      font-family: "Trebuchet MS", system-ui, sans-serif; color: #fff; }
    #shopscreen .board { background: linear-gradient(180deg, #a8774a, #8a5d34); border: 4px solid #5e3c1e; border-radius: 16px;
      padding: 0 22px 16px; box-shadow: 0 14px 50px rgba(0,0,0,.35); max-width: min(620px, 96vw); max-height: 94vh; overflow: auto; }
    #shopscreen .awning { height: 26px; margin: 0 -22px 14px; background: repeating-linear-gradient(90deg, #d9473a 0 34px, #f4ead2 34px 68px);
      border-radius: 10px 10px 0 0; box-shadow: 0 4px 0 rgba(0,0,0,.18); }
    #shopscreen header { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 12px; }
    #shopscreen h2 { margin: 0; font-size: 26px; text-shadow: 0 2px 3px rgba(0,0,0,.35); }
    #shopscreen .purse { display: flex; align-items: center; gap: 6px; font-size: 20px; font-weight: 700; background: rgba(0,0,0,.22); padding: 6px 12px; border-radius: 10px; }
    #shopscreen .coin { width: 20px; height: 20px; }
    #shopscreen .cols { display: grid; grid-template-columns: repeat(2, minmax(190px, 1fr)); gap: 12px; }
    #shopscreen .col { background: rgba(0,0,0,.18); border-radius: 12px; padding: 10px 8px; display: flex; flex-direction: column; align-items: center; }
    #shopscreen .col h3 { margin: 4px 0 8px; font-size: 16px; }
    #shopscreen .nodes { display: flex; flex-direction: column-reverse; gap: 6px; width: 100%; }
    #shopscreen .card { position: relative; display: grid; grid-template-columns: 44px 1fr; align-items: center; column-gap: 8px; border-radius: 9px;
      padding: 6px 8px; font-size: 13px; text-align: left; color: #fff; font-family: inherit; background: rgba(255,255,255,.08); border: 2px solid transparent; }
    #shopscreen .card > svg.ic { width: 40px; height: 40px; grid-row: 1 / span 3; }
    #shopscreen .card b { font-size: 14px; }
    #shopscreen .card .st { font-size: 12px; opacity: .85; }
    #shopscreen .price { display: flex; align-items: center; gap: 4px; font-weight: 700; font-size: 14px; margin-top: 2px; }
    #shopscreen .price .coin { width: 15px; height: 15px; }
    #shopscreen .card.owned { background: #e8c27a; color: #3a2a10; }
    #shopscreen .card.owned .st { opacity: .75; }
    #shopscreen .card .tick { width: 15px; height: 15px; margin-left: 2px; }
    #shopscreen .card.base { background: rgba(255,255,255,.05); opacity: .8; }
    #shopscreen .card.locked { opacity: .45; }
    #shopscreen .card.locked .ic { filter: grayscale(.9); }
    #shopscreen .card .lock { position: absolute; right: 7px; top: 7px; width: 18px; height: 18px; }
    #shopscreen button.card { cursor: pointer; border-color: #ffe08a; background: rgba(255,224,138,.18); }
    #shopscreen button.card:hover { background: rgba(255,224,138,.32); }
    #shopscreen button.card.poor { border-color: rgba(255,255,255,.3); background: rgba(255,255,255,.08); cursor: not-allowed; }
    #shopscreen button.card.poor .price { color: #ffb38a; }
    #shopscreen button.card.bought { animation: sh-pop .4s; }
    #shopscreen footer { display: flex; justify-content: flex-end; margin-top: 14px; }
    #shopscreen .close { font-family: inherit; font-weight: 700; font-size: 15px; color: #3a2a10; background: #ffe08a; border: none; border-radius: 9px; padding: 8px 16px; cursor: pointer; }
    #shopscreen.shake .purse { animation: sh-shake .3s; }
    @keyframes sh-shake { 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
    @keyframes sh-pop { 40% { transform: scale(1.06); } }
    @media (max-width: 520px) { #shopscreen .cols { grid-template-columns: 1fr; } }
  </style>
  <div class="board">
    <div class="awning"></div>
    <header><h2>Shop</h2><div class="purse">${COIN}<span class="n">0</span></div></header>
    <div class="cols"></div>
    <footer><button class="close">Close (E)</button></footer>
  </div>`;
  document.body.append(el);
  const cols = el.querySelector('.cols'), purse = el.querySelector('.purse .n');
  el.querySelector('.close').onclick = () => onClose();
  let up = null, wallet = null, bought = null;

  const card = (item) => {
    const st = itemState(up, wallet.money, item), body = `${`<svg class="ic" viewBox="0 0 32 32">${ICONS[item.icon].replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`}<b>${item.name}</b><span class="st">${stat(item)}</span>`;
    if (st === 'owned') return `<div class="card owned">${body}<span class="price">${TICK}</span></div>`;
    if (st === 'locked') return `<div class="card locked">${body}<span class="price">${COIN}${item.price}</span>${LOCK}</div>`;
    return `<button class="card ${st === 'poor' ? 'poor' : ''} ${bought === item.id ? 'bought' : ''}" data-id="${item.id}">${body}<span class="price">${COIN}${item.price}</span></button>`;
  };
  // the card for a step you already have (the workbench's last tool, the mug): context at the bottom of the ladder
  const base = (name, key, icon, text) => `<div class="card base"><svg class="ic" viewBox="0 0 32 32">${icon.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg><b>${name}</b><span class="st">${text}</span></div>`;
  function render() {
    purse.textContent = String(Math.floor(wallet.money + 1e-6));
    const last = BRANCHES.find((b) => b.id === 'tool').levels.at(-1);
    cols.innerHTML = `<div class="col"><h3>Sand tools</h3><div class="nodes">${base(last.name, 'toy', ICONS.toyShovel, 'from the workbench')}${SHOP_ITEMS.filter((i) => i.group === 'tool').map(card).join('')}</div></div>
      <div class="col"><h3>Pump</h3><div class="nodes">${base('Mug', 'mug', MUG_ICON, 'your start')}${SHOP_ITEMS.filter((i) => i.group === 'pump').map(card).join('')}</div></div>`;
    cols.querySelectorAll('button.card').forEach((b) => { b.onclick = () => onBuy(b.dataset.id); });
    bought = null;
  }
  return {
    get open() { return el.style.display !== 'none' && el.style.display !== ''; },
    show(upgrades, w) { up = upgrades; wallet = w; el.style.display = 'grid'; render(); },
    hide() { el.style.display = 'none'; },
    /** After a buy attempt: redraw (the new card pops), or shake the purse when you can't pay. */
    result(r, id) {
      if (r.ok) bought = id; else if (r.reason === 'poor') { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
      render();
    },
  };
}
