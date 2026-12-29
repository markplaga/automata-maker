// Shopping list and build steps, written for the machine actually designed.
export function shopping(M, sheets) {
  const by = new Map(), mm = n => Math.ceil(n);
  for (const d of M.dowels) { const key = d.d + '|' + mm(d.len) + (d.pin ? '|pin' : '|' + d.name), e = by.get(key); e ? e.qty++ : by.set(key, { name: d.pin ? 'pins' : d.name, d: d.d, len: mm(d.len), qty: 1 }); }
  return { wood: `${sheets.sheets.length} × ${sheets.W} × ${sheets.H} mm plywood, ${M.t} mm thick`, dowels: [...by.values()] };
}
export function steps(M) {
  const no = name => { const p = M.parts.find(p => p.name.startsWith(name)); return p ? `${name.toLowerCase()} (${p.id})` : name.toLowerCase(); };
  const g = M.gears, k = M.kind, out = [];
  out.push(['Try the fit first', `Cut one ${no('Glued collar')} and one ${no('Loose washer')} before the full sheet. The collar should push onto the ${M.D} mm dowel by hand; the washer should spin. If not, change the kerf setting.`]);
  out.push(['Build half the box', `Glue the ${no('Base')}, ${no('Guide shelf')} and ${no('Lid')} into the ${no('Plain side')}. The guide shelf goes in the middle slots. Keep the slots in the lid and shelf lined up, toward the front.`]);
  out.push([M.rods.length > 1 ? 'Load the camshaft' : 'Load the shaft', `Slide ${M.rods.length > 1 ? `the ${no('Right cam')} and ${no('Left cam')}` : `the ${no('Cam')}`} onto the ${g ? 'camshaft' : 'shaft'} with a collar on each side of ${M.rods.length > 1 ? 'each' : 'it'}, numbers facing the crank side.${M.rods.length > 1 ? ' Push a 3 mm skewer through the small hole in both cams so they line up while the glue dries, then pull it out.' : ''} Centre ${M.rods.length > 1 ? 'each cam' : 'the cam'} under its slot in the guide shelf. Add one more collar near each end, to sit just inside the box walls.`]);
  out.push(['Close the box', `Put the shaft${g ? 's' : ''} into the holes in the plain side, then glue on the ${no('Crank side')} with its arrow facing out.${g ? ' The crankshaft goes in the rear hole and has a collar inside each wall.' : ''} Turn the shaft${g ? 's' : ''} while the glue sets; nothing should bind.`]);
  if (g) out.push(['Add the gears', `Slip a loose washer on each shaft, then glue the ${no('Cam gear')} to the camshaft and the ${no('Crank gear')} to the crankshaft, teeth meshed. Finish the crankshaft with a collar, the ${no('Crank arm')} and the handle.`]);
  else out.push(['Add the crank', `Slip a loose washer on the shaft, then glue on the ${no('Crank arm')} and the handle.`]);
  if (k === 'flap') {
    out.push(['Drop in the fork', `Lower the ${no('Wing fork')} through the lid and the guide shelf. From below, glue the ${no('Rod foot')} to its end so it is square and flush. The foot rests on the cam.`]);
    out.push(['Hang the wings', `Glue the hinge pins into the ${no('Body')}, slide the wings on behind it, then glue a ${no('Wing washer')} on the back of each pin. The wings must swing freely.`]);
    out.push(['Join wings to fork', 'Glue the body tabs into the lid. Push the two short pins through the wing slots and glue them into the fork only.']);
  } else if (k === 'nod') {
    out.push(['Fit the rod and post', `Glue the ${no('Pivot post')} through the lid and guide shelf. Lower the ${no('Push rod')} through its own slots and glue the ${no('Rod foot')} on from below, square and flush.`]);
    out.push(['Hang the head', `Put the ${no(M.fig.mover.name)} between the post and the ${no('Body')} and run the pivot pin through all three. Glue the pin to the body and post, never to the moving piece.`]);
    out.push(['Join head to rod', 'Push the short pin through the slot and glue it into the push rod only. Then glue the body tabs into the lid.']);
  } else {
    out.push(['Fit the rods and post', `Glue the ${no('Pivot post')} through the lid and guide shelf. Lower both foot rods through their slots, toes pointing out, and glue a ${no('Rod foot')} under each from below.`]);
    out.push(['Hang the body', `Glue the pivot pin into the post and the two push pins into the rods. Slide the ${no('Body')} onto all three pins; it stays loose.`]);
  }
  const deco = M.fig.deco.map(d => no(d.name));
  if (deco.length) out.push(['Finish the figure', `Paint the pieces, then glue on the ${deco.join(' and ')}.${k === 'waddle' ? ' They hide the pins and stop the body sliding off.' : ''}`]);
  else out.push(['Finish the figure', 'Paint the pieces, keeping paint out of the slots and pivot holes.']);
  out.push(['Wax and turn', `Rub candle wax on the cam edge${M.rods.length > 1 ? 's' : ''}, the rod foot and the guide slots. Turn the crank clockwise, following the arrow.`]);
  return out;
}
