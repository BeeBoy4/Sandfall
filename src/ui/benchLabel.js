// The floating sand counter over the workbench (only when you're close enough to use it).
import { createFloatLabel } from './floatLabel.js';

// a little heap of sand with a few loose grains
const ICON = `<svg viewBox="0 0 32 32"><path d="M3 26c2-1 4-7 8-10 2-1.6 3.5-5 5-5s3 3.4 5 5c4 3 6 9 8 10z" fill="#e9cf8f" stroke="#7a5a2a" stroke-width="1.4" stroke-linejoin="round"/><path d="M10 22c2-1 4-1 6-1M17 18c2 0 3 1 4 2" fill="none" stroke="#b9954f" stroke-width="1.2" stroke-linecap="round"/><circle cx="25" cy="9" r="1.2" fill="#e9cf8f" stroke="#7a5a2a" stroke-width=".8"/><circle cx="7" cy="12" r="1" fill="#e9cf8f" stroke="#7a5a2a" stroke-width=".8"/></svg>`;

export function createBenchLabel() {
  const label = createFloatLabel(ICON, 'benchlabel');
  return {
    /** show: wanted at all; (sx, sy): pixel position of the point above the table, or null when it's behind the camera. */
    update(show, bank, sx, sy) { label.update(show, String(Math.floor(bank + 1e-6)), sx, sy); },
  };
}
