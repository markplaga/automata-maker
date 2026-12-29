// SVG and DXF cut files. Cut lines are widened or narrowed by half the kerf,
// so finished parts come out at their drawn size.
import { offset } from './geom.js';
import { onSheet } from './nest.js';

const f = n => (Math.round(n * 1000) / 1000).toString();

function* lines(sheet, kerf) {
  for (const q of sheet) {
    const map = onSheet(q);
    for (const e of q.part.eng) yield { layer: e.fill ? 'FILL' : 'ENGRAVE', closed: !!e.closed, pts: e.pts.map(map) };
  }
  for (const q of sheet) {
    const map = onSheet(q);
    for (const h of q.part.holes) yield { layer: 'CUT', closed: true, pts: offset(h, -kerf / 2).map(map) };
    yield { layer: 'CUT', closed: true, pts: offset(q.part.outline, kerf / 2).map(map) };
  }
}
export function sheetSVG(n, i, kerf) {
  const d = l => 'M' + l.pts.map(([x, y]) => f(x) + ' ' + f(n.H - y)).join('L') + (l.closed ? 'Z' : '');
  const all = [...lines(n.sheets[i], kerf)], paths = (layer, attr) => `<g id="${layer.toLowerCase()}" ${attr}>\n${all.filter(l => l.layer === layer).map(l => `<path d="${d(l)}"/>`).join('\n')}\n</g>`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${n.W}mm" height="${n.H}mm" viewBox="0 0 ${n.W} ${n.H}">\n${paths('FILL', 'fill="#000000" stroke="none"')}\n${paths('ENGRAVE', 'fill="none" stroke="#0000ff" stroke-width="0.1"')}\n${paths('CUT', 'fill="none" stroke="#ff0000" stroke-width="0.1"')}\n</svg>\n`;
}
export function sheetDXF(n, i, kerf) {
  const o = ['0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$INSUNITS', '70', '4', '0', 'ENDSEC', '0', 'SECTION', '2', 'TABLES', '0', 'TABLE', '2', 'LAYER', '70', '3'];
  for (const [name, c] of [['CUT', 1], ['ENGRAVE', 5], ['FILL', 7]]) o.push('0', 'LAYER', '2', name, '70', '0', '62', c, '6', 'CONTINUOUS');
  o.push('0', 'ENDTAB', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES');
  for (const l of lines(n.sheets[i], kerf)) {
    o.push('0', 'POLYLINE', '8', l.layer, '66', '1', '70', l.closed ? '1' : '0', '10', '0', '20', '0', '30', '0');
    for (const [x, y] of l.pts) o.push('0', 'VERTEX', '8', l.layer, '10', f(x), '20', f(y), '30', '0');
    o.push('0', 'SEQEND', '8', l.layer);
  }
  o.push('0', 'ENDSEC', '0', 'EOF');
  return o.join('\n') + '\n';
}
