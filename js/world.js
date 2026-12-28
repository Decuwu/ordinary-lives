// The explorable neighbourhood: pure data, shared by the simulation and the renderer. Units are metres.
import { mulberry } from './util.js';
// Which town is being walked around. Chosen before anything else loads, because the whole layout depends on it.
export const TOWN = (() => { try { const g = globalThis, q = g.OL_TOWN ?? new URLSearchParams(g.location?.search || '').get('t') ?? g.localStorage?.getItem('ol-town'); return +q === 3 ? 3 : 0; } catch { return 0; } })();
export const TOWNS = [0, 3], PORT = TOWN === 3;
// Lines that depend on the place. Every town uses the same place ids, so the simulation never needs to know which one it is in.
export const LOCALE = PORT ? { name: 'Port Selwick', kiss: 'at the end of the pier', hurt: 'Got hurt on the slipway.', parkAct: 'Walking by the sea', camp: 'square', cam: [6, 48] } : { name: 'Karsk Heights', kiss: 'by the garages', hurt: 'Got hurt on the furnace floor.', parkAct: 'Walking in the park', camp: 'park', cam: [6, 14] };
export const SHORE = 104, BEACH = -60; // Port Selwick: sea south of SHORE, sand west of BEACH, stone quay east of it
export const HALF = 172, ROADS = [-57, 57], WALK = 5.5;
export const BAY = 2.6, FLOOR = 2.9;
export const buildings = [];
export const places = {};      // id -> {id,name,kind,x,z,w,d,out,doors:[nodeKey]}
const lanes = [];              // walking lanes, axis aligned: [x1,z1,x2,z2]
const drive = [];              // driving lanes
let flatBase = 0;
export let FLATS = 0;

function add(b) {
  b.idx = buildings.length; b.h = b.h || b.floors * FLOOR + .6; buildings.push(b);
  places[b.id] = { id: b.id, name: b.name, kind: b.type, x: b.x, z: b.z, w: b.w, d: b.d, b: b.idx, doors: [] };
  return b;
}
function slab(id, name, x, z, floors, axis) {
  const L = 32 * BAY, D = 12;
  const b = add({ id, name, type: 'flats', x, z, w: axis === 'x' ? L : D, d: axis === 'x' ? D : L, floors, axis, flatBase, flats: floors * 16, tex: 'panel' });
  flatBase += b.flats;
  b.doorPts = [-31.2, -10.4, 10.4, 31.2].map(o => axis === 'x' ? { x: x + o, z: z + 6.4, lane: 'z' } : { x: x + 6.4, z: z + o, lane: 'x' });
  return b;
}
const roadEnd = PORT ? 57 : HALF;
for (const r of ROADS) for (const s of [-WALK, WALK]) { lanes.push([r + s, -HALF, r + s, PORT ? 57 + WALK : HALF]); lanes.push([-HALF, r + s, HALF, r + s]); }
for (const r of ROADS) { drive.push([r, -HALF, r, roadEnd]); drive.push([-HALF, r, HALF, r]); }
const court = (x1, z1, x2, z2) => { lanes.push([x1, z1, x2, z2]); };

const N = -62.5, S = -51.5;
const biz = (id, name, type, x, z, w, d, floors, tex, extra = {}) => {
  const b = add({ id, name, type, x, z, w, d, floors, tex, ...extra });
  b.doorPts = [{ x: x + (extra.door || 0), z: z + d / 2 + .4, lane: 'z' }]; return b;
};
const outd = (id, name, x, z, w, d, lane) => { places[id] = { id, name, kind: 'out', out: true, x, z, w, d, doors: [], entry: lane }; };
function karsk() {
slab('A1', 'Orchard House', 0, -37, 9, 'x'); slab('A2', 'Linden House', 0, -5, 5, 'x');
slab('B1', 'Harbour House', 0, -150, 9, 'x'); slab('B2', 'Meridian House', 0, -108, 9, 'x');
slab('C1', 'Rowan House', -150, 0, 5, 'z'); slab('C2', 'Alder House', -108, 0, 5, 'z');
slab('D1', 'Tern House', -114, -150, 5, 'x'); slab('D2', 'Plover House', -114, -108, 5, 'x');
court(-51.5, -25, 51.5, -25); court(-51.5, 8, 51.5, 8); court(0, 8, 0, 51.5);
court(-51.5, -139, 51.5, -139); court(-51.5, -97, 51.5, -97);
court(-139, -51.5, -139, 51.5); court(-97, -51.5, -97, 51.5);
court(-HALF + 6, -139, N, -139); court(-HALF + 6, -97, N, -97);
drive.push([-57, -25, 57, -25], [-57, 8, 57, 8], [-57, -139, 57, -139], [-57, -97, 57, -97], [-139, -57, -139, 57], [-97, -57, -97, 57], [-HALF + 8, -139, -57, -139], [-HALF + 8, -97, -57, -97]);

biz('shop', 'Karsk Market', 'shop', 91, -30, 48, 22, 2, 'brick', { h: 7 });
biz('clinic', 'Karsk Clinic', 'clinic', 143, -29, 36, 22, 3, 'plaster');
court(62.5, -11, HALF - 6, -11);
biz('cafe', 'The Kettle', 'cafe', 78, 20, 18, 12, 2, 'brick');
biz('pub', 'The Signalman', 'pub', 104, 20, 20, 12, 2, 'brick');
biz('police', 'Police Station', 'police', 140, 19, 32, 14, 2, 'plaster');
court(62.5, 34, HALF - 6, 34);
biz('cinema', 'The Orpheum', 'cinema', 92, 92, 38, 30, 4, 'brick', { h: 13 });
biz('hall', 'District Hall', 'hall', 143, 92, 32, 20, 3, 'plaster');
court(62.5, 116, HALF - 6, 116);
biz('works', 'Karsk Steelworks', 'works', 96, -126, 58, 40, 3, 'brick', { h: 12 });
biz('office', 'Meridian Offices', 'office', 149, -122, 24, 28, 6, 'plaster');
court(62.5, -94, HALF - 6, -94);
biz('school', 'Karsk School', 'school', -114, 88, 72, 16, 3, 'plaster');
court(-HALF + 6, 104, N, 104);
court(-51.5, 118, 51.5, 118); court(22, 62.5, 22, 118); court(-20, 118, -20, 164);

outd('park', 'Karsk Park', 4, 142, 76, 36, { x: 4, z: 124, lane: 'z' });
outd('pitch', 'the football pitch', -18, 90, 56, 36, { x: -18, z: 110, lane: 'z' });
outd('play', 'the playground', 28, 30, 22, 18, { x: 28, z: 18, lane: 'z' });
outd('square', 'Hall Square', 118, 140, 64, 34, { x: 118, z: 122, lane: 'z' });
outd('stop', 'the bus stop', 30, 49.6, 6, 1.4, { x: 30, z: 50, lane: 'z' });
outd('yard', 'the school field', -114, 134, 70, 40, { x: -114, z: 112, lane: 'z' });
}
function port() { // terraces above a working harbour. The sea is to the south.
  const row = (id, name, x, z, floors) => { const b = slab(id, name, x, z, floors, 'x'); b.tex = 'terrace'; b.row = 1; };
  row('P1', 'Harbour Row', 0, 38, 4); row('P2', 'Netmakers’ Row', 0, -1, 3); row('P3', 'Chandler Street', 0, -38, 4); row('P4', 'Lantern Street', 0, -92, 4); row('P5', 'Upper Selwick', 0, -130, 5);
  row('P6', 'Sands Parade', -114, 38, 3); row('P7', 'Cockle Row', -114, -1, 3); row('P8', 'Saltgate', -114, -38, 4); row('P9', 'Gull Terrace', -114, -92, 4); row('P10', 'Beacon Rise', 114, -140, 5);
  const E = HALF - 6;
  for (const z of [14, -22, -76, -114]) { court(-51.5, z, 51.5, z); drive.push([-57, z, 57, z]); }
  for (const z of [14, -22, -76]) { court(-E, z, -62.5, z); drive.push([-E, z, -57, z]); }
  court(-E, -114, -62.5, -114); court(-E, -139, -62.5, -139); court(-51.5, -139.5, 51.5, -139.5);
  for (const z of [14, -22, -82, -122]) { court(62.5, z, E, z); drive.push([57, z, E, z]); }
  court(62.5, 62.5, 62.5, 98); court(62.5, 98, E, 98); court(-51.5, 84, 62.5, 84); court(-20, 62.5, -20, 158); court(-51.5, 62.5, -51.5, 84); court(-E, 78, -51.5, 78);
  biz('shop', 'Selwick Co-op', 'shop', 88, -6, 44, 22, 2, 'brick', { h: 7 });
  biz('clinic', 'Harbour Clinic', 'clinic', 142, -6, 36, 20, 3, 'plaster');
  biz('cafe', 'The Mermaid Tearoom', 'cafe', 76, 40, 16, 12, 2, 'plaster');
  biz('pub', 'The Anchor', 'pub', 102, 40, 20, 12, 2, 'brick');
  biz('police', 'Harbour Police', 'police', 84, -38, 30, 14, 2, 'plaster');
  biz('cinema', 'The Regal', 'cinema', 143, 33, 34, 26, 4, 'brick', { h: 13 });
  biz('hall', 'Town Hall', 'hall', 144, -100, 32, 20, 3, 'plaster');
  biz('works', 'Selwick Docks', 'works', 112, 81, 62, 22, 2, 'brick', { h: 9 });
  biz('office', 'Customs House', 'office', 140, -40, 36, 16, 6, 'brick');
  biz('school', 'Selwick School', 'school', -114, -128, 72, 16, 3, 'plaster');
  outd('park', 'the beach', -118, 90, 92, 17, { x: -118, z: 80, lane: 'z' });
  outd('pitch', 'the Green', 0, -156, 56, 28, { x: 0, z: -141, lane: 'z' });
  outd('play', 'the beach playground', -78, 70, 18, 11, { x: -78, z: 64.5, lane: 'z' });
  outd('square', 'Fishermen’s Square', 94, -101, 48, 26, { x: 94, z: -86, lane: 'z' });
  outd('stop', 'the bus stop', 30, 49.6, 6, 1.4, { x: 30, z: 50, lane: 'z' });
  outd('yard', 'the school field', -114, -156, 70, 26, { x: -114, z: -141.5, lane: 'z' });
  outd('pier', 'the pier', -20, 138, 5, 32, { x: -20.5, z: 121, lane: 'x' });
}
PORT ? port() : karsk();
FLATS = flatBase;
places.edge = { id: 'edge', name: 'out of the district', kind: 'edge', out: true, x: HALF, z: 51.5, w: 2, d: 2, doors: [], entry: { x: HALF - 1, z: 50, lane: 'z' } };

// ---- lane graphs
function graph(segs, doors) {
  const nodes = [], adj = [], key = new Map();
  const node = (x, z) => { const k = x.toFixed(1) + ',' + z.toFixed(1); if (!key.has(k)) { key.set(k, nodes.length); nodes.push([x, z]); adj.push([]); } return key.get(k); };
  const link = (a, b) => { if (a === b) return; const d = Math.hypot(nodes[a][0] - nodes[b][0], nodes[a][1] - nodes[b][1]); adj[a].push([b, d]); adj[b].push([a, d]); };
  const pts = segs.map(s => [[s[0], s[1]], [s[2], s[3]]]);
  const isV = s => s[0] === s[2];
  for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
    const a = segs[i], b = segs[j]; if (isV(a) === isV(b)) continue;
    const v = isV(a) ? a : b, h = isV(a) ? b : a, e = .05;
    if (v[0] >= Math.min(h[0], h[2]) - e && v[0] <= Math.max(h[0], h[2]) + e && h[1] >= Math.min(v[1], v[3]) - e && h[1] <= Math.max(v[1], v[3]) + e) { pts[i].push([v[0], h[1]]); pts[j].push([v[0], h[1]]); }
  }
  const out = doors.map(d => { // drop each door onto the nearest perpendicular lane
    let best = -1, bd = 1e9, bp;
    segs.forEach((s, i) => {
      if (d.lane === 'z' ? isV(s) : !isV(s)) return;
      const px = d.lane === 'z' ? d.x : s[0], pz = d.lane === 'z' ? s[1] : d.z;
      const inside = d.lane === 'z' ? px >= Math.min(s[0], s[2]) && px <= Math.max(s[0], s[2]) : pz >= Math.min(s[1], s[3]) && pz <= Math.max(s[1], s[3]);
      const dist = Math.abs(px - d.x) + Math.abs(pz - d.z);
      if (inside && dist < bd) { bd = dist; best = i; bp = [px, pz]; }
    });
    pts[best].push(bp); return { d, bp };
  });
  segs.forEach((s, i) => { const v = isV(s); pts[i].sort((a, b) => v ? a[1] - b[1] : a[0] - b[0]); for (let k = 1; k < pts[i].length; k++) link(node(...pts[i][k - 1]), node(...pts[i][k])); });
  const ids = out.map(({ d, bp }) => { const a = node(d.x, d.z); link(a, node(...bp)); return a; });
  const cache = new Map();
  function route(a, b) {
    const k = a * 4096 + b; if (cache.has(k)) return cache.get(k);
    const dist = new Float64Array(nodes.length).fill(1e9), prev = new Int32Array(nodes.length).fill(-1), done = new Uint8Array(nodes.length); dist[a] = 0;
    for (; ;) { let u = -1, m = 1e9; for (let i = 0; i < nodes.length; i++) if (!done[i] && dist[i] < m) { m = dist[i]; u = i; } if (u < 0 || u === b) break; done[u] = 1; for (const [v, w] of adj[u]) if (dist[u] + w < dist[v]) { dist[v] = dist[u] + w; prev[v] = u; } }
    const p = []; for (let u = b; u >= 0; u = prev[u]) p.push(nodes[u]); p.reverse();
    const r = p.filter((q, i) => i === 0 || i === p.length - 1 || !((p[i - 1][0] === q[0] && q[0] === p[i + 1][0]) || (p[i - 1][1] === q[1] && q[1] === p[i + 1][1])));
    cache.set(k, r); return r;
  }
  return { nodes, ids, route };
}
const doorList = [];
for (const b of buildings) for (const d of b.doorPts) { places[b.id].doors.push(doorList.length); doorList.push(d); }
for (const p of Object.values(places)) if (p.entry) { p.doors.push(doorList.length); doorList.push(p.entry); }
const walkG = graph(lanes, doorList);
export const walkLanes = lanes, driveLanes = drive, doorPts = doorList;

// ---- parking: spots beside the courtyard lanes
export const spots = [];
const rng = mulberry(77);
const row = (x, z, n, dx, dz, lx, lz, ang) => { for (let i = 0; i < n; i++) spots.push({ x: x + dx * i, z: z + dz * i, lane: lx ? 'z' : 'x', a: ang + (rng() - .5) * .09 }); };
if (PORT) { for (const z of [19.4, -16.6, -70.6, -108.6]) for (const x of [-42, 4]) row(x, z, 13, 2.9, 0, 1, 0, Math.PI / 2); for (const z of [19.4, -16.6, -70.6]) for (const x of [-155, -108]) row(x, z, 13, 2.9, 0, 1, 0, Math.PI / 2); for (const x of [72, 116]) row(x, -116.6, 13, 2.9, 0, 1, 0, Math.PI / 2); }
else {
row(-46, 13.4, 10, 2.9, 0, 1, 0, Math.PI / 2); row(18, 13.4, 9, 2.9, 0, 1, 0, Math.PI / 2);
row(-44, -19.5, 14, 2.9, 0, 1, 0, Math.PI / 2); row(6, -19.5, 13, 2.9, 0, 1, 0, Math.PI / 2);
row(-42, -133.4, 13, 2.9, 0, 1, 0, Math.PI / 2); row(4, -133.4, 13, 2.9, 0, 1, 0, Math.PI / 2);
row(-42, -91.4, 13, 2.9, 0, 1, 0, Math.PI / 2); row(4, -91.4, 13, 2.9, 0, 1, 0, Math.PI / 2);
row(-133.4, -44, 13, 0, 2.9, 0, 1, 0); row(-133.4, 5, 13, 0, 2.9, 0, 1, 0);
row(-91.4, -44, 13, 0, 2.9, 0, 1, 0); row(-91.4, 5, 13, 0, 2.9, 0, 1, 0);
row(-150, -133.4, 13, 2.9, 0, 1, 0, Math.PI / 2); row(-150, -91.4, 13, 2.9, 0, 1, 0, Math.PI / 2);
}
const exits = [[HALF, 57], [-HALF, 57], [HALF, -57], [-HALF, -57], [57, HALF], [57, -HALF], [-57, HALF], [-57, -HALF]].filter(e => !PORT || e[1] < HALF);
const driveG = graph(drive, spots);
const exitN = exits.map(e => driveG.nodes.findIndex(n => Math.abs(n[0] - e[0]) < .1 && Math.abs(n[1] - e[1]) < .1));

function finish(pts, off, round) { // left-hand offset, rounded corners, cumulative length
  let p = pts;
  if (off) p = pts.map((q, i) => {
    let ox = 0, oz = 0; const n = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; };
    if (i > 0) { const v = n(pts[i - 1], q); ox += v[0]; oz += v[1]; } if (i < pts.length - 1) { const v = n(q, pts[i + 1]); ox += v[0]; oz += v[1]; }
    return [q[0] + ox * off, q[1] + oz * off];
  });
  const o = [p[0]];
  for (let i = 1; i < p.length - 1; i++) {
    const a = p[i - 1], b = p[i], c = p[i + 1], l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]), r = Math.min(round, l1 / 2, l2 / 2);
    if (r < .1) { o.push(b); continue; }
    const s = [b[0] + (a[0] - b[0]) / l1 * r, b[1] + (a[1] - b[1]) / l1 * r], e = [b[0] + (c[0] - b[0]) / l2 * r, b[1] + (c[1] - b[1]) / l2 * r];
    for (let k = 0; k <= 4; k++) { const t = k / 4, u = 1 - t; o.push([u * u * s[0] + 2 * u * t * b[0] + t * t * e[0], u * u * s[1] + 2 * u * t * b[1] + t * t * e[1]]); }
  }
  if (p.length > 1) o.push(p[p.length - 1]);
  const cum = [0]; for (let i = 1; i < o.length; i++) cum.push(cum[i - 1] + Math.hypot(o[i][0] - o[i - 1][0], o[i][1] - o[i - 1][1]));
  return { pts: o, cum, len: cum[cum.length - 1] || .1 };
}
const wc = new Map(), dc = new Map();
export function walkPath(d1, d2) { const k = d1 + '|' + d2; if (!wc.has(k)) wc.set(k, finish(walkG.route(walkG.ids[d1], walkG.ids[d2]), 0, 1.2)); return wc.get(k); }
export function drivePath(spot, exit, inbound) {
  const k = spot + '|' + exit + '|' + (inbound ? 1 : 0); if (!dc.has(k)) { const a = driveG.ids[spot], b = exitN[exit]; const r = inbound ? driveG.route(b, a) : driveG.route(a, b); dc.set(k, finish(r, 1.9, 4)); } return dc.get(k);
}
export function throughPath(e1, e2) { const k = 'x' + e1 + '|' + e2; if (!dc.has(k)) dc.set(k, finish(driveG.route(exitN[e1], exitN[e2]), 1.9, 5)); return dc.get(k); }
export function along(path, dist, out) { // out: [x, z, angle]
  const { pts, cum, len } = path; dist = dist < 0 ? 0 : dist > len ? len : dist;
  let i = 1; while (i < cum.length - 1 && cum[i] < dist) i++;
  if (pts.length < 2) { out[0] = pts[0][0]; out[1] = pts[0][1]; return out; }
  const a = pts[i - 1], b = pts[i], f = (dist - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1);
  out[0] = a[0] + (b[0] - a[0]) * f; out[1] = a[1] + (b[1] - a[1]) * f; out[2] = Math.atan2(b[0] - a[0], b[1] - a[1]); return out;
}
export const NEXITS = exits.length;
export function flatInfo(f) { // global flat number -> building, floor, door
  const b = buildings.find(b => b.flatBase !== undefined && f >= b.flatBase && f < b.flatBase + b.flats), n = f - b.flatBase;
  const floor = Math.floor(n / 16), side = (n % 16) >> 3, col = n % 8;
  return { b, floor, side, col, door: places[b.id].doors[col >> 1], label: `Flat ${floor * 16 + (n % 16) + 1}, ${b.name}` };
}
