// Tsunamis: how the water moves, and what it does to people and buildings. Shared by the simulation and the renderer.
import { clamp, chance, range, irange, pick, smooth, DAY } from './util.js';
import { places, buildings, spots, flatInfo, SHORE, LOCALE, HALF } from './world.js';
import { LOCAL, DISTRICTS, strike } from './country.js';
import { remember, ageOf } from './people.js';
import * as Sim from './sim.js';
export const WAVES = [{ n: 'Surge', d: 'Floods the seafront', reach: 78, h: 3.4, c: .0002, s: .06 }, { n: 'Great wave', d: 'Takes the harbour and half the town', reach: 176, h: 8.5, c: .008, s: .3 }, { n: 'Catastrophe', d: 'Reaches every street, and every coast in Merrow', reach: 340, h: 17, c: .07, s: .7 }];
export const LEAD = [70, 130, 240], SECOND = 78, DRY = 205; // minutes
const inland = z => Math.max(0, SHORE - z);
const envelope = m => m < 0 ? 0 : m < 24 ? 1 : m < 60 ? 1 - smooth(24, 60, m) * .9 : m < SECOND ? .1 + smooth(60, SECOND, m) * .62 : .72 * (1 - smooth(SECOND + 6, DRY - 10, m));
export const speed = D => D.reach / 5;
export const front = (D, t) => { const m = t - D.at; return m < 0 ? -40 + (m + 1.5) * 60 : Math.min(D.reach, m * speed(D)); }; // metres inland; negative while still out at sea
export const peak = (D, z, k = 1) => D.h * Math.max(0, k - inland(z) / D.reach);
export const depthAt = (D, z, t) => inland(z) > front(D, t) ? 0 : D.h * Math.max(0, envelope(t - D.at) - inland(z) / D.reach);
export const seaLevel = (D, t) => { if (!D || D.type !== 'tsunami' || D.phase === 'after') return 0; const m = t - D.at; return m < 0 ? -4.4 * smooth(-12, -5, m) * (1 - smooth(-1.2, 0, m)) : D.h * envelope(m); };

export function begin(S, size) {
  const def = S.laws.defence, lead = def < 10 ? 0 : Math.round(def / 100 * LEAD[size]), W = WAVES[size];
  return { type: 'tsunami', size, x: 0, z: SHORE - 34, r: W.reach, reach: W.reach, h: W.h, phase: 'warning', at: S.t + Math.max(lead, 15), lead, dead: 0, hurt: 0, saved: 0, swept: 0, start: S.day, rubble: [], hitB: {}, log: [] };
}
const floorY = (b, f) => f * (b.h - .6) / b.floors;
export const homeSafe = (D, flat) => { if (flat < 0) return false; const f = flatInfo(flat); return floorY(f.b, f.floor) > peak(D, f.b.z + 6) + 1 && peak(D, f.b.z + 6) < 5; };
export function lookOut(S) { // the sea goes out: some run, some walk down to look
  const D = S.dis; if (D.looked || S.t < D.at - 9) return; D.looked = 1; D.at = Math.max(D.at, S.t + 8.5); const o = [0, 0, 0]; const run = [];
  for (const p of S.people) if (p.alive && p.d === LOCAL && !p.trapped && Sim.posOf(S, p, S.t, o) && o[1] > 40 && ageOf(p, S.day) > 5) { if (p.news.dis && p.resp !== 'ignore' || chance(.25 + p.tr.curious * .3)) { p.news.dis = 1; p.resp = 'shelter'; remember(S, p, 'The sea went out, further than I have ever seen it. Then I ran.', -14); run.push(p); } else remember(S, p, 'The whole seabed was showing. Fish flapping in the mud. I went to look.', 3); }
  D.phase = 'warning'; for (const p of run) Sim.replan(S, p);
}
export function start(S) {
  const D = S.dis; D.phase = 'impact'; D.boom = S.t; D.until = D.at + DRY; D.cars = 0; S.wash = { t: S.t, reach: D.reach, h: D.h };
  S.util.grid = S.util.power = [.8, .3, .04][D.size]; S.util.food = [.9, .5, .15][D.size];
  const W = WAVES[D.size]; let nat = strike(S.country, LOCAL, W.c, W.s, W.c * 6); if (D.size) DISTRICTS.forEach((d, i) => { if (d.coast && i !== LOCAL) nat += strike(S.country, i, W.c * .7, W.s * .8, W.c * 4); }); D.national = Math.round(nat);
  S.country.shock = clamp(S.country.shock + [.01, .12, .45][D.size], 0, 1); S.country.fear = clamp(S.country.fear + [.12, .45, 1][D.size], 0, 1);
  Sim.news(S, `The sea has come over the harbour wall at ${LOCALE.name}.`, 'disaster', null, 2);
  const o = [0, 0, 0]; for (const p of S.people) { p.wave = 0; if (p.alive && p.d === LOCAL && p.at !== 'away' && !p.trapped && ageOf(p, S.day) > 2 && Sim.posOf(S, p, S.t, o)) { p.news.dis = 1; Sim.replan(S, p); } }
}
export function planImpact(S, p, m, add, H) { // keep out of the water: stay upstairs, or get to somewhere tall
  const D = S.dis; if (p.lull) { p.lull = 0; const q = [p.partner, ...p.kids, ...p.par].map(i => S.byId.get(i)).find(q => q && q.alive && q.trapped); if (q) p.seek = q.id; add(m, 'search', q ? q.at : LOCALE.camp); return true; }
  const b = p.at && (p.at[0] === 'f' && /\d/.test(p.at[1]) ? flatInfo(+p.at.slice(1)).b : buildings[places[p.at]?.b]); add(m, 'shelter', b && S.bld[b.idx].hp > 40 ? p.at : Sim.refuge(S)); return true;
}
function strand(S, p, b) { p.trapped = S.t; S.dis.trappedN = (S.dis.trappedN || 0) + 1; p.legs = []; p.leg = null; Sim.leave(p); Sim.enter(p, b.id); p.act = 'trapped'; p.goal = null; Sim.wakeAt(p, S.t + 60); }
function hitPerson(S, p, k, dead) {
  const D = S.dis, o = [0, 0, 0], a = ageOf(p, S.day), weak = a > 70 || a < 8 ? 1.5 : 1, v = Sim.posOf(S, p, S.t, o); let z, b = null, y = 0, dep;
  if (p.trapped) { b = buildings[places[p.at]?.b]; if (!b) return; z = b.z; dep = peak(D, z, k); if (chance(.12 * Math.min(1, dep / 4))) dead.push(p); return; }
  if (v) { if (v === 2 && Math.max(Math.abs(o[0]), Math.abs(o[1])) > 160) return; z = o[1]; dep = peak(D, z, k); }
  else { if (!p.at) return; const flat = p.at[0] === 'f' && /\d/.test(p.at[1]); if (flat) { const f = flatInfo(+p.at.slice(1)); b = f.b; y = floorY(b, f.floor); } else { b = buildings[places[p.at]?.b]; if (!b) return; y = p.act === 'shelter' ? floorY(b, b.floors - 1) + 1 : floorY(b, irange(0, b.floors - 1)); } z = b.z + b.d / 2; dep = peak(D, z, k); }
  if (dep < .25) return; let q;
  if (b) { const gone = S.bld[b.idx].hp < 40; q = gone ? (y > dep ? .24 : .55) : dep > y + 1.6 ? .22 : dep > y + .4 ? .04 : 0;
    if (chance(q * weak)) { dead.push(p); return; } if (gone && chance(.6)) { p.hurt = clamp(p.hurt + range(10, 55), 0, 92); D.hurt++; if (a > 3) remember(S, p, 'The whole house moved. Then there was only water.', -28); strand(S, p, b); return; }
    if (q > 0) { p.hurt = clamp(p.hurt + range(5, 40), 0, 90); D.hurt++; if (a > 3) remember(S, p, 'The water came up the stairs faster than we did.', -24); } else if (a > 3) remember(S, p, pick(['Watched our street go past the window. Cars, sheds, a piano.', 'Stood on the top floor with strangers and nobody spoke.', 'It didn’t look like a wave. It looked like the sea getting up.']), -18); return; }
  q = dep < .7 ? .02 : dep < 1.6 ? .14 : dep < 4 ? .46 : .74; if (v === 2) q *= .8; if (chance(q * weak)) { D.swept++; dead.push(p); return; }
  if (dep > .7) { p.hurt = clamp(p.hurt + range(10, 60), 0, 92); D.hurt++; if (a > 3) remember(S, p, pick(['It took my legs and I held on to a lamp post and I did not let go.', 'I was under it for so long. Something hit me. I came up by a roof.']), -30); const near = buildings.filter(b => S.bld[b.idx].hp > 0 && b.z < z + 12).sort((x, y) => Math.hypot(x.x - o[0], x.z - z) - Math.hypot(y.x - o[0], y.z - z))[0]; if (dep > 2 && near && chance(.65)) strand(S, p, near); }
}
function hitBuilding(S, b) {
  const D = S.dis, B = S.bld[b.idx], dep = peak(D, b.z + b.d / 2); if (dep < .3) return; const strong = b.floors > 5 || b.id === 'hall' || b.id === 'school' ? .5 : b.row ? 1 : 1.15; const dmg = dep < 1 ? 5 : dep * 13.2 * strong * range(.75, 1.2); B.hp = clamp(B.hp - dmg, 0, 100); if (B.hp < 40) D.rubble.push(b.id); D.hitN = (D.hitN || 0) + 1;
  if (b.flats) for (const p of S.people) if (p.alive && p.d === LOCAL && p.flat >= b.flatBase && p.flat < b.flatBase + b.flats) { const y = floorY(b, flatInfo(p.flat).floor); if (B.hp >= 40 && y < dep - .4) { if (S.hh[p.flat]) S.hh[p.flat].food = 0; if (ageOf(p, S.day) > 17) { p.money -= Math.max(0, p.money) * .25; if (chance(.6)) remember(S, p, 'Everything on the ground floor is gone. There is a boat in the hall.', -14); } } }
}
export function flow(S) { // called as time passes while the water is in the streets
  const D = S.dis, m = S.t - D.at, f = front(D, S.t); let dead = [];
  for (const b of buildings) if (!D.hitB[b.id] && inland(b.z + b.d / 2) <= f) { D.hitB[b.id] = 1; hitBuilding(S, b); }
  if (!D.carsDone && m > 4.6) { D.carsDone = 1; for (const p of S.people) if (p.alive && p.d === LOCAL && p.car >= 0 && !p.driving && peak(D, spots[p.car].z) > .9) { p.car = -1; D.cars++; } }
  const o = [0, 0, 0], zOf = p => { if (Sim.posOf(S, p, S.t, o)) return o[1]; if (!p.at) return null; const b = p.at[0] === 'f' && /\d/.test(p.at[1]) ? flatInfo(+p.at.slice(1)).b : buildings[places[p.at]?.b]; return b ? b.z + b.d / 2 : null; };
  const pass = m > SECOND - 2 ? 2 : 1; if (pass === 1 && m < 30 || pass === 2 && !D.second) for (const p of S.people) { if (!p.alive || p.d !== LOCAL || p.wave >= pass || p.at === 'away' || p.at === 'prison') continue; const z = zOf(p); if (z === null || z > SHORE + 60 || pass === 1 && inland(z) > f) continue; if (peak(D, z, pass === 1 ? 1 : .72) < .25) continue; p.wave = pass; if (pass === 2 && !Sim.posOf(S, p, S.t, o) && !p.trapped) continue; hitPerson(S, p, pass === 1 ? 1 : .72, dead); }
  for (const p of dead) { p.trapped = 0; D.dead++; Sim.die(S, p, pass === 1 ? 'in the wave' : 'in the second wave'); }
  if (!D.told && m > 6) { D.told = 1; let homeless = 0; for (const p of S.people) if (p.alive && p.flat >= 0 && p.d === LOCAL && S.bld[flatInfo(p.flat).b.idx].hp < 40) { p.flat = -1; homeless++; } D.homeless = homeless; Sim.news(S, `The wave reached ${Math.round(Math.min(D.reach, SHORE + HALF))} metres inland. ${D.dead} dead in our streets, ${D.trappedN || 0} stranded, ${homeless} without homes.`, 'disaster', null, 2); }
  if (!D.lulled && m > 46 && m < SECOND) { D.lulled = 1; for (const p of S.people) if (p.alive && p.d === LOCAL && !p.trapped && p.at && p.at !== 'away' && p.at !== 'prison' && p.hurt < 40 && ageOf(p, S.day) > 15) { const kin = [p.partner, ...p.kids, ...p.par].some(i => S.byId.get(i)?.trapped); if (chance(kin ? .6 : .05 + (1 - p.tr.calm) * .06)) { p.lull = 1; remember(S, p, kin ? 'The water dropped, so I went to find them.' : 'The water dropped. I thought it was over.', -4); Sim.replan(S, p); } } }
  if (pass === 2 && !D.second) { D.second = 1; if (dead.length) Sim.news(S, `A second wave caught people who had gone back. ${dead.length} more dead.`, 'disaster', null, 2); }
}
