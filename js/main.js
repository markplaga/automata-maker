import { FIGURES, MOTIONS, EXAMPLES, DEFAULTS } from './figures.js';
import { design, stateAt } from './mechanism.js';
import { TAU } from './geom.js';
import { nest, onSheet } from './nest.js';
import { sheetSVG, sheetDXF } from './export.js';
import { steps, shopping } from './guide.js';
import { frontView } from './draw2d.js';
import { View } from './view3d.js';

const $ = id => document.getElementById(id), esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const KEY = 'automata-maker:v1', RANGES = { size: [85, 140], up: [2, 40], down: [2, 40], rise: [15, 70], hold: [0, 50], fall: [15, 70], t: [2.7, 4.5], kerf: [0, 0.3] };
const CHOICES = { beats: [1, 2, 3], ratio: [0, 1, 2, 3], dowel: [5, 6, 6.35, 8], sheet: ['300x200', '400x300', '600x300', '600x400'] };
const FEELS = { Smooth: [50, 0, 50], Linger: [38, 24, 38], Sneaky: [60, 10, 20] }, STEPPY = { Smooth: [50, 0, 50], Linger: [38, 12, 38], Stomp: [25, 25, 25] };

// Settings from storage or a file are checked value by value.
function clean(x) {
  const s = { ...DEFAULTS };
  if (!x || typeof x !== 'object') return s;
  if (Object.hasOwn(FIGURES, x.fig)) s.fig = x.fig;
  for (const [k, [a, b]] of Object.entries(RANGES)) if (Number.isFinite(x[k])) s[k] = Math.min(b, Math.max(a, x[k]));
  for (const [k, list] of Object.entries(CHOICES)) if (list.includes(x[k])) s[k] = x[k];
  if (typeof x.painted === 'boolean') s.painted = x.painted;
  if (s.rise + s.hold + s.fall > 100) Object.assign(s, { rise: 50, hold: 0, fall: 50 });
  if (FIGURES[s.fig].motion === 'waddle') s.up = s.down = Math.min(18, s.up);
  return s;
}

let s = clean(null), M, N, sheet = 0, turn = 0.6, playing = !matchMedia('(prefers-reduced-motion: reduce)').matches, view = null;
const past = [], future = [];
try { const j = localStorage.getItem(KEY); if (j) s = clean(JSON.parse(j)); } catch {}
try { view = new View($('view')); } catch { $('view').hidden = true; $('flat').hidden = false; $('views').hidden = true; }

/* ---------- drawing ---------- */
const path = (pts, map = p => p, close = true) => 'M' + pts.map(p => map(p).map(v => v.toFixed(2)).join(' ')).join('L') + (close ? 'Z' : '');
const flipY = ([x, y]) => [x, -y];

function drawCam() {
  const svg = $('curve'), w = svg.clientWidth || 500, h = svg.clientHeight || 320, L = 62, B = 34, max = Math.max(M.lift, 1);
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  const X = p => L + p / TAU * (w - L - 12), Y = v => h - B - v / max * (h - B - 30), waddle = M.kind === 'waddle';
  const ticks = [0, 90, 180, 270, 360];
  svg.innerHTML = `<path class="ax" d="M${L} ${Y(0)}H${w - 12}M${L} ${Y(max)}H${w - 12}"/><text class="tx" x="0" y="${Y(max) + 5}">${max.toFixed(1)} mm</text><text class="tx" x="0" y="${Y(0) + 5}">0</text>`
    + ticks.map(d => `<text class="tx" x="${X(d / 360 * TAU)}" y="${h - 8}" text-anchor="${d ? d === 360 ? 'end' : 'middle' : 'start'}">${d}°</text>`).join('')
    + M.rods.map((r, i) => `<path class="l${i}" d="${path(Array.from({ length: 181 }, (_, k) => [X(k / 180 * TAU), Y(r.lift(Math.min(k / 180 * TAU, TAU - 1e-6))[0])]), undefined, false)}"/>`).join('')
    + (waddle ? `<text class="tx f0" x="${w - 12}" y="16" text-anchor="end">Right foot</text><text class="tx f1" x="${w - 100}" y="16" text-anchor="end">Left foot</text>` : '')
    + `<line class="now" id="now" y1="24" y2="${h - B}"/>` + M.rods.map((_, i) => `<circle class="f${i}" id="dot${i}" r="7"/>`).join('');
  drawCam.at = st => { const x = X(st.phase); $('now').setAttribute('x1', x); $('now').setAttribute('x2', x); st.lifts.forEach((v, i) => { $('dot' + i).setAttribute('cx', x); $('dot' + i).setAttribute('cy', Y(v)); }); };

  // Side view: cams, gears and crank as seen from the crank side.
  const get = n => M.parts.find(p => p.name.startsWith(n)), shape = (p, cls) => `<path class="wood ${cls}" d="${[p.outline, ...p.holes].map(o => path(o, flipY)).join('')}"/>`;
  const cams = M.rods.map(r => get(r.partName)), c = [0, -M.zCam], k = M.gears ? [M.yCrank, -M.zCrank] : c, top = M.zGuide + M.t + 6;
  const x0 = Math.min(M.yF, -M.Rcam) - 8, x1 = Math.max(M.yB, M.yCrank + 40, 40) + 8;
  $('train').setAttribute('viewBox', `${x0} ${-top} ${x1 - x0} ${top + 4}`);
  $('train').innerHTML = `<path class="out" d="M${M.yF} ${-top}V0H${M.yB}V${-top}"/>`
    + (M.gears ? `<g id="gA">${shape(get('Cam gear'), 'g')}</g>` : '')
    + cams.map((p, i) => ({ p, i })).reverse().map(({ p, i }) => `<g class="camg">${shape(p, i ? 'b' : '')}</g>`).join('')
    + M.rods.map((_, i) => `<rect class="wood ${i ? 'b' : ''}" id="foot${i}" x="${-M.footLen / 2}" y="0" width="${M.footLen}" height="${M.t}"/>`).reverse().join('')
    + (M.gears ? `<g id="gB">${shape(get('Crank gear'), 'p')}</g>` : '') + `<g id="gC">${shape(get('Crank arm'), 'a')}</g>`;
  const T = (el, [x, y], a) => el.setAttribute('transform', `translate(${x} ${y}) rotate(${(-a * 360 / TAU).toFixed(2)})`);
  const gA = $('gA'), gB = $('gB'), gC = $('gC'), cg = [...$('train').querySelectorAll('.camg')];
  drawCam.train = st => {
    if (gA) { T(gA, c, st.th); T(gB, k, st.crank); } T(gC, k, st.crank); cg.forEach(g => T(g, c, st.th));
    st.lifts.forEach((v, i) => $('foot' + i).setAttribute('y', -(M.zCam + M.base + v + M.t)));
  };
  const g = M.gears;
  $('traincap').textContent = `Seen from the crank side. ${g ? `The ${g.z2}-tooth crank gear drives the ${g.z1}-tooth cam gear${M.s.ratio === 1 ? ' at the same speed' : `, so ${M.s.ratio} crank turns make one cycle`}.` : 'The crank turns the camshaft directly.'}`;
  $('camsay').textContent = `${M.rods.length > 1 ? 'Two cams' : 'One cam'} up to ${Math.round(M.Rcam * 2)} mm across ${M.rods.length > 1 ? 'push' : 'pushes'} ${M.rods.length > 1 ? 'the foot rods' : 'the rod'} up ${M.lift.toFixed(1)} mm to swing the ${{ flap: 'wings', nod: 'head', waddle: 'body' }[M.kind]} ${Math.round(M.s.up + M.s.down)}°.${M.kind === 'waddle' ? ' As one rises the other falls by exactly as much, so the body is held both ways.' : ' Gravity keeps the foot on the cam.'}`;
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
  $('buy').innerHTML = `<li><span>${esc(b.wood)}</span></li>` + b.dowels.map(d => `<li><b>${d.qty} ×</b><span>${d.d} mm dowel, ${d.len} mm long (${esc(d.name.toLowerCase())})</span></li>`).join('') + '<li><span>Wood glue, candle wax, paint</span></li>';
  $('parts').innerHTML = M.parts.map(p => `<li data-id="${p.id}"><b>${p.id}</b><span>${esc(p.name)}</span><em>${p.qty > 1 ? '× ' + p.qty : ''}</em></li>`).join('');
}

/* ---------- controls ---------- */
const kind = () => FIGURES[s.fig].motion;
function syncPanel() {
  const w = kind() === 'waddle', words = { flap: ['Upstroke', 'Downstroke'], nod: ['Look up', 'Dip down'], waddle: ['Lean each way', ''] }[kind()];
  $('motions').innerHTML = Object.entries(MOTIONS).map(([k, m]) => `<button type="button" data-k="${k}" aria-pressed="${k === kind()}">${m.name}</button>`).join('');
  $('blurb').textContent = MOTIONS[kind()].blurb;
  $('figs').innerHTML = Object.entries(FIGURES).filter(([, f]) => f.motion === kind()).map(([k, f]) => `<button type="button" data-k="${k}" aria-pressed="${k === s.fig}">${f.name}</button>`).join('');
  $('feels').innerHTML = Object.entries(w ? STEPPY : FEELS).map(([k, v]) => `<button type="button" data-k="${k}" aria-pressed="${v[0] === s.rise && v[1] === s.hold && v[2] === s.fall}">${k}</button>`).join('');
  $('upL').textContent = words[0]; $('downL').firstElementChild.textContent = words[1]; $('downL').hidden = $('down').hidden = w; $('up').max = w ? 18 : 40;
  $('riseL').textContent = w ? 'Leaning left' : 'Time going up'; $('holdL').textContent = w ? 'Hold on the left' : 'Hold at the top'; $('fallL').textContent = w ? 'Leaning right' : 'Time coming down';
  for (const k of ['up', 'down', 'rise', 'hold', 'fall', 'beats', 'size', 't', 'kerf', 'dowel', 'ratio', 'sheet']) $(k).value = s[k];
  $('painted').checked = s.painted;
  for (const [k, u, d] of [['up', '°', 0], ['down', '°', 0], ['rise', '%', 0], ['hold', '%', 0], ['fall', '%', 0], ['size', '%', 0], ['t', ' mm', 1], ['kerf', ' mm', 2]]) $(k + 'O').textContent = s[k].toFixed(d) + u;
  $('undo').disabled = !past.length; $('redo').disabled = !future.length;
  document.querySelectorAll('#examples button').forEach((b, i) => b.setAttribute('aria-pressed', JSON.stringify(EXAMPLES[i].s, Object.keys(s).sort()) === JSON.stringify(s, Object.keys(s).sort())));
}
function rebuild(refit) {
  M = design(s); N = nest(M.parts, ...s.sheet.split('x').map(Number));
  const bad = [...M.problems, ...N.tooBig.map(n => `${n} is too big for this sheet. Choose a larger one.`)];
  $('status').className = bad.length ? 'bad' : '';
  $('status').innerHTML = bad.length ? `Not ready to cut yet:<ul>${bad.map(b => `<li>${esc(b)}</li>`).join('')}</ul>` : `Ready to cut: ${M.parts.reduce((a, p) => a + p.qty, 0)} pieces on ${N.sheets.length} sheet${N.sheets.length > 1 ? 's' : ''}. The box is ${2 * M.W + 2 * M.t | 0} mm wide, ${M.yB - M.yF} mm deep and ${Math.round(M.hSide)} mm tall.`;
  if (view) { view.painted = s.painted; view.load(M, refit); }
  syncPanel(); drawCam(); drawSheet(); drawBuild(); paint();
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
}
let lastKey = '', lastAt = 0;
function change(next, key = '') { // slider drags on one control count as one undo step
  const now = Date.now();
  if (!key || key !== lastKey || now - lastAt > 900) { past.push(s); if (past.length > 100) past.shift(); }
  lastKey = key; lastAt = now; future.length = 0;
  const refit = next.fig !== undefined && next.fig !== s.fig;
  s = clean({ ...s, ...next }); schedule(refit);
}
let queued = 0, wantFit = false;
function schedule(refit) { wantFit ||= refit; syncPanel(); if (!queued) queued = requestAnimationFrame(() => { queued = 0; const f = wantFit; wantFit = false; rebuild(f); }); }
const step = (from, to) => { if (!from.length) return; to.push(s); s = from.pop(); lastKey = ''; schedule(true); };

function setTiming(k, v) { // up + hold + down can never exceed the cycle
  const o = { rise: s.rise, hold: s.hold, fall: s.fall, [k]: v }; let over = o.rise + o.hold + o.fall - 100;
  for (const j of ['hold', 'fall', 'rise']) if (j !== k && over > 0) { const cut = Math.min(over, o[j] - RANGES[j][0]); o[j] -= cut; over -= cut; }
  if (over > 0) o[k] -= over;
  change(o, k);
}
$('panel').addEventListener('submit', e => e.preventDefault());
for (const k of ['up', 'down', 'size', 't', 'kerf']) $(k).addEventListener('input', () => change(k === 'up' && kind() === 'waddle' ? { up: +$(k).value, down: +$(k).value } : { [k]: +$(k).value }, k));
for (const k of ['rise', 'hold', 'fall']) $(k).addEventListener('input', () => setTiming(k, +$(k).value));
for (const k of ['beats', 'ratio', 'dowel']) $(k).addEventListener('change', () => change({ [k]: +$(k).value }));
$('sheet').addEventListener('change', () => change({ sheet: $('sheet').value }));
$('painted').addEventListener('change', () => change({ painted: $('painted').checked }));
const pick = (id, fn) => $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (b) { const k = b.dataset.k ?? b.dataset.i; fn(k); $(id).querySelector(`[data-k="${k}"],[data-i="${k}"]`)?.focus({ preventScroll: true }); } });
// A new figure starts from its example's swing and timing, keeping your material settings.
const useFig = fig => { if (fig === s.fig) return; const { up, down, rise, hold, fall, beats } = EXAMPLES.find(e => e.s.fig === fig).s; change({ fig, up, down, rise, hold, fall, beats }); };
pick('motions', k => { if (k !== kind()) useFig(Object.keys(FIGURES).find(f => FIGURES[f].motion === k)); });
pick('figs', useFig);
pick('feels', k => { const [rise, hold, fall] = (kind() === 'waddle' ? STEPPY : FEELS)[k]; change({ rise, hold, fall }); });
pick('examples', i => { change({ ...EXAMPLES[i].s }); });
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
const curve = $('curve'), scrub = e => { const b = curve.getBoundingClientRect(), p = Math.min(0.9999, Math.max(0, (e.clientX - b.x - 62) / (b.width - 74))); turn = p * TAU * (s.ratio || 1); paint(); };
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
const stem = () => `${s.fig}-sheet-${sheet + 1}-of-${N.sheets.length}`;
$('svg').onclick = () => give(stem() + '.svg', sheetSVG(N, sheet, s.kerf), 'image/svg+xml');
$('dxf').onclick = () => give(stem() + '.dxf', sheetDXF(N, sheet, s.kerf), 'application/dxf');
$('save').onclick = () => give(`${s.fig}.automaton.json`, JSON.stringify({ app: 'automata-maker', v: 1, settings: s }, null, 2), 'application/json');
$('open').onclick = () => $('file').click();
$('file').onchange = async () => {
  const f = $('file').files[0]; $('file').value = ''; if (!f) return;
  try { const j = JSON.parse(await f.text()); if (j.app !== 'automata-maker' || !j.settings) throw 0; change(clean(j.settings)); }
  catch { $('status').className = 'bad'; $('status').textContent = "That file isn't an Automata Maker design. Choose one saved with Save design."; }
};

/* ---------- start ---------- */
$('examples').innerHTML = EXAMPLES.map((e, i) => `<button data-k="${i}">${frontView(design(e.s), 0.9)}<span>${e.name}</span><small>${e.note}</small></button>`).join('');
const sizer = new ResizeObserver(() => { const b = $('stage'); if (view) view.resize(b.clientWidth, b.clientHeight); if (M) { drawCam(); paint(); } });
rebuild(true); sizer.observe($('stage')); sizer.observe($('curve'));
