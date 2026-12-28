// No free lunches: the national model, two and ten years ahead with no luck involved. Run: node tests/balance.mjs
import * as Sim from '../js/sim.js'; import * as C from '../js/country.js'; import { defaults } from '../js/laws.js';
const run = (o, days = 168) => { const S = { laws: { ...defaults(), ...o }, country: C.newCountry(), day: 63 }; for (let i = 0; i < days; i++) { S.day++; Sim.season(S); C.stepCountry(S, 1); } const c = S.country; return { mood: C.mood(c), approval: c.approval, gdp: c.gdp, debt: c.debt, homes: c.homes, u: c.u }; };
const base = run({}), Y10 = 840; let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', n, JSON.stringify(Object.fromEntries(Object.entries(x).map(([k, v]) => [k, Math.round(v)])))); };
ok('left alone, nothing drifts', Math.abs(base.approval - 53) < 5 && Math.abs(base.gdp - 100) < 4, base);
let r = run({ workDays: 2, workHours: 3 }, Y10); ok('a two-day week ruins the country', r.approval < 20 && r.mood < 25, r);
r = run({ rentCap: 60 }); ok('a harsh rent cap empties the market', r.homes < 65 && r.mood < base.mood, r);
r = run({ incomeTax: 0, benefit: 400, health: 200, edu: 200, pension: 50 }, Y10); ok('spending without tax ends badly', r.debt > 250 && r.approval < 20, r);
r = run({ minWage: 30 }); ok('a wage nobody can pay costs jobs and approval', r.u > 12 && r.approval < base.approval, r);
r = run({ health: 130, edu: 120, incomeTax: 24 }); ok('a sensible government is rewarded', r.approval > base.approval, r);
process.exit(bad ? 1 : 0);
