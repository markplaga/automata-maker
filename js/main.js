import { FIGURES, MOTIONS, EXAMPLES, SCENES, SCENERY, HABITS, character } from './figures.js';
import { design, stateAt, limbsOf, castNames } from './mechanism.js';
import { TAU } from './geom.js';
import { nest, onSheet } from './nest.js';
import { sheetSVG, sheetDXF } from './export.js';
import { steps, shopping, camLayout } from './guide.js';
import { frontView } from './draw2d.js';
import { View } from './view3d.js';

const $ = id => document.getElementById(id), esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const KEY = 'automata-maker:v1', MAX_CAST = 8;
const MOVE = { up: [2, 40], down: [0, 40], rise: [15, 70], hold: [0, 50], fall: [15, 70], pause: [0, 60], start: [0, 95] }, RANGES = { t: [2.7, 4.5], kerf: [0, 0.3] };
const CHOICES = { ratio: [0, 1, 2, 3, 4], dowel: [5, 6, 6.35, 8], sheet: ['300x200', '400x300', '600x300', '600x400', '800x500'], scenery: Object.keys(SCENERY) };
const FEELS = { Smooth: [50, 0, 50], Linger: [38, 24, 38], Sneaky: [60, 10, 20] }, STEPPY = { Smooth: [50, 0, 50], Linger: [38, 12, 38], Stomp: [25, 25, 25] };
const DEFAULTS = SCENES[0].s, ALL = [...SCENES, ...EXAMPLES];
const limits = (type, k) => type === 'waddle' && k === 'up' ? [2, 18] : type === 'bob' && k === 'up' ? [2, 24] : MOVE[k];

// Settings from storage or a file are checked value by value.
function clean(x) {
  const base = structuredClone(DEFAULTS); if (!x || typeof x !== 'object') return base;
  if (Object.hasOwn(FIGURES, x.fig)) x = { ...x, scenery: 'none', cast: [{ fig: x.fig, size: x.size, moves: [x] }] }; // designs saved before scenes existed
  const s = base, num = (v, [a, b], d) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
  for (const k in RANGES) s[k] = num(x[k], RANGES[k], s[k]);
  for (const k in CHOICES) if (CHOICES[k].includes(x[k])) s[k] = x[k];
  if (typeof x.painted === 'boolean') s.painted = x.painted;
  const cast = (Array.isArray(x.cast) ? x.cast : []).filter(c => c && Object.hasOwn(FIGURES, c.fig)).slice(0, MAX_CAST).map(c => ({
    fig: c.fig, size: num(c.size, [85, 140], 100), flip: c.flip === true,
    moves: limbsOf(FIGURES[c.fig]).map((l, i) => {
      const d = HABITS[c.fig][i], m = c.moves?.[i] || {}, o = { beats: [1, 2, 3, 4].includes(m.beats) ? m.beats : d.beats };
      for (const k in MOVE) o[k] = num(m[k], limits(l.type, k), d[k]);
      if (o.rise + o.hold + o.fall > 100) Object.assign(o, { rise: 50, hold: 0, fall: 50 });
      if (l.type === 'waddle') o.down = o.up; if (l.type === 'bob') o.down = 0;
      return o;
    }),
  }));
  if (cast.length) s.cast = cast;
  return s;
}

let s = clean(null), who = 0, limb = 0, M, N, sheet = 0, turn = 0.6, playing = !matchMedia('(prefers-reduced-motion: reduce)').matches, view = null;
const past = [], future = [];
try { const j = localStorage.getItem(KEY); if (j) s = clean(JSON.parse(j)); } catch {}
try { view = new View($('view')); } catch { $('view').hidden = true; $('flat').hidden = false; $('views').hidden = true; }

/* ---------- drawing ---------- */
const path = (pts, map = p => p, close = true) => 'M' + pts.map(p => map(p).map(v => v.toFixed(2)).join(' ')).join('L') + (close ? 'Z' : '');
const flipY = ([x, y]) => [x, -y];

function drawCam() {
  const svg = $('curve'), n = M.rods.length; svg.style.height = Math.max(300, 34 + n * 58) + 'px';
  const w = svg.clientWidth || 500, h = Math.max(300, 34 + n * 58), B = 30, lane = (h - B) / n, R = w - 10;
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  const X = p => 10 + p / TAU * (R - 10), Y = (i, v) => lane * (i + 1) - 6 - v / Math.max(1, M.order[i].max) * (lane - 32);
  svg.innerHTML = [0, 90, 180, 270, 360].map(d => `<path class="ax" d="M${X(d / 360 * TAU)} 0V${h - B}"/><text class="tx" x="${X(d / 360 * TAU)}" y="${h - 8}" text-anchor="${d ? d === 360 ? 'end' : 'middle' : 'start'}">${d}°</text>`).join('')
    + M.order.map((r, i) => { const c = r.actor % 2, pts = Array.from({ length: 241 }, (_, k) => [X(k / 240 * TAU), Y(i, r.lift(Math.min(k / 240 * TAU, TAU - 1e-6))[0])]);
      return `<g class="lane${r.actor === who ? ' on' : ''}" data-who="${r.actor}"><path class="a${c}" d="${path([[X(0), Y(i, 0)], ...pts, [X(TAU), Y(i, 0)]])}"/><path class="l${c}" d="${path(pts, undefined, false)}"/><text class="nm" x="${X(0) + 6}" y="${lane * i + 18}">${esc(r.label)} (${r.camPart.id})</text><text class="tx" x="${R - 6}" y="${lane * i + 18}" text-anchor="end">${r.max.toFixed(1)} mm</text></g>`; }).join('')
    + `<line class="now" id="now" y1="0" y2="${h - B}"/>` + M.order.map((r, i) => `<circle class="f${r.actor % 2}" id="dot${i}" r="6"/>`).join('');
  drawCam.at = st => { const x = X(st.phase); $('now').setAttribute('x1', x); $('now').setAttribute('x2', x); M.order.forEach((r, i) => { $('dot' + i).setAttribute('cx', x); $('dot' + i).setAttribute('cy', Y(i, st.lifts[r.i])); }); };

  // Side view: cams, gears and crank as seen from the crank side.
  const get = n => M.parts.find(p => p.role === n), mine = M.rods.filter(r => r.actor === who), shape = (p, cls) => `<path class="wood ${cls}" d="${[p.outline, ...p.holes].map(o => path(o, flipY)).join('')}"/>`;
  const cams = mine.map(r => r.camPart), c = [0, -M.zCam], k = M.gears ? [M.yCrank, -M.zCrank] : c, top = M.zGuide + M.t + 6;
  const x0 = Math.min(M.yF, -M.Rcam) - 8, x1 = Math.max(M.yB, M.yCrank + 40, 40) + 8;
  $('train').setAttribute('viewBox', `${x0} ${-top} ${x1 - x0} ${top + 4}`);
  $('train').innerHTML = `<path class="out" d="M${M.yF} ${-top}V0H${M.yB}V${-top}"/>`
    + (M.gears ? `<g id="gA">${shape(get('Cam gear'), 'g')}</g>` : '')
    + cams.map((p, i) => ({ p, i })).reverse().map(({ p, i }) => `<g class="camg">${shape(p, i ? 'b' : '')}</g>`).join('')
    + mine.map((_, i) => `<rect class="wood ${i ? 'b' : ''}" id="foot${i}" x="${-M.footLen / 2}" y="0" width="${M.footLen}" height="${M.t}"/>`).reverse().join('')
    + (M.gears ? `<g id="gB">${shape(get('Crank gear'), 'p')}</g>` : '') + `<g id="gC">${shape(get('Crank arm'), 'a')}</g>`;
  const T = (el, [x, y], a) => el.setAttribute('transform', `translate(${x} ${y}) rotate(${(-a * 360 / TAU).toFixed(2)})`);
  const gA = $('gA'), gB = $('gB'), gC = $('gC'), cg = [...$('train').querySelectorAll('.camg')];
  drawCam.train = st => {
    if (gA) { T(gA, c, st.th); T(gB, k, st.crank); } T(gC, k, st.crank); cg.forEach(g => T(g, c, st.th));
    mine.forEach((r, i) => $('foot' + i).setAttribute('y', -(M.zCam + r.base + st.lifts[r.i] + M.t)));
  };
  const g = M.gears;
  $('traincap').textContent = `${mine.length > 1 ? 'Cams' : 'Cam'} for ${M.actors.length > 1 ? M.names[who].toLowerCase() : 'this figure'}, seen from the crank side. ${g ? `The ${g.z2}-tooth crank gear drives the ${g.z1}-tooth cam gear${s.ratio === 1 ? ' at the same speed' : `, so ${s.ratio} crank turns make one cycle`}.` : 'The crank turns the camshaft directly.'}`;
  $('camsay').textContent = `${M.rods.length === 1 ? 'One cam runs' : `${M.rods.length} cams share one shaft and run`} the whole ${M.actors.length > 1 ? 'scene' : 'figure'}. Each curve is one push rod rising and falling over a full cycle.${M.channels.some(c => c.type === 'waddle') ? ' Rocking figures use a matched pair: as one rises the other falls by exactly as much.' : ''}`;
  $('checks').innerHTML = M.checks.map(([a, b, ok]) => `<div${ok ? '' : ' class="no"'}><dt>${esc(a)}${ok ? '' : ': problem'}</dt><dd>${esc(b)}</dd></div>`).join('');
}

function drawSheet() {
  sheet = Math.min(sheet, N.sheets.length - 1);
  $('tabs').innerHTML = N.sheets.length > 1 ? N.sheets.map((_, i) => `<button data-i="${i}" aria-pressed="${i === sheet}">Sheet ${i + 1}</button>`).join('') : '';
  const fy = ([x, y]) => [x, N.H - y];
  $('sheetbox').innerHTML = `<svg viewBox="0 0 ${N.W} ${N.H}" style="width:min(100%,${(82 * N.W / N.H).toFixed(1)}vh)" role="img" aria-label="Sheet ${sheet + 1} of ${N.sheets.length}">` + (N.sheets[sheet] || []).map(q => {
    const m = onSheet(q), map = p => fy(m(p));
    return `<g data-id="${q.part.id}"><title>${esc(q.part.name)} (${q.part.id})</title><path class="c" d="${[q.part.outline, ...q.part.holes].map(o => path(o, map)).join('')}"/>${q.part.eng.map(e => `<path class="e${e.fill ? ' k' : ''}" d="${path(e.pts, map, !!e.closed)}"/>`).join('')}</g>`;
  }).join('') + '</svg>';
}

function drawBuild() {
  $('steps').innerHTML = steps(M).map(([a, b]) => `<li><b>${esc(a)}</b>${esc(b)}</li>`).join('');
  const b = shopping(M, N);
  $('layout').innerHTML = camLayout(M).map(c => `<li data-id="${c.id}"><b>${c.id}</b><span>${esc(c.name)}</span><em>${c.mm.toFixed(0)} mm</em></li>`).join('');
  $('buy').innerHTML = `<li><span>${esc(b.wood)}</span></li>` + b.dowels.map(d => `<li><b>${d.qty} ×</b><span>${d.d} mm dowel, ${d.len} mm long (${esc(d.name.toLowerCase())})</span></li>`).join('') + '<li><span>Wood glue, candle wax, paint</span></li>';
  $('parts').innerHTML = M.parts.map(p => `<li data-id="${p.id}"><b>${p.id}</b><span>${esc(p.name)}</span><em>${p.qty > 1 ? '× ' + p.qty : ''}</em></li>`).join('');
}

/* ---------- controls ---------- */
const me = () => s.cast[who], limbs = () => limbsOf(FIGURES[me().fig]), kind = () => limbs()[limb].type, mv = () => me().moves[limb];
const same = (a, b) => JSON.stringify(clean(a)) === JSON.stringify(b);
function syncPanel() {
  who = Math.min(who, s.cast.length - 1); limb = Math.min(limb, limbs().length - 1);
  const w = kind() === 'waddle', names = castNames(s.cast), fig = FIGURES[me().fig], L = limbs(), words = L[limb].words, m = mv();
  $('cast').innerHTML = names.map((n, i) => `<button type="button" data-k="${i}" aria-pressed="${i === who}">${esc(n)}</button>`).join('');
  $('left').disabled = !who; $('right').disabled = who === s.cast.length - 1; $('remove').disabled = s.cast.length < 2; $('add').disabled = s.cast.length >= MAX_CAST;
  $('motions').innerHTML = Object.entries(MOTIONS).map(([k, m]) => `<button type="button" data-k="${k}" aria-pressed="${k === fig.motion}">${m.name}</button>`).join('');
  $('blurb').textContent = MOTIONS[fig.motion].blurb;
  $('figs').innerHTML = Object.entries(FIGURES).filter(([, f]) => f.motion === fig.motion).map(([k, f]) => `<button type="button" data-k="${k}" aria-pressed="${k === me().fig}">${f.name}</button>`).join('');
  $('limbs').hidden = L.length < 2; $('limbs').innerHTML = L.map((l, i) => `<button type="button" data-k="${i}" aria-pressed="${i === limb}">${esc(l.name)}</button>`).join('');
  $('feels').innerHTML = Object.entries(w ? STEPPY : FEELS).map(([k, v]) => `<button type="button" data-k="${k}" aria-pressed="${v[0] === m.rise && v[1] === m.hold && v[2] === m.fall}">${k}</button>`).join('');
  $('upL').textContent = words[0]; $('downL').firstElementChild.textContent = words[1]; $('downL').hidden = $('down').hidden = !words[1];
  [$('up').min, $('up').max] = limits(kind(), 'up');
  $('riseL').textContent = w ? 'Leaning left' : 'Time going up'; $('holdL').textContent = w ? 'Hold on the left' : 'Hold at the top'; $('fallL').textContent = w ? 'Leaning right' : 'Time coming down';
  for (const k of ['up', 'down', 'rise', 'hold', 'fall', 'pause', 'start', 'beats']) $(k).value = m[k];
  for (const k of ['t', 'kerf', 'dowel', 'ratio', 'sheet', 'scenery']) $(k).value = s[k];
  $('size').value = me().size; $('flip').checked = me().flip; $('flipL').hidden = ['flap', 'waddle'].includes(fig.motion) && me().fig !== 'boat';
  $('painted').checked = s.painted;
  for (const [k, v, u, d] of [['up', m.up, kind() === 'bob' ? ' mm' : '°', 0], ['down', m.down, '°', 0], ...['rise', 'hold', 'fall', 'pause', 'start'].map(k => [k, m[k], '%', 0]), ['size', me().size, '%', 0], ['t', s.t, ' mm', 1], ['kerf', s.kerf, ' mm', 2]]) $(k + 'O').textContent = v.toFixed(d) + u;
  $('undo').disabled = !past.length; $('redo').disabled = !future.length;
  document.querySelectorAll('[data-ex]').forEach(b => b.setAttribute('aria-pressed', same(ALL[b.dataset.ex].s, s)));
}
function rebuild(refit) {
  M = design(s); N = nest(M.parts, ...s.sheet.split('x').map(Number));
  const bad = [...M.problems, ...N.tooBig.map(n => `${n} is too big for this sheet. Choose a larger one.`)];
  $('status').className = bad.length ? 'bad' : '';
  $('status').innerHTML = bad.length ? `Not ready to cut yet:<ul>${bad.map(b => `<li>${esc(b)}</li>`).join('')}</ul>` : `Ready to cut: ${M.rods.length} cam${M.rods.length > 1 ? 's' : ''}, ${M.parts.reduce((a, p) => a + p.qty, 0)} pieces on ${N.sheets.length} sheet${N.sheets.length > 1 ? 's' : ''}. The box is ${2 * M.W + 2 * M.t | 0} mm wide, ${M.yB - M.yF} mm deep and ${Math.round(M.hSide)} mm tall.`;
  if (view) { view.painted = s.painted; view.load(M, refit); }
  syncPanel(); drawCam(); drawSheet(); drawBuild(); paint();
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
}
let lastKey = '', lastAt = 0;
function change(next, key = '') { // slider drags on one control count as one undo step
  const now = Date.now();
  if (!key || key !== lastKey || now - lastAt > 900) { past.push(s); if (past.length > 100) past.shift(); }
  lastKey = key; lastAt = now; future.length = 0;
  const refit = !!next.cast && next.cast.map(c => c.fig).join() !== s.cast.map(c => c.fig).join() || (next.scenery ?? s.scenery) !== s.scenery;
  s = clean({ ...s, ...next }); schedule(refit);
}
let queued = 0, wantFit = false;
function schedule(refit) { wantFit ||= refit; syncPanel(); if (!queued) queued = requestAnimationFrame(() => { queued = 0; const f = wantFit; wantFit = false; rebuild(f); }); }
const step = (from, to) => { if (!from.length) return; to.push(s); s = from.pop(); lastKey = ''; schedule(true); };

const tune = (o, key) => change({ cast: s.cast.map((c, i) => i !== who ? c : { ...c, moves: c.moves.map((m, j) => j === limb ? { ...m, ...o } : m) }) }, key && `${who}.${limb}.${key}`);
const edit = (o, key) => change({ cast: s.cast.map((c, i) => i === who ? { ...c, ...o } : c) }, key && `${who}.${key}`);
function setTiming(k, v) { // up + hold + down can never exceed the cycle
  const m = mv(), o = { rise: m.rise, hold: m.hold, fall: m.fall, [k]: v }; let over = o.rise + o.hold + o.fall - 100;
  for (const j of ['hold', 'fall', 'rise']) if (j !== k && over > 0) { const cut = Math.min(over, o[j] - MOVE[j][0]); o[j] -= cut; over -= cut; }
  if (over > 0) o[k] -= over;
  tune(o, k);
}
$('panel').addEventListener('submit', e => e.preventDefault());
for (const k of ['up', 'down', 'pause', 'start']) $(k).addEventListener('input', () => tune({ [k]: +$(k).value }, k));
$('beats').addEventListener('change', () => tune({ beats: +$('beats').value }));
$('size').addEventListener('input', () => edit({ size: +$('size').value }, 'size'));
$('flip').addEventListener('change', () => edit({ flip: $('flip').checked }));
for (const k of ['t', 'kerf']) $(k).addEventListener('input', () => change({ [k]: +$(k).value }, k));
for (const k of ['rise', 'hold', 'fall']) $(k).addEventListener('input', () => setTiming(k, +$(k).value));
for (const k of ['ratio', 'dowel']) $(k).addEventListener('change', () => change({ [k]: +$(k).value }));
for (const k of ['sheet', 'scenery']) $(k).addEventListener('change', () => change({ [k]: $(k).value }));
$('painted').addEventListener('change', () => change({ painted: $('painted').checked }));
const pick = (id, fn) => $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (b) { const k = b.dataset.k ?? b.dataset.i; fn(k); $(id).querySelector(`[data-k="${k}"],[data-i="${k}"]`)?.focus({ preventScroll: true }); } });
const select = (i, j = 0) => { who = +i; limb = j; syncPanel(); drawCam(); paint(); };
// A new figure starts with its own habits, keeping its place in the line.
const useFig = fig => { if (fig !== me().fig) { limb = 0; edit(character(fig, me().size)); } };
const swap = d => { const c = s.cast.slice(), j = who + d; if (!c[j]) return; [c[who], c[j]] = [c[j], c[who]]; who = j; change({ cast: c }); schedule(true); };
pick('cast', i => select(i)); pick('limbs', i => { limb = +i; syncPanel(); });
$('left').onclick = () => swap(-1); $('right').onclick = () => swap(1);
$('add').onclick = () => { const c = s.cast.slice(); c.splice(who + 1, 0, { ...structuredClone(me()), moves: me().moves.map(m => ({ ...m, start: (m.start + 25) % 100 })) }); who++; change({ cast: c }); };
$('remove').onclick = () => { if (s.cast.length > 1) { const c = s.cast.filter((_, i) => i !== who); who = Math.max(0, who - 1); limb = 0; change({ cast: c }); } };
pick('motions', k => { if (k !== FIGURES[me().fig].motion) useFig(Object.keys(FIGURES).find(f => FIGURES[f].motion === k)); });
pick('figs', useFig);
pick('feels', k => { const [rise, hold, fall] = (kind() === 'waddle' ? STEPPY : FEELS)[k]; tune({ rise, hold, fall }); });
$('gallery').addEventListener('click', e => { const b = e.target.closest('[data-ex]'); if (b) { who = limb = 0; change(structuredClone(ALL[b.dataset.ex].s)); } });
$('curve').addEventListener('click', e => { const g = e.target.closest('[data-who]'); if (g && +g.dataset.who !== who) select(g.dataset.who); });
pick('tabs', i => { sheet = +i; drawSheet(); });
$('undo').onclick = () => step(past, future); $('redo').onclick = () => step(future, past);
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && !e.altKey && /^[zy]$/i.test(e.key)) { e.preventDefault(); e.shiftKey || /y/i.test(e.key) ? step(future, past) : step(past, future); } });
for (const box of ['parts', 'sheetbox']) $(box).addEventListener('pointerover', e => {
  const id = e.target.closest('[data-id]')?.dataset.id;
  document.querySelectorAll('#sheetbox g').forEach(g => g.classList.toggle('hit', g.dataset.id === id));
});

/* ---------- turning the crank ---------- */
function paint() {
  const st = stateAt(M, turn);
  view ? view.pose(st) : $('flat').innerHTML = frontView(M, turn);
  drawCam.at(st); drawCam.train(st);
  const deg = ((turn / TAU * 360) % 360 + 360) % 360;
  $('arm').setAttribute('transform', `rotate(${deg.toFixed(1)})`); $('dial').setAttribute('aria-valuenow', Math.round(deg));
}
function setPlaying(on) { playing = on; $('play').textContent = on ? 'Pause' : 'Play'; }
$('play').onclick = () => setPlaying(!playing); $('play').removeAttribute('aria-pressed'); setPlaying(playing);
let last = 0;
requestAnimationFrame(function tick(t) {
  const dt = Math.min(0.05, (t - last) / 1000); last = t;
  if (playing && M && !document.hidden) { turn = (turn + dt * $('speed').value / 60 * TAU * Math.max(1, s.ratio * 0.75)) % (TAU * 60); paint(); }
  requestAnimationFrame(tick);
});
const dial = $('dial'); let grab = null;
const dialAngle = e => { const b = dial.getBoundingClientRect(); return Math.atan2(e.clientX - b.x - b.width / 2, -(e.clientY - b.y - b.height / 2)); };
dial.addEventListener('pointerdown', e => { dial.setPointerCapture(e.pointerId); grab = dialAngle(e); setPlaying(false); });
dial.addEventListener('pointermove', e => { if (grab === null) return; const a = dialAngle(e); let d = a - grab; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; grab = a; turn += d; paint(); });
for (const ev of ['pointerup', 'pointercancel']) dial.addEventListener(ev, () => grab = null);
dial.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); setPlaying(false); turn += d * TAU / 36; paint(); } });
const curve = $('curve'), scrub = e => { const b = curve.getBoundingClientRect(), p = Math.min(0.9999, Math.max(0, (e.clientX - b.x - 10) / (b.width - 20))); turn = p * TAU * (s.ratio || 1); paint(); };
curve.addEventListener('pointerdown', e => { curve.setPointerCapture(e.pointerId); setPlaying(false); scrub(e); });
curve.addEventListener('pointermove', e => { if (curve.hasPointerCapture(e.pointerId)) scrub(e); });

$('views').addEventListener('click', e => { const v = e.target.dataset?.view; if (v) { view.fit(v); paint(); } });
$('xray').onchange = () => { view.setXray($('xray').checked); paint(); };
$('explode').oninput = () => { view.explode = $('explode').value / 100; view.zoomFor(); paint(); };

/* ---------- files ---------- */
const hosted = typeof window.claude?.use === 'function';
let saver = null; if (hosted) window.claude.use('downloads').then(d => saver = d).catch(() => {});
async function give(filename, text, type) {
  if (!hosted) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); $('msg').textContent = `${filename} saved.`; return; }
  if (saver) try { await saver.save({ filename, data: text }); $('msg').textContent = `${filename} saved.`; return; } catch (e) { if (/declin|cancel|denied/i.test(`${e?.code} ${e?.message}`)) { $('msg').textContent = 'Download cancelled.'; return; } }
  $('copytitle').textContent = filename; $('copytext').value = text; $('copybox').showModal();
}
$('closebox').onclick = () => $('copybox').close();
$('copy').onclick = async () => { try { await navigator.clipboard.writeText($('copytext').value); $('copy').textContent = 'Copied'; } catch { $('copytext').select(); $('copy').textContent = 'Press Ctrl+C'; } setTimeout(() => $('copy').textContent = 'Copy', 2000); };
const title = () => (ALL.find(e => same(e.s, s))?.name || M.actors[0].fig.name).toLowerCase().replaceAll(' ', '-');
const stem = () => `${title()}-sheet-${sheet + 1}-of-${N.sheets.length}`;
$('svg').onclick = () => give(stem() + '.svg', sheetSVG(N, sheet, s.kerf), 'image/svg+xml');
$('dxf').onclick = () => give(stem() + '.dxf', sheetDXF(N, sheet, s.kerf), 'application/dxf');
$('save').onclick = () => give(`${title()}.automaton.json`, JSON.stringify({ app: 'automata-maker', v: 2, settings: s }, null, 2), 'application/json');
$('open').onclick = () => $('file').click();
$('file').onchange = async () => {
  const f = $('file').files[0]; $('file').value = ''; if (!f) return;
  try { const j = JSON.parse(await f.text()); if (j.app !== 'automata-maker' || !j.settings) throw 0; who = limb = 0; change(clean(j.settings)); }
  catch { $('status').className = 'bad'; $('status').textContent = "That file isn't an Automata Maker design. Choose one saved with Save design."; }
};

/* ---------- start ---------- */
const card = (e, i, big) => `<button data-ex="${i}">${frontView(design(e.s), 0.9)}<span>${esc(e.name)}</span>${big ? `<small>${esc(e.note)}</small>` : ''}</button>`;
$('scenes').innerHTML = SCENES.map((e, i) => card(e, i, true)).join(''); $('examples').innerHTML = EXAMPLES.map((e, i) => card(e, i + SCENES.length)).join('');
$('scenery').innerHTML = Object.entries(SCENERY).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join('');
const sizer = new ResizeObserver(() => { const b = $('stage'); if (view) view.resize(b.clientWidth, b.clientHeight); if (M) paint(); });
rebuild(true); sizer.observe($('stage')); let curveW = 0; new ResizeObserver(() => { const w = $('curve').clientWidth; if (w !== curveW) { curveW = w; drawCam(); paint(); } }).observe($('curve'));
