// How Aldermere is drawn: pale stone, slate mansards, a domed parliament, fountains, statues, flags and the river.
import { places, buildings, HALF } from '../world.js';
import { mulberry } from '../util.js';
import * as K from './kit.js';

const STONE = '#d9cfb8', TRIM = '#efe6d0', SLATE = '#4f566b', LEAD = '#7f98a0', GOLD = '#d9ab4a', IRON = '#2c2a31';
const RIVER = [150, 169]; // z of the two banks

function stoneWall(rand) {
  return K.wallTile(rand, (g, r, T) => {
    g.fillStyle = '#d6ccb4'; g.fillRect(0, 0, T, T);
    for (let v = 0; v < 6; v++) for (let u = -1; u < 4; u++) { const x = u * 42 + (v % 2) * 21; g.fillStyle = `rgba(${r() > .5 ? '116,96,70' : '255,248,228'},${r() * .16})`; g.fillRect(x, v * 21.4, 41, 20); g.fillStyle = 'rgba(90,76,58,.2)'; g.fillRect(x, v * 21.4 + 20, 42, 1.4); g.fillRect(x + 41, v * 21.4, 1.2, 21); }
    K.blotches(g, r, T, 16);
    const x = T * .25, y = T * .2, w = T * .5, h = T * .58; // tall sash under a carved head
    g.fillStyle = '#ece3cd'; g.fillRect(x - 7, y - 6, w + 14, h + 12); g.fillStyle = 'rgba(70,56,44,.35)'; g.fillRect(x - 9, y - 9, w + 18, 4); g.fillStyle = '#f4edda'; g.fillRect(x - 10, y - 15, w + 20, 7);
    K.glassPane(g, r, x, y, w, h); g.fillStyle = '#efe9da'; g.fillRect(x + w / 2 - 1.5, y, 3, h); g.fillRect(x, y + h * .45, w, 4); g.fillRect(x, y + h * .2, w, 1.6);
    g.fillStyle = '#efe6d0'; g.fillRect(x - 9, y + h + 3, w + 18, 6); g.fillStyle = 'rgba(40,30,24,.35)'; g.fillRect(x - 9, y + h + 9, w + 18, 3);
  });
}

function ground(c) {
  const { g, k, X, r, dab } = c, W = (x0, z0, x1, z1, col, o) => K.area(c, x0, z0, x1, z1, col, o);
  // the paved civic centre and government quarter
  W(-51.5, -51.5, 51.5, 51.5, '#b3a894', { grid: 2.4, line: 'rgba(96,84,66,.22)' });
  W(62.5, -51.5, HALF, 51.5, '#a79d8b', { grid: 3.2 }); W(62.5, -172, HALF, -62.5, '#9c9486', { grid: 3.2 });
  W(-51.5, -172, 51.5, -62.5, '#948d81', {}); W(-172, -172, -62.5, -62.5, '#948d81', {}); W(-172, -51.5, -62.5, 51.5, '#9f9687', { grid: 3 });
  W(62.5, 62.5, HALF, 110, '#9c9486', {});
  W(-172, 62.5, -62.5, 98, '#a39a88', { grid: 3 }); W(-51.5, 62.5, 51.5, 98, '#a79d8b', { grid: 3 });
  // formal lawns with clipped edges
  const lawn = (x0, z0, x1, z1) => { g.fillStyle = '#d8ceb4'; g.fillRect(X(x0 - .7), X(z0 - .7), (x1 - x0 + 1.4) * k, (z1 - z0 + 1.4) * k); W(x0, z0, x1, z1, '#69804a', { grass: true, grain: 6 }); };
  for (const x of [-48, 30]) for (const z of [-47, -23]) lawn(x, z + (z > -40 ? 4 : 0), x + 18, z + 18);
  lawn(-48, -133, -44, -117); lawn(-40, -133, 40, -118); lawn(-154, -133, -80, -120); lawn(-133, -47, -112, -37); lawn(-133, 37, -112, 47);
  // the square: rings of setts round the founder's column, two fountain basins
  const q = places.square;
  W(q.x - 39, q.z - 18, q.x + 39, q.z + 18, '#c4b9a2', { grid: 1.8, line: 'rgba(110,94,70,.2)' });
  for (let i = 1; i < 7; i++) { g.strokeStyle = i % 2 ? 'rgba(120,92,62,.35)' : 'rgba(244,236,214,.35)'; g.lineWidth = .9 * k; g.beginPath(); g.arc(X(q.x), X(q.z), (3 + i * 2.2) * k, 0, 7); g.stroke(); }
  for (const s of [-25, 25]) K.disc(c, q.x + s, q.z, 8.5, 8.5, '#8d8371');
  // the gardens: two parterres either side of a gravel walk
  const P = places.park;
  W(P.x - 42, P.z - 18, P.x + 42, P.z + 18, '#6f874c', { grass: true, grain: 7 });
  g.strokeStyle = '#cdbb93'; g.lineCap = 'round'; g.lineWidth = 3 * k; g.beginPath(); g.moveTo(X(P.x), X(P.z - 18)); g.lineTo(X(P.x), X(P.z + 22)); g.moveTo(X(P.x - 42), X(P.z)); g.lineTo(X(P.x + 42), X(P.z)); g.stroke(); g.beginPath(); g.ellipse(X(P.x), X(P.z), 17 * k, 12 * k, 0, 0, 7); g.stroke();
  K.disc(c, P.x, P.z, 7, 7, '#cdbb93');
  for (const s of [-1, 1]) for (const t of [-1, 1]) for (let i = 0; i < 90; i++) dab(g, P.x + s * 28 + (r() - .5) * 17, P.z + t * 9 + (r() - .5) * 8, .35 + r() * .5, .35 + r() * .4, 0, ['#a8434c', '#d7a03f', '#7d5a8c', '#e4dccb', '#c46a3c'][(i % 5 + (s > 0 ? 2 : 0)) % 5]);
  // the river and its embankment
  W(-HALF, 141.5, HALF, RIVER[0] - 2.2, '#bdb29c', { grid: 2 });
  K.water(c, -HALF, RIVER[0], HALF, RIVER[1], '#2c4655', '#3d5a62', '#d3c9b2');
  W(-HALF, RIVER[1] + 2.2, HALF, HALF, '#8d877a', {});
}

function trees(add, r) {
  const row = (x0, z0, x1, z1, step, s) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / step)); for (let i = 0; i <= n; i++) add(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, s); };
  for (const q of [-57, 57]) for (const s of [-8.6, 8.6]) for (const [a, b] of [[-168, -68], [-46, 46], [68, 168]]) { row(a, q + s, b, q + s, 7.2, .8); if (a < 100 || s < 0) row(q + s, a, q + s, Math.min(b, 138), 7.2, .8); } // avenues
  row(-168, 140, 168, 140, 8, .75);
  row(-46, -141.5, 46, -141.5, 9, .55); row(-46, 1, -46, 30, 7, .7); row(46, 1, 46, 30, 7, .7);
  const P = places.park; for (const t of [-17, 17]) row(P.x - 40, P.z + t, P.x + 40, P.z + t, 6.5, .75); for (const s of [-40, 40]) row(P.x + s, P.z - 12, P.x + s, P.z + 12, 6, .75);
  for (let i = 0; i < 30; i++) add(-170 + r() * 104, -50 + r() * 100, .6 + r() * .3);
  for (let i = 0; i < 40; i++) add(-168 + r() * 336, 171 - r() * 1.5, .7);
  const q = places.square;
  return t => !(Math.abs(t.x - q.x) < 40 && Math.abs(t.z - q.z) < 19 && Math.abs(t.x) < 44) && !(t.z > RIVER[0] - 4 && t.z < RIVER[1] + 2) && !(Math.abs(t.x - places.pitch.x) < 31 && Math.abs(t.z - places.pitch.z) < 18) && !(Math.abs(t.x - places.yard.x) < 36 && Math.abs(t.z - places.yard.z) < 15) && !(Math.hypot(t.x - places.play.x, t.z - places.play.z) < 13);
}

// ---- roofs
function terrace(G, b) { // cornices, a mansard with dormers and chimneys, porticos, iron railings
  const F = K.frame(b), T = b.h, fh = (T - .6) / b.floors, r = mulberry(b.idx + 40), D = F.D, L = F.L;
  for (const y of [fh - .1, T - .55]) { for (const s of [-1, 1]) { F.bx(G, 0, y, s * (D / 2 + .2), L + .9, y > fh ? .7 : .35, .45, TRIM); F.bx(G, s * (L / 2 + .2), y, 0, .45, y > fh ? .7 : .35, D + .9, TRIM); } }
  K.frustum(G, b.x, T + .1, b.z, b.w, b.d, 2.9, 1.9, SLATE, '#5d6074');
  for (let u = -L / 2 + 5.2; u < L / 2 - 3; u += 10.4) for (const s of [-1, 1]) { F.bx(G, u, T + .7, s * (D / 2 - .9), 1.8, 1.5, 1.4, TRIM); F.bx(G, u, T + 2.2, s * (D / 2 - .9), 2.1, .3, 1.7, LEAD); F.bx(G, u, T + .9, s * (D / 2 - .18), 1, 1.1, .1, '#2b3140'); }
  for (let u = -L / 2 + .7; u < L / 2; u += 20.6) { F.bx(G, u, T, 0, 1.4, 4.6, D - 3, '#c3a88a'); for (const v of [-3, -1, 1, 3]) { const [x, z] = F.at(u, v); K.cyl(G, x, T + 4.6, z, .3, .7, '#9a5a44', 5); } }
  for (const u of K.doorsOf(b)) {
    F.bx(G, u, 0, D / 2 + .1, 2.6, 3.1, .25, TRIM); F.bx(G, u, 0, D / 2 + .24, 1.4, 2.6, .12, ['#2f4b63', '#7a2f34', '#2f4a3a', '#1f2430'][Math.floor(r() * 4)]);
    for (const s of [-1.5, 1.5]) { const [x, z] = F.at(u + s, D / 2 + 1.1); K.cyl(G, x, 0, z, .24, 2.9, TRIM, 7); }
    F.bx(G, u, 2.9, D / 2 + .7, 3.8, .45, 1.7, TRIM); F.bx(G, u, 3.35, D / 2 + .1, 3.8, .9, .15, IRON);
    for (const s of [-1, 1]) { F.bx(G, u + s * 6, .9, D / 2 + 1.7, 6.6, .08, .08, IRON); for (let i = 0; i < 9; i++) F.bx(G, u + s * (2.8 + i * .8), 0, D / 2 + 1.7, .08, 1, .08, IRON); }
  }
  return G.geometry();
}
function parliament(G, b) {
  const T = b.h, { x, z, w, d } = b, front = z + d / 2;
  K.parapet(G, b, '#57535f', TRIM, 1.3);
  for (const s of [-1, 1]) { // end pavilions with little domes
    const px = x + s * (w / 2 - 5); G.box(px, T, z, 10, 3, d - 2, STONE); G.box(px, T + 3, z, 11, .6, d - 1, TRIM); K.dome(G, px, T + 3.6, z, 4.4, 3.6, LEAD, 10); G.box(px, T + 7, z, .3, 2, .3, GOLD);
    for (let i = 0; i < 4; i++) G.box(px - 3.3 + i * 2.2, T + .6, z + d / 2 - .9, 1, 1.7, .2, '#333a4a');
  }
  K.cyl(G, x, T - .5, z, 9.5, 2, STONE, 16); // the great drum and dome
  for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * 6.2832; K.cyl(G, x + Math.cos(a) * 8.4, T + 1.5, z + Math.sin(a) * 8.4, .42, 5.2, TRIM, 6); }
  K.cyl(G, x, T + 1.5, z, 7.2, 5.2, '#c9bfa8', 16); K.cyl(G, x, T + 6.7, z, 9.2, .9, TRIM, 16);
  K.dome(G, x, T + 7.6, z, 8.2, 8.6, LEAD, 16); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832; G.rod([x + Math.cos(a) * 8.25, T + 7.7, z + Math.sin(a) * 8.25], [x + Math.cos(a) * 5.8, T + 13.7, z + Math.sin(a) * 5.8], .18, .18, GOLD); }
  K.cyl(G, x, T + 16, z, 1.9, 2.8, TRIM, 8); K.dome(G, x, T + 18.8, z, 2.3, 1.9, GOLD, 8); G.rod([x, T + 20.6, z], [x, T + 24, z], .14, .05, GOLD);
  G.box(x, 0, front + 3.4, 30, .5, 6.6, '#c9bfa8'); G.box(x, .5, front + 2.8, 28, .4, 5, '#d9cfb8'); // steps and portico
  K.columns(G, x, front + 4, 24, 8, 8.2, TRIM, .6, .9); G.box(x, 9.1, front + 2.4, 27, 1.3, 5.2, TRIM);
  const P = [[x - 13.5, 10.4, front + 5], [x + 13.5, 10.4, front + 5], [x, 14.6, front + 5]]; G.quad(P[0], P[1], P[2], P[2], '#e6dcc4'); G.quad([x - 13.5, 10.4, front], [P[0][0], 10.4, front + 5], P[2], [x, 14.6, front], SLATE); G.quad([x + 13.5, 10.4, front + 5], [x + 13.5, 10.4, front], [x, 14.6, front], P[2], SLATE);
  G.box(x, .9, front + .15, 4, 4.6, .2, '#4a3428');
  for (const s of [-1, 1]) K.flag(G, x + s * 22, T + .5, z + d / 2 - 1, ['#7a2f4a', '#e9dfc4', '#7a2f4a'], 7);
  return G.geometry();
}
function civic(G, b, opts) { // flat stone roof, a row of columns under a pediment
  const T = b.h, front = b.z + b.d / 2, n = opts.n || 6, width = opts.w || b.w * .6;
  K.parapet(G, b, '#5b5763', TRIM, 1);
  K.columns(G, b.x, front + 1.3, width, n, opts.h || T - 3, TRIM, .48); G.box(b.x, opts.h || T - 3, front + .9, width + 2, 1, 2.2, TRIM);
  const y = (opts.h || T - 3) + 1; G.quad([b.x - width / 2 - 1, y, front + 2], [b.x + width / 2 + 1, y, front + 2], [b.x, y + 3, front + 2], [b.x, y + 3, front + 2], STONE);
  G.quad([b.x - width / 2 - 1, y, front], [b.x - width / 2 - 1, y, front + 2], [b.x, y + 3, front + 2], [b.x, y + 3, front], SLATE); G.quad([b.x + width / 2 + 1, y, front + 2], [b.x + width / 2 + 1, y, front], [b.x, y + 3, front], [b.x, y + 3, front + 2], SLATE);
  G.box(b.doorPts[0].x, 0, front + .08, 3, 3, .2, '#3a2c28');
  for (let i = 0; i < b.w * b.d / 260; i++) G.box(b.x + ((i * 37) % 100 / 100 - .5) * (b.w - 8), T - .5, b.z - b.d / 4 + (i % 2) * 3, 2.2, 1.2, 1.8, '#8d8890');
  if (opts.flag) K.flag(G, b.x + (opts.fx || 0), T + .2, b.z, opts.flag, 7);
  return G.geometry();
}
function trims(b, Geo) {
  const G = new Geo();
  if (b.flats) return terrace(G, b);
  if (b.type === 'hall') return parliament(G, b);
  if (b.type === 'office') { civic(G, b, { n: 10, w: 56, h: 11, flag: ['#7a2f4a', '#e9dfc4'] }); for (let x = -36; x <= 36; x += 12) K.cyl(G, b.x + x, b.h + .25, b.z + b.d / 2 - .2, .5, 1.2, TRIM, 6, TRIM, .15); return G.geometry(); }
  if (b.type === 'court') return civic(G, b, { n: 6, w: 24, h: 8 });
  if (b.id === 'emb1') return civic(G, b, { n: 4, w: 11, h: 7, flag: ['#2f5f8a', '#e9e2d0', '#d7a03f'], fx: -5 });
  if (b.id === 'emb2') return civic(G, b, { n: 4, w: 11, h: 7, flag: ['#3f7a5b', '#e9e2d0', '#b5433c'], fx: 5 });
  return null;
}

// ---- the street
function statue(G, x, z, h = 3, horse) {
  K.frustum(G, x, 0, z, 3, 3, .5, .3, '#b4aa96'); G.box(x, .5, z, 1.7, h, 1.7, STONE); G.box(x, h + .5, z, 2.1, .25, 2.1, TRIM);
  const c = '#4f7566', y = h + .75;
  if (horse) { G.box(x, y + .8, z, .9, .9, 2.3, c); for (const s of [-.3, .3]) for (const t of [-.8, .8]) G.box(x + s, y, z + t, .2, .85, .2, c); G.box(x, y + 1.5, z + 1.2, .45, 1, .55, c, 0, .7, .7, -.4); G.box(x, y + 1.7, z - .1, .6, 1.1, .45, c); G.box(x, y + 2.8, z - .1, .38, .42, .38, c); }
  else { G.box(x, y, z, .9, 1.3, .6, c, 0, .7); G.box(x, y + 1.2, z, .85, 1, .5, c, 0, .8); G.box(x, y + 2.2, z, .45, .5, .45, c); G.box(x + .55, y + 1.6, z, .2, 1.3, .2, c, 0, 1, 1, 0, -.8); }
}
function fountain(G, x, z, R) {
  K.cyl(G, x, 0, z, R, .55, TRIM, 18, TRIM); K.cyl(G, x, .5, z, R - .7, .1, '#4d7f8c', 18, '#5d93a0');
  K.cyl(G, x, .5, z, .9, 1.6, STONE, 8); K.cyl(G, x, 2.1, z, .5, .5, STONE, 10, '#6fa4ae', 2.1); K.cyl(G, x, 2.6, z, .35, 1, STONE, 8); K.cyl(G, x, 3.6, z, .2, .35, STONE, 10, '#6fa4ae', 1.1);
  G.rod([x, 3.9, z], [x, 5.6, z], .2, .04, '#d8eef0', 5);
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832, c = Math.cos(a), s = Math.sin(a); G.rod([x, 5.2, z], [x + c * 1.6, 4.4, z + s * 1.6], .06, .06, '#d3ebee'); G.rod([x + c * 1.6, 4.4, z + s * 1.6], [x + c * 2.7, .7, z + s * 2.7], .06, .03, '#d3ebee'); }
}
function furniture(Geo, lamps, r) {
  const G = new Geo(), q = places.square, P = places.park;
  K.lampPosts(G, lamps, 'ornate');
  // Assembly Square: the founder's column, two fountains, statues, flags along the front
  K.frustum(G, q.x, 0, q.z, 6.4, 6.4, 1, .8, '#b4aa96'); G.box(q.x, 1, q.z, 3, 2.6, 3, STONE); G.box(q.x, 3.6, q.z, 3.6, .4, 3.6, TRIM);
  K.cyl(G, q.x, 4, q.z, .9, 11, TRIM, 10, TRIM, .7); G.box(q.x, 15, q.z, 2, .5, 2, TRIM); G.box(q.x, 15.5, q.z, .7, 1.4, .5, GOLD); G.box(q.x, 16.9, q.z, .4, .45, .4, GOLD); for (const s of [-.8, .8]) G.box(q.x + s, 16.2, q.z, 1, .18, .3, GOLD, 0, 1, 1, 0, s * .6);
  for (const s of [-25, 25]) fountain(G, q.x + s, q.z, 8);
  for (const [x, z, horse] of [[-34, -3, 1], [34, -3, 1], [-12, 24, 0], [12, 24, 0]]) statue(G, q.x + x * 1.08, q.z + z, 2.4, horse);
  for (let x = -36; x <= 36; x += 12) if (x) K.flag(G, q.x + x, 0, q.z + 17, x % 24 ? ['#7a2f4a', '#e9dfc4', '#7a2f4a'] : ['#2f4b7a', '#e9dfc4'], 8);
  for (let i = -5; i <= 5; i++) if (Math.abs(i) > 1) { G.box(q.x + i * 6, 0, q.z - 17.4, .5, .8, .5, IRON); K.bench(G, q.x + i * 6, q.z + 14.4, 3.14, '#5f6b4a', IRON); }
  // the gardens: a bandstand-sized fountain, hedges, urns, benches
  fountain(G, P.x, P.z, 5);
  for (const s of [-1, 1]) for (const t of [-1, 1]) { const x = P.x + s * 28, z = P.z + t * 9; for (const [dx, dz, w, d] of [[0, 4.8, 18, .7], [0, -4.8, 18, .7], [9.2, 0, .7, 9.6], [-9.2, 0, .7, 9.6]]) G.box(x + dx, 0, z + dz, w, .7, d, '#3f5a38'); for (const c of [-1, 1]) K.tree(G, x + c * 9.2, z + t * 4.8, 2.6, '#3d5c3a'); }
  for (const s of [-1, 1]) { statue(G, P.x + s * 14, P.z - 14, 1.8); for (let i = 0; i < 4; i++) K.bench(G, P.x + s * (6 + i * 9), P.z + 2.4, 3.14, '#5f6b4a', IRON); }
  // river: parapet walls, bridges' lamps, a barge and launches
  for (const z of [RIVER[0] - .6, RIVER[1] + .6]) for (let a = -HALF; a < HALF; a += 4) { if ([-57, 57].some(R => Math.abs(a + 2 - R) < 7.6)) continue; G.box(a + 2, 0, z, 4, .35, .5, '#c9bfa8'); G.box(a + .3, 0, z, .5, 1.1, .7, TRIM); G.box(a + 2, .8, z, 3.6, .14, .3, TRIM); }
  for (const R of [-57, 57]) for (const s of [-7.3, 7.3]) { G.box(R + s, 0, (RIVER[0] + RIVER[1]) / 2, .6, 1.1, RIVER[1] - RIVER[0] + 3, STONE); for (const z of [RIVER[0] - 1.5, RIVER[1] + 1.5]) { G.box(R + s, 0, z, 1.3, 2.2, 1.3, TRIM); K.cyl(G, R + s, 2.2, z, .5, .8, LEAD, 8, LEAD, .1); } }
  for (const [x, len, col] of [[-128, 16, '#7a2f34'], [-20, 11, '#e4ddcf'], [28, 22, '#3f5a4a'], [118, 12, '#35607a']]) { const z = 158 + (x % 7) * .5; K.frustum(G, x, .05, z, len, 3.6, 1, -.3, col, '#6d5a44'); G.box(x - len * .2, 1, z, len * .35, 1.2, 2.4, '#efe9dc'); G.box(x - len * .2, 2.2, z, len * .37, .2, 2.6, IRON); }
  // play, goals, bus stop, fences
  K.playground(G, places.play, '#2f5f5a', '#c9a24c'); K.goals(G, places.pitch); K.busStop(G, '#2f4a3a', '#8fa59a');
  K.fenceRect(G, places.play, .5, IRON, .9); K.fenceRect(G, places.yard, 1, IRON, 1.6); K.fenceRect(G, places.pitch, 2, '#4a4650', 1);
  // street clutter: post boxes, sentry boxes by the embassies and parliament, planters
  for (const [x, z] of [[-51, 6], [51, 6], [68, -10], [130, 36], [-68, -52], [20, 100]]) { K.cyl(G, x, 0, z, .45, 1.5, '#8a2c2c', 8); K.dome(G, x, 1.5, z, .52, .3, '#2c2a31', 8); }
  for (const [x, z] of [[-107, -16], [-107, 28], [-8, -15], [8, -15]]) { G.box(x, 0, z, 1.2, 2.6, 1.1, '#2f4a3a'); G.box(x, 2.6, z, 1.5, .3, 1.4, TRIM); G.box(x, .1, z + .56, .7, 2.1, .06, '#14161c'); }
  for (let x = 72; x < 168; x += 9) for (const z of [-17, 29.6]) if (!buildings.some(b => Math.abs(x - b.doorPts[0].x) < 3 && Math.abs(z - b.z) < b.d)) { G.box(x, 0, z, 1.6, .7, .9, STONE); G.box(x, .7, z, 1.4, .5, .7, '#44603c'); }
  return G.geometry();
}
function signs(sg) {
  sg('shop', 'REGENT ARCADE', '#2f4a3a', '#efe2bc', 18, 6.4, .3); sg('cafe', 'THE GILDED CUP', '#4a2f3a', '#efd9a0', 9, 4.4, .25); sg('pub', 'THE SPEAKER’S ARMS', '#2a2430', '#ecc988', 10, 4.4, .25);
  sg('cinema', 'THE MAJESTIC', '#4a1f2c', '#ffd98a', 20, 8, .3); sg('clinic', 'CLINIC', '#e6e2da', '#b5433c', 8, 4, .25, -9); sg('police', 'CAPITOL POLICE', '#22345e', '#eef0f6', 10, 5.6, .25, -8);
  sg('school', 'ALDERMERE ACADEMY', '#e6dcc4', '#3f2f28', 16, 8.6, .25); sg('works', 'STATE PRINTING WORKS', '#2f2b33', '#efe9dc', 20, 6.6, .25);
}
function far(box, r) {
  K.farBlocks(box, r, 170, () => true, (x, z) => {
    const ax = r() > .5, L = 22 + r() * 40, h = 14 + r() * 7, c = ['#cfc4ac', '#bfb29a', '#d8cdb6', '#b7a48c'][Math.floor(r() * 4)];
    box(x, 0, z, ax ? L : 13, h, ax ? 13 : L, c); box(x, h, z, ax ? L : 13, 3.2, ax ? 13 : L, '#525870', 0, ax ? .96 : .7, ax ? .7 : .96);
    if (r() > .9) { box(x, h + 3, z, 9, 8, 9, c); box(x, h + 11, z, 9.6, 6, 9.6, '#7f98a0', 0, .15); } if (r() > .93) box(x, h, z, 3, 34, 3, c, 0, .7);
  });
}
export default { walls: { stone: stoneWall }, ground, trees, trims, furniture, signs, far };
