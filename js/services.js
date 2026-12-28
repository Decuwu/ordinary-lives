// Emergency services: incidents, crews and vehicles that really travel there. All state is plain data on S so it saves.
// S.units:     { id, svc, home (place id), veh, crew: [person ids], state, inc (incident id or 0), path (from roadPath, or null), t0, t1 (when it sets off and arrives), x, z, a (where it is when still) }
//              svc: police | fire | ambulance | coastguard | rescue | drugs | army. veh: police | fire | ambulance | lifeboat | rescue | van | truck | tank | prison
//              state: 'base' (parked out of sight), 'out' (lights and siren on, driving there), 'scene' (stopped there, lights on), 'back' (driving home, no lights), 'patrol' (driving about, no lights)
// S.incidents: { id, type, x, z, place, t, stage: 'reported'|'attended'|'cleared', r (cordon radius in metres, 0 = none), units: [unit ids], who: [person ids], text (one line for the player), end }
//              type: crime | raid | fire | medical | crash | collapse | flood | riot | drowning | missing | checkpoint
// p.duty: a unit id (crew, or somebody being carried), 1000000 + site id (builders), or minus an incident id (missing, in the sea).
import { DAY, clamp, chance, range, irange, pick, hash, dowOf } from './util.js';
import { places, buildings, flatInfo, roadPath, along, walkPath, setCordons, detour, SHORE, COAST, LOCALE, HALF } from './world.js';
import { LOCAL } from './country.js';
import { remember, ageOf, name } from './people.js';
import * as Sim from './sim.js'; import * as Mind from './minding.js';
import * as Jus from './justice.js';
import * as Dis from './disaster.js';

export const SITE = 1000000;
const EPS = 1e-6, EMERGENCY = ['police', 'brigade', 'hospital'];
const near = (a, b, c, d) => Math.hypot(a - c, b - d);
export const store = S => S.svc ||= { due: [], calls: {}, ward: [], sig: '', uid: 1, stats: { inc: {}, resp: [], stays: 0 } };

// ---- the fleet
const POLICE = ['Police constable', 'Detective', 'Police inspector', 'Armed response officer'];
const FIRE = ['Firefighter', 'Watch manager', 'Station commander'];
const ARMY = ['Soldier', 'Sergeant', 'Army engineer', 'Major'];
const scale = (n, budget) => Math.max(1, Math.round(n * clamp(.5 + budget / 200, .5, 1.5)));
const FLEET = { // key: what it is, how many there should be, crew size and fewest it can go with
  police: { svc: 'police', veh: 'police', home: 'police', size: 2, min: 1, jobs: POLICE, n: L => scale(3, L.police) },
  van: { svc: 'police', veh: 'van', home: 'police', size: 4, min: 2, jobs: POLICE, n: () => 1 },
  drugs: { svc: 'drugs', veh: 'van', home: 'police', size: 3, min: 2, jobs: ['Drugs officer', 'Detective'], n: () => 1 },
  prison: { svc: 'police', veh: 'prison', home: 'prison', size: 2, min: 1, jobs: ['Prison officer'], n: () => 1 },
  fire: { svc: 'fire', veh: 'fire', home: 'brigade', size: 5, min: 2, jobs: FIRE, n: L => scale(2, L.fire ?? 100) },
  ambulance: { svc: 'ambulance', veh: 'ambulance', home: 'hospital', size: 2, min: 1, jobs: ['Paramedic', 'Hospital nurse'], n: L => scale(3, L.health) },
  rescue: { svc: 'rescue', veh: 'rescue', home: 'brigade', size: 5, min: 2, jobs: FIRE, n: () => 1 },
  coastguard: { svc: 'coastguard', veh: 'lifeboat', home: 'brigade', size: 4, min: 2, jobs: FIRE, n: () => COAST ? 1 : 0 },
  army: { svc: 'army', veh: 'truck', home: 'barracks', size: 6, min: 2, jobs: ARMY, n: L => (L.army ?? 60) > 0 ? scale(3, (L.army ?? 60) * 1.6) : 0 },
  tank: { svc: 'army', veh: 'tank', home: 'barracks', size: 3, min: 2, jobs: ARMY, n: L => (L.army ?? 60) > 0 ? 1 : 0 },
};
const BUDGET = { police: 'police', van: 'police', drugs: 'police', prison: 'police', fire: 'fire', rescue: 'fire', coastguard: 'fire', ambulance: 'health', army: 'army', tank: 'army' };
const budget = (S, key) => S.laws[BUDGET[key]] ?? (BUDGET[key] === 'army' ? 60 : 100);
const quay = () => [20, SHORE + 7];
const basePos = key => key === 'coastguard' ? quay() : [places[FLEET[key].home].x, places[FLEET[key].home].z];

function reconcile(S) { // make the number of vehicles match the budgets; only idle ones are ever taken away
  const V = store(S);
  for (const key in FLEET) {
    const want = FLEET[key].n(S.laws), have = S.units.filter(u => u.key === key);
    for (let i = have.length; i < want; i++) {
      const [x, z] = basePos(key), K = FLEET[key];
      S.units.push({ id: V.uid++, key, n: i + 1, svc: K.svc, home: K.home, veh: K.veh, crew: [], state: 'base', inc: 0, path: null, t0: 0, t1: 0, x, z, a: 0, cargo: [], job: null, until: 0 });
    }
    for (const u of have.slice(want)) if (u.state === 'base' && !u.t0 && !u.crew.length) S.units.splice(S.units.indexOf(u), 1);
  }
}

// ---- names for the player
const UNIT = { police: 'Police car', van: 'Police van', drugs: 'Drugs squad van', prison: 'Prison van', fire: 'Fire engine', ambulance: 'Ambulance', rescue: 'Rescue truck', coastguard: 'Lifeboat', army: 'Army truck', tank: 'Tank' };
export const unitName = u => UNIT[u.key] + (['police', 'fire', 'ambulance', 'army'].includes(u.key) ? ' ' + u.n : '');
const where = (S, i) => !i ? '' : i.place && places[i.place] ? places[i.place].name : i.z > SHORE ? 'sea' : 'the street';
export function unitDoing(S, u) {
  const i = S.incidents.find(i => i.id === u.inc);
  if (u.job === 'carry') return u.veh === 'ambulance' ? 'Taking a patient to hospital' : u.veh === 'prison' ? 'Taking a prisoner to prison' : 'Taking somebody to the police station';
  if (u.state === 'base') return u.t0 ? 'Crew getting ready' : 'At base';
  if (u.state === 'patrol') return 'On patrol';
  if (u.state === 'back') return 'Heading back';
  if (!i) return u.state === 'out' ? 'On the way' : 'Waiting';
  return (u.state === 'out' ? 'On the way: ' : 'At the scene: ') + i.text;
}
export const openIncidents = S => (S.incidents || []).filter(i => i.stage !== 'cleared');

// ---- crews
const fit = (S, p) => p && p.alive && p.d === LOCAL && !p.duty && !p.jail && !p.trapped && !p.ward && !p.case && p.hurt < 40 && !p.ill && p.at !== 'away' && p.at !== 'prison';
const fitAt = (S, p) => fit(S, p) || p && p.alive && p.d === LOCAL && !p.duty && !p.jail && !p.trapped && !p.ward && !p.case && p.hurt < 40 && !p.ill && p.at === 'prison' && p.job?.b === 'prison';
function take(S, p, id, act = 'work') { // out of their place and into a vehicle
  Sim.finishAct(S, p); Sim.leave(p); p.at = ''; p.leg = null; p.legs = []; p.goal = null; p.driving = 0; p.duty = id; p.act = act; p.since = S.t; Sim.wakeAt(p, S.t + 60);
}
export function release(S, p, at, act) { // back into the world, then on with their day
  if (!p || !p.duty) return; p.duty = 0;
  if (!p.alive || p.d !== LOCAL) return;
  Sim.finishAct(S, p); Sim.leave(p);
  const spot = at || p.job?.b, to = spot && (spot === 'away' || places[spot]) ? spot : Sim.homeAt(S, p);
  Sim.enter(p, to); p.act = act || (to === p.job?.b ? 'work' : 'home'); p.since = S.t; p.leg = null; p.legs = [];
  Sim.replan(S, p);
}
function crewUp(S, u, not = []) { // people on shift first; at most one crew per service is called in from home
  const K = FLEET[u.key], staff = p => p.job && p.job.b === K.home && K.jobs.includes(p.job.title);
  if (u.crew.length >= K.min) return true;
  const on = Sim.present(S, K.home).filter(p => fitAt(S, p) && staff(p) && p.act === 'work' && !not.includes(p.id));
  let off = [], called = 0;
  if (on.length + u.crew.length < K.min) {
    const out = S.units.some(v => v !== u && v.svc === u.svc && v.oncall && v.crew.length);
    if (!out || S.dis || u.svc === 'army') { off = S.people.filter(p => staff(p) && fit(S, p) && !on.includes(p) && !not.includes(p.id)); called = 1; }
  }
  const pool = [...on, ...off];
  if (pool.length + u.crew.length < K.min) return false;
  for (const p of pool.slice(0, K.size - u.crew.length)) { u.crew.push(p.id); take(S, p, u.id); }
  u.oncall = called; return true;
}
function standDown(S, u) { // crew back to work
  for (const id of u.crew) { const p = S.byId.get(id); if (p && p.duty === u.id) release(S, p); }
  u.crew = []; u.oncall = 0;
}

// ---- driving
const speed = () => Math.max(45, 37 * Sim.PACE.car); // about twice normal traffic, metres a game minute
const tmp = [0, 0, 0];
function posNow(S, u) { if (u.path && (u.state === 'out' || u.state === 'back' || u.state === 'patrol')) { unitAt(S, u, tmp); return [tmp[0], tmp[1]]; } return [u.x, u.z]; }
const line = (a, b) => { const d = Math.max(.1, near(...a, ...b)); return { pts: [a, b], cum: [0, d], len: d }; };
function drive(S, u, to, state, path) {
  const from = posNow(S, u);
  u.path = path || (u.key === 'coastguard' ? line(from, [to[0], Math.max(SHORE + 4, to[1])]) : roadPath(from, to));
  u.state = state; u.t0 = S.t; u.t1 = S.t + Math.max(.6, u.path.len / speed()); u.pc = Sim.PACE.car;
}
export function unitAt(S, u, o) { // fills o with [x, z, angle]; 0 parked out of sight, 1 driving, 2 stopped at a scene
  if (u.state === 'base') return 0;
  if (u.state === 'scene' || !u.path) { o[0] = u.x; o[1] = u.z; o[2] = u.a; return 2; }
  along(u.path, clamp((S.t - u.t0) / (u.t1 - u.t0 || 1)) * u.path.len, o); return 1;
}
function goHome(S, u) {
  u.inc = 0; u.job = null;
  if (!u.crew.length && !u.cargo.length) { u.state = 'base'; u.path = null; u.t0 = 0; [u.x, u.z] = basePos(u.key); return; }
  drive(S, u, basePos(u.key), 'back');
}
function park(S, u) { standDown(S, u); u.state = 'base'; u.path = null; u.t0 = u.t1 = 0; u.inc = 0; u.job = null; [u.x, u.z] = basePos(u.key); }

// somebody taken somewhere: police station, hospital or prison
export function convey(S, u, p, dest) {
  if (p.duty !== u.id) take(S, p, u.id, 'held');
  u.cargo.push(p.id); u.job = 'carry'; u.dest = dest; u.inc = 0;
  drive(S, u, [places[dest].x, places[dest].z], 'out');
}
function deliver(S, u) {
  const dest = u.dest;
  for (const id of u.cargo) {
    const p = S.byId.get(id); if (!p || !p.alive) continue; if (p.duty === u.id) p.duty = 0;
    if (dest === 'police') Jus.book(S, p); else if (dest === 'hospital') admit(S, p); else Jus.jailed(S, p);
  }
  u.cargo = []; u.job = null; u.state = 'back'; u.x = places[dest].x; u.z = places[dest].z; u.path = null;
}
export function prisonRun(S, p) { // court to prison in the van, if there is one to be had
  const u = S.units.find(u => u.key === 'prison' && u.state === 'base' && !u.t0);
  if (!u || !crewUp(S, u)) return false;
  u.x = places.court.x; u.z = places.court.z; convey(S, u, p, 'prison'); return true;
}

// ---- incidents
const WANT = { crime: ['police'], raid: ['drugs', 'police'], fire: ['fire'], medical: ['ambulance'], crash: ['ambulance', 'police'], riot: ['police', 'van'], drowning: ['coastguard'], missing: ['police'] };
const RADIUS = { fire: 19, raid: 11, crash: 10, riot: 22, collapse: 14, flood: 12 };
const WAIT = { crime: 180, riot: 120, raid: 120, medical: 240, crash: 180, missing: 300, fire: 400, drowning: 60 }; // minutes before we stop trying
export function createIncident(S, o) {
  const i = { id: S.nextInc++, type: o.type, x: o.x, z: o.z, place: o.place || null, t: S.t, stage: 'reported', r: o.r ?? RADIUS[o.type] ?? 0, units: [], who: o.who || [], text: o.text || o.type, end: 0 };
  Object.assign(i, { sub: o.sub || '', vic: o.vic || 0, ev: o.ev ?? Math.random(), want: [...(o.want || WANT[o.type] || [])], arr: 0, next: 0, heat: 0 });
  S.incidents.push(i); const n = store(S).stats.inc; n[i.type] = (n[i.type] || 0) + 1;
  fill(S, i); refreshCordons(S); return i;
}
const free = u => !u.cargo.length && !u.job && !u.inc && (u.state === 'base' && !u.t0 || u.state === 'back' || u.state === 'patrol');
function turnout(S, u) { // minutes before the wheels turn
  const b = clamp(budget(S, u.key), 25, 200); let m = range(1.5, 4) * 100 / b + (u.oncall ? range(5, 10) : 0);
  if (S.dis && S.dis.phase === 'after') m = range(3, 12) / clamp(Dis.effort(S), .3, 2) + (u.svc === 'army' ? range(30, 60) * 60 / Math.max(10, S.laws.army ?? 60) : 0);
  return m;
}
function assign(S, u, i) {
  u.inc = i.id; if (!i.units.includes(u.id)) i.units.push(u.id);
  if (u.state === 'base') { u.t0 = S.t + turnout(S, u); u.t1 = 0; } else drive(S, u, [i.x, i.z], 'out');
}
function fill(S, i) { // send the nearest free unit of each kind still wanted
  for (let k = 0; k < i.want.length; k++) {
    let key = i.want[k];
    const list = S.units.filter(u => (u.key === key || key === 'police' && u.key === 'van') && free(u));
    list.sort((a, b) => { const p = posNow(S, a), q = posNow(S, b); return (a.key !== key) - (b.key !== key) || near(...p, i.x, i.z) - near(...q, i.x, i.z); });
    const u = list.find(u => crewUp(S, u)); if (!u) continue;
    assign(S, u, i); i.want.splice(k--, 1);
  }
}
function fillAll(S) { for (const i of S.incidents) if (i.stage !== 'cleared' && i.want.length) fill(S, i); }
const unitsOf = (S, i) => S.units.filter(u => u.inc === i.id);
function clearInc(S, i) {
  if (i.stage === 'cleared') return;
  i.stage = 'cleared'; i.end = S.t; i.want = []; i.next = 0;
  for (const u of unitsOf(S, i)) { if (u.state === 'base') park(S, u); else { u.inc = 0; nextJob(S, u); } }
  for (const id of i.who) { const p = S.byId.get(id); if (p && p.duty === -i.id) release(S, p, Sim.homeAt(S, p), 'home'); }
  if (i.type === 'fire' && i.place && S.bld[places[i.place].b]) S.bld[places[i.place].b].fire = 0;
  i.units = []; refreshCordons(S);
}
function nextJob(S, u) { // straight on to the next call if one is waiting
  const i = S.incidents.find(i => i.stage !== 'cleared' && i.want.includes(u.key));
  if (i && u.crew.length && !u.cargo.length) { i.want.splice(i.want.indexOf(u.key), 1); u.job = null; assign(S, u, i); } else goHome(S, u);
}
function leaveScene(S, u) {
  const i = S.incidents.find(i => i.id === u.inc); u.until = 0; u.inc = 0;
  if (i) { i.units = i.units.filter(id => id !== u.id); finishScene(S, i, u); }
  if (u.state === 'scene') nextJob(S, u); // finishScene may already have sent it off with somebody
  if (i && i.arr && !i.units.length && !['fire', 'collapse', 'flood'].includes(i.type)) clearInc(S, i);
}
function duration(S, i, u) {
  const t = i.type;
  if (t === 'fire') return 400; if (t === 'collapse' || t === 'flood') return 3000; if (t === 'checkpoint') return Math.max(10, (store(S).calls.army?.until || S.t) - S.t);
  if (t === 'missing') return range(30, 130) * 100 / Math.max(40, S.laws.police);
  if (t === 'riot') return range(40, 90); if (t === 'medical') return range(6, 12); if (t === 'drowning') return range(8, 16);
  if (t === 'crash') return range(18, 30); if (t === 'raid') return range(20, 35);
  return range(12, 24);
}
function arrive(S, u) {
  if (u.job === 'carry') { deliver(S, u); if (u.state === 'back') nextJob(S, u); return; }
  if (u.state === 'patrol') { u.x = u.path.pts.at(-1)[0]; u.z = u.path.pts.at(-1)[1]; u.path = null; u.state = 'back'; goHome(S, u); return; }
  if (u.state === 'back') { park(S, u); fillAll(S); return; }
  const i = S.incidents.find(i => i.id === u.inc);
  const end = u.path.pts.at(-1), prev = u.path.pts.at(-2) || end;
  u.x = end[0]; u.z = end[1]; u.a = Math.atan2(end[0] - prev[0], end[1] - prev[1]); u.path = null; u.state = 'scene';
  if (!i || i.stage === 'cleared') { u.inc = 0; nextJob(S, u); return; }
  u.arr = S.t; u.until = S.t + duration(S, i, u);
  if (!i.arr) { i.arr = S.t; i.stage = 'attended'; store(S).stats.resp.push(Math.round((S.t - i.t) * 10) / 10); if (store(S).stats.resp.length > 400) store(S).stats.resp.shift(); }
  attend(S, i, u);
}

// what happens when they get there
function attend(S, i, u) {
  const p = S.byId.get(i.who[0]);
  if (i.type === 'crime' || i.type === 'raid') {
    if (u.svc === 'police' || u.key === 'drugs') for (const id of i.who) { // arrests
      const q = S.byId.get(id); if (i.done?.includes(id)) continue; (i.done ||= []).push(id);
      if (Jus.attend(S, i, q) && u.state === 'scene') { u.inc = 0; i.units = i.units.filter(x => x !== u.id); convey(S, u, q, 'police'); break; }
    }
    if (!i.units.length) clearInc(S, i);
  } else if (i.type === 'riot' && u.key === 'police') {
    const crowd = Sim.present(S, 'square').filter(q => q && q.act === 'protest' && !q.duty);
    if (crowd.length && (!S.laws.protest || i.sub === 'pub')) { const q = pick(crowd); if (chance(.5) && Jus.arrestNow(S, q, 'illegal protest')) { u.inc = 0; i.units = i.units.filter(x => x !== u.id); convey(S, u, q, 'police'); } }
    if (i.sub === 'pub' && p && p.alive && u.state === 'scene' && Jus.attend(S, i, p)) { u.inc = 0; i.units = i.units.filter(x => x !== u.id); convey(S, u, p, 'police'); }
  } else if ((i.type === 'medical' || i.type === 'crash') && u.key === 'ambulance') {
    if (p && p.alive && !p.ward && !p.duty) treat(S, i, u, p);
  } else if (i.type === 'drowning' && p && p.alive && p.duty === -i.id) {
    p.hurt = clamp(p.hurt + range(5, 45), 0, 80); remember(S, p, 'The sea had me. Then there were hands, and an orange boat.', 14);
    Sim.news(S, `The lifeboat pulled ${name(p)} from the sea.`, 'local', p.id, 1, [i.x, i.z]);
    release(S, p, Sim.homeAt(S, p), 'home'); if (p.hurt >= 30) createIncident(S, { type: 'medical', sub: 'sea', who: [p.id], x: places.stop.x, z: SHORE - 4, text: 'somebody pulled from the sea' });
  }
}
function finishScene(S, i, u) {
  const p = S.byId.get(i.who[0]);
  if (i.type === 'missing' && p && p.duty === -i.id) {
    release(S, p, Sim.homeAt(S, p), 'home'); remember(S, p, 'I got lost. A police officer walked me home.', 4);
    for (const id of p.par) { const q = S.byId.get(id); if (q?.alive) remember(S, q, `They found ${p.fn}. I could not stop shaking.`, 18, p.id); }
    Sim.news(S, `${p.fn} ${p.ln}, who was missing, has been found safe.`, 'local', p.id, 1);
  }
  if (i.type === 'riot') Sim.news(S, 'Police have stood down in the district.', 'crime', null, 0, [i.x, i.z]);
}
function treat(S, i, u, p) {
  const heart = p.ill?.n === 'heart trouble', serious = p.hurt >= 38 || heart || i.sub === 'birth', delay = S.t - i.t;
  if ((p.hurt >= 65 || heart) && chance(clamp((delay - 25) / 260, 0, .4))) { Sim.die(S, p, 'before the ambulance could get there'); return; }
  if (serious && Sim.isOpen(S, 'hospital')) { p.amb = S.day; u.inc = 0; i.units = i.units.filter(x => x !== u.id); convey(S, u, p, 'hospital'); if (!i.units.length) clearInc(S, i); return; }
  p.hurt = Math.max(0, p.hurt - 8 - 10 * S.laws.health / 100); remember(S, p, 'The paramedics patched me up where I was.', 4);
}
function admit(S, p) {
  const V = store(S); p.duty = 0; p.ward = { since: S.t, birth: p.preg >= 60 ? 1 : 0 }; p.hurt = Math.min(p.hurt, 72); V.stats.stays++;
  if (p.ill) p.ill = { ...p.ill, r: p.ill.r * clamp(1 - .35 * S.laws.health / 100, .2, 1) };
  if (!V.ward.includes(p.id)) V.ward.push(p.id);
  Sim.finishAct(S, p); Sim.leave(p); Sim.enter(p, 'hospital'); p.act = 'ward'; p.since = S.t; p.leg = null; p.legs = [];
  remember(S, p, p.ward.birth ? 'On the maternity ward. This is really happening.' : 'Woke up under the strip lights in the hospital.', p.ward.birth ? 8 : -10);
  if (!p.ward.birth && (S.faved.includes(p.id) || chance(.3))) Sim.news(S, `${name(p)} was taken to ${places.hospital.name}.`, 'local', p.id);
  Sim.replan(S, p);
}
function discharge(S, p, quiet) {
  const V = store(S); V.ward = V.ward.filter(id => id !== p?.id); if (!p || !p.ward) return; p.ward = null;
  if (!p.alive || quiet) return; remember(S, p, 'Home from hospital. My own kettle.', 10); Sim.replan(S, p);
}
function wardHour(S, h) {
  const V = store(S), c = S.laws.health / 100;
  for (const id of [...V.ward]) {
    const p = S.byId.get(id); if (!p || !p.alive || !p.ward || p.d !== LOCAL) { V.ward = V.ward.filter(x => x !== id); if (p) p.ward = null; continue; }
    p.need.food = Math.max(p.need.food, 62); p.hurt = Math.max(0, p.hurt - .15 - .65 * c); if (p.ill) { p.ill.d -= c / 30; if (p.ill.d <= 0) p.ill = null; }
    const days = (S.t - p.ward.since) / DAY, well = p.ward.birth ? !p.preg && days > 1 : p.hurt < 22 && !p.ill && days > 1;
    if (well || days > 14 || !Sim.isOpen(S, 'hospital') || p.trapped) { discharge(S, p); continue; }
    if (h >= 14 && h <= 19 && p.ward.seen !== S.day) { // somebody from the family calls in
      const q = [p.partner, ...p.kids, ...p.par].map(i => S.byId.get(i)).find(q => q && fit(S, q) && !q.leg && ageOf(q, S.day) > 10 && (q.act === 'home' || q.act === 'tv'));
      if (q && chance(.6)) { p.ward.seen = S.day; send(S, q, 'visit', 'hospital', 50); remember(S, q, `Sat with ${p.fn} at the hospital.`, -3, p.id); remember(S, p, `${q.fn} came to see me.`, 12, q.id); }
    }
  }
}
export function send(S, p, act, place, stay = 0) { // change what somebody does next; they walk there themselves
  if (p.leg || p.duty) return; const back = stay && { t: S.t + stay, act: 'home', place: Sim.homeAt(S, p) };
  p.plan.splice(p.pi, 0, { t: S.t, act, place }); if (back) { p.plan.splice(p.pi + 1, 0, back); } Sim.wakeAt(p, S.t + range(.05, 1.5));
}

// ---- fires
export function startFire(S, b) {
  const B = S.bld[b.idx]; if (!B || B.hp < 40 || B.fire || S.dis) return null; B.fire = 1;
  const i = createIncident(S, { type: 'fire', place: b.id, x: b.x, z: b.z, r: Math.max(RADIUS.fire, Math.min(b.w, b.d) / 2 + 9), text: 'fire at ' + b.name });
  i.heat = 1; i.next = S.t + 5;
  Sim.news(S, `Fire at ${b.name}.`, 'disaster', null, 1, [b.x, b.z]);
  const inside = S.people.filter(p => p.alive && p.d === LOCAL && !p.duty && !p.leg && (p.at === b.id || p.flat >= 0 && p.at === 'f' + p.flat && flatInfo(p.flat).b === b));
  const out = Sim.isOpen(S, 'school') && b.id !== 'school' ? 'park' : 'square';
  let n = 0;
  for (const p of inside) {
    if (chance(.02) && n < 2) { n++; p.hurt = clamp(p.hurt + range(20, 55), 0, 80); createIncident(S, { type: 'medical', sub: 'fire', who: [p.id], x: b.x, z: b.z, place: b.id, r: 0, text: 'somebody hurt in the fire' }); }
    send(S, p, 'shelter', out, range(90, 200)); if (ageOf(p, S.day) > 3) remember(S, p, `Smoke on the stairs at ${b.name}. We got out in what we stood in.`, -16);
  }
  return i;
}
function burn(S, i) {
  const b = buildings[places[i.place].b], B = S.bld[b.idx], here = unitsOf(S, i).filter(u => u.state === 'scene' && u.key === 'fire').length;
  i.heat -= here ? .19 * here * clamp(.6 + (S.laws.fire ?? 100) / 250, .6, 1.4) : .045;
  B.hp = Math.max(5, B.hp - Math.max(0, i.heat) * (here ? 1.3 : 4.6));
  if (B.hp < 40 && !i.gutted) {
    i.gutted = 1; let n = 0; for (const p of S.people) if (p.alive && p.d === LOCAL && p.flat >= 0 && flatInfo(p.flat).b === b) { p.flat = -1; n++; remember(S, p, 'Everything burned. The photographs.', -28); }
    Sim.news(S, `${b.name} has been gutted by fire.${n ? ` ${n} people have lost their homes.` : ''}`, 'disaster', null, 1, [b.x, b.z]);
  }
  if (i.heat <= 0 || B.hp <= 5) { if (!i.arr) Sim.news(S, `The fire at ${b.name} burned itself out. No engine came.`, 'disaster', null, 1, [b.x, b.z]); clearInc(S, i); } else i.next = S.t + 5;
}

// ---- digging people out after a disaster
const DIG = { rescue: 1.6, fire: 1, army: 1, tank: .6, police: .35, van: .5 };
const ruin = at => at && at[0] === 'f' && /\d/.test(at[1]) ? flatInfo(+at.slice(1)).b.id : at; // a flat counts as its block
const rubbleR = id => clamp(Math.max(places[id].w, places[id].d) / 2 + 4, 10, 30);
export function aftermath(S) { // one incident for every ruin with somebody under it or something burning
  const D = S.dis; if (!D || D.phase !== 'after') return; const E = Dis.effort(S); if (E <= 0) return;
  const open = new Set(openIncidents(S).map(i => i.place)), n = {};
  for (const p of S.people) {
    if (!p.alive || !p.trapped || p.d !== LOCAL) continue;
    let r = ruin(p.at);
    if (!places[r]) { r = D.rubble?.[0] || 'school'; Sim.leave(p); Sim.enter(p, r); } // caught in the street: the nearest thing to a ruin that crews can work
    n[r] = (n[r] || 0) + 1;
  }
  if (S.t - D.at < TAPE) for (const id of D.rubble || []) n[id] ||= 0;
  let count = openIncidents(S).filter(i => (i.type === 'collapse' || i.type === 'flood') && n[i.place]).length; // taped, empty ruins don't use up a crew slot
  const share = Math.min(1, .25 + E * .75), max = Math.round(12 * share);
  for (const id of Object.keys(n).sort((a, b) => n[b] - n[a])) {
    if (open.has(id) || n[id] && count >= max) continue; if (n[id]) count++;
    const pl = places[id], wet = Dis.isSea(D);
    const want = wet ? ['rescue', 'fire', 'police'] : ['rescue', 'fire', 'police'];
    if (D.size >= 1) want.push('army'); if (D.size >= 1 && count < 2) want.push('tank');
    const i = createIncident(S, { type: wet ? 'flood' : 'collapse', place: id, x: pl.x, z: pl.z, r: rubbleR(id), want, text: (wet ? 'people stranded at ' : 'people under the rubble at ') + pl.name });
    i.next = S.t + 5; i.work = 0; i.n = n[id];
  }
}
function dig(S, i) {
  const D = S.dis; if (!D || D.phase !== 'after') return clearInc(S, i);
  const here = unitsOf(S, i).filter(u => u.state === 'scene'), E = Dis.effort(S), inside = S.people.filter(p => p.alive && p.trapped && ruin(p.at) === i.place);
  const B = S.bld[places[i.place].b] || {}; // some are stranded in the open
  if (B.fire && here.some(u => u.key === 'fire') && (i.douse = (i.douse || 0) + 5) >= 30) B.fire = 0;
  if (!inside.length && !B.fire) { // everyone is out: crews stand by the worst ruins, and the tape stays up
    if (S.t - D.at >= TAPE) return clearInc(S, i);
    watch(S, i, here); i.next = S.t + 15; return;
  }
  if (inside.length && !unitsOf(S, i).length && !i.want.length) { // somebody is still in there and the crews have moved on
    i.want = WATCHERS.filter(k => S.units.some(u => u.key === k && free(u))).slice(0, 2); if (!i.want.length) i.want = ['rescue'];
    fill(S, i);
  }
  if (here.length && inside.length) {
    const hands = Sim.present(S, i.place).filter(q => q && (q.act === 'dig' || q.act === 'search')).length;
    let power = 0; for (const u of here) power += (DIG[u.key] || 0) * clamp(u.crew.length / FLEET[u.key].size, .3, 1);
    i.work += 5 * power * (1 + hands * .08) * clamp(E, .15, 2.2);
    while (i.work >= 50 && inside.length) {
      i.work -= 50; const p = inside.sort((a, b) => b.hurt - a.hurt).shift(); Dis.pullOut(S, p, here.length);
      if (p.alive && p.hurt >= 40 && openIncidents(S).filter(x => x.type === 'medical').length < 8) createIncident(S, { type: 'medical', sub: 'rubble', who: [p.id], x: i.x, z: i.z, place: i.place, r: 0, text: 'casualty at ' + places[i.place].name });
    }
  }
  i.next = S.t + 5;
}
const WATCH = 750, TAPE = 1800, SHIFT = 240, WATCHERS = ['rescue', 'fire', 'army']; // minutes after the disaster
function release1(S, i, u) { u.inc = 0; u.until = 0; i.units = i.units.filter(id => id !== u.id); nextJob(S, u); }
function watch(S, i, here) {
  const worst = openIncidents(S).filter(x => x.type === 'collapse' || x.type === 'flood').sort((a, b) => b.n - a.n).slice(0, 3);
  const keep = S.t - S.dis.at < WATCH && worst.includes(i); i.want = i.want.filter(k => keep && WATCHERS.includes(k));
  let n = 0;
  for (const u of here) {
    const needed = openIncidents(S).some(x => x !== i && x.want.includes(u.key) && !x.arr);
    if (!keep || !WATCHERS.includes(u.key) || needed || n >= 2) { release1(S, i, u); continue; }
    n++;
    if (S.t - u.arr >= SHIFT) { // a fresh crew takes over
      const old = [...u.crew]; standDown(S, u);
      if (crewUp(S, u, old) || crewUp(S, u)) u.arr = S.t; else release1(S, i, u);
    }
  }
  if (keep && !unitsOf(S, i).length && !i.want.length) { const key = WATCHERS.find(k => S.units.some(u => u.key === k && free(u))); if (key) { i.want.push(key); fill(S, i); } }
}
export function strikes(S) { // the disaster lands: everything else stops
  for (const i of openIncidents(S)) clearInc(S, i);
  for (const u of S.units) { for (const id of u.cargo) { const p = S.byId.get(id); if (p && p.duty === u.id) release(S, p, Sim.homeAt(S, p)); } u.cargo = []; park(S, u); }
  store(S).due = [];
}

// ---- cordons
function refreshCordons(S) {
  const V = store(S), list = openIncidents(S).filter(i => i.r > 0).map(i => ({ x: i.x, z: i.z, r: i.r, type: i.type, place: i.place }));
  for (const s of S.sites || []) if (s.kind === 'roadworks') list.push({ x: s.x, z: s.z, r: 4.5, type: 'works' }); // the carriageway only: pavements stay open
  const key = c => Math.round(c.x) + ',' + Math.round(c.z) + ',' + Math.round(c.r), sig = list.map(key).join(';');
  const old = new Set(V.sig.split(';')); V.sig = sig; setCordons(list);
  const fresh = list.filter(c => !old.has(key(c))); if (fresh.length) block(S, fresh);
}
export const cordonsChanged = refreshCordons;
const inside = (c, x, z) => near(x, z, c.x, c.z) < c.r;
function block(S, fresh) { // people already there move off; people on their way find another way round
  const o = [0, 0, 0];
  for (const p of S.people) {
    if (!p.alive || p.d !== LOCAL || p.duty) continue;
    const l = p.leg;
    if (l) { if (l.k === 'walk') reroute(S, p, l, fresh); continue; }
    if (!p.at || !(p.at === 'street' || p.at[0] === 'd' && p.at[1] === ':' || places[p.at]?.out) || ['dig', 'rebuild', 'search', 'protest'].includes(p.act)) continue;
    if (Sim.posOf(S, p, S.t, o) && fresh.some(c => c.type !== 'riot' && inside(c, o[0], o[1]))) { send(S, p, 'home', Sim.homeAt(S, p)); }
  }
}
function reroute(S, p, l, fresh) {
  const P = l.P || walkPath(l.a, l.b), f = clamp((S.t - l.t0) / (l.t1 - l.t0)), g = l.f0 || 0, at = (g + f * (1 - g)) * P.len;
  let i = 1; while (i < P.cum.length - 1 && P.cum[i] < at) i++;
  const here = along(P, at, [0, 0, 0]), rest = [[here[0], here[1]], ...P.pts.slice(i)];
  const cut = c => rest.some((b, k) => { if (!k) return false; const a = rest[k - 1], dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1, t = clamp(((c.x - a[0]) * dx + (c.z - a[1]) * dz) / L); return inside(c, a[0] + dx * t, a[1] + dz * t); });
  if (!fresh.some(c => !inside(c, here[0], here[1]) && cut(c))) return; // already inside: keep walking and get out
  const Q = detour(l.a, l.b); if (!Q) return;
  const same = (a, b) => Math.abs(a[0] - b[0]) < .2 && Math.abs(a[1] - b[1]) < .2;
  let k = i - 1, j = -1; while (k >= 0 && (j = Q.pts.findIndex(q => same(q, P.pts[k]))) < 0) k--;
  if (k < 0) return;
  const pts = [[here[0], here[1]], ...P.pts.slice(k, i).reverse(), ...Q.pts.slice(j + 1)], cum = [0];
  for (let n = 1; n < pts.length; n++) cum.push(cum[n - 1] + near(...pts[n], ...pts[n - 1]));
  l.P = { pts, cum, len: cum.at(-1) || .1 }; l.f0 = 0; l.t0 = S.t; l.t1 = S.t + Math.max(.02, l.P.len / l.v); Sim.wakeAt(p, l.t1);
}

// ---- where the calls come from
export function onCrime(S, p, kind, victim) { // true when a real response takes over from the dice roll
  if (p.d !== LOCAL || !S.units || !Sim.isOpen(S, 'police') || S.dis && S.dis.phase !== 'after') return false;
  if (p.duty || p.jail || p.case) return true;
  if (kind === 'assault' && victim && victim.hurt >= 40) createIncident(S, { type: 'medical', sub: 'assault', who: [victim.id], ...spot(S, victim), r: 0, text: 'somebody hurt in a fight' });
  const open = openIncidents(S).filter(i => i.type === 'crime' || i.type === 'raid');
  const same = open.find(i => i.sub === kind && (kind === 'illegal protest' || kind === 'curfew breaking') && !i.arr);
  if (same) { if (same.who.length < 6 && !same.who.includes(p.id)) same.who.push(p.id); return true; }
  if (open.length >= 5) return false;
  if (kind === 'drug possession' && !S.laws.drugs && S.units.some(u => u.key === 'drugs') && chance(.5)) { raid(S, p); return true; }
  const serious = kind === 'burglary' || kind === 'assault';
  createIncident(S, { type: 'crime', sub: kind, who: [p.id], vic: victim?.id || 0, ...spot(S, p), r: serious && chance(.5) ? 8 : 0, text: kind === 'assault' ? 'a fight' : kind });
  return true;
}
function spot(S, p) { // where somebody is, for the map
  const w = Sim.whereIs(S, p) || [places.square.x, places.square.z];
  return { x: clamp(w[0], -HALF, HALF), z: clamp(w[1], -HALF, HALF), place: places[p.at] ? p.at : null };
}
function raid(S, p) {
  const home = p.flat >= 0 ? flatInfo(p.flat).b : null;
  return createIncident(S, { type: 'raid', sub: 'drug dealing', who: [p.id], ...(home ? { x: home.x, z: home.z, place: home.id } : spot(S, p)), ev: range(.3, 1), text: 'a drugs raid' });
}
const later = (S, type, who, from = 7, to = 22) => { const d = Math.floor(S.t / DAY) * DAY, t = Math.max(S.t + 5, d + range(from, to) * 60); store(S).due.push({ t, type, who }); };
function call(S, d) { // something queued earlier in the day happens now
  const p = S.byId.get(d.who); if (!p || !fit(S, p) && !(d.type !== 'birth' && p.alive && p.d === LOCAL && !p.duty && !p.ward && !p.jail && p.at !== 'away')) return;
  const at = spot(S, p);
  if (d.type === 'birth') createIncident(S, { type: 'medical', sub: 'birth', who: [p.id], ...at, r: 0, text: 'a baby on the way' });
  else if (d.type === 'crash') { const x = Math.abs(at.x - 57) < Math.abs(at.x + 57) ? 57 : -57; createIncident(S, { type: 'crash', who: [p.id], x, z: at.z, text: 'a road accident' }); }
}
const medicalOpen = (S, id) => openIncidents(S).some(i => i.who.includes(id));
function sick(S, p, sub, text) { p.amb = S.day; createIncident(S, { type: 'medical', sub, who: [p.id], ...spot(S, p), r: 0, text }); }
function sources(S, h, mine) { // mine: everybody alive in this town
  if (S.dis && S.dis.phase !== 'after') return;
  const V = store(S), L = S.laws, calm = !S.dis, season = S.season.cold;
  let medical = openIncidents(S).filter(i => i.type === 'medical').length;
  const scan = h % 3 === 1; // the sick and the hurt are only looked for every few hours
  for (const p of mine) {
    if (!scan) break;
    if (p.ward || p.duty || p.jail || p.at === 'away' || p.trapped || medical >= 6) continue;
    if (p.hurt >= 45 && (p.amb ?? -9) < S.day - 3) { if (chance(.8)) { sick(S, p, 'hurt', 'somebody badly hurt'); medical++; } else p.amb = S.day; }
    else if (p.ill?.n === 'heart trouble' && h >= 6 && h <= 23 && p.amb !== S.day && chance(.036)) { sick(S, p, 'heart', 'heart trouble'); medical++; }
    if (p.preg === 63 && h === 1 && !V.due.some(d => d.who === p.id)) later(S, 'birth', p.id, 2, 22);
  }
  if (h === 1) for (const n of S.news) if (S.t - n.t < 120 && n.who && n.text.includes('was hit by a car') && S.byId.get(n.who)?.alive) later(S, 'crash', n.who);
  const grid = S.util.grid < .9 || S.country.reliable < .9 ? 2 : 1;
  if (calm && chance(.07 / 24 * (1 + season * 1.3) * grid * (h > 6 ? 1 : .6))) { const b = pick(buildings.filter(b => S.bld[b.idx].hp >= 60)); if (b) startFire(S, b); }
  if (h >= 8 && h <= 20 && chance(.008)) { const o = [0, 0, 0], old = mine.filter(p => ageOf(p, S.day) > 70 && fit(S, p) && Sim.posOf(S, p, S.t, o)); if (old.length) { const p = pick(old); p.hurt = clamp(p.hurt + range(38, 55), 0, 80); remember(S, p, 'My legs went from under me in the street.', -14); sick(S, p, 'fall', 'somebody collapsed in the street'); } }
  if (!calm) return;
  if (!L.drugs && (h >= 5 && h <= 7 || h >= 19 && h <= 23) && chance(.006 * L.police / 100)) { const c = mine.filter(p => fit(S, p) && ageOf(p, S.day) > 17 && ageOf(p, S.day) < 45 && p.tr.disc < .4); if (c.length) raid(S, pick(c)); }
  if (COAST && h >= 9 && h <= 20 && chance(.004 + S.season.warm * .01)) {
    const c = mine.filter(p => fit(S, p) && ageOf(p, S.day) > 11 && ageOf(p, S.day) < 75 && !p.leg);
    if (c.length) {
      const p = pick(c), x = range(-60, 90), z = SHORE + range(16, 45), i = createIncident(S, { type: 'drowning', who: [p.id], x, z, r: 0, text: 'somebody in trouble in the water' });
      take(S, p, -i.id, 'swim'); i.next = S.t + range(14, 45); Sim.news(S, `Somebody is in trouble in the water off ${LOCALE.name}.`, 'local', p.id, 1, [x, z]);
    }
  }
  if (h >= 14 && h <= 19 && chance(.004)) {
    const c = mine.filter(p => fit(S, p) && !p.leg && ageOf(p, S.day) > 4 && ageOf(p, S.day) < 12 && p.act !== 'school' && p.act !== 'sleep');
    if (c.length) {
      const p = pick(c), pl = places[pick(['park', 'play', 'yard', 'pitch'])], i = createIncident(S, { type: 'missing', who: [p.id], x: pl.x, z: pl.z, place: pl.id, r: 0, text: `a missing child, ${p.fn}` });
      take(S, p, -i.id, 'play'); i.next = S.t + 320; for (const id of p.par) { const q = S.byId.get(id); if (q?.alive) remember(S, q, `${p.fn} did not come home. I have been everywhere.`, -26, p.id); }
      Sim.news(S, `${name(p)} is missing. Police are searching.`, 'crime', p.id, 1);
    }
  }
  if (h === L.pubClose % 24 && Sim.isOpen(S, 'pub')) { const c = Sim.present(S, 'pub').filter(p => p && p.act === 'pub' && !p.duty); if (c.length >= 6 && chance(.12 * (2 - L.police / 100))) createIncident(S, { type: 'riot', sub: 'pub', who: [pick(c).id], x: places.pub.x, z: places.pub.z, place: 'pub', r: 0, want: ['police'], text: 'rowdy closing time at ' + places.pub.name }); }
  if (h >= 14 && h <= 17 && !openIncidents(S).some(i => i.sub === 'march') && V.march !== S.day) {
    const n = Sim.present(S, 'square').filter(p => p && p.act === 'protest').length;
    if (n >= 10) { V.march = S.day; createIncident(S, { type: 'riot', sub: 'march', x: places.square.x, z: places.square.z, place: 'square', text: `a protest of ${n} in ${places.square.name}` }); }
  }
}
function patrol(S, h) {
  if (S.dis || !chance(.22 * S.laws.police / 100 + (store(S).calls.emergency ? .3 : 0))) return;
  const u = S.units.find(u => u.key === 'police' && u.state === 'base' && !u.t0); if (!u || !crewUp(S, u)) return;
  drive(S, u, [pick([-57, 57]), range(-140, 90)], 'patrol');
}

// ---- the player's big calls
const crisis = S => !!S.dis || !!store(S).calls.emergency || S.country.approval < 40 || S.country.crime > 68 || openIncidents(S).some(i => i.type === 'riot' || i.type === 'collapse') || openIncidents(S).filter(i => i.type === 'crime' || i.type === 'raid').length >= 3;
export function bigCalls(S) { // only what makes sense just now
  const C = store(S).calls, D = S.dis, out = [], bad = crisis(S);
  if (C.army) out.push({ id: 'armyoff', name: 'Stand the army down', line: 'Soldiers go back to barracks. Some will miss them.' });
  else if (bad && (S.laws.army ?? 60) > 0 && Sim.isOpen(S, 'barracks')) out.push({ id: 'army', name: 'Send in the army', line: 'Soldiers on the corners for two days. Less trouble, and some feel watched.' });
  if (D && D.phase === 'warning' && !D.ordered && D.at - S.t > 10) out.push({ id: 'evacuate', name: 'Order an evacuation', line: 'Most people leave or get high. Frightening, and a few will not go.' });
  if (C.curfew) out.push({ id: 'curfewoff', name: 'Lift tonight’s curfew', line: 'People may go out again.' });
  else if (bad && S.laws.curfew < 2) out.push({ id: 'curfew', name: 'Emergency curfew tonight', line: 'Everyone indoors from 21:00 to 05:00. Quieter streets, sore tempers.' });
  if (C.emergency) out.push({ id: 'endemergency', name: 'End the state of emergency', line: 'Rights come back. Most people breathe out.' });
  else if (bad) out.push({ id: 'emergency', name: 'Declare a state of emergency', line: 'Protest is banned and police act faster. Some feel safer, some caged.' });
  return out;
}
function react(S, yes, no, v, share = .55) {
  for (const p of S.people) if (p.alive && p.d === LOCAL && ageOf(p, S.day) > 13 && chance(share)) {
    if (p.auth > .05) remember(S, p, yes, v); else if (p.auth < -.15) remember(S, p, no, -v * 1.5);
  }
}
const OUT = ['work', 'sleep', 'ward', 'court', 'held', 'jail', 'home', 'tv', 'cook', 'trapped', 'shelter', 'camp', 'evac']; // allowed
function keepIn(S, p, from, to) { // tonight's plans were made before the curfew was called
  if (p.tr.disc < .28 && chance(.5)) return; // some go out all the same
  const H = Sim.homeAt(S, p), at = Math.max(S.t + range(.1, 20), from - range(5, 35));
  for (let k = p.pi; k < p.plan.length; k++) { const it = p.plan[k]; if (it.t >= at && it.t < to && !OUT.includes(it.act)) { it.act = 'home'; it.place = H; delete it.loop; } }
  let k = p.pi; while (k < p.plan.length && p.plan[k].t <= at) k++;
  const then = k > p.pi ? p.plan[k - 1] : { act: p.act, place: p.at };
  if (then.act === 'work' || then.act === 'sleep' || then.place === H && !p.leg) return;
  p.plan.splice(k, 0, { t: at, act: 'home', place: H }); if (k === p.pi && !p.leg) Sim.wakeAt(p, at);
}
function endCurfew(S) {
  const c = store(S).calls.curfew; if (!c) return; delete store(S).calls.curfew;
  if (S.laws.curfew === 2) S.laws.curfew = c.old; Sim.news(S, 'The emergency curfew has ended.', 'politics');
}
export function doCall(S, id) {
  const V = store(S), C = V.calls, D = S.dis; if (!bigCalls(S).some(c => c.id === id)) return false;
  if (id === 'army') {
    C.army = { until: S.t + 2 * DAY };
    Sim.news(S, `The army has been sent into ${LOCALE.name}.`, 'politics', null, 1);
    react(S, 'Soldiers on the corner. I slept better for it.', 'Soldiers outside my window. In my own street.', 7);
    if (!D) for (const [x, z] of [[-57, -57], [57, -57], [-57, 57], [57, 57]]) { const key = x > 0 && z > 0 ? 'tank' : 'army'; createIncident(S, { type: 'checkpoint', x, z, r: 0, want: [key], text: 'an army checkpoint' }); }
    else aftermath(S);
  } else if (id === 'armyoff') standArmyDown(S);
  else if (id === 'evacuate') {
    D.ordered = 1; Sim.news(S, 'Evacuation ordered. Leave now or get to high ground.', 'disaster', null, 2);
    for (const p of S.people) if (p.alive && p.d === LOCAL && !p.duty && !p.jail) {
      p.news.dis = 1; if (!chance(.8 + S.laws.defence / 1000)) continue;
      const wet = D.type === 'tsunami'; p.brave = false; p.resp = !EMERGENCY.includes(p.job?.b) && (!wet || p.car >= 0) && D.at - S.t > 45 ? 'evac' : 'shelter';
      remember(S, p, p.auth > 0 ? 'An order came. Good. Somebody is in charge.' : 'Ordered out of my own home.', p.auth > 0 ? -3 : -9); Sim.replan(S, p);
    }
  } else if (id === 'curfew') {
    C.curfew = { old: S.laws.curfew, until: (Math.floor((S.t - 300) / DAY) + 1) * DAY + 300 };
    Sim.setLaw(S, 'curfew', 2);
    react(S, 'A curfew tonight. Quiet streets suit me.', 'Sent indoors like a child.', 5);
    const from = C.curfew.until - 480; // 21:00
    for (const p of S.people) if (p.alive && p.d === LOCAL && !p.duty && !p.jail && !p.ward && !p.case && !p.trapped) keepIn(S, p, from, C.curfew.until);
  } else if (id === 'curfewoff') endCurfew(S);
  else if (id === 'emergency') {
    C.emergency = { since: S.t, protest: S.laws.protest };
    if (S.laws.protest) Sim.setLaw(S, 'protest', false);
    Sim.news(S, 'A state of emergency has been declared.', 'politics', null, 2);
    react(S, 'A state of emergency. At last somebody is taking it seriously.', 'They can do what they like now. They said so on the radio.', 8, .7);
  } else if (id === 'endemergency') {
    if (C.emergency.protest && !S.laws.protest) Sim.setLaw(S, 'protest', true);
    delete C.emergency; Sim.news(S, 'The state of emergency is over.', 'politics', null, 1);
    react(S, 'The emergency is over. I hope they know what they are doing.', 'It is over. We can breathe again.', -4);
  }
  return true;
}
function standArmyDown(S) { delete store(S).calls.army; for (const i of openIncidents(S)) if (i.type === 'checkpoint') clearInc(S, i); Sim.news(S, 'The army has returned to barracks.', 'politics'); }

// ---- the hooks sim.js calls
export function ready(S) { // new game, loaded save or arrival in a town: create the units, restore cordons
  if (!S.units) return; const V = store(S); reconcile(S); V.sig = '';
  // every person gets the same fields in the same order, which keeps the whole simulation quick
  for (const p of S.people) { p.duty ||= 0; p.ward ||= null; p.case ||= 0; p.amb ??= -9; p.jailDay ??= -1; p.vetted ??= -1; }
  const list = openIncidents(S).filter(i => i.r > 0).concat((S.sites || []).filter(s => s.kind === 'roadworks').map(s => ({ ...s, r: 4.5 })));
  setCordons(list.map(i => ({ x: i.x, z: i.z, r: i.r })));
  V.sig = list.map(c => Math.round(c.x) + ',' + Math.round(c.z) + ',' + Math.round(c.r)).join(';');
}
export function next(S) { // time of the next thing that must happen exactly on time
  let m = Jus.next(S); if (!S.units) return m;
  for (const u of S.units) { const t = u.state === 'base' ? u.t0 || Infinity : u.state === 'scene' ? u.until || Infinity : u.t1; if (t < m) m = t; }
  for (const i of S.incidents) if (i.next && i.stage !== 'cleared' && i.next < m) m = i.next;
  for (const d of S.svc?.due || []) if (d.t < m) m = d.t;
  return m;
}
export function tick(S) { // called after every small step of time
  if (!S.units) return; const V = store(S), now = S.t + EPS;
  for (const u of S.units) {
    if (u.pc !== Sim.PACE.car && u.path && u.state !== 'base') { // the speed of time changed: keep the place, change the pace
      const f = clamp((S.t - u.t0) / (u.t1 - u.t0 || 1)), d = Math.max(.6, u.path.len / speed()); u.t0 = S.t - f * d; u.t1 = u.t0 + d; u.pc = Sim.PACE.car;
    }
    if (u.state === 'base') { if (u.t0 && u.t0 <= now) { const i = S.incidents.find(i => i.id === u.inc && i.stage !== 'cleared'); u.t0 = 0; if (i) drive(S, u, [i.x, i.z], 'out'); else park(S, u); } }
    else if (u.state === 'scene') { if (u.until && u.until <= now) leaveScene(S, u); }
    else if (u.t1 <= now) arrive(S, u);
  }
  for (const i of S.incidents) if (i.stage !== 'cleared' && i.next && i.next <= now) {
    i.next = 0;
    if (i.type === 'fire') burn(S, i);
    else if (i.type === 'collapse' || i.type === 'flood') dig(S, i);
    else if (i.type === 'drowning') { const p = S.byId.get(i.who[0]); if (p?.alive && p.duty === -i.id && !i.arr) { p.duty = 0; Sim.die(S, p, 'off the shore'); clearInc(S, i); } }
    else if (i.type === 'missing') clearInc(S, i);
  }
  if (V.due.some(d => d.t <= now)) { const d = V.due.filter(d => d.t <= now); V.due = V.due.filter(d => d.t > now); for (const x of d) call(S, x); }
  Jus.tick(S);
}
export function hour(S, h) {
  if (!S.units) return; const V = store(S), C = V.calls;
  if (h === 4) reconcile(S);
  if (C.army && S.t >= C.army.until) standArmyDown(S);
  if (C.curfew && S.t >= C.curfew.until) endCurfew(S);
  for (const i of S.incidents) { // give up on calls nobody could take
    if (i.stage === 'cleared') continue;
    const age = S.t - i.t, p = S.byId.get(i.who[0]);
    if (!i.arr && !unitsOf(S, i).length && age > (WAIT[i.type] || 1e9) && i.type !== 'fire') {
      if ((i.type === 'medical' || i.type === 'crash') && p?.alive && !p.ward && !p.duty) { if ((p.hurt >= 65 || p.ill?.n === 'heart trouble') && chance(.25)) Sim.die(S, p, 'waiting for an ambulance'); else remember(S, p, 'I waited hours for an ambulance that never came.', -14); }
      if (i.type === 'crime') for (const id of i.who) { const q = S.byId.get(id); if (q?.alive) Jus.gotAway(S, q, i.sub); }
      clearInc(S, i);
    } else if ((i.type === 'medical' || i.type === 'crime' || i.type === 'riot') && age > 600 && !unitsOf(S, i).length) clearInc(S, i);
  }
  S.incidents = S.incidents.filter(i => i.stage !== 'cleared' || S.t - i.end < 120);
  const mine = [];
  for (const p of S.people) {
    if (!p.alive || p.d !== LOCAL) { if (p.duty) p.duty = 0; continue; }
    mine.push(p);
    if (p.duty && !unitOf(S, p)) { p.duty = -1; release(S, p, Sim.homeAt(S, p)); } // nobody is ever left on duty
  }
  for (const u of S.units) { u.crew = u.crew.filter(id => { const p = S.byId.get(id); return p && p.alive && p.duty === u.id; }); u.cargo = u.cargo.filter(id => S.byId.get(id)?.alive); }
  if (S.dis?.phase === 'after') aftermath(S);
  fillAll(S);
  wardHour(S, h);
  sources(S, h, mine);
  patrol(S, h);
  if (C.army && h % 12 === 9 && !S.dis) react(S, 'The soldiers nodded good morning.', 'Another day of uniforms. Keep your head down.', 3, .15);
  refreshCordons(S);
}
let ranks = null, rankDay = ''; // turn: 0 to 4, dealt out fairly along the staff list, so a small station is never all on nights
const turn = (S, p, day) => { const k = LOCAL + '|' + day; if (rankDay !== k) { rankDay = k; ranks = new Map(); for (const b of EMERGENCY) S.people.filter(q => q.alive && q.d === LOCAL && q.job?.b === b && !Mind.minds(S, q, day)).forEach((q, i) => ranks.set(q.id, i % 5)); } return ranks.get(p.id) ?? 4; };
export function plan(S, p, day, add, H) { // true if the service decides this person's day
  if (p.duty) return true;
  if (p.ward) { add(Math.max(240, S.t - day * DAY), 'ward', 'hospital'); return true; }
  if (S.dis || !p.job || !EMERGENCY.includes(p.job.b) || p.ill || p.hurt >= 30 || Mind.minds(S, p, day) || turn(S, p, day) > 2 || !Sim.isOpen(S, p.job.b)) return false;
  // three shifts that overlap, so somebody is always there: a third work nights, a quarter work late, the rest work days like everybody else
  const works = d => (dowOf(d) * 3 + p.id) % 7 < S.laws.workDays, early = hash(p.id, 91) * 40;
  if (turn(S, p, day) === 2) { if (!works(day)) return false; add(500 + early, 'wake', H); add(560 + early, 'home', H); add(885 + early * .5, 'work', p.job.b); add(1400 + early * .7, 'home', H); add(1450 + early, 'sleep', H); return true; }
  if (works(day - 1)) { add(240, 'work', p.job.b); add(500 + early * .5, 'home', H); add(560 + early, 'sleep', H); add(985 + early, 'wake', H); add(1035 + early, 'tv', H); }
  else { add(470 + early, 'wake', H); add(540 + early, 'home', H); }
  if (works(day)) add(1335 + early * .5, 'work', p.job.b); else add(1370 + early, 'sleep', H);
  return true;
}
export function pos(S, p, t, o) { // people on duty: 0 hidden, 1 walking, 3 standing; -1 = not ours
  if (!p.duty) return -1;
  if (p.duty >= SITE) { const s = (S.sites || []).find(s => s.id === p.duty - SITE); if (!s) return 0; const a = hash(p.id, 8) * 6.28; o[0] = s.x + Math.cos(a) * (s.w / 2 + 2); o[1] = s.z + Math.sin(a) * (s.d / 2 + 2); o[2] = Math.atan2(s.x - o[0], s.z - o[1]); return 3; }
  if (p.duty < 0) return 0;
  const u = S.units.find(u => u.id === p.duty); if (!u || u.state !== 'scene' || u.cargo.includes(p.id) || u.veh === 'tank') return 0;
  const i = S.incidents.find(i => i.id === u.inc), b = i && i.place && buildings[places[i.place]?.b], a = hash(p.id, 8) * 6.28;
  let x, z, fx, fz;
  if (b && i.type !== 'medical') { // round the side of the building that faces their vehicle
    fx = b.x; fz = b.z; const half = [b.w / 2 + 1.8, b.d / 2 + 1.8], j = (hash(p.id, 9) - .5) * 2;
    if (Math.abs(u.x - b.x) / half[0] > Math.abs(u.z - b.z) / half[1]) { x = b.x + Math.sign(u.x - b.x) * half[0]; z = clamp(u.z + j * 8, b.z - half[1], b.z + half[1]); }
    else { x = clamp(u.x + j * 8, b.x - half[0], b.x + half[0]); z = b.z + (Math.sign(u.z - b.z) || 1) * half[1]; }
  } else { fx = i ? i.x : u.x; fz = i ? i.z : u.z; if (near(fx, fz, u.x, u.z) > 14) { fx = u.x + 4; fz = u.z + 4; } x = fx + Math.cos(a) * (1.4 + hash(p.id, 9) * 2); z = fz + Math.sin(a) * (1.4 + hash(p.id, 9) * 2); }
  const sx = u.x + Math.cos(a) * 1.5, sz = u.z + Math.sin(a) * 1.5, walk = near(sx, sz, x, z) / Sim.PACE.walk, f = walk > 0 ? (t - u.arr) / walk : 1;
  if (f < 1 && !Sim.PACE.coarse) { const g = clamp(f); o[0] = sx + (x - sx) * g; o[1] = sz + (z - sz) * g; o[2] = Math.atan2(x - sx, z - sz); return 1; }
  o[0] = x; o[1] = z; o[2] = Math.atan2(fx - x, fz - z); return 3;
}
export function unitOf(S, p) { // whatever it is that has them, or null if nothing does
  const d = p.duty; if (!d) return null;
  if (d < 0) return (S.incidents || []).find(i => i.id === -d && i.stage !== 'cleared' && i.who.includes(p.id)) || null;
  if (d >= SITE) return (S.sites || []).find(s => s.id === d - SITE) || null;
  return (S.units || []).find(u => u.id === d && (u.crew.includes(p.id) || u.cargo.includes(p.id))) || null;
}
export function leaveTown(S) {
  for (const p of S.people) { p.duty = 0; p.ward = null; p.case = 0; }
  const V = store(S); V.due = []; V.ward = []; V.calls.curfew && endCurfew(S);
  if (V.calls.emergency) { S.laws.protest = V.calls.emergency.protest; }
  V.calls = {}; V.sig = ''; Jus.leaveTown(S); setCordons([]);
}
