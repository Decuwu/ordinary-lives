// Politics and football screens. They hang off the Country sheet and the person sheet without rewriting ui.js.
import { LAW, show } from './laws.js';
import { DISTRICTS, LOCAL } from './country.js';
import * as Pol from './politics.js';
import * as Sport from './sport.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const row = (k, v) => `<div class="row"><span>${k}</span><span>${v}</span></div>`;
const days = n => n <= 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`;
const bars = sh => { const w = Pol.whole(sh); return Pol.PARTIES.map((q, k) => `<div class="bar" style="grid-template-columns:104px 1fr 38px"><span>${q.n}</span><i><b style="width:${w[k]}%;background:${q.col}"></b></i><span>${w[k]}%</span></div>`).join(''); };
const seg = ui => `<div class="seg">${[['', 'Map'], ['pol', 'Politics'], ['ball', 'Football']].map(([k, n]) => `<button data-a="ctab" data-v="${k}" aria-pressed="${(ui.ctab || '') === k}">${n}</button>`).join('')}</div>`;

function politics(ui) {
  const S = ui.G.S, P = Pol.ensure(S), gov = Pol.PARTIES[P.gov], left = P.next - S.day;
  let h = `<h2>Merrow</h2>${seg(ui)}<div class="sub">${gov ? `${gov.n} governs, led by ${gov.leader}.` : 'A caretaker government is minding the shop.'} ${Pol.campaign(S) ? (left ? `Campaign week. Polling day is ${days(left)}.` : 'Polling day.') : `Next election ${days(left)}.`}</div>`;
  const r = P.prop;
  if (r) { const l = LAW[r.id], q = Pol.PARTIES[r.party]; h += `<h3>Proposal from ${q.n}</h3><p class="say" style="border-color:${q.col}">${l.name}: from ${show(l, r.from).toLowerCase()} to ${show(l, r.to).toLowerCase()}.</p><p class="sub">${l.d} Lapses ${days(r.until - S.day)}.</p><div class="btns"><button class="b go" data-a="propyes">Approve</button><button class="b bad" data-a="propno">Block</button></div>`; }
  else if (gov) h += '<p class="sub" style="margin-top:12px">Nothing on your desk.</p>';
  h += `<div class="row" style="align-items:center;margin-top:12px"><span>Let the government pass laws by itself<small>No asking. You watch.</small></span><button class="b ${P.auto ? 'on' : ''}" data-a="govauto" aria-pressed="${P.auto}">${P.auto ? 'On' : 'Off'}</button></div>`;
  const poll = P.poll || (ui.polled?.day === S.day && ui.polled.S === S ? ui.polled : (ui.polled = { ...Pol.count(S, false), S }));
  h += '<h3>If people voted today</h3>' + bars(poll.shares);
  if (P.last) { const x = P.last; h += `<h3>Last election</h3><p class="sub">${Pol.PARTIES[x.winner].n} won. Turnout ${Math.round(x.turnout)}%.</p>` + bars(x.shares) + (x.localVotes ? `<p class="sub" style="margin-top:8px">${x.localVotes} of your ${x.localAble} neighbours voted.</p>` : ''); }
  h += '<h3>Parties</h3>' + Pol.PARTIES.map(q => `<div class="law"><label><span><i class="dot" style="background:${q.col}"></i>${q.n}</span><output>${q.leader}</output></label><p>${q.d}</p><p><b>For:</b> ${q.good}</p><p><b>Against:</b> ${q.cost}</p><p>${Object.entries(q.plan).filter(([id]) => LAW[id]).map(([id, v]) => esc(`${LAW[id].name}: ${show(LAW[id], v).toLowerCase()}`)).join(' · ')}</p></div>`).join('');
  ui.put(h);
}
function football(ui) {
  const S = ui.G.S, Q = Sport.ensure(S), t = Sport.table(S), us = LOCAL, l = Sport.last(S, us), n = Sport.next(S, us), nm = i => esc(Sport.clubName(i));
  let h = `<h2>Merrow</h2>${seg(ui)}<div class="sub">The league. ${Q.rounds.length} of ${Sport.ROUNDS} matches played.</div>`;
  if (l) h += row(`${nm(us)}, last match`, `${l.f}-${l.a} v ${DISTRICTS[l.opp].n}`);
  h += row('Next', n ? `${n.home ? 'Home' : 'Away'} to ${DISTRICTS[n.opp].n}, ${days(n.day - S.day)}` : 'Season over');
  h += `<h3>Table</h3><table id="league" style="width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;font-size:14px"><tr style="color:var(--dim)"><th style="text-align:left;font-weight:500">Club</th>${['P', 'W', 'D', 'L', 'GD', 'Pts'].map(x => `<th style="text-align:right;font-weight:500;width:28px">${x}</th>`).join('')}</tr>` + t.map((c, i) => `<tr style="border-top:1px solid var(--line);${c.club === us ? 'color:var(--lamp);font-weight:600' : ''}"><td style="padding:7px 0">${i + 1}. ${DISTRICTS[c.club].n}</td>${[c.p, c.w, c.d, c.l, (c.gf > c.ga ? '+' : '') + (c.gf - c.ga), c.pts].map(x => `<td style="text-align:right">${x}</td>`).join('')}</tr>`).join('') + '</table>';
  const played = Q.rounds[Q.rounds.length - 1]; if (played) h += '<h3>Latest results</h3>' + played.map(([a, b, x, y]) => row(DISTRICTS[a].n + ' v ' + DISTRICTS[b].n, `${x}-${y}`)).join('');
  if (Q.champions.length) h += '<h3>Champions</h3>' + Q.champions.map(c => row(c.year, nm(c.club))).join('');
  ui.put(h);
}
function personRows(ui, h) {
  const S = ui.G.S, p = S.byId.get(ui.arg.id); if (!p || !p.alive || ui.ptab !== 'now' && ui.ptab !== 'view') return h;
  const c = Sport.clubOf(S, p), k = Pol.canVote(S, p) ? Pol.intention(S, p) : -1;
  const add = row('Would vote', k < 0 ? 'Too young' : Pol.PARTIES[k].n) + row('Club', c < 0 ? 'Not a football person' : esc(Sport.clubName(c)));
  if (ui.ptab === 'view') return h + add;
  return h.includes('<h3>Skills</h3>') ? h.replace('<h3>Skills</h3>', add + '<h3>Skills</h3>') : h + add;
}
export function installCivic(UI) {
  const { put, act, hud, v_country } = UI.prototype;
  UI.prototype.put = function (h) { if (this.view === 'person') h = personRows(this, h); else if (this.view === 'country' && !this.ctab) h = h.replace('</div>', '</div>' + seg(this)); return put.call(this, h); };
  UI.prototype.v_country = function () { return this.ctab === 'pol' ? politics(this) : this.ctab === 'ball' ? football(this) : v_country.call(this); };
  UI.prototype.act = function (a, v, el) {
    const S = this.G.S, redraw = () => { this.html = ''; this.render(1); };
    if (a === 'ctab') { this.ctab = v; this.arg = {}; this.html = ''; document.querySelector('#body').scrollTop = 0; return this.render(1); }
    if (a === 'propyes' || a === 'propno') { Pol.decide(S, a === 'propyes'); return redraw(); }
    if (a === 'govauto') { const P = Pol.ensure(S); P.auto = !P.auto; if (P.auto) Pol.decide(S, true); return redraw(); }
    if (a === 'civic') { this.ctab = 'pol'; return this.open('country'); }
    return act.call(this, a, v, el);
  };
  UI.prototype.hud = function () {
    hud.call(this);
    const S = this.G.S, P = Pol.ensure(S); let b = document.querySelector('#civic');
    if (!b) { b = document.createElement('button'); b.id = 'civic'; b.dataset.a = 'civic'; b.style.cssText = 'pointer-events:auto;display:block;margin:8px auto 0;background:var(--panel);font:600 14px var(--cond);padding:9px 14px;border-radius:6px;text-shadow:none;max-width:70vw;border-left:3px solid var(--lamp)'; document.querySelector('#top').append(b); }
    const t = P.prop && !P.auto ? 'A law proposal is waiting for you' : Pol.campaign(S) ? (S.day === P.next ? 'Polling day' : 'Campaign week') : '';
    if (b._t !== t) { b._t = t; b.textContent = t; b.hidden = !t; }
  };
}
