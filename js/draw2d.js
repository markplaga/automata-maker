// Flat front view of a figure, for thumbnails and for browsers without WebGL.
import { stateAt, poseOf } from './mechanism.js';
import { rotate, bounds } from './geom.js';

const WOOD = '#dcb883';
export function frontView(M, turn) {
  const st = stateAt(M, turn), list = [], n = v => v.toFixed(1);
  for (const p of M.parts) if (p.plane === 'XZ') for (const place of p.places) {
    const { o, a } = poseOf(place, st), at = pts => rotate(pts, a).map(([x, y]) => [x + o[0], y + o[2]]);
    list.push({ y: o[1], pts: at(p.outline), color: p.color || WOOD, eng: p.eng.filter(e => !e.number).map(e => ({ ...e, pts: at(e.pts) })) });
  }
  list.sort((a, b) => b.y - a.y);
  const d = (pts, closed = true) => 'M' + pts.map(([x, y]) => n(x) + ' ' + n(-y)).join('L') + (closed ? 'Z' : '');
  const lid = M.zTop, b = bounds(list.flatMap(l => l.pts));
  b.y0 = lid - 10; const xa = Math.min(b.x0, -M.W - 6) - 3, xb = Math.max(b.x1, M.W + 6) + 3;
  return `<svg viewBox="${n(xa)} ${n(-b.y1 - 5)} ${n(xb - xa)} ${n(b.y1 - b.y0 + 5)}" aria-hidden="true">${list.map(l => `<path d="${d(l.pts)}" fill="${l.color}" stroke="#3a2415" stroke-width="1.2" stroke-linejoin="round"/>${l.eng.map(e => `<path d="${d(e.pts, e.closed)}" fill="${e.fill ? '#24160c' : 'none'}" stroke="#24160c" stroke-width="1.1" stroke-linecap="round"/>`).join('')}`).join('')}<rect x="${n(-M.W - 6)}" y="${n(-lid)}" width="${n(2 * M.W + 12)}" height="10" fill="${WOOD}" stroke="#3a2415" stroke-width="1.2"/></svg>`;
}
