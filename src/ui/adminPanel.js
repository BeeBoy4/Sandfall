// F3 info panel: the numbers behind the world.
import { adminLayerLine, adminGiftLine } from '../game/admin.js';
import { KIND_IDS } from '../game/treasure.js';

export function createAdminPanel() {
  const el = document.createElement('pre');
  el.id = 'admin';
  Object.assign(el.style, {
    position: 'fixed', top: '64px', right: '12px', margin: 0, padding: '10px 12px', display: 'none',
    background: 'rgba(10,20,25,.72)', color: '#e8f1f2', font: '12px/1.5 ui-monospace, Consolas, monospace',
    borderRadius: '8px', pointerEvents: 'none', zIndex: 5, whiteSpace: 'pre',
  });
  el.setAttribute('aria-label', 'Admin information');
  document.body.append(el);
  const f = (x, n = 2) => (Number.isFinite(x) ? x.toFixed(n) : '-');
  return {
    setVisible(on) { el.style.display = on ? 'block' : 'none'; },
    update(i) {
      el.textContent = [
        'ADMIN (F3)',
        `pos      ${f(i.pos.x)} ${f(i.pos.y)} ${f(i.pos.z)}`,
        `ground   ${f(i.ground, 3)} m   ${i.grounded ? 'on ground' : 'in air'}`,
        `cell     #${i.cell}  h=${f(i.cellHeight, 3)}  ${i.cls}`,
        `pile     ${f(i.pile, 1)}  (+${f(i.pileRate, 1)}/s)`,
        `carried  ${f(i.carried, 1)}`,
        `water    ${f(i.water, 1)}`,
        `health   ${f(i.health, 1)}   ${i.swimming ? 'swimming' : ''}`,
        `wall     ${i.wall ? `water left ${f(i.wall.water, 1)} / ${i.wall.cap}  (level ${f(i.wallLevel, 2)} m)` : 'none placed'}`,
        `evap     tank ${f(i.evapTank, 1)} / ${i.evapCap}   reserve ${f(i.evapReserve ?? 0, 1)} / ${i.evapReserveCap ?? 0}   money ${i.money}`,
        `treasure ${i.treasure ? `${i.nearFinds ?? 0} on the seabed nearby (+${i.treasure.finds.length} loose) \u00b7 took ${i.treasure.collected.size} \u00b7 bag ${i.treasure.bag.length} \u00b7 shelf ${i.treasure.shelf.length}/${KIND_IDS.length}` : '-'}`,
        `fps      ${i.fps}`,
        '',
        `layers   ${i.layers ? adminLayerLine(i.layers) : ''}`,
        `give     ${adminGiftLine()}`,
        'green = walk   blue = wade   yellow = almost   red = water',
      ].join('\n');
    },
  };
}
