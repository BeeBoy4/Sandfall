// The floating tank level over the evaporator ("12 / 30"), only when you're close enough to use it.
import { createFloatLabel } from './floatLabel.js';
import { EVAP_TANK } from '../config.js';

const ICON = `<svg viewBox="0 0 16 20"><path d="M8 1.5C6 5 2.5 8.6 2.5 12.5a5.5 5.5 0 0 0 11 0C13.5 8.6 10 5 8 1.5z" fill="#7fb8a6" stroke="#fff" stroke-width="1.3" stroke-linejoin="round"/><path d="M5.6 12.6a2.5 2.5 0 0 0 1.9 2.6" fill="none" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity=".8"/></svg>`;

export function createEvapLabel() {
  const label = createFloatLabel(ICON, 'evaplabel');
  return { update(show, tank, sx, sy) { label.update(show, `${Math.ceil(tank - 1e-6)} / ${EVAP_TANK}`, sx, sy); } };
}
