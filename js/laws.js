// Every law the player can change. `sup(p, v)` returns how much a person supports value v (-1..1), from their own situation.
import { clamp } from './util.js';
const pct = v => v + '%', hr = v => String(v % 24).padStart(2, '0') + ':00';
// p features used: age, inc (weekly income), work (bool), retired, lean (-1 left..1 right), auth (-1 liberty..1 order), car, kids, police/green/drink tastes
export const LAWS = [
  { id: 'incomeTax', g: 'Economy', name: 'Income tax', min: 0, max: 70, step: 1, def: 20, f: pct, d: 'Pays for public services. High rates sting people in work and slow hiring.', sup: (p, v) => (v - 20) / 25 * ((p.inc > 700 ? -1.1 : p.work ? -.7 : .1) - p.lean * .5) },
  { id: 'minWage', g: 'Economy', name: 'Minimum wage', min: 0, max: 30, step: .5, def: 12, f: v => '£' + v.toFixed(2) + '/h', d: 'Lifts the lowest pay. Push it too far and employers cut jobs and raise prices.', sup: (p, v) => (v - 12) / 8 * ((p.work && p.inc < 560 ? 1 : .2) - p.lean * .6) },
  { id: 'benefit', g: 'Economy', name: 'Unemployment benefit', min: 0, max: 400, step: 10, def: 100, f: v => '£' + v + '/wk', d: 'What people without work live on.', sup: (p, v) => (v - 100) / 120 * ((!p.work && !p.retired && p.age > 17 ? 1 : 0) - p.lean * .7) },
  { id: 'pension', g: 'Economy', name: 'State pension age', min: 50, max: 80, step: 1, def: 67, f: v => v + ' yrs', d: 'When people can stop working and draw a pension.', sup: (p, v) => (67 - v) / 9 * (p.age > 45 ? 1 : .45) },
  { id: 'rentCap', g: 'Economy', name: 'Rent cap', min: 60, max: 300, step: 5, def: 160, f: v => '£' + v + '/wk', d: 'The most a flat can cost each week.', sup: (p, v) => (160 - v) / 90 * (p.inc < 700 ? .9 : .1) },

  { id: 'health', g: 'Public services', name: 'Healthcare funding', min: 0, max: 200, step: 5, def: 100, f: pct, d: 'Faster recovery, longer lives, fewer deaths after a disaster.', sup: (p, v) => (v - 100) / 90 * (p.age > 55 ? 1 : .6) },
  { id: 'edu', g: 'Public services', name: 'School funding', min: 0, max: 200, step: 5, def: 100, f: pct, d: 'How quickly children learn, and so what they can earn later.', sup: (p, v) => (v - 100) / 90 * (p.kids ? 1 : .4) },
  { id: 'police', g: 'Public services', name: 'Police funding', min: 0, max: 200, step: 5, def: 100, f: pct, d: 'More crimes solved and fewer committed. Overdo it and people feel watched.', sup: (p, v) => v > 150 ? p.auth * .8 - .2 : (v - 100) / 90 * (.45 + p.auth * .5) },
  { id: 'defence', g: 'Public services', name: 'Civil defence', min: 0, max: 200, step: 5, def: 60, f: pct, d: 'Early warnings, shelters, rescue crews and rebuilding speed.', sup: (p, v) => (v - 60) / 140 * .3 + (p.scared ? (v - 60) / 100 : 0) },

  { id: 'fire', g: 'Public services', name: 'Fire and rescue', min: 0, max: 200, step: 5, def: 100, f: pct, d: 'How many engines there are and how fast they turn out.', sup: (p, v) => (v - 100) / 90 * (p.scared ? .8 : .45) },
  { id: 'army', g: 'Public services', name: 'Army', min: 0, max: 200, step: 5, def: 60, f: pct, d: 'Trucks and soldiers ready for big disasters and big trouble.', sup: (p, v) => (v - 60) / 140 * (p.auth * .7 + p.lean * .2) },
  { id: 'courts', g: 'Public services', name: 'Courts', min: 0, max: 200, step: 5, def: 100, f: pct, d: 'Slow courts mean long waits for a hearing.', sup: (p, v) => (v - 100) / 90 * (.3 + p.auth * .2) },

  { id: 'workDays', g: 'Work and school', name: 'Working week', min: 2, max: 7, step: 1, def: 5, f: v => v + ' days', d: 'Shorter weeks mean happier people and less output.', sup: (p, v) => p.work ? (5 - v) * .55 - (v < 4 ? p.lean * .3 : 0) : (5 - v) * .1 },
  { id: 'workHours', g: 'Work and school', name: 'Working day', min: 3, max: 14, step: 1, def: 8, f: v => v + ' hours', d: 'Hours in a normal shift.', sup: (p, v) => p.work ? (8 - v) * .33 : (8 - v) * .06 },
  { id: 'workStart', g: 'Work and school', name: 'Work starts at', min: 5, max: 12, step: 1, def: 9, f: hr, d: 'When most shifts begin. Watch the rush hour move.', sup: (p, v) => p.work ? (v < 9 ? (v - 9) * .3 : (v - 9) * .12) : 0 },
  { id: 'schoolStart', g: 'Work and school', name: 'School starts at', min: 6, max: 11, step: 1, def: 9, f: hr, d: 'Later starts mean better rested children.', sup: (p, v) => p.age < 18 ? (v - 9) * .5 : p.kids ? (v - 9) * -.2 : 0 },
  { id: 'schoolLeave', g: 'Work and school', name: 'School leaving age', min: 10, max: 18, step: 1, def: 16, f: v => v + ' yrs', d: 'Below this age children must be in school.', sup: (p, v) => (v - 16) * (p.age < 18 ? -.25 : .15) },

  { id: 'alcoholAge', g: 'Social', name: 'Drinking age', min: 16, max: 25, step: 1, def: 18, f: v => v + ' yrs', d: 'Who gets served at the pub.', sup: (p, v) => p.age < v && p.age >= 18 ? -.8 : (v - 18) * (p.auth * .08) },
  { id: 'pubClose', g: 'Social', name: 'Pubs close at', min: 18, max: 26, step: 1, def: 23, f: hr, d: 'Later nights are more fun, and louder.', sup: (p, v) => (v - 23) * (p.age < 40 ? .12 : -.08) - (v < 21 ? .25 : 0) },
  { id: 'sunday', g: 'Social', name: 'Sunday shopping', type: 'toggle', def: true, d: 'Whether shops may open on Sundays.', sup: (p, v) => v ? 0 : -.35 + p.auth * .15 },
  { id: 'curfew', g: 'Social', name: 'Night curfew', type: 'choice', opts: ['None', 'From 23:00', 'From 21:00', 'From 19:00'], def: 0, d: 'Nobody out after this until 05:00. Rule-breakers risk a fine.', sup: (p, v) => v ? -.35 * v + p.auth * .3 : 0 },
  { id: 'marriage', g: 'Social', name: 'Marriage open to all couples', type: 'toggle', def: true, d: 'Whether same-sex couples can marry.', sup: (p, v) => v ? .05 : (p.gay ? -1 : -.25 + p.auth * .35 + p.lean * .1) },
  { id: 'protest', g: 'Social', name: 'Right to protest', type: 'toggle', def: true, d: 'Unhappy people gather in Hall Square on Saturdays. Ban it and some still will.', sup: (p, v) => v ? 0 : -.5 + p.auth * .4 },
  { id: 'migration', g: 'Social', name: 'Immigration', type: 'choice', opts: ['Closed', 'Limited', 'Open'], def: 1, d: 'How many people may settle here each year.', sup: (p, v) => (v - 1) * -(p.lean * .3 + p.auth * .3) },

  { id: 'sentence', g: 'Crime', name: 'Sentencing', type: 'choice', opts: ['Community service', 'Standard', 'Harsh'], def: 1, d: 'What happens to people who get caught.', sup: (p, v) => (v - 1) * (p.auth * .6) },
  { id: 'drugs', g: 'Crime', name: 'Drug policy', type: 'choice', opts: ['Banned', 'Decriminalised', 'Legal and taxed'], def: 0, d: 'Fewer arrests and more tax against more people using.', sup: (p, v) => v * (-p.auth * .35 + (p.age < 40 ? .15 : -.1)) },

  { id: 'speed', g: 'Roads and energy', name: 'Speed limit', min: 5, max: 70, step: 5, def: 30, f: v => v + ' mph', d: 'Faster traffic, quicker commutes, more people knocked down.', sup: (p, v) => p.car ? (v < 30 ? (v - 30) / 40 : v > 45 ? -.1 : (v - 30) / 50) : (30 - v) / 60 },
  { id: 'cars', g: 'Roads and energy', name: 'Private cars allowed', type: 'toggle', def: true, d: 'Turn off and everybody takes the bus.', sup: (p, v) => v ? 0 : p.car ? -.9 : .1 },
  { id: 'lamps', g: 'Roads and energy', name: 'Street lighting', type: 'toggle', def: true, d: 'Saves money when off. Dark streets feel unsafe.', sup: (p, v) => v ? 0 : -.4 },
  { id: 'coal', g: 'Roads and energy', name: 'Coal', min: 0, max: 100, step: 5, def: 30, f: pct, mix: 1, d: 'Cheap, steady and filthy.', sup: (p, v) => (30 - v) / 110 },
  { id: 'gas', g: 'Roads and energy', name: 'Gas', min: 0, max: 100, step: 5, def: 35, f: pct, mix: 1, d: 'Steady, middling cost, some pollution.', sup: () => 0 },
  { id: 'nuclear', g: 'Roads and energy', name: 'Nuclear', min: 0, max: 100, step: 5, def: 15, f: pct, mix: 1, d: 'Clean and steady, but expensive.', sup: (p, v) => (v - 15) / 200 * (p.lean) },
  { id: 'renew', g: 'Roads and energy', name: 'Wind and solar', min: 0, max: 100, step: 5, def: 20, f: pct, mix: 1, d: 'Clean and cheap. Rely on it alone and still winter nights go dark.', sup: (p, v) => (v - 20) / 160 * (.4 - p.lean * .5) },
];
  LAWS.push({ id: 'voteAge', g: 'Social', name: 'Voting age', min: 14, max: 25, step: 1, def: 18, f: v => v + ' yrs', d: 'Who gets a say on polling day.', sup: (p, v) => (p.age >= 16 && p.age < Math.min(v, 30) && v > 18 ? -.8 : p.age >= v && p.age < 18 ? .7 : 0) + (v - 18) * p.auth * .07 });
export const LAW = Object.fromEntries(LAWS.map(l => [l.id, l]));
export const defaults = () => Object.fromEntries(LAWS.map(l => [l.id, l.def]));
export const show = (l, v) => l.type === 'toggle' ? (v ? 'Yes' : 'No') : l.type === 'choice' ? l.opts[v] : l.f(v);
export const support = (id, p, v) => clamp(LAW[id].sup(p, v), -1, 1);
export const curfewStart = L => [0, 23 * 60, 21 * 60, 19 * 60][L.curfew];
export function approve(p, L, cache) { let s = 0; for (const l of LAWS) if (L[l.id] !== l.def) s += support(l.id, p, L[l.id]); return s; }
