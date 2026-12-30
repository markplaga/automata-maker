// Shopping list, camshaft layout and build steps, written for the machine actually designed.
export function shopping(M, sheets) {
  const by = new Map(), mm = n => Math.ceil(n);
  for (const d of M.dowels) { const key = d.d + '|' + mm(d.len) + (d.pin ? '|pin' : '|' + d.name), e = by.get(key); e ? e.qty++ : by.set(key, { name: d.pin ? 'pins' : d.name, d: d.d, len: mm(d.len), qty: 1 }); }
  return { wood: `${sheets.sheets.length} × ${sheets.W} × ${sheets.H} mm plywood, ${M.t} mm thick`, dowels: [...by.values()] };
}
// Cams in the order they go on the shaft, measured from the inside of the plain side to the cam's middle.
export const camLayout = M => M.order.map(r => ({ id: r.camPart.id, rod: r.rodPart.id, name: r.label, mm: r.x + M.W }));

export function steps(M) {
  const ref = (role, actor) => { const p = M.parts.find(p => p.role === role && (actor === undefined || p.actor === actor)); return `${role.toLowerCase()} (${p.id})`; };
  const join = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1);
  const g = M.gears, out = [], many = M.rods.length > 1, scenery = M.parts.filter(p => p.scenery);
  out.push(['Try the fit first', `Cut one ${ref('Glued collar')} and one ${ref('Loose washer')} before the full sheet. The collar should push onto the ${M.D} mm dowel by hand; the washer should spin. If not, change the kerf setting.`]);
  out.push(['Build half the box', `Glue the ${ref('Base')}, ${ref('Guide shelf')} and ${ref('Lid')} into the ${ref('Plain side')}. The guide shelf goes in the middle slots. Keep the slots in the lid and shelf lined up.${M.support !== null ? ` Fit the ${ref('Middle bearing')} between base and shelf as you go; it stops the long shaft bending.` : ''}`]);
  out.push([many ? 'Load the camshaft' : 'Load the shaft', many
    ? `Slide the cams onto the ${g ? 'camshaft' : 'shaft'} in the order and at the distances listed under Camshaft layout, numbers facing the crank side, with a glued collar on each side of every cam. Line up the small holes so they all point the same way; a 3 mm skewer through neighbouring cams keeps them true while the glue dries.${M.support !== null ? ' Thread the shaft through the middle bearing before adding the cams on its far side.' : ''} Add one more collar near each end, to sit just inside the box walls.`
    : `Slide the ${ref('cam')} onto the ${g ? 'camshaft' : 'shaft'} with a collar on each side, number facing the crank side. Centre it under its slot in the guide shelf. Add one more collar near each end, to sit just inside the box walls.`]);
  out.push(['Close the box', `Put the shaft${g ? 's' : ''} into the holes in the plain side, then glue on the ${ref('Crank side')} with its arrow facing out.${g ? ' The crankshaft goes in the rear hole and has a collar inside each wall.' : ''} Turn the shaft${g ? 's' : ''} while the glue sets; nothing should bind.`]);
  if (g) out.push(['Add the gears', `Slip a loose washer on each shaft, then glue the ${ref('Cam gear')} to the camshaft and the ${ref('Crank gear')} to the crankshaft, teeth meshed. Finish the crankshaft with a collar, the ${ref('Crank arm')} and the handle.`]);
  else out.push(['Add the crank', `Slip a loose washer on the shaft, then glue on the ${ref('Crank arm')} and the handle.`]);
  const back = scenery.filter(p => p.place.o[1] > 0), front = scenery.filter(p => p.place.o[1] < 0), list = l => join(l.map(p => `${p.name.toLowerCase()} (${p.id})`));
  if (back.length) out.push(['Put up the backdrop', `Paint the ${list(back)} and glue ${back.length > 1 ? 'them' : 'it'} into the rear slots in the lid.`]);
  out.push(['Fit the push rods', `Lower ${many ? 'each rod' : `the ${M.rods[0].rodPart.name.toLowerCase()} (${M.rods[0].rodPart.id})`} through its slots in the lid and guide shelf. From below, glue a ${ref('Rod foot')} to the end so it is square and flush. The foot rests on the cam.${M.parts.some(p => p.role === 'Pivot post') ? ` Glue ${M.parts.filter(p => p.role === 'Pivot post').length > 1 ? 'the pivot posts' : `the ${ref('Pivot post')}`} into the tighter slots.` : ''}`]);
  M.actors.forEach((a, i) => {
    const r = role => ref(role, i), say = [], types = a.limbs.map(l => l.type);
    for (const l of a.limbs) {
      const rod = `${M.rods.find(q => q.actor === i && M.channels[q.ch].name === l.name).rodPart.id}`;
      if (l.type === 'flap') say.push(`Glue the hinge pins into the ${r('Body')}, slide both wings on behind it, then glue a ${r('Wing washer')} on the back of each pin. Push the two short pins through the wing slots and glue them into the fork (${rod}) only.`);
      if (l.type === 'nod') say.push(`Put the ${r(l.mover.name)} behind the ${r('Body')} and run a pivot pin through both and the ${l.post ? r('Pivot post') : 'pivot washer'}. Glue the pin to the outer two, never to the moving piece. Push a short pin through its slot and glue it into rod ${rod} only.`);
      if (l.type === 'waddle') say.push(`Glue the pivot pin into the ${r('Pivot post')} and a push pin into each rod. Slide the ${r(l.mover.name)} onto all three pins; it stays loose.${a.fig.foot ? ' Toes point out.' : ''}`);
      if (l.type === 'bob') say.push(`Glue the ${r(l.mover.name)} to the front of rod ${rod}${types.length > 1 ? ', behind the body' : ''}.`);
    }
    if (a.fig.body) say.push('Then glue the body tabs into the lid.');
    if (a.fig.props) say.push(`Glue in the ${join(a.fig.props.map(p => r(p.name)))}.`);
    if (a.fig.deco.length) say.push(`Glue on the ${join(a.fig.deco.map(d => r(d.name)))}${types[0] === 'waddle' ? ', which also stop the body sliding off' : ''}.`);
    out.push([`Assemble the ${a.name.toLowerCase()}`, 'Paint the pieces first, keeping paint out of slots and pivot holes. ' + say.join(' ')]);
  });
  if (front.length) out.push(['Add the front scenery', `Glue the ${list(front)} into the front slots last, once everything behind moves freely.`]);
  out.push(['Wax and turn', `Rub candle wax on the cam edges, the rod feet and the guide slots. Turn the crank clockwise, following the arrow.`]);
  return out;
}
