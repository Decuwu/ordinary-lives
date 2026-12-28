// The live news feed and following a responder. installFeed(UI, ACTS) adds screens (v_name methods) and button actions to the interface.
import { hhmm, dayOf, hash } from './util.js';
import { places } from './world.js';
import { DISTRICTS, LOCAL } from './country.js';
import { name } from './people.js';
import * as T from './text.js';
import * as Svc from './services.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

// ---- kinds of news. Anything not named here counts as People.
const CATS = [
  { id: 'emergency', n: 'Emergencies', col: '#e8835a', kinds: ['disaster', 'emergency', 'fire', 'medical', 'crash', 'rescue', 'flood', 'collapse', 'riot', 'drowning', 'missing', 'army', 'energy'], icon: svg('M12 4l9 16H3zM12 10v4M12 17v.5') },
  { id: 'crime', n: 'Crime and courts', col: '#c99be0', kinds: ['crime', 'court', 'justice', 'police', 'prison', 'raid', 'checkpoint'], icon: svg('M12 4v16M6 7h12M6 7l-3 6h6zM18 7l-3 6h6zM8 20h8') },
  { id: 'politics', n: 'Politics', col: '#8fb0d3', kinds: ['politics', 'law', 'election', 'protest'], icon: svg('M4 20h16M6 20v-7M10 20v-7M14 20v-7M18 20v-7M3 10l9-6 9 6z') },
  { id: 'people', n: 'People', col: '#8fd3a0', kinds: ['local', 'birth', 'death', 'love', 'work', 'school', 'home', 'money'], icon: svg('M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM5 20c0-4 3-6 7-6s7 2 7 6') },
  { id: 'sport', n: 'Sport', col: '#f3b562', kinds: ['sport', 'football'], icon: svg('M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 8l4 3-1.5 4.5h-5L8 11z') },
];
export const catOf = n => CATS.find(c => c.kinds.includes(n.law ? 'law' : n.kind)) || CATS[3];
const here = n => !!n.loc && (n.d ?? LOCAL) === LOCAL;
const when = (S, t) => { const d = dayOf(S.t) - dayOf(t); return (d < 1 ? '' : d === 1 ? 'Yesterday ' : d + ' days ago, ') + hhmm(t); };
const BIG_FOR = 720; // minutes a big story stays at the top

// ---- responders
const SVC = { police: 'Police car', fire: 'Fire engine', ambulance: 'Ambulance', coastguard: 'Lifeboat', rescue: 'Rescue team', drugs: 'Drugs squad', army: 'Army truck' };
const STATE = { base: 'At base', out: 'On the way', scene: 'At the scene', back: 'Heading back', patrol: 'On patrol' };
const units = S => S.units || [];
export const unitName = (S, u) => Svc.unitName?.(u) || `${SVC[u.svc] || 'Vehicle'} ${units(S).filter(o => o.svc === u.svc).indexOf(u) + 1}`;
const incidentOf = (S, u) => (S.incidents || []).find(i => i.id === u.inc);
const unitDoing = (S, u) => Svc.unitDoing?.(S, u) || STATE[u.state] || 'Busy';
const open = S => Svc.openIncidents?.(S) || (S.incidents || []).filter(i => i.stage !== 'cleared');
const isResponder = p => !!p.duty || !!p.job && (['police', 'brigade', 'barracks'].includes(p.job.b) || p.job.title === 'Paramedic');

export function installFeed(UI, ACTS) {
  UI.prototype.v_news = function () {
    const S = this.G.S, cat = this.ncat || 'all'; this.seen = S.fresh;
    const list = S.news.filter(n => cat === 'all' || catOf(n).id === cat);
    const top = list.filter(n => n.big && S.t - n.t < BIG_FOR).slice(0, 3);
    const rest = list.filter(n => !top.includes(n)).slice(0, 70);
    this.nitems = [...top, ...rest]; // what the buttons point at
    const item = (n, i) => {
      const c = catOf(n), who = n.who && S.byId.get(n.who), far = n.d !== undefined && n.d !== LOCAL;
      const hint = here(n) ? 'Show me' : who ? 'See who' : '';
      const meta = [when(S, n.t), far ? 'In ' + DISTRICTS[n.d].n : '', hint].filter(Boolean).join(' · ');
      const inner = `<i class="kind" style="color:${c.col}" title="${c.n}">${c.icon}</i><span class="ftext">${esc(n.text)}<small>${meta}</small></span>`;
      const cls = `feed${i < top.length ? ' big' : ''}`;
      return hint ? `<button class="${cls}" data-a="nitem" data-v="${i}">${inner}</button>` : `<div class="${cls}">${inner}</div>`;
    };
    const out = units(S).filter(u => u.state !== 'base').length;
    let h = `<h2>News</h2><div class="btns"><button class="b" data-a="responders">Follow a responder${out ? ` (${out} out)` : ''}</button></div>`;
    h += `<div class="chips">${[['all', 'All'], ...CATS.map(c => [c.id, c.n])].map(([k, n]) => `<button data-a="nfilter" data-v="${k}" aria-pressed="${k === cat}">${n}</button>`).join('')}</div>`;
    h += this.nitems.map(item).join('') || '<p class="sub" style="margin-top:14px">Nothing of that kind lately.</p>';
    this.put(h);
  };

  UI.prototype.v_responders = function () {
    const S = this.G.S, out = units(S).filter(u => u.state !== 'base'), inc = open(S);
    let h = '<h2>Follow a responder</h2><div class="sub">Pick a crew and the camera stays with their vehicle.</div>';
    h += out.map(u => `<button class="row" data-a="followunit" data-v="${esc(u.id)}"><span>${esc(unitName(S, u))}<small>${esc(incidentOf(S, u)?.text || unitDoing(S, u))}</small></span><span>${STATE[u.state] || ''}</span></button>`).join('')
      || '<p class="sub" style="margin-top:14px">Every crew is at base just now.</p>';
    if (inc.length) h += '<h3>Still open</h3>' + inc.slice(0, 20).map(i => `<button class="row" data-a="jump" data-v="${Math.round(i.x)},${Math.round(i.z)}"><span>${esc(i.text)}<small>${when(S, i.t)}</small></span><span>Show me</span></button>`).join('');
    h += '<div class="btns"><button class="b" data-a="news">Back to the news</button></div>';
    this.put(h);
  };

  // shown on the screen of anyone in uniform
  UI.prototype.dutyCard = function (p) {
    const S = this.G.S; if (!p.alive || p.d !== LOCAL || !isResponder(p)) return '';
    const u = Svc.unitOf?.(S, p), inc = u && incidentOf(S, u);
    let h = `<div class="row"><div>${u ? 'On a call' : 'In the service'}<small>${esc(u ? `${unitName(S, u)}. ${unitDoing(S, u)}.${inc ? ' ' + inc.text : ''}` : T.doing(S, p))}</small></div></div>`;
    if (u) h += `<div class="btns"><button class="b go" data-a="followunit" data-v="${esc(u.id)}">Follow their vehicle</button></div>`;
    return h;
  };

  // a small bar saying what the camera is stuck to
  UI.prototype.followBar = function () {
    const S = this.G.S, V = this.G.V; if (!V) return;
    const u = V.unit ? units(S).find(q => q.id === V.unit) : null, p = !u && V.follow ? S.byId.get(V.follow) : null;
    const what = u ? unitName(S, u) : p ? name(p) : '';
    let bar = this.fbar;
    if (!bar) { bar = this.fbar = document.createElement('div'); bar.id = 'followbar'; bar.hidden = true; document.querySelector('#alerts').append(bar); }
    if (what === bar._what) return;
    bar._what = what; bar.hidden = !what;
    bar.innerHTML = what ? `<span>Following: ${esc(what)}</span><button data-a="unfollow">Stop</button>` : '';
  };

  Object.assign(ACTS, {
    nfilter: (ui, v) => { ui.ncat = v; ui.html = ''; ui.render(1); ui.tabScroll(); },
    nitem: (ui, v) => {
      const n = ui.nitems?.[+v]; if (!n) return;
      if (here(n)) { ui.close(); ui.G.goTo(n.loc[0], n.loc[1]); } else if (n.who) ui.person(n.who);
    },
    jump: (ui, v, el) => { const [x, z] = v.split(',').map(Number); ui.close(); ui.G.goTo(x, z); el?.closest('#toasts') && el.remove(); },
    responders: ui => ui.open('responders'),
    followunit: (ui, v) => { const u = units(ui.G.S).find(q => String(q.id) === v); if (!u) return; ui.close(); ui.G.followUnit(u.id); },
    unfollow: ui => { ui.G.V.follow = ui.G.V.unit = null; ui.followBar(); if (ui.view === 'person') ui.render(1); },
  });
}
