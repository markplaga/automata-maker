// Writes ready-to-cut files for the six example designs into examples/.
import { mkdirSync, writeFileSync } from 'node:fs';
import { EXAMPLES } from '../js/figures.js';
import { design } from '../js/mechanism.js';
import { nest } from '../js/nest.js';
import { sheetSVG, sheetDXF } from '../js/export.js';
import { steps, shopping } from '../js/guide.js';

for (const { name, note, s } of EXAMPLES) {
  const dir = new URL(`../examples/${name.toLowerCase().replaceAll(' ', '-')}/`, import.meta.url), M = design(s), n = nest(M.parts, ...s.sheet.split('x').map(Number));
  mkdirSync(dir, { recursive: true });
  const put = (f, text) => writeFileSync(new URL(f, dir), text);
  put('design.automaton.json', JSON.stringify({ app: 'automata-maker', v: 1, settings: s }, null, 2) + '\n');
  n.sheets.forEach((_, i) => { put(`sheet-${i + 1}.svg`, sheetSVG(n, i, s.kerf)); put(`sheet-${i + 1}.dxf`, sheetDXF(n, i, s.kerf)); });
  const buy = shopping(M, n);
  put('BUILD.md', `# ${name}\n\n${note}. The cut files allow for a ${s.kerf} mm kerf.\n\n## Materials\n\n- ${buy.wood}\n${buy.dowels.map(d => `- ${d.qty} × ${d.d} mm dowel, ${d.len} mm long (${d.name.toLowerCase()})`).join('\n')}\n\n## Parts\n\n| No. | Part | Qty |\n| --- | --- | --- |\n${M.parts.map(p => `| ${p.id} | ${p.name} | ${p.qty} |`).join('\n')}\n\n## Steps\n\n${steps(M).map(([h, t], i) => `${i + 1}. **${h}.** ${t}`).join('\n')}\n`);
  console.log(name, n.sheets.length, 'sheet(s)');
}
