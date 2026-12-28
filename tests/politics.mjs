// Two years of elections, proposals and football, then an old save. node tests/politics.mjs
import * as Sim from '../js/sim.js'; import * as Pol from '../js/politics.js'; import * as Sport from '../js/sport.js'; import * as T from '../js/text.js';
import { DAY, YEAR } from '../js/util.js'; import { ageOf } from '../js/people.js';
let bad = 0; const ok = (name, v, extra = '') => { if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', name, extra); };
const names = i => Pol.PARTIES[i].n, sum = a => a.reduce((x, y) => x + y, 0), close = sh => Math.abs(sum(sh) - 100) < 1e-6 && sum(Pol.whole(sh)) === 100;

// ---- two years
const S = Sim.newGame(); const first = S.pol.next, dues = []; let seen = 0, seenProps = 0, props = new Set(), sharesOk = true, tableOk = true, champs = 0, thoughts = new Set(), t0 = performance.now();
const tableCheck = () => { const t = Sport.table(S), games = S.sport.rounds.flat(); const pts = games.reduce((s, [h, a, x, y]) => s + (x === y ? 2 : 3), 0); return sum(t.map(c => c.p)) === games.length * 2 && sum(t.map(c => c.pts)) === pts && sum(t.map(c => c.gf)) === sum(t.map(c => c.ga)) && t.every(c => c.p === S.sport.rounds.length && c.w + c.d + c.l === c.p && c.pts === c.w * 3 + c.d); };
while (S.day < 63 + 2 * YEAR + 1) {
  Sim.step(S, DAY);
  if (S.pol.history.length > seen) { seen = S.pol.history.length; const h = S.pol.history.at(-1); dues.push(h.day); console.log(`  election day ${h.day}: ${names(h.winner)} [${Pol.whole(h.shares).join(' ')}] turnout ${h.turnout}% locals ${S.pol.last.localVotes}/${S.pol.last.localAble}`); }
  if (S.pol.prop) props.add(S.pol.prop.id + S.pol.prop.made);
  sharesOk &&= close(S.pol.poll.shares); tableOk &&= tableCheck(); champs = S.sport.champions.length;
  if (S.day % 5 === 0) for (const p of S.people.slice(0, 400)) if (p.alive) thoughts.add(T.thought(S, p));
}
console.log(`  ran ${S.day - 63} days in ${Math.round((performance.now() - t0) / 1000)}s`);
ok('elections on time', dues.length === 2 && dues[0] === first && dues[1] === first + YEAR && dues.every(d => d % 7 === 3), dues.join(','));
ok('shares sum to 100', sharesOk && S.pol.history.every(h => Math.abs(sum(h.shares) - 100) < .1));
ok('locals go to vote', S.pol.last.localVotes > S.pol.last.localAble * .3);
ok('proposals appear', props.size >= 3, props.size);
ok('league table consistent', tableOk);
ok('champion each season', champs >= 2, champs);
ok('match memories', S.people.some(p => p.mem.some(m => /beat |lost |draw|Drew|win /.test(m.s))));
ok('votes cast', S.people.some(p => p.voted) || S.people.some(p => p.mem.some(m => /Voted|first vote|my cross/.test(m.s))));
ok('new jobs filled', ['Baker', 'Pharmacist', 'Refuse collector', 'Postal worker', 'Vet'].filter(j => S.people.some(p => p.job?.title === j)).length >= 4);
ok('thoughts have no holes', [...thoughts].every(x => x && !/undefined|NaN|\[object/.test(x)), thoughts.size);

// ---- approve, block, expire
const ask = () => { S.pol.prop = null; S.pol.blocked = {}; return Pol.propose(S); };
let r = ask(); const fans = () => S.people.filter(p => p.alive && p.vote === r.party), app = () => sum(fans().map(p => p.app ?? 50)) / fans().length;
ok('a proposal can be made', !!r);
let a0 = app(); Pol.decide(S, true); ok('approve changes the law', S.laws[r.id] === r.to && !S.pol.prop, `${r.id} ${r.from}->${r.to}`); ok('approve pleases their voters', app() >= a0, `${a0.toFixed(0)}->${app().toFixed(0)}`);
r = ask(); a0 = app(); const c0 = S.country.approval; Pol.decide(S, false); ok('block keeps the law', S.laws[r.id] === r.from && !S.pol.prop); ok('block costs approval', app() < a0 && S.country.approval < c0, `${a0.toFixed(0)}->${app().toFixed(0)}`);
r = ask(); const before = S.laws[r.id]; S.pol.ask = 1e9; for (let i = 0; i < 6; i++) Sim.step(S, DAY); ok('ignored proposal expires', !S.pol.prop && S.laws[r.id] === before);
S.pol.auto = true; S.pol.blocked = {}; S.pol.ask = 0; const n0 = S.lawLog.length, l0 = JSON.stringify(S.laws); let asked = false; for (let i = 0; i < 20; i++) { Sim.step(S, DAY); asked ||= !!S.pol.prop; } ok('automatic mode passes laws by itself', JSON.stringify(S.laws) !== l0 && !asked);

// ---- different laws, different winners
const scenarios = { 'as they are': {}, 'high tax': { incomeTax: 60 }, 'big state': { incomeTax: 55, minWage: 22, benefit: 300, health: 170, edu: 160, rentCap: 80 }, 'bare state': { minWage: 5, benefit: 0, rentCap: 300, health: 60 }, 'generous state': { minWage: 22, benefit: 350, rentCap: 70 }, 'dirty and hurried': { coal: 90, renew: 0, workDays: 6, speed: 60 }, 'no police': { police: 0, defence: 0, sentence: 0 } };
const winners = new Set(), per = {};
for (const [n, l] of Object.entries(scenarios)) { per[n] = []; for (let seed = 0; seed < 2; seed++) { const G = Sim.newGame(); for (const k in l) Sim.setLaw(G, k, l[k]); Sim.step(G, DAY * 3); const e = Pol.elect(G); winners.add(e.winner); per[n].push(names(e.winner)); if (!close(e.shares)) sharesOk = false; } console.log('  ' + n.padEnd(18), per[n].join(', ')); }
ok('laws change who wins', winners.size >= 3, `${winners.size} different winners`);

// ---- a save from before any of this
const old = Sim.newGame(); Sim.step(old, DAY * 2); const { byId, open, ...o } = old; const c = structuredClone(o); delete c.pol; delete c.sport; delete c.laws.voteAge; for (const p of c.people) { delete p.club; delete p.vote; delete p.voted; }
try { const L = Sim.revive(c); ok('old save gets the new state', L.laws.voteAge === 18 && !!L.pol && L.pol.next > L.day); Sim.step(L, DAY * 25); ok('old save runs through an election', L.pol.history.length === 1 && L.sport.rounds.length > 0 && close(L.pol.poll.shares)); const { byId: b2, open: o2, ...again } = L; structuredClone(again); ok('new state survives the save clone', true); } catch (e) { ok('old save loads', false, e.stack); }
console.log(bad ? `${bad} FAILED` : 'all passed'); process.exit(bad ? 1 : 0);
