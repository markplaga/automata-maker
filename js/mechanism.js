// Turns a set of choices into a complete machine: cam profiles, gears, box,
// push rods, figure parts, dowels, and the pose of every part at any crank angle.
//
// World axes: x along the camshaft (crank on the right), z up, front is -y.
// Each part is a flat outline in its own (u, v) plane, extruded by the sheet thickness.
import { TAU, rad, ccw, flip, rotate, bounds, circle, rect, roundRect, slotH, spline, minWall, roomiest, digits } from './geom.js';
import { FIGURES, SCENERY } from './figures.js';

const RUN = 0.35;   // extra diameter for a shaft that must turn
const SLIDE = 0.4;  // extra slot size for a rod that must slide
const GAP = 0.5;    // air between moving layers
const ROD = 9, POST = 8, PIN = 3, LIP = 7;

/* ---------- motion law ---------- */

// 3-4-5 polynomial rise, hold, fall, rest. Returns [u, u', u''] per radian of camshaft.
// `beats` moves are squeezed into the part of the turn left over by `pause`; `start` delays the lot.
export function motionLaw(p, { rise, hold, fall, beats, pause = 0, start = 0 }) {
  const wrap = v => ((v % 1) + 1) % 1, whole = wrap(p / TAU - start / 100), live = 1 - pause / 100;
  if (whole >= live) return [0, 0, 0];
  const n = beats / live, x = (whole * n) % 1, r = rise / 100, h = hold / 100, f = fall / 100, k = n / TAU;
  const poly = (y, w) => [y ** 3 * (10 - 15 * y + 6 * y * y), 30 * y * y * (1 - y) ** 2 * k / w, 60 * y * (1 - y) * (1 - 2 * y) * (k / w) ** 2];
  if (x < r) return poly(x / r, r);
  if (x < r + h) return [1, 0, 0];
  if (x < r + h + f) { const [u, d, dd] = poly((x - r - h) / f, f); return [1 - u, -d, -dd]; }
  return [0, 0, 0];
}

// Push rod lift for the wanted swing: the pin sits in a slot, so lift = lever * tan(angle).
function liftLaw(p, s, lever, sign, type) {
  const [u, d, dd] = motionLaw(p, s);
  if (type === 'bob') return [u * s.up, d * s.up, dd * s.up];
  const lo = -rad(s.down), sw = rad(s.up + s.down), a = lo + u * sw, sec2 = 1 / Math.cos(a) ** 2;
  const y = lever * Math.tan(a), y1 = lever * sec2 * d * sw, y2 = lever * sec2 * (dd * sw + 2 * Math.tan(a) * (d * sw) ** 2);
  return sign > 0 ? [y - lever * Math.tan(lo), y1, y2] : [lever * Math.tan(lo + sw) - y, -y1, -y2];
}

/* ---------- cams ---------- */

// A flat foot rides the cam, so the profile is the curve whose support function is
// base + lift. It is cuttable only while base + lift + lift'' stays positive.
export function camProfile(lift, base, dir, n = 360) {
  return ccw(Array.from({ length: n }, (_, i) => {
    const th = i / n * TAU, [s, s1] = lift(dir * th), psi = Math.PI / 2 - th, h = base + s, h1 = -dir * s1;
    return [h * Math.cos(psi) - h1 * Math.sin(psi), h * Math.sin(psi) + h1 * Math.cos(psi)];
  }));
}

/* ---------- gears ---------- */

const PA = rad(25), inv = a => Math.tan(a) - a;
export function gearOutline(z, m, backlash = 0.2) {
  const rp = m * z / 2, rb = rp * Math.cos(PA), ra = rp + m, rf = rp - 1.25 * m, out = [];
  const half = r => Math.PI / (2 * z) - backlash / (2 * rp) + inv(PA) - inv(Math.acos(Math.min(1, rb / r)));
  const r0 = Math.max(rb, rf), N = 7;
  for (let i = 0; i < z; i++) {
    const c = i / z * TAU, at = (r, a) => out.push([r * Math.cos(c + a), r * Math.sin(c + a)]);
    const next = Math.PI / z;
    at(rf, -next);
    at(rf, -half(r0) - 0.01);
    for (let k = 0; k <= N; k++) { const r = r0 + (ra - r0) * k / N; at(r, -half(r)); }
    for (let k = N; k >= 0; k--) { const r = r0 + (ra - r0) * k / N; at(r, half(r)); }
    at(rf, half(r0) + 0.01);
  }
  return out;
}

/* ---------- characters ---------- */

const WORDS = { flap: ['Upstroke', 'Downstroke'], nod: ['Look up', 'Dip down'], waddle: ['Lean each way', ''], bob: ['Bob height', ''] };
// Every figure as a list of limbs; each limb has one set of timing controls.
export const limbsOf = fig => (fig.limbs || [{ ...fig, name: fig.mover.name, type: fig.motion, side: 1, post: fig.motion === 'nod' }]).map(l => ({ side: 1, words: WORDS[l.type], ...l }));
// "Penguin 2" when there is more than one of a kind.
export function castNames(cast) {
  const seen = {}, count = {};
  for (const c of cast) count[c.fig] = (count[c.fig] || 0) + 1;
  return cast.map(c => count[c.fig] > 1 ? `${FIGURES[c.fig].name} ${seen[c.fig] = (seen[c.fig] || 0) + 1}` : FIGURES[c.fig].name);
}
function centroid(p) {
  let A = 0, x = 0, y = 0;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const c = p[j][0] * p[i][1] - p[i][0] * p[j][1]; A += c; x += (p[j][0] + p[i][0]) * c; y += (p[j][1] + p[i][1]) * c; }
  return [x / (3 * A), y / (3 * A), Math.abs(A / 2)];
}
// Smooth outline with tabs spliced into its flat edges at height 0. Returns the tab positions too.
function tabbed(pts, t, TAB = 8) {
  const o = ccw(spline(pts)), feet = [], out = [], xs = [];
  pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; if (a[1] === 0 && b[1] === 0 && a[2] && b[2]) feet.push([Math.min(a[0], b[0]), Math.max(a[0], b[0])]); });
  for (const [a, b] of feet) {
    if (feet.length > 1 && b - a < 40) xs.push((a + b) / 2);
    else xs.push(a + TAB / 2 + 2, b - TAB / 2 - 2, ...(b - a > 130 ? [(a + b) / 2] : []));
  }
  o.forEach((a, i) => {
    out.push(a);
    const b = o[(i + 1) % o.length];
    if (Math.abs(a[1]) < 1e-6 && Math.abs(b[1]) < 1e-6 && b[0] > a[0])
      for (const x of xs.filter(x => x > a[0] && x < b[0]).sort((p, q) => p - q)) out.push([x - TAB / 2, 0], [x - TAB / 2, -t], [x + TAB / 2, -t], [x + TAB / 2, 0]);
  });
  return { outline: out, xs, w: TAB };
}

/* ---------- the machine ---------- */

export function design(s) {
  const t = +s.t, D = +s.dowel, pitch = t + GAP, dir = s.ratio ? 1 : -1, multi = s.cast.length > 1;
  const parts = [], dowels = [], problems = [], rods = [], channels = [], names = castNames(s.cast);
  const add = p => { const q = { holes: [], eng: [], qty: 1, color: null, ex: [0, 0, 0], ...p, outline: ccw(p.outline) }; parts.push(q); return q; };
  const layerY = n => t / 2 - n * pitch; // back face of layer n (extrudes toward the front)
  const hole = (x, y, d) => circle(d / 2, x, y, 28), hw = ROD / 2;
  const engraver = k => list => (list || []).map(e => e.circle
    ? { pts: circle(e.circle[2] * k, e.circle[0] * k, e.circle[1] * k, 28), closed: true, fill: e.fill }
    : { pts: spline(e.pts.map(([x, y, c]) => [x * k, y * k, c]), false, 6) });
  const mirror = (on, p) => on ? { ...p, outline: flip(ccw(p.outline)), holes: (p.holes || []).map(flip), eng: (p.eng || []).map(e => ({ ...e, pts: flip(e.pts) })) } : p;

  // 1. Figures, drawn relative to their own centre and the lid. z is added once the box is known.
  const actors = s.cast.map((c, ai) => {
    const fig = FIGURES[c.fig], k = c.size / 100, limbs = limbsOf(fig), fl = !!c.flip && fig.motion !== 'flap', sx = fl ? -1 : 1, eng = engraver(k);
    const scale = pts => pts.map(([x, y, q]) => [x * k, y * k, q]), pieces = [], slots = [], pins = [], myRods = [], posts = [];
    const piece = p => pieces.push({ group: 'Figure', face: true, plane: 'XZ', actor: ai, ...p });
    const fixed = (role, src, layer, ex, holes = []) => {
      const b = tabbed(scale(src.pts), t);
      for (const x of b.xs) slots.push([x * sx, b.w, layer]);
      piece({ ...mirror(fl, { outline: b.outline, holes, eng: eng(src.eng) }), role, name: role, color: src.color, at: [0, layerY(layer), 0], ex });
    };
    const pivots = limbs.flatMap(l => l.type === 'flap' ? [[l.pivot[0] * k, l.pivot[1] * k], [-l.pivot[0] * k, l.pivot[1] * k]] : l.type === 'nod' ? [[l.pivot[0] * k, l.pivot[1] * k]] : []);
    if (fig.body) fixed('Body', fig.body, 2, [0, -50, 40], pivots.map(p => hole(...p, PIN)));
    for (const p of fig.props || []) fixed(p.name, p, 2, [0, -50, 40]);
    const anchors = [];
    limbs.forEach((l, li) => {
      const set = c.moves[li], ch = channels.length, sgn = l.type === 'nod' ? l.side * sx : 1;
      const lever = (l.lever || 0) * k, lo = l.type === 'bob' ? 0 : -rad(set.down), hi = l.type === 'bob' ? 0 : rad(set.up), Tlo = lever * Math.tan(lo), Thi = lever * Math.tan(hi);
      channels.push({ actor: ai, limb: li, type: l.type, set, lo, hi, name: l.name });
      const drawn = mirror(fl, { outline: spline(scale(l.mover.pts)), holes: [], eng: eng(l.mover.eng) });
      const slotEnd = lever / Math.cos(Math.max(-lo, hi)), pinSlot = PIN / 2 + 0.2;
      const leverSlot = q => slotH(Math.min(q * (lever - 0.4), q * (slotEnd + 0.4)), Math.max(q * (lever - 0.4), q * (slotEnd + 0.4)), 0, pinSlot);
      const rod = r => { const q = { ch, actor: ai, type: l.type, lever, set, i: -1, sign: 1, ...r }; myRods.push(q); return q; };
      const heavy = [centroid(drawn.outline), ...fig.deco.filter(d => d.on === li).map(d => centroid(mirror(fl, { outline: spline(scale(d.pts)) }).outline))];
      const mass = heavy.reduce((a, q) => a + q[2], 0), cx = heavy.reduce((a, q) => a + q[0] * q[2], 0) / mass, cz = heavy.reduce((a, q) => a + q[1] * q[2], 0) / mass;
      if (l.type === 'nod' || l.type === 'flap') for (const a of [lo, hi]) if (sgn * (cx * Math.cos(sgn * a) - cz * Math.sin(sgn * a)) < 1 && !channels[ch].stuck) channels[ch].stuck = true;

      if (l.type === 'bob') {
        const o = [l.at[0] * k * sx, l.at[1] * k], r = rod({ x: o[0], top: o[1] + bounds(drawn.outline).h * 0.4 });
        anchors.push({ o, turn: 'rod', rod: r, glued: true });
        piece({ ...drawn, role: l.mover.name, name: l.mover.name, color: l.mover.color, at: [o[0], layerY(1) + GAP, o[1]], turn: 'rod', rod: r, ex: [0, -28, 40] });
        return;
      }
      const [px, pz] = [l.pivot[0] * k * sx, l.pivot[1] * k];
      anchors.push({ o: [px, pz], turn: 'mover', sgn, ch });
      if (l.type === 'flap') {
        for (const q of [1, -1]) {
          const w = mirror(q < 0, drawn);
          piece({ ...w, holes: [hole(0, 0, PIN + RUN), leverSlot(q)], role: q > 0 ? 'Right wing' : 'Left wing', name: q > 0 ? 'Right wing' : 'Left wing', color: l.mover.color, at: [q * px, layerY(1), pz], turn: 'mover', sgn: q, ch, ex: [q * 25, -28, 40] });
          pins.push(['Hinge pin', q * px, pz, 3]);
        }
        piece({ name: 'Wing washer', role: 'Wing washer', small: true, qty: 2, outline: circle(5, 0, 0, 32), holes: [hole(0, 0, PIN)], spots: [1, -1].map(q => [q * px, layerY(0), pz]), ex: [0, 0, 40] });
        rod({ x: 0, pinZ: pz + Tlo, fork: px + lever, arm: Math.max(7, Thi + 6.5), push: [px + lever, -px - lever] });
        return;
      }
      const holes = [hole(0, 0, PIN + RUN), leverSlot(sgn), ...(l.type === 'waddle' ? [leverSlot(-sgn)] : [])];
      piece({ ...drawn, holes, role: l.mover.name, name: l.mover.name, color: l.mover.color, at: [px, layerY(1), pz], turn: 'mover', sgn, ch, ex: [0, -28, 40] });
      if (l.type === 'nod') rod({ x: px + sgn * lever, pinZ: pz + Tlo, push: [0] });
      else for (const q of [1, -1]) rod({ x: px + q * lever, sign: q, pinZ: pz + (q > 0 ? Tlo : -Thi), foot: fig.foot, k, push: [0] });
      if (l.type === 'waddle' || l.post) { posts.push([px, pz]); slots.push([px, POST, 0, true]); }
      else piece({ name: 'Pivot washer', role: 'Pivot washer', small: true, outline: circle(5, 0, 0, 32), holes: [hole(0, 0, PIN)], at: [px, layerY(0), pz], ex: [0, 0, 40] });
      pins.push(['Pivot pin', px, pz, l.type === 'waddle' ? 2 : 3]);
    });
    for (const d of fig.deco) {
      const o = mirror(fl, { outline: spline(scale(d.pts)), holes: [], eng: eng(d.eng) }), a = d.on === 'body' ? null : anchors[d.on];
      // Glued decorations touch the layer behind them.
      const y = a?.glued ? layerY(2) + 2 * GAP : layerY(a ? 2 : 3) + GAP;
      piece({ ...o, role: d.name, name: d.name, color: d.color, at: a ? [a.o[0], y, a.o[1]] : [0, y, 0], ...(a ? { turn: a.turn, sgn: a.sgn, ch: a.ch, rod: a.rod } : {}), ex: [0, a ? -55 : -75, 40] });
    }
    // How much room the character needs through its whole swing, and how wide it is down by the lid.
    let x0 = 1e9, x1 = -1e9, l0 = 1e9, l1 = -1e9, low = 1e9;
    const see = (x, z) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); if (z < LIP + 2) { l0 = Math.min(l0, x); l1 = Math.max(l1, x); } };
    for (const p of pieces) if (p.at) {
      const c = p.turn === 'mover' ? channels[p.ch] : null;
      for (let i = 0; i <= (c ? 10 : 0); i++) for (const [x, y] of c ? rotate(p.outline, p.sgn * (c.lo + (c.hi - c.lo) * i / 10)) : p.outline) {
        see(x + p.at[0], y + p.at[2]); if (p.turn) low = Math.min(low, y + p.at[2]);
      }
    }
    for (const r of myRods) { const w = r.fork ? r.fork + hw : r.foot ? 17 * k : hw; see(r.x - w, r.foot ? 0 : 50); see(r.x + w, r.foot ? 0 : 50); l0 = Math.min(l0, r.x - 14); l1 = Math.max(l1, r.x + 14); }
    for (const [x, w] of slots) { l0 = Math.min(l0, x - w / 2 - 5); l1 = Math.max(l1, x + w / 2 + 5); }
    if (low < 1) problems.push(`${names[ai]} dips into the lid at the bottom of its swing. Reduce the downward swing or make it bigger.`);
    return { fig, k, limbs, pieces, slots, pins, rods: myRods, posts, x0, x1, l0, l1, name: names[ai], c };
  });

  // 2. Stand the characters side by side, never closer than their widest swing.
  let cur = 0;
  for (const a of actors) { a.x = cur - a.x0; cur += a.x1 - a.x0 + 4; }
  const mid0 = (Math.min(...actors.map(a => a.x + a.l0)) + Math.max(...actors.map(a => a.x + a.l1))) / 2;
  let need = 34;
  for (const a of actors) {
    a.x -= mid0; need = Math.max(need, Math.abs(a.x + a.l0), Math.abs(a.x + a.l1));
    for (const r of a.rods) { r.x += a.x; r.i = rods.length; rods.push(r); }
  }
  const W = Math.ceil(need + 2);

  // 3. Cams: one per push rod, each base circle just big enough to stay convex.
  const regR = D / 2 + 6.5, minBase = regR + 4;
  let reach = 0, Rcam = 0, topFoot = 0, biggest = null;
  for (const r of rods) {
    r.lift = p => liftLaw(p, r.set, r.lever, r.sign, r.type);
    let base = minBase; r.max = 0;
    for (let i = 0; i < 720; i++) {
      const [y, y1, y2] = r.lift(i / 720 * TAU);
      base = Math.max(base, 4 - y - y2); reach = Math.max(reach, Math.abs(y1)); r.max = Math.max(r.max, y);
    }
    r.base = Math.ceil(base * 2) / 2; r.profile = camProfile(r.lift, r.base, dir); r.R = 0;
    for (const [x, y] of r.profile) r.R = Math.max(r.R, Math.hypot(x, y));
    if (r.R > Rcam) { Rcam = r.R; biggest = r; }
    topFoot = Math.max(topFoot, r.base + r.max);
  }
  if (Rcam > 48) problems.push(`The cam for ${multi ? names[biggest.actor] : 'this figure'}${actors[biggest.actor].limbs.length > 1 ? ` (${channels[biggest.ch].name.toLowerCase()})` : ''} has grown to ${Math.round(Rcam * 2)} mm across to keep that move smooth. Use fewer beats, less pause, a smaller swing, or longer up and down times.`);
  const order = rods.slice().sort((a, b) => a.x - b.x), gaps = order.slice(1).map((r, i) => r.x - order[i].x), minGap = Math.min(99, ...gaps);
  const footW = Math.min(16, Math.floor(minGap - 1));
  if (minGap < Math.max(13, 3 * t + 0.5)) problems.push('Two push rods are too close together. Make the figure bigger or use thinner wood.');

  // 4. Gears: teeth added until the crankshaft clears the cams.
  const m = 2, ARM = 32, N = s.ratio;
  let gears = null, zCam = LIP + t + Rcam + 3, zCrank = ARM + D / 2 + 8;
  if (N) {
    let z = 12;
    while (m * z * (1 + N) / 2 < Rcam + D / 2 + 4) z++;
    for (;; z++) {
      const big = m * z * N / 2 + m, C = m * z * (1 + N) / 2;
      zCam = Math.max(LIP + t + Rcam + 3, big + 3);
      zCrank = Math.max(ARM + D / 2 + 8, zCam - 0.5 * C);
      if (Math.abs(zCam - zCrank) <= 0.75 * C) { gears = { z1: z * N, z2: z, C, y: Math.sqrt(C * C - (zCam - zCrank) ** 2) }; break; }
    }
    gears.delta = Math.atan2(zCrank - zCam, gears.y);
  } else zCam = Math.max(zCam, ARM + D / 2 + 8);
  const yCrank = gears ? gears.y : 0;

  // 5. Box.
  const footLen = Math.ceil(2 * (reach + 4)), zGuide = zCam + topFoot + t + 3, zTop = zGuide + 18 + t;
  const scenery = SCENERY[s.scenery].build(W - 0.5, actors.map(a => ({ fig: a.c.fig, x: a.x, x0: a.x + a.x0, x1: a.x + a.x1 })));
  const front = Math.max(2, ...scenery.map(p => p.layer)), rear = -Math.min(0, ...scenery.map(p => p.layer));
  const yF = -Math.ceil(Math.max(Rcam + 4, front * pitch + t + 10, 26)), yB = Math.ceil(Math.max(Rcam + 4, yCrank + 12, rear * pitch + t + 10, 26));
  const hSide = zTop + LIP, tabs = [yF + 14, yB - 14], tabW = 12;
  const plate = (name, z, holes, ex) => {
    const o = [[-W, yF], [W, yF]];
    for (const y of tabs) o.push([W, y - tabW / 2], [W + t, y - tabW / 2], [W + t, y + tabW / 2], [W, y + tabW / 2]);
    o.push([W, yB], [-W, yB]);
    for (const y of tabs.slice().reverse()) o.push([-W, y + tabW / 2], [-W - t, y + tabW / 2], [-W - t, y - tabW / 2], [-W, y - tabW / 2]);
    add({ name, role: name, group: 'Box', plane: 'XY', outline: o, holes, place: { o: [0, 0, z] }, ex });
  };
  const slotAt = (x, w, layer, slack) => rect(x - (w + slack) / 2, -layer * pitch - (t + slack) / 2, x + (w + slack) / 2, -layer * pitch + (t + slack) / 2);
  const lid = [], guide = [], floor = [];
  for (const r of rods) { lid.push(slotAt(r.x, ROD, 0, SLIDE)); guide.push(slotAt(r.x, ROD, 0, SLIDE)); }
  for (const a of actors) for (const [x, w, layer, deep] of a.slots) { lid.push(slotAt(a.x + x, w, layer, 0.1)); if (deep) guide.push(slotAt(a.x + x, w, layer, 0.1)); }

  // 6. Put the figures and scenery in place.
  for (const a of actors) for (const p of a.pieces) {
    const { at, turn, sgn, ch, rod, spots, ...rest } = p, put = o => ({ o: [o[0] + a.x, o[1], o[2] + zTop], turn, sgn, ch, rod: rod?.i });
    add({ ...rest, name: multi ? `${a.name}: ${p.name.toLowerCase()}` : p.name, ...(spots ? { places: spots.map(put) } : { place: put(at) }) });
  }
  for (const p of scenery) {
    const b = tabbed(p.pts, t, 10);
    for (const x of b.xs) lid.push(slotAt(x, b.w, p.layer, 0.1));
    add({ name: p.name, role: p.name, group: 'Scenery', scenery: true, face: true, plane: 'XZ', color: p.color, outline: b.outline, eng: engraver(1)(p.eng), place: { o: [0, layerY(p.layer), zTop] }, ex: [0, p.layer > 0 ? -110 : 60, 30] });
  }

  // 7. Push rods. Local origin is the bottom of the foot, on the rod's centre line.
  const cap = (x, y) => Array.from({ length: 9 }, (_, i) => [x + hw * Math.cos(rad(i * 22.5)), y + hw * Math.sin(rad(i * 22.5))]);
  const left = pts => pts.map(([x, y]) => [-x, y]).reverse();
  for (const r of rods) {
    const a = actors[r.actor], z0 = r.z0 = zCam + r.base, Hp = zTop + (r.type === 'bob' ? r.top : r.pinZ) - z0, stem = [[2.5, 0.2], [2.5, t], [hw, t]];
    const limb = channels[r.ch].name, many = a.limbs.length > 1, side = r.sign > 0 ? 'right' : 'left';
    let o, holes = r.type === 'bob' ? [] : [hole(0, Hp, PIN)], label = 'Push rod', cn = 'Cam';
    if (r.type === 'flap') {
      const X = r.fork, zb = Hp - r.arm - ROD, half = [...stem, [hw, zb], [X + hw, zb], ...cap(X, Hp), [X - hw, zb + ROD]];
      o = [...half, ...left(half)]; holes = [hole(X, Hp, PIN), hole(-X, Hp, PIN)]; label = 'Wing fork';
      if (zb + z0 < zTop + 1.5) problems.push(`The wing fork${multi ? ` for ${a.name}` : ''} would touch the lid. Reduce the downstroke or make the figure bigger.`);
    } else if (r.type === 'waddle' && r.foot) {
      const k = r.k, f0 = zTop + 1 - z0, foot = [[hw, f0], [15 * k, f0], [17 * k, f0 + 3 * k], [14 * k, f0 + 7 * k], [hw, f0 + 10 * k]];
      o = [...stem, ...foot, ...cap(0, Hp), [-hw, f0 + 8 * k], [-8 * k, f0 + 6 * k], [-8 * k, f0], [-hw, f0], ...left(stem)];
      if (r.sign < 0) o = flip(o);
    } else o = [...stem, ...cap(0, Hp), ...left(stem)];
    if (r.type === 'waddle') { label = r.foot ? `${side} foot rod` : `${side} rod`; cn = `${side} cam`; }
    else if (many) { label = `${limb} rod`; cn = `${limb} cam`; }
    const title = n => multi ? `${a.name}: ${n.toLowerCase()}` : n[0].toUpperCase() + n.slice(1).toLowerCase();
    r.label = title(r.type === 'waddle' ? (r.foot ? `${side} foot` : `${side} side`) : many ? limb : r.type === 'flap' ? 'wings' : limb);
    r.rodPart = add({ name: title(label), role: 'rod', actor: r.actor, group: 'Moving parts', face: !!r.foot, plane: 'XZ', color: r.foot || null, outline: o, holes, place: { o: [r.x, layerY(0), z0], turn: 'rod', rod: r.i }, ex: [0, 0, 40] });
    r.camPart = add({ name: title(cn), role: 'cam', actor: r.actor, group: 'Moving parts', plane: 'YZ', cam: true, outline: r.profile, holes: [hole(0, 0, D), hole(0, regR, PIN)], place: { o: [r.x - t / 2, 0, zCam], turn: 'cam' } });
    for (const x of r.push || []) dowels.push({ name: 'Push pin', d: PIN, len: 2 * t + GAP, pin: true, x: r.x + x, z: 0, turn: 'rod', rod: r.i, up: zTop + r.pinZ, ch: r.ch });
  }
  add({ name: 'Rod foot', role: 'Rod foot', group: 'Moving parts', plane: 'XY', qty: rods.length, outline: roundRect(-footW / 2, -footLen / 2, footW / 2, footLen / 2, 2), holes: [rect(-2.55, -t / 2 - 0.05, 2.55, t / 2 + 0.05)], places: rods.map(r => ({ o: [r.x, 0, r.z0], turn: 'rod', rod: r.i })), ex: [0, 0, 20] });
  actors.forEach((a, ai) => {
    for (const [px, pz] of a.posts) {
      const h = pz + 5, b = 18 + 2 * t, w = POST / 2, W2 = w + 1.5;
      const o = [[-w, -b], [w, -b], [w, 0], [W2, 0], [W2, h - W2 + 1], ...Array.from({ length: 9 }, (_, i) => [W2 * Math.cos(rad(i * 22.5)), h - W2 + 1 + W2 * Math.sin(rad(i * 22.5))]), [-W2, 0], [-w, 0]];
      add({ name: multi ? `${a.name}: pivot post` : 'Pivot post', role: 'Pivot post', actor: ai, group: 'Figure', face: true, plane: 'XZ', outline: o, holes: [hole(0, pz, PIN)], place: { o: [a.x + px, layerY(0), zTop] }, ex: [0, 0, 55] });
      if (a.rods.some(r => Math.abs(r.x - a.x - px) < ROD / 2 + POST / 2 + 1.5 + 0.8)) problems.push(`A push rod rubs the pivot post${multi ? ` of ${a.name}` : ''}. Make the figure bigger.`);
    }
    for (const [name, x, z, n] of a.pins) dowels.push({ name, d: PIN, len: n * t + (n - 1) * GAP, pin: true, x: x + a.x, z: z + zTop });
  });

  // 8. Long shafts get a bearing in the middle, in the widest-open gap near the centre.
  let support = null;
  const spanGaps = order.slice(1).map((r, i) => ({ x: (r.x + order[i].x) / 2, g: r.x - order[i].x })).filter(g => g.g >= footW + t + 3 && g.g >= 4 * t + 3);
  if (2 * W > 170 && spanGaps.length) {
    support = spanGaps.sort((a, b) => Math.abs(a.x) - Math.abs(b.x))[0].x;
    const z0 = LIP + t, y0 = yF + 4, y1 = yB - 4, tab = (y, z, up) => up ? [[y + 5, z], [y + 5, z + t], [y - 5, z + t], [y - 5, z]] : [[y - 5, z], [y - 5, z - t], [y + 5, z - t], [y + 5, z]];
    add({ name: 'Middle bearing', role: 'Middle bearing', group: 'Box', plane: 'YZ', outline: [[y0, z0], ...tab(tabs[0], z0), ...tab(tabs[1], z0), [y1, z0], [y1, zGuide], ...tab(tabs[1], zGuide, 1), ...tab(tabs[0], zGuide, 1), [y0, zGuide]], holes: [hole(0, zCam, D + RUN), ...(gears ? [hole(yCrank, zCrank, D + RUN)] : [])], place: { o: [support - t / 2, 0, 0] } });
    for (const y of tabs) for (const list of [guide, floor]) list.push(rect(support - t / 2 - 0.05, y - 5.05, support + t / 2 + 0.05, y + 5.05));
  } else if (2 * W > 230) problems.push('The camshaft is long and has no room for a middle bearing. Use fewer characters.');

  plate('Lid', zTop - t, lid, [0, 0, 14]);
  plate('Guide shelf', zGuide, guide, [0, 0, 0]);
  plate('Base', LIP, floor, [0, 0, -18]);
  const sideHoles = [hole(0, zCam, D + RUN), ...(gears ? [hole(yCrank, zCrank, D + RUN)] : []),
    ...[LIP, zGuide, zTop - t].flatMap(z => tabs.map(y => rect(y - tabW / 2 - 0.05, z - 0.05, y + tabW / 2 + 0.05, z + t + 0.05)))];
  const sideO = [[yF, 0], [yF + 12, 0], [yF + 15, 3], [yB - 15, 3], [yB - 12, 0], [yB, 0], ...roundRect(yF, 3, yB, hSide, 5).slice(7, 21)];
  // Turn arrow, drawn on the outside of the crank side.
  const ac = gears ? [yCrank, zCrank] : [0, zCam], ar = D / 2 + 7, arc = Array.from({ length: 15 }, (_, i) => [ac[0] + ar * Math.cos(rad(150 - i * 8)), ac[1] + ar * Math.sin(rad(150 - i * 8))]);
  const e = arc[14], arrow = [{ pts: arc }, { pts: [[e[0] - 3.6, e[1] + 0.6], e, [e[0] + 0.4, e[1] + 3.8]] }];
  add({ name: 'Crank side', role: 'Crank side', group: 'Box', plane: 'YZ', outline: sideO, holes: sideHoles, eng: arrow, place: { o: [W, 0, 0] }, ex: [34, 0, 0] });
  add({ name: 'Plain side', role: 'Plain side', group: 'Box', plane: 'YZ', outline: sideO, holes: sideHoles, place: { o: [-W - t, 0, 0] }, ex: [-34, 0, 0] });

  // 9. Collars, gears and crank, stacked outward from the crank side.
  const xo = W + t + 0.4, collars = [], spacers = [];
  for (const r of rods) for (const d of [-1.5, 0.5]) collars.push({ o: [r.x + d * t, 0, zCam], turn: 'cam' });
  const inner = turn => { const c = turn === 'cam' ? [0, zCam] : [yCrank, zCrank]; collars.push({ o: [W - t - 0.4, ...c], turn }, { o: [-W + 0.4, ...c], turn }); };
  inner('cam');
  let xArm, crankAxis;
  if (gears) {
    inner('crank');
    spacers.push({ o: [xo, 0, zCam], turn: 'cam' }, { o: [xo, yCrank, zCrank], turn: 'crank' });
    const xg = xo + t + 0.2, big = gearOutline(gears.z1, m), rp = m * gears.z1 / 2, holes = [hole(0, 0, D)];
    const ringR = (rp - 1.25 * m + D / 2 + 4) / 2, lr = Math.min(11, (rp - 1.25 * m - D / 2 - 4) / 2 - 3);
    if (lr > 3) { const n = Math.min(8, Math.floor(Math.PI / Math.asin(Math.min(1, (lr + 2) / ringR)))); for (let i = 0; i < n; i++) holes.push(circle(lr, ringR * Math.cos(i / n * TAU), ringR * Math.sin(i / n * TAU))); }
    add({ name: `Cam gear, ${gears.z1} teeth`, role: 'Cam gear', group: 'Drive', plane: 'YZ', color: '#d8402f', outline: big, holes, place: { o: [xg, 0, zCam], turn: 'cam' }, ex: [55, 0, 0] });
    add({ name: `Crank gear, ${gears.z2} teeth`, role: 'Crank gear', group: 'Drive', plane: 'YZ', color: '#ffd23f', outline: gearOutline(gears.z2, m), holes: [hole(0, 0, D)], place: { o: [xg, yCrank, zCrank], turn: 'crank' }, ex: [55, 0, 0] });
    collars.push({ o: [xg + t, yCrank, zCrank], turn: 'crank' });
    xArm = xg + 2 * t; crankAxis = [yCrank, zCrank];
    dowels.push({ name: 'Camshaft', d: D, len: xg + t + W + t + 5, x: -W - t - 5, c: [0, zCam], turn: 'cam' });
  } else {
    spacers.push({ o: [xo, 0, zCam], turn: 'crank' });
    xArm = xo + t + 0.2; crankAxis = [0, zCam];
  }
  const ro = D / 2 + 5;
  const armO = [...Array.from({ length: 13 }, (_, i) => [ro * Math.cos(rad(180 + i * 15)), ro * Math.sin(rad(180 + i * 15))]), ...Array.from({ length: 13 }, (_, i) => [ro * Math.cos(rad(i * 15)), ARM + ro * Math.sin(rad(i * 15))])];
  add({ name: 'Crank arm', role: 'Crank arm', group: 'Drive', plane: 'YZ', color: '#2f6fd0', outline: armO, holes: [hole(0, 0, D), hole(0, ARM, D)], place: { o: [xArm, ...crankAxis], turn: 'crank' }, ex: [75, 0, 0] });
  dowels.push({ name: gears ? 'Crankshaft' : 'Shaft', d: D, len: xArm + t + W + t + 5, x: -W - t - 5, c: crankAxis, turn: 'crank' });
  dowels.push({ name: 'Crank handle', d: D, len: 28 + t, x: xArm, c: crankAxis, turn: 'crank', arm: ARM, ex: [75, 0, 0] });
  collars.push({ o: [xArm + 28, ...crankAxis], turn: 'crank', arm: ARM, ex: [75, 0, 0] });
  add({ name: 'Glued collar', role: 'Glued collar', group: 'Drive', plane: 'YZ', small: true, qty: collars.length, outline: circle(D / 2 + 4, 0, 0, 40), holes: [hole(0, 0, D)], places: collars });
  add({ name: 'Loose washer', role: 'Loose washer', group: 'Drive', plane: 'YZ', small: true, qty: spacers.length, outline: circle(D / 2 + 5.5, 0, 0, 40), holes: [hole(0, 0, D + RUN)], places: spacers, ex: [45, 0, 0] });

  // 10. Part numbers, thin spots, and limbs that would not fall back.
  const groups = ['Box', 'Moving parts', 'Drive', 'Figure', 'Scenery'];
  parts.sort((a, b) => groups.indexOf(a.group) - groups.indexOf(b.group));
  parts.forEach((p, i) => {
    p.id = i + 1; p.places ??= [p.place];
    const r = p.face || p.small ? null : roomiest(p);
    if (r && r.d > 2.6) p.eng = [...p.eng, ...digits(p.id, r.x, r.y, Math.min(6, r.d * 1.15)).map(e => ({ ...e, number: true }))];
    p.wall = p.holes.length ? minWall(p) : 99;
    if (p.wall < 1.2) problems.push(`${p.name} is only ${Math.max(0, p.wall).toFixed(1)} mm wide at its thinnest point. Try a bigger figure or a smaller swing.`);
  });
  for (const c of channels) if (c.stuck) problems.push(`${multi ? names[c.actor] + ': the' : 'The'} ${c.name.toLowerCase()} would tip past its balance point and not fall back. Use a smaller swing.`);

  const M = { s, parts, dowels, rods, order, gears, problems, channels, actors, names, support, t, Rcam, reach, footLen, zCam, zCrank, yCrank, zTop, zGuide, W, yF, yB, hSide, dir, D, top: zTop };
  for (const p of parts) if (p.plane === 'XZ') for (const pl of p.places) M.top = Math.max(M.top, pl.o[2] + bounds(p.outline).y1);
  M.xl = Math.min(-W, ...actors.map(a => a.x + a.x0)); M.xr = Math.max(W, ...actors.map(a => a.x + a.x1));
  const clear = gears ? gears.C - Rcam - D / 2 : 99, wall = Math.min(...parts.map(p => p.wall));
  M.checks = [
    ['Cams stay convex', 'so each flat foot touches all the way round', true],
    ['Feet cover the contact', `contact wanders ${reach.toFixed(1)} mm, feet reach ${(footLen / 2).toFixed(1)} mm`, footLen / 2 >= reach + 3],
    ['Limbs fall back', channels.some(c => c.type === 'nod' || c.type === 'flap') ? 'their weight stays on the push rod side' : 'nothing here relies on a limb dropping', !channels.some(c => c.stuck)],
    gears ? ['Gears clear the cams', `${clear.toFixed(1)} mm between cams and crankshaft`, clear > 2] : null,
    ['Thinnest wood', `${wall.toFixed(1)} mm`, wall >= 1.2],
  ].filter(Boolean);
  return M;
}

/* ---------- pose at a crank angle ---------- */

// turn: total clockwise crank rotation in radians, seen from the crank side.
export function stateAt(M, turn) {
  const { gears } = M, th = gears ? turn * gears.z2 / gears.z1 : -turn, phase = M.dir * th;
  let crank = th;
  if (gears) crank = gears.delta + Math.PI - Math.PI / gears.z2 + (gears.delta - th) * gears.z1 / gears.z2;
  return { th, phase: ((phase % TAU) + TAU) % TAU, crank, angles: M.channels.map(c => c.lo + motionLaw(phase, c.set)[0] * (c.hi - c.lo)), lifts: M.rods.map(r => r.lift(phase)[0]) };
}
// Position of a part's local origin and its in-plane rotation.
export function poseOf(place, st) {
  const o = place.o.slice(); let a = 0;
  if (place.turn === 'cam') a = st.th;
  if (place.turn === 'crank') a = st.crank;
  if (place.turn === 'mover') a = st.angles[place.ch] * place.sgn;
  if (place.turn === 'rod') o[2] += st.lifts[place.rod];
  if (place.arm) { o[1] += -Math.sin(a) * place.arm; o[2] += Math.cos(a) * place.arm; }
  return { o, a };
}
