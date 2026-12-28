// The Merrow league: one club per district, a match every Saturday, a champion each year.
import { clamp, chance, pick, hash, YEAR, yearOf } from './util.js';
import { DISTRICTS, LOCAL, distMood } from './country.js';
import { places } from './world.js';
import { ageOf, remember } from './people.js';
import { news, isOpen } from './sim.js';

const TAIL = ['United', 'City', 'Rovers', 'Harbour', 'Rangers', 'Athletic', 'Wanderers', 'Town', 'Wheelers', 'Albion', 'Miners', 'Borough'];
export const clubName = i => `${DISTRICTS[i].n} ${TAIL[i % TAIL.length]}`;
export const ROUNDS = 11; // everyone plays everyone once; the twelfth week is a rest
export function fixtures(r) { // circle method: six [home, away] pairs
  const ring = [...Array(11).keys()].map(i => 1 + (i + r) % 11), side = [0, ...ring], out = [];
  for (let i = 0; i < 6; i++) { const a = side[i], b = side[11 - i]; out.push((r + i) % 2 ? [b, a] : [a, b]); }
  return out;
}
export const matchDay = (season, r) => season * YEAR + r * 7 + 5;
const goals = m => { const L = Math.exp(-m); let k = 0, p = Math.random(); while (p > L && k < 9) { p *= Math.random(); k++; } return k; };
function playRound(S, r, live) {
  const Q = S.sport, str = i => (hash(i + 3, Q.season + 7) - .5) * 1.4 + (distMood(S.country.d[i]) - 55) / 35;
  const res = fixtures(r).map(([h, a]) => { const d = str(h) + .25 - str(a); return [h, a, goals(1.3 * Math.exp(d * .3)), goals(1.3 * Math.exp(-d * .3))]; });
  Q.rounds[r] = res;
  if (live) react(S, res);
  if (r === ROUNDS - 1) { const top = table(S)[0].club; Q.champions.unshift({ year: yearOf(Q.season * YEAR), club: top }); if (Q.champions.length > 20) Q.champions.pop(); if (live) crown(S, top); }
}
const due = (S, r) => S.day > matchDay(S.sport.season, r) || S.day === matchDay(S.sport.season, r) && S.t % 1440 >= 17 * 60;
export function ensure(S) {
  const season = Math.floor(S.day / YEAR);
  if (!S.sport) { S.sport = { season, rounds: [], champions: [] }; for (let r = 0; r < ROUNDS && due(S, r); r++) playRound(S, r, false); }
  if (S.sport.season !== season) { S.sport.season = season; S.sport.rounds = []; }
  return S.sport;
}
export function table(S) {
  const Q = S.sport || ensure(S), t = DISTRICTS.map((d, i) => ({ club: i, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }));
  for (const round of Q.rounds) for (const [h, a, x, y] of round || []) for (const [i, f, g] of [[h, x, y], [a, y, x]]) { const c = t[i]; c.p++; c.gf += f; c.ga += g; if (f > g) { c.w++; c.pts += 3; } else if (f === g) { c.d++; c.pts++; } else c.l++; }
  return t.sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || a.club - b.club);
}
export function clubOf(S, p) { // -1: not bothered
  if (p.club !== undefined) return p.club;
  const keen = p.hob.includes('football'), mum = S.byId.get(p.par[0]);
  if (mum && mum.club >= 0 && hash(p.id, 90) < .7) return p.club = mum.club;
  return p.club = keen || hash(p.id, 91) < .5 ? (hash(p.id, 92) < .86 ? p.d : Math.floor(hash(p.id, 93) * 12)) : -1;
}
export function last(S, i) { const Q = ensure(S); for (let r = Q.rounds.length - 1; r >= 0; r--) { const m = (Q.rounds[r] || []).find(x => x[0] === i || x[1] === i); if (m) { const home = m[0] === i; return { opp: home ? m[1] : m[0], f: home ? m[2] : m[3], a: home ? m[3] : m[2], home, r }; } } return null; }
export function next(S, i) { const Q = ensure(S), r = Q.rounds.length; if (r >= ROUNDS) return null; const [h, a] = fixtures(r).find(x => x[0] === i || x[1] === i); return { opp: h === i ? a : h, home: h === i, day: matchDay(Q.season, r) }; }
function react(S, res) {
  const by = {}; for (const [h, a, x, y] of res) { by[h] = [a, x, y]; by[a] = [h, y, x]; }
  for (const p of S.people) {
    if (!p.alive || ageOf(p, S.day) < 6) continue; const c = clubOf(S, p); if (c < 0) continue;
    const keen = p.hob.includes('football'); if (!keen && !chance(.3)) continue;
    const [o, f, g] = by[c], us = clubName(c), them = DISTRICTS[o].n, score = `${f}-${g}`;
    const line = f > g ? pick([`${us} beat ${them} ${score}. I was unbearable all evening.`, `${score} against ${them}. Sang on the way home, badly.`, f - g > 2 ? `We put ${f} past ${them}. ${f}! I didn't know we could.` : `Held on for a ${score} win over ${them}. My nails are gone.`])
      : f < g ? pick([`${us} lost ${score} to ${them}. I don't want to talk about it.`, `Beaten ${score} by ${them}. Washed up very aggressively.`, `${them} ${g}, us ${f}. Same as it ever was.`])
        : pick([`${score} with ${them}. A draw. Ninety minutes for that.`, `Drew ${score} with ${them}. Felt like losing.`]);
    remember(S, p, line, (f > g ? 6 : f < g ? -5 : -1) * (keen ? 1.3 : .8));
  }
  const m = by[LOCAL]; if (m) news(S, `${clubName(LOCAL)} ${m[1]}, ${clubName(m[0])} ${m[2]}.`, 'sport', null, 0);
}
function crown(S, top) {
  news(S, `${clubName(top)} are champions of Merrow.`, 'sport', null, 1);
  for (const p of S.people) if (p.alive && ageOf(p, S.day) > 5 && clubOf(S, p) === top) remember(S, p, pick([`Champions. ${clubName(top)}. I have waited, and I cried in front of strangers.`, `We won the league! I hugged someone I don't even like.`]), p.hob.includes('football') ? 17 : 10);
}
// ---- hooks
export function hour(S, h) { if (h !== 17 || S.dis && S.dis.phase !== 'after') return; const Q = ensure(S), r = Q.rounds.length; if (r < ROUNDS && S.day >= matchDay(Q.season, r)) playRound(S, r, true); }
export function daily(S) { const Q = ensure(S); while (Q.rounds.length < ROUNDS && S.day > matchDay(Q.season, Q.rounds.length)) playRound(S, Q.rounds.length, false); for (const p of S.people) if (p.alive) clubOf(S, p); }
export function plan(S, p, day, t, o) { // Saturday afternoon: the pub, or the sofa
  const week = Math.floor((day % YEAR) / 7); if (day % 7 !== 5 || week >= ROUNDS || t > 870) return t;
  if (ageOf(p, day) < 6 || clubOf(S, p) < 0) return t;
  const keen = p.hob.includes('football'); if (hash(p.id, day) > (keen ? .92 : .4)) return t;
  const pub = !o.stay && ageOf(p, day) >= S.laws.alcoholAge && p.money >= 40 && !p.rules.dry && S.laws.pubClose > 17 && isOpen(S, 'pub') && hash(p.id, day + 2) < .45;
  if (pub) { o.add(880, 'pub', 'pub'); return 1025; }
  o.add(895, 'tv', o.H); return 1015;
}
export function chat(S, a, b) {
  if (!chance(.035)) return; const x = clubOf(S, a), y = clubOf(S, b); if (x < 0 || y < 0) return; const l = last(S, x); if (!l) return;
  if (x === y) remember(S, a, `Went over the ${DISTRICTS[l.opp].n} match with ${b.fn}, kick by kick, at ${places[a.at]?.name || 'home'}.`, 3, b.id);
  else remember(S, a, `${b.fn} supports ${clubName(y)}. Nobody is perfect.`, 2, b.id);
}
