// What happens to Merrow whether you like it or not: strokes of luck and bad luck that last a while, and what people do when they have had enough of their government.
// S.nat: { ev: [{ k, until, d }], next (day), strike: { k, until } | null, hot (days of open revolt), council (day the caretakers hand back), told: {} }. Every effect is a number in C.mod, read by country.js.
import { chance, clamp, pick, range, irange, weighted } from './util.js';
import { DISTRICTS, LOCAL, distPop, total, ready, forecast } from './country.js';
import { LAW, LAWS, approve } from './laws.js';
import { places, LOCALE } from './world.js';
import { remember, ageOf } from './people.js';
import { news, setLaw } from './sim.js';
import * as Svc from './services.js';

export const store = S => S.nat ||= { ev: [], next: S.day + irange(5, 12), strike: null, hot: 0, council: 0, told: {} };
// w: how likely. days: how long it lasts. m: what it does while it does. at: hits one district. say: the headline. end: the headline when it is over.
const EV = {
  gas: { w: S => .4 + S.laws.gas / 35, days: [30, 60], m: { energy: .5, infl: 1.5 }, say: () => 'Tavrel has doubled the price of its gas. Bills will follow.', end: 'Gas prices are back to normal.' },
  bank: { w: S => 1 + Math.max(0, S.country.debt - 80) / 60, days: [25, 50], m: { u: 1.6, gdp: -.035, appr: -3 }, say: () => 'A bank in Vell has failed. People are queueing for their savings.', end: 'The last customers of the failed bank have their money back.' },
  scandal: { w: () => 1.6, days: [14, 28], m: { appr: -8 }, say: () => pick(['A minister charged her new kitchen to the taxpayer.', 'Leaked letters show the government knew about the bridge.', 'A minister’s cousin won the road contract. Again.', 'Three ministers were at a party during the power cuts.']), end: 'The scandal has slipped off the front pages.' },
  harvest: { w: () => 1, days: [40, 70], m: { infl: -1.4, mood: 1.5 }, say: () => 'The best harvest in thirty years. Bread is cheaper already.' },
  blight: { w: () => 1, days: [40, 70], m: { infl: 2.2, mood: -1.5 }, say: () => 'Blight in Eastmarsh. Half the potatoes are gone and food prices are climbing.', end: 'The new crop is in and food prices are easing.' },
  plant: { w: S => 1 + Math.max(0, S.country.u - 5) * .15, days: [50, 90], at: 1, m: { u: .4 }, dm: -9, say: n => `The biggest employer in ${n} is closing. Thousands of jobs are going.`, end: n => `${n} is finding its feet again after the closure.` },
  newplant: { w: S => S.country.gdp / 110, days: [50, 90], at: 1, m: { u: -.5, gdp: .012 }, dm: 7, say: n => `A battery works is opening in ${n}. The queue for jobs went round the block.` },
  flood: { w: S => .6 + (S.season?.cold || 0), days: [20, 40], at: 1, m: { cost: 1.4 }, dm: -11, hurt: .05, say: n => `The river is over its banks in ${n}. Families are sleeping in school halls.`, end: n => `The last families in ${n} have gone home after the floods.` },
  rail: { w: S => .5 + Math.max(0, 60 - S.laws.health) / 60, days: [12, 20], at: 1, m: { appr: -4, mood: -1.5 }, dm: -8, dead: [6, 40], say: (n, k) => `A train has come off the line outside ${n}. ${k} people are dead.` },
  gangs: { w: S => S.country.crime / 60, days: [25, 50], at: 1, m: { crime: .16, appr: -2 }, dm: -7, say: n => `Two gangs are fighting over ${n}. Shops are closing before dark.`, end: n => `The streets of ${n} are quiet again.` },
  cup: { w: () => .9, days: [10, 16], m: { mood: 4, appr: 3 }, say: () => pick(['Merrow beat Oranthe 2-1. Strangers are hugging at bus stops.', 'A Merrow swimmer has won gold. Nobody can talk about anything else.']) },
  cure: { w: S => S.laws.health / 130, days: [30, 60], m: { mood: 1.5, appr: 2 }, say: () => 'Doctors in Corran have found a better treatment for heart trouble.' },
  boom: { w: () => .9, days: [40, 80], m: { gdp: .03, u: -.7 }, say: () => 'Orders are flooding in from Tamrin. Factories are adding shifts.', end: 'The rush of orders from Tamrin is over.' },
};
const STRIKES = { // who walks out, and the places that stop
  teachers: { w: L => .5 + Math.max(0, 100 - L.edu) / 40, b: ['school'], m: { gdp: -.015 }, say: 'Teachers have walked out. Schools are shut across Merrow.' },
  nurses: { w: L => .5 + Math.max(0, 100 - L.health) / 40, b: ['hospital', 'clinic'], m: { serv: -.12, appr: -2 }, say: 'Nurses are on strike. Only emergencies will be seen.' },
  factory: { w: L => .6 + Math.max(0, L.workHours * L.workDays - 40) / 12, b: ['works'], m: { gdp: -.04 }, say: 'The factories are silent. Workers want more for less of their lives.' },
  offices: { w: L => .5 + Math.max(0, L.incomeTax - 30) / 25, b: ['office', 'hall'], m: { gdp: -.02, serv: -.05 }, say: 'Office workers have downed pens over tax and pay.' },
  bins: { w: () => .7, b: [], m: { serv: -.06, mood: -1.5 }, say: 'No bins, no buses. Council workers are on strike.' },
};
export const onStrike = (S, b) => { const k = S.nat?.strike; return !!k && STRIKES[k.k].b.includes(b); };
export const locked = S => (S.nat?.council || 0) > S.day; // a council is running the country and will not take orders

const each = (S, share, line, v) => { for (const p of S.people) if (p.alive && p.d === LOCAL && ageOf(p, S.day) > 15 && chance(share)) remember(S, p, pick(line), v); };
function begin(S, k) {
  const N = store(S), e = EV[k], C = S.country; let d = -1, name = '', dead = 0;
  if (e.at) { d = irange(0, 11); name = DISTRICTS[d].n; if (e.hurt) C.d[d].hurt = clamp(C.d[d].hurt + e.hurt, 0, 1); if (e.dead) { dead = irange(...e.dead); C.d[d].dead += dead; C.d[d].count[5] -= dead; C.fear = clamp(C.fear + .05, 0, 1); } }
  N.ev.push({ k, d, until: S.day + irange(...e.days) }); news(S, e.say(name, dead), 'politics', null, 1);
  if (d < 0 || d === LOCAL) each(S, .16, e.m.mood > 0 || e.dm > 0 || k === 'harvest' || k === 'boom' || k === 'cure' ? ['Good news on the radio for once. I turned it up.', 'Everybody at the bus stop was smiling at the paper.'] : ['Turned the news off. Then turned it on again.', 'The news made me count what is in the savings tin.'], (e.m.mood > 0 || e.dm > 0) ? 5 : -5);
}
function strikeOut(S, forced) {
  const N = store(S), k = weighted(Object.entries(STRIKES).map(([k, s]) => [s.w(S.laws), k])); N.strike = { k, until: S.day + irange(forced ? 5 : 3, forced ? 12 : 7) };
  news(S, STRIKES[k].say, 'politics', null, 1); for (const p of S.people) if (p.alive && p.job && p.d === LOCAL && STRIKES[k].b.includes(p.job.b)) remember(S, p, 'We walked out together. My legs were shaking.', p.auth < 0 ? 9 : -4);
}
function riot(S) { // a bad night. It lands in your town or somebody else's
  const C = S.country, d = chance(.4) ? LOCAL : irange(0, 11); C.d[d].hurt = clamp(C.d[d].hurt + .03, 0, 1); C.fear = clamp(C.fear + .08, 0, 1);
  if (d === LOCAL && !S.dis) { Svc.createIncident(S, { type: 'riot', sub: 'march', x: places.square.x, z: places.square.z, place: 'square', r: 14, text: `a riot in ${places.square.name}` }); for (const id of ['shop', 'pub', 'cafe', 'cinema']) if (chance(.4) && S.firms?.[id]) S.firms[id].rev -= irange(200, 900); news(S, `Rioting in ${places.square.name}. Shop windows are going in.`, 'riot', null, 2, 'square'); each(S, .3, ['Glass all over the pavement this morning.', 'I could hear them chanting from my kitchen.', 'Somebody set fire to the bins. All the bins.'], -9); }
  else news(S, `Riots in ${DISTRICTS[d].n}. Cars are burning.`, 'riot', null, 1);
}
function fall(S) { // the government falls: the most hated laws go, and for a fortnight nobody listens to you
  const N = store(S), C = S.country, score = l => { const L = { ...S.laws, [l.id]: l.def }; const G = [{ age: 34, inc: 470, work: 1 }, { age: 41, inc: 640, work: 1, car: 1 }, { age: 38, inc: 680, work: 1, car: 1 }, { age: 74, inc: 230, retired: 1 }]; return G.reduce((s, g) => s + approve({ lean: 0, auth: 0, ...g }, L) - approve({ lean: 0, auth: 0, ...g }, S.laws), 0); };
  const hated = LAWS.filter(l => S.laws[l.id] !== l.def).map(l => [score(l) + ((forecast(S, l.id, l.def).find(x => x[0] === 'Economy') || [0, 0])[1] > 6 ? 9 : 0), l]).filter(x => x[0] > .15).sort((a, b) => b[0] - a[0]).slice(0, 5).map(x => x[1]);
  news(S, 'The government has fallen. Crowds are in the parliament building and a council of citizens has taken charge.', 'politics', null, 2);
  for (const l of hated) setLaw(S, l.id, l.def); if (hated.length) news(S, `The council has torn up ${hated.length} of your laws: ${hated.map(l => l.name.toLowerCase()).join(', ')}.`, 'politics', null, 1);
  N.council = S.day + 14; N.hot = 0; N.strike = null; C.unrest = 40; C.approval = 42; C.mod.appr = 0; if (S.pol) { S.pol.gov = -1; S.pol.prop = null; S.pol.terms = 0; S.pol.next = S.day + 14; } for (const p of S.people) if (p.alive && p.d === LOCAL && ageOf(p, S.day) > 13 && chance(.6)) remember(S, p, p.auth < .2 ? 'They are gone. We did that. Us.' : 'Nobody is in charge and everyone is cheering. It frightens me.', p.auth < .2 ? 20 : -10);
}
export function daily(S) {
  const N = store(S), C = ready(S.country), L = S.laws, M = {}; if (S.dis && S.dis.phase !== 'after') return;
  // luck
  for (const e of N.ev.filter(e => S.day >= e.until)) { const t = EV[e.k]?.end; if (t) news(S, typeof t === 'function' ? t(DISTRICTS[e.d]?.n) : t, 'politics', null, 0); }
  N.ev = N.ev.filter(e => S.day < e.until && EV[e.k]);
  if (S.day >= N.next) { N.next = S.day + irange(9, 24); const k = weighted(Object.entries(EV).filter(([k]) => !N.ev.some(e => e.k === k) && N.last !== k).map(([k, e]) => [e.w(S), k])); N.last = k; begin(S, k); }
  // patience
  const cap = (Math.max(0, L.police - 100) * .06 + Math.max(0, (L.army ?? 60) - 60) * .05), to = clamp(Math.max(0, 42 - C.approval) * 2.5 + Math.max(0, C.u - 8) * 1.4 + Math.max(0, C.infl - 8) * 1.2 + Math.max(0, 70 - C.living) * .5 + (L.protest ? 0 : Math.max(0, 48 - C.approval) * .5) - cap, 0, 100);
  C.unrest += (to - C.unrest) * (to > C.unrest ? .05 : .035); const U = C.unrest, tell = (k, days) => { if (S.day - (N.told[k] ?? -999) < days) return false; N.told[k] = S.day; return true; };
  if (N.strike && S.day >= N.strike.until) { news(S, 'The strike is over. Back to work, most of them.', 'politics', null, 0); N.strike = null; }
  if (!N.strike && !locked(S) && chance(U > 35 ? (U - 25) * .0016 : .004)) strikeOut(S, U > 35);
  if (U > 58 && chance((U - 50) * .005)) riot(S);
  if (U > 30 && tell('leave', 28)) news(S, `${Math.round(total(C) * (U - 25) * .0007 / 12 / 100) * 100} people left Merrow for good last month.`, 'politics', null, 1);
  if (C.serv < .75 && tell('broke', 40)) news(S, 'Nobody will lend Merrow any more money. Hospitals, schools and police are being cut to the bone.', 'politics', null, 2);
  if (C.homes < 78 && tell('homes', 50)) news(S, 'Landlords are selling up. Hardly a flat to rent anywhere in Merrow.', 'politics', null, 1);
  if (C.living < 65 && tell('living', 45)) news(S, 'Shelves are half empty and pay buys less every week. The country is getting poorer.', 'politics', null, 1);
  if (U > 74 && !locked(S)) { N.hot++; if (N.hot === 3) news(S, 'Crowds outside parliament will not go home. Ministers are packing.', 'politics', null, 2); if (N.hot > 12 && chance(.22)) fall(S); } else N.hot = Math.max(0, N.hot - 1);
  if (N.council === S.day) news(S, 'The council has handed back power. Your laws count again.', 'politics', null, 2);
  // add it all up
  const add = m => { for (const k in m) M[k] = (M[k] || 0) + m[k]; }; for (const e of N.ev) { const E = EV[e.k]; add(E.m); if (e.d >= 0) (M.d ||= {})[e.d] = (M.d[e.d] || 0) + E.dm; } if (N.strike) add(STRIKES[N.strike.k].m); if (locked(S)) add({ gdp: -.05, appr: 4 }); C.mod = M;
}
const NAME = { gas: 'Dear gas', bank: 'Bank failure', scandal: 'Scandal', harvest: 'Good harvest', blight: 'Potato blight', plant: 'Closure', newplant: 'New works', flood: 'Floods', rail: 'Rail disaster', gangs: 'Gang war', cup: 'National joy', cure: 'Medical breakthrough', boom: 'Export boom' };
export function now(S) { // [[what is going on, how much longer]] for the Merrow screen
  const N = S.nat; if (!N) return []; const left = d => `${Math.max(1, d - S.day)} more ${d - S.day < 2 ? 'day' : 'days'}`, o = N.ev.map(e => [NAME[e.k] + (e.d >= 0 ? ` in ${DISTRICTS[e.d].n}` : ''), left(e.until)]); if (N.strike) o.unshift([{ teachers: 'Teachers', nurses: 'Nurses', factory: 'Factory workers', offices: 'Office workers', bins: 'Council workers' }[N.strike.k] + ' on strike', left(N.strike.until)]); if (locked(S)) o.unshift(['A citizens’ council runs the country', left(N.council)]); return o;
}
export const temper = U => U < 12 ? 'Calm' : U < 30 ? 'Grumbling' : U < 50 ? 'Restless' : U < 74 ? 'Angry' : 'In revolt';
