// Disasters: meteors here, the moving water in tsunami.js. Phases: warning -> impact -> after (survival and rebuilding) -> over.
import { DAY, clamp, chance, range, irange, pick, gauss, minOf, dayOf, num } from './util.js';
import { places, buildings, flatInfo } from './world.js';
import { DISTRICTS, LOCAL, strike } from './country.js';
import { remember, ageOf, name } from './people.js';
import * as Sim from './sim.js';
import * as Sea from './tsunami.js';
import * as Svc from './services.js';
import { LOCALE, COAST } from './world.js';
const STAFF = ['police', 'brigade', 'hospital', 'barracks'];
export const isSea = D => D?.type === 'tsunami', KIND = D => isSea(D) ? 'wave' : 'meteor';
export const SIZES = [{ n: 'Fireball', r: 16, d: 'Shatters a building or two', c: .00002, s: .01 }, { n: 'City-breaker', r: 48, d: 'Flattens a few blocks', c: .004, s: .12 }, { n: 'Catastrophe', r: 105, d: 'Ruins the district and shakes the country', c: .16, s: .6 }];

export function launch(S, size, x, z, type = 'meteor') {
  if (type === 'tsunami') return COAST && launchSea(S, size);
  if (S.dis && S.dis.phase !== 'after') return false; const def = S.laws.defence, lead = def < 10 ? 0 : Math.round((def / 100) * [150, 420, 960][size]);
  const D = S.dis = { type: 'meteor', size, x, z, r: SIZES[size].r, phase: 'warning', at: S.t + lead + 3, lead, dead: 0, hurt: 0, saved: 0, start: S.day, log: [] };
  if (lead) { Sim.news(S, `Civil defence warning: a meteor will strike ${LOCALE.name} in about ${lead > 90 ? Math.round(lead / 60) + ' hours' : lead + ' minutes'}. Leave or take shelter.`, 'disaster', null, 2); for (const p of S.people) if (p.alive && p.d === LOCAL) { p.news.dis = 0; const w = p.act === 'sleep' ? .12 : p.act === 'tv' || p.act === 'home' ? .75 : .35; if (chance(w * clamp(def / 80, .3, 1.15))) { p.news.dis = 1; react(S, p); } } D.nextTell = S.t + 15; }
  else for (const p of S.people) p.news.dis = 0;
  return true;
}
function launchSea(S, size) {
  if (S.dis && S.dis.phase !== 'after') return false; const D = S.dis = Sea.begin(S, size), def = S.laws.defence; S.wash = null; for (const p of S.people) p.news.dis = 0;
  Sim.news(S, size ? 'The ground shook for almost a minute. Something out at sea.' : 'A tremor out at sea rattled the cups.', 'disaster', null, 1); if (!D.lead) return true;
  Sim.news(S, `Civil defence warning: a tsunami will reach ${LOCALE.name} in about ${D.lead > 90 ? Math.round(D.lead / 60 * 2) / 2 + ' hours' : D.lead + ' minutes'}. Get inland or get high.`, 'disaster', null, 2);
  for (const p of S.people) if (p.alive && p.d === LOCAL) { const w = p.act === 'sleep' ? .15 : p.act === 'tv' || p.act === 'home' ? .75 : .45; if (chance(w * clamp(def / 80, .3, 1.15))) { p.news.dis = 1; react(S, p); } } D.nextTell = S.t + 10; return true;
}
function seaResponse(S, p, trust) { const D = S.dis, a = ageOf(p, S.day); p.brave = trust + range(-.14, .14) < .5; p.resp = p.brave ? 'ignore' : D.at - S.t > 45 && !STAFF.includes(p.job?.b) && p.car >= 0 && a < 80 ? 'evac' : 'shelter'; remember(S, p, p.brave ? 'A big wave, they say. They said that last time.' : p.resp === 'evac' ? 'In the car. Uphill. Don’t stop for anything.' : Sea.homeSafe(D, p.flat) ? 'Up to the top floor with the bath full and the radio on.' : 'Leave it all. Get to the high floors.', p.brave ? -2 : -11); }
export function react(S, p) { // someone has just heard: do they believe it, run, hide or help?
  const D = S.dis, a = ageOf(p, S.day); if (!D || D.phase !== 'warning' || a < 14 || p.jail) return; const trust = (p.app ?? 50) / 100 * .4 + p.auth * .15 + (1 - p.tr.calm) * .4 + S.laws.defence / 400 + D.size * .12; if (isSea(D)) seaResponse(S, p, trust); else {
  p.brave = trust < .34; p.resp = p.brave ? 'ignore' : (D.at - S.t > 100 && !STAFF.includes(p.job?.b) && (p.car >= 0 || chance(.5 + D.size * .15)) && a < 78) ? 'evac' : 'shelter';
  remember(S, p, p.brave ? 'They say a meteor is coming. They say a lot of things.' : p.resp === 'evac' ? 'We’re leaving. Now. Coats on.' : 'Get to the basement. Get everyone to the basement.', p.brave ? -2 : -10); }
  const kin = [p.partner, ...p.kids, ...p.par].map(i => S.byId.get(i)).filter(q => q && q.alive && q.d === LOCAL && q.flat === p.flat); for (const q of kin) if (!q.news.dis || ageOf(q, S.day) < 14) { q.news.dis = 1; q.resp = p.resp; q.brave = p.brave; if (p.resp !== 'ignore') Sim.replan(S, q); }
  if (p.resp !== 'ignore') Sim.replan(S, p);
}
// how hard the services can work after a disaster: 1 at normal funding, 0 with nothing paid for
export const effort = S => .6 * S.laws.defence / 60 + .2 * S.laws.police / 100 + .2 * S.laws.health / 100;
export function pullOut(S, p, crews = 0) { // somebody trapped is got out, by neighbours or by a crew
  const D = S.dis, h = (S.t - p.trapped) / 60, hours = Math.max(1, Math.round(h)); p.trapped = 0; D.saved++; p.hurt = clamp(p.hurt + (crews ? 4 : 10), 0, 90);
  remember(S, p, isSea(D) ? `A boat came for me after ${hours === 1 ? 'an hour' : hours + ' hours'}. ${crews ? 'Orange jackets, and somebody saying my name.' : 'Somebody’s fishing boat, right down the high street.'}` : crews ? `A rescue crew dug me out after ${hours === 1 ? 'an hour' : hours + ' hours'}. Daylight.` : `Hands pulled me out after ${hours === 1 ? 'an hour' : hours + ' hours'}. Daylight.`, 24);
  const q = Sim.present(S, p.at).find(q => q && q.act === 'dig' && !q.duty); if (q) { remember(S, q, `We got ${p.fn} out alive.`, 20, p.id); if (!q.rel[p.id]) { q.rel[p.id] = { k: 'friend', a: 55, how: isSea(D) ? 'pulled from the water' : 'pulled from the rubble', d: S.day }; p.rel[q.id] = { k: 'friend', a: 85, how: 'saved my life', d: S.day }; } }
  Sim.news(S, `${name(p)} was pulled alive from ${places[p.at]?.name || 'the rubble'} after ${hours === 1 ? 'an hour' : hours + ' hours'}.`, 'disaster', p.id, D.saved < 4 ? 1 : 0); Sim.replan(S, p);
}
export function plan(S, p, day, add, H) {
  const D = S.dis, m = S.t - day * DAY, a = ageOf(p, S.day); if (p.d !== LOCAL) return false;
  if (D.phase === 'warning') { if (!p.resp || p.resp === 'ignore' || !p.news.dis) return false; add(m, p.resp, p.resp === 'evac' ? 'away' : isSea(D) && !Sea.homeSafe(D, p.flat) ? Sim.refuge(S) : H); return true; }
  if (p.trapped) { add(m, 'trapped', p.at); return true; }
  if (D.phase === 'impact' && isSea(D)) return Sea.planImpact(S, p, m, add, H);
  if (D.phase === 'impact') { add(m, 'shelter', Sim.refuge(S)); return true; }
  if (D.phase !== 'after') return false; const days = (S.t - D.at) / DAY, bad = D.size === 0 ? .35 : 1;
  if (p.at === 'away' && p.act === 'evac') { if (days < 1.5 + D.size * 2.5 + (p.id % 3) || (p.flat < 0 && days < 7)) { add(240, 'evac', 'away'); return true; } remember(S, p, 'Came back. I hardly recognised our street.', -10); add(480 + (p.id % 200), 'home', H); add(1300, 'sleep', H); return true; }
  if (p.trapped) { add(m, 'trapped', p.at); return true; }
  if (S.util.food > .85 && S.util.grid > .85 && p.flat >= 0 && !D.rubble.length) return false; // life goes back to normal
  if (D.size === 0 && p.flat >= 0 && days > 1 && !chance(.25)) return false;
  const camp = p.flat < 0, bed = 1290 + gauss() * 30; let t = 420 + range(0, 80); add(t, camp ? 'camp' : 'home', H); if (a < 7) { add(bed - 120, 'sleep', H); return true; }
  if (p.hurt > 25) { if (Sim.isOpen(S, 'clinic')) { add(t + 60, 'clinic', 'clinic'); add(t + 160, camp ? 'camp' : 'home', H); } add(1230, 'sleep', H); return true; }
  t += 60; const lost = [p.partner, ...p.kids, ...p.par].map(i => S.byId.get(i)).find(q => q && q.alive && q.trapped), hungry = p.need.food < 48;
  if (lost && a > 13) { p.seek = lost.id; add(t, 'search', lost.at); t += 260; }
  if (hungry || chance(.4)) { const shop = Sim.isOpen(S, 'shop'); if (S.util.food > .12) add(t, 'queue', shop ? 'shop' : Sim.refuge(S)); else if (p.tr.kind < .4 && p.tr.disc < .5 && a > 15) add(t, 'loot', shop ? 'shop' : 'cafe'); else add(t, 'scavenge', pick(['shop', 'pub', 'cafe', 'park', 'office'])); t += 110; }
  if (a > 14 && a < 72 && D.rubble.length && (days < 4 || (p.id + day) % 3 === 0) && p.tr.kind + p.tr.disc * .4 > .5) { const r = pick(D.rubble); add(t, days < 4 ? 'dig' : 'rebuild', r); t += 190 + range(0, 120); } else if (a > 15 && p.tr.kind > .55 && chance(.5)) { add(t, 'tend', Sim.isOpen(S, 'clinic') ? 'clinic' : Sim.refuge(S)); t += 160; }
  add(Math.min(t, 1180), camp ? 'camp' : 'home', H); add(bed, 'sleep', H); return true;
}
function impact(S) {
  const D = S.dis, o = [0, 0, 0]; D.phase = 'impact'; D.until = S.t + 8; D.boom = S.t; D.rubble = []; S.scars.push({ x: D.x, z: D.z, r: D.r * .42, t: S.t });
  Svc.strikes(S); const def = S.laws.defence / 100, dist = (x, z) => Math.hypot(x - D.x, z - D.z); let homeless = 0;
  buildings.forEach((b, i) => { const dx = Math.max(0, Math.abs(b.x - D.x) - b.w / 2), dz = Math.max(0, Math.abs(b.z - D.z) - b.d / 2), q = Math.hypot(dx, dz) / D.r; const dmg = q < .75 ? 100 : q < 2 ? (2 - q) * 62 * (.7 + Math.random() * .5) : q < 4 ? 8 : 0; if (dmg > 5) { const B = S.bld[i]; B.hp = clamp(B.hp - dmg, 0, 100); if (B.hp < 40) { D.rubble.push(b.id); B.fire = 1; } } });
  let dead = [], trapped = 0;
  for (const p of S.people) {
    if (!p.alive || p.d !== LOCAL || p.at === 'away' || p.at === 'prison') continue; let x, z, inside = null; const v = Sim.posOf(S, p, S.t, o);
    if (v) { x = o[0]; z = o[1]; if (v === 2 && Math.max(Math.abs(x), Math.abs(z)) > 160) continue; } else if (p.at) { if (p.at[0] === 'f' && /\d/.test(p.at[1])) inside = flatInfo(+p.at.slice(1)).b.idx; else inside = places[p.at]?.b ?? null; if (inside === null) continue; x = buildings[inside].x; z = buildings[inside].z; } else continue;
    const q = dist(x, z) / D.r, safe = p.act === 'shelter' ? .28 / (1 + def) : 1; let k; if (inside !== null) k = S.bld[inside].hp < 40 ? (S.bld[inside].hp < 5 ? .62 : .3) * safe * (D.size ? 1 : .4) : q < 3 ? .012 * safe : 0; else k = q < .55 ? 1 : q < 1.3 ? .6 : q < 2.4 ? .13 : .01;
    if (chance(k)) { dead.push(p); continue; }
    if (chance(k * 1.6 + (q < 2.5 ? .12 : .02) * safe)) { p.hurt = clamp(p.hurt + range(15, 80), 0, 95); D.hurt++; }
    if (inside !== null && S.bld[inside].hp < 40 && chance(.55)) { p.trapped = S.t; trapped++; p.legs = []; p.act = 'trapped'; p.at = p.at || buildings[inside].id; }
    if (ageOf(p, S.day) > 3) remember(S, p, q < 2 ? 'The sky tore open and the ground hit me.' : 'White light, then every window went at once.', -26);
  }
  D.dead = dead.length; for (const p of dead) Sim.die(S, p, 'when the meteor hit');
  for (const p of S.people) if (p.alive && p.flat >= 0 && p.d === LOCAL && S.bld[flatInfo(p.flat).b.idx].hp < 40) { p.flat = -1; p.car = chance(.5) ? -1 : p.car; homeless++; }
  for (const p of S.people) if (p.alive && p.trapped && p.at[0] === 'f') { Sim.leave(p); Sim.enter(p, flatInfo(+p.at.slice(1)).b.id); }
  S.util.grid = [.75, .2, 0][D.size]; S.util.food = [.9, .45, .2][D.size]; S.util.power = S.util.grid; D.homeless = homeless; D.trappedN = trapped;
  const nat = strike(S.country, LOCAL, SIZES[D.size].c, SIZES[D.size].s, SIZES[D.size].c * 2.4); D.national = Math.round(nat); if (D.size === 2) S.country.d.forEach((d, i) => { if (i !== LOCAL) d.hurt = clamp(d.hurt + .12, 0, 1); });
  S.country.shock = clamp(S.country.shock + [.01, .1, .5][D.size], 0, 1); S.country.fear = clamp(S.country.fear + [.1, .45, 1][D.size], 0, 1); if (D.size === 2) { S.snow = Math.max(S.snow, 0); D.dust = 1; }
  Sim.news(S, `Impact in ${LOCALE.name}. ${D.dead} dead in our streets, ${trapped} trapped, ${homeless} without homes.`, 'disaster', null, 2);
  for (const p of S.people) if (p.alive && p.d === LOCAL && p.at !== 'away') { p.news.dis = 1; Sim.replan(S, p); }
}
export function tick(S) {
  const D = S.dis; if (isSea(D) && D.phase === 'warning') Sea.lookOut(S); if (isSea(D) && D.phase === 'impact') Sea.flow(S);
  if (D.phase === 'warning') { if (D.lead && S.t >= D.nextTell && S.t < D.at) { D.nextTell = S.t + 20; for (const p of S.people) if (p.alive && p.d === LOCAL && !p.news.dis && chance(.1 * clamp(S.laws.defence / 80, .3, 1.6))) { p.news.dis = 1; react(S, p); } } if (S.t >= D.at - 1e-6) { if (isSea(D)) { Svc.strikes(S); Sea.start(S); Sea.flow(S); } else impact(S); } return; }
  if (D.phase === 'impact' && S.t > D.until) { D.phase = 'after'; D.nextH = S.t; for (const p of S.people) if (p.alive && p.d === LOCAL && p.at !== 'away') Sim.replan(S, p); Svc.aftermath(S); }
  if (D.phase === 'after' && S.t >= D.nextH) {
    D.nextH = S.t + 60; const def = .4 + S.laws.defence / 80, days = (S.t - D.at) / DAY, rich = clamp(1.2 - S.country.debt / 300, .3, 1.2);
    for (const p of S.people) if (p.alive && p.trapped) { const diggers = Sim.present(S, p.at).filter(q => q && !q.duty && (q.act === 'dig' || q.act === 'search')).length, h = (S.t - p.trapped) / 60; if (chance(clamp(.006 * def + diggers * .009, 0, .5))) pullOut(S, p); else if (h > 60 && chance(.03) || chance(p.hurt / 9000)) { D.dead++; Sim.die(S, p, isSea(D) ? 'waiting for a boat' : 'under the rubble'); } }
    for (const p of S.people) if (p.alive && p.act === 'loot' && chance(.05)) { remember(S, p, 'Took what we needed. Didn’t look at anyone.', -6); S.util.food = Math.max(0, S.util.food - .004); if (chance(.3)) Sim.news(S, `Looting reported at ${places[p.at]?.name || 'the shops'}.`, 'crime', p.id); }
    if (S.t % DAY > 700 && S.t % DAY < 761 && chance(.7)) { const g = S.people.filter(p => p.alive && p.d === LOCAL && p.at !== 'away' && ageOf(p, S.day) > 15), a = pick(g), b = pick(g); if (a && b && a !== b) { remember(S, a, `Shared my blanket with ${b.fn}.`, 8, b.id); remember(S, b, `${a.fn} gave me half of what they had.`, 14, a.id); } }
    S.util.grid = Math.min(1, S.util.grid + .0045 * def * rich); S.util.food = clamp(S.util.food + (days < 2 ? -.004 : .0055 * def * rich), 0, 1); if (D.dust) D.dust = Math.max(0, D.dust - .0016);
    D.rubble = D.rubble.filter(id => { const i = places[id].b, B = S.bld[i], n = Sim.present(S, id).filter(q => q && (q.act === 'rebuild' || q.act === 'dig')).length; if (days > 1.5) B.fire = 0; if (days > 4) B.hp = Math.min(100, B.hp + (.05 * def * rich + n * .004) * (S.country.serv ?? 1) * (buildings[i].flats ? 1 : 1.6)); if (B.hp >= 99.5) { B.hp = 100; Sim.news(S, `${places[id].name} has been rebuilt.`, 'disaster', null, 1); return false; } return true; });
    if (!D.rubble.length && S.util.grid > .97 && S.util.food > .97 && !S.people.some(p => p.alive && p.trapped)) { Sim.news(S, `${LOCALE.name} is back on its feet, ${Math.round(days)} days after the ${KIND(D)}. ${D.dead} neighbours are remembered at ${places.square.name}.`, 'disaster', null, 2); S.bld.forEach(b => { b.hp = Math.max(b.hp, 100); b.fire = 0; }); if (D.dead) { const free = (x, z) => !buildings.some(b => Math.abs(x - b.x) < b.w / 2 + 3 && Math.abs(z - b.z) < b.d / 2 + 3) && [-57, 57].every(r => Math.abs(x - r) > 7 && Math.abs(z - r) > 7), q = places.park, w = isSea(D) || !free(D.x, D.z) ? [q.x + q.w * .3, q.z - q.d * .3] : [D.x, D.z]; (S.stones ||= []).push({ x: Math.round(w[0]), z: Math.round(w[1]), n: D.dead, day: S.day }); if (S.stones.length > 6) S.stones.shift(); } S.dis = null; for (const p of S.people) { p.news.dis = 0; p.resp = null; p.trapped = 0; if (p.alive && p.act === 'evac') Sim.replan(S, p); } }
  }
}
