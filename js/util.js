export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export const hash = (a, b = 0) => mulberry(Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663))();
export const rnd = Math.random;
export const chance = p => Math.random() < p;
export const range = (a, b) => a + Math.random() * (b - a);
export const irange = (a, b) => Math.floor(range(a, b + 1));
export const pick = a => a[Math.floor(Math.random() * a.length)];
export function gauss() { return (Math.random() + Math.random() + Math.random() + Math.random() - 2) / 0.577; }
export function weighted(items) { // [[weight, value], ...]
  let s = 0; for (const i of items) s += Math.max(0, i[0]);
  let r = Math.random() * s; for (const i of items) { r -= Math.max(0, i[0]); if (r <= 0) return i[1]; }
  return items.length ? items[items.length - 1][1] : null;
}
export const money = v => (v < 0 ? '-£' : '£') + Math.abs(Math.round(v)).toLocaleString('en-GB');
export const num = v => Math.round(v).toLocaleString('en-GB');
// ---- calendar: a year is 84 days, every month is one week
export const DAY = 1440, YEAR = 84;
export const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
export const DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
export const START_YEAR = 2031;
export const dayOf = t => Math.floor(t / DAY);
export const minOf = t => ((t % DAY) + DAY) % DAY;
export const dowOf = d => ((d % 7) + 7) % 7;
export const doyOf = d => ((d % YEAR) + YEAR) % YEAR;
export const monthOf = d => Math.floor(doyOf(d) / 7);
export const yearOf = d => START_YEAR + Math.floor(d / YEAR);
export const hhmm = m => { m = Math.floor(minOf(m)); return String(m / 60 | 0).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
export const dateStr = d => `${DAYS[dowOf(d)]}, ${MONTHS[monthOf(d)]} ${yearOf(d)}`;
export function daylight(d) { // sunrise & sunset in minutes
  const s = Math.cos((doyOf(d) - 40) / YEAR * Math.PI * 2); // +1 midsummer
  const half = (12.2 + s * 4.1) * 30; return { rise: 760 - half, set: 760 + half, s };
}
