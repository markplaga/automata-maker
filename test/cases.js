import { design } from '../js/mechanism.js';
import { EXAMPLES, SCENES, SCENERY, FIGURES, character } from '../js/figures.js';

const plain = EXAMPLES[0].s;
export const all = [...SCENES, ...EXAMPLES].map(e => [e.name, design(e.s)]);
export const sweep = [];
for (const fig of Object.keys(FIGURES)) for (const size of [85, 100, 140]) for (const ratio of [0, 1, 2, 3, 4]) for (const [t, dowel] of [[2.7, 5], [2.7, 8], [3, 6], [4.5, 5], [4.5, 8]])
  sweep.push([`${fig} ${size}% ${ratio}:1 t${t} d${dowel}`, design({ ...plain, cast: [character(fig, size, [], size === 100 && ratio % 2 === 1)], ratio, t, dowel })]);
// Every scene in every other set of scenery, in thin and thick wood.
for (const e of SCENES) for (const scenery of Object.keys(SCENERY)) for (const [t, ratio] of [[2.7, 0], [3, 2], [4.5, 4]]) sweep.push([`${e.name} in ${scenery} t${t} ${ratio}:1`, design({ ...e.s, scenery, t, ratio })]);
