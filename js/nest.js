// Packs parts onto sheets: biggest first, each at the lowest free spot, turned 90 degrees if that fits better.
import { bounds } from './geom.js';

export function nest(parts, W, H, gap = 3, margin = 4) {
  const items = parts.flatMap(p => Array.from({ length: p.qty }, () => { const b = bounds(p.outline); return { p, b, w: b.w, h: b.h }; }));
  items.sort((a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h);
  const sheets = [], tooBig = [];
  const tryPlace = (sheet, w, h) => {
    const xs = [margin, ...sheet.map(q => q.x + q.w + gap)], ys = [margin, ...sheet.map(q => q.y + q.h + gap)];
    let best = null;
    for (const y of ys) for (const x of xs) {
      if (x + w > W - margin + 1e-6 || y + h > H - margin + 1e-6) continue;
      if (best && (x + w > best.score + 1e-9 || (x + w === best.score && y >= best.y))) continue;
      if (sheet.some(q => x < q.x + q.w + gap - 1e-6 && q.x < x + w + gap - 1e-6 && y < q.y + q.h + gap - 1e-6 && q.y < y + h + gap - 1e-6)) continue;
      best = { x, y, w, h, score: x + w };
    }
    return best;
  };
  for (const it of items) {
    let done = false;
    for (let i = 0; i <= sheets.length && !done; i++) {
      const sheet = sheets[i] || [];
      const a = tryPlace(sheet, it.w, it.h), b = tryPlace(sheet, it.h, it.w);
      const pick = a && (!b || a.score <= b.score) ? { ...a, turned: false } : b && { ...b, turned: true };
      if (pick) { sheet.push({ ...pick, part: it.p, b: it.b }); if (!sheets[i]) sheets.push(sheet); done = true; }
      else if (!sheets[i]) break;
    }
    if (!done) tooBig.push(it.p.name);
  }
  return { sheets, tooBig, W, H };
}
// Map a point from the part's own drawing onto the sheet.
export const onSheet = q => ([x, y]) => q.turned ? [q.x + q.b.y1 - y, q.y + x - q.b.x0] : [q.x + x - q.b.x0, q.y + y - q.b.y0];
