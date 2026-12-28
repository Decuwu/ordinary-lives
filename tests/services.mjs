// Services: two months of ordinary life, then a meteor, a tsunami and a save round trip.
// Args: days | meteor | wave | calls (big calls, speeds, moving town) | cost [git ref to compare with, default the batch 3 groundwork]
const arg = process.argv[2] || 'all';
if (arg === 'ms') { // child step: CPU ms a day for one tree, same seeded run each time
  const root = process.argv[3], Sim = await import(root + '/js/sim.js'), { SPEEDS } = await import(root + '/js/time.js'); let a = 7;
  Math.random = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const S = Sim.newGame(), out = [];
  for (const i of [2, 5]) { Sim.setPace(S, SPEEDS[i]); Sim.step(S, 1440); const t = process.cpuUsage(); for (let h = 0; h < 480; h++) Sim.step(S, 60); const u = process.cpuUsage(t); out.push(Math.round((u.user + u.system) / 20000)); }
  console.log(JSON.stringify(out)); process.exit();
}
if (arg === 'cost') {
  const cp = await import('child_process'), fs = await import('fs'), os = await import('os'), here = new URL('..', import.meta.url).pathname;
  const old = fs.mkdtempSync(os.tmpdir() + '/olbase-'); cp.execSync(`git -C ${here} archive ${process.argv[3] || '83465f4'} | tar x -C ${old}`);
  const res = { before: [], after: [] }; for (let k = 0; k < 3; k++) for (const [n, root] of [['before', old], ['after', here]]) res[n].push(JSON.parse(cp.execFileSync('node', [new URL(import.meta.url).pathname, 'ms', root]).toString()));
  const best = (n, i) => Math.min(...res[n].map(r => r[i]));
  for (const [i, n] of [[0, '10s'], [1, '1h']]) console.log(`ms a day at ${n}: before ${best('before', i)}, after ${best('after', i)} (${Math.round((best('after', i) / best('before', i) - 1) * 100)}%)`);
  fs.rmSync(old, { recursive: true }); process.exit();
}
if (arg === 'wave') globalThis.OL_TOWN = 3;
const Sim = await import('../js/sim.js'), Svc = await import('../js/services.js'), Dis = await import('../js/disaster.js'), { LOCAL } = await import('../js/country.js'), { DAY, hhmm } = await import('../js/util.js');
const median = a => a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0;
const stuck = S => S.people.filter(p => p.duty && (!p.alive || !Svc.unitOf(S, p))).length;
const check = S => { const o = [0, 0, 0]; for (const p of S.people) if (p.alive && p.d === LOCAL && Sim.posOf(S, p, S.t, o) && !isFinite(o[0] + o[1])) throw Error('NaN position ' + p.act); for (const u of S.units) if (Svc.unitAt(S, u, o) && !isFinite(o[0] + o[1] + o[2])) throw Error('NaN unit ' + u.key); };
const trip = S => { const { byId, open, ...o } = S; return Sim.revive(JSON.parse(JSON.stringify(o))); };
function days(n) {
  let S = Sim.newGame(); const ms = []; let worst = 0, onDuty = 0, max = 0, roads = 0, sites = new Set();
  for (let d = 0; d < n; d++) {
    const t = performance.now(); for (let h = 0; h < 24; h++) { Sim.step(S, 60); worst += stuck(S); check(S); max = Math.max(max, Svc.openIncidents(S).length); onDuty = Math.max(onDuty, S.people.filter(p => p.duty > 0).length); for (const s of S.sites) sites.add(s.id); } ms.push(performance.now() - t);
    if (d === 20) { const i = S.incidents.length, u = S.units.length; S = trip(S); if (S.units.length !== u || S.incidents.length !== i) throw Error('save lost things'); console.log('round trip on day 20 with', Svc.openIncidents(S).length, 'open,', S.people.filter(p => p.duty).length, 'on duty'); }
  }
  const st = S.svc.stats, J = S.jus?.stats || {};
  console.log(`\n${n} days. Incidents by type`, JSON.stringify(st.inc), 'total', Object.values(st.inc).reduce((a, b) => a + b, 0));
  console.log('median response', median(st.resp), 'min, slowest', Math.max(0, ...st.resp), 'max open at once', max, 'most on duty', onDuty, 'sites', sites.size);
  console.log('justice', JSON.stringify(J), 'open cases', S.jus?.cases.length, 'in prison', S.people.filter(p => p.alive && p.jail).length);
  console.log('hospital stays', st.stays, 'in now', S.svc.ward.length, 'deaths', S.count.died, 'damaged buildings', S.bld.filter(b => b.hp < 97).length);
  console.log('stuck duty (hourly checks)', worst, '| ms a day, hour steps: median', Math.round(median(ms)));
  if (worst) process.exitCode = 1;
}
function disaster(size, def, type, laws = {}) {
  let S = Sim.newGame(); Sim.step(S, 1440); Object.assign(S.laws, { defence: def }, laws); Dis.launch(S, size, 0, type ? 0 : -20, type);
  while (S.dis.phase !== 'after') Sim.step(S, Math.max(.5, Math.min(5, S.dis.phase === 'warning' ? S.dis.at - S.t : 5)));
  const D0 = S.t, trapped = S.people.filter(p => p.alive && p.trapped).length; let first = 0, clear = 0, tripped = false, manned = 0, lastCrew = 0, lastTape = 0, last = 0;
  for (let i = 0; i < 12 * 72; i++) {
    Sim.step(S, 5); check(S);
    if (!first && S.units.some(u => u.state === 'scene')) first = S.t - D0;
    if (!clear && !S.people.some(p => p.alive && p.trapped)) clear = (S.t - D0) / 60;
    const age = S.dis ? (S.t - S.dis.at) / 60 : 0, ruins = Svc.openIncidents(S).filter(x => x.type === 'collapse' || x.type === 'flood');
    if (S.units.some(u => u.state === 'scene' && ruins.some(x => x.id === u.inc))) { lastCrew = age; if (age <= 12) manned++; }
    if (ruins.some(x => x.r > 0)) lastTape = age;
    if (S.people.some(p => p.alive && p.trapped)) last = age;
    if (i === 30 && !tripped) { tripped = true; S = trip(S); }
  }
  const D = S.dis || {};
  console.log(`${type || 'meteor'} size ${size} defence ${def}${laws.police === 0 ? ' police 0 health 0' : ''}: trapped ${trapped}, dead ${D.dead}, saved ${D.saved}, first unit at a scene ${first ? Math.round(first) + ' min' : 'never'}, everyone out after ${clear ? clear.toFixed(1) + ' h' : '72h+'}, stuck ${stuck(S)}`);
  console.log(`    last person still trapped at ${last.toFixed(1)} h, crews at ruins for ${(manned / 12).toFixed(1)} of the first 12 h (last there ${lastCrew.toFixed(1)} h), tape until ${lastTape.toFixed(1)} h, trapped now ${S.people.filter(p => p.alive && p.trapped).length}`);
  if (stuck(S)) process.exitCode = 1;
}
if (arg === 'all' || arg === 'days') days(+process.argv[3] || 60);
if (arg === 'all' || arg === 'meteor') { console.log(''); disaster(1, 0, undefined, { police: 0, health: 0 }); for (const d of [0, 60, 200]) disaster(1, d); }
if (arg === 'wave') { for (const d of [0, 60, 200]) disaster(1, d, 'tsunami'); const S = Sim.newGame(); Sim.step(S, DAY * 20); console.log('port, 20 days', JSON.stringify(S.svc.stats.inc), 'stuck', stuck(S)); }
if (arg === 'all' || arg === 'calls') {
  const { SPEEDS } = await import('../js/time.js');
  let S = Sim.newGame(); Sim.step(S, 600); S.country.crime = 80; S.svc.calls = {};
  const ids = () => Svc.bigCalls(S).map(c => c.id).join(' '), app = () => { const a = S.people.filter(p => p.alive && p.d === LOCAL); return (a.reduce((s, p) => s + p.mood, 0) / a.length).toFixed(1); };
  console.log('\nbig calls on offer:', ids(), '| mood', app()); for (const c of ['army', 'curfew', 'emergency']) if (!Svc.doCall(S, c)) throw Error('could not ' + c);
  Sim.step(S, 120); S = trip(S); console.log('  army, curfew and emergency on. curfew', S.laws.curfew, 'protest', S.laws.protest, 'incidents', S.incidents.map(i => i.type).join(' '), 'on duty', S.people.filter(p => p.duty > 0).length);
  Sim.step(S, DAY * 3); Svc.doCall(S, 'endemergency'); console.log('  3 days later: curfew', S.laws.curfew, 'protest', S.laws.protest, 'army', !!S.svc.calls.army, 'stuck', stuck(S), '| mood', app());
  Dis.launch(S, 1, 0, -20); console.log('  warning given: on offer', ids()); if (Svc.doCall(S, 'evacuate')) console.log('  evacuating', S.people.filter(p => p.alive && p.resp === 'evac').length);
  const night = curfew => { // the same evening with and without the emergency curfew
    const T = Sim.newGame(); T.country.crime = 80; T.svc.calls = {}; if (curfew && !Svc.doCall(T, 'curfew')) throw Error('no curfew on offer');
    Sim.step(T, 22.5 * 60 - T.t % DAY); const o = [0, 0, 0], a = T.people.filter(p => p.alive && p.d === LOCAL && !p.duty);
    return `at ${hhmm(T.t)} curfew law ${T.laws.curfew}: outdoors ${a.filter(p => Sim.posOf(T, p, T.t, o)).length}, in the pub, cafe or cinema ${a.filter(p => ['pub', 'cafe', 'cinema'].includes(p.act)).length}`;
  };
  console.log('no curfew     ', night(false)); console.log('emergency one ', night(true));
  S = Sim.newGame(); S.country.crime = 90;
  for (const i of [1, 5, 6, 2, 1, 6]) { Sim.setPace(S, SPEEDS[i]); for (let n = 0; n < 60; n++) { Sim.step(S, i === 1 ? 1 : i === 6 ? 720 : 60); check(S); if (stuck(S)) throw Error('stuck at speed ' + SPEEDS[i].id); } }
  console.log('speed changes: ok, incidents', JSON.stringify(S.svc.stats.inc), 'median response', median(S.svc.stats.resp));
  Sim.setPace(S, SPEEDS[2]); Svc.createIncident(S, { type: 'medical', who: [S.people.find(p => p.alive && p.d === LOCAL && p.act === 'sleep').id], x: 0, z: 0 }); Sim.step(S, 8);
  Sim.depart(S, 3); if (S.people.some(p => p.duty || p.case || p.ward)) throw Error('left town while on duty'); for (const p of S.people) if (p.alive) p.at = 'far'; S.t += DAY * 5; S.day += 5; Sim.arriveTown(S); Sim.step(S, DAY * 2);
  console.log('moved town and back: units', S.units.length, 'stuck', stuck(S));
}
if (arg === 'all') { const cp = await import('child_process'); process.stdout.write(cp.execFileSync('node', [new URL(import.meta.url).pathname, 'wave']).toString()); }
