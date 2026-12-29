// Turns a set of choices into a complete machine: cam profiles, gears, box,
// push rods, figure parts, dowels, and the pose of every part at any crank angle.
//
// World axes: x along the camshaft (crank on the right), z up, front is -y.
// Each part is a flat outline in its own (u, v) plane, extruded by the sheet thickness.
import { TAU, rad, area, ccw, move, flip, rotate, bounds, circle, rect, roundRect, slotH, spline, minWall, roomiest, digits } from './geom.js';
import { FIGURES } from './figures.js';

const RUN = 0.35;   // extra diameter for a shaft that must turn
const SLIDE = 0.4;  // extra slot size for a rod that must slide
const GAP = 0.5;    // air between moving layers
const ROD = 9, POST = 8, PIN = 3, LIP = 7;

/* ---------- motion law ---------- */

// 3-4-5 polynomial rise, hold, fall, rest. Returns [u, u', u''] per radian of camshaft.
export function motionLaw(p, { rise, hold, fall, beats }) {
  const n = beats, x = (((p / TAU * n) % 1) + 1) % 1, r = rise / 100, h = hold / 100, f = fall / 100, k = n / TAU;
  const poly = (y, w) => [y ** 3 * (10 - 15 * y + 6 * y * y), 30 * y * y * (1 - y) ** 2 * k / w, 60 * y * (1 - y) * (1 - 2 * y) * (k / w) ** 2];
  if (x < r) return poly(x / r, r);
  if (x < r + h) return [1, 0, 0];
  if (x < r + h + f) { const [u, d, dd] = poly((x - r - h) / f, f); return [1 - u, -d, -dd]; }
  return [0, 0, 0];
}

// Push rod lift needed for the wanted swing: the pin sits in a slot, so lift = lever * tan(angle).
function liftLaw(p, s, lever, sign) {
  const lo = -rad(s.down), sw = rad(s.up + s.down), [u, d, dd] = motionLaw(p, s);
  const a = lo + u * sw, sec2 = 1 / Math.cos(a) ** 2;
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

/* ---------- the machine ---------- */

export function design(s) {
  const fig = FIGURES[s.fig], k = s.size / 100, t = +s.t, D = +s.dowel, kind = fig.motion;
  const pitch = t + GAP, lever = fig.lever * k, [px, pz] = fig.pivot.map(v => v * k);
  const parts = [], dowels = [], problems = [], dir = s.ratio ? 1 : -1;
  const lo = -rad(s.down), hi = rad(s.up), Tlo = lever * Math.tan(lo), Thi = lever * Math.tan(hi);

  const add = p => { parts.push({ holes: [], eng: [], qty: 1, color: null, ex: [0, 0, 0], ...p, outline: ccw(p.outline) }); };

  // 1. Cams: one per push rod, base circle just big enough to stay convex.
  const rods = kind === 'waddle' ? [{ x: lever, sign: 1 }, { x: -lever, sign: -1 }] : [{ x: kind === 'nod' ? px + lever : 0, sign: 1 }];
  const regR = D / 2 + 6.5, minBase = regR + 4;
  let base = minBase, reach = 0;
  for (const r of rods) {
    r.lift = p => liftLaw(p, s, lever, r.sign);
    for (let i = 0; i < 720; i++) {
      const [y, y1, y2] = r.lift(i / 720 * TAU);
      base = Math.max(base, 4 - y - y2); reach = Math.max(reach, Math.abs(y1));
    }
  }
  base = Math.ceil(base * 2) / 2;
  let Rcam = 0;
  const lift = Thi - Tlo;
  for (const r of rods) { r.profile = camProfile(r.lift, base, dir); for (const [x, y] of r.profile) Rcam = Math.max(Rcam, Math.hypot(x, y)); }

  // 2. Gears: teeth added until the crankshaft clears the cams.
  const m = 2, ARM = 32, N = s.ratio;
  let gears = null;
  let zCam = LIP + t + Rcam + 3, zCrank = ARM + D / 2 + 8;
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

  // 3. Box.
  const footLen = Math.ceil(2 * (reach + 4)), zGuide = zCam + base + lift + t + 3, zTop = zGuide + 18 + t;
  const W = Math.ceil(Math.max(34 * k + 6, ...rods.map(r => Math.abs(r.x) + 16), ...(fig.body ? fig.body.pts.filter(p => p[1] === 0).map(p => Math.abs(p[0] * k) + 9) : [])));
  const yF = -Math.ceil(Math.max(Rcam + 4, 2 * pitch + t + 10, 26)), yB = Math.ceil(Math.max(Rcam + 4, yCrank + 12, 26));
  const hSide = zTop + LIP, tabs = [yF + 14, yB - 14], tabW = 12;
  const plate = (name, z, holes, ex) => {
    const o = [[-W, yF], [W, yF]];
    for (const y of tabs) o.push([W, y - tabW / 2], [W + t, y - tabW / 2], [W + t, y + tabW / 2], [W, y + tabW / 2]);
    o.push([W, yB], [-W, yB]);
    for (const y of tabs.slice().reverse()) o.push([-W, y + tabW / 2], [-W - t, y + tabW / 2], [-W - t, y - tabW / 2], [-W, y - tabW / 2]);
    add({ name, group: 'Box', plane: 'XY', outline: o, holes, place: { o: [0, 0, z] }, ex });
  };
  const slotAt = (x, w, layer, slack) => rect(x - (w + slack) / 2, -layer * pitch - (t + slack) / 2, x + (w + slack) / 2, -layer * pitch + (t + slack) / 2);
  const lid = [], guide = [];
  for (const r of rods) { lid.push(slotAt(r.x, ROD, 0, SLIDE)); guide.push(slotAt(r.x, ROD, 0, SLIDE)); }
  const post = kind !== 'flap';
  if (post) { lid.push(slotAt(px, POST, 0, 0.1)); guide.push(slotAt(px, POST, 0, 0.1)); }

  // 4. Figure.
  const layerY = n => t / 2 - n * pitch; // back face of layer n (extrudes toward the front)
  const scale = pts => pts.map(([x, y, c]) => [x * k, y * k, c]);
  const engrave = (list, dx = 0, dy = 0) => (list || []).map(e => e.circle
    ? { pts: circle(e.circle[2] * k, e.circle[0] * k + dx, e.circle[1] * k + dy, 28), closed: true, fill: e.fill }
    : { pts: move(spline(scale(e.pts), false, 6), dx, dy) });
  const hole = (x, y, d) => circle(d / 2, x, y, 28);
  const movers = [];
  const slotEnd = lever / Math.cos(Math.max(-lo, hi)), pinSlot = PIN / 2 + 0.2;
  const leverSlot = sgn => slotH(Math.min(sgn * (lever - 0.4), sgn * (slotEnd + 0.4)), Math.max(sgn * (lever - 0.4), sgn * (slotEnd + 0.4)), 0, pinSlot);

  if (fig.body) {
    const flat = scale(fig.body.pts), TAB = 8;
    let o = ccw(spline(flat)), bottoms = [];
    for (let i = 0; i < flat.length; i++) {
      const a = flat[i], b = flat[(i + 1) % flat.length];
      if (a[1] === 0 && b[1] === 0 && a[2] && b[2]) bottoms.push([Math.min(a[0], b[0]), Math.max(a[0], b[0])]);
    }
    const xs = bottoms.length > 1 ? bottoms.map(b => (b[0] + b[1]) / 2) : [bottoms[0][0] + TAB / 2 + 2, bottoms[0][1] - TAB / 2 - 2];
    const out = [];
    o.forEach((a, i) => { // splice tabs into the flat bottom edge
      out.push(a);
      const b = o[(i + 1) % o.length];
      if (Math.abs(a[1]) < 1e-6 && Math.abs(b[1]) < 1e-6 && b[0] > a[0])
        for (const x of xs.filter(x => x > a[0] && x < b[0]).sort((p, q) => p - q)) out.push([x - TAB / 2, 0], [x - TAB / 2, -t], [x + TAB / 2, -t], [x + TAB / 2, 0]);
    });
    for (const x of xs) lid.push(slotAt(x, TAB, 2, 0.1));
    const piv = kind === 'flap' ? [[px, pz], [-px, pz]] : [[px, pz]];
    add({ name: 'Body', group: 'Figure', face: true, plane: 'XZ', color: fig.body.color, outline: out, holes: piv.map(p => hole(...p, PIN)), eng: engrave(fig.body.eng), place: { o: [0, layerY(2), zTop] }, ex: [0, -50, 40] });
  }
  for (const sgn of kind === 'flap' ? [1, -1] : [1]) {
    const o = spline(scale(fig.mover.pts)), eng = engrave(fig.mover.eng);
    const holes = [hole(0, 0, PIN + RUN), leverSlot(sgn)];
    if (kind === 'waddle') holes.push(leverSlot(-1));
    const c = [sgn * px, pz + zTop], name = kind === 'flap' ? (sgn > 0 ? 'Right wing' : 'Left wing') : fig.mover.name;
    movers.push({ c, sgn });
    add({ name, group: 'Figure', face: true, plane: 'XZ', color: fig.mover.color, outline: sgn < 0 ? flip(o) : o, holes, eng: sgn < 0 ? eng.map(e => ({ ...e, pts: flip(e.pts) })) : eng, place: { o: [c[0], layerY(1), c[1]], turn: 'mover', sgn }, ex: [sgn * (kind === 'flap' ? 25 : 0), -28, 40] });
  }
  for (const d of fig.deco) {
    const onBody = d.on === 'body', n = onBody ? 3 : 2, o = spline(scale(d.pts));
    // Glued decorations touch the layer behind them.
    const y = layerY(n) + GAP, base = onBody ? [0, y, zTop] : [px, y, pz + zTop];
    add({ name: d.name, group: 'Figure', face: true, plane: 'XZ', color: d.color, outline: o, eng: engrave(d.eng), place: { o: base, turn: onBody ? null : 'mover', sgn: 1 }, ex: [0, onBody ? -75 : -55, 40] });
  }

  // 5. Push rods. Local origin is the bottom of the foot, on the rod's centre line.
  const zFoot0 = zCam + base, hw = ROD / 2, cap = (x, y) => Array.from({ length: 9 }, (_, i) => [x + hw * Math.cos(rad(i * 22.5)), y + hw * Math.sin(rad(i * 22.5))]);
  rods.forEach((r, i) => {
    const Hp = zTop + pz + (r.sign > 0 ? Tlo : -Thi) - zFoot0, stem = [[2.5, 0.2], [2.5, t], [hw, t]];
    const left = pts => pts.map(([x, y]) => [-x, y]).reverse();
    let o, holes;
    if (kind === 'flap') {
      const X = px + lever, arm = Math.max(7, Thi + 6.5), zb = Hp - arm - ROD;
      const half = [...stem, [hw, zb], [X + hw, zb], ...cap(X, Hp), [X - hw, zb + ROD]];
      o = [...half, ...left(half)]; holes = [hole(X, Hp, PIN), hole(-X, Hp, PIN)];
      if (zb + zFoot0 < zTop + 1.5) problems.push('The wing fork would touch the lid. Reduce the downstroke or make the figure bigger.');
      r.low = zb;
    } else if (kind === 'waddle') {
      const f0 = zTop + 1 - zFoot0, sg = r.sign, foot = [[hw, f0], [15 * k, f0], [17 * k, f0 + 3 * k], [14 * k, f0 + 7 * k], [hw, f0 + 10 * k]];
      o = [...stem, ...foot, ...cap(0, Hp), [-hw, f0 + 8 * k], [-8 * k, f0 + 6 * k], [-8 * k, f0], [-hw, f0], ...left(stem)];
      if (sg < 0) o = flip(o);
      holes = [hole(0, Hp, PIN)];
    } else { o = [...stem, ...cap(0, Hp), ...left(stem)]; holes = [hole(0, Hp, PIN)]; }
    r.len = bounds(o).y1; r.i = i;
    add({ name: kind === 'flap' ? 'Wing fork' : kind === 'waddle' ? (r.sign > 0 ? 'Right foot rod' : 'Left foot rod') : 'Push rod', group: 'Moving parts', face: kind === 'waddle', plane: 'XZ', color: fig.foot || null, outline: o, holes, place: { o: [r.x, layerY(0), zFoot0], turn: 'rod', rod: i }, ex: [0, 0, 40] });
    const cn = rods.length > 1 ? (r.sign > 0 ? 'Right cam' : 'Left cam') : 'Cam';
    r.partName = cn;
    add({ name: cn, group: 'Moving parts', plane: 'YZ', cam: true, outline: r.profile, holes: [hole(0, 0, D), hole(0, regR, PIN)], place: { o: [r.x - t / 2, 0, zCam], turn: 'cam' }, ex: [0, 0, 0] });
  });
  add({ name: 'Rod foot', group: 'Moving parts', plane: 'XY', qty: rods.length, outline: roundRect(-8, -footLen / 2, 8, footLen / 2, 2), holes: [rect(-2.55, -t / 2 - 0.05, 2.55, t / 2 + 0.05)], places: rods.map((r, i) => ({ o: [r.x, 0, zFoot0], turn: 'rod', rod: i })), ex: [0, 0, 20] });
  if (post) {
    const h = pz + 5, b = 18 + 2 * t, w = POST / 2, W2 = w + 1.5;
    const o = [[-w, -b], [w, -b], [w, 0], [W2, 0], [W2, h - W2 + 1], ...Array.from({ length: 9 }, (_, i) => [W2 * Math.cos(rad(i * 22.5)), h - W2 + 1 + W2 * Math.sin(rad(i * 22.5))]), [-W2, 0], [-w, 0]];
    add({ name: 'Pivot post', group: 'Figure', face: true, plane: 'XZ', outline: o, holes: [hole(0, pz, PIN)], place: { o: [px, layerY(0), zTop] }, ex: [0, 0, 55] });
  }

  plate('Lid', zTop - t, lid, [0, 0, 14]);
  plate('Guide shelf', zGuide - 0, guide, [0, 0, 0]);
  plate('Base', LIP, [], [0, 0, -18]);
  const sideHoles = bore => [hole(0, zCam, D + RUN), ...(bore ? [hole(yCrank, zCrank, D + RUN)] : []),
    ...[LIP, zGuide, zTop - t].flatMap(z => tabs.map(y => rect(y - tabW / 2 - 0.05, z - 0.05, y + tabW / 2 + 0.05, z + t + 0.05)))];
  const mid = (yF + yB) / 2, sideO = [[yF, 0], [yF + 12, 0], [yF + 15, 3], [yB - 15, 3], [yB - 12, 0], [yB, 0], ...roundRect(yF, 3, yB, hSide, 5).slice(7, 21)];
  // Turn arrow, drawn on the outside of the crank side.
  const ac = gears ? [yCrank, zCrank] : [0, zCam], ar = D / 2 + 7, arc = Array.from({ length: 15 }, (_, i) => [ac[0] + ar * Math.cos(rad(150 - i * 8)), ac[1] + ar * Math.sin(rad(150 - i * 8))]);
  const e = arc[14], arrow = [{ pts: arc }, { pts: [[e[0] - 3.6, e[1] + 0.6], e, [e[0] + 0.4, e[1] + 3.8]] }];
  add({ name: 'Crank side', group: 'Box', plane: 'YZ', outline: sideO, holes: sideHoles(!!gears), eng: arrow, place: { o: [W, 0, 0] }, ex: [34, 0, 0] });
  add({ name: 'Plain side', group: 'Box', plane: 'YZ', outline: sideO, holes: sideHoles(!!gears), place: { o: [-W - t, 0, 0] }, ex: [-34, 0, 0] });

  // 6. Collars, gears and crank, stacked outward from the crank side.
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
    add({ name: `Cam gear, ${gears.z1} teeth`, group: 'Drive', plane: 'YZ', color: '#d8402f', outline: big, holes, place: { o: [xg, 0, zCam], turn: 'cam' }, ex: [55, 0, 0] });
    add({ name: `Crank gear, ${gears.z2} teeth`, group: 'Drive', plane: 'YZ', color: '#ffd23f', outline: gearOutline(gears.z2, m), holes: [hole(0, 0, D)], place: { o: [xg, yCrank, zCrank], turn: 'crank' }, ex: [55, 0, 0] });
    collars.push({ o: [xg + t, yCrank, zCrank], turn: 'crank' });
    xArm = xg + 2 * t; crankAxis = [yCrank, zCrank];
    dowels.push({ name: 'Camshaft', d: D, len: xg + t + W + t + 5, x: -W - t - 5, c: [0, zCam], turn: 'cam' });
  } else {
    spacers.push({ o: [xo, 0, zCam], turn: 'crank' });
    xArm = xo + t + 0.2; crankAxis = [0, zCam];
  }
  const ro = D / 2 + 5;
  const armO = [...Array.from({ length: 13 }, (_, i) => [ro * Math.cos(rad(180 + i * 15)), ro * Math.sin(rad(180 + i * 15))]), ...Array.from({ length: 13 }, (_, i) => [ro * Math.cos(rad(i * 15)), ARM + ro * Math.sin(rad(i * 15))])];
  add({ name: 'Crank arm', group: 'Drive', plane: 'YZ', color: '#2f6fd0', outline: armO, holes: [hole(0, 0, D), hole(0, ARM, D)], place: { o: [xArm, ...crankAxis], turn: 'crank' }, ex: [75, 0, 0] });
  dowels.push({ name: gears ? 'Crankshaft' : 'Shaft', d: D, len: xArm + t + W + t + 5, x: -W - t - 5, c: crankAxis, turn: 'crank' });
  dowels.push({ name: 'Crank handle', d: D, len: 28 + t, x: xArm, c: crankAxis, turn: 'crank', arm: ARM, ex: [75, 0, 0] });
  collars.push({ o: [xArm + 28, ...crankAxis], turn: 'crank', arm: ARM, ex: [75, 0, 0] });
  add({ name: 'Glued collar', group: 'Drive', plane: 'YZ', small: true, qty: collars.length, outline: circle(D / 2 + 4, 0, 0, 40), holes: [hole(0, 0, D)], places: collars, ex: [0, 0, 0] });
  add({ name: 'Loose washer', group: 'Drive', plane: 'YZ', small: true, qty: spacers.length, outline: circle(D / 2 + 5.5, 0, 0, 40), holes: [hole(0, 0, D + RUN)], places: spacers, ex: [45, 0, 0] });

  // 7. Figure pins (3 mm).
  const pin = (name, x, z, n, turn, extra = {}) => dowels.push({ name, d: PIN, len: n * t + (n - 1) * GAP, pin: true, x, z, turn, ...extra });
  if (kind === 'flap') {
    add({ name: 'Wing washer', group: 'Figure', plane: 'XZ', small: true, qty: 2, outline: circle(5, 0, 0, 32), holes: [hole(0, 0, PIN)], places: [1, -1].map(q => ({ o: [q * px, layerY(0), pz + zTop] })), ex: [0, 0, 40] });
    pin('Wing hinge pin', px, pz + zTop, 3); pin('Wing hinge pin', -px, pz + zTop, 3);
    for (const q of [1, -1]) pin('Wing push pin', q * (px + lever), 0, 2, 'rod', { rod: 0, up: zTop + pz + Tlo });
  } else {
    pin('Pivot pin', px, pz + zTop, kind === 'nod' ? 3 : 2);
    rods.forEach((r, i) => pin('Push pin', r.x, 0, 2, 'rod', { rod: i, up: zTop + pz + (r.sign > 0 ? Tlo : -Thi) }));
  }

  // Numbers and engraved labels.
  const order = ['Box', 'Moving parts', 'Drive', 'Figure'];
  parts.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));
  parts.forEach((p, i) => {
    p.id = i + 1; p.places ??= [p.place];
    const r = p.face || p.small ? null : roomiest(p);
    if (r && r.d > 2.6) p.eng = [...p.eng, ...digits(p.id, r.x, r.y, Math.min(6, r.d * 1.15)).map(e => ({ ...e, number: true }))];
    p.wall = p.holes.length ? minWall(p) : 99;
    if (p.wall < 1.2) problems.push(`${p.name} is only ${Math.max(0, p.wall).toFixed(1)} mm wide at its thinnest point. Try a bigger figure or a smaller swing.`);
  });

  const M = { s, fig, kind, parts, dowels, rods, gears, problems, t, base, Rcam, lift, reach, footLen, zCam, zCrank, yCrank, zTop, zGuide, W, yF, yB, hSide, dir, lever, lo, hi, xArm, D, movers, pitch, regR };

  // 8. Checks that need the machine to move.
  if (Rcam > 48) problems.push(`The cam has grown to ${Math.round(Rcam * 2)} mm across to keep that move smooth. Use fewer beats, or longer up and down times.`);
  if (post && Math.min(...rods.map(r => Math.abs(r.x - px))) < ROD / 2 + POST / 2 + 1.5 + 0.8) problems.push('The push rod rubs the pivot post. Make the figure bigger.');
  let low = 1e9;
  for (const p of parts.filter(p => p.place?.turn === 'mover')) for (let i = 0; i <= 12; i++) {
    const a = p.place.sgn * (lo + (hi - lo) * i / 12);
    low = Math.min(low, bounds(rotate(p.outline, a)).y0 + p.place.o[2] - zTop);
  }
  if (low < 1) problems.push('The figure dips into the lid at the bottom of its swing. Reduce the downstroke.');
  M.low = low;
  const minCrankGap = gears ? gears.C - Rcam - D / 2 : 99;
  M.checks = [
    ['Cam stays convex', 'so the flat foot touches it all the way round', true],
    ['Foot covers the contact', `contact wanders ${reach.toFixed(1)} mm, foot reaches ${(footLen / 2).toFixed(1)} mm`, footLen / 2 >= reach + 3],
    gears ? ['Gears clear the cams', `${minCrankGap.toFixed(1)} mm between cam and crankshaft`, minCrankGap > 2] : null,
    ['Thinnest wood', `${Math.min(...parts.map(p => p.wall)).toFixed(1)} mm`, Math.min(...parts.map(p => p.wall)) >= 1.2],
  ].filter(Boolean);
  return M;
}

/* ---------- pose at a crank angle ---------- */

// turn: total clockwise crank rotation in radians, seen from the crank side.
export function stateAt(M, turn) {
  const { gears } = M, th = gears ? turn * gears.z2 / gears.z1 : -turn, phase = M.dir * th;
  const [u] = motionLaw(phase, M.s), angle = M.lo + u * (M.hi - M.lo);
  let crank = th;
  if (gears) crank = gears.delta + Math.PI - Math.PI / gears.z2 + (gears.delta - th) * gears.z1 / gears.z2;
  return { th, phase: ((phase % TAU) + TAU) % TAU, crank, angle, lifts: M.rods.map(r => r.lift(phase)[0]) };
}
// Position of a part's local origin and its in-plane rotation.
export function poseOf(place, st) {
  const o = place.o.slice(); let a = 0;
  if (place.turn === 'cam') a = st.th;
  if (place.turn === 'crank') a = st.crank;
  if (place.turn === 'mover') a = st.angle * place.sgn;
  if (place.turn === 'rod') o[2] += st.lifts[place.rod];
  if (place.arm) { o[1] += -Math.sin(a) * place.arm; o[2] += Math.cos(a) * place.arm; }
  return { o, a };
}
