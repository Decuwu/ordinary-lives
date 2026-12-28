// Construction: repair and building sites with stages and equipment.
// S.sites: { id, place (id or null), b (building index or -1), x, z, w, d, kind: 'repair'|'roadworks'|'new', stage: 'survey'|'clear'|'frame'|'walls'|'finish', k (progress through the stage, 0..1), t, gear: ['fence', 'digger', 'crane', 'scaffold', 'mixer', 'skip', 'truck'] }
// Extra: until (when timed works end), paint (scaffolding only). render.js reads the building's hp: ruin under 40, going up 40 to 97, whole above.
import { DAY, clamp, chance, range, irange, pick, dowOf } from './util.js';
import { buildings, places, DEF, COAST } from './world.js';
import { LOCAL } from './country.js';
import { remember } from './people.js';
import * as Sim from './sim.js';
import * as Svc from './services.js';

const GEAR = { survey: ['fence', 'truck'], clear: ['fence', 'digger', 'skip', 'truck'], frame: ['fence', 'crane', 'scaffold', 'truck'], walls: ['fence', 'scaffold', 'mixer'], finish: ['scaffold', 'skip'] };
const ROAD = { survey: ['fence', 'truck'], clear: ['fence', 'digger', 'skip'], frame: ['fence', 'digger', 'truck'], walls: ['fence', 'mixer', 'truck'], finish: ['fence', 'mixer'] };
const TRADES = ['Builder', 'Electrician', 'Plumber', 'Mechanic', 'Engineer', 'Architect'];
const BANDS = [['clear', 0, 40], ['frame', 40, 65], ['walls', 65, 85], ['finish', 85, 97]];

function add(S, o) { S.nextSite ||= 1; const s = { id: S.nextSite++, place: null, b: -1, stage: 'survey', k: 0, t: S.t, gear: [...GEAR.survey], ...o }; S.sites.push(s); return s; }
const drop = (S, s) => { S.sites.splice(S.sites.indexOf(s), 1); for (const p of S.people) if (p.duty === Svc.SITE + s.id) offSite(S, p); };
const offSite = (S, p) => Svc.release(S, p, 'away', 'work');
const crewOf = (S, s) => S.people.reduce((n, p) => n + (p.alive && (p.duty === Svc.SITE + s.id || p.act === 'rebuild' && p.at === s.place) ? 1 : 0), 0);
function setStage(s, stage, k) { s.k = clamp(k); if (s.stage === stage && s.gear.length) return; s.stage = stage; s.gear = [...(s.kind === 'roadworks' ? ROAD : GEAR)[stage]]; }

export function ready(S) { S.sites ||= []; }
export function hour(S, h) {
  if (!S.sites) return; const D = S.dis; if (D && D.phase !== 'after') return;
  // a site for everything damaged that is not still burning
  buildings.forEach((b, i) => { const B = S.bld[i]; if (B && B.hp < 97 && !B.fire && !S.sites.some(s => s.b === i && !s.paint)) add(S, { place: b.id, b: i, x: b.x, z: b.z, w: b.w, d: b.d, kind: 'repair' }); });
  const rubble = D ? new Set(D.rubble) : null, def = .4 + S.laws.defence / 80, working = h >= 8 && h < 18;
  for (const s of [...S.sites]) {
    if (s.until) { // roadworks and repainting run to a timetable
      const f = (S.t - s.t) / (s.until - s.t); if (f >= 1) { drop(S, s); Svc.cordonsChanged(S); continue; }
      if (!s.paint) setStage(s, f < .15 ? 'survey' : f < .4 ? 'clear' : f < .6 ? 'frame' : f < .85 ? 'walls' : 'finish', f < .15 ? f / .15 : (f * 4) % 1);
      continue;
    }
    const B = S.bld[s.b]; if (!B || B.fire) continue;
    // after a disaster the ruins go up at the pace set in disaster.js; everything else goes up here
    if (!rubble?.has(s.place) && S.t - s.t > 360 && working) B.hp = Math.min(100, B.hp + (.3 + crewOf(S, s) * .09) * def);
    if (B.hp >= 97) { B.hp = 100; if (!rubble?.has(s.place) && !D) Sim.news(S, `Repairs at ${places[s.place].name} are finished.`, 'local', null, 0, [s.x, s.z]); drop(S, s); continue; }
    if (S.t - s.t < 360 && B.hp < 97) setStage(s, 'survey', (S.t - s.t) / 360);
    else { const [stage, lo, hi] = BANDS.find(x => B.hp < x[2]) || BANDS[3]; setStage(s, stage, (B.hp - lo) / (hi - lo)); }
  }
  // ordinary upkeep: about one or two sites a month
  if (h === 7 && !D) {
    if (chance(.12) && !S.sites.some(s => s.kind === 'roadworks')) {
      const r = pick([-57, 57]), a = pick([range(-135, -72), range(-40, 30), COAST ? range(-40, 30) : range(72, 135)]), cross = chance(.5) && !(COAST && r > 0);
      const x = cross ? a : r, z = cross ? r : a;
      add(S, { kind: 'roadworks', x, z, w: cross ? 10 : 6, d: cross ? 6 : 10, until: S.t + DAY * irange(3, 6) });
      Sim.news(S, 'Roadworks have started. Expect fences and a digger.', 'local', null, 0, [x, z]); Svc.cordonsChanged(S);
    }
    if (chance(.08) && !S.sites.some(s => s.paint)) {
      const i = irange(0, buildings.length - 1), b = buildings[i];
      if (S.bld[i].hp >= 97) add(S, { place: b.id, b: i, x: b.x, z: b.z, w: b.w, d: b.d, kind: 'repair', paint: 1, stage: 'finish', gear: ['scaffold', 'skip'], until: S.t + DAY * irange(2, 4) });
    }
  }
  // builders by trade turn up for the day
  if (h === 9 && dowOf(S.day) < 5) {
    const list = [...S.sites].filter(s => !s.paint || chance(.8)).sort((a, b) => (S.bld[a.b]?.hp ?? 100) - (S.bld[b.b]?.hp ?? 100)).slice(0, 4); if (!list.length) return;
    let n = 0;
    for (const p of S.people) {
      if (n >= list.length * 3) break;
      if (!p.alive || p.d !== LOCAL || p.duty || p.leg || p.jail || p.case || p.ward || p.ill || p.trapped || !p.job || p.job.b !== 'away' || !TRADES.includes(p.job.title) || p.act !== 'work') continue;
      const s = list[n++ % list.length]; Sim.finishAct(S, p); Sim.leave(p); p.at = ''; p.duty = Svc.SITE + s.id; p.act = 'work'; p.since = S.t; Sim.wakeAt(p, S.t + 60);
      if (chance(.1)) remember(S, p, 'Working close to home for once. Walked past my own door.', 6);
    }
  }
  if (h === 17) for (const p of S.people) if (p.duty >= Svc.SITE) offSite(S, p);
}
