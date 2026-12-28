// Who looks after the little ones. Every home with small children has one grown-up minding them each day; when all of them are at work, the children go to the nursery class at the school.
// A child under nine goes wherever the person minding them goes (sim.js startItem). Nothing here is saved: it is worked out afresh from the day.
import { hash, dowOf } from './util.js';
import { places } from './world.js';
import { LOCAL } from './country.js';
import { ageOf } from './people.js';
import { isOpen } from './sim.js';

export const FEE = 34; // a nursery day, before the state's share
let cache = new Map(), key = ''; // cleared at midnight and when a law or the town changes
const adults = (S, f) => (S.byFlat?.get(f) || []).filter(p => p.alive && !p.jail && !p.ward && ageOf(p, S.day) > 16);
export function index(S) { const m = new Map(); for (const p of S.people) if (p.alive && p.d === LOCAL && p.flat >= 0) { if (!m.has(p.flat)) m.set(p.flat, []); m.get(p.flat).push(p); } if (!Object.getOwnPropertyDescriptor(S, 'byFlat') || Object.keys(S).includes('byFlat')) { delete S.byFlat; Object.defineProperty(S, 'byFlat', { value: m, enumerable: false, configurable: true, writable: true }); } else S.byFlat = m; cache.clear(); }
const rota = (S, p, day) => !!p.job && p.hurt < 30 && !p.ill && !(p.preg >= 56) && (p.job.rota ? (dowOf(day) * 3 + p.id) % 7 < S.laws.workDays : dowOf(day) < S.laws.workDays);
const evening = p => p.job && (p.job.b === 'pub' || p.job.b === 'cinema');
export function home(S, f, day) { // { lead: who minds them, how: 'home' | 'nursery' | 'leave', kids }
  if (f < 0) return null; const k = S.laws.workDays * 1000 + (S.laws.childcare ?? 30); if (key !== k) { cache.clear(); key = k; } if (!S.byFlat) index(S); const c = f * 8 + (day & 7); if (cache.has(c)) return cache.get(c);
  const all = S.byFlat?.get(f) || [], kids = all.filter(p => p.alive && ageOf(p, S.day) < 9); let r = null;
  if (kids.length) {
    const A = adults(S, f), mum = A.filter(p => kids.some(k => k.par.includes(p.id))), who = (mum.length ? mum : A).sort((a, b) => hash(a.id, day) - hash(b.id, day)), free = who.filter(p => !rota(S, p, day)), other = A.filter(p => !who.includes(p) && !rota(S, p, day)), baby = kids.some(k => S.day - k.born < 84), low = [...who].sort((a, b) => (a.job?.wage || 0) - (b.job?.wage || 0))[0], small = kids.filter(k => ageOf(k, S.day) < 5).length;
    if (!A.length) r = { lead: 0, how: 'none', kids };
    else if (free.length || other.length) r = { lead: (free[0] || other[0]).id, how: 'home', kids };
    else if (baby || small && low && (!isOpen(S, 'school') || low.job.wage * 7 < FEE * small * (1 - (S.laws.childcare ?? 30) / 100) * 1.4) || who.every(evening)) r = { lead: low.id, how: 'leave', kids, baby };
    else { const L = who.filter(p => !evening(p)); r = { lead: (L[0] || who[0]).id, how: small || kids.length ? 'nursery' : 'home', kids, small }; }
  }
  cache.set(c, r); return r;
}
export const minds = (S, p, day) => { const h = p.flat >= 0 && p.d === LOCAL && home(S, p.flat, day); return h && h.lead === p.id ? h : null; };
export const off = (S, p, day) => { const h = minds(S, p, day); return !!h && h.how === 'leave'; }; // stays off work to look after them
export const fee = (S, p, day) => { const h = minds(S, p, day); return h && h.how === 'nursery' && dowOf(day) < 5 ? FEE * h.small * (1 - (S.laws.childcare ?? 30) / 100) : 0; };
const OUT = { shop: 1, park: 1, visit: 1, cafe: 1, stroll: 1, dog: 1, natter: 1, fair: 1, market: 1, wedding: 1, funeral: 1, playground: 1, home: 1, tv: 1, cook: 1, hobby: 1, eat: 1, drop: 1, pickup: 1, vote: 1, evac: 1, shelter: 1, camp: 1, study: 1, jobhunt: 1, clinic: 1, sleep: 1, wake: 1, party: 1 };
const KID = { playground: 'play', home: 'home', tv: 'tv', drop: 'nursery', pickup: 'home', park: 'park', evac: 'evac', shelter: 'shelter', camp: 'camp', fair: 'fair' };
export function follow(S, p, it, was) { // the children who should come along: [[child, what they do]]
  if (!OUT[it.act] || p.flat < 0 || p.d !== LOCAL || it.place === was) return []; const h = minds(S, p, Math.floor((S.t - 180) / 1440)); if (!h) return []; if (it.act === 'pickup') return [];
  return h.kids.filter(k => k.alive && !k.leg && k.at === was && !k.ward && !k.jail && k.act !== 'school' && !(k.act === 'sleep' && !['evac', 'shelter', 'drop'].includes(it.act))).map(k => [k, KID[it.act] || 'along']);
}
