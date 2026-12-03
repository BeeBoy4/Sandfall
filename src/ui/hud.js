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
      <div class="row"><svg class="drop" viewBox="0 0 16 20"><path d="M8 1.5C6 5 2.5 8.6 2.5 12.5a5.5 5.5 0 0 0 11 0C13.5 8.6 10 5 8 1.5z" fill="#5cccff" stroke="#fff" stroke-width="1.3" stroke-linejoin="round"/><path d="M5.6 12.6a2.5 2.5 0 0 0 1.9 2.6" fill="none" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity=".8"/></svg><div class="bar"><i></i></div></div>
    </div>`;
  const faint = document.createElement('div');
  faint.id = 'faint';
  faint.textContent = 'You passed out from the heat…';
  document.body.append(root, faint);
  const $ = (s) => root.querySelector(s);
  const bar = $('.bar'), fill = $('.bar > i');
  const hint = $('.hint');
  return {
    root,
    update({ surv, hintText }) {
      const f = surv.water / WATER_MAX;
      fill.style.width = `${(f * 100).toFixed(1)}%`;
      bar.classList.toggle('low', f < 0.25);
      if (hint.textContent !== hintText) hint.textContent = hintText;
    },
    setFaint(on) { faint.classList.toggle('on', on); },
    setVisible(on) { root.style.display = on ? '' : 'none'; },
  };
}
