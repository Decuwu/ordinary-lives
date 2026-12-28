// The five million: each district holds groups of people who live alike. Updated once a day.
import { clamp, lerp, gauss as luck, num } from './util.js';
import { approve } from './laws.js';
import { TOWN } from './world.js';
export const DISTRICTS = [
  { n: 'Karsk Heights', k: 'Concrete estates around the old steelworks', pop: 412000, x: 50, y: 34, w: .92, ind: .3, coast: 0 },
  { n: 'Aldermere', k: 'The capital: parliament, stone terraces, big money', pop: 988000, x: 47, y: 52, w: 1.3, ind: .1, coast: 0 },
  { n: 'Thornley', k: 'Brick terraces, corner shops, two football clubs', pop: 534000, x: 33, y: 44, w: .95, ind: .25, coast: 0 },
  { n: 'Port Selwick', k: 'Docks, ferries and fish markets', pop: 467000, x: 15, y: 55, w: .97, ind: .35, coast: 1 },
  { n: 'Highfell', k: 'Mountain villages and ski lodges', pop: 118000, x: 62, y: 13, w: .94, ind: .15, coast: 0 },
  { n: 'Brask', k: 'Factories, rail yards, night shifts', pop: 603000, x: 66, y: 42, w: .9, ind: .5, coast: 0 },
  { n: 'Sandholm', k: 'Seaside town, piers and retirees', pop: 241000, x: 26, y: 78, w: .98, ind: .08, coast: 1 },
  { n: 'Eastmarsh', k: 'Flat farmland and drainage canals', pop: 187000, x: 82, y: 60, w: .88, ind: .3, coast: 0 },
  { n: 'Corran', k: 'University town full of bicycles', pop: 326000, x: 55, y: 70, w: 1.08, ind: .06, coast: 0 },
  { n: 'Vell', k: 'Glass towers and finance', pop: 451000, x: 38, y: 62, w: 1.45, ind: .04, coast: 0 },
  { n: 'Dunmoor', k: 'Old mining towns on the moor', pop: 294000, x: 40, y: 22, w: .82, ind: .35, coast: 0 },
  { n: 'Ostwick', k: 'Border town, markets and hauliers', pop: 379000, x: 78, y: 30, w: .93, ind: .3, coast: 0 },
];
export const LOCAL = TOWN;
export const GROUPS = [ // features here double as the "typical person" for opinions
  { n: 'Young children', s: .085, age: 4, a: [0, 9], inc: 0, m: 66 }, { n: 'Pupils', s: .09, age: 13, a: [10, 17], inc: 0, m: 58 }, { n: 'Students', s: .05, age: 20, a: [18, 23], inc: 90, m: 58, work: 0 },
  { n: 'Low-paid workers', s: .165, age: 34, a: [18, 66], inc: 470, m: 50, work: 1 }, { n: 'Skilled trades', s: .115, age: 41, a: [20, 66], inc: 640, m: 56, work: 1, car: 1 }, { n: 'Office workers', s: .125, age: 38, a: [20, 66], inc: 680, m: 56, work: 1, car: 1 },
  { n: 'Professionals', s: .085, age: 44, a: [25, 66], inc: 1150, m: 62, work: 1, car: 1 }, { n: 'Business owners', s: .03, age: 49, a: [27, 70], inc: 1500, m: 63, work: 1, car: 1, lean: .4 },
  { n: 'Looking for work', s: .035, age: 34, a: [18, 66], inc: 100, m: 39 }, { n: 'Home and carers', s: .045, age: 40, a: [20, 66], inc: 140, m: 52, kids: 1 }, { n: 'Retired', s: .175, age: 74, a: [64, 95], inc: 230, m: 59, retired: 1 },
];
export function newCountry() {
  const d = DISTRICTS.map(D => {
    const adj = GROUPS.map((g, i) => g.s * (i === 6 || i === 7 ? D.w ** 2 : i === 2 && D.n === 'Corran' ? 3.2 : i === 10 && D.n === 'Sandholm' ? 1.9 : i === 3 || i === 4 ? 1 + D.ind * .5 : 1));
    const s = adj.reduce((a, b) => a + b); return { count: adj.map(a => a / s * D.pop), mood: GROUPS.map(g => g.m), hurt: 0, dead: 0, homeless: 0, pollution: 12 + D.ind * 30 };
  });
  return { d, u: 4.6, gdp: 100, infl: 2.1, prices: 1, debt: 58, balance: -.6, crime: 62, life: 81.2, energy: 1, reliable: 1, approval: 50, pollution: 22, shock: 0, fear: 0, births: 0, deaths: 0, hist: [], living: 100, homes: 100, skill: 100, serv: 1, unrest: 0, wind: 0, mod: {} };
}
export const total = C => { let s = 0; for (const d of C.d) for (const c of d.count) s += c; return s; };
export const distPop = d => d.count.reduce((a, b) => a + b, 0);
export const distMood = d => d.count.reduce((a, c, i) => a + c * d.mood[i], 0) / distPop(d);
export const mood = C => { let s = 0, n = 0; for (const d of C.d) d.count.forEach((c, i) => { s += c * d.mood[i]; n += c; }); return s / n; };
export function mixOf(L) { const s = L.coal + L.gas + L.nuclear + L.renew; return s ? { coal: L.coal / s, gas: L.gas / s, nuclear: L.nuclear / s, renew: L.renew / s, s } : { coal: 0, gas: 0, nuclear: 0, renew: 0, s: 0 }; }

// what the voters of one group make of the government: their opinion of the laws, but mostly how life is actually going
// nobody thanks you for a day off when the shelves are empty
export const thanks = (C, m) => m > 0 ? 1.4 * Math.tanh(m / 1.4) * Math.min(1, (C.living ?? 100) / 95) ** 1.6 : m;
export const verdict = (C, mat, mood, usual) => clamp(53 + mat * 15 + (mood - usual) * 1.15 - Math.max(0, C.debt - 110) * .06 + (C.mod?.appr || 0) + (C.wind || 0), 0, 100);
// living: what a week's work buys. homes: how easy it is to find somewhere decent. skill: what people know how to do. serv: how much of the promised public services turn up. unrest: 0 to 100.
export function ready(C) { if (C.living === undefined) Object.assign(C, { living: 100, homes: 100, skill: 100, serv: 1, unrest: 0, wind: 0, mod: {} }); C.mod ||= {}; return C; }
const MILD = L => (1 - Math.max(0, 20 - L.speed) * .004 + Math.max(0, L.speed - 30) * .0004) * (L.cars ? 1 : .965) * (1 - Math.max(0, Math.abs(L.workStart - 9) - 1) * .012) * (1 - Math.max(0, L.schoolStart - 9) * .008) * (L.sunday ? 1 : .993) * (1 - ((L.sickPay ?? 60) - 60) * .0004) * (1 + (L.migration - 1) * .014) * (L.drugs === 2 ? .99 : 1) * (1 - (L.schoolLeave - 16) * .007) * (1 + ((L.childcare ?? 30) - 30) * .0002);

export function stepCountry(S, still = 0) { // still: no luck involved, for looking ahead
  const C = ready(S.country), L = S.laws, M = C.mod, gauss = still ? () => 0 : luck, m = mixOf(L), soft = (k, target, r) => { C[k] = lerp(C[k], target, r); };
  const hours = L.workDays * L.workHours, winter = Math.max(0, S.season ? S.season.cold : 0);
  C.shock *= .955; C.fear *= .96;
  C.cyc = clamp((C.cyc || 0) * .988 + gauss() * .0042, -.09, .07); // good years and bad years come round by themselves
  // energy
  const supply = clamp(m.s / 90, 0, 1);
  soft('reliable', clamp(supply * (1 - Math.max(0, m.renew - .5) * (.35 + winter * .7)) - C.shock * .4, 0, 1), .4);
  soft('energy', (m.coal * .9 + m.gas * 1.08 + m.nuclear * 1.35 + m.renew * .82) * (1 + (1 - supply) * 1.6) + C.shock * .8 + (M.energy || 0) * (.4 + m.gas * 2) || 2.4, .2);
  // homes: hold rents down too hard and landlords sell up, stop mending and stop building
  soft('homes', clamp(100 - Math.max(0, 145 - L.rentCap) * .55 + Math.max(0, L.rentCap - 180) * .03 - (L.migration - 1) * 6 - C.shock * 30, 25, 104), .012);
  soft('skill', 100 + (L.edu - 100) * .11 + (L.schoolLeave - 16) * 2.2 + ((L.childcare ?? 30) - 30) * .02, .004);
  soft('serv', clamp((C.debt > 170 ? 1 - (C.debt - 170) / 180 : 1) + (M.serv || 0), .3, 1), .05);
  // work and output
  const u = 4.2 + Math.max(0, L.minWage - 13) * .75 + Math.max(0, L.incomeTax - 25) * .11 + Math.max(0, L.benefit - 140) * .018 + Math.max(0, hours - 44) * .12 + (C.energy - 1) * 3 + C.shock * 26 - C.cyc * 45 + Math.max(0, C.infl - 5) * .25 - (L.migration - 1) * .25 - Math.max(0, Math.min(8, 40 - hours)) * .03 + Math.max(0, 30 - hours) * .35 + Math.max(0, C.unrest - 30) * .06 + (M.u || 0);
  soft('u', clamp(u, 1.8, 65), .09);
  soft('gdp', 100 * (1 - C.u / 100) / .954 * Math.pow(hours / 40, .62) * (1 - Math.max(0, L.incomeTax - 20) * .0035) * (.93 + .07 * L.edu / 100) * (.5 + .5 * C.reliable) * (1 + (67 < L.pension ? .002 : .004) * (L.pension - 67)) * (1 - C.shock * .55) * (1 + C.cyc) * MILD(L) * (C.skill / 100) * (1 - Math.max(0, C.unrest - 30) * .0035) * (1 + (M.gdp || 0)), .08);
  // public money, as % of the economy
  const tax = L.incomeTax * .9 * (C.gdp / 100) + 19 + (L.drugs === 2 ? .8 : 0), retired = C.d.reduce((a, d) => a + d.count[10], 0) / total(C);
  const spend = L.health * .083 + L.edu * .05 + L.police * .022 + L.defence * .011 + L.benefit * C.u * .0028 + retired * 52 * (1 - (L.pension - 67) * .03) + 8.6 + L.lamps * .15 + (L.sentence) * .3 + C.shock * 12 + ((L.fire ?? 100) - 100) * .008 + ((L.army ?? 60) - 60) * .022 + ((L.courts ?? 100) - 100) * .005 + (L.jabs === 2 ? .15 : 0) + (L.schoolLeave - 16) * .3 + ((L.childcare ?? 30) - 30) * .018 + Math.max(0, C.debt - 60) * .03 + (M.cost || 0); // the last but one is interest
  soft('balance', tax - spend, .15); C.debt = clamp(C.debt - C.balance / 84, 0, 400);
  soft('infl', clamp(2 + Math.max(0, L.minWage - 12) * .35 + (C.energy - 1) * 5 + Math.max(0, -C.balance - 3) * .3 + Math.max(0, C.debt - 120) * .03 + C.shock * 14 - Math.max(0, C.u - 5) * .08 + Math.max(0, C.debt - 170) * .05 + (M.infl || 0), -3, 60), .06);
  C.prices = 1 + (C.prices * (1 + (C.infl - 2) / 100 / 84) - 1) * .991; // measured against wages, which catch up in the end
  soft('living', 100 * Math.pow(C.gdp / 100, .9) * (1 - clamp((C.infl - 4) * .012, 0, .35)) * (.86 + .14 * C.homes / 100), .05);
  C.wind = C.wind * .97 + gauss() * .8;
  // society
  const lawful = 62 * (1 + (C.u - 4.6) * .035) * (1.55 - Math.min(L.police, 170) / 100 * .55) * [1.1, 1, .93][L.sentence] * [1, .9, .82][L.drugs] * (L.lamps ? 1 : 1.12) * (L.curfew ? 1 - L.curfew * .07 : 1) * (1 + Math.max(0, 100 - L.benefit) / 100 * .25) * (1 + C.shock) * (1 + (1 - C.serv) * .5) * (1 + Math.max(0, C.unrest - 25) * .008) * (1 + Math.max(0, 100 - C.living) * .004) * (1 + (M.crime || 0));
  soft('crime', lawful, .06);
  soft('pollution', 6 + m.coal * 38 + m.gas * 14 + (L.cars ? 4 : 0), .03);
  soft('life', 81.2 + (L.health - 100) * .045 - (C.pollution - 22) * .07 - Math.max(0, hours - 45) * .06 - Math.max(0, L.speed - 30) * .015 - C.shock * 6 + (L.alcoholAge - 18) * .05 - (1 - C.serv) * 5 - L.drugs * .25 - Math.max(0, 90 - C.living) * .04, .01);
  // the groups
  let ap = 0, an = 0; C.births = 0; C.deaths = 0;
  const mat = GROUPS.map(g => thanks(C, approve({ lean: 0, auth: 0, ...g }, L)));
  C.d.forEach((d, di) => {
    const D = DISTRICTS[di], n = d.count, P = distPop(d);
    d.pollution = lerp(d.pollution, 6 + (C.pollution - 6) * (.55 + D.ind * 1.5), .05); d.hurt *= .95; d.homeless *= .985;
    const births = P * .0104 / 84 * (1 - C.fear * .3), dead = GROUPS.map((g, i) => n[i] * (i === 10 ? .049 : i < 3 ? .0002 : .0021) / 84 * (1 + (81.2 - C.life) * .08));
    n[0] += births; C.births += births; dead.forEach((x, i) => { n[i] -= x; C.deaths += x; });
    const flow = (a, b, r) => { const x = n[a] * r / 84; n[a] -= x; n[b] += x; };
    flow(0, 1, 1 / 10); const leave = n[1] / 8 / 84; n[1] -= leave; n[2] += leave * .55; n[3] += leave * .3; n[4] += leave * .15;
    const grad = n[2] / 5 / 84; n[2] -= grad; n[3] += grad * .28; n[4] += grad * .17; n[5] += grad * .32; n[6] += grad * .23;
    for (const g of [3, 4, 5, 6, 7, 9]) flow(g, 10, 1 / 41 * (1 + (67 - L.pension) * .12));
    const labour = n[3] + n[4] + n[5] + n[6] + n[7] + n[8], want = labour * clamp(C.u / 100 * (1 + (1 - D.w) * .8), .01, .8), mv = (want - n[8]) * .12;
    n[8] += mv; const w = [n[3] * 1.5, n[4], n[5], n[6] * .4], ws = w.reduce((a, b) => a + b); [3, 4, 5, 6].forEach((g, i) => { n[g] -= mv * w[i] / ws; });
    const mig = P * [-.001, .0032, .011][L.migration] / 84 * (1 - C.shock) - P * (Math.max(0, C.unrest - 25) * .0007 + Math.max(0, 75 - C.living) * .0008) / 84; for (const [g, s] of [[3, .4], [5, .2], [2, .2], [0, .1], [6, .1]]) n[g] += mig * s;
    GROUPS.forEach((g, i) => {
      const cost = (C.prices - 1) * -(g.inc < 300 ? 60 : 34) - Math.max(0, C.infl - 4) * .25, eff = g.work ? clamp((40 - hours) * .35, -20, 6) : 0;
      const life = (C.living < 100 ? (C.living - 100) * .46 : Math.min(6, (C.living - 100) * .15)) - Math.max(0, C.u - 5) * (g.work ? .6 : .3) - (100 - C.homes) * (g.inc < 700 && i > 1 ? .19 : .06) - (1 - C.serv) * 20 + (M.mood || 0) + (M.d?.[di] || 0);
      const t = g.m + mat[i] * 9 + cost + eff + life + (g.inc === 100 ? (L.benefit - 100) * .06 : 0) - (C.crime - 62) * .07 - (d.pollution - 20) * .1 + (L.health - 100) * .02 - (1 - C.reliable) * 22 - C.fear * 16 - d.hurt * 60 - (S.season ? S.season.cold * 2.5 : 0) + (D.w - 1) * 8;
      d.mood[i] = lerp(d.mood[i], clamp(t + gauss() * .8, 2, 98), .1);
      if (i > 1) { ap += n[i] * verdict(C, mat[i], d.mood[i], g.m); an += n[i]; }
    });
  });
  C.approval = lerp(C.approval, ap / an, .25);
  C.hist.push([+mood(C).toFixed(1), +C.approval.toFixed(1), +C.u.toFixed(1), +C.gdp.toFixed(1), +C.crime.toFixed(1)]); if (C.hist.length > 168) C.hist.shift();
}
// look ahead: the same country, no luck and no surprises, with and without a change. Differences after two years
export function forecast(S, id, v) {
  const run = laws => { const C = structuredClone(S.country); C.hist = []; C.cyc = 0; C.mod = {}; C.wind = 0; const s = { laws, country: C, season: { cold: .4 } }; for (let i = 0; i < 168; i++) stepCountry(s, 1); return C; }, a = run(S.laws), b = run({ ...S.laws, [id]: v });
  return [['Budget', 'balance', 1, .3, '%'], ['Economy', 'gdp', 1, .7, '%'], ['Out of work', 'u', -1, .4, '%'], ['Prices rising', 'infl', -1, .4, '%'], ['Homes to be had', 'homes', 1, 3, '%'], ['Crime', 'crime', -1, 2, ''], ['Life span', 'life', 1, .2, ' yrs'], ['Mood', 0, 1, .8, ''], ['Approval', 'approval', 1, 2, '%']].map(([n, k, good, min, unit]) => { const d = k ? b[k] - a[k] : mood(b) - mood(a); return [n, Math.round(d * 10) / 10, unit, d * good > 0 ? 1 : -1, Math.abs(d) / min]; }).filter(x => x[4] >= 1);
}
export function strike(C, di, frac, hurt, home) { // a disaster hits a district: share killed, hurt, made homeless
  const d = C.d[di]; let dead = 0; d.count = d.count.map(c => { dead += c * frac; return c * (1 - frac); }); d.dead += dead; d.hurt = clamp(d.hurt + hurt, 0, 1); d.homeless += distPop(d) * home; return dead;
}
