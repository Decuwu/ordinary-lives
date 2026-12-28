// Elections and government. The parties are invented; each one's platform is a set of preferred values of real laws.
// Everything heavy happens once a day. State lives in S.pol and is created on first use, so old saves load.
import { clamp, chance, pick, hash, dayOf, YEAR } from './util.js';
import { LAWS, LAW, show, support, approve } from './laws.js';
import { DISTRICTS, GROUPS, LOCAL } from './country.js';
import { places } from './world.js';
import { ageOf, remember } from './people.js';
import { feat } from './text.js';
import { setLaw, news, isOpen } from './sim.js';

// l, a: where the party sits (economy, order). base: evens out the start. poor / rich / safety: who it pulls when money or fear bites.
export const PARTIES = [
  { n: 'Commonweal', col: '#e8835a', leader: 'Maudie Quennell', l: -.45, a: .05, base: -.05, poor: 1, rich: -.6, safety: .2,
    d: 'Share more, look after each other.', good: 'Better pay at the bottom, cheaper rent, stronger clinics and schools.', cost: 'Higher tax, dearer goods, and some employers hire less.',
    up: ['incomeTax', 'minWage', 'benefit', 'health', 'edu'], down: ['rentCap', 'pension'], // already past the target counts as done
    plan: { minWage: 15, health: 135, rentCap: 130, benefit: 140, incomeTax: 27, edu: 125, pension: 65 } },
  { n: 'Open Ledger', col: '#8fb0d3', leader: 'Corwin Ashdown', l: .5, a: -.15, base: .4, poor: -.4, rich: 1, safety: 0,
    d: 'Keep what you earn and get on with it.', good: 'Low tax, easier hiring, lighter rules and later nights.', cost: 'Thinner public services and less help when life goes wrong.',
    up: ['rentCap', 'pubClose', 'speed', 'nuclear'], down: ['incomeTax', 'minWage', 'benefit', 'health'], // already past the target counts as done
    plan: { incomeTax: 13, minWage: 10.5, rentCap: 200, benefit: 80, pubClose: 24, speed: 40, nuclear: 30, health: 90 } },
  { n: 'Lantern Union', col: '#f3b562', leader: 'Bettany Crale', l: .05, a: .5, base: 0, poor: 0, rich: 0, safety: 1,
    d: 'Safe streets and a country that is ready for anything.', good: 'More police, proper civil defence, earlier pensions.', cost: 'A stricter life, fewer newcomers and a bigger bill.',
    up: ['police', 'defence', 'health'], down: ['pension', 'pubClose'], // already past the target counts as done
    plan: { police: 135, defence: 120, sentence: 2, pension: 64, pubClose: 22, migration: 0, health: 115, drugs: 0 } },
  { n: 'Fair Wind', col: '#8fd3a0', leader: 'Idris Vantry', l: -.2, a: -.45, base: 0, poor: .2, rich: -.2, safety: 0,
    d: 'Clean air, shorter weeks, more say in your own life.', good: 'Clean power, more time off, later school, young people get a vote.', cost: 'Less output, dearer energy risks and dark still nights.',
    up: ['renew'], down: ['coal', 'speed', 'workDays'], // already past the target counts as done
    plan: { workDays: 4, coal: 5, renew: 55, schoolStart: 10, drugs: 1, voteAge: 16, speed: 25, migration: 2 } },
];
export const want = (q, id, cur) => q.up.includes(id) ? Math.max(cur, q.plan[id]) : q.down.includes(id) ? Math.min(cur, q.plan[id]) : q.plan[id];
const PULL = .55, SPREAD = .45; // weight of the manifesto, and how much individual taste varies
const CALL = 80; // polling day within the year: a Thursday in the last week
export const newLaws = S => { for (const l of LAWS) if (!(l.id in S.laws)) S.laws[l.id] = l.def; };

export function ensure(S) {
  if (S.pol) return S.pol;
  newLaws(S); let next = Math.floor(S.day / YEAR) * YEAR + CALL; while (next < S.day + 8) next += YEAR;
  return S.pol = { gov: -1, terms: 0, next, last: null, history: [], prop: null, ask: 0, blocked: {}, cheer: 0, auto: false, poll: null, prices: S.country.prices };
}
export const upgrade = S => { newLaws(S); ensure(S); };
export const campaign = S => { const P = ensure(S); return S.day >= P.next - 7 && S.day <= P.next; };
export const pollingDay = S => S.day === ensure(S).next;

// how much the voter f would gain from each platform, compared with the laws as they are
function gains(S, f) {
  return PARTIES.map(P => { let s = 0; for (const id in P.plan) if (LAW[id]) s += support(id, f, want(P, id, S.laws[id])) - support(id, f, S.laws[id]); return s * PULL - ((f.lean - P.l) ** 2 + (f.auth - P.a) ** 2) * .7; });
}
function appeal(S, g, money, app, mood) {
  const P = ensure(S), C = S.country, hard = C.shock * 2 + Math.max(0, C.u - 4.6) * .06 + Math.max(0, C.prices / P.prices - 1) * 4;
  return PARTIES.map((q, k) => {
    let u = g[k] + q.base + q.safety * C.fear * .9 + (money < 200 ? q.poor * .35 : money > 8000 ? q.rich * .35 : 0);
    if (k === P.gov) u += (app - 50) / 50 * 1.1 + (mood - 55) / 45 * .4 + P.cheer * .5 - .15 * P.terms - hard;
    else if (P.gov >= 0) u += (50 - app) / 50 * .25;
    return u;
  });
}
const personal = (S, p) => appeal(S, gains(S, feat(S, p)), p.money, p.app ?? 50, p.mood).map((u, k) => u - Math.log(-Math.log(clamp(hash(p.id, k + 11), 1e-6, 1 - 1e-6))) * SPREAD);
export const canVote = (S, p) => p.alive && ageOf(p, S.day) >= (S.laws.voteAge ?? 18);
export function intention(S, p) { // party index, or -1 for too young
  if (!canVote(S, p)) return p.vote = -1;
  const u = personal(S, p); return p.vote = u.indexOf(Math.max(...u));
}
const softmax = u => { const e = u.map(x => Math.exp(x / SPREAD)), s = e.reduce((a, b) => a + b); return e.map(x => x / s); };
const TILT = [.05, -.1, .05, 0, .1, .05, .25, .2, -.35, .1, .15, .2]; // each district's leaning towards order

// the whole country: every adult group in every district, spread over a range of opinions
function groupVotes(S, rain) {
  const C = S.country, L = S.laws, age = L.voteAge ?? 18, pts = [[-.45, .3], [0, .4], [.45, .3]];
  const mat = GROUPS.map(g => approve({ lean: 0, auth: 0, ...g }, L));
  return DISTRICTS.map((D, di) => {
    const d = C.d[di], votes = PARTIES.map(() => 0); let cast = 0, able = 0;
    GROUPS.forEach((g, i) => {
      const share = i === 0 ? 0 : i === 1 ? clamp((18 - age) / 8) : i === 2 ? clamp((24 - age) / 6) : clamp((66 - age) / 48 + (i === 10 ? 1 : 0));
      const n = d.count[i] * share; if (n <= 0) return;
      const app = clamp(50 + mat[i] * 22 + (d.mood[i] - g.m) * .8 - Math.max(0, C.debt - 100) * .05, 0, 100);
      const turn = clamp((i < 3 ? .46 : i === 10 ? .76 : .63) + Math.abs(app - 50) / 250 + C.shock * .05 - (rain ? .05 : 0), .2, .92);
      const inc = g.inc * D.w, money = g.inc < 300 ? 150 : g.inc > 1000 ? 12000 : 1500;
      for (const [dl, wl] of pts) for (const [da, wa] of pts) {
        const f = { age: i < 3 ? Math.max(g.age, age) : g.age, inc, work: !!g.work, retired: !!g.retired, car: !!g.car, kids: !!g.kids, gay: false, scared: !!S.dis, lean: (g.lean || 0) + (D.w - 1) * .6 + dl, auth: TILT[di] + (i === 10 ? .2 : i === 2 ? -.2 : 0) + da };
        const sh = softmax(appeal(S, gains(S, f), money, app, d.mood[i])); for (let k = 0; k < votes.length; k++) votes[k] += n * turn * wl * wa * sh[k];
      }
      cast += n * turn; able += n;
    });
    return { votes, cast, able };
  });
}
const percent = v => { const s = v.reduce((a, b) => a + b, 0); return v.map(x => s ? x / s * 100 : 100 / v.length); };
export const whole = sh => { const f = sh.map(Math.floor); let left = 100 - f.reduce((a, b) => a + b, 0); for (const i of sh.map((x, i) => i).sort((a, b) => (sh[b] % 1) - (sh[a] % 1))) { if (left-- <= 0) break; f[i]++; } return f; };

// count an election (real = true) or take a poll
export function count(S, real) {
  const P = ensure(S), rain = real && (S.weather.k === 'rain' || S.weather.k === 'snow'), ds = groupVotes(S, rain);
  const mine = PARTIES.map(() => 0); let voted = 0, able = 0;
  for (const p of S.people) { if (p.d !== LOCAL || !canVote(S, p)) continue; able++; const k = intention(S, p); if (!real || p.voted === P.next || p.act === 'vote') { mine[k]++; voted++; } }
  if (voted >= 50) { const d = ds[LOCAL], sh = percent(d.votes), my = percent(mine), turn = real ? voted / able : d.cast / d.able; d.cast = d.able * (d.cast / d.able + turn) / 2; d.votes = sh.map((x, k) => (x + my[k]) / 200 * d.cast); }
  const nat = PARTIES.map((q, k) => ds.reduce((s, d) => s + d.votes[k], 0)), cast = ds.reduce((s, d) => s + d.cast, 0), all = ds.reduce((s, d) => s + d.able, 0);
  return { day: S.day, shares: percent(nat), turnout: cast / all * 100, districts: ds.map(d => { const s = percent(d.votes); return s.indexOf(Math.max(...s)); }), local: voted ? percent(mine) : null, localVotes: voted, localAble: able };
}
export function elect(S) {
  const P = ensure(S), r = count(S, true), top = r.shares.indexOf(Math.max(...r.shares)), old = P.gov;
  r.day = P.next; r.winner = top; P.last = r; P.history.push({ day: r.day, winner: top, shares: r.shares.map(x => +x.toFixed(2)), turnout: +r.turnout.toFixed(1) }); if (P.history.length > 20) P.history.shift();
  P.terms = top === old ? P.terms + 1 : 0; P.gov = top; P.prop = null; P.blocked = {}; P.cheer = 0; P.prices = S.country.prices; P.ask = S.day + 3;
  while (P.next < S.day) P.next += YEAR;
  const q = PARTIES[top]; news(S, `${q.n} ${old === top ? 'holds on to' : 'wins'} the government with ${Math.round(r.shares[top])}% of the vote. Turnout ${Math.round(r.turnout)}%.`, 'politics', null, 1);
  S.country.approval = clamp(S.country.approval + 4, 0, 100);
  for (const p of S.people) if (p.alive && p.vote >= 0 && ageOf(p, S.day) >= (S.laws.voteAge ?? 18) && (p.voted === r.day || chance(.25))) {
    const won = p.vote === top, loser = PARTIES[p.vote].n;
    remember(S, p, won ? pick([`${q.n} got in. My lot, for once.`, `Stayed up for the count. ${q.n}! I made a noise the neighbours heard.`, `${q.leader} on the steps, waving. I believed it for a whole evening.`]) : pick([`${loser} lost. I went to bed before the speeches.`, `${q.n} got in. I ate cereal for tea and said nothing.`, `Lost again. ${q.leader} has the sort of smile that costs money.`]), won ? 8 : -7);
  }
  return r;
}
// ---- the government asks, the player decides
function step(l, cur, to) { if (l.type) return to; const d = to - cur; if (Math.abs(d) <= l.step * 2) return to; const s = Math.sign(d) * Math.max(l.step, Math.round(Math.abs(d) / 2 / l.step) * l.step); return +(cur + s).toFixed(2); }
export function propose(S) {
  const P = ensure(S); if (P.gov < 0) return null; const q = PARTIES[P.gov];
  const open = Object.keys(q.plan).filter(id => LAW[id] && S.laws[id] !== want(q, id, S.laws[id]) && !(S.day - P.blocked[id] < 28));
  if (!open.length) return null; const id = chance(.6) ? open[0] : pick(open), l = LAW[id];
  P.prop = { id, party: P.gov, from: S.laws[id], to: step(l, S.laws[id], want(q, id, S.laws[id])), made: S.day, until: S.day + 5 };
  if (!P.auto) news(S, `${q.n} wants to change the law. ${l.name}: ${show(l, P.prop.to)}. Your decision.`, 'politics', null, 1);
  return P.prop;
}
export function decide(S, yes) {
  const P = ensure(S), r = P.prop; if (!r) return false; const q = PARTIES[r.party], l = LAW[r.id];
  P.prop = null; P.ask = S.day + 5 + Math.floor(Math.random() * 6);
  if (yes) setLaw(S, r.id, r.to); else { P.blocked[r.id] = S.day; news(S, `Blocked: ${q.n}'s plan for ${l.name.toLowerCase()}.`, 'politics', null, 0); }
  P.cheer = clamp(P.cheer + (yes ? .2 : -.35), -1, 1);
  let mine = 0, all = 0;
  for (const p of S.people) if (canVote(S, p)) {
    all++; if ((p.vote ?? intention(S, p)) !== r.party) continue; mine++;
    p.app = clamp((p.app ?? 50) + (yes ? 9 : -14), 0, 100);
    if (chance(.5)) remember(S, p, yes ? `${q.n} said they would sort ${l.name.toLowerCase()}, and they did.` : `They blocked ${q.n} on ${l.name.toLowerCase()}. What did I vote for?`, yes ? 6 : -8);
  }
  if (all) S.country.approval = clamp(S.country.approval + (yes ? 5 : -8) * mine / all, 0, 100);
  return true;
}
// ---- hooks
export function daily(S) {
  const P = ensure(S);
  P.cheer *= .97;
  if (S.day > P.next) elect(S);
  for (const p of S.people) if (p.alive) intention(S, p);
  if (P.prop) { if (S.day >= P.prop.until) { news(S, `${PARTIES[P.prop.party].n} quietly dropped its plan for ${LAW[P.prop.id].name.toLowerCase()}.`, 'politics', null, 0); P.blocked[P.prop.id] = S.day; P.prop = null; P.ask = S.day + 6; } else if (P.auto) decide(S, true); }
  if (!P.prop && P.gov >= 0 && S.day >= P.ask && !campaign(S)) { if (propose(S) && P.auto) decide(S, true); }
  if (S.day === P.next - 7) news(S, `Campaign week. Merrow votes on Thursday.`, 'politics', null, 1);
  else if (campaign(S)) { const q = PARTIES[(P.next - S.day) % PARTIES.length], id = pick(Object.keys(q.plan)); if (LAW[id]) news(S, S.day === P.next ? 'Polls are open across Merrow.' : `${q.leader} of ${q.n} promises ${LAW[id].name.toLowerCase()}: ${show(LAW[id], q.plan[id]).toLowerCase()}.`, 'politics', null, 0); }
  const r = count(S, false); P.poll = { day: S.day, shares: r.shares, turnout: r.turnout };
}
export function plan(S, p, day, t, o) { // polling day: a short walk to the hall, when life allows
  const P = ensure(S); if (day !== P.next || o.stay || !canVote(S, p)) return t;
  const a = ageOf(p, day), keen = clamp(.45 + p.tr.disc * .35 + (a > 55 ? .2 : a < 25 ? -.12 : 0) + Math.abs((p.app ?? 50) - 50) / 150 - (S.weather.k === 'rain' ? .08 : 0), .15, .96);
  if (hash(p.id, day) > keen) return t;
  const at = isOpen(S, 'hall') ? 'hall' : isOpen(S, 'school') ? 'school' : null; if (!at) return t;
  const room = o.max - 25 - t; if (room < 0) return t;
  const go = t + hash(p.id, day + 1) * Math.min(room, 300);
  o.add(go, 'vote', at); return go + 20 + o.walkT(at) + 6;
}
export function voted(S, p) { // called as each activity ends
  if (p.act !== 'vote' || !p.alive) return; const P = ensure(S); if (dayOf(S.t - 180) !== P.next || p.voted === P.next) return;
  p.voted = P.next; const k = intention(S, p); if (k < 0) return; const q = PARTIES[k], hall = places.hall.name, first = ageOf(p, S.day) <= (S.laws.voteAge ?? 18) + 1;
  remember(S, p, first ? `My first vote. ${q.n}. I checked the box twice to be sure.` : pick([`Voted ${q.n} at ${hall}. The pencil was on a string.`, `Queued at ${hall} behind a man with a greyhound. Voted ${q.n}.`, `Put my cross by ${q.n} and folded it very small.`]), first ? 9 : 4);
}
export function chat(S, a, b) {
  if (!campaign(S) || !chance(.06) || !canVote(S, a) || !canVote(S, b)) return;
  const x = a.vote ?? intention(S, a), y = b.vote ?? intention(S, b), same = x === y;
  remember(S, a, same ? `${b.fn} is voting ${PARTIES[x].n} too. We agreed loudly.` : `${b.fn} is voting ${PARTIES[y].n}. I looked at them differently for a bit.`, same ? 4 : -3, b.id);
}
