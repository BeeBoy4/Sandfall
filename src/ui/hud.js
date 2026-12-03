// On-screen meters: water, context hints, pass-out fade. (Mug sips and carried sand are on the hotbar.)
import './hud.css';
import { WATER_MAX } from '../config.js';

export function createHud() {
  const root = document.createElement('div');
  root.id = 'hud';
  root.innerHTML = `
    <div class="cross"></div>
    <div class="hint"></div>
    <div class="panel">
      <div class="row">💧 <div class="bar"><i></i></div></div>
      <div class="row shade"></div>
    </div>`;
  const faint = document.createElement('div');
  faint.id = 'faint';
  faint.textContent = 'You passed out from the heat…';
  document.body.append(root, faint);
  const $ = (s) => root.querySelector(s);
  const bar = $('.bar'), fill = $('.bar > i');
  const hint = $('.hint'), shade = $('.shade');
  return {
    root,
    update({ surv, sand, hintText, inShade }) {
      const f = surv.water / WATER_MAX;
      fill.style.width = `${(f * 100).toFixed(1)}%`;
      bar.classList.toggle('low', f < 0.25);
      if (hint.textContent !== hintText) hint.textContent = hintText;
      shade.textContent = inShade ? 'In the shade — not getting thirstier' : '';
    },
    setFaint(on) { faint.classList.toggle('on', on); },
    setVisible(on) { root.style.display = on ? '' : 'none'; },
  };
}
