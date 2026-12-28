// Crime, arrest, court and prison. Everything a person goes through after doing something wrong.
import { clamp, chance, irange, pick } from './util.js';
import { places } from './world.js';
import { remember, ageOf, name } from './people.js';
import { isOpen, news, replan } from './sim.js';
import * as Svc from './services.js';
// ---- crime and punishment
export function crime(S, p, kind, victim) {
  const L = S.laws; S.crimes = (S.crimes || 0) + 1; if (Svc.onCrime(S, p, kind, victim)) return; const caught = chance(clamp((kind === 'assault' ? .6 : .32) * (L.police / 100) + .04, 0, .95)) && isOpen(S, 'police');
  if (!caught) { if (kind !== 'assault') remember(S, p, `Got away with ${kind}. Heart still pounding.`, p.tr.kind > .5 ? -7 : 4); return; }
  p.rec++; if (L.sentence === 0) { remember(S, p, `Caught for ${kind}. Community service, orange vest and all.`, -10); p.money -= 60; } else { const d = kind === 'curfew breaking' ? 0 : L.sentence === 2 ? irange(6, 20) : kind === 'assault' ? irange(3, 9) : p.rec > 1 ? irange(2, 6) : 0; p.money -= 120; if (d) { p.jail = d; remember(S, p, `Sentenced to ${d} days for ${kind}.`, -24); news(S, `${name(p)} was jailed for ${d} days for ${kind}.`, 'crime', p.id); if (p.job && chance(.7)) { p.job = null; } replan(S, p); return; } remember(S, p, `Fined for ${kind}.`, -9); }
  if (kind !== 'curfew breaking') news(S, `${name(p)} was caught for ${kind}.`, 'crime', p.id);
}
export function tempt(S, p) {
  const a = ageOf(p, S.day); if (a < 14 || p.jail || S.dis?.phase === 'after') return; const x = .00035 * (S.country.crime / 62) * (1 + (p.money < 0 ? 5 : p.money < 100 ? 2 : 0)) * (1.6 - p.tr.kind) * (1.6 - p.tr.disc) * (1 + p.rec * .6);
  if (chance(x)) { const k = pick(['shoplifting', 'burglary', 'vandalism', 'shoplifting']); if (k === 'burglary') { const v = pick(S.people); if (v.alive && v !== p && v.flat >= 0 && ageOf(v, S.day) > 17) { const s = irange(60, 400); p.money += s; v.money -= s; remember(S, v, 'Came home to a broken door and empty drawers.', -20); } } else p.money += 25; crime(S, p, k); }
  if (S.laws.drugs === 0 && a > 17 && a < 45 && chance(.0005 * S.laws.police / 100 * (1.4 - p.tr.disc))) crime(S, p, 'drug possession');
}

// hooks called by sim.js
export function daily(S) { } // once a day
export function plan(S, p, day, add, H) { return false; } // return true if justice decides this person's day (in court, in a cell)
