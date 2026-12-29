// 2D geometry helpers. All lengths are millimetres; outlines are arrays of [u, v].
export const TAU = Math.PI * 2;
export const rad = d => d * Math.PI / 180;

export function area(p) {
  let a = 0;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1];
  return a / 2;
}
export const ccw = p => area(p) < 0 ? p.slice().reverse() : p;
export const move = (p, dx, dy) => p.map(([x, y]) => [x + dx, y + dy]);
export const flip = p => p.map(([x, y]) => [-x, y]).reverse();
export function rotate(p, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return p.map(([x, y]) => [x * c - y * s, x * s + y * c]);
}
export function bounds(p) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}
export function circle(r, cx = 0, cy = 0, n = Math.max(20, Math.round(r * 5))) {
  return Array.from({ length: n }, (_, i) => [cx + r * Math.cos(i / n * TAU), cy + r * Math.sin(i / n * TAU)]);
}
export const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
export function roundRect(x0, y0, x1, y1, r) {
  const out = [];
  for (const [cx, cy, a] of [[x1 - r, y0 + r, -90], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180]])
    for (let i = 0; i <= 6; i++) out.push([cx + r * Math.cos(rad(a + i * 15)), cy + r * Math.sin(rad(a + i * 15))]);
  return out;
}
// Stadium-shaped slot from (x0,y) to (x1,y) with half width r.
export function slotH(x0, x1, y, r) {
  const out = [];
  for (let i = 0; i <= 10; i++) out.push([x1 + r * Math.cos(rad(-90 + i * 18)), y + r * Math.sin(rad(-90 + i * 18))]);
  for (let i = 0; i <= 10; i++) out.push([x0 + r * Math.cos(rad(90 + i * 18)), y + r * Math.sin(rad(90 + i * 18))]);
  return out;
}

// Smooth curve through points. A third element of 1 marks a sharp corner.
export function spline(pts, closed = true, steps = 9) {
  const n = pts.length, out = [];
  const at = i => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  const dir = i => {
    const a = at(i - 1), b = at(i + 1), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p = at(i), q = at(i + 1), L = Math.hypot(q[0] - p[0], q[1] - p[1]) / 3;
    if (p[2] && q[2]) { out.push([p[0], p[1]]); continue; }
    const tp = p[2] ? null : dir(i), tq = q[2] ? null : dir(i + 1);
    let b = tp && [p[0] + tp[0] * L, p[1] + tp[1] * L], c = tq && [q[0] - tq[0] * L, q[1] - tq[1] * L];
    b ??= [(p[0] * 2 + c[0]) / 3, (p[1] * 2 + c[1]) / 3];
    c ??= [(q[0] * 2 + b[0]) / 3, (q[1] * 2 + b[1]) / 3];
    for (let k = 0; k < steps; k++) {
      const t = k / steps, s = 1 - t, A = s * s * s, B = 3 * s * s * t, C = 3 * s * t * t, D = t * t * t;
      out.push([A * p[0] + B * b[0] + C * c[0] + D * q[0], A * p[1] + B * b[1] + C * c[1] + D * q[1]]);
    }
  }
  if (!closed) out.push([pts[n - 1][0], pts[n - 1][1]]);
  return out;
}

export function inside(p, x, y) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const yi = p[i][1], yj = p[j][1];
    if ((yi > y) !== (yj > y) && x < (p[j][0] - p[i][0]) * (y - yi) / (yj - yi) + p[i][0]) c = !c;
  }
  return c;
}
// Distance from a point to an outline; anything farther than `limit` just returns `limit`.
export function distTo(p, x, y, limit = 1e9) {
  let m = limit, d2 = limit * limit;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const ax = p[j][0], ay = p[j][1], cx = p[i][0], cy = p[i][1];
    if ((ax < x - m && cx < x - m) || (ax > x + m && cx > x + m) || (ay < y - m && cy < y - m) || (ay > y + m && cy > y + m)) continue;
    const bx = cx - ax, by = cy - ay, L = bx * bx + by * by;
    let t = L ? ((x - ax) * bx + (y - ay) * by) / L : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = x - ax - t * bx, ey = y - ay - t * by, q = ex * ex + ey * ey;
    if (q < d2) { d2 = q; m = Math.sqrt(q); }
  }
  return m;
}
export function selfCrosses(p) {
  const n = p.length, o = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const seg = p.map((a, i) => { const b = p[(i + 1) % n]; return { a, b, i, x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]) }; }).sort((s, t) => s.x0 - t.x0);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n && seg[j].x0 <= seg[i].x1; j++) {
    const { a, b } = seg[i], { a: c, b: d } = seg[j], gap = Math.abs(seg[i].i - seg[j].i);
    if (gap === 1 || gap === n - 1) continue;
    if (o(a, b, c) * o(a, b, d) < -1e-9 && o(c, d, a) * o(c, d, b) < -1e-9) return true;
  }
  return false;
}
// Thinnest wall between any two cut lines of a part.
export function minWall(part) {
  let m = 1e9;
  part.holes.forEach((h, i) => {
    for (const [x, y] of h) {
      if (!inside(part.outline, x, y)) return m = -1;
      m = distTo(part.outline, x, y, m);
      for (let j = i + 1; j < part.holes.length; j++) m = distTo(part.holes[j], x, y, m);
    }
  });
  return m;
}
// Grow (d > 0) or shrink a closed outline. Meant for tiny kerf offsets.
export function offset(p, d) {
  if (!d) return p;
  const q = ccw(p).filter((a, i, all) => { const b = all[(i + 1) % all.length]; return Math.hypot(a[0] - b[0], a[1] - b[1]) > 1e-4; });
  const n = q.length;
  return q.map((b, i) => {
    const a = q[(i + n - 1) % n], c = q[(i + 1) % n];
    const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const n1 = [(b[1] - a[1]) / l1, (a[0] - b[0]) / l1], n2 = [(c[1] - b[1]) / l2, (b[0] - c[0]) / l2];
    const k = Math.max(0.2, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [b[0] + d * (n1[0] + n2[0]) / k, b[1] + d * (n1[1] + n2[1]) / k];
  });
}
// Roomiest point inside a part, for its engraved number.
export function roomiest(part) {
  const b = bounds(part.outline), all = [part.outline, ...part.holes];
  let best = { x: 0, y: 0, d: -1 };
  for (let i = 1; i < 14; i++) for (let j = 1; j < 14; j++) {
    const x = b.x0 + b.w * i / 14, y = b.y0 + b.h * j / 14;
    if (!inside(part.outline, x, y) || part.holes.some(h => inside(h, x, y))) continue;
    let d = 1e9;
    for (const p of all) if ((d = distTo(p, x, y, d)) <= best.d) break;
    if (d > best.d) best = { x, y, d };
  }
  return best;
}
const SEG = { a: [0, 2, 1, 2], b: [1, 2, 1, 1], c: [1, 1, 1, 0], d: [0, 0, 1, 0], e: [0, 0, 0, 1], f: [0, 1, 0, 2], g: [0, 1, 1, 1] };
const DIGIT = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
// Number as single-line strokes, so every laser program can engrave it.
export function digits(num, x, y, h) {
  const s = String(num), w = h * 0.5, pitch = w * 1.55, x0 = x - (pitch * (s.length - 1) + w) / 2;
  return [...s].flatMap((c, i) => [...DIGIT[c]].map(k => {
    const [a, b, d, e] = SEG[k], X = x0 + i * pitch;
    return { pts: [[X + a * w, y - h / 2 + b * h / 2], [X + d * w, y - h / 2 + e * h / 2]] };
  }));
}
