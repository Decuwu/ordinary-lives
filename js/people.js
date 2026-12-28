// Creating people: names, traits, jobs, households, friendships and the pasts they arrive with.
import { chance, range, irange, pick, gauss, weighted, clamp, rnd } from './util.js';
import { FLATS, places, buildings, DEF } from './world.js';
import { DISTRICTS, GROUPS, LOCAL } from './country.js';
const F = 'Amelia Olivia Isla Freya Maya Aisha Zofia Hana Elena Mila Nadia Grace Ruby Leila Katya Irina Daria Petra Vera Ludmila Ingrid Astrid Sofia Clara Rosa Priya Anika Mei Yasmin Fatima Niamh Erin Megan Holly Jade Kelly Tara Donna Sheila Maureen Dorothy Edith Joan Marta Agnes Bozena Olga Renata Silvia Tilda Una Wanda Yelena Zara Beth Carys Esme Nell Poppy Willa'.split(' ');
const M = 'Oliver Noah Leo Arthur Adam Jakub Tomas Ivan Marek Pavel Anton Dmitri Viktor Oskar Emil Lukas Milo Finn Callum Liam Sean Connor Rhys Owen Gareth Dean Craig Wayne Barry Derek Ronald Stanley Walter Boris Gregor Janek Kasper Lars Nils Sven Omar Yusuf Hassan Bilal Arjun Ravi Wei Kenji Mateo Diego Hugo Felix Jonah Theo Reuben Silas Tobias Ulrich Vlad Wilf Zack Ned'.split(' ');
const L = 'Novak Harper Wren Kowal Marsh Petrov Lindgren Ashby Doyle Varga Holt Sokol Barlow Mirza Okafor Patel Chen Rahman Dunne Pryce Orlov Kerr Bell Hajek Stone Vance Moroz Larsen Byrne Fletcher Zelenko Hart Kaplan Reyes Osman Tully Brandt Volkov Skelton Pike Cermak Radley Thorne Yilmaz Farrow Demir Krol Winslow Baptiste Adeyemi Nyberg Sutter Cole Hovak Blythe Rusk Tarrant Ivers Quill Maddox Lisko Greer Frost Salk Dvorak Penrose Hale Mensah Ferro Costa'.split(' ');
export const HOBBIES = ['football', 'cooking', 'reading', 'gaming', 'gardening', 'painting', 'running', 'chess', 'guitar', 'fishing', 'photography', 'baking', 'knitting', 'cycling', 'birdwatching', 'films'];
export const SKILLS = ['craft', 'people', 'science', 'cooking', 'fitness', 'art'];
// local employers: [title, hourly wage, posts]; shift = hours after the legal work start
export const EMPLOY = {
  works: { shift: -1, jobs: [['Furnace operator', 14, 26], ['Welder', 17, 22], ['Forklift driver', 13, 14], ['Quality inspector', 18, 10], ['Shift supervisor', 23, 6], ['Plant manager', 38, 1]] },
  office: { shift: 0, jobs: [['Admin assistant', 12.5, 28], ['Call handler', 12, 30], ['Accountant', 24, 14], ['Software developer', 29, 14], ['Team leader', 27, 8], ['Office director', 46, 2]] },
  school: { shift: -.5, jobs: [['Teaching assistant', 12.5, 9], ['Teacher', 23, 20], ['School cook', 12, 3], ['Caretaker', 13, 2], ['Head teacher', 39, 1]] },
  shop: { shift: -1, rota: 1, jobs: [['Checkout assistant', 12, 14], ['Shelf stacker', 12, 10], ['Butcher', 15, 2], ['Shop manager', 21, 2]] },
  clinic: { shift: -1, rota: 1, jobs: [['Receptionist', 12.5, 4], ['Healthcare assistant', 13, 8], ['Nurse', 20, 12], ['Doctor', 44, 5]] },
  police: { shift: -1, rota: 1, jobs: [['Police constable', 19, 14], ['Detective', 25, 3], ['Police inspector', 33, 1]] },
  cafe: { shift: -1.5, rota: 1, jobs: [['Barista', 12, 6], ['Cafe manager', 17, 1]] },
  pub: { shift: 6, rota: 1, jobs: [['Bar staff', 12, 7], ['Landlord', 19, 1]] },
  cinema: { shift: 4, rota: 1, jobs: [['Usher', 12, 6], ['Projectionist', 15, 2], ['Cinema manager', 20, 1]] },
  hall: { shift: 0, jobs: [['Clerk', 13, 7], ['Housing officer', 16, 4], ['Social worker', 19, 4], ['Councillor', 27, 2]] },
};
if (DEF.works) EMPLOY.works = DEF.works;
Object.assign(EMPLOY, { // the big services: same ids in every town
  brigade: { shift: -1, rota: 1, jobs: [['Firefighter', 18, 14], ['Watch manager', 24, 2], ['Station commander', 34, 1]] },
  hospital: { shift: -1, rota: 1, jobs: [['Paramedic', 20, 10], ['Hospital nurse', 20, 12], ['Surgeon', 52, 3], ['Hospital doctor', 44, 4], ['Hospital porter', 12.5, 4], ['Hospital cleaner', 12, 3]] },
  court: { shift: 0, jobs: [['Court clerk', 14, 4], ['Solicitor', 30, 4], ['Prosecutor', 34, 2], ['Judge', 56, 2]] },
  barracks: { shift: -1, rota: 1, jobs: [['Soldier', 16, 18], ['Sergeant', 22, 3], ['Army engineer', 24, 4], ['Major', 42, 1]] },
  prison: { shift: -1, rota: 1, jobs: [['Prison officer', 16, 10], ['Prison cook', 12, 2], ['Prison governor', 36, 1]] },
});
EMPLOY.police.jobs.push(['Armed response officer', 26, 4], ['Drugs officer', 24, 4]);
const AWAY = [['Warehouse picker', 12, 9], ['Care worker', 12, 9], ['Cleaner', 12, 9], ['Delivery driver', 12.5, 3], ['Bus driver', 15, 4], ['Electrician', 20, 4], ['Plumber', 20, 4], ['Builder', 16, 4], ['Chef', 14, 9], ['Mechanic', 17, 4], ['Hairdresser', 12.5, 9], ['Bank clerk', 15, 5], ['Graphic designer', 18, 5], ['Civil servant', 19, 5], ['Journalist', 19, 5], ['Engineer', 27, 6], ['Lawyer', 41, 6], ['Architect', 31, 6], ['Estate agent', 17, 5], ['Train driver', 26, 4], ['Hotel receptionist', 12, 3]];
const EMP = { 'Warehouse picker': ['Northgate Logistics'], 'Delivery driver': ['Northgate Logistics', 'Marlow Parcels'], 'Care worker': ['Brightwater Care', 'Elmfield House'], 'Cleaner': ['Fenwick Services'], 'Bus driver': ['City Transit'], 'Train driver': ['Merrow Rail'], 'Chef': ['the Halden Hotel', 'Luca’s'], 'Hotel receptionist': ['the Halden Hotel'], 'Paramedic': ['the Royal Infirmary'], 'Journalist': ['the Merrow Post'], 'Civil servant': ['the Home Ministry', 'the Tax Office'], 'Bank clerk': ['Vell & Co'], 'Lawyer': ['Ostrow Partners'], 'Hairdresser': ['Snip', 'Marta’s Salon'], 'Estate agent': ['Keys & Kerr'], 'Mechanic': ['Pike’s Garage'] };
const FIRM = ['Fenwick Services', 'Halden Group', 'Marlow Works', 'Brightwater'];
// more trades (pushed here so the lists above stay as they were)
EMPLOY.works.jobs.push(['Electrical fitter', 19, 4]);
EMPLOY.office.jobs.push(['Payroll clerk', 15, 4]);
EMPLOY.school.jobs.push(['School librarian', 15, 1], ['Nursery nurse', 13.5, 5]);
EMPLOY.shop.jobs.push(['Baker', 14, 3]);
EMPLOY.clinic.jobs.push(['Pharmacist', 31, 2], ['Porter', 12.5, 3]);
EMPLOY.cafe.jobs.push(['Kitchen porter', 12, 2]);
EMPLOY.hall.jobs.push(['Registrar', 18, 2]);
AWAY.push(['Refuse collector', 13, 5], ['Postal worker', 13, 5], ['Window cleaner', 12, 3], ['Vet', 30, 3]);
Object.assign(EMP, { 'Refuse collector': ['the Sanitation Department'], 'Postal worker': ['Merrow Post Office'], 'Window cleaner': ['Clearview'], 'Vet': ['Elm Street Veterinary'] });
export const name = p => p.fn + ' ' + p.ln;
export const ageOf = (p, day) => Math.floor((day - p.born) / 84);
export const isAdult = (p, day) => ageOf(p, day) >= 18;

export function newPerson(S, o) {
  const sex = o.sex || (chance(.5) ? 'f' : 'm'), t = () => clamp(.5 + gauss() * .19, .04, .96);
  const p = {
    id: S.nextId++, fn: pick(sex === 'f' ? F : M), ln: o.ln || pick(L), sex, born: o.born, d: o.d ?? LOCAL, flat: o.flat ?? -1, alive: true,
    tr: { out: t(), kind: t(), calm: t(), disc: t(), curious: t() }, lean: clamp(gauss() * .45, -1, 1), auth: clamp(gauss() * .45 + (S.day - o.born) / 84 * .006 - .25, -1, 1),
    mood: 55, need: { energy: 80, food: 75, social: 60, fun: 60 }, ill: null, hurt: 0,
    money: 0, job: null, edu: 0, sk: {}, hob: [pick(HOBBIES), pick(HOBBIES)], partner: null, married: 0, par: o.par || [], kids: [], preg: 0, gay: chance(.06),
    rel: {}, mem: [], news: {}, rec: 0, jail: 0, car: -1, rules: {}, look: { skin: irange(0, 5), hair: irange(0, 6), coat: irange(0, 11), leg: irange(0, 5) },
    act: 'sleep', at: '', plan: [], pi: 0, legs: [], leg: null, ver: 0, since: 0,
  };
  if (p.hob[0] === p.hob[1]) p.hob.pop();
  for (const k of SKILLS) p.sk[k] = irange(2, 25);
  const a = (S.day - p.born) / 84; if (a > 60) p.look.hair = irange(5, 6);
  S.people.push(p); S.byId.set(p.id, p); return p;
}
export function remember(S, p, s, v, who, t = S.t) {
  p.mem.push({ t: Math.round(t), s, v: Math.round(v), who });
  if (p.mem.length > 18) { let w = 0, m = 1e9; p.mem.forEach((e, i) => { const x = weight(S, e); if (x < m) { m = x; w = i; } }); p.mem.splice(w, 1); }
}
export const weight = (S, e) => Math.abs(e.v) * Math.exp(-(S.t - e.t) / 1440 / (4 + Math.abs(e.v) * 1.6));
export function bond(S, a, b, k, aff, how) { a.rel[b.id] = { k, a: clamp(Math.round(aff + gauss() * 8), -100, 100), how, d: S.day }; }
export const both = (S, a, b, k, aff, how) => { bond(S, a, b, k, aff, how); bond(S, b, a, k, aff, how); };

export function posts(S, b) { const n = {}; for (const p of S.people) if (p.alive && p.d === LOCAL && p.job && p.job.b === b) n[p.job.title] = (n[p.job.title] || 0) + 1; return EMPLOY[b].jobs.filter(j => (n[j[0]] || 0) < Math.max(1, Math.round(j[2] * (S.firms?.[b]?.size ?? 1)))); }
export function giveJob(S, p, start = false) {
  const brain = p.edu / 100, L = S.laws, opts = [];
  for (const b of Object.keys(EMPLOY)) { if (p.d !== LOCAL || S.bld[places[b].b].hp < 40 || S.firms?.[b]?.shut) continue; if (b === 'pub' && ageOf(p, S.day) < L.alcoholAge) continue; for (const j of S.open ? S.open[b] : posts(S, b)) if (j[1] < 34 || (p.sk.people > 60 && brain > .6)) opts.push([start ? 5 : 3, b, j]); }
  for (const j of AWAY) if (!S.dis || S.dis.phase !== 'after') opts.push([start ? 2.1 : 1, 'away', j]);
  const a = ageOf(p, S.day), little = p.kids.some(i => { const k = S.byId.get(i); return k && S.day - k.born < 9 * 84; }), fit = opts.filter(o => !(little && (o[1] === 'pub' || o[1] === 'cinema')) && o[2][1] <= (a < 18 ? 12.5 : a < 21 ? 17 : a < 27 ? 27 : a < 32 ? 40 : 99)).map(o => [o[0] * (o[2][2] > 8 ? 1.5 : 1) * Math.exp(-Math.pow((o[2][1] - (11 + brain * brain * 21)) / 5, 2)) + .001, o]);
  if (!fit.length) return null; const [, b, j] = weighted(fit);
  if (S.open && b !== 'away') { const l = S.open[b], e = l.find(x => x[0] === j[0]); e.left = (e.left ?? j[2]) - 1; if (e.left <= 0) l.splice(l.indexOf(e), 1); }
  p.job = { title: j[0], b, wage: j[1], emp: b === 'away' ? pick(EMP[j[0]] || FIRM) : places[b].name, lvl: 0, perf: 50 + p.tr.disc * 20, since: S.day, shift: b === 'away' ? pick([-1, 0, 0, 0, 1]) : EMPLOY[b].shift, rota: b !== 'away' && EMPLOY[b].rota ? 1 : 0 };
  return p.job;
}
function history(S, p, a) {
  const ago = y => S.t - y * 84 * 1440;
  const add = (y, s, v, w) => remember(S, p, s, v, w, ago(y));
  if (a > 6) add(a - 5, 'My first day at school. I held on to the gate.', chance(.5) ? 8 : -8);
  if (a > 12 && chance(.6)) add(range(2, a - 5), pick([['Learnt to swim in the sea at Sandholm.', 14], ['Broke my arm falling off the garages.', -10], ['Our cat went missing and never came back.', -14], ['Won a prize for a drawing of the steelworks.', 13], ['The winter the river froze and everyone skated.', 18], ['Dad taught me how to fix a bike.', 16], ['Got lost in the market and a stranger helped me.', 9]])[0], 13);
  if (a > 22) add(a - range(18, 21), pick(['Left home with two bags and no plan.', 'Got my first proper wage packet.', 'Failed my driving test in the snow.', 'Moved to a new district where I knew nobody.', 'Danced until the buses started again.']), range(6, 16));
  if (a > 35 && chance(.7)) add(range(1, a - 30), pick(['Lost a job I had given ten years to.', 'Stood on the pier at Sandholm and felt properly happy.', 'Paid off everything I owed.', 'My oldest friend stopped calling.', 'Finally finished the kitchen shelves.', 'Drove all night through Highfell to see the sunrise.']), range(-14, 18));
  if (a > 8 && DEF.locale?.memories && chance(.7)) add(range(1, a - 6), ...pick(DEF.locale.memories)); // something that could only have happened in this town
  if (a > 62) add(range(1, 4), pick(['My leaving do. They gave me a clock.', 'Watched the old cinema reopen.', 'Buried my brother in the rain.', 'Held the first grandchild in the family.']), range(-10, 20));
}
export function household(S, flat, d = LOCAL, group = -1) { // creates a whole household; group: country group the first person should match
  const day = S.day, born = y => Math.round(day - y * 84 - irange(0, 83)), ln = pick(L), ppl = [];
  const mk = (age, o = {}) => { const p = newPerson(S, { born: born(age), flat, d, ln, ...o }); ppl.push(p); return p; };
  const g = GROUPS[group]; let type, a0;
  if (g) { a0 = irange(...g.a); type = group < 2 ? 'family' : group === 2 ? 'share' : group === 10 ? pick(['old2', 'old1']) : group === 9 ? 'family' : pick(['family', 'couple', 'single', 'lone']); }
  else { type = weighted([[.27, 'family'], [.17, 'couple'], [.17, 'single'], [.09, 'lone'], [.11, 'old2'], [.11, 'old1'], [.08, 'share']]); }
  const kid = group === 0 || group === 1 ? a0 : null; if (a0 === undefined || kid !== null) a0 = type === 'family' || type === 'lone' ? irange(25, 50) : type === 'couple' ? irange(22, 64) : irange(20, 66); if (kid !== null) a0 = irange(Math.max(22, kid + 20), kid + 38);
  const couple = (x, y) => { x.partner = y.id; y.partner = x.id; const m = chance(.65) ? 1 : 0; x.married = y.married = m; both(S, x, y, 'partner', range(45, 92), 'we chose each other'); if (!m) y.ln = pick(L); const t = S.t - range(1, Math.max(1.5, a0 - 21)) * 84 * 1440; for (const [p, q] of [[x, y], [y, x]]) remember(S, p, m ? `Married ${q.fn}. Best day of my life.` : `Moved in with ${q.fn}.`, 22, q.id, t); };
  const pairOf = age => { const x = mk(age); const y = mk(clamp(age + irange(-4, 4), 19, 95), { sex: x.gay ? x.sex : x.sex === 'f' ? 'm' : 'f' }); y.gay = x.gay; couple(x, y); return [x, y]; };
  if (type === 'family' || type === 'lone') {
    const par = type === 'family' ? pairOf(a0) : [mk(a0, { sex: chance(.8) ? 'f' : 'm' })], n = kid !== null ? irange(1, 2) : irange(1, 3), old = Math.min(...par.map(p => (day - p.born) / 84)) - 19;
    for (let i = 0; i < n; i++) { const k = mk(i === 0 && kid !== null ? kid : clamp(irange(0, Math.min(21, Math.max(0, Math.floor(old)))), 0, 21), { par: par.map(p => p.id) }); par.forEach(p => { p.kids.push(k.id); both(S, p, k, 'family', range(55, 95), 'family'); }); }
    const ks = ppl.filter(p => p.par.length); for (const a of ks) for (const b of ks) if (a !== b) bond(S, a, b, 'family', range(10, 80), 'grew up together');
  } else if (type === 'couple') pairOf(a0); else if (type === 'old2') pairOf(group === 10 ? a0 : irange(64, 86)); else if (type === 'old1') mk(group === 10 ? a0 : irange(66, 92)); else if (type === 'share') { const n = irange(2, 3); for (let i = 0; i < n; i++) mk(i === 0 && g ? a0 : irange(18, 27), { ln: pick(L) }); for (const a of ppl) for (const b of ppl) if (a.id < b.id) both(S, a, b, 'friend', range(15, 70), 'share a flat'); } else mk(a0);
  for (const p of ppl) {
    const a = ageOf(p, day), W = DISTRICTS[d].w;
    p.edu = clamp(a < 5 ? 0 : (Math.min(a, 21) - 4) / 14 * (45 + p.tr.curious * 32 + p.tr.disc * 18 + gauss() * 10) * (a < 18 ? .9 : 1), 0, 100);
    for (const k of SKILLS) p.sk[k] = clamp(p.sk[k] + Math.min(a, 45) * range(.3, 1.3), 1, 95);
    if (p.hob.includes('football') || p.hob.includes('running')) p.sk.fitness = clamp(p.sk.fitness + 18, 0, 98); if (p.hob.includes('cooking')) p.sk.cooking = clamp(p.sk.cooking + 20, 0, 98);
    if (a >= 18 && a < S.laws.pension && (group === 8 && p === ppl[0] ? false : (group === 9 && p === ppl[0]) ? false : chance(a < 22 ? .6 : .93))) giveJob(S, p, true);
    if (p.job) p.job.since = day - irange(5, Math.min(900, (a - 17) * 60));
    p.money = a < 16 ? irange(0, 40) : Math.round(Math.max(20, (p.job ? p.job.wage * (p.job.wage > 24 ? 120 : 75) * W : 280) * Math.exp(gauss() * 1.05) * (1 + Math.max(0, a - 25) * .07)));
    history(S, p, a); if (d !== LOCAL) p.look.coat = irange(0, 11);
    p.mood = clamp(56 + gauss() * 9, 15, 90); p.at = d === LOCAL ? 'f' + flat : 'far'; if (d === LOCAL) p.need.food = irange(50, 90);
  }
  return ppl;
}
export function populate(S) {
  S.open = {}; for (const b of Object.keys(EMPLOY)) S.open[b] = EMPLOY[b].jobs.map(j => [...j]);
  const flats = [...Array(FLATS).keys()].sort(() => rnd() - .5).slice(0, Math.round(FLATS * .82));
  for (const f of flats) { household(S, f); S.hh[f] = { food: irange(1, 6) }; }
  S.open = null;
  const day = S.day, by = fn => { const m = new Map(); for (const p of S.people) { if (p.d !== LOCAL) continue; const k = fn(p); if (k == null) continue; if (!m.has(k)) m.set(k, []); m.get(k).push(p); } return [...m.values()]; };
  const mix = (groups, k, n, how, lo, hi) => { for (const g of groups) if (g.length > 1) for (const p of g) for (let i = 0; i < n; i++) { const q = pick(g); if (q !== p && !p.rel[q.id] && Math.abs(ageOf(p, day) - ageOf(q, day)) < 25) both(S, p, q, k, range(lo, hi), how); } };
  mix(by(p => p.job && p.job.b !== 'away' ? p.job.b : null), 'friend', 2, 'work together', -35, 62);
  mix(by(p => { const a = ageOf(p, day); return a > 4 && a < 17 ? 's' + a : null; }), 'friend', 2, 'same class', -40, 75);
  mix(by(p => ageOf(p, day) > 17 ? 'n' + (p.flat >> 4) : null), 'friend', 1, 'neighbours', -30, 50);
  mix(by(p => ageOf(p, day) > 17 ? p.hob[0] : null), 'friend', 1, 'met through ' + 'a hobby', 5, 65);
  for (const p of S.people) for (const [id, r] of Object.entries(p.rel)) if (r.k === 'friend' && r.a < -15 && chance(.6)) { const q = S.byId.get(+id); if (!q) continue; remember(S, p, `${q.fn} ${pick(['talked about me behind my back', 'took the credit for something I did', 'never paid me back', 'laughed at me in front of everyone', 'keeps blaming me for the noise'])}.`, r.a / 5, q.id, S.t - range(3, 60) * 1440); }
}
