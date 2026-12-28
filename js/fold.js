// Keeping the game light: people in towns you have left are packed away as compact records and brought back when you return. Family, friends, followed and tapped people stay whole.
import { DAY, clamp, chance, range } from './util.js';
import { ageOf, weight, remember, SKILLS } from './people.js';
const R = Math.round, r2 = v => R(v * 100) / 100, TR = ['out', 'kind', 'calm', 'disc', 'curious'];
export function keepers(S) {
  const K = new Set(S.faved), seen = S.people.filter(p => p.seen).sort((a, b) => b.seen - a.seen).slice(0, 40); for (const p of seen) K.add(p.id);
  for (const id of [...K]) { const p = S.byId.get(id); if (!p) continue; for (const i of [p.partner, ...p.par, ...p.kids]) if (i) K.add(i); if (S.faved.includes(id)) Object.entries(p.rel).filter(([, r]) => r.a > 55).sort((a, b) => b[1].a - a[1].a).slice(0, 6).forEach(([i]) => K.add(+i)); }
  return K;
}
const packOne = (S, p) => [p.id, p.fn, p.ln, p.sex, p.born, p.hf ?? -1, TR.map(k => r2(p.tr[k])), r2(p.lean), r2(p.auth), R(p.mood), R(p.money), p.job ? [p.job.title, p.job.b, p.job.wage, p.job.emp, p.job.lvl, R(p.job.perf), p.job.since, p.job.shift, p.job.rota] : 0, R(p.edu), SKILLS.map(k => R(p.sk[k])), p.hob, p.partner || 0, p.married, p.par, p.kids, [p.look.skin, p.look.hair, p.look.coat, p.look.leg], p.gay ? 1 : 0, p.hcar ?? -1, p.rec, p.jail, R(p.hurt), p.preg,
  Object.entries(p.rel).sort((a, b) => (b[1].k !== 'friend') - (a[1].k !== 'friend') || Math.abs(b[1].a) - Math.abs(a[1].a)).slice(0, 6).map(([i, r]) => [+i, r.k, R(r.a), r.how, r.d]), [...p.mem].sort((a, b) => weight(S, b) - weight(S, a)).slice(0, 3).map(m => [m.t, m.s, m.v, m.who || 0]), p.carCol || 0, p.rules, [R(p.health ?? 80), R(p.drink || 0), p.smoke ?? null, p.aim || null, p.own || 0, r2(p.hab || 0), p.biz || 0]];
function unpackOne(S, d, a) {
  const [id, fn, ln, sex, born, hf, tr, lean, auth, mood, money, job, edu, sk, hob, partner, married, par, kids, look, gay, hcar, rec, jail, hurt, preg, rel, mem, carCol, rules, body] = a;
  const p = { id, fn, ln, sex, born, d, flat: -1, alive: true, tr: Object.fromEntries(TR.map((k, i) => [k, tr[i]])), lean, auth, mood, need: { energy: 70, food: 70, social: 55, fun: 55 }, health: body?.[0] ?? 80, drink: body?.[1] || 0, ...(body?.[2] != null && { smoke: body[2] }), aim: body?.[3] || null, own: body?.[4] || null, hab: body?.[5] || 0, biz: body?.[6] || null, ill: null, hurt, money, job: job ? { title: job[0], b: job[1], wage: job[2], emp: job[3], lvl: job[4], perf: job[5], since: job[6], shift: job[7], rota: job[8] } : null, edu, sk: Object.fromEntries(SKILLS.map((k, i) => [k, sk[i]])), hob, partner: partner || null, married, par, kids, preg, gay: !!gay, rel: Object.fromEntries(rel.map(([i, k, a, how, d]) => [i, { k, a, how, d }])), mem: mem.map(([t, s, v, who]) => ({ t, s, v, who: who || undefined })).sort((a, b) => a.t - b.t), news: {}, rec, jail, car: -1, carCol, rules: rules || {}, look: { skin: look[0], hair: look[1], coat: look[2], leg: look[3] }, act: 'home', at: 'far', plan: [], pi: 0, legs: [], leg: null, ver: 0, since: S.t, hf: hf < 0 ? undefined : hf, hcar };
  S.people.push(p); S.byId.set(id, p); return p;
}
export function fold(S, d) { // pack everyone of town d who is not worth keeping whole
  const T = S.towns?.[d]; if (!T || T.pack) return; const K = keepers(S), go = S.people.filter(p => p.alive && p.d === d && p.hf !== undefined && !K.has(p.id) && p.id !== S.keep); if (!go.length) return;
  T.pack = JSON.stringify(go.map(p => packOne(S, p))); T.packN = go.length; T.packT = S.t; const s = new Set(go.map(p => p.id)); S.people = S.people.filter(p => !s.has(p.id)); for (const p of go) { S.byId.delete(p.id); }
}
export function unfold(S, d) { // everyone comes home: older by the time you were away
  const T = S.towns?.[d]; if (!T?.pack) return; const list = JSON.parse(T.pack).map(a => unpackOne(S, d, a)), days = Math.max(0, (S.t - T.packT) / DAY), lost = []; delete T.pack; delete T.packN; delete T.packT;
  for (const p of list) {
    const a = ageOf(p, S.day); p.money += days * (p.job ? 6 : -1); p.mood = clamp(p.mood + range(-6, 6), 10, 92); p.hurt = Math.max(0, p.hurt - days * 3); p.jail = Math.max(0, p.jail - R(days)); if (p.preg) p.preg += R(days); if (p.job && a >= S.laws.pension) p.job = null; else if (p.job) p.job.perf = clamp(p.job.perf + range(-4, 4), 0, 100);
    if (chance(1 - Math.exp(-Math.exp(-10.9 + a * .092) / 84 * days))) lost.push(p);
  }
  for (const p of lost) { p.alive = false; p.died = 'while you were away'; p.diedOn = R(S.day - Math.random() * days); p.at = ''; for (const i in p.rel) { const q = S.byId.get(+i); if (!q?.alive) continue; if (q.partner === p.id) { q.partner = null; q.married = 0; } if (q.rel[p.id]?.a > 40) remember(S, q, `${p.fn} died.`, -18, p.id, p.diedOn * DAY); } }
}
export function tidy(S) { // weekly: forget the faintest ties and memories, and thin out the records of the dead
  const N = S.day, keep = new Set(S.faved); for (const p of S.people) {
    if (!p.alive) { if (N - p.diedOn > 10 && !p.thin) { p.thin = 1; p.plan = []; p.legs = []; p.mem = p.mem.slice(-6); for (const i in p.rel) if (p.rel[i].k === 'friend' && p.rel[i].a < 50) delete p.rel[i]; } continue; }
    if (p.mem.length > 8) p.mem = p.mem.filter(m => weight(S, m) > .5 || m.v > 20); const cap = keep.has(p.id) ? 26 : 12, f = Object.entries(p.rel).filter(([, r]) => r.k === 'friend'); if (f.length > cap) f.sort((a, b) => Math.abs(a[1].a) + a[1].d * .1 - Math.abs(b[1].a) - b[1].d * .1).slice(0, f.length - cap).forEach(([i]) => delete p.rel[i]);
    for (const i in p.rel) { const r = p.rel[i], q = S.byId.get(+i); if (r.k === 'friend' && Math.abs(r.a) < 6 && N - r.d > 14 || !q && r.k === 'friend' && N - r.d > 60) delete p.rel[i]; else r.a = r2(r.a); }
  }
  const drop = S.people.filter(p => !p.alive && N - p.diedOn > 84 && !keep.has(p.id)); if (drop.length) { const s = new Set(drop.map(p => p.id)); S.people = S.people.filter(p => !s.has(p.id)); for (const i of s) S.byId.delete(i); }
}
