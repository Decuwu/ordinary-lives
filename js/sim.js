// The living simulation. Everything is event driven: a person only costs time when they start or finish doing something.
import { DAY, YEAR, clamp, lerp, chance, range, irange, pick, gauss, weighted, dowOf, minOf, dayOf, daylight, money, hash, rnd } from './util.js';
import { places, buildings, flatInfo, walkPath, drivePath, along, spots, doorPts, NEXITS, FLATS, LOCALE, TOWN, detour } from './world.js';
import { newCountry, stepCountry, LOCAL, DISTRICTS, total, thanks } from './country.js';
import { defaults, curfewStart, support, LAW, show } from './laws.js';
import { newPerson, household, populate, giveJob, remember, bond, both, ageOf, name, SKILLS, EMPLOY, posts } from './people.js';
import { feat } from './text.js';
import * as Dis from './disaster.js';
import * as Pol from './politics.js'; import * as Sport from './sport.js';
import * as Svc from './services.js'; import * as Works from './works.js'; import * as Jus from './justice.js'; import { crime, tempt } from './justice.js';
import * as Life from './life.js'; import * as Mind from './minding.js'; import * as Nation from './nation.js';
import { fold, unfold, tidy } from './fold.js'; import { SPEEDS, DEFAULT_SPEED } from './time.js';
export { crime };

// Pace follows the chosen speed of time (see time.js), so the streets look alive whether a second is a second or ten minutes.
export const PACE = { walk: SPEEDS[DEFAULT_SPEED].walk, car: SPEEDS[DEFAULT_SPEED].car, coarse: 0 };
export function setPace(S, sp) { // sp: an entry of SPEEDS. People already on their way keep their place and change pace.
  if (!sp.rate || sp.walk === PACE.walk && sp.car === PACE.car && !!sp.coarse === !!PACE.coarse) return; const kw = sp.walk / PACE.walk, kc = sp.car / PACE.car;
  for (const p of S.people) if (p.alive) {
    if (p.at === 'street' && p.loop) { p.s0 = strollAt(p, S.t); p.st = S.t; } for (const l of p.legs) if (l.v) l.v *= l.k === 'drive' ? kc : kw;
    const l = p.leg; if (l && l.v) { const k = l.k === 'drive' ? kc : kw, f = clamp((S.t - l.t0) / (l.t1 - l.t0)), d = (l.t1 - l.t0) / k; l.v *= k; l.t0 = S.t - f * d; l.t1 = l.t0 + d; wakeAt(p, l.t1); }
  }
  PACE.walk = sp.walk; PACE.car = sp.car; PACE.coarse = sp.coarse ? 1 : 0;
}
// ---- strolls: a loop past three doors, walked round and round until it is time to go in
const LEGPACE = { run: 2.1, dog: .85 }, strollV = p => PACE.walk * (p.goal?.pv || LEGPACE[p.act] || .9 + hash(p.id) * .2);
const strollAt = (p, t) => (p.s0 || 0) + Math.max(0, t - (p.st ?? p.since)) * strollV(p);
function onLoop(L, s) { const P = [walkPath(L[0], L[1]), walkPath(L[1], L[2]), walkPath(L[2], L[0])]; s %= P[0].len + P[1].len + P[2].len; let j = 0; while (j < 2 && s > P[j].len) s -= P[j++].len; return { P: P[j], s, j }; }
export function loopFrom(S, d) { // three doors worth walking past
  const a = doorPts[d], near = []; for (let k = 0; k < 14 && near.length < 2; k++) { const i = Math.floor(Math.random() * doorPts.length), b = doorPts[i], m = Math.hypot(a.x - b.x, a.z - b.z); if (i !== d && !near.includes(i) && m > 30 && m < 170 && !places.edge.doors.includes(i)) near.push(i); } return near.length < 2 ? null : [d, ...near];
}
export const isOpen = (S, id) => S.bld[places[id].b].hp > 40 && !Life.shut(S, id);
export const home = p => p.flat >= 0 ? 'f' + p.flat : null;
export function refuge(S) { for (const id of ['school', 'hall', 'cinema', 'shop']) if (isOpen(S, id)) return id; return LOCALE.camp; }
export const homeAt = (S, p) => p.d !== LOCAL ? 'far' : home(p) || refuge(S);

// ---- event queue (binary heap of [time, person id, version])
const heap = [];
function push(e) { let i = heap.push(e) - 1; while (i > 0) { const j = (i - 1) >> 1; if (heap[j][0] <= heap[i][0]) break;[heap[j], heap[i]] = [heap[i], heap[j]]; i = j; } }
function pop() { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (; ;) { let a = 2 * i + 1; if (a >= heap.length) break; if (a + 1 < heap.length && heap[a + 1][0] < heap[a][0]) a++; if (heap[i][0] <= heap[a][0]) break;[heap[a], heap[i]] = [heap[i], heap[a]]; i = a; } } return r; }
const wakeAt = (p, t) => { p.next = t; push([t, p.id, ++p.ver]); };

// ---- who is where
export const occ = new Map();
const enter = (p, at) => { p.at = at; if (!at) return; if (!occ.has(at)) occ.set(at, new Set()); occ.get(at).add(p.id); };
const leave = p => { if (p.at) occ.get(p.at)?.delete(p.id); };
export const present = (S, at) => [...(occ.get(at) || [])].map(i => S.byId.get(i));
const isDoor = at => at[0] === 'd' && at[1] === ':'; // 'd:12' = standing about outside door 12
const doorOf = (S, p, at) => isDoor(at) ? +at.slice(2) : at === 'street' ? (p.loop || [places.edge.doors[0]])[0] : at[0] === 'f' && /\d/.test(at[1]) ? flatInfo(+at.slice(1)).door : places[at] ? places[at].doors[0] : places.edge.doors[0];

export function news(S, text, kind = 'local', who = null, big = 0, loc = null) { // loc: a place id or [x, z], so the player can jump to the scene
  if (typeof loc === 'string') loc = places[loc] ? [places[loc].x, places[loc].z] : null; if (!loc && who) loc = whereIs(S, S.byId.get(who)); const n = { t: Math.round(S.t), text, kind, who, big }; if (loc) { n.loc = [Math.round(loc[0]), Math.round(loc[1])]; n.d = LOCAL; } S.news.unshift(n); if (S.news.length > 140) S.news.pop(); S.fresh = (S.fresh || 0) + 1; }

export function whereIs(S, p) { // [x, z] of somebody in this town, indoors or out
  if (!p || p.d !== LOCAL || !p.at && !p.leg) return null; const o = [0, 0, 0]; if (p.alive && posOf(S, p, S.t, o)) return [o[0], o[1]]; if (!p.at || p.at === 'away' || p.at === 'far') return null; const b = p.at[0] === 'f' && /\d/.test(p.at[1]) ? flatInfo(+p.at.slice(1)).b : places[p.at]; return b ? [b.x, b.z] : null;
}
export function ready3(S) { // batch 3 state, filled in for saves made before it existed
  while (S.bld.length < buildings.length) S.bld.push({ hp: 100 }); S.units ||= []; S.incidents ||= []; S.sites ||= []; S.nextInc ||= 1;
  if (!S.staffed) S.staffed = {}; if (!S.staffed[LOCAL]) { S.staffed[LOCAL] = 1; for (const b of ['brigade', 'hospital', 'court', 'barracks', 'prison']) for (const [title, wage, n] of EMPLOY[b].jobs) { let k = S.people.filter(p => p.alive && p.job && p.job.b === b && p.job.title === title && p.d === LOCAL).length; for (const p of S.people) { if (k >= n) break; if (!p.alive || p.d !== LOCAL || !p.job || p.job.b !== 'away' || wage > 33 && ageOf(p, S.day) < 32 || Math.abs(p.job.wage - wage) > 6 && wage < 40) continue; p.job = { title, b, wage, emp: places[b].name, lvl: 0, perf: 60, since: S.day, shift: EMPLOY[b].shift, rota: EMPLOY[b].rota ? 1 : 0 }; k++; } } }
  Svc.ready(S); Works.ready(S); Life.deeds(S); if (!S.pubs) S.pubs = {}; if (!S.pubs[LOCAL]) { S.pubs[LOCAL] = 1; for (const b of ['pub', 'cafe', 'cinema', 'shop', 'clinic', 'school']) for (const [title, wage, n] of EMPLOY[b].jobs) { let k = S.people.filter(p => p.alive && p.job?.b === b && p.job.title === title && p.d === LOCAL).length; for (const p of S.people) { if (k >= n) break; if (!p.alive || p.d !== LOCAL || p.job?.b !== 'away' || wage > 33 && ageOf(p, S.day) < 32 || Math.abs(p.job.wage - wage) > 4 && wage < 40 || b === 'pub' && ageOf(p, S.day) < 19 || (b === 'pub' || b === 'cinema') && p.kids.some(i => { const c = S.byId.get(i); return c && ageOf(c, S.day) < 9; })) continue; p.job = { title, b, wage, emp: places[b].name, lvl: 0, perf: 60, since: S.day - irange(10, 300), shift: EMPLOY[b].shift, rota: EMPLOY[b].rota ? 1 : 0 }; k++; } } }
}
export function newGame() {
  const S = { v: 1, day: 63, t: 63 * DAY + 240, laws: defaults(), lawLog: [], country: newCountry(), people: [], byId: new Map(), nextId: 1, hh: {}, bld: buildings.map(() => ({ hp: 100 })), news: [], util: { power: 1, grid: 1, food: 1 }, dis: null, scars: [], weather: { k: 'clear', temp: 11, until: 64 * DAY + 200 }, snow: 0, season: null, faved: [], count: { born: 0, died: 0, wed: 0 } };
  season(S); populate(S); Mind.index(S); expecting(S); assignCars(S); boot(S); ready3(S);
  for (const p of S.people) { enter(p, p.at); makePlan(S, p); }
  step(S, 13 * 60 + 25); S.news = []; S.here = TOWN; news(S, 'A quiet evening in ' + LOCALE.name + '. Everyone is on their way home.', 'local'); return S;
}
function expecting(S) { // some families are already waiting for a baby when you arrive
  for (const p of S.people) { const q = p.partner && S.byId.get(p.partner), a = ageOf(p, S.day); if (p.sex === 'f' && q?.sex === 'm' && a > 20 && a < 41 && p.kids.length < 3 && chance(.13)) { p.preg = irange(2, 61); for (const x of [p, q]) remember(S, x, 'We’re having a baby.', 20, 0, S.t - p.preg * DAY * .8); } }
}
export function boot(S) { heap.length = 0; occ.clear(); }
export function revive(S) { // after loading a save
  Pol.upgrade(S);
  boot(S); S.byId = new Map(S.people.map(p => [p.id, p]));
  for (const p of S.people) if (p.alive) { if (p.at) enter(p, p.at); wakeAt(p, p.next || S.t); } if (!S.arriving) ready3(S); Mind.index(S); for (const d in S.towns || {}) if (+d !== LOCAL) fold(S, +d); return S;
}
export function assignCars(S) {
  const used = new Set(S.people.filter(p => p.car >= 0 && p.alive).map(p => p.car));
  for (const p of S.people) if (p.alive && p.d === LOCAL && p.car < 0 && p.flat >= 0 && p.job && p.money > 1500 && ageOf(p, S.day) > 18 && (p.partner ? !(S.byId.get(p.partner)?.car >= 0) : true) && chance(.6)) {
    const d = doorPts[flatInfo(p.flat).door]; let b = -1, m = 65; spots.forEach((s, i) => { if (used.has(i)) return; const q = Math.hypot(s.x - d.x, s.z - d.z) + (s.lane !== d.lane ? 40 : 0); if (q < m) { m = q; b = i; } });
    if (b >= 0) { used.add(b); p.car = b; p.carCol = irange(0, 9); }
  }
}
export function season(S) {
  S.sun = daylight(S.day); const { s } = S.sun, doy = S.day % YEAR, k = Math.cos((doy - 45) / YEAR * Math.PI * 2);
  S.season = { cold: clamp(-k * 1.15, 0, 1), warm: clamp(k, 0, 1), base: 9 + k * 11, s, doy, name: ['Winter', 'Winter', 'Spring', 'Spring', 'Spring', 'Summer', 'Summer', 'Summer', 'Autumn', 'Autumn', 'Autumn', 'Winter'][Math.floor(doy / 7)] };
}

// ---- movement
function setLegs(S, p, item) {
  const from = p.at, to = item.place, legs = []; const walkMul = p.hurt > 40 ? .45 : ageOf(p, S.day) > 70 ? .7 : ageOf(p, S.day) < 10 || item.slow ? .85 : 1, gait = item.with || p.id;
  const walk = (a, b) => { if (a !== b) legs.push({ k: 'walk', a, b, P: detour(a, b), v: PACE.walk * walkMul * (S.dis && S.dis.phase === 'impact' ? 1.9 : 1) * (.9 + hash(gait) * .2) }); };
  const canDrive = p.car >= 0 && S.laws.cars && !p.rules.nodrive && p.flat >= 0;
  const speed = () => (9 + S.laws.speed * .32) * PACE.car, out = to === 'away', back = from === 'away', stop = places.stop.doors[0];
  let d0 = doorOf(S, p, from); if (from === 'street' && p.loop && !out) { const q = onLoop(p.loop, strollAt(p, S.t)); d0 = p.loop[(q.j + 1) % 3]; legs.push({ k: 'walk', a: p.loop[q.j], b: d0, f0: q.s / q.P.len, v: PACE.walk }); }
  if (out && canDrive && from === home(p)) { const e = p.id % NEXITS; legs.push({ k: 'hop', d: doorOf(S, p, from), s: p.car, v: PACE.walk }, { k: 'drive', s: p.car, e, i: 0, v: speed() }); p.driving = 1; }
  else if (out) { walk(doorOf(S, p, from), stop); legs.push({ k: 'wait' }); }
  else if (back && p.driving && p.car >= 0 && p.flat >= 0) { legs.push({ k: 'drive', s: p.car, e: p.id % NEXITS, i: 1, v: speed() }, { k: 'hop', d: flatInfo(p.flat >= 0 ? p.flat : 0).door, s: p.car, v: PACE.walk, r: 1 }); p.driving = 0; if (to !== home(p) && p.flat >= 0) walk(doorOf(S, p, home(p)), doorOf(S, p, to)); }
  else if (back) { p.driving = 0; walk(stop, doorOf(S, p, to)); } else walk(d0, doorOf(S, p, to));
  p.legs = legs; p.goal = item; p.leg = null;
}
function nextLeg(S, p) {
  const l = p.legs.shift(); if (!l) { p.leg = null; arrive(S, p); return; }
  l.t0 = S.t; const len = l.k === 'walk' ? (l.P || walkPath(l.a, l.b)).len * (1 - (l.f0 || 0)) : l.k === 'drive' ? drivePath(l.s, l.e, l.i).len : l.k === 'hop' ? Math.hypot(doorPts[l.d].x - spots[l.s].x, doorPts[l.d].z - spots[l.s].z) : 0;
  l.t1 = l.k === 'wait' ? Math.floor(S.t / 20 + 1) * 20 + range(0, 1.2) : S.t + Math.max(.02, len / l.v); p.leg = l; wakeAt(p, l.t1);
}
const tmp = [0, 0, 0];
export function posOf(S, p, t, o) { // 0 = not visible, 1 walking, 2 driving, 3 standing outdoors
  if (p.duty) { const k = Svc.pos(S, p, t, o); if (k >= 0) return k; }
  const l = p.leg;
  if (l) {
    const f = clamp((t - l.t0) / (l.t1 - l.t0));
    if (l.k === 'walk') { const P = l.P || walkPath(l.a, l.b), g = l.f0 || 0; along(P, (g + f * (1 - g)) * P.len, o); const s = ((p.id % 7) - 3) * .28; o[0] += Math.cos(o[2]) * s; o[1] -= Math.sin(o[2]) * s; return 1; }
    if (l.k === 'drive') { const P = drivePath(l.s, l.e, l.i); along(P, f * P.len, o); return 2; }
    if (l.k === 'hop') { const g = l.r ? 1 - f : f, a = doorPts[l.d], b = spots[l.s]; o[0] = lerp(a.x, b.x, g); o[1] = lerp(a.z, b.z, g); o[2] = Math.atan2(b.x - a.x, b.z - a.z) + (l.r ? Math.PI : 0); return 1; }
    const s = places.stop; o[0] = s.x + (hash(p.id, 3) - .5) * s.w; o[1] = s.z + (hash(p.id, 4) - .5) * s.w * .25; o[2] = 0; return 3;
  }
  if (p.at === 'street' && p.loop) { const q = onLoop(p.loop, strollAt(p, t)); along(q.P, q.s, o); const s = ((p.id % 7) - 3) * .28; o[0] += Math.cos(o[2]) * s; o[1] -= Math.sin(o[2]) * s; return 1; }
  if (p.at && isDoor(p.at)) { // outside a door: smoking, talking to a neighbour, or children playing out
    const D = doorPts[+p.at.slice(2)] || doorPts[0], play = p.act === 'playout', w = t * .5 + p.id, u = (hash(p.id, 21) - .5) * (play ? 16 : 5) + (play ? Math.sin(w * .8) * 4 : 0), v = 1.2 + hash(p.id, 22) * (play ? 4 : 1.8) + (play ? 1 + Math.cos(w * .6) * 1.5 : 0); if (D.lane === 'z') { o[0] = D.x + u; o[1] = D.z + v; } else { o[0] = D.x + v; o[1] = D.z + u; } o[2] = play ? Math.atan2(Math.cos(w * .8), -Math.sin(w * .6)) : hash(p.id, 23) * 6.28; return play ? 1 : 3;
  }
  const pl = places[p.at]; if (!pl) return 0;
  if (p.act === 'dig' || p.act === 'rebuild' || p.act === 'search' || p.act === 'trapped') { if (p.act === 'trapped') return 0; const a = hash(p.id, 8) * 6.28, r = .5 + hash(p.id, 9) * .1; o[0] = pl.x + Math.cos(a) * (pl.w * r + 2.5); o[1] = pl.z + Math.sin(a) * (pl.d * r + 2.5); o[2] = Math.atan2(pl.x - o[0], pl.z - o[1]); return 3; }
  if (!pl.out) return 0;
  o[0] = pl.x + (hash(p.id, S.day) - .5) * pl.w; o[1] = pl.z + (hash(p.id, S.day + 7) - .5) * pl.d; o[2] = hash(p.id, 5) * 6.28;
  if (p.act === 'football' || p.act === 'play') { const w = t * (p.act === 'play' ? .5 : .35) + p.id; o[0] = clamp(o[0] + Math.sin(w * .9) * 7, pl.x - pl.w / 2, pl.x + pl.w / 2); const v = Math.cos(w * .7) * 5; o[1] = clamp(o[1] + v, pl.z - pl.d / 2, pl.z + pl.d / 2); o[2] = Math.atan2(Math.cos(w * .9), -Math.sin(w * .7)); return 1; }
  if (p.act === 'park') { const w = t * .035 + p.id; o[0] = pl.x + Math.cos(w) * pl.w * (.2 + hash(p.id, 2) * .28); o[1] = pl.z + Math.sin(w) * pl.d * (.2 + hash(p.id, 2) * .28); o[2] = Math.atan2(-Math.sin(w) * pl.w, Math.cos(w) * pl.d); return 1; }
  return 3;
}

// ---- needs: what an activity does per hour
const FX = { sleep: [11, -2.2, 0, 1], home: [-2, -3.5, 1.4, 4], wake: [-1, 8, 1, 0], tv: [-1.5, -3.5, .5, 9], cook: [-2, 30, 3, 4], eat: [-1, 45, 5, 4], work: [-6.5, -4.5, 2, -2.6], school: [-5, -4.5, 5, -1.5], shop: [-5, -3, 3, 1], pub: [-5, 4, 17, 17], cafe: [0, 24, 13, 9], cinema: [-2, 5, 6, 24], park: [-3, -5, 6, 12], football: [-12, -9, 13, 22], play: [-9, -8, 17, 26], visit: [-2, 7, 19, 12], study: [-5, -4, -1, -3], clinic: [2, 2, 1, -5], protest: [-5, -5, 13, 6], hobby: [-3, -4, 1, 17], jobhunt: [-4, -4, 1, -5], jail: [1, 3, -1, -4], babysit: [-4, -3, 6, 4], shelter: [2, -3.5, 6, -4], camp: [1, -3, 7, -3], evac: [1, 0, 5, -2], dig: [-9, -7, 8, -3], search: [-8, -6, 0, -8], queue: [-3, 14, 5, -3], scavenge: [-6, 10, 0, -3], tend: [-6, -4, 9, 0], trapped: [-3, -4, -7, -9], loot: [-4, 16, 0, 2], rebuild: [-8, -5, 9, 2], stroll: [-3, -4, 3, 9], dog: [-3, -4, 4, 9], run: [-10, -8, 1, 13], smoke: [1, -2, 5, 6], natter: [-1, -2, 14, 8], playout: [-7, -7, 15, 20], nursery: [-5, 2, 12, 12], club: [-4, 1, 10, 9], along: [-3, -3, 9, 8], playground: [-4, -4, 9, 6], drop: [-2, -2, 3, 0], pickup: [-2, -2, 6, 2] };
const PRICE = { pub: 16, cafe: 7, cinema: 13 };
function finishAct(S, p) { // apply the effects of whatever they were doing
  Pol.voted(S, p);
  const h = Math.min(14, (S.t - p.since) / 60), n = p.need, f = FX[p.act] || Life.ACTFX[p.act] || FX.home; p.since = S.t; if (h <= 0) return; if ((p.act === 'work' || p.act === 'school' || p.act === 'nursery') && h > 3 || p.act === 'club' && h > 1) n.food = Math.min(100, n.food + 36);
  n.energy = clamp(n.energy + f[0] * h, 0, 100); n.food = clamp(n.food + f[1] * h, 0, 100); n.social = clamp(n.social + (f[2] - (1.1 + p.tr.out)) * h * .8, 0, 100); n.fun = clamp(n.fun + (f[3] - 1.7) * h * .8, 0, 100);
  if (p.act === 'home' || p.act === 'sleep' || p.act === 'tv') { const k = S.hh[p.flat]; if (n.food < 62 && p.act !== 'sleep' && k && k.food > 0) { k.food -= .25; n.food = 88; } }
  if (S.dis || p.flat < 0) { const fd = S.util.food; if (p.act === 'queue') { n.food = clamp(n.food + 62 * Math.min(1, fd * 1.7), 0, 100); if (p.flat >= 0 && S.hh[p.flat]) S.hh[p.flat].food = Math.min(8, S.hh[p.flat].food + 3 * fd); if (fd < .15 && chance(.4)) remember(S, p, 'Reached the front of the queue. Nothing left.', -9); } else if (p.act === 'evac') n.food = Math.max(n.food, 60); else if (p.act !== 'sleep' && p.act !== 'trapped' && n.food < 50 && (p.at === refuge(S) || S.dis) && h > .3) n.food = clamp(n.food + 14 + 40 * fd, 0, 80); }
  if (p.act === 'shop' && p.flat >= 0) { const s = Math.min(1, S.util.food * 1.3); S.hh[p.flat] = S.hh[p.flat] || { food: 0 }; S.hh[p.flat].food = Math.min(12, S.hh[p.flat].food + 5 * s); if (s < .4 && chance(.4)) remember(S, p, 'Queued for an hour and the shelves were empty.', -8); }
  if (PRICE[p.act]) Life.spend(S, p.act, PRICE[p.act] * S.country.prices * (p.act === 'pub' && !p.rules.dry ? 1 : .5)); Life.finished(S, p, h); if (p.act === 'eat' && p.at === 'cafe') Life.spend(S, 'cafe', 8);
  if (PRICE[p.act]) p.money -= PRICE[p.act] * S.country.prices * (p.act === 'pub' && !p.rules.dry ? 1 : .5);
  const learn = (k, r) => { p.sk[k] = clamp(p.sk[k] + r * h * (1 - p.sk[k] / 105), 0, 100); };
  if (p.act === 'work' && p.job && h > .8) {
    const L = S.laws, w = Math.max(p.job.wage, L.minWage) * (1 + p.job.lvl * .12), wk = w * L.workDays * L.workHours, tax = L.incomeTax / 100 * clamp((wk - 240) / wk, 0, 1);
    Life.wage(S, p.job.b, w * h); p.money += w * h * (1 - tax); p.got = (p.got || 0) + w * h * (1 - tax); p.job.perf = clamp(p.job.perf + (p.tr.disc - .42) * 1.8 + (p.mood - 52) * .035 + (n.energy < 15 ? -2 : .1) + gauss() * 1.1, 0, 100); learn(p.job.wage > 24 ? 'science' : ['Barista', 'Teacher', 'Nurse', 'Call handler'].includes(p.job.title) ? 'people' : 'craft', .06);
    const e = weighted([[S.t < p.ev ? 0 : 1, 0], [.05, 1], [.05, 2], [.02, 3]]);
    if (e === 1) remember(S, p, pick(['A customer screamed at me over nothing.', 'My idea got ignored in front of everyone.', 'Made a stupid mistake and had to stay late.', 'They moved my shift without asking.']), -6); if (e === 2) remember(S, p, pick(['Got told I did a good job today.', 'We laughed so hard at work I couldn’t breathe.', 'Finally fixed the thing that’s been broken for months.', 'Someone brought cake in.']), 6);
    if (e === 3 && p.job.b === 'works' && chance(.35)) { p.hurt = clamp(p.hurt + range(15, 45), 0, 90); remember(S, p, LOCALE.hurt, -13); }
  }
  if (p.act === 'school') { const q = S.laws.edu / 100, late = S.laws.schoolStart < 8 ? .8 : 1; p.edu = clamp(p.edu + h * .012 * (.35 + q * .65) * late * (.6 + p.tr.curious * .5 + p.tr.disc * .4), 0, 100); learn(pick(SKILLS), .1 * (.4 + q * .6)); if (chance(.05)) remember(S, p, ...pick([['Got top marks and Mum put it on the fridge.', 8], ['The teacher shouted at me.', -7], ['Nobody picked me for the team.', -8], ['Learnt how volcanoes work. Told everybody.', 6], ['Swapped lunches and won.', 4]])); }
  if (p.act === 'study') { p.edu = clamp(p.edu + h * .02, 0, 100); learn('science', .14); }
  if (p.act === 'football' || p.act === 'park') { learn('fitness', p.act === 'park' ? .1 : .4); if (p.act === 'football' && chance(.18)) remember(S, p, ...pick([['Scored from the halfway line. The halfway line!', 11], ['We lost and it was my fault.', -6], ['Best game in weeks. Mud everywhere.', 7]])); }
  if (p.act === 'cinema' && chance(.35)) remember(S, p, ...pick([['Cried at the film and pretended it was hay fever.', 7], ['The film was three hours long. Three.', -4], [places.cinema.name + ' still smells of popcorn and dust. I love it.', 8]]));
  if (p.act === 'hobby') { const b = p.hob[0]; learn({ cooking: 'cooking', baking: 'cooking', painting: 'art', guitar: 'art', photography: 'art', knitting: 'craft', gardening: 'craft', running: 'fitness', cycling: 'fitness', football: 'fitness' }[b] || 'science', .4); if (chance(.04)) remember(S, p, `Something clicked with the ${b} today.`, 7); }
  if (p.act === 'run') learn('fitness', .5); if (p.act === 'dog' && chance(.03)) remember(S, p, ...pick([['The dog rolled in something. Bath night.', -3], ['A stranger stopped to stroke the dog. Made my day.', 6], ['The dog stole a sausage off a pavement table.', 8]]));
  if (p.act === 'cook') learn('cooking', .4);
  if (p.act === 'clinic') { const c = S.laws.health / 100 * (S.country.serv ?? 1) * (S.dis?.phase === 'after' ? .6 : 1); if (p.ill) p.ill.d -= 1 + 3 * c; p.hurt = Math.max(0, p.hurt - 14 * c); }
  if (p.act === 'pub' && !p.rules.dry && chance(.05) && n.fun > 60) remember(S, p, ...pick([['Sang on a table at ' + places.pub.name + '. No regrets.', 9], ['Drank too much and said too much.', -9], ['Won the pub quiz by one point.', 10]]));
  if (p.d !== LOCAL && !p.jail) n.food = Math.max(n.food, 58);
  if (p.act === 'tend' && chance(.3)) remember(S, p, 'Held a stranger’s hand until the doctor came.', 7);
}
const slowMood = new WeakMap(); // memories, ties and opinions shift slowly, so they are only added up now and then
function deep(S, p, a) {
  const last = p.mem[p.mem.length - 1], law = S.lawLog[0], c = slowMood.get(p); if (c && S.t >= c.t && S.t - c.t < (PACE.coarse ? 900 : 240) && c.last === last && c.law === law) return c;
  let e = 0; for (const x of p.mem) { const v = Math.abs(x.v), d = (S.t - x.t) / DAY, h = 2 + v * .9; if (d < h * 6) e += x.v * Math.exp(-d / h); }
  let r = 0, k = 0; const R = p.rel; for (const i in R) { const v = R[i]; if (v.k === 'partner') r += v.a * .06; if (v.a > 40) k++; }
  let s = 0; if (a > 14) { const f = feat(S, p); for (const id in S.laws) if (S.laws[id] !== LAW[id].def) s += support(id, f, S.laws[id]); }
  s = thanks(S.country, s); const o = { t: S.t, last, law, e, r: r + Math.min(k, 6), s }; slowMood.set(p, o); return o;
}
export function moodTarget(S, p) {
  const n = p.need, a = ageOf(p, S.day), bad = v => v < 35 ? (35 - v) * .42 : 0; let m = 55 + (p.tr.calm - .5) * 16;
  m += (n.energy + n.food + n.social + n.fun - 240) * .045 - bad(n.energy) - bad(n.food) * 1.2 - bad(n.social) - bad(n.fun) * .7 - (p.ill ? 7 : 0) - p.hurt * .22;
  if (a >= 18) m += p.money < 0 ? -10 : p.money < 200 ? -5 : clamp(Math.log10(p.money / 1500) * 4, -3, 8); if (a >= 18 && !p.job && a < S.laws.pension) m -= 4; if (p.job) m += (p.job.perf - 50) * .06;
  const q = deep(S, p, a); m += clamp(q.e * .5, -45, 26) + q.r - 3; if (a > 14) { m += clamp(q.s * 6, -20, 14); p.app = clamp(50 + q.s * 24 + (p.mood - 55) * .6, 0, 100); }
  if (S.weather.k === 'rain') m -= 1.5; if (S.util.power < .5) m -= 5; if (p.jail) m -= 18; if (a > 4) m += clamp((S.country.living ?? 100) - 100, -70, 0) * .34 - (S.country.homes < 80 && p.flat < 0 ? 4 : 0) + (S.country.mod?.mood || 0); p.raw = m; return clamp(m - (p.hab || 0), 2, 98);
}

// ---- conversation
function talk(S, a, b) {
  if (!a || !b || a === b || !a.alive || !b.alive) return; const A = ageOf(a, S.day), B = ageOf(b, S.day); if (A < 3 || B < 3) return;
  let ra = a.rel[b.id], rb = b.rel[a.id]; const fresh = !ra; if (fresh) { if (Object.keys(a.rel).length > 17) trim(a); if (Object.keys(b.rel).length > 17) trim(b); bond(S, a, b, 'friend', 4, a.act === 'work' ? 'work together' : 'met at ' + (places[a.at]?.name || 'a friend’s place')); bond(S, b, a, 'friend', 4, a.rel[b.id].how); ra = a.rel[b.id]; rb = b.rel[a.id]; } if (!rb) { bond(S, b, a, ra.k, ra.a, ra.how); rb = b.rel[a.id]; }
  ra.d = rb.d = S.day; for (const [p, q] of [[a, b], [b, a]]) if (p.news.dis && !q.news.dis && S.dis) { q.news.dis = 1; Dis.react(S, q); }
  const like = 1 - (Math.abs(a.tr.out - b.tr.out) + Math.abs(a.tr.kind - b.tr.kind) + Math.abs(a.tr.curious - b.tr.curious)) / 1.4 + (a.hob.some(h => b.hob.includes(h)) ? .3 : 0); let d = like * 5 + gauss() * 3 + ((a.mood + b.mood) / 2 - 50) * .05;
  const fam = ra.k === 'family' || ra.k === 'partner', fight = chance(.012 + Math.max(0, 40 - Math.min(a.mood, b.mood)) * .0022 + Math.max(0, .4 - a.tr.kind) * .05 + (ra.a < -20 ? .12 : 0) - (fam ? .004 : 0));
  Pol.chat(S, a, b); Sport.chat(S, a, b); Life.contact(S, a, b);
  if (fight) { d = -range(12, 34); const t = A > 14 && B > 14 && chance(.4) ? pick(S.lawLog.length ? ['about the ' + LAW[S.lawLog[0].id].name.toLowerCase() + ' law'] : ['about politics']) : pick(A < 14 ? ['over whose turn it was', 'over a football', 'about who said what'] : ['about money', 'over something tiny', 'about the washing up', 'about the past', 'about being late again']); remember(S, a, `Had a row with ${b.fn} ${t}.`, fam ? -10 : -7, b.id); remember(S, b, `${a.fn} had a go at me ${t}.`, fam ? -10 : -8, a.id); if (ra.a < -45 && A > 16 && B > 16 && chance(.12)) { const h = chance(.5) ? a : b, o = h === a ? b : a; o.hurt = clamp(o.hurt + range(8, 25), 0, 90); remember(S, o, `${name(h)} hit me.`, -22, h.id); crime(S, h, 'assault', o); } }
  else if (chance(.05 + like * .05) && d > 3) { const s = pick(A < 14 || B < 14 ? [['made up a game with rules nobody else understands', 7], ['shared their crisps', 4], ['told me a secret', 6]] : [['told me a story that had me crying with laughter', 8], ['listened. Really listened', 9], ['lent me a book', 5], ['gave me good advice', 7], [`taught me something about ${b.hob[0]}`, 6]]); remember(S, a, `${b.fn} ${s[0]}.`, s[1], b.id); d += 6; a.sk.people = clamp(a.sk.people + .5, 0, 100); }
  if (chance(.06)) { const k = pick(SKILLS); if (b.sk[k] > a.sk[k] + 20) a.sk[k] += 1; }
  const pk = ra.k === 'partner' && d > 0 ? .12 : 1; ra.a = clamp(ra.a + d * pk * (ra.a > 60 ? .4 : 1), -100, 100); rb.a = clamp(rb.a + (d + gauss() * 2) * pk * (rb.a > 60 ? .4 : 1), -100, 100);
  // romance: single adults of a similar age only, never family or exes
  if (A >= 18 && B >= 18 && !a.partner && !b.partner && !fam && ra.k !== 'ex' && Math.abs(A - B) <= 4 + Math.min(A, B) * .15 && ra.a > 42 && rb.a > 42 && a.gay === b.gay && (a.gay ? a.sex === b.sex : a.sex !== b.sex) && !related(a, b) && chance(.09)) { a.partner = b.id; b.partner = a.id; ra.k = rb.k = 'partner'; ra.a = rb.a = 72; ra.since = rb.since = S.day; remember(S, a, `${b.fn} and I are together now. Together!`, 22, b.id); remember(S, b, `${a.fn} kissed me ${LOCALE.kiss}.`, 22, a.id); news(S, `${name(a)} and ${name(b)} are a couple.`, 'love', a.id); }
}
const related = (a, b) => a.par.includes(b.id) || b.par.includes(a.id) || a.par.some(x => b.par.includes(x));
const trim = p => { let w = null, m = 1e9; for (const i in p.rel) { const r = p.rel[i]; if (r.k !== 'friend') continue; const v = Math.abs(r.a) + r.d * .1; if (v < m) { m = v; w = i; } } if (w) delete p.rel[w]; };
function mingle(S, p) {
  const s = occ.get(p.at); if (!s || s.size < 2) return; const ids = [...s], n = p.act === 'work' || p.act === 'school' ? 2 : p.act === 'pub' || p.act === 'visit' || p.act === 'play' ? 3 : 1;
  for (let i = 0; i < n; i++) { let q = null; for (let k = 0; k < 4; k++) { const c = S.byId.get(pick(ids)); if (c !== p && c && !c.leg) { q = c; if (p.rel[c.id]) break; } } if (q && (p.at[0] !== 'f' || p.act !== 'sleep' && q.act !== 'sleep') && chance(.35 + p.tr.out * .5)) talk(S, p, q); }
}

// ---- planning a day (runs from 04:00 to 04:00)
export function makePlan(S, p) {
  const day = dayOf(S.t - 180), d0 = day * DAY, L = S.laws, a = ageOf(p, S.day), dow = dowOf(day), H = homeAt(S, p), n = p.need, items = [], add = (m, act, place, loop) => items.push(loop ? { t: d0 + m, act, place, loop } : { t: d0 + m, act, place });
  p.day = day; p.plan = items; p.pi = 0; const done = () => { items.sort((x, y) => x.t - y.t); wakeAt(p, items.length ? Math.max(S.t + .05, items[0].t) : S.t + 60); };
  const j = s => (hash(p.id * 7 + s, day) - .5);
  if (Jus.plan(S, p, day, add, H)) return done(); if (p.d === LOCAL && Svc.plan(S, p, day, add, H)) return done();
  if (p.jail) { add(240, 'jail', 'prison'); if (--p.jail <= 0) { p.jail = 0; add(600, 'home', H); add(1350, 'sleep', H); remember(S, p, 'Released. The air smells of rain and diesel.', 9); } return done(); }
  if (S.dis && Dis.plan(S, p, day, add, H)) return done();
  const goIn = Life.goesInIll(S, p), works = p.job && (!p.ill || goIn) && p.hurt < 30 && !Life.dayOff(S, p, day) && (p.job.rota ? (dow * 3 + p.id) % 7 < L.workDays : dow < L.workDays) && (p.job.b === 'away' || p.d !== LOCAL || isOpen(S, p.job.b)) && !(p.job.b === 'shop' && dow === 6 && !L.sunday) && p.preg < 56 && !Mind.off(S, p, day) && !Nation.onStrike(S, p.job.b), mind = Mind.minds(S, p, day);
  const pupil = a >= 5 && a < Math.max(L.schoolLeave, 5) && !p.job && !Life.snowDay(S, day) && !Nation.onStrike(S, 'school'), bedBase = a < 8 ? 1180 : a < 13 ? 1250 : a < 18 ? 1330 : a > 66 ? 1320 : 1375; let bed = bedBase + j(1) * 70, free = 540 + j(2) * 120, wake = (a > 66 ? 400 : 480) + j(3) * 90;
  const cs = curfewStart(L), shopOpen = isOpen(S, 'shop') && (dow !== 6 || L.sunday), stay = p.rules.indoors; let evening = 1050; if (p.job && p.d === LOCAL && Nation.onStrike(S, p.job.b) && dow < 5 && S.laws.protest && chance(.5) && a > 15) { add(560 + j(12) * 60, 'protest', 'square'); add(700 + j(13) * 60, 'home', H); }
  if (a < 5) { add(420 + j(4) * 60, 'home', H); const g = p.par.map(i => S.byId.get(i)).find(q => q && q.alive && !q.jail); if (p.d === LOCAL && !p.ill) { const h = Mind.home(S, p.flat, day), L = h?.how === 'nursery' && S.byId.get(h.lead); if (L?.job && dow < 5 && isOpen(S, 'school')) { items.length = 0; add(Math.min(1200, (S.laws.workStart + L.job.shift + S.laws.workHours) * 60 + 75), 'home', H); } } add(bed, 'sleep', H); return done(); }
  if (p.ill && !(goIn && works) || p.hurt >= 30) { add(wake + 40, 'home', H); if (p.d === LOCAL && isOpen(S, 'clinic') && (p.hurt > 20 || p.ill.d > 2) && chance(.6)) { const t = 600 + range(0, 300); add(t, 'clinic', 'clinic'); add(t + 60, 'home', H); } add(bed - 60, 'sleep', H); return done(); }
  const walkT = b => p.d !== LOCAL ? 25 : b === 'away' ? (p.car >= 0 && L.cars && !p.rules.nodrive ? 32 : 40) : walkPath(doorOf(S, p, H), doorOf(S, p, b)).len / PACE.walk * 1.08;
  if (works) {
    const s0 = (L.workStart + p.job.shift) * 60, st = clamp(s0 + j(6) * 14, 300, 1300), tv = walkT(p.job.b), dur = L.workHours * 60; wake = Math.max(245, st - tv - 55 + j(7) * 20); add(wake, 'wake', H); const round = p.d === LOCAL && p.job.title === 'Postal worker' && p.flat >= 0 && !PACE.coarse && loopFrom(S, flatInfo(p.flat).door); if (round) add(st - 60, 'work', 'street', round); else add(Math.max(250, st - tv), 'work', p.d === LOCAL ? p.job.b : 'far');
    if (p.d === LOCAL && p.job.b !== 'away' && !PACE.coarse && Life.smokes(p) && dur > 200) { const d = 'd:' + places[p.job.b].doors[0]; for (const m of [.3, .7]) { add(st + dur * m, 'smoke', d); add(st + dur * m + 9, 'work', p.job.b); } }
    if (mind?.how === 'nursery' && p.d === LOCAL && isOpen(S, 'school') && !PACE.none) { const w = walkT('school') + 6, i = items.findIndex(x => x.act === 'work'); if (i >= 0) { items[i].t -= 6; add(items[i].t - d0 - w, 'drop', 'school'); } }
    if (p.job.b === 'office' && L.workHours > 5 && isOpen(S, 'cafe') && chance(.16)) { add(st + dur / 2, 'eat', 'cafe'); add(st + dur / 2 + 45, 'work', p.job.b); }
    evening = st + dur; free = evening + (p.job.b === 'away' ? 20 : 0); if (mind?.how === 'nursery' && p.d === LOCAL && isOpen(S, 'school') && evening < 1140) { add(evening, 'pickup', 'school'); add(evening + walkT(p.job.b === 'away' ? 'away' : 'school') + 8, 'home', H); free += 45; } bed = Math.max(bed, Math.min(evening + 100, 1660)); if (wake < 330) bed = Math.min(bed, 1290);
  } else if (pupil && dow < 5 && isOpen(S, 'school')) {
    const st = L.schoolStart * 60; wake = st - walkT('school') - 50; if (!(a < 9 && Mind.home(S, p.flat, day)?.how === 'nursery')) add(wake, 'wake', H); const truant = p.tr.disc < .25 && a > 12 && chance(.12); add(st - walkT('school') - 5 + j(8) * 8, truant ? 'park' : 'school', p.d === LOCAL ? truant ? 'park' : 'school' : 'far'); if (truant) remember(S, p, 'Skipped school. Sat in the park feeling enormous.', 5); evening = st + 385; free = evening; if (a < 9 && p.d === LOCAL) { const h = Mind.home(S, p.flat, day); if (h?.how === 'nursery') { add(evening, 'club', 'school'); add(Math.min(1140, (L.workStart + L.workHours) * 60 + 70), 'home', H); add(bed, 'sleep', H); return done(); } } if (a < 6) { add(evening, 'home', H); add(bed, 'sleep', H); return done(); }
  } else { add(wake, 'wake', H); add(wake + 50, 'home', H); if (!p.job && a < L.pension && a >= Math.max(16, L.schoolLeave)) { const s = 600 + j(9) * 60, stud = a < 23 && p.edu > 48; add(s, stud ? 'study' : 'jobhunt', p.d !== LOCAL ? 'far' : stud ? (chance(.5) ? 'away' : H) : H); add(s + (stud ? 270 : 110), 'home', H); free = s + (stud ? 330 : 130); } }
  if (p.d === LOCAL && p.flat >= 0 && !stay && !PACE.coarse) { // first thing: the dog
    const door = flatInfo(p.flat).door; if (Life.hasDog(S, p) && a > 13 && p.id % 2 === day % 2 && S.weather.k !== 'fog') { const l = loopFrom(S, door), m = Math.max(wake + 6, cs ? 300 : 0); if (l) { add(m, 'dog', 'street', l); add(m + 24, 'home', H); } }
  }
  // errands and free time
  let t = free + 15 + Math.abs(j(10)) * 50, out = false; const k = S.hh[p.flat], late = cs && !(p.tr.disc < .28 && chance(.5)) ? cs : 1700, max = Math.min(bed - 40, late);
  if (p.d !== LOCAL) { add(t, weighted([[2, 'tv'], [2, 'hobby'], [1, 'visit'], [1, 'park'], [.8, 'shop']]), 'far'); add(t + 150, 'home', 'far'); add(bed, 'sleep', 'far'); return done(); }
  if (a < 6) { add(bed, 'sleep', H); return done(); }
  const door = p.flat >= 0 ? flatInfo(p.flat).door : -1, tots = mind && mind.kids.length ? 1 : 0, lane = (act, len) => { const l = t < max - 25 && !stay && door >= 0 && loopFrom(S, door); if (!l) return; add(t, act, 'street', l); t += len + 4; out = true; }, step = (act, len, d = door) => { if (t > max - 20 || stay || d < 0) return; add(t, act, 'd:' + d); t += len + 3; out = true; };
  const elder = !S.hh[p.flat] || !S.people.length || p.partner == null || p.id < p.partner || !!mind; const go = (act, pl, len) => { if (t > max - 25 || stay) return false; if (late === cs && cs) { len = Math.min(len, cs - t - walkT(pl) * 2 - 4); if (len < 20) return false; } // home before the curfew
    add(t, act, pl); t += len + walkT(pl) + 6; out = true; return true; };
  t = Life.plan(S, p, day, t, { add, H, stay, max }); t = Sport.plan(S, p, day, t, { add, H, stay, max }); t = Pol.plan(S, p, day, t, { add, stay, max, walkT });
  if (k && k.food < 2.4 && a >= 16 && (elder || chance(.3)) && shopOpen && t < (dow === 6 ? 1000 : 1240)) { k.food += .01; go('shop', 'shop', 35); }
  if (dow === 5 && p.app < 34 && a > 15 && chance(.55) && (S.laws.protest || p.auth < -.1 && chance(.5)) && t < 960) { t = Math.max(t, 830 + j(11) * 40); if (go('protest', 'square', 120)) { p.protested = S.day; if (!S.laws.protest && chance(.25 * S.laws.police / 100)) crime(S, p, 'illegal protest'); } }
  const fr = Object.entries(p.rel).filter(([i, r]) => r.a > 34 && r.k !== 'partner' && S.byId.get(+i)?.alive && S.byId.get(+i).d === LOCAL && S.byId.get(+i).flat >= 0 && S.byId.get(+i).flat !== p.flat).map(x => +x[0]);
  const nice = S.weather.k !== 'rain' && S.weather.k !== 'snow' ? clamp((S.weather.temp + 2) / 14, .1, 1.3) : .15, broke = p.money < 40, we = dow >= Math.min(5, L.workDays) || !works;
  for (let i = 0; i < (we ? 5 : 2 + (chance(.4) ? 1 : 0)); i++) {
    if (t > max - 30) break; const dark = t > S.sun.set + 20, close = L.pubClose * 60, soc = (100 - n.social) / 50 * (.5 + p.tr.out), fun = (100 - n.fun) / 50, tired = n.energy < 25 ? .3 : n.energy < 45 ? .65 : 1;
    const o = [[1.6 + (n.energy < 40 ? 2 : 0) + (1 - p.tr.out), 0]]; if (stay) break;
    if (a >= L.alcoholAge && !p.rules.dry && !broke && t > clamp((L.workStart + 5.7) * 60, 700, 1080) && t < close - 40 && isOpen(S, 'pub')) o.push([(soc + fun) * .3 * tired * (dow === 4 || dow === 5 ? 1.7 : 1) * (a > 70 ? .5 : 1), 1]);
    if (!broke && t < 1050 && isOpen(S, 'cafe')) o.push([soc * .95 * tired, 2]); if (!broke && t > 720 && t < 1290 && isOpen(S, 'cinema') && a > 7) o.push([fun * .6 * tired, 3]); if (!dark) o.push([nice * (.7 + (p.hob.includes('running') ? 1 : 0)) * tired, 4]);
    if ((p.hob.includes('football') || a < 20) && !dark && a < 48 && a > 6) o.push([nice * 1.5 * tired, 5]); if (a < 13 && !dark) o.push([nice * 3, 6]); if (fr.length && a > 7) o.push([soc * .8 * tired, 7]);
    if (!PACE.coarse && door >= 0) { const dog = Life.hasDog(S, p) && a > 13, day2 = dark ? .35 : 1; if (a > 9) o.push([nice * .5 * day2 * tired, 8]); if (dog) o.push([(.5 + nice * 1.3) * day2, 9]); if (p.hob.includes('running') && a > 13 && a < 70) o.push([nice * 1.6 * tired, 10]); if (a > 15) o.push([(Life.smokes(p) ? 1.3 : .1) * (.4 + nice), 11], [nice * (.35 + p.tr.out * .8) * day2, 12]); if (a > 4 && a < 15 && !dark) o.push([nice * 2.2, 13]); }
    const nv = Life.nerve(S, p, dark); if (nv !== 1) for (const x of o) if (x[1]) x[0] *= nv; if (tots) { for (const x of o) if ([1, 3, 5, 6, 10, 11].includes(x[1])) x[0] = 0; else if (dark && x[1]) x[0] *= .1; if (!dark && t < 1080 && S.weather.temp > 5) o.push([nice * 1.1 * tired, 14]); }
    const NAME = { 0: 'home', 1: 'pub', 2: 'cafe', 3: 'cinema', 5: 'football', 10: 'run', 12: 'natter' }; if (p.aim) for (const x of o) x[0] *= Life.pull(p, NAME[x[1]]);
    const c = weighted(o); if (c === 8) lane('stroll', range(25, 60)); else if (c === 9) lane('dog', range(20, 45)); else if (c === 10) lane('run', range(25, 50)); else if (c === 11) step('smoke', 10); else if (c === 12) step('natter', range(15, 45)); else if (c === 13) step('playout', range(50, 110)); else if (c === 14) go('playground', 'play', range(40, 80)); else if (c === 1) go('pub', 'pub', Math.min(range(60, 150), Math.max(30, close - t - 20))); else if (c === 2) go('cafe', 'cafe', 45); else if (c === 3) go('cinema', 'cinema', 125); else if (c === 4) go('park', places.pier && chance(.35) ? 'pier' : 'park', range(40, 80)); else if (c === 5) go('football', 'pitch', 80); else if (c === 6) go('play', chance(.6) ? 'play' : 'yard', 70); else if (c === 7) go('visit', 'f' + S.byId.get(pick(fr)).flat, range(70, 140));
    else { add(t, weighted([[2, 'home'], [p.hob.includes('football') ? 0 : 2, 'hobby'], [2, 'tv'], [pupil || p.tr.curious > .7 ? 1 : 0, 'study'], [a > 15 ? 1 : 0, 'cook']]), H); t += range(60, 130); }
  }
  if (t < bed - 20 || out) { add(Math.max(t, evening + 5), a > 15 && chance(.4) ? 'cook' : 'home', H); if (bed - t > 80) add(t + 50, chance(.6) ? 'tv' : 'home', H); } bed = Math.max(bed, t + 25); add(Math.min(bed, 1670), 'sleep', H); done();
}
export function replan(S, p) { p.legs = []; const l = p.leg; if (l) { p.leg = null; p.driving = 0; const o = [0, 0, 0]; if (l.k === 'wait') enter(p, 'stop'); else { leave(p); const d = l.b ?? l.d; const at = Object.values(places).find(q => q.doors.includes(d)); enter(p, l.k === 'drive' || !at ? 'stop' : at.flats === undefined && at.kind !== 'flats' ? at.id : homeAt(S, p)); } p.act = 'home'; p.since = S.t; } if (p.duty) return; const m = minOf(S.t); makePlan(S, p); let i = p.plan.length - 1; while (i > 0 && p.plan[i].t > S.t) i--; if (p.plan.length) { p.pi = i; wakeAt(p, p.plan[i].t > S.t ? p.plan[i].t : S.t + range(.1, 12)); } }

function startItem(S, p, it) {
  const kids = p.flat >= 0 && p.at && !it.with ? Mind.follow(S, p, it, p.at) : [];
  if (kids.length) { it.slow = 1; for (const [k, act] of kids) { const c = { t: S.t, act, place: it.place, with: p.id, slow: 1, pv: LEGPACE[it.act] || .9 + hash(p.id) * .2, ...(it.loop && { loop: it.loop }) }; k.legs = []; startItem(S, k, c); if (!k.leg) schedule(S, k); } }
  finishAct(S, p); if (it.place && it.place[0] === 'f' && it.place !== home(p) && it.place !== 'far') { const f = +it.place.slice(1); if (!S.hh[f] || S.bld[flatInfo(f).b.idx].hp < 40) it.place = homeAt(S, p); }
  if (it.act === 'evac') it.place = p.d === LOCAL ? 'away' : 'far';
  const quick = PACE.coarse && p.d === LOCAL && !(S.dis && S.dis.phase !== 'after'); if (it.loop) { p.loop = it.loop; p.s0 = 0; p.st = S.t; } // at an hour a second nobody is watched walking there
  if (quick) p.driving = it.place === 'away' && p.car >= 0 && S.laws.cars && !p.rules.nodrive ? 1 : 0;
  if (p.d !== LOCAL || quick || it.place === p.at || it.place === 'prison' || p.at === 'prison') { if (it.place !== p.at) { leave(p); enter(p, it.place === 'prison' ? 'prison' : it.place); } p.act = it.act; p.leg = null; p.since = S.t; if (p.act !== 'sleep') { p.mood = lerp(p.mood, moodTarget(S, p), .3); if (p.d === LOCAL && (quick ? p.at !== 'away' : p.act === 'home' || p.act === 'tv' || p.act === 'cook')) mingle(S, p); } return; }
  setLegs(S, p, it); if (!p.legs.length) { leave(p); enter(p, it.place); p.act = it.act; return; } leave(p); p.at = ''; nextLeg(S, p); return true;
}
function arrive(S, p) {
  const it = p.goal || { act: 'home', place: homeAt(S, p) }; p.act = it.act; p.since = S.t; if (it.place === 'street') { p.s0 = 0; p.st = S.t; } enter(p, it.place); p.mood = lerp(p.mood, moodTarget(S, p), .3); if (p.act !== 'sleep' && p.at !== 'away') mingle(S, p);
  const cs = curfewStart(S.laws), m = minOf(S.t); if (cs && (m > cs + 40 || m < 290) && p.act !== 'work' && ageOf(p, S.day) > 15 && chance(.18 * S.laws.police / 100)) crime(S, p, 'curfew breaking');
  if (p.alive && !p.jail) schedule(S, p);
}
function schedule(S, p) { const it = p.plan[p.pi]; if (it) wakeAt(p, Math.max(S.t + .05, it.t)); else { let d = p.day + 1; if (d * DAY + 180 < S.t) d = dayOf(S.t - 180); wakeAt(p, Math.max(S.t + .1, d * DAY + 180 + (p.id % 55))); } }
function wakePerson(S, p) {
  if (!p.alive) return; if (p.duty) { if (Svc.unitOf(S, p)) { wakeAt(p, S.t + 60); return; } p.duty = 0; } if (p.leg) { if (S.t >= p.leg.t1 - .01) nextLeg(S, p); else wakeAt(p, p.leg.t1); return; }
  if (p.pi < p.plan.length) { while (p.pi + 1 < p.plan.length && p.plan[p.pi + 1].t <= S.t) p.pi++; const it = p.plan[p.pi++]; if (!startItem(S, p, it)) schedule(S, p); return; }
  finishAct(S, p); makePlan(S, p);
}
export function step(S, dt) {
  const end = S.t + dt;
  while (S.t < end) {
    const stop = Math.min(end, (Math.floor(S.t / 60 + 1e-9) + 1) * 60, Math.max(S.t + .02, Math.min(Svc.next(S), S.dis?.phase === 'impact' ? S.dis.until + .02 : Infinity)));
    while (heap.length && heap[0][0] <= stop) { const e = pop(), p = S.byId.get(e[1]); if (!p || p.ver !== e[2]) continue; S.t = Math.max(S.t, e[0]); wakePerson(S, p); }
    S.t = stop; if (Math.abs(S.t % 60) < 1e-6) hourly(S);
    if (S.dis) Dis.tick(S); Svc.tick(S);
  }
}
// ---- hourly and daily upkeep
function hourly(S) {
  const h = Math.round(minOf(S.t) / 60), W = S.weather; if (S.t >= W.until) { const c = S.season.cold, k = weighted([[4 + S.season.warm * 4, 'clear'], [3, 'cloud'], [2.2 - S.season.warm, W.temp < 1.5 ? 'snow' : 'rain'], [.5 + c * .5, 'fog']]); W.k = k; W.until = S.t + range(180, 900); W.off = gauss() * 3.4; }
  W.temp = S.season.base + (W.off || 0) + Math.cos((h - 14) / 12 * Math.PI) * 3.6 - (W.k === 'cloud' || W.k === 'rain' ? 1.5 : 0); if (W.k === 'rain' && W.temp < .5) W.k = 'snow'; if (W.k === 'snow' && W.temp > 2.5) W.k = 'rain';
  Life.weather(S, W);
  S.snow = clamp(S.snow + (W.k === 'snow' ? .14 : 0) - Math.max(0, W.temp - .8) * .012 - (W.k === 'rain' ? .05 : 0), 0, 1);
  const R = S.country.reliable; if (h >= 16 && h <= 23 && R < .96 && chance((1 - R) * .5) || R < .25) { if (!S.out) { S.out = 1; if (R >= .25) news(S, 'Power cut across the district.', 'energy', null, 1); } } else if (chance(.5)) S.out = 0;
  S.util.power = S.out ? 0 : S.util.grid; if (!S.dis) { S.util.grid = Math.min(1, S.util.grid + .01); S.util.food = Math.min(1, S.util.food + .01); }
  Sport.hour(S, h); Svc.hour(S, h); Works.hour(S, h);
  if (h === 24 || h === 0) daily(S);
}
export function die(S, p, how) {
  if (!p.alive) return; finishAct(S, p); leave(p); p.alive = false; p.died = how; p.diedOn = S.day; p.leg = null; p.legs = []; p.at = ''; p.ver++; S.count.died++; if (p.car >= 0) p.car = -1;
  const a = ageOf(p, S.day); for (const i in p.rel) { const q = S.byId.get(+i), r = q && q.alive && q.rel[p.id]; if (!r) continue; const c = q.partner === p.id ? -34 : r.k === 'family' ? -30 : r.a > 60 ? -20 : r.a > 25 ? -10 : r.a < -50 ? -3 : 0; if (c && ageOf(q, S.day) > 3) remember(S, q, c < -25 ? `${p.fn} is gone. ${p.fn}.` : `${name(p)} died.`, c * (.8 + q.tr.kind * .3), p.id); if (q.partner === p.id) { q.partner = null; q.married = 0; r.k = 'family'; } }
  if (!S.dis || S.dis.phase !== 'impact') news(S, `${name(p)}, ${a}, has died${how ? ' ' + how : ''}.`, 'death', p.id); Life.funeral(S, p); Life.inherit(S, p); const kids = p.kids.map(i => S.byId.get(i)).filter(k => k && k.alive && ageOf(k, S.day) < 18); for (const k of kids) if (!k.par.some(i => S.byId.get(i)?.alive)) rehome(S, k);
}
function rehome(S, k) { const fam = Object.entries(k.rel).filter(([i, r]) => r.k === 'family').map(([i]) => S.byId.get(+i)).find(q => q && q.alive && ageOf(q, S.day) >= 18 && q.flat >= 0) || S.people.find(q => q.alive && q.d === k.d && q.partner && q.tr.kind > .6 && ageOf(q, S.day) > 26 && ageOf(q, S.day) < 58 && (q.flat >= 0 || q.d !== LOCAL)); if (!fam) return; k.flat = fam.flat; k.hf = fam.hf; if (!k.rel[fam.id]) both(S, fam, k, 'family', 45, 'took them in'); remember(S, k, `Living with ${fam.fn} now. My things are in two boxes.`, -12, fam.id); }
export function freeFlat(S) { if (chance((90 - (S.country.homes ?? 100)) / 60)) return -1; const u = new Set(S.people.filter(p => p.alive && p.flat >= 0).map(p => p.flat)), o = []; for (let i = 0; i < FLATS; i++) if (!u.has(i) && S.bld[flatInfo(i).b.idx].hp > 60) o.push(i); return o.length ? pick(o) : -1; }
export function moveTo(S, ps, f) { S.byFlat = null; S.hh[f] = S.hh[f] || { food: 3 }; for (const p of ps) p.flat = f; }
function split(S, a, b, why) { const ra = a.rel[b.id], rb = b.rel[a.id]; a.partner = b.partner = null; const was = a.married; a.married = b.married = 0; if (ra) { ra.k = 'ex'; ra.a = Math.min(ra.a, -10); } if (rb) { rb.k = 'ex'; rb.a = Math.min(rb.a, -10); } remember(S, a, `It’s over with ${b.fn}. ${why}`, -22, b.id); remember(S, b, `${a.fn} left.`, -26, a.id); if (a.flat === b.flat && a.d === LOCAL) { const f = freeFlat(S); if (f >= 0) moveTo(S, [a], f); } news(S, `${name(a)} and ${name(b)} have ${was ? 'divorced' : 'split up'}.`, 'love', a.id); }
function daily(S) {
  S.day = Math.round(S.t / DAY); season(S); stepCountry(S); const L = S.laws, C = S.country, N = S.day; let force = 0, un = 0; S.crimes = 0; Mind.index(S);
  const alive = S.people.filter(p => p.alive); S.open = null; const vac = {}; for (const b of Object.keys(EMPLOY)) vac[b] = posts(S, b); S.open = vac;
  for (const p of alive) { const a = ageOf(p, N); if (a >= 18 && a < L.pension && p.d === LOCAL) { force++; if (!p.job) un++; } }
  const local = un / (force || 1), target = C.u / 100 + .055; // some are always studying, caring or between things
  for (const p of alive) {
    if (!p.alive) continue; const a = ageOf(p, N), adult = a >= 18, fam = p.partner ? S.byId.get(p.partner) : null, bday = (N - p.born) % 84 === 0;
    if (bday && a > 2) { remember(S, p, a % 10 === 0 ? `I am ${a}. How did that happen?` : `Turned ${a}. ${fam ? fam.fn + ' made breakfast.' : 'There was cake.'}`, a > 50 && a % 10 === 0 ? -2 : 7); }
    // money
    if (adult) { const mates = p.flat >= 0 ? (fam && fam.flat === p.flat ? 2 : 1) : 1, rent = p.own || fam?.own ? (p.own ? p.own.pay : 0) / 7 : p.flat >= 0 || p.d !== LOCAL ? Math.min(L.rentCap, (124 + (p.flat % 5) * 15) * (1 + Math.max(0, 100 - (C.homes ?? 100)) * .002)) * (p.job ? 1 : clamp(1 - .55 * L.benefit / 100, .08, 1)) / 7 / mates : 0, kids = p.kids.filter(i => S.byId.get(i)?.alive && ageOf(S.byId.get(i), N) < 18).length; if (!p.job && !p.jail) p.money += (a >= L.pension ? 235 : p.kids.length || a > 21 ? L.benefit : L.benefit * .75) / 7; if (kids) p.money += kids * 22 / 7 / mates * L.benefit / 100; p.money -= rent + (8.5 + kids * 3 / mates) * C.prices + 2.6 * C.energy + Life.bills(S, p, a, mates) - Life.sickDay(S, p); Life.purse(S, p, a, mates, rent); if (p.money < -1500 && !p.own && p.flat >= 0 && p.d === LOCAL && !S.dis && chance(.08)) { news(S, `${name(p)} was evicted from ${flatInfo(p.flat).label}.`, 'local', p.id); remember(S, p, 'They changed the locks. My life is in carrier bags.', -30); p.flat = -1; p.money = -400; } }
    if (p.d === LOCAL && p.flat < 0 && (!S.dis || S.dis.phase === 'after') && !p.par.some(i => S.byId.get(i)?.alive && a < 18)) { if ((S.dis ? p.hopeful : p.money > 150) || chance(S.dis ? .02 * (1 + L.defence / 60) : .04)) { const f = freeFlat(S); if (f >= 0) { const k = p.kids.map(i => S.byId.get(i)).filter(k => k && k.alive && k.flat < 0 && ageOf(k, N) < 19), g = [p, ...(fam && fam.flat < 0 ? [fam] : []), ...k]; moveTo(S, g, f); for (const q of g) remember(S, q, `Got keys to ${flatInfo(f).label}. A door that locks!`, 20); } } }
    // work
    if (p.job) {
      if (a >= L.pension && chance(.12)) { remember(S, p, `Retired after ${Math.max(1, Math.round((N - p.job.since) / 84))} years at ${p.job.emp}.`, 10); p.job = null; }
      else if (p.job.b !== 'away' && p.d === LOCAL && S.bld[places[p.job.b].b].hp < 40 && !S.dis) p.job = null;
      else if (chance(.0004 + Math.max(0, 26 - p.job.perf) * .0022)) { remember(S, p, `Sacked from ${p.job.emp}. Security walked me out.`, -24); news(S, `${name(p)} was sacked by ${p.job.emp}.`, 'work', p.id); p.job = null; }
      else if (local < target - .012 && chance((target - local) * .1)) { remember(S, p, `Laid off. ${p.job.emp} is “restructuring”.`, -20); p.lean = clamp(p.lean - .04, -1, 1); news(S, `${p.job.emp} let ${name(p)} go.`, 'work', p.id); p.job = null; }
      else if (p.job.lvl < 4 && N - p.job.since > 18 && p.job.perf > 66 && chance((p.job.perf - 60) * .0004)) { p.job.lvl++; p.job.since = N; p.job.perf -= 14; remember(S, p, `Promoted! ${['', 'Senior', 'Lead', 'Principal', 'Chief'][p.job.lvl]} ${p.job.title.toLowerCase()}. Me!`, 20); if (S.faved.includes(p.id)) news(S, `${name(p)} was promoted at ${p.job.emp}.`, 'work', p.id); }
    } else if (a >= Math.max(16, L.schoolLeave) && a < L.pension && !p.jail && !p.rules.nowork && (a > 21 || p.edu < 50 || chance(.02)) && (!p.kids.length || !p.kids.some(i => S.byId.get(i) && ageOf(S.byId.get(i), N) < 1) || p.sex === 'm') && chance(local > target ? .22 : .035)) { if (chance(.55)) { if (giveJob(S, p)) { remember(S, p, `Got the job! ${p.job.title} at ${p.job.emp}.`, 18); news(S, `${name(p)} started as a ${p.job.title.toLowerCase()} at ${p.job.emp}.`, 'work', p.id); } } else if (chance(.4)) remember(S, p, 'Another rejection. “We went with someone else.”', -7); }
    // school leavers
    if (bday && a === L.schoolLeave) { remember(S, p, p.edu > 60 ? 'Finished school with good grades. They read my name out.' : p.edu > 38 ? 'Finished school. Did all right in the end.' : 'Left school with nothing to show for it.', p.edu > 60 ? 16 : p.edu > 38 ? 6 : -12); }
    // health
    if (p.ill) { p.ill.d -= .6 + L.health * (C.serv ?? 1) / 250; if (chance(p.ill.r * (a > 65 ? 2.5 : 1) * (2 - L.health * (C.serv ?? 1) / 100 * .9))) { die(S, p, 'after an illness'); continue; } if (p.ill.d <= 0) { p.ill = null; remember(S, p, 'Woke up feeling human again.', 5); } }
    else if (chance((.0009 + S.season.cold * .0014) * (p.need.food < 25 ? 2 : 1) * (p.chill ? 1.8 : 1) * Life.frail(p, a) * (1 + S.country.pollution / 200))) { const s = weighted([[1, { n: 'chest infection', d: 9, r: .002 }], [a > 50 ? .5 : .04, { n: 'heart trouble', d: 20, r: .004 }]]); p.ill = { ...s }; }
    if (p.hurt) { p.hurt = Math.max(0, p.hurt - 1.5 - L.health * .015); if (p.hurt > 75 && chance(.05 * (2 - L.health / 100))) { die(S, p, 'from their injuries'); continue; } }
    if (chance(Math.exp(-10.9 + a * .092) / 84 * (1 + (81.2 - C.life) * .07) * Life.frail(p, a))) { die(S, p, a > 60 ? 'peacefully at home' : 'suddenly'); continue; }
    if (p.need.food < 4 && p.d === LOCAL) { p.starve = (p.starve || 0) + 1; if (p.starve > 6 && chance(.07)) { die(S, p, 'of hunger'); continue; } } else p.starve = 0;
    if (p.d === LOCAL && L.speed > 20 && chance(6e-10 * L.speed ** 3 * (L.cars ? 1 : .1) * (L.lamps ? 1 : 1.5))) { const bad = chance(L.speed / 110); news(S, `${name(p)} was hit by a car on the main road.`, 'crime', p.id, 1); if (bad) { die(S, p, 'in a road accident'); continue; } p.hurt = irange(35, 70); remember(S, p, 'The car came out of nowhere.', -24); }
    // love and family
    if (fam && fam.alive && p.id < fam.id) {
      const r = p.rel[fam.id], r2 = fam.rel[p.id]; if (r && r2) { Life.together(S, p, fam, r, r2); if (Math.min(r.a, r2.a) < 8 && chance(.02)) { split(S, p, fam, pick(['We just ran out of kind things to say.', 'Too many rows.', 'I packed while they were at work.'])); continue; }
        if (p.flat !== fam.flat && r.a > 60 && N - (r.since || 0) > 12 && chance(.08) && p.flat >= 0 && fam.flat >= 0 && p.d === fam.d) { const kids = fam.kids.map(i => S.byId.get(i)).filter(k => k && k.alive && k.flat === fam.flat && ageOf(k, N) < 19); moveTo(S, [fam, ...kids], p.flat); remember(S, p, `${fam.fn} moved in. There are plants now.`, 14, fam.id); remember(S, fam, `Moved in with ${p.fn}.`, 14, p.id); }
        if (!p.married && Math.min(r.a, r2.a) > 66 && N - (r.since || 0) > 40 && chance(.0028) && (p.sex !== fam.sex || L.marriage)) { p.married = fam.married = 1; S.count.wed++; remember(S, p, `Married ${fam.fn} at ${places.hall.name}.`, 28, fam.id); remember(S, fam, `Married ${p.fn} at ${places.hall.name}.`, 28, p.id); news(S, `${name(p)} and ${name(fam)} got married.`, 'love', p.id); Life.wedding(S, p, fam); } }
      const w = p.sex === 'f' ? p : fam.sex === 'f' ? fam : null; if (w && p.sex !== fam.sex && !w.preg && p.flat === fam.flat) { const wa = ageOf(w, N); if (wa >= 20 && wa < 43 && w.kids.length < 4 && r && r.a > 35 && chance(.0036 * (1 - w.kids.length * .2) * (S.dis ? .2 : 1))) { w.preg = 1; for (const q of [w, w === p ? fam : p]) remember(S, q, 'We’re having a baby.', 20); } }
    }
    if (p.preg) { p.preg++; if (p.preg > 63) { p.preg = 0; const dad = fam || null, k = newPerson(S, { born: N, ln: p.ln, flat: p.flat, d: p.d, par: [p.id, ...(dad ? [dad.id] : [])] }); k.need.food = 90; k.at = p.d === LOCAL ? homeAt(S, k) : 'far'; enter(k, k.at); k.hf = p.hf; for (const q of [p, dad]) if (q) { q.kids.push(k.id); both(S, q, k, 'family', 88, 'family'); remember(S, q, `${k.fn} was born.`, 32, k.id); } k.since = S.t; makePlan(S, k); S.count.born++; news(S, `${name(p)} had a baby ${k.sex === 'f' ? 'girl' : 'boy'}, ${k.fn}.`, 'birth', k.id); } }
    if (a >= 19 && a < 40 && p.par.length && p.d === LOCAL && p.job && p.money > 900 && p.flat >= 0 && p.par.some(i => S.byId.get(i)?.flat === p.flat) && chance(.02) && !S.dis) { const f = freeFlat(S); if (f >= 0) { moveTo(S, [p], f); remember(S, p, `My own place: ${flatInfo(f).label}. It echoes.`, 16); for (const i of p.par) { const q = S.byId.get(i); if (q?.alive) remember(S, q, `${p.fn} moved out. Too quiet now.`, -6, p.id); } } }
    if (p.partner) p.need.social = clamp(p.need.social + 5, 0, 100); tempt(S, p); for (const i in p.rel) { const r = p.rel[i]; if (r.k === 'friend' && N - r.d > 6) r.a *= .985; }
  }
  if (!S.dis) for (const [f, ps] of S.byFlat || []) { const k = S.hh[f]; if (k && k.food < 1.6 && ps.some(p => p.alive && ageOf(p, N) > 15) && chance(.6)) k.food = Math.max(0, k.food) + 5 * Math.min(1, S.util.food * 1.3) * clamp((C.living ?? 100) / 80, .4, 1); } // a box on the doorstep when nobody has had time to shop
  S.open = null; if (N % 7 === 0) assignCars(S); immigrate(S); if (N % 7 === 3) tidy(S);
  if (N % 7 === 0) { if (C.approval < 30) news(S, `Protests in several districts. Approval is down to ${Math.round(C.approval)}%.`, 'politics', null, 1); }
  Nation.daily(S);
  const gone = Life.daily(S); if (gone?.size) { for (const i of gone) { const p = S.byId.get(i); leave(p); p.at = ''; p.leg = null; p.legs = []; p.ver++; S.byId.delete(i); } S.people = S.people.filter(p => !gone.has(p.id)); }
  Mind.index(S); Sport.daily(S); Pol.daily(S); Jus.daily(S);
}
function immigrate(S) { if (S.dis) return; const n = S.people.reduce((s, p) => s + (p.alive && p.d === LOCAL), 0), r = [0, .16, .5][S.laws.migration]; if (n < 1900 && chance(r)) { const f = freeFlat(S); if (f < 0) return; const g = household(S, f); S.hh[f] = { food: 2 }; for (const p of g) { p.since = S.t; enter(p, p.at); makePlan(S, p); if (ageOf(p, S.day) > 5) remember(S, p, `First night in ${flatInfo(f).b.name}. New start.`, 8); } news(S, `The ${g[0].ln} household moved into ${flatInfo(f).label}.`, 'local', g[0].id); } }

export function setLaw(S, id, v) {
  const l = LAW[id], old = S.laws[id]; if (old === v || Nation.locked(S)) return; S.laws[id] = v; Life.lawChanged(S, id, old, v); S.lawLog = [{ id, t: S.t, old, v }, ...S.lawLog.filter(x => x.id !== id)].slice(0, 12);
  S.news = S.news.filter(n => !(n.law === id && S.t - n.t < 60)); news(S, `New law. ${l.name}: ${show(l, v)}.`, 'politics', null, 0); S.news[0].law = id;
  for (const p of S.people) if (p.alive && ageOf(p, S.day) > 14) { p.mem = p.mem.filter(m => m.law !== id || S.t - m.t > DAY); const f = feat(S, p), s = support(id, f, v) - support(id, f, old); if (Math.abs(s) > .3 && chance(.7)) { remember(S, p, `They changed the law. ${l.name}: ${show(l, v).toLowerCase()}. ${s > 0 ? 'Good.' : 'Unbelievable.'}`, s * 11); p.mem[p.mem.length - 1].law = id; } }
}
export function meet(S, di, group) { // turn one member of a group into a full person
  const g = household(S, -1, di, group); for (const p of g) { p.since = S.t; enter(p, p.at); makePlan(S, p); while (p.pi + 1 < p.plan.length && p.plan[p.pi].t < S.t) { p.act = p.plan[p.pi].act; p.pi++; } schedule(S, p); } return g.find(p => group === 0 ? ageOf(p, S.day) < 10 : group === 1 ? ageOf(p, S.day) >= 10 && ageOf(p, S.day) < 18 : true) || g[0];
}
export { enter, leave, finishAct, wakeAt, total };
export function remember2(S, p, k) { const on = p.rules[k], s = { indoors: ['Somehow I just don’t go out any more.', 'I can go out again. Where to first?'], nodrive: ['They took my licence. Bus it is.', 'Got my licence back.'], dry: ['Not drinking. Not even one.', 'One pint can’t hurt.'], nowork: ['I’m not allowed to work. Not allowed!', 'I can look for work again.'] }[k][on ? 0 : 1]; if (ageOf(p, S.day) > 15) remember(S, p, s, on ? -6 : 6); if (p.alive && !p.leg && p.d === LOCAL && p.act !== 'sleep' && p.act !== 'trapped') replan(S, p); }

// ---- moving between towns. Only one is walked around at a time; the people of the others carry on without being drawn.
export const canLeave = S => !S.dis || S.dis.phase === 'after';
export function depart(S, to) {
  const D = S.dis; S.towns ||= {}; if (D) { for (const p of S.people) if (p.alive && p.trapped) { p.trapped = 0; if (chance(.3)) die(S, p, 'before anyone could reach them'); } }
  S.towns[LOCAL] = { bld: S.bld, hh: S.hh, util: S.util, scars: S.scars, stones: S.stones, wash: S.wash || null, dis: D, t: S.t, sites: S.sites, life: Life.leaveTown(S) }; S.dis = null; Svc.leaveTown(S); S.units = []; S.incidents = []; S.sites = [];
  for (const p of S.people) if (p.alive && p.d === LOCAL) { p.hf = p.flat; p.hcar = p.car; p.flat = -1; p.car = -1; p.leg = null; p.legs = []; p.driving = 0; p.resp = null; if (p.at !== 'prison') { leave(p); p.at = 'far'; if (p.act !== 'sleep') p.act = 'home'; p.since = S.t; } }
  fold(S, LOCAL); S.here = to; S.arriving = 1;
}
export function arriveTown(S) { // called after loading into a town the save has just moved to
  unfold(S, LOCAL); const T = S.towns?.[LOCAL], mine = S.people.filter(p => p.alive && p.d === LOCAL); S.here = LOCAL; delete S.arriving;
  if (T) { const days = Math.max(0, (S.t - T.t) / DAY), def = .4 + S.laws.defence / 80; Object.assign(S, { bld: T.bld, hh: T.hh, util: T.util, scars: T.scars, stones: T.stones, wash: T.wash, dis: T.dis, sites: T.sites || [] }); Life.arriveTown(S, T.life); S.bld.forEach(b => { if (b.hp < 100) { b.hp = Math.min(100, b.hp + days * 2.4 * def); if (days > 1) b.fire = 0; } }); S.util.grid = Math.min(1, S.util.grid + days * .11 * def); S.util.food = Math.min(1, S.util.food + days * .11 * def); if (S.dis) { S.dis.nextH = S.t; S.dis.rubble = S.dis.rubble.filter(i => S.bld[places[i].b].hp < 99.5); } delete S.towns[LOCAL]; }
  else { S.bld = buildings.map(() => ({ hp: 100 })); S.hh = {}; S.util = { power: 1, grid: 1, food: 1 }; S.scars = []; S.stones = []; S.wash = null; S.dis = null; populate(S); }
  for (const p of mine) { const kin = [p.partner, ...p.par].map(i => S.byId.get(i)).find(q => q && q.d === LOCAL && q.hf >= 0); p.flat = p.hf ?? kin?.hf ?? -1; p.car = p.hcar ?? -1; if (p.flat >= 0 && S.bld[flatInfo(p.flat).b.idx].hp < 40) p.flat = -1; delete p.hf; delete p.hcar; }
  const loose = mine.filter(p => p.flat < 0 && !T); for (const p of loose) if (p.flat < 0) { const f = freeFlat(S); if (f < 0) break; moveTo(S, mine.filter(q => q === p || q.id === p.partner || q.par.includes(p.id) || p.par.includes(q.id)), f); }
  ready3(S); assignCars(S); for (const p of S.people) if (p.alive && p.d === LOCAL && p.at !== 'prison') { if (p.flat >= 0) S.hh[p.flat] ||= { food: 3 }; p.leg = null; p.legs = []; p.news.dis = S.dis ? 1 : 0; leave(p); enter(p, homeAt(S, p)); p.since = S.t; replan(S, p); const it = p.plan[p.pi]; if (it && it.t <= S.t + 13 && it.act !== 'evac') { const to = it.place; leave(p); enter(p, to); p.act = it.act; if (p.pi + 1 < p.plan.length) p.pi++; wakeAt(p, Math.max(S.t + .1, p.plan[p.pi].t > S.t ? p.plan[p.pi].t : S.t + 30)); } }
  for (const p of S.people) if (p.alive && p.d !== LOCAL) wakeAt(p, Math.max(S.t + .05, p.next || 0));
}
