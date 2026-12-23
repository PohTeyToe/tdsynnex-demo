import { add, show } from './dates.js';
import { box, camera, hull, poly, project } from './draw.js';

const TERMS = { tape: '#0b6a6b', dark: '#064a4c', y: [0.85, 1.4], cells: 6, first: 0 };
const GUIDE = { tape: '#ff7a45', dark: '#c94c1c', y: [1.62, 2.17], cells: 5, first: 1 };

// Furthest day the customer can be dragged. Longer trips come from the form.
export const REACH = 9;

const flat = (c, p) => {
  // Text lying on the ground: along the road when it runs across, across it when it runs down.
  const n = (v) => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l]; };
  const u = c.wide ? n(c.ex) : n([-c.ey[0], -c.ey[1]]);
  const v = c.wide ? n(c.ey) : n(c.ex);
  return `matrix(${u[0]} ${u[1]} ${v[0]} ${v[1]} ${p[0]} ${p[1]})`;
};

function tape(c, P, t, start, now) {
  const end = Math.min(now, start + t.cells);
  const [a, b] = t.y;
  // Dashed outline: this page hasn't been found, so its days aren't counted.
  if (end <= start) return poly([P(start, a), P(start + t.cells, a), P(start + t.cells, b), P(start, b)], 'none', `stroke="${t.tape}" stroke-width="2" stroke-dasharray="6 6" opacity=".55"`);
  const left = start + t.cells - end;
  let s = poly([P(start, a), P(end, a), P(end, b), P(start, b)], t.tape);
  const cell = Math.hypot(...c.ex);
  for (let i = 0; i < t.cells; i++) {
    const x = start + i;
    if (x + 0.6 > end) break;
    const p = P(x + 0.5, (a + b) / 2);
    if (cell > 17) s += `<text class="num" style="font-size:${Math.min(c.wide ? 24 : 15, cell * 0.55)}px" transform="${flat(c, p)}" dy=".36em">${i + t.first}</text>`;
    if (i) { const q = P(x, a), r = P(x, b); s += `<line x1="${q[0]}" y1="${q[1]}" x2="${r[0]}" y2="${r[1]}" stroke="#fff" stroke-opacity=".45" stroke-dasharray="3 3"/>`; }
  }
  // The roll at the free end gets thinner as the days go; what's left is the cardboard core.
  const px = 9 + 15 * Math.sqrt(left / t.cells), r = px / cell, h = px / c.unit;
  const ring = (y, k = 1) => Array.from({ length: 28 }, (_, i) => {
    const q = (i / 28) * Math.PI * 2;
    return P(end + (c.wide ? 0 : r) + Math.cos(q) * r * k, y, h + Math.sin(q) * h * k);
  });
  const spent = left < 0.02;
  s += poly(hull([...ring(a), ...ring(b)]), spent ? '#a9835a' : t.dark);
  s += poly(ring(b), spent ? '#d3b083' : t.tape) + poly(ring(b, 9 / px * 0.72), spent ? '#6d5233' : '#e2c59d');
  return s;
}

const shadow = (P, [x0, x1, y0, y1]) => poly([P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)], '#0b3f41', 'opacity=".13"');

function tree(P, c, x, y, s = 1) {
  const p = P(x, y), u = (c.wide ? 1 : 0.6) * s;
  return `<ellipse cx="${p[0] + 8 * u}" cy="${p[1]}" rx="${20 * u}" ry="${7 * u}" fill="#0b3f41" opacity=".13"/>
    <rect x="${p[0] - 2.5 * u}" y="${p[1] - 18 * u}" width="${5 * u}" height="${18 * u}" fill="#7a5b3c"/>
    <circle cx="${p[0]}" cy="${p[1] - 34 * u}" r="${20 * u}" fill="#3fa58c"/><circle cx="${p[0] - 6 * u}" cy="${p[1] - 39 * u}" r="${12 * u}" fill="#63bfa4"/>`;
}

function dock(P, c) {
  const k = c.size, b = c.wide ? [-1.6 * k, -0.12 * k, -2.5, -0.75, 0, 1.15] : [-1.35 * k, -0.2 * k, -1.95, -0.7, 0, 1.2];
  let s = shadow(P, [b[0], b[1] + 0.35, b[2], b[3] + 0.2]) + box(P, b, ['#e8f3f1', '#0b6a6b', '#064a4c']);
  // Loading doors on the side that faces the road.
  for (const x of c.wide ? [-1.4 * k, -0.75 * k] : [-1.15 * k]) {
    const w = (c.wide ? 0.46 : 0.75) * k;
    s += poly([P(x, b[3], 0.1), P(x + w, b[3], 0.1), P(x + w, b[3], 0.72), P(x, b[3], 0.72)], '#d7e9e6');
    for (const z of [0.25, 0.4, 0.55]) { const q = P(x, b[3], z), r = P(x + w, b[3], z); s += `<line x1="${q[0]}" y1="${q[1]}" x2="${r[0]}" y2="${r[1]}" stroke="#8fb7b3" stroke-width="1.5"/>`; }
  }
  return s;
}

function shop(P, c, x) {
  const k = c.size, w = (c.wide ? 1.15 : 1.7) * k, y0 = c.wide ? -2.35 : -2.0, y1 = -0.85, z = c.wide ? 0.95 : 1.0;
  let s = shadow(P, [x, x + w + 0.3, y0, y1 + 0.2]) + box(P, [x, x + w, y0, y1, 0, z], ['#fff6e6', '#ffd08a', '#eeb05c']);
  if (c.wide) {
    const f = (a, b, lo, hi, col) => poly([P(x + a * k, y1, lo), P(x + b * k, y1, lo), P(x + b * k, y1, hi), P(x + a * k, y1, hi)], col);
    s += f(0.62, 0.98, 0, 0.66, '#a8431d') + f(0.12, 0.5, 0.24, 0.62, '#e4f5f3');
    s += poly([P(x + 0.03, y1, 0.82), P(x + w - 0.03, y1, 0.82), P(x + w - 0.03, y1 + 0.34, 0.68), P(x + 0.03, y1 + 0.34, 0.68)], '#ff7a45');
  } else {
    const X = x + w, f = (a, b, lo, hi, col) => poly([P(X, a, lo), P(X, b, lo), P(X, b, hi), P(X, a, hi)], col);
    s += f(-1.75, -1.35, 0, 0.7, '#a8431d') + f(-1.2, -0.95, 0.3, 0.66, '#e4f5f3');
    s += poly([P(X, y0 + 0.05, 0.9), P(X, y1 - 0.05, 0.9), P(X + 0.3 * k, y1 - 0.05, 0.76), P(X + 0.3 * k, y0 + 0.05, 0.76)], '#ff7a45');
  }
  return s;
}

function truck(P, c, x) {
  const L = (c.wide ? 1 : 1.9) * c.size, a = x - 0.5 * L;
  let s = shadow(P, [a, a + 1.12 * L, -0.32, 0.5]);
  const wheel = (wx) => { const p = P(a + wx * L, 0.36, 0.08), r = c.wide ? 8 : 5; return `<circle cx="${p[0]}" cy="${p[1]}" r="${r}" fill="#173234"/><circle cx="${p[0]}" cy="${p[1]}" r="${r * 0.4}" fill="#dfeceb"/>`; };
  s += box(P, [a, a + 0.72 * L, -0.34, 0.34, 0.12, 0.82], ['#ffffff', '#f0f7f6', '#cfe2df']);
  s += poly([P(a, 0.34, 0.32), P(a + 0.72 * L, 0.34, 0.32), P(a + 0.72 * L, 0.34, 0.46), P(a, 0.34, 0.46)], '#8fcf4f');
  s += box(P, [a + 0.75 * L, a + 1.05 * L, -0.31, 0.31, 0.1, 0.58], ['#12898a', '#0b6a6b', '#064a4c']);
  const X = a + 1.05 * L;
  s += poly([P(X, -0.25, 0.32), P(X, 0.25, 0.32), P(X, 0.25, 0.53), P(X, -0.25, 0.53)], '#cdeeed');
  s += poly([P(a + 0.84 * L, 0.31, 0.32), P(X - 0.03 * L, 0.31, 0.32), P(X - 0.03 * L, 0.31, 0.52), P(a + 0.84 * L, 0.31, 0.52)], '#cdeeed');
  return s + wheel(0.18) + wheel(0.52) + wheel(0.9);
}

export function drawRoad(svg, s, wide) {
  const cells = Math.max(14, s.shown + 5);
  const c = camera(wide, cells), P = project(c), D = s.shown, now = s.now, terms = s.terms;
  svg.setAttribute('viewBox', `0 0 ${c.w} ${c.h}`);
  let g = '';
  if (wide) g += tree(P, c, 1.4, -2.3) ;
  // On a wide screen the road carries on to the page edge, below the answer.
  const far = wide ? 1700 / c.ex[0] : cells + 6, near = wide ? -260 / c.ex[0] : -4 * c.size;
  if (!wide) for (let i = 0; i <= cells; i++) { const a = P(i, 2.2), b = P(i, -2.5); g += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#0b3f41" stroke-opacity=".1"/>`; }
  g += poly([P(near, -0.62), P(far, -0.62), P(far, 0.62), P(near, 0.62)], '#c2d9d6');
  for (let i = 0; i < far - 1; i++) g += poly([P(i + 0.28, -0.03), P(i + 0.72, -0.03), P(i + 0.72, 0.03), P(i + 0.28, 0.03)], '#fff');
  // Days when only the guide's window is still open.
  const from = Math.max(6, D), to = D + 5;
  if (terms >= 6 && now > from && to > from) g += poly([P(from, -0.62), P(Math.min(now, to), -0.62), P(Math.min(now, to), 2.25), P(from, 2.25)], '#ffe08a', 'opacity=".62"');
  g += dock(P, c);
  g += tape(c, P, TERMS, 0, terms) + (now > D ? tape(c, P, GUIDE, D, now) : '');

  const step = Math.hypot(...c.ex) < (wide ? 30 : 20) ? 2 : 1;
  let month = '';
  for (let i = 0; i < cells; i += step) {
    const p = P(i + 0.5, wide ? 2.72 : -2.75), [, mo, d] = show(add(s.invoice, i)).split(' ');
    // Down a phone the month sits on its own line above, so the day before it gives way.
    if (!wide && Math.hypot(...c.ex) < 32 && show(add(s.invoice, i + step)).split(' ')[1] !== mo) continue;
    g += `<text class="day" x="${p[0]}" y="${p[1] + 5}">${d}${mo === month ? '' : `<tspan x="${p[0]}" dy="${wide ? 1.1 : -1.05}em">${mo}</tspan>`}</text>`;
    month = mo;
  }
  g += `<g id="door" class="door" role="slider" tabindex="0" aria-label="Days from invoice to delivery" aria-valuemin="0" aria-valuemax="${Math.max(REACH, s.trip)}" aria-valuenow="${s.trip}" aria-valuetext="${s.trip} days, lands ${show(add(s.invoice, s.trip))}">${shop(P, c, D)}`;
  const grip = wide ? P(D + 0.58 * c.size, -2.35, 1.3) : P(D + 1.0 * c.size, -1.45, 1.42);
  g += `<g class="grip" transform="translate(${grip[0]} ${grip[1]})"><rect x="${wide ? -52 : -43}" y="-16" width="${wide ? 104 : 86}" height="32" rx="16"/><path d="${wide ? 'M-32-6l-7 6 7 6M32-6l7 6-7 6' : 'M-31-3l6-6 6 6M-31 3l6 6 6-6'}"/><text x="${wide ? 0 : 11}" y="6">Drag</text></g></g>`;
  g += truck(P, c, Math.min(now, D) + (wide ? 0.45 : 0.3) * c.size);
  if (now >= D && wide) g += box(P, [D + 1.3 * c.size, D + 1.66 * c.size, -1.0, -0.7, 0, 0.27], ['#dcb27c', '#c79658', '#a87840']);

  const ends = [terms >= 6 && [6, 1.2, 'Terms', 5, '#064a4c'], now >= D + 5 && [D + 5, 2.05, 'Guide', D + 4, '#a63a10']].filter(Boolean).sort((p, q) => p[0] - q[0]);
  let floor = -99;
  for (const [x, y, name, last, col] of ends) {
    const p = wide ? P(x, y) : [20, P(x - 0.6, 2.2)[1]], when = show(add(s.invoice, Math.round(last))).slice(4);
    if (!wide) { p[1] = Math.max(p[1], floor); floor = p[1] + 40; }
    g += `<text class="tag" x="${p[0] + (wide ? 22 : 0)}" y="${p[1]}" fill="${col}">${name}${wide ? ` ${when}` : `<tspan x="${p[0]}" dy="1.2em">${when}</tspan>`}</text>`;
  }
  svg.innerHTML = g;
  return c;
}

// Which day is under the pointer, measured along the road.
export function dayAt(svg, c, clientX, clientY, grab = 0) {
  const p = new DOMPoint(clientX, clientY).matrixTransform(svg.getScreenCTM().inverse());
  const e = c.ex, along = ((p.x - c.o[0]) * e[0] + (p.y - c.o[1]) * e[1]) / (e[0] ** 2 + e[1] ** 2);
  return along - grab;
}
