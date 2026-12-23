import { poly } from './draw.js';

const W = 430, B = 290, H = 170;
const P = (x, y, z) => [70 + x + y * 0.26, 372 - y * 0.5 - z * 0.87];

export function drawCarton(svg, { ordered, received, money, t }) {
  // t: 0 open, 1 flaps shut, 2 tape across.
  const shut = Math.min(1, t), run = Math.max(0, t - 1), a = 3.72 * (1 - shut);
  const per = Math.ceil(ordered / 10), n = Math.ceil(ordered / per), have = Math.floor(received / per);
  const cos = Math.cos(a), sin = Math.sin(a), up = shut > 0.55;
  const Lf = B / 2, Ls = 118;
  const front = poly([P(0, 0, H), P(W, 0, H), P(W, Lf * cos, H + Lf * sin), P(0, Lf * cos, H + Lf * sin)], up ? '#dcb27c' : '#c08f52');
  const back = poly([P(0, B, H), P(W, B, H), P(W, B - Lf * cos, H + Lf * sin), P(0, B - Lf * cos, H + Lf * sin)], up ? '#e2bb88' : '#e8c799');
  const left = poly([P(0, 0, H), P(0, B, H), P(Ls * cos, B, H + Ls * sin), P(Ls * cos, 0, H + Ls * sin)], '#d2a469');
  const right = poly([P(W, 0, H), P(W, B, H), P(W - Ls * cos, B, H + Ls * sin), P(W - Ls * cos, 0, H + Ls * sin)], '#cfa066');

  let s = `<ellipse cx="330" cy="378" rx="330" ry="26" fill="#0b3f41" opacity=".12"/>`;
  if (!up) s += back + left + right;
  s += poly([P(0, 0, H), P(W, 0, H), P(W, B, H), P(0, B, H)], '#8a6234');
  if (!up) {
    const cols = Math.ceil(n / 2), cw = W / cols, ch = B / 2, floor = H - 74;
    // Inside walls, then the units in two rows. Missing ones are empty outlines.
    s += poly([P(0, B, H), P(W, B, H), P(W, B, floor), P(0, B, floor)], '#a87840');
    for (const row of [1, 0]) for (let i = 0; i < cols; i++) {
      const k = (1 - row) * cols + i;
      if (k >= n) continue;
      const x0 = i * cw + 9, x1 = x0 + cw - 18, y0 = row * ch + 12, y1 = y0 + ch - 24, z = H - 14;
      const top = [P(x0, y0, z), P(x1, y0, z), P(x1, y1, z), P(x0, y1, z)];
      if (k < have) {
        s += poly([P(x0, y0, z - 34), P(x1, y0, z - 34), P(x1, y0, z), P(x0, y0, z)], '#b9d6d3') + poly(top, '#f4faf9');
        s += poly([P(x0 + 10, y0 + 40, z), P(x1 - 10, y0 + 40, z), P(x1 - 10, y0 + 70, z), P(x0 + 10, y0 + 70, z)], '#0b6a6b');
      } else s += poly(top, '#6d4a22', 'stroke="#ffe08a" stroke-width="3" stroke-dasharray="8 6"');
    }
  }
  s += poly([P(W, 0, 0), P(W, B, 0), P(W, B, H), P(W, 0, H)], '#a87840');
  s += poly([P(0, 0, 0), P(W, 0, 0), P(W, 0, H), P(0, 0, H)], '#c79658');
  if (up) s += left + right + back + front; else s += front;

  if (run > 0) {
    const y0 = B / 2 - 62, y1 = B / 2 + 62, e = W * Math.min(1, run * 1.15);
    s += poly([P(0, y0, H), P(e, y0, H), P(e, y1, H), P(0, y1, H)], '#0b6a6b');
    if (run > 0.87) {
      s += poly([P(W, y0, H), P(W, y1, H), P(W, y1, H - 62), P(W, y0, H - 62)], '#064a4c');
      const c = P(W / 2, B / 2, H);
      s += `<g transform="matrix(1 0 -.26 .6 ${c[0]} ${c[1]})"><text class="seal" textLength="${W - 40}" lengthAdjust="spacingAndGlyphs" dy=".36em">${money} “acceptance in full”</text></g>`;
    }
  }
  svg.innerHTML = s;
}
