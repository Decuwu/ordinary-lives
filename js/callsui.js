// The player's big calls (army, evacuation, curfew) and what the services are doing. installCalls(UI, ACTS) adds screens and button actions; html(S) is shown at the top of the Disasters screen.
import { places } from './world.js';
import { LOCAL } from './country.js';
import { bigCalls, doCall, openIncidents, unitName, unitDoing } from './services.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
export function installCalls(UI, ACTS) {
  ACTS.bigcall = (ui, v) => { doCall(ui.G.S, v); ui.html = ''; ui.render(1); };
  ACTS.followunit = (ui, v) => { ui.G.followUnit(+v); ui.close(); };
  ACTS.scene = (ui, v) => { const [x, z] = v.split('|').map(Number); ui.G.goTo(x, z); ui.close(); };
}
function calls(S) {
  const list = bigCalls(S);
  if (!list.length) return '<h3>Big calls</h3><p class="sub">Nothing calls for them just now.</p>';
  return '<h3>Big calls</h3><div class="calls">' + list.map(c => `<button class="row" data-a="bigcall" data-v="${c.id}"><span>${c.name}<small>${c.line}</small></span></button>`).join('') + '</div>';
}
function job(S) {
  const incidents = openIncidents(S), units = (S.units || []).filter(u => u.state !== 'base' || u.t0);
  let h = '<h3>On the job now</h3>';
  if (!incidents.length && !units.length) return h + '<p class="sub">All quiet.</p>';
  h += '<div class="calls">' + incidents.slice(0, 12).map(i => {
    const state = i.arr ? 'crews there' : S.units.some(u => u.inc === i.id) ? 'help on the way' : 'waiting';
    const at = i.place && places[i.place] ? places[i.place].name + ', ' : '';
    return `<button class="row" data-a="scene" data-v="${Math.round(i.x)}|${Math.round(i.z)}"><span>${esc(cap(i.text))}<small>${esc(at)}${state}</small></span></button>`;
  }).join('');
  h += units.slice(0, 20).map(u => `<button class="row" data-a="followunit" data-v="${u.id}"><span>${unitName(u)}<small>${esc(unitDoing(S, u))}</small></span></button>`).join('');
  return h + '</div>';
}
export const html = S => S.units ? calls(S) + job(S) + '<h3>Acts of nature</h3>' : '';
