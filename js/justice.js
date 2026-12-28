// Crime, arrest, court and prison. Everything a person goes through after doing something wrong.
// S.jus: { cases: [{ p, kind, vic, ev, st: 'held'|'bail'|'remand', at (when it next moves), day (court day), room: [who attends] }], stats }
// p.case = 1 while somebody has a case open; p.jail = days left inside (other files read it).
import { DAY, clamp, chance, range, irange, pick, dowOf } from './util.js';
import { places, flatInfo, LOCALE } from './world.js';
import { LOCAL } from './country.js';
import { remember, ageOf, name } from './people.js';
import * as Sim from './sim.js';
import * as Svc from './services.js';
import * as Life from './life.js';

const store = S => S.jus ||= { cases: [], stats: { arrests: 0, released: 0, guilty: 0, cleared: 0, jailed: 0, dropped: 0 } };
const get = (S, p) => S.jus?.cases.find(c => c.p === p.id);

// ---- crime and punishment
export function crime(S, p, kind, victim) {
  const L = S.laws, calls = S.svc?.calls;
  if (calls && (calls.army || calls.curfew) && p.d === LOCAL && chance(.4)) return; // too many uniforms about to risk it
  Life.wronged(S, p, kind, victim);
  report(S, p, kind, victim); S.crimes = (S.crimes || 0) + 1; if (Svc.onCrime(S, p, kind, victim)) return;
  // nobody to send, or too far away to see: settled quickly
  const caught = chance(clamp((kind === 'assault' ? .6 : .32) * (L.police / 100) + .04, 0, .95)) && Sim.isOpen(S, 'police');
  if (!caught) return gotAway(S, p, kind);
  p.rec++; if (L.sentence === 0) { remember(S, p, `Caught for ${kind}. Community service, orange vest and all.`, -10); p.money -= 60; } else { const d = kind === 'curfew breaking' ? 0 : L.sentence === 2 ? irange(6, 20) : kind === 'assault' ? irange(3, 9) : p.rec > 1 ? irange(2, 6) : 0; p.money -= 120; if (d) { p.jail = d; remember(S, p, `Sentenced to ${d} days for ${kind}.`, -24); Sim.news(S, `${name(p)} was jailed for ${d} days for ${kind}.`, 'crime', p.id); if (p.job && chance(.7)) { p.job = null; } Sim.replan(S, p); return; } remember(S, p, `Fined for ${kind}.`, -9); }
  if (kind !== 'curfew breaking') Sim.news(S, `${name(p)} was caught for ${kind}.`, 'crime', p.id);
}
function report(S, p, kind, v) { // what the town hears about, whoever did it and whether or not anybody is caught
  if (p.d !== LOCAL || kind === 'assault' && !v || !chance({ burglary: .9, assault: .7, vandalism: .8, shoplifting: .35 }[kind] || 0)) return; const b = v?.flat >= 0 ? flatInfo(v.flat).b.name : LOCALE.name, shop = places[pick(['shop', 'cafe', 'pub', 'cinema'])].name;
  Sim.news(S, { burglary: `A flat in ${b} was burgled. Nobody saw a thing.`, assault: v ? `${name(v)} was attacked${places[p.at] ? ' at ' + places[p.at].name : ''}.` : '', vandalism: `Windows smashed at ${shop}.`, shoplifting: `Shoplifters at ${places.shop.name} again.` }[kind] || '', 'crime', null, 0);
}
export function gotAway(S, p, kind) { if (kind !== 'assault') remember(S, p, `Got away with ${kind}. Heart still pounding.`, p.tr.kind > .5 ? -7 : 4); }
export function tempt(S, p) {
  const a = ageOf(p, S.day); if (a < 14 || p.jail || p.case || p.ward || S.dis?.phase === 'after') return; const x = .00035 * (S.country.crime / 62) * (1 + (p.money < 0 ? 5 : p.money < 100 ? 2 : 0)) * (1.6 - p.tr.kind) * (1.6 - p.tr.disc) * (1 + p.rec * .6);
  if (chance(x)) { const k = pick(['shoplifting', 'burglary', 'vandalism', 'shoplifting']); let v = null; if (k === 'burglary') { const q = pick(S.people); if (q.alive && q !== p && q.flat >= 0 && ageOf(q, S.day) > 17) { v = q; const s = irange(60, 400); p.money += s; v.money -= s; remember(S, v, 'Came home to a broken door and empty drawers.', -20); } } else p.money += 25; soon(S, p, k, v); }
  if (S.laws.drugs === 0 && a > 17 && a < 45 && chance(.0005 * S.laws.police / 100 * (1.4 - p.tr.disc))) soon(S, p, 'drug possession');
}
// tempt runs at midnight; the deed itself happens some time in the day that follows
function soon(S, p, kind, v) {
  if (p.d !== LOCAL) return crime(S, p, kind, v);
  (store(S).later ||= []).push({ t: S.t + range(kind === 'burglary' ? 30 : 480, kind === 'burglary' ? 1400 : 1320), p: p.id, kind, vic: v?.id || 0 });
}

// ---- arrest
const EVIDENCE = { assault: .85, burglary: .55, shoplifting: .65, vandalism: .5, 'illegal protest': .5, 'curfew breaking': .8, 'drug possession': .8, 'drug dealing': .8, disorder: .75 };
export function attend(S, inc, p) { // the police are there: true if they take this person with them
  if (!p || !p.alive || p.d !== LOCAL || p.jail || p.case || p.duty || p.ward || p.trapped || p.at === 'away') return false;
  const kind = inc.sub === 'pub' ? 'disorder' : inc.sub || 'disorder', L = S.laws, calls = S.svc?.calls || {};
  const slow = clamp(1.3 - (S.t - inc.t) / 60, .45, 1.2), push = calls.emergency || calls.army ? 1.2 : 1;
  const odds = clamp((EVIDENCE[kind] || .6) * (L.police / 100) * slow * (.6 + inc.ev * .7) * push + .03, 0, .95);
  const vic = S.byId.get(inc.vic);
  if (vic?.alive) remember(S, vic, 'The police came round and took it all down.', 5);
  if (!chance(odds)) { gotAway(S, p, kind); return false; }
  if (kind === 'curfew breaking') { p.money -= 60; store(S).stats.arrests++; remember(S, p, 'Stopped after curfew. Fined on the pavement.', -11); return false; }
  return arrest(S, p, kind, inc.vic, inc.ev);
}
function arrest(S, p, kind, vic = 0, ev = Math.random()) {
  const J = store(S); J.stats.arrests++; p.case = 1;
  J.cases.push({ p: p.id, kind, vic, ev, st: 'held', at: S.t + range(150, 600), day: 0, room: [] });
  remember(S, p, `Arrested for ${kind}. The back of a police car smells of wet coats.`, -18);
  return true;
}
export function arrestNow(S, p, kind) { return !p.case && !p.jail && !p.duty && !p.ward && arrest(S, p, kind); }
export function book(S, p) { // arrived at the station
  p.duty = 0; if (!get(S, p)) return Svc.release(S, p);
  Sim.finishAct(S, p); Sim.leave(p); Sim.enter(p, 'police'); p.act = 'held'; p.since = S.t; p.leg = null; p.legs = []; Sim.replan(S, p);
}
function walkOut(S, c, p) { // out of the cell, or out of court, and back to life
  p.case = 0; store(S).cases.splice(store(S).cases.indexOf(c), 1); if (p.duty) return; Sim.replan(S, p);
}
const SERIOUS = ['burglary', 'assault', 'drug dealing'];
const lapsed = (S, kind) => kind === 'illegal protest' && S.laws.protest || (kind === 'drug possession' || kind === 'drug dealing') && S.laws.drugs > 0;
function charge(S, c, p) {
  const J = store(S), L = S.laws;
  if (lapsed(S, c.kind) || chance(clamp(.32 - c.ev * .35, .04, .3))) { J.stats.released++; remember(S, p, 'Let go without charge. Nobody said sorry.', -3); return walkOut(S, c, p); }
  const load = J.cases.length, courts = L.courts ?? 100;
  let day = S.day + clamp(Math.round((2 + load * .25) * 100 / Math.max(8, courts)), 2, 40); while (dowOf(day) > 4) day++;
  c.day = day; c.at = day * DAY + 660;
  c.st = SERIOUS.includes(c.kind) && (p.rec > 1 || L.sentence === 2) ? 'remand' : 'bail';
  const vic = S.byId.get(c.vic), kin = [p.partner, ...p.par].map(i => S.byId.get(i)).find(q => q?.alive && q.d === LOCAL);
  c.room = [p.id, ...(vic?.alive && chance(.7) ? [vic.id] : []), ...(kin && chance(.6) ? [kin.id] : [])];
  Sim.news(S, `${name(p)} was charged with ${c.kind}.`, 'crime', p.id);
  remember(S, p, c.st === 'remand' ? 'Charged, and no bail. Straight to prison to wait.' : `Charged and bailed. Court in ${day - S.day} days.`, c.st === 'remand' ? -22 : -10);
  if (c.st === 'remand') { if (p.job && chance(.4)) p.job = null; if (!p.duty && !Svc.prisonRun(S, p)) jailed(S, p); }
  else Sim.replan(S, p);
}
export function jailed(S, p) { // through the prison gates
  p.duty = 0; Sim.finishAct(S, p); Sim.leave(p); Sim.enter(p, 'prison'); p.act = 'jail'; p.since = S.t; p.leg = null; p.legs = []; Sim.replan(S, p);
}

// ---- court
function verdict(S, c, p) {
  const J = store(S), L = S.laws;
  if (!Sim.isOpen(S, 'court')) { c.day += 3; while (dowOf(c.day) > 4) c.day++; c.at = c.day * DAY + 660; return; }
  const vic = S.byId.get(c.vic), kin = c.room.map(i => S.byId.get(i)).filter(q => q?.alive && q !== p && q !== vic);
  if (lapsed(S, c.kind)) { J.stats.dropped++; remember(S, p, 'The law changed. The case was thrown out.', 14); return walkOut(S, c, p); }
  if (!chance(clamp(.42 + c.ev * .55, .3, .92))) {
    J.stats.cleared++; remember(S, p, 'Not guilty. My knees nearly went.', 20); Sim.news(S, `${name(p)} was found not guilty of ${c.kind}.`, 'crime', p.id);
    if (vic?.alive) remember(S, vic, `They let ${p.fn} walk. I saw it happen.`, -16, p.id);
    for (const q of kin) remember(S, q, `${p.fn} was cleared. Thank goodness.`, 14, p.id);
    return walkOut(S, c, p);
  }
  J.stats.guilty++; p.rec++;
  const harsh = L.sentence, k = c.kind;
  const days = !harsh ? 0 : harsh === 2 ? irange(6, 20) : k === 'drug dealing' ? irange(5, 14) : k === 'assault' ? irange(3, 9) : p.rec > 1 ? irange(2, 6) : 0;
  if (vic?.alive) remember(S, vic, days ? `${p.fn} got ${days} days. I can sleep.` : `${p.fn} got off lightly.`, days ? 9 : -6, p.id);
  for (const q of kin) remember(S, q, days ? `Watched them take ${p.fn} down the stairs.` : `${p.fn} stood up in court. I kept my eyes on the floor.`, days ? -20 : -6, p.id);
  if (!days) {
    p.money -= harsh ? 120 : 60; remember(S, p, harsh ? `Fined for ${k}.` : `Community service for ${k}, orange vest and all.`, -10);
    Sim.news(S, `${name(p)} was ${harsh ? 'fined' : 'given community service'} for ${k}.`, 'crime', p.id); return walkOut(S, c, p);
  }
  J.stats.jailed++; p.jail = days; p.jailDay = S.day; if (p.job && chance(.7)) p.job = null;
  remember(S, p, `Sentenced to ${days} days for ${k}.`, -24); Sim.news(S, `${name(p)} was jailed for ${days} days for ${k}.`, 'crime', p.id);
  p.case = 0; J.cases.splice(J.cases.indexOf(c), 1);
  if (!p.duty && !Svc.prisonRun(S, p)) jailed(S, p);
}

// ---- hooks
export function next(S) {
  let m = Infinity; const J = S.jus; if (!J) return m;
  for (const c of J.cases) if (c.at < m) m = c.at;
  for (const d of J.later || []) if (d.t < m) m = d.t;
  return m;
}
export function tick(S) {
  const J = S.jus; if (!J) return; const now = S.t + 1e-6;
  if (J.later?.some(d => d.t <= now)) {
    const due = J.later.filter(d => d.t <= now); J.later = J.later.filter(d => d.t > now);
    for (const d of due) { const p = S.byId.get(d.p); if (p?.alive && p.d === LOCAL && !p.jail && !p.case && !p.ward && !p.duty && !p.trapped && p.at !== 'away') crime(S, p, d.kind, S.byId.get(d.vic)); }
  }
  for (const c of [...J.cases]) if (c.at <= now) {
    const p = S.byId.get(c.p);
    if (!p || !p.alive || p.d !== LOCAL) { J.cases.splice(J.cases.indexOf(c), 1); if (p) p.case = 0; continue; }
    if (p.duty || p.trapped || S.dis && S.dis.phase !== 'after') { c.at = S.t + 240; continue; }
    if (c.st === 'held') charge(S, c, p); else verdict(S, c, p);
  }
}
export function daily(S) { // a record makes it harder to be taken on
  for (const p of S.people) if (p.alive && p.rec && p.job && p.job.since === S.day && p.vetted !== S.day) {
    p.vetted = S.day; if (chance(Math.min(.6, p.rec * .18))) { p.job = null; remember(S, p, 'They looked up my record and took the offer back.', -16); }
  }
}
export function plan(S, p, day, add, H) { // true if justice decides this person's day
  if (p.jail) {
    if (p.jailDay !== day) { p.jailDay = day; if (--p.jail <= 0) { p.jail = 0; add(600, 'home', H); add(1350, 'sleep', H); remember(S, p, 'Released. The air smells of rain and diesel.', 9); return true; } }
    add(240, 'jail', 'prison'); return true;
  }
  const J = S.jus; if (!J?.cases.length || p.d !== LOCAL) return false;
  const c = p.case && get(S, p), now = S.t - day * DAY;
  if (c) {
    if (c.st === 'held') { add(Math.max(240, now), 'held', 'police'); return true; }
    if (c.st === 'remand') add(240, 'jail', 'prison');
    if (c.day === day) { if (c.st === 'bail') { add(420, 'home', H); add(1350, 'sleep', H); add(780, 'home', H); } else add(780, 'jail', 'prison'); add(540, 'court', 'court'); return true; }
    return c.st === 'remand';
  }
  if (J.cases.some(c => c.day === day && c.room.includes(p.id))) { add(420, 'wake', H); add(545, 'court', 'court'); add(750, 'home', H); add(1350, 'sleep', H); return true; }
  if (p.job?.b === 'court' && J.cases.some(c => c.day === day)) { add(450, 'wake', H); add(520, 'work', 'court'); add(1020, 'home', H); add(1350, 'sleep', H); return true; }
  return false;
}
export function leaveTown(S) { const J = store(S); J.stats.dropped += J.cases.length; J.cases = []; J.later = []; }
