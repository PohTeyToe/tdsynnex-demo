// Small parallel-projection drawing kit. Everything on the page is drawn from these shapes.
export const pts = (a) => a.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
export const poly = (a, fill, extra = '') => `<polygon points="${pts(a)}" fill="${fill}" ${extra}/>`;

export function hull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => {
    const h = [];
    for (const q of list) {
      while (h.length > 1 && cross(h.at(-2), h.at(-1), q) <= 0) h.pop();
      h.push(q);
    }
    return h.slice(0, -1);
  };
  return [...half(p), ...half(p.reverse())];
}

// Two camera angles: the road runs across a wide screen and down a phone.
export function camera(wide, cells) {
  const k = 14 / Math.max(14, cells);
  return wide
    ? { wide, w: 1440, h: 488, o: [150, 222], ex: [64 * k, 7.6 * k], ey: [-30, 38], unit: 74, slab: 1 }
    : { wide, w: 390, h: 602, o: [212, 112], ex: [2 * k, 33 * k], ey: [-50, 9], unit: 40, slab: 1 };
}
export const project = (c) => (x, y, z = 0) => [
  c.o[0] + x * c.ex[0] + y * c.ey[0],
  c.o[1] + x * c.ex[1] + y * c.ey[1] - z * c.unit,
];

export function box(P, [x0, x1, y0, y1, z0, z1], [top, near, side]) {
  return (
    poly([P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)], side) +
    poly([P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)], near) +
    poly([P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], top)
  );
}
