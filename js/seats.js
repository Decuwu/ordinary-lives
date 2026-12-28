// Where people can sit: benches [x, z, angle] and swings, noted down as the town is drawn. Who sits where is settled once a frame, in the same order every time, so nobody hops about.
import { hash } from './util.js';
export const BENCHES = [], SWINGS = [];
const taken = new Set(); export const clear = () => taken.clear();
const near = new Map();
function claim(list, key, x, z, id, r, ways) { // the seat this person would pick near a place, if it is free
  const k = key + Math.round(x / 6) + ',' + Math.round(z / 6); let n = near.get(k); if (!n) near.set(k, n = list.map((b, i) => [Math.hypot(b[0] - x, b[1] - z), i]).filter(q => q[0] < r).sort((a, b) => a[0] - b[0]).map(q => q[1]));
  if (!n.length) return null; const s = Math.floor(hash(id, 61) * n.length * ways); for (let q = 0; q < 2; q++) { const j = (s + q) % (n.length * ways), i = n[Math.floor(j / ways)], w = j % ways, t = key + i + '.' + w; if (!taken.has(t)) { taken.add(t); return [list[i], w]; } } return null;
}
const REST = { park: .42, playground: .8, natter: .3, stroll: 0 };
export function seat(p, age, pl, now, wet) { // { x, z, a, y } or null
  if (wet || !pl) return null; const h = hash(p.id, 60);
  if (p.act === 'play' && age > 3 && age < 12 && h < .5) { const c = claim(SWINGS, 's', pl.x, pl.z, p.id, 14, 1); if (c) { const f = Math.sin(now * .0021 + p.id); return { x: c[0][0] + f * .16, z: c[0][1], a: Math.PI / 2, y: .2 + Math.abs(f) * .03 }; } }
  if (h < (REST[p.act] || 0) * (age > 60 ? 1.8 : 1) && age > 13) { const c = claim(BENCHES, 'b', pl.x, pl.z, p.id, Math.max(26, pl.w * .6), 2); if (c) { const [b, w] = c, o = w ? .46 : -.46; return { x: b[0] + Math.cos(b[2]) * o + Math.sin(b[2]) * .04, z: b[1] - Math.sin(b[2]) * o + Math.cos(b[2]) * .04, a: b[2], y: 0 }; } }
  return null;
}
