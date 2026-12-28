// The explorable neighbourhood: pure data, shared by the simulation and the renderer. Units are metres.
import { mulberry } from './util.js';
import { DEFS } from './towns/index.js';
// Which town is being walked around. Chosen before anything else loads, because the whole layout depends on it.
export const TOWN = (() => { try { const g = globalThis, q = g.OL_TOWN ?? new URLSearchParams(g.location?.search || '').get('t') ?? g.localStorage?.getItem('ol-town'); return DEFS[+q] ? +q : 0; } catch { return 0; } })();
export const DEF = DEFS[TOWN], TOWNS = Object.keys(DEFS).map(Number), COAST = !!DEF.coast, PORT = TOWN === 3, KARSK = TOWN === 0; // COAST: any town with the sea. PORT and KARSK: only for things built for that one town
// Lines that depend on the place. Every town uses the same place ids, so the simulation never needs to know which one it is in.
export const LOCALE = { name: DEF.name, kiss: 'on the corner', hurt: 'Got hurt at work.', parkAct: 'Walking in the park', camp: 'park', cam: [0, 0], ...DEF.locale };
export const SHORE = 104, BEACH = DEF.coast?.beach ?? -60; // coastal towns: sea south of SHORE, sand west of BEACH, stone quay east of it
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
function slab(id, name, x, z, floors, axis, size) { // size = { len, depth, tex }: another shape, still 16 flats a floor, 8 to a long side
  const L = size?.len || 32 * BAY, D = size?.depth || 12;
  const b = add({ id, name, type: 'flats', x, z, w: axis === 'x' ? L : D, d: axis === 'x' ? D : L, floors, axis, flatBase, flats: floors * 16, tex: 'panel' });
  flatBase += b.flats;
  if (size) { b.len = L; b.tex = size.tex || b.tex; } // len: wallGeo gives the long sides 32 window columns
  const off = D / 2 + .4;
  b.doorPts = [-.375, -.125, .125, .375].map(f => f * L).map(o => axis === 'x' ? { x: x + o, z: z + off, lane: 'z' } : { x: x + off, z: z + o, lane: 'x' });
  return b;
}
const roadEnd = COAST ? 57 : HALF;
for (const r of ROADS) for (const s of [-WALK, WALK]) { lanes.push([r + s, -HALF, r + s, COAST ? 57 + WALK : HALF]); lanes.push([-HALF, r + s, HALF, r + s]); }
for (const r of ROADS) { drive.push([r, -HALF, r, roadEnd]); drive.push([-HALF, r, HALF, r]); }
const court = (x1, z1, x2, z2) => { lanes.push([x1, z1, x2, z2]); };

const N = -62.5, S = -51.5;
const biz = (id, name, type, x, z, w, d, floors, tex, extra = {}) => {
  const b = add({ id, name, type, x, z, w, d, floors, tex, ...extra });
  b.doorPts = [{ x: x + (extra.door || 0), z: z + d / 2 + .4, lane: 'z' }]; return b;
};
const outd = (id, name, x, z, w, d, lane) => { places[id] = { id, name, kind: 'out', out: true, x, z, w, d, doors: [], entry: lane }; };
DEF.layout({ slab, biz, outd, court, drive, HALF, N, S });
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
  function route(a, b, pen = null) { // pen(p, q): multiplier on a stretch, for closed streets
    const k = a * 4096 + b; if (!pen && cache.has(k)) return cache.get(k);
    const dist = new Float64Array(nodes.length).fill(1e9), prev = new Int32Array(nodes.length).fill(-1), done = new Uint8Array(nodes.length); dist[a] = 0;
    for (; ;) { let u = -1, m = 1e9; for (let i = 0; i < nodes.length; i++) if (!done[i] && dist[i] < m) { m = dist[i]; u = i; } if (u < 0 || u === b) break; done[u] = 1; for (const [v, w0] of adj[u]) { const w = pen ? w0 * pen(nodes[u], nodes[v]) : w0; if (dist[u] + w < dist[v]) { dist[v] = dist[u] + w; prev[v] = u; } } }
    const p = []; for (let u = b; u >= 0; u = prev[u]) p.push(nodes[u]); p.reverse();
    const r = p.filter((q, i) => i === 0 || i === p.length - 1 || !((p[i - 1][0] === q[0] && q[0] === p[i + 1][0]) || (p[i - 1][1] === q[1] && q[1] === p[i + 1][1])));
    if (!pen) cache.set(k, r); return r;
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
DEF.parking(row);
const exits = [[HALF, 57], [-HALF, 57], [HALF, -57], [-HALF, -57], [57, HALF], [57, -HALF], [-57, HALF], [-57, -HALF]].filter(e => !COAST || e[1] < HALF);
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
// ---- closed streets: walkers go round a cordon if there is any way to. list = [{ x, z, r }]
let CORD = []; export const cordons = () => CORD;
export function setCordons(list) { CORD = list; }
const hits = (a, b) => { for (const c of CORD) { const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1, f = Math.max(0, Math.min(1, ((c.x - a[0]) * dx + (c.z - a[1]) * dz) / L)); if (Math.hypot(a[0] + dx * f - c.x, a[1] + dz * f - c.z) < c.r) return true; } return false; };
export const crosses = P => CORD.length > 0 && P.pts.some((p, i) => i && hits(P.pts[i - 1], p));
export function detour(d1, d2) { // null when the usual way is clear
  if (!CORD.length || !crosses(walkPath(d1, d2))) return null; return finish(walkG.route(walkG.ids[d1], walkG.ids[d2], (a, b) => hits(a, b) ? 40 : 1), 0, 1.2);
}
// ---- free routes between any two points, for emergency vehicles (roads) and crews on foot (pavements)
const nearSeg = (segs, x, z) => { let b = null, m = 1e9; for (const s of segs) { const px = Math.max(Math.min(s[0], s[2]), Math.min(Math.max(s[0], s[2]), x)), pz = Math.max(Math.min(s[1], s[3]), Math.min(Math.max(s[1], s[3]), z)), q = Math.hypot(px - x, pz - z); if (q < m) { m = q; b = [px, pz]; } } return b; };
const nearNode = (g, p) => { let b = 0, m = 1e9; g.nodes.forEach((n, i) => { const q = Math.hypot(n[0] - p[0], n[1] - p[1]) + (Math.abs(n[0] - p[0]) > .1 && Math.abs(n[1] - p[1]) > .1 ? 60 : 0); if (q < m) { m = q; b = i; } }); return b; };
const freePath = (g, segs, a, b, off, round) => { const p = nearSeg(segs, a[0], a[1]), q = nearSeg(segs, b[0], b[1]), r = [p, ...g.route(nearNode(g, p), nearNode(g, q)), q].filter((n, i, A) => !i || Math.hypot(n[0] - A[i - 1][0], n[1] - A[i - 1][1]) > .2); const back = (i, j, k) => r.length > 2 && ((r[j][0] - r[i][0]) * (r[k][0] - r[j][0]) + (r[j][1] - r[i][1]) * (r[k][1] - r[j][1])) < 0; if (back(0, 1, 2)) r.splice(1, 1); const n = r.length; if (back(n - 1, n - 2, n - 3)) r.splice(n - 2, 1); return finish(r.length > 1 ? r : [p, [p[0] + .1, p[1]]], off, round); };
export const roadPath = (a, b) => freePath(driveG, drive, a, b, 1.9, 4); // a, b: [x, z]. Returns a path for along(); its ends are the nearest points on the road
export const footPath = (a, b) => freePath(walkG, lanes, a, b, 0, 1.2);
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
