// Seabed colour by depth: sandy shallows fading through turquoise to deep blue by 8 m.
// Pure function; stops are sRGB, interpolated in sRGB and written out as linear rgb (like THREE.Color from hex).
const STOPS = [
  [0, '#d9c48d'],
  [1, '#9cc7b0'],
  [2.5, '#3f9a9a'],
  [5, '#1e6178'],
  [8, '#0b3c66'],
].map(([d, hex]) => [d, [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)]);

const toLinear = (v) => (v < 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));

export function seabedColor(depth, out) {
  const last = STOPS.length - 1;
  let a, b, t;
  if (!(depth > 0)) { a = b = STOPS[0]; t = 0; }
  else if (depth >= STOPS[last][0]) { a = b = STOPS[last]; t = 0; }
  else {
    let i = 0;
    while (depth > STOPS[i + 1][0]) i++;
    a = STOPS[i]; b = STOPS[i + 1]; t = (depth - a[0]) / (b[0] - a[0]);
  }
  out.r = toLinear(a[1][0] + (b[1][0] - a[1][0]) * t);
  out.g = toLinear(a[1][1] + (b[1][1] - a[1][1]) * t);
  out.b = toLinear(a[1][2] + (b[1][2] - a[1][2]) * t);
  return out;
}
