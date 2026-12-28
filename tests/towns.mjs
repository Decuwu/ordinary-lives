// Every walkable town: two days and then a week of life at 1h pace, and a round trip through all of them with one save.
// Run: node tests/towns.mjs        (each town is its own process, because the layout is chosen when the modules load)
import fs from 'fs';
import cp from 'child_process';

const me = new URL(import.meta.url).pathname;
const [mode, a1, a2] = process.argv.slice(2);
const SAVE = '/tmp/ol-towns-save.json';

async function load(town) {
  globalThis.OL_TOWN = town;
  const Sim = await import('../js/sim.js'), W = await import('../js/world.js'), T = await import('../js/text.js');
  const { LOCAL } = await import('../js/country.js'), { SPEEDS } = await import('../js/time.js'), { ageOf, name } = await import('../js/people.js');
  return { Sim, W, T, LOCAL, ageOf, name, pace: SPEEDS.find(s => s.id === '1h') };
}
function look(G, S, tag) { // one line about the town as it stands; throws on a NaN
  const { Sim, T, LOCAL, ageOf, name } = G, all = S.people.filter(p => p.alive), here = all.filter(p => p.d === LOCAL), o = [0, 0, 0];
  let out = 0, mood = 0, adults = 0, idle = 0;
  for (const p of here) {
    if (Sim.posOf(S, p, S.t, o) > 0) { out++; if (!isFinite(o[0] + o[1] + o[2])) throw Error(`NaN position: ${name(p)}, ${p.act} at ${p.at}`); }
    if (!isFinite(p.mood + p.money)) throw Error('NaN mood or money: ' + name(p));
    mood += p.mood; const a = ageOf(p, S.day); if (a >= 18 && a < S.laws.pension) { adults++; if (!p.job) idle++; }
    T.doing(S, p); T.thought(S, p);
  }
  const homeless = here.filter(p => p.flat < 0 && p.at !== 'prison').length;
  console.log(`  ${tag.padEnd(10)} pop ${here.length}  outdoors ${out}  homeless ${homeless}  unemployed ${(idle / adults * 100).toFixed(1)}%  mood ${(mood / here.length).toFixed(1)}`);
}
function day(G, S, days) { // on to noon of each day, looking once a day
  let outs = 0;
  for (let i = 0; i < days; i++) {
    const noon = (Math.floor((S.t - 720) / 1440) + 1) * 1440 + 720;
    while (S.t < noon - .01) G.Sim.step(S, Math.min(60, noon - S.t));
    look(G, S, 'noon ' + ++outs);
  }
}

if (mode === 'town') { // child: a new country in one town
  const G = await load(+a1), S = G.Sim.newGame(); G.Sim.setPace(S, G.pace);
  console.log(`\n${G.W.LOCALE.name}: ${G.W.FLATS} flats, ${G.W.buildings.length} buildings`);
  look(G, S, 'start'); day(G, S, 2);
  const t = performance.now(); G.Sim.step(S, 1440 * 7); look(G, S, 'week on');
  console.log(`  ${Math.round((performance.now() - t) / 7)} ms a day`);
} else if (mode === 'move') { // child: arrive somewhere, live two days, leave for the next place
  const G = await load(+a1), S = G.Sim.revive(JSON.parse(fs.readFileSync(SAVE))); G.Sim.season(S); G.Sim.arriveTown(S); G.Sim.setPace(S, G.pace); G.Sim.step(S, 1);
  console.log(`\narrived in ${G.W.LOCALE.name}`); look(G, S, 'arrived'); day(G, S, 2);
  const whole = S.people.length;
  if (a2 !== '-') G.Sim.depart(S, +a2);
  const { byId, open, ...o } = S, text = JSON.stringify(o); fs.writeFileSync(SAVE, text);
  console.log(`  whole people ${whole}  towns kept ${Object.keys(S.towns || {}).join(' ')}  save ${(text.length / 1e6).toFixed(1)}MB`);
} else {
  const { DEFS } = await import('../js/towns/index.js'), towns = Object.keys(DEFS).map(Number);
  let bad = 0;
  const run = (...args) => { const r = cp.spawnSync('node', [me, ...args.map(String)], { encoding: 'utf8' }); process.stdout.write(r.stdout); if (r.status) { bad++; process.stdout.write(r.stderr); } return !r.status; };
  for (const t of towns) run('town', t);
  console.log('\nROUND TRIP');
  const route = [1, 6, 5, 9, 3, 0].filter(t => DEFS[t]);
  const G = await load(0), S = G.Sim.newGame(); G.Sim.step(S, 600); G.Sim.depart(S, route[0]);
  const { byId, open, ...o } = S; fs.writeFileSync(SAVE, JSON.stringify(o));
  for (let i = 0; i < route.length; i++) if (!run('move', route[i], i + 1 < route.length ? route[i + 1] : '-')) break;
  console.log(bad ? `\nFAILED in ${bad} places` : '\nall towns ok'); process.exitCode = bad ? 1 : 0;
}
