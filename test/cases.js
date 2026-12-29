import { design } from '../js/mechanism.js';
import { EXAMPLES, FIGURES } from '../js/figures.js';

export const all = EXAMPLES.map(e => [e.name, design(e.s)]);
export const sweep = [];
for (const fig of Object.keys(FIGURES)) for (const size of [85, 100, 140]) for (const ratio of [0, 1, 2, 3]) for (const t of [2.7, 4.5]) for (const dowel of [5, 6, 8])
  sweep.push([`${fig} ${size}% ${ratio}:1 t${t} d${dowel}`, design({ ...EXAMPLES.find(e => e.s.fig === fig).s, size, ratio, t, dowel })]);

