// The threads that tie lives together: local businesses, catching things from each other, long-term health, habits, ambitions, pets, gatherings, and opinions rubbing off.
// Everything is defaulted when first used, so old saves pick it up. Hooks are called from sim.js.
import { DAY, YEAR, clamp, lerp, chance, range, irange, pick, hash, dowOf, weighted } from './util.js';
import { places, flatInfo, LOCALE } from './world.js';
import { LOCAL, DISTRICTS } from './country.js';
import { LAWS, LAW } from './laws.js';
import { EMPLOY, remember, ageOf, name, SKILLS } from './people.js';
import { news, isOpen } from './sim.js'; import * as Mind from './minding.js';

// ---- two new laws that feed the chains below
const pct = v => v + '%';
for (const l of [
  { id: 'sickPay', g: 'Work and school', name: 'Sick pay', min: 0, max: 100, step: 10, def: 60, f: pct, d: 'Share of wages paid to people off ill. Low, and they drag themselves in and pass it on. High, and employers carry the cost.', sup: (p, v) => (v - 60) / 70 * (p.work ? .7 - p.lean * .6 : .15) },
  { id: 'jabs', g: 'Public services', name: 'Winter flu jabs', type: 'choice', opts: ['None', 'Over 60s', 'Everybody'], def: 1, d: 'Given each autumn. Fewer people catch flu, and fewer of the old die of it.', sup: (p, v) => (v - 1) * (p.age > 55 ? .35 : .12 - p.auth * -.1) },
  { id: 'childcare', g: 'Work and school', name: 'Free nursery places', min: 0, max: 100, step: 10, def: 30, f: pct, d: 'The share of a nursery day the state pays. Low, and parents on small wages stay at home. High, and the budget carries it.', sup: (p, v) => (v - 30) / 70 * (p.kids ? 1 : .15 - p.lean * .2) },
]) if (!LAW[l.id]) { LAWS.push(l); LAW[l.id] = l; }

// ---- local businesses. Each learns what a normal week looks like, then lives or dies by how the weeks compare
const FIRMS = ['shop', 'pub', 'cafe', 'cinema', 'works', 'office'];
const firms = S => { S.firms ||= {}; for (const id of FIRMS) S.firms[id] ||= { h: 62, rev: 0, cost: 0, n: 0, r0: 0, c0: 0, size: 1, shut: 0 }; return S.firms; };
export const shut = (S, id) => !!S.firms?.[id]?.shut;
export const sizeOf = (S, id) => S.firms?.[id]?.size ?? 1; // share of the usual posts being offered
export function spend(S, id, v) { const f = firms(S)[id]; if (f && !f.shut) f.rev += v; }
export function wage(S, id, v) { const f = firms(S)[id]; if (f) f.cost += v; }
export const trade = f => f.h > 80 ? 'Busy and hiring' : f.h > 55 ? 'Doing fine' : f.h > 32 ? 'Quiet lately' : f.h > 14 ? 'Struggling' : 'Close to shutting';
const NORMAL = { shop: 58, pub: 10.5, cafe: 4.95, cinema: 3.25 }; // pounds a week for each adult in town, measured across all six towns under the starting laws
const OWNER = { pub: 'landlord', cafe: 'owner', shop: 'manager', cinema: 'owner', works: 'owners', office: 'owners' };
function firmsWeek(S) {
  const F = firms(S), C = S.country, L = S.laws; if (S.dis) { for (const id of FIRMS) F[id].rev = F[id].cost = 0; return; }
  for (const id of FIRMS) {
    const f = F[id], P = places[id], staff = S.people.filter(p => p.alive && p.d === LOCAL && p.job?.b === id);
    if (f.shut) { if (S.day >= f.shut && chance(clamp(.55 - (C.u - 4.6) * .03, .08, .7))) { f.shut = 0; f.h = 52; f.size = .7; f.n = 1; f.c0 = 0; f.rev = f.cost = 0; news(S, `${P.name} is open again under new ${OWNER[id]}.`, 'work', null, 1, id); for (const p of S.people) if (p.alive && p.d === LOCAL && chance(.12)) remember(S, p, `${P.name} is open again. The street feels right.`, 6); } continue; }
    // factories and offices sell to the whole country, the rest live off whoever walks in
    const big = id === 'works' || id === 'office', adults = S.people.reduce((n, p) => n + (p.alive && p.d === LOCAL && ageOf(p, S.day) > 17), 0) || 1;
    if (big) f.rev = staff.length * 600 * (C.gdp / 100) ** 1.6 * (id === 'works' ? 1.25 - .25 * C.energy : 1.05 - .05 * C.energy) * clamp(1.3 - C.shock, .3, 1.3);
    const cost = (f.cost + staff.length * Math.max(0, L.sickPay - 60) * .4) * (id === 'works' ? .8 + .2 * C.energy : .93 + .07 * C.energy), usual = big ? staff.length * 600 : NORMAL[id] * adults; // usual: what a normal week brings in
    if (f.n < 3) { if (f.n) f.c0 += cost / 2; f.n++; f.last = f.rev / (usual || 1) / C.prices; } // the first weeks set what running it costs
    else if (usual > 0 && f.c0 > 0) {
      const g = f.rev / usual / C.prices, c = cost / C.prices / f.c0, k = clamp((g + .15) / (c + .15) - 1, -.6, .5); f.h = clamp(f.h + k * 20 + (62 - f.h) * .09, 0, 100); f.last = lerp(f.last ?? g, g, .5); f.c0 = lerp(f.c0, cost, .02);
      if (f.h < 32 && staff.length > 3) { f.size = Math.max(.4, f.size - .08); const out = staff.sort((a, b) => a.job.perf - b.job.perf).slice(0, Math.max(1, Math.round(staff.length * .06))); for (const p of out) { remember(S, p, `${P.name} let me go. Not enough coming in, they said.`, -18); p.lean = clamp(p.lean - .05, -1, 1); p.job = null; } if (!f.warned) { f.warned = 1; news(S, `${P.name} is cutting staff. ${id === 'works' || id === 'office' ? 'Orders are down.' : 'Too few customers.'}`, 'work', null, 1, id); } }
      else if (f.h > 45) f.warned = 0; if (f.h > 80 && f.size < 1.25) { f.size = Math.min(1.25, f.size + .05); if (!f.good) { f.good = 1; news(S, `${P.name} is doing so well it is taking people on.`, 'work', null, 0, id); } } else if (f.h > 50 && f.size < 1) f.size = Math.min(1, f.size + .04); if (f.h < 70) f.good = 0;
      if (f.h < 5) { f.shut = S.day + irange(18, 50); for (const p of S.people) { if (!p.alive || p.d !== LOCAL) continue; if (p.job?.b === id) { remember(S, p, `${P.name} closed for good. We stood outside with our coats on.`, -24); p.job = null; } else if (chance(.2)) remember(S, p, `${P.name} has closed. Lights off, chairs on the tables.`, -5); } news(S, `${P.name} has closed its doors. ${staff.length} people are out of work.`, 'work', null, 2, id); }
    }
    f.rev = f.cost = 0;
  }
}

// ---- catching things
const BUGS = { cold: { n: 'cold', d: 4, r: .0001, c: .1 }, flu: { n: 'flu', d: 7, r: .0008, c: .1 }, bug: { n: 'stomach bug', d: 2, r: .0001, c: .1 } };
const KEY = { cold: 'cold', flu: 'flu', 'stomach bug': 'bug' };
let today = 0; // illnesses are catching for the first few days only
export const carrying = p => p.inc ? p.inc.k : p.ill && today - (p.ill.t ?? today) < 4 ? KEY[p.ill.n] : null;
export function catchIt(S, p, k) { if (!p.alive || p.ill || p.inc || (p.imm?.[k] || 0) > S.day) return false; p.inc = { k, t: S.day + irange(1, 2) }; return true; }
export function contact(S, a, b) { // two people have been close
  for (const [x, y] of [[a, b], [b, a]]) { const k = carrying(x); if (k && chance(BUGS[k].c * (S.season.cold * .7 + .65) * (1.5 - (y.health ?? 80) / 160) * .8)) catchIt(S, y, k); }
  const r = a.rel[b.id]; if (!r || r.a < 25) return; const w = r.k === 'partner' ? .012 : r.k === 'family' ? .006 : .004; // opinions rub off on people you like
  const l = a.lean, u = a.auth; a.lean += (b.lean - l) * w; b.lean += (l - b.lean) * w; a.auth += (b.auth - u) * w; b.auth += (u - b.auth) * w;
}
function bugsDaily(S, A) {
  const N = S.day, L = S.laws, doy = N % YEAR; let ill = 0; const by = {};
  if (doy === 63 && L.jabs) for (const p of A) if (L.jabs === 2 || ageOf(p, N) > 59) { if (chance(.82)) (p.imm ||= {}).flu = N + 70; }
  const homes = new Map(); for (const p of A) {
    if (p.inc && N >= p.inc.t) { const b = BUGS[p.inc.k]; p.ill = { n: b.n, d: b.d, r: b.r, t: N }; p.inc = null; (p.imm ||= {})[KEY[b.n]] = N + (b.n === 'flu' ? 70 : 24); }
    if (p.ill) { ill++; by[p.ill.n] = (by[p.ill.n] || 0) + 1; } if (p.flat >= 0 && carrying(p)) homes.set(p.flat, carrying(p));
  }
  for (const p of A) if (p.flat >= 0 && homes.has(p.flat) && chance(.17)) catchIt(S, p, homes.get(p.flat));
  if (chance(.35 + S.season.cold * .3)) catchIt(S, pick(A), weighted([[5, 'cold'], [S.season.cold * 3, 'flu'], [1.4, 'bug']])); // something always arrives from outside
  S.sick = ill / (A.length || 1); const top = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
  if (top && top[1] / A.length > .055 && N - (S.sickTold || -99) > 28) { S.sickTold = N; news(S, `${top[0] === 'flu' ? 'Flu' : top[0] === 'cold' ? 'A heavy cold' : 'A stomach bug'} is going round ${LOCALE.name}. ${top[1]} people are in bed with it.`, 'health', null, 1); }
}
export const goesInIll = (S, p) => p.ill && p.ill.d < 6 && p.hurt < 15 && (hash(p.id, S.day) < (1 - S.laws.sickPay / 100) * (p.money < 300 ? .95 : .55)); // cannot afford the day off
export const sickDay = (S, p) => p.job && (p.ill || p.hurt >= 30) ? p.job.wage * 8 * S.laws.sickPay / 100 * .8 : 0;

// ---- habits and long-term health
export const smokes = p => p.smoke ?? hash(p.id, 71) < .2;
export function afterPub(S, p) { p.drink = clamp((p.drink || 0) + (p.rules.dry ? 0 : p.mood < 42 ? 4 : 1.1), 0, 100); }
function bodyDaily(S, p, a) {
  const C = S.country, smoke = smokes(p) && a > 15, D = p.drink || 0; const polluted = C.d[LOCAL].pollution;
  const to = clamp(101 - Math.max(0, a - 32) * .62 - (smoke ? 13 : 0) - D * .16 - Math.max(0, polluted - 14) * .22 - (p.money < 0 ? 5 : 0) - (p.mood < 35 ? 6 : 0) + (p.sk.fitness - 40) * .13 + (S.laws.health - 100) * .05 - (p.chill ? 5 : 0), 5, 100);
  p.health = p.health === undefined ? to : lerp(p.health, to, .025); if (D) p.drink = Math.max(0, D - (.5 + S.laws.health / 260 + (p.mood > 60 ? .5 : 0))); p.sk.fitness = clamp(p.sk.fitness - .06, 0, 100);
  if (D > 62 && chance(.02)) { remember(S, p, 'I said one drink. It is never one drink.', -8); if (p.job) p.job.perf = clamp(p.job.perf - 5, 0, 100); }
  if (D > 55 && chance(.006 * S.laws.health / 100)) { p.drink = 12; remember(S, p, 'First week without a drink. The mornings are huge.', 14); }
  if (S.laws.drugs && a > 16 && a < 42 && p.tr.disc < .42 && chance(.006 * S.laws.drugs)) { p.drink = Math.min(100, D + 12); if (chance(.3)) remember(S, p, 'It is legal now, so why not. Then again on Sunday.', p.tr.calm > .5 ? 4 : -4); }
  if (smoke && a > 20 && chance(.0012 * (.4 + S.laws.health / 100))) { p.smoke = false; remember(S, p, 'Gave up smoking. Ask me tomorrow.', 7); }
  if (a > 13 && a < 24 && !smoke && chance(.0004)) { p.smoke = true; remember(S, p, 'Had a cigarette behind the shops. Coughed for a week.', -2); }
}
export const frail = (p, a) => clamp(Math.exp(((95 - Math.max(0, a - 32) * .62) - (p.health ?? 90)) / 20), .45, 3.2); // how much likelier than usual to fall ill or die
export function bills(S, p, a, mates) { // heating: the colder the week and the dearer the power, the bigger the bill
  const c = S.season.cold, v = 2.2 * S.country.energy * c / mates; if (p.flat < 0) { p.chill = c > .3 ? 1 : 0; return v; }
  const poor = p.money < 30 && c > .35; if (poor && !p.chill && a > 15) remember(S, p, 'Wearing my coat indoors. The meter eats money.', -9); p.chill = poor ? 1 : 0; return poor ? v * .3 : v;
}

// ---- ambitions: something each adult is working towards, which nudges what they choose to do
const AIMS = {
  love: { w: (S, p) => p.partner ? 0 : 2, t: () => 'find somebody to share life with', done: (S, p) => !!p.partner, joy: 'I stopped looking and there they were.' },
  promo: { w: (S, p) => p.job && p.job.lvl < 4 ? 2 : 0, t: () => 'be promoted', done: (S, p) => p.job && p.job.lvl > (p.aim.v || 0), v: (S, p) => p.job.lvl, joy: 'I set out to be promoted and I did it.' },
  save: { w: (S, p) => p.money > 0 && p.money < 9000 ? 1.6 : 0, t: p => `save £${p.aim.v.toLocaleString('en-GB')}`, v: (S, p) => Math.round((p.money * 1.4 + 900) / 100) * 100, done: (S, p) => p.money >= p.aim.v, joy: 'I hit my savings target. I checked it three times.' },
  fit: { w: (S, p) => p.sk.fitness < 60 && p.hurt < 10 ? 1.4 : 0, t: () => 'get properly fit', done: (S, p) => p.sk.fitness > 66, joy: 'Ran all the way round without stopping.' },
  learn: { w: (S, p) => 1 + p.tr.curious, t: p => `get good at ${p.aim.v}`, v: () => pick(SKILLS.filter(k => k !== 'fitness')), done: (S, p) => p.sk[p.aim.v] > (p.aim.g ||= Math.min(94, p.sk[p.aim.v] + 14)), joy: 'Months of practice, and today it finally looked easy.' },
  friends: { w: (S, p) => p.tr.out > .4 ? 1.2 : .5, t: () => 'have three friends to count on', done: (S, p) => Object.values(p.rel).filter(r => r.k === 'friend' && r.a > 58).length >= 3, joy: 'Three people I could ring at midnight. I counted.' },
  home: { w: (S, p) => p.par.some(i => S.byId.get(i)?.flat === p.flat) ? 3 : 0, t: () => 'have a place of their own', done: (S, p) => p.flat >= 0 && !p.par.some(i => S.byId.get(i)?.flat === p.flat), joy: 'My own front door. My own terrible curtains.' },
  peace: { w: (S, p) => Object.values(p.rel).some(r => r.a < -30) ? 1.3 : 0, v: (S, p) => +Object.entries(p.rel).filter(([i, r]) => r.a < -30 && S.byId.get(+i)?.alive).map(x => x[0])[0] || 0, t: (p, S) => `make up with ${S.byId.get(p.aim.v)?.fn || 'an old friend'}`, done: (S, p) => p.rel[p.aim.v]?.a > 5, joy: 'We shook hands. Neither of us could remember how it began.' },
};
export const aimText = (S, p) => p.aim && AIMS[p.aim.k] ? AIMS[p.aim.k].t(p, S) : '';
function aimWeek(S, p, a) {
  if (a < 17 || p.jail) return; const A = p.aim && AIMS[p.aim.k];
  if (A) { if (A.done(S, p)) { remember(S, p, A.joy, 15); p.mood = clamp(p.mood + 5, 0, 100); p.won = (p.won || 0) + 1; p.aim = null; } else if (S.day - p.aim.t > 170) { if (chance(.3)) { remember(S, p, `I don’t think I’ll ever ${A.t(p, S).replace('their', 'my')}. That’s all right. Is it?`, -9); p.aim = null; } } else if (p.aim.k === 'peace' && p.rel[p.aim.v]) p.rel[p.aim.v].a += 3 * p.tr.kind; return; }
  if (!chance(.35)) return; const o = Object.entries(AIMS).map(([k, x]) => [x.w(S, p), k]).filter(x => x[0] > 0); if (!o.length) return; const k = weighted(o); p.aim = { k, t: S.day }; const v = AIMS[k].v?.(S, p); if (v !== undefined) { if (k === 'peace' && !v) { p.aim = null; return; } p.aim.v = v; } if (k !== 'learn' && AIMS[k].done(S, p)) p.aim = null;
}
export const pull = (p, c) => { const k = p.aim?.k; return k === 'fit' ? (c === 'run' || c === 'football' ? 2.2 : c === 'pub' ? .6 : 1) : k === 'save' ? (c === 'pub' || c === 'cinema' || c === 'cafe' ? .4 : 1) : k === 'love' || k === 'friends' ? (c === 'pub' || c === 'cafe' || c === 'natter' ? 1.6 : 1) : k === 'learn' ? (c === 'home' ? 1.5 : 1) : 1; };

// ---- pets
const DOGS = 'Biscuit Pickle Bramble Gravy Tinker Moss Dumpling Scout Nettle Captain Sprout Waffles Button Fergus Olive'.split(' '), CATS = 'Smudge Pepper Mabel Socks Treacle Ghost Marmalade Inky Duchess Crumb Tansy Magpie Soot Clementine'.split(' ');
export function petOf(S, f) { const h = S.hh[f]; if (!h) return null; if (h.pet === undefined) { const q = hash(f, 77); h.pet = q < .28 ? { k: 'dog', n: DOGS[Math.floor(hash(f, 78) * DOGS.length)], b: S.day - Math.floor(hash(f, 79) * 800) } : q < .5 ? { k: 'cat', n: CATS[Math.floor(hash(f, 78) * CATS.length)], b: S.day - Math.floor(hash(f, 79) * 900) } : null; } return h.pet; }
export const hasDog = (S, p) => p.flat >= 0 && petOf(S, p.flat)?.k === 'dog';
function petsDaily(S, at) {
  for (const [f, ps] of at) { const h = S.hh[f]; if (!h) continue; const t = petOf(S, f), big = ps.filter(p => ageOf(p, S.day) > 4);
    if (t) { const y = (S.day - t.b) / YEAR; if (y > 9 && chance(.0009 * (y - 8) ** 1.6)) { h.pet = null; h.miss = S.day; for (const p of big) remember(S, p, `${t.n} died. The ${t.k === 'dog' ? 'lead is still on its hook' : 'windowsill is empty'}.`, -20); } else if (chance(.01) && big.length) remember(S, pick(big), t.k === 'dog' ? pick([`${t.n} greeted me like I’d been at sea.`, `${t.n} ate my left shoe. Only the left.`]) : pick([`${t.n} sat on me, so I was late. Worth it.`, `${t.n} brought me a mouse. Generous.`]), 6); }
    else if (big.length && S.day - (h.miss || -99) > 40 && chance(.0012)) { const w = big.reduce((a, b) => a.money > b.money ? a : b); if (w.money > 400) { const k = chance(.55) ? 'dog' : 'cat', n = pick(k === 'dog' ? DOGS : CATS); h.pet = { k, n, b: S.day - 20 }; w.money -= 150; for (const p of big) remember(S, p, `We got a ${k}. ${n}. Look at that face.`, 17); } } }
}

// ---- gatherings: weddings, funerals and the days everybody comes out for
// S.does: { k, day, m (minute), len, place, act, who: [ids, empty = anyone], name, pull }
const does = S => (S.does ||= []);
export const circle = (S, p, min) => [...new Set([p.partner, ...p.par, ...p.kids, ...Object.entries(p.rel).filter(([, r]) => r.a > min || r.k === 'family').map(x => +x[0])])].filter(i => i && S.byId.get(i)?.alive && S.byId.get(i).d === LOCAL);
export function wedding(S, a, b) { const d = S.day + ((5 - dowOf(S.day) + 7) % 7 || 7), who = [...new Set([a.id, b.id, ...circle(S, a, 35), ...circle(S, b, 35)])]; does(S).push({ k: 'wedding', day: d, m: 840, len: 50, place: 'hall', act: 'wedding', who, name: `${a.fn} and ${b.fn}`, pair: [a.id, b.id] }); }
export function funeral(S, p) { if (p.d !== LOCAL || S.dis) return; const who = circle(S, p, 30); if (!who.length) return; does(S).push({ k: 'funeral', day: S.day + irange(4, 6), m: 660, len: 45, place: 'square', act: 'funeral', who, name: name(p), of: p.id }); }
const YEARLY = { // day of the year: what happens
  9: { k: 'lanterns', m: 1080, len: 80, place: 'park', act: 'fair', name: 'Lantern Night', pull: .4, say: 'Paper lanterns and hot plums at dusk.' }, 40: { k: 'sports', m: 1020, len: 100, place: 'yard', act: 'fair', name: 'School sports day', pull: .16, kids: 1, say: 'Sack races, egg and spoon, one broken trophy.' },
  47: { k: 'fair', m: 960, len: 170, place: 'park', act: 'fair', name: 'the Summer Fair', pull: .5, say: 'Coconuts, cake and a brass band.' }, 61: { k: 'harvest', m: 1000, len: 90, place: 'square', act: 'fair', name: 'Harvest Supper', pull: .3, say: 'One long table and everybody brings a dish.' }, 83: { k: 'year', m: 1395, len: 75, place: 'square', act: 'fair', name: 'New Year in the square', pull: .4, say: 'The whole town counting backwards.' },
};
function gatherDaily(S) { // runs at midnight: who has come and gone, and what is on tomorrow
  const N = S.day, D = does(S); for (const e of D) if (e.day === N - 1) {
    if (e.k === 'wedding') { const [a, b] = e.pair.map(i => S.byId.get(i)), n = e.came || 0; if (a && b) for (const p of [a, b]) remember(S, p, n > 5 ? `${n} people came to our wedding and every one of them danced.` : 'A tiny wedding. Just right.', 20); }
  }
  S.does = D.filter(e => e.day >= N); const y = YEARLY[N % YEAR]; if (y && !S.dis && (S.laws.curfew === 0 || y.m + y.len < [0, 1380, 1260, 1140][S.laws.curfew])) { S.does.push({ ...y, day: N, who: [] }); news(S, `Today: ${y.name}. ${y.say}`, 'local', null, 1, y.place); }
  else if (y && !S.dis) news(S, `${y.name[0].toUpperCase() + y.name.slice(1)} is cancelled because of the curfew.`, 'politics', null, 1);
  if (dowOf(N) === 5 && !S.dis) S.does.push({ k: 'market', day: N, m: 570, len: 210, place: 'square', act: 'market', who: [], name: 'Saturday market', pull: .16 });
}
export const dayOff = (S, p, day) => does(S).some(e => e.day === day && e.who.includes(p.id) && (e.pair?.includes(p.id) || e.k === 'funeral' && (p.rel[e.of]?.k === 'family' || p.rel[e.of]?.k === 'partner') || e.k === 'wedding' && hash(p.id, day) < .6));
export function plan(S, p, day, t, { add, H, stay, max }) { // slot a gathering into the free part of the day
  if (stay || S.dis || S.weather.k === 'fog') return t; const a = ageOf(p, S.day); if (a < 4) return t; const wet = S.weather.k === 'rain' || S.weather.k === 'snow' ? .4 : 1;
  for (const e of [...does(S)].filter(e => e.day === day).sort((x, y) => x.m - y.m)) {
    const late = e.k === 'market' || e.k === 'fair' ? e.len * .7 : 8, at = Math.max(e.m + hash(p.id, day) * (e.k === 'market' ? 120 : 12), t); if (at > e.m + late || e.k !== 'year' && at > max - 20 || e.k === 'year' && a < 9) continue;
    if (e.who.length ? !e.who.includes(p.id) : hash(p.id * 3, day) > e.pull * wet * (.6 + p.tr.out * .8) * (e.kids ? (a < 16 ? 3 : p.kids.length ? 2 : .2) : 1)) continue; if (e.who.length && !e.pair?.includes(p.id) && hash(p.id, day + 5) > .85) continue;
    e.came = (e.came || 0) + 1; const len = e.k === 'market' ? 25 + hash(p.id, day + 1) * 40 : e.k === 'fair' ? 50 + hash(p.id, day + 1) * 90 : e.len; if (at > t + 5) add(t, 'home', H); add(at, e.act, e.place); if (e.k === 'wedding') { add(at + len, 'wedding', 'd:' + places.hall.doors[0]); t = at + len + 25; } else t = at + len + 5;
    if (e.k === 'wedding' && a > 15 && isOpen(S, 'pub')) { add(t, 'party', 'pub'); t += 150; } else if (e.k === 'funeral' && a > 17 && isOpen(S, 'cafe')) { add(t, 'eat', 'cafe'); t += 50; } if (e.k === 'year') { add(t, 'sleep', H); }
  } return t;
}
export const ACTFX = { wedding: [-2, 0, 14, 16], funeral: [-3, -3, 9, -7], party: [-5, 5, 18, 20], fair: [-4, 5, 13, 18], market: [-3, 5, 8, 7], ward: [4, 4, 2, -3] };
export function finished(S, p, h) { // something is over: what it leaves behind
  const A = p.act; if (A === 'pub' || A === 'cafe' || A === 'cinema' || A === 'party' || A === 'fair') S.outings = (S.outings || 0) + 1; if (A === 'pub' || A === 'party') afterPub(S, p);
  if (A === 'market') { const v = Math.min(18, Math.max(0, p.money * .05)); p.money -= v; const k = S.hh[p.flat]; if (k) k.food = Math.min(12, k.food + 2); spend(S, 'shop', -v * .3); if (chance(.05)) remember(S, p, pick(['Bought cheese from a man who talked to the cheese.', 'Got a coat at the market for almost nothing.', 'The market smelled of oranges and rain.']), 6); }
  else if (A === 'fair' && chance(.4)) remember(S, p, pick(['Won a goldfish-shaped cushion at the fair.', 'The band played our song, badly, and everyone sang.', 'Danced in the square with people I only knew by sight.', 'Ate far too much. No regrets.']), 11);
  else if (A === 'wedding') remember(S, p, pick(['Cried at the vows. Blamed the confetti.', 'What a wedding. My feet are ruined.']), 10); else if (A === 'funeral' && h > .3) remember(S, p, pick(['Said goodbye today. The sun came out, which felt rude.', 'We told stories about them until it stopped hurting for a minute.']), -4);
}

// ---- spells of weather that change how everybody lives for a few days
const SPELL = { heat: { off: 9, news: 'A heatwave has settled over the town. Drink water and check on the old.' }, freeze: { off: -9, news: 'A hard freeze is coming. Pipes, pavements and gas bills beware.' }, storm: { off: 0, news: 'Storm warning. Tie down the bins and stay in if you can.' } };
export function weather(S, W) { // every hour, after the day's temperature is worked out
  const P = S.spell; if (!P) return; if (S.t >= P.until) { S.spell = null; if (P.k === 'freeze') news(S, 'The thaw is here. Gutters running everywhere.', 'local'); return; } W.temp += SPELL[P.k].off * Math.min(1, (S.t - P.t) / 600, (P.until - S.t) / 600); if (P.k === 'heat') { W.k = 'clear'; W.until = Math.max(W.until, S.t + 60); } else if (P.k === 'storm') { W.k = W.temp < .5 ? 'snow' : 'rain'; W.until = Math.max(W.until, S.t + 60); if (chance(.05 * (1.2 - S.country.reliable * .6)) && !S.out) { S.out = 1; news(S, 'The storm has brought a line down. No power across the district.', 'energy', null, 1); } }
}
export const snowDay = (S, day) => S.snowDay === day;
function spellDaily(S, A) {
  const N = S.day, s = S.season, P = S.spell; if (!P && !S.dis && chance(.022)) { const k = weighted([[s.warm > .6 ? 3 : 0, 'heat'], [s.cold > .6 ? 3 : 0, 'freeze'], [1.2, 'storm']]); S.spell = { k, t: S.t, until: S.t + DAY * (k === 'storm' ? range(.8, 1.8) : range(3, 7)) }; news(S, SPELL[k].news, 'local', null, 1); }
  if (P?.k === 'heat') for (const p of A) { const a = ageOf(p, N); if (a > 68 && !p.ill && chance(.012 * frail(p, a))) { p.ill = { n: 'heat exhaustion', d: 4, r: .006 }; remember(S, p, 'The flat was an oven. The room started to tilt.', -11); } else if (a > 4 && a < 14 && chance(.05)) remember(S, p, 'Ice lolly for breakfast. ICE LOLLY. FOR BREAKFAST.', 9); }
  if ((S.snow > .55 || P?.k === 'freeze' && S.snow > .3) && dowOf(N) < 5 && S.snowDay !== N - 1 && chance(.5) && !S.dis) { S.snowDay = N; news(S, `${places.school.name} is closed. Snow day!`, 'local', null, 1, 'school'); for (const p of A) { const a = ageOf(p, N); if (a > 4 && a < 17) remember(S, p, 'SNOW DAY.', 13); } }
  if (P?.k === 'storm' || P?.k === 'freeze' || S.snow > .5) for (const p of A) if (!p.hurt && chance(.0006 * (ageOf(p, N) > 65 ? 3 : 1))) { p.hurt = irange(15, 40); remember(S, p, P?.k === 'storm' ? 'A roof tile missed my head and found my shoulder.' : 'Went over on the ice in front of the whole bus queue.', -10); }
}
// ---- money that lasts: homes people own, savings that grow, spending that rises with pay, and the bill you did not see coming
export const homeValue = (S, f) => Math.round((36000 + (f % 5) * 6000) * DISTRICTS[LOCAL].w ** 1.4 * (1 + (100 - (S.country.homes ?? 100)) * .008) * (.45 + .55 * (S.country.living ?? 100) / 100) / 100) * 100;
const firmValue = (S, id) => { const f = S.firms?.[id]; return f && !f.shut ? Math.round(f.h * (id === 'works' || id === 'office' ? 900 : 260) / 100) * 100 : 0; };
export const equity = (S, p) => (p.own ? Math.max(0, homeValue(S, p.own.f) - p.own.left) : 0) + (p.biz ? firmValue(S, p.biz) : 0);
export const worth = (S, p) => p.money + equity(S, p);
const buy = (S, p, paid) => { const v = homeValue(S, p.flat); p.own = { f: p.flat, left: Math.max(0, Math.round(v - paid)), pay: Math.round(Math.max(0, v - paid) * .0044) }; };
export function deeds(S) { // who owns their home when you first arrive, and who owns the shops
  S.deeds ||= {}; if (S.deeds[LOCAL]) return; S.deeds[LOCAL] = 1; const at = new Map(); for (const p of S.people) if (p.alive && p.d === LOCAL && p.flat >= 0 && ageOf(p, S.day) > 25 && !at.has(p.flat)) at.set(p.flat, p);
  for (const [f, p] of at) { const a = ageOf(p, S.day); if (hash(f, 301) < clamp((a - 24) * .013, 0, .58) * (p.job || a > 60 ? 1 : .4)) buy(S, p, homeValue(S, f) * clamp((a - 24) * .026 + hash(f, 302) * .15, .1, 1)); }
}
export function purse(S, p, a, mates, rent) { // once a day for every adult
  const got = p.got || 0, C = S.country; p.got = 0; p.pay = lerp(p.pay ?? (p.job ? p.job.wage * 5.2 : got), got, .1); p.money -= Mind.fee(S, p, S.day - 1);
  const spare = p.pay - rent - 15; if (spare > 0 && p.money > 250) { const keep = clamp(.03 + p.tr.disc * .3 + (p.aim?.k === 'save' ? .2 : 0) + (p.money < 1500 ? .08 : 0), .04, .6); p.money -= spare * (1 - keep); }
  if (p.money > 3000) p.money += (p.money - 3000) * .0007 * clamp((C.gdp - 60) / 40, -1, 1.4); if (p.money > 1500 && p.pay < 12 && !p.job) p.money -= Math.min(14, (p.money - 1500) * .002); // living off savings
  if (Mind.off(S, p, S.day - 1) && p.job) p.money += p.job.wage * 8 * .55; // parental pay
  if (chance(.0026)) { const v = irange(140, 950) * C.prices; p.money -= v; remember(S, p, pick(['The boiler died. Of course it did, in the one week I had plans.', 'A tooth. One tooth. That was the holiday money.', 'The washing machine flooded the flat below.', 'The car failed on everything except the seat belts.', 'Paid the fine, then the fine for paying late.']), p.money < 0 ? -14 : -7); if (p.money < 0 && chance(.5)) remember(S, p, 'Borrowed it from the sort of people who smile a lot.', -11); }
  if (p.own) { const o = p.own; if (o.f !== p.flat) { const v = homeValue(S, o.f), ruin = S.bld[flatInfo(o.f).b.idx]?.hp < 40; p.money += Math.max(0, (v - o.left) * (ruin ? .5 : .97)); p.own = null; if (p.d === LOCAL && a > 20) remember(S, p, ruin ? 'The insurance paid half. Half of a home.' : 'Sold the flat. Handed over the keys and cried on the stairs.', ruin ? -12 : -2); }
    else { o.left = Math.max(0, o.left - o.pay / 7 * .62); if (!o.left && o.pay) { o.pay = 0; remember(S, p, 'Paid it off. Every brick of this place is ours.', 24); } if (p.money < -2600 && p.flat >= 0 && !S.dis && chance(.06)) { news(S, `The bank has taken ${name(p)}’s flat in ${flatInfo(p.flat).b.name}.`, 'local', p.id); p.money += Math.max(0, homeValue(S, o.f) * .85 - o.left); p.own = null; remember(S, p, 'The bank took the flat. I left the plants for whoever is next.', -30); p.flat = -1; } } }
  else if (a > 23 && p.flat >= 0 && p.job && p.d === LOCAL && !S.dis && !S.byId.get(p.partner)?.own && !p.par.some(i => S.byId.get(i)?.flat === p.flat)) { const v = homeValue(S, p.flat), dep = v * .13; if (p.money > dep + 700 && chance(.03)) { p.money -= dep; buy(S, p, dep); remember(S, p, 'We bought it. The flat is ours, and the damp is ours too.', 22); if (S.faved.includes(p.id)) news(S, `${name(p)} bought ${flatInfo(p.flat).label}.`, 'local', p.id); } }
}
function owners(S) { // every local business belongs to somebody, and they live off how it does
  for (const id of FIRMS) { const f = firms(S)[id]; let o = f.own && S.byId.get(f.own); if (f.shut || o && (!o.alive || o.d !== LOCAL)) { if (o) o.biz = null; if (f.shut && o?.alive) { o.money -= 2500; remember(S, o, `${places[id].name} was mine and I lost it.`, -30); } f.own = 0; o = null; }
    if (!f.own && !f.shut) { const c = S.people.filter(p => p.alive && p.d === LOCAL && !p.biz && !p.jail && ageOf(p, S.day) > 32 && ageOf(p, S.day) < 68).sort((a, b) => b.money - a.money).slice(0, 14); if (c.length) { o = pick(c); f.own = o.id; o.biz = id; if (S.day > 80) remember(S, o, `${places[id].name} is mine now. I keep reading the sign.`, 16); } }
    if (o) o.money += (f.h - 42) * (id === 'works' || id === 'office' ? 34 : 11) * (1 - S.laws.incomeTax / 100 * 1.2); }
}
// ---- couples drift towards how well they really suit each other, and hard times pull at them
export function together(S, p, q, r, r2) {
  const suit = 1 - (Math.abs(p.tr.out - q.tr.out) + Math.abs(p.tr.kind - q.tr.kind) + Math.abs(p.tr.curious - q.tr.curious)) / 1.2 + (p.hob.some(h => q.hob.includes(h)) ? .15 : 0), low = Math.min(p.mood, q.mood), small = p.kids.some(i => { const k = S.byId.get(i); return k?.alive && S.day - k.born < 170; });
  const to = 34 + suit * 46 + hash(p.id, q.id) * 34 - 14 + Math.min(low - 52, 8) * .9 - (p.money < 0 || q.money < 0 ? 13 : 0) - ((p.drink || 0) > 55 || (q.drink || 0) > 55 ? 12 : 0) - (small ? 6 : 0) - (p.aff || q.aff ? 16 : 0) + Math.min(10, (S.day - (r.since || 0)) / 84);
  for (const x of [r, r2]) x.a = clamp(x.a + (to - x.a) * (x.a > to ? .008 : .016) + (Math.random() + Math.random() + Math.random() - 1.5) * 2.7, -100, 100);
  for (const [x, y, rx, ry] of [[p, q, r, r2], [q, p, r2, r]]) {
    if (!x.aff) { if (rx.a < 44 && x.tr.disc < .55 && chance(.012)) { const c = Object.entries(x.rel).filter(([i, v]) => v.k === 'friend' && v.a > 38).map(([i]) => S.byId.get(+i)).filter(o => o?.alive && o.d === LOCAL && o.flat !== x.flat && ageOf(o, S.day) > 21 && ageOf(x, S.day) > 21 && Math.abs(ageOf(o, S.day) - ageOf(x, S.day)) < 14 && (x.gay ? o.sex === x.sex && o.gay : o.sex !== x.sex && !o.gay)); if (c.length) { const o = pick(c); x.aff = o.id; remember(S, x, `Something has started with ${o.fn}. I have told nobody.`, 9, o.id); } } }
    else if (chance(.022)) { const o = S.byId.get(x.aff); x.aff = null; ry.a -= range(35, 65); remember(S, y, `Found the messages between ${x.fn} and ${o?.fn || 'somebody'}. Read every one.`, -34, x.id); remember(S, x, `${y.fn} knows about ${o?.fn || 'it'}.`, -18, y.id); if (S.faved.includes(x.id) || S.faved.includes(y.id)) news(S, `${y.fn} has found out about ${x.fn} and ${o?.fn || 'somebody else'}.`, 'love', y.id, 1); }
    else if (chance(.012)) { remember(S, x, 'Ended it before anybody was hurt. I think.', -5, x.aff); x.aff = null; }
  }
}
// people get used to what they have, quickly to the good and slowly to the bad
const settle = p => { if (p.raw === undefined) return; const x = p.raw - 52; p.hab = clamp((p.hab || 0) + (x * (x > 0 ? .68 : .28) - (p.hab || 0)) * .025, -9, 26); };
export function inherit(S, p) { // what somebody leaves behind goes to the people they leave behind
  if (p.own) { const q = S.byId.get(p.partner); if (q?.alive && q.flat === p.flat && !q.own) q.own = p.own; else p.money += Math.max(0, homeValue(S, p.own.f) - p.own.left); p.own = null; } if (p.biz) { const f = S.firms?.[p.biz]; const h = [p.partner, ...p.kids].map(i => S.byId.get(i)).find(q => q?.alive && q.d === LOCAL && ageOf(q, S.day) > 17 && !q.biz); if (f) f.own = h ? h.id : 0; if (h) { h.biz = p.biz; remember(S, h, `${places[p.biz].name} is mine now. I would rather it was still ${p.fn}’s.`, -4, p.id); } p.biz = null; }
  const left = Math.round(p.money - 900); p.money = 0; if (left < 60) return; const live = i => { const q = S.byId.get(i); return q?.alive ? q : null; }, to = live(p.partner) ? [live(p.partner)] : p.kids.map(live).filter(Boolean); if (!to.length) return; const each = Math.round(left / to.length); for (const q of to) { q.money += each; if (each > 400 && ageOf(q, S.day) > 15) remember(S, q, `${p.fn} left me £${each.toLocaleString('en-GB')}. I would rather have them back.`, -3, p.id); }
}

// ---- crime ripples: victims harden, neighbours hear, shops lose stock, and people think twice about going out after dark
export function wronged(S, p, kind, v) {
  if (v?.alive) { v.auth = clamp(v.auth + .07, -1, 1); v.wary = S.day + 40; if (v.flat >= 0) for (const q of S.people) if (q.alive && q !== v && q.d === LOCAL && q.flat >= 0 && q.flat >> 4 === v.flat >> 4 && ageOf(q, S.day) > 15) { q.wary = S.day + 14; if (chance(.4)) remember(S, q, `${v.fn} downstairs was ${kind === 'burglary' ? 'burgled' : 'attacked'}. I checked my own lock twice.`, -4, v.id); } }
  if (kind === 'shoplifting') spend(S, 'shop', -irange(20, 90)); else if (kind === 'vandalism') spend(S, pick(['pub', 'cafe', 'shop', 'cinema']), -irange(60, 200));
}
export const nerve = (S, p, dark) => dark ? clamp(1.3 - S.country.crime / 210 - (S.laws.lamps ? 0 : .18) - (p.wary > S.day ? .45 : 0), .15, 1.1) : 1; // how willing somebody is to go out at night

// ---- moving away: when a town stops working for people, they go
function leaving(S, A) {
  if (S.dis || S.day % 2) return; const N = S.day, gone = new Set(); for (const p of A) {
    const a = ageOf(p, N); if (a < 19 || !p.alive || gone.has(p.id) || p.jail || p.duty || S.faved.includes(p.id) || p.d !== LOCAL) continue;
    p.fed = clamp((p.fed || 0) + (p.mood < 36 ? 2 : p.mood < 46 ? .6 : -1.2) + (!p.job && a < S.laws.pension ? .5 : 0) + (p.money < 0 ? .6 : 0) + (p.flat < 0 ? 1 : 0), 0, 100); if (p.fed < 34 || !chance(.07)) continue;
    const fam = [p, ...A.filter(q => q !== p && q.flat === p.flat && p.flat >= 0 && (q.id === p.partner || p.kids.includes(q.id) && ageOf(q, N) < 18))]; if (fam.some(q => S.faved.includes(q.id) || q.jail || q.duty)) continue;
    const best = S.country.d.map((d, i) => [i === LOCAL ? 0 : Math.max(.1, d.mood[5] - 45), i]), to = weighted(best), why = !p.job && a < S.laws.pension ? 'No work here' : p.flat < 0 ? 'Nowhere to live here' : p.money < 0 ? 'Could not afford to stay' : 'Had enough of this place';
    const g = a >= 65 ? 10 : p.job && p.job.wage > 24 ? 6 : p.job ? 3 : 8; S.country.d[to].count[g] += fam.length; news(S, `${fam.length > 1 ? `The ${p.ln} household has` : `${name(p)} has`} left for ${DISTRICTS[to].n}. “${why},” ${p.fn} said.`, 'local', null, 0);
    for (const q of fam) { gone.add(q.id); for (const i in q.rel) { const o = S.byId.get(+i); if (o?.alive && !fam.includes(o) && o.rel[q.id]?.a > 45) remember(S, o, `${q.fn} moved away. We said we would visit.`, -9, q.id); } q.d = to; q.flat = -1; q.car = -1; q.job = q.job && q.job.b === 'away' ? q.job : null; q.moved = N; q.own = null; if (q.biz) { const f = S.firms?.[q.biz]; if (f) f.own = 0; q.biz = null; } }
  } return gone;
}

// ---- the pulse of the town, and what each law change did to it
const VITAL = { mood: ['Mood', 1, 2], jobless: ['Out of work', -1, 1.2, '%'], sick: ['Ill', -1, .8, '%'], health: ['Health', 1, .6], trade: ['Pub, cafe and cinema trade', 1, 7, '%'], crime: ['Crime', -1, 2], approval: ['Approval', 1, 2.5, '%'], out: ['Evenings out', 1, 6, '%'], broke: ['People in debt', -1, 1, '%'] };
function pulse(S, A) {
  const ad = A.filter(p => ageOf(p, S.day) > 17), force = ad.filter(p => ageOf(p, S.day) < S.laws.pension), F = firms(S), n = A.length || 1, avg = (l, g) => l.reduce((s, p) => s + g(p), 0) / (l.length || 1), three = ['pub', 'cafe', 'cinema'].map(k => F[k].shut ? 0 : F[k].last ?? 1);
  const now = { mood: avg(A, p => p.mood), jobless: avg(force, p => p.job ? 0 : 100), sick: (S.sick || 0) * 100, health: avg(A, p => p.health ?? 90), trade: three.reduce((a, b) => a + b) / 3 * 100, crime: S.country.crime, approval: S.country.approval, out: (S.outings || 0) / n * 100, broke: avg(ad, p => p.money < 0 ? 100 : 0) }; S.outings = 0;
  if (!S.vital) S.vital = now; else for (const k in now) S.vital[k] = lerp(S.vital[k] ?? now[k], now[k], .22); const V = S.vital;
  for (const e of S.effects || []) if (!e.out && S.day >= e.day + 14) {
    e.out = Object.entries(VITAL).map(([k, [label, good, min, unit = '']]) => { const d = V[k] - e.was[k]; return [label, Math.round(d * 10) / 10, unit, d * good > 0 ? 1 : -1, Math.abs(d) / min]; }).filter(x => x[4] >= 1).sort((a, b) => b[4] - a[4]).slice(0, 4).map(x => x.slice(0, 4)); if (e.out.length) news(S, `Two weeks since the change to ${LAW[e.id].name.toLowerCase()}: ${e.out.slice(0, 2).map(x => `${x[0].toLowerCase()} ${x[1] > 0 ? 'up' : 'down'} ${Math.abs(x[1])}${x[2]}`).join(', ')}.`, 'politics', null, 0);
  }
}
export function lawChanged(S, id, old, v) { S.effects ||= []; const e = S.effects.find(e => e.id === id && !e.out); if (e) { e.v = v; if (e.old === v) S.effects.splice(S.effects.indexOf(e), 1); return; } if (S.vital) S.effects.unshift({ id, old, v, day: S.day, was: { ...S.vital } }); if (S.effects.length > 12) S.effects.pop(); }

// ---- once a day, and once a week
export function daily(S) {
  firms(S); const N = today = S.day, A = S.people.filter(p => p.alive && p.d === LOCAL), at = new Map();
  for (const p of A) {
    const a = ageOf(p, N); bodyDaily(S, p, a); if (a > 4) settle(p); if (p.flat >= 0) { if (!at.has(p.flat)) at.set(p.flat, []); at.get(p.flat).push(p); } if (a > 17) spend(S, 'shop', 8.5 * S.country.prices * (p.money < 0 ? .6 : 1)); if ((p.id + N) % 7 === 0) aimWeek(S, p, a);
    if (a < 15 && p.par.length) { const q = S.byId.get(p.par[(N + p.id) % p.par.length]); if (q?.alive) { p.tr.calm = clamp(p.tr.calm + (q.mood - 55) * .00006, .04, .96); p.tr.kind = clamp(p.tr.kind + ((p.rel[q.id]?.a ?? 50) - 50) * .00005, .04, .96); if (q.edu > 60) p.tr.curious = clamp(p.tr.curious + .0004, .04, .96); } } // children grow into the home they have
  }
  const c = S.country.cyc || 0, was = S.times || 0, now = c < -.05 ? -1 : c > .045 ? 1 : Math.abs(c) < .02 ? 0 : was; if (now !== was) { S.times = now; news(S, now < 0 ? 'Merrow has slipped into a recession. Orders are drying up.' : now > 0 ? 'The economy is booming. Firms cannot hire fast enough.' : was < 0 ? 'The recession is over, say the economists.' : 'The boom is cooling off.', 'work', null, 1); }
  bugsDaily(S, A); spellDaily(S, A); petsDaily(S, at); gatherDaily(S); pulse(S, A); const gone = leaving(S, A); if (dowOf(N) === 0) { firmsWeek(S); owners(S); } return gone;
}

// each town has its own businesses, diary, weather spell and pulse; half-measured law changes are dropped, since another town's figures would muddle them
const OWN = ['firms', 'does', 'spell', 'vital', 'sick', 'snowDay'];
export function leaveTown(S) { const o = {}; for (const k of OWN) { o[k] = S[k]; delete S[k]; } S.effects = (S.effects || []).filter(e => e.out); return o; }
export function arriveTown(S, o) { if (o) for (const k of OWN) if (o[k] !== undefined) S[k] = o[k]; if (S.does) S.does = S.does.filter(e => e.day >= S.day); if (S.spell && S.spell.until < S.t) S.spell = null; }

// ---- why somebody feels the way they do, strongest first, for the person screen: [[text, points]]
export function why(S, p) {
  const n = p.need, o = [], a = ageOf(p, S.day), add = (v, s) => { if (Math.abs(v) >= 1.2) o.push([s, v]); };
  if (n.energy < 35) add(-(35 - n.energy) * .42, 'Worn out'); if (n.food < 35) add(-(35 - n.food) * .5, 'Hungry'); if (n.social < 35) add(-(35 - n.social) * .42, 'Lonely'); if (n.fun < 35) add(-(35 - n.fun) * .3, 'Bored'); if (n.social > 75) add((n.social - 60) * .1, 'Good company'); if (n.fun > 75) add((n.fun - 60) * .1, 'Having fun');
  if (a >= 18) add(p.money < 0 ? -10 : p.money < 200 ? -5 : p.money > 6000 ? 4 : 0, p.money < 200 ? 'Money worries' : 'Money in the bank'); if (a >= 18 && !p.job && a < S.laws.pension) add(-4, 'Out of work'); if (p.job) add((p.job.perf - 50) * .06, p.job.perf > 50 ? 'Doing well at work' : 'Struggling at work');
  if (p.ill) add(-7, `Ill with ${p.ill.n === 'flu' ? 'flu' : 'a ' + p.ill.n}`); if (p.hurt > 5) add(-p.hurt * .22, 'In pain'); if (p.chill) add(-3, 'A cold home'); if ((p.drink || 0) > 60) add(-3, 'Drinking too much'); if (p.jail) add(-18, 'Locked up'); if (S.weather.k === 'rain') add(-1.5, 'Rain'); if (S.util.power < .5) add(-5, 'No power');
  if (Math.abs(p.hab || 0) > 2) add(-p.hab, p.hab > 0 ? 'Used to things being good' : 'Used to getting by'); if (a > 4 && (S.country.living ?? 100) < 93) add((S.country.living - 100) * .34, 'The country is getting poorer'); if (S.country.mod?.mood) add(S.country.mod.mood, S.country.mod.mood > 0 ? 'Good news about' : 'Bad news about');
  const w = p.partner && p.rel[p.partner]; if (w) add(w.a * .06, w.a > 0 ? 'Loved at home' : 'Trouble at home'); const m = [...p.mem].map(x => [x, x.v * Math.exp(-(S.t - x.t) / DAY / (2 + Math.abs(x.v) * .9)) * .5]).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, 3); for (const [x, v] of m) add(v, x.s);
  return o.sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, 6);
}
