// How Brask is drawn: soot on red brick, sawtooth sheds and chimneys, rail sidings with wagons, gasholders, allotments, the canal.
import { places, buildings, HALF } from '../world.js';
import * as K from './kit.js';

const BRICK = '#94533f', DARK = '#6d3d31', SLATE = '#3f3d49', IRON = '#3a3740', RUST = '#8a5a3a', CREAM = '#d8cfbd', GREEN = '#4f6a4a';
const CANAL = [148, 161]; // z of the two banks
const RAILS = [-166, -158, -150]; // z of the three sidings

function ground(c) {
  const { g, gg, k, X, r, dab } = c, W = (x0, z0, x1, z1, col, o) => K.area(c, x0, z0, x1, z1, col, o);
  W(-172, -51.5, -62.5, 51.5, '#716861', {}); W(-51.5, -51.5, 51.5, 51.5, '#746a62', {});
  W(62.5, -51.5, 172, 51.5, '#6f6a66', { grid: 3 }); W(-172, -92, 172, -62.5, '#6c6764', {});
  W(-51.5, -135, 51.5, -92, '#736a63', {}); W(62.5, -144, 172, -92, '#5f5b59', { grid: 4 });
  W(62.5, 62.5, 172, 101, '#77706a', {});
  // cobbled backs between the rows
  g.fillStyle = 'rgba(40,34,32,.3)'; for (const x0 of [-160, -45]) for (const z of [-25, -3, 19, 41]) for (let a = x0; a < x0 + 90; a += 1) for (let b = -2; b < 2; b += 1) if (r() > .5) g.fillRect(X(a), X(z + b), .8 * k, .8 * k);
  // ballast and sleepers under the sidings, cinders round them
  W(-HALF, -HALF, -62.5, -144, '#5a514a', {}); W(-51.5, -HALF, 51.5, -144, '#5a514a', {}); W(62.5, -HALF, HALF, -144, '#5a514a', {});
  for (const z of RAILS) { g.fillStyle = '#6e645b'; g.fillRect(0, X(z - 2.2), X(HALF * 2), 4.4 * k); g.fillStyle = '#3f332b'; for (let x = -HALF; x < HALF; x += 1.3) g.fillRect(X(x), X(z - 1.5), .5 * k, 3 * k); for (let i = 0; i < 700; i++) dab(g, -HALF + r() * HALF * 2, z + (r() - .5) * 5, .08 + r() * .2, .08 + r() * .16, r() * 3, r() > .5 ? 'rgba(20,16,14,.4)' : 'rgba(190,170,150,.25)'); }
  // the gasworks yard
  for (const x of [-150, -116]) K.disc(c, x, -120, 17, 17, '#57514e');
  // allotments: little plots of turned earth and green rows
  W(-50, 110, 16, 140, '#80715a', { grass: true });
  for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) { const x = -48 + i * 12.8, z = 112 + j * 14; if (z < 106) continue; W(x, z, x + 11, z + 12, ['#6b4a35', '#5f4330', '#745238'][(i + j) % 3], {}); for (let q = 1; q < 11; q += 2.2) { g.fillStyle = ['#5d7a3a', '#6f8a40', '#4f6a44', '#7d7a3a'][(i + q | 0) % 4]; if ((i + j + (q | 0)) % 4) for (let v = 1; v < 11.5; v += 1.3) g.fillRect(X(x + q), X(z + v), .9 * k, .8 * k); } }
  // the Rec, worn grass with a cinder path
  const P = places.park; W(P.x - 42, P.z - 15, P.x + 42, P.z + 15, '#6f7648', { grass: true, grain: 8 });
  g.strokeStyle = '#8d8272'; g.lineWidth = 2.6 * k; g.lineCap = 'round'; g.beginPath(); g.moveTo(X(P.x - 42), X(P.z - 12)); g.quadraticCurveTo(X(P.x), X(P.z + 18), X(P.x + 42), X(P.z - 12)); g.stroke();
  const q = places.square; W(q.x - 20, q.z - 15, q.x + 20, q.z + 15, '#8a6a5c', { grid: 1.5, line: 'rgba(40,26,22,.3)' });
  // canal and towpath
  W(-HALF, 141, HALF, CANAL[0] - 2.2, '#8b7d6c', {});
  K.water(c, -HALF, CANAL[0], HALF, CANAL[1], '#26332f', '#3a473c', '#8a7a6e');
  // soot and oil over everything paved
  for (let i = 0; i < 2600; i++) dab(g, -HALF + r() * HALF * 2, -HALF + r() * HALF * 2, .6 + r() * 4, .4 + r() * 2.4, r() * 3, `rgba(20,16,18,${.05 + r() * .09})`);
}

function trees(add, r) {
  for (const q of [-57, 57]) for (let p = -130; p < 140; p += 19) { if (Math.abs(Math.abs(p) - 57) < 10 || r() > .7) continue; add(p, q - 8.6, .55 + r() * .3); add(q + 8.6, p, .55 + r() * .3); }
  for (let i = 0; i < 80; i++) add(-44 + r() * 84, 66 + r() * 32, .7 + r() * .4);
  for (let i = 0; i < 60; i++) add(-170 + r() * 340, 171 - r() * 8, .7 + r() * .4);
  for (let i = 0; i < 16; i++) add(-168 + r() * 100, -100 + r() * 8, .6);
  const P = places.pitch, Y = places.yard;
  return t => !(Math.abs(t.x - P.x) < 31 && Math.abs(t.z - P.z) < 19) && !(Math.abs(t.x - Y.x) < 36 && Math.abs(t.z - Y.z) < 16) && !(Math.abs(t.x - places.play.x) < 13 && Math.abs(t.z - places.play.z) < 11) && !(t.z > CANAL[0] - 3 && t.z < CANAL[1] + 2) && !(t.z < -144);
}

// ---- buildings
function brickRow(G, b) { // a long slate roof, stacks and pots, doorsteps, low front walls, a back yard line of washing
  const F = K.frame(b), T = b.h, r = (i, n) => Math.floor(((b.idx * 31 + i * 17) % 101) / 101 * n);
  K.gable(G, b.x, T - .5, b.z, b.w + .8, b.d + 1, 3.2, SLATE, BRICK);
  G.box(b.x, T + 2.6, b.z, b.w + .9, .3, .5, '#8a4a38');
  for (let u = -F.L / 2 + 5.2; u < F.L / 2 - 2; u += 10.4) { F.bx(G, u, T, -.4, 2.4, 4.6, 1.3, DARK); F.bx(G, u, T + 4.6, -.4, 2.7, .25, 1.6, CREAM); for (const s of [-.8, 0, .8]) { const [x, z] = F.at(u + s, -.4); K.cyl(G, x, T + 4.85, z, .22, .75, '#b0664a', 5); } }
  for (let y of [(T - .6) / b.floors, T - .75]) F.bx(G, 0, y, F.D / 2 + .08, F.L + .2, .28, .2, CREAM);
  for (const [i, u] of K.doorsOf(b).entries()) {
    F.bx(G, u, 0, F.D / 2 + .1, 1.9, 3, .2, CREAM); F.bx(G, u, 0, F.D / 2 + .22, 1.3, 2.6, .1, ['#2f4b63', '#7a2f34', '#3f5a4a', '#2b2730'][r(i, 4)]); F.bx(G, u, 0, F.D / 2 + .9, 2.2, .18, 1.2, '#8d877f');
    for (const s of [-1, 1]) { F.bx(G, u + s * 5.6, 0, F.D / 2 + 2, 7, .8, .3, DARK); F.bx(G, u + s * 5.6, .8, F.D / 2 + 2, 7.1, .12, .4, CREAM); F.bx(G, u + s * 9.1, 0, F.D / 2 + 1, .3, .8, 2.3, DARK); }
    F.bx(G, u + 5, 0, F.D / 2 + 1.1, .7, 1, .7, ['#4a5a48', '#55505a', '#7a4a3a'][r(i + 2, 3)]);
  }
  for (let i = 0; i < 12; i++) F.bx(G, -30 + i * 5.6 + r(i, 3), 1.3 + (i % 3) * .1, -F.D / 2 - 1.4, .9, .8, .05, ['#e6dfd2', '#b5533f', '#4d6b8a', '#d7b25a'][r(i, 4)]);
  F.bx(G, 0, 2.1, -F.D / 2 - 1.4, 70, .05, .05, IRON); for (let u = -35; u <= 35; u += 14) F.bx(G, u, 0, -F.D / 2 - 1.4, .12, 2.2, .12, IRON);
  return G.geometry();
}
const STACKS = [[-34, 34], [-14, 30], [8, 38], [34, 28]]; // [x from the works' middle, height]
function engineWorks(G, b) {
  const T = b.h, { x, z, w, d } = b, front = z + d / 2;
  K.parapet(G, b, '#4a4550', DARK, 1);
  for (let i = 0; i < 8; i++) { const a = x - w / 2 + 3 + i * 10.6, z0 = z - d / 2 + 9, z1 = front - 2;
    G.quad([a, T - .4, z1], [a + 9.6, T + 3.6, z1], [a + 9.6, T + 3.6, z0], [a, T - .4, z0], '#4f4b58'); G.quad([a + 9.6, T - .4, z1], [a + 9.6, T - .4, z0], [a + 9.6, T + 3.6, z0], [a + 9.6, T + 3.6, z1], '#8fa3a8');
    G.quad([a, T - .4, z1], [a + 9.6, T - .4, z1], [a + 9.6, T + 3.6, z1], [a + 9.6, T + 3.6, z1], BRICK); G.quad([a + 9.6, T - .4, z0], [a, T - .4, z0], [a + 9.6, T + 3.6, z0], [a + 9.6, T + 3.6, z0], BRICK); }
  for (const [dx, h] of STACKS) { const sx = x + dx, sz = z - d / 2 + 4; K.cyl(G, sx, T - .5, sz, 2.4, h - T, BRICK, 10, IRON, 1.6); for (const y of [h - 1.6, h - 6]) K.cyl(G, sx, y, sz, 1.95, .8, CREAM, 10, CREAM, 1.9); K.cyl(G, sx, h - .5, sz, 1.95, .9, IRON, 10); }
  for (let i = -3; i <= 3; i++) { const u = x + i * 12.4; G.box(u, 0, front + .1, 5, 5.4, .3, IRON); G.box(u, 5.4, front + .2, 5.8, .5, .5, CREAM); for (let q = 1; q < 5; q++) G.box(u - 2.5 + q, 0, front + .28, .12, 5.3, .08, '#55505a'); }
  G.rod([x - w / 2 - 1, 8, front - 6], [x - w / 2 - 1, 8, z - d / 2 - 5], .7, .7, RUST, 6); G.rod([x - w / 2 - 1, 8, z - d / 2 - 5], [x - w / 2 - 1, 0, z - d / 2 - 5], .7, .7, RUST, 6);
  return G.geometry();
}
function trims(b, Geo) {
  const G = new Geo(), T = b.h, front = b.z + b.d / 2;
  if (b.flats) return brickRow(G, b);
  if (b.type === 'works') return engineWorks(G, b);
  if (b.type === 'hall') { K.parapet(G, b, '#4a4550', CREAM, 1.2); G.quad([b.x - 9, T + .6, front + .1], [b.x + 9, T + .6, front + .1], [b.x, T + 5, front + .1], [b.x, T + 5, front + .1], BRICK); G.box(b.x, T + 1.4, front + .2, 2.6, 2.2, .1, '#efe8d8'); K.columns(G, b.x, front + 1.2, 12, 4, 4.4, CREAM, .35); G.box(b.x, 4.4, front + .8, 14, .6, 2, CREAM); K.flag(G, b.x + 12, T, b.z, ['#a0392f', '#a0392f', '#d7a03f'], 6); return G.geometry(); }
  return null;
}

// ---- the yards
function wheels(G, x, z, len) { for (const u of [-len / 2 + 1, -len / 2 + 2.3, len / 2 - 2.3, len / 2 - 1]) for (const s of [-.9, .9]) G.rod([x + u, .55, z + s - .12], [x + u, .55, z + s + .12], .5, .5, '#1f1d24', 8); G.box(x, .75, z, len, .35, 2.2, '#2b2830'); for (const s of [-1, 1]) G.box(x + s * (len / 2 + .3), .75, z, .5, .3, 1.6, IRON); }
function wagon(G, x, z, kind, col) {
  wheels(G, x, z, 9);
  if (kind === 0) { for (const s of [-1.15, 1.15]) G.box(x, 1.1, z + s, 8.6, 1.7, .18, col); for (const s of [-4.3, 4.3]) G.box(x + s, 1.1, z, .18, 1.7, 2.3, col); G.box(x, 1.1, z, 8.4, 1, 2.1, '#1c1a20'); for (let i = -3; i <= 3; i += 2) G.box(x + i, 2, z, 2, 1.3, 1.9, '#1c1a20', i * .2, .2); }
  else if (kind === 1) { G.rod([x - 3.8, 2.3, z], [x + 3.8, 2.3, z], 1.25, 1.25, col, 10); for (const s of [-3.8, 3.8]) G.box(x + s, 1.15, z, .4, 2.3, 2.2, col); K.cyl(G, x, 3.4, z, .5, .5, IRON, 8); }
  else { G.box(x, 1.1, z, 8.6, 2.4, 2.4, col); G.box(x, 3.5, z, 8.8, .3, 2.6, '#55505a', 0, 1, .6); for (let i = -3.6; i < 4; i += 1.2) G.box(x + i, 1.2, z + 1.23, .15, 2.2, .08, IRON); }
}
function loco(G, x, z) { wheels(G, x, z, 10); G.box(x + 1.4, 1.1, z, 6.4, 1.9, 2.2, '#d7a03f'); G.box(x - 3, 1.1, z, 2.8, 3, 2.4, '#d7a03f'); G.box(x - 3, 3, z, 2.9, .9, 2.5, '#2a3040'); G.box(x - 3, 4.1, z, 3.2, .25, 2.7, IRON); K.cyl(G, x + 3, 3, z, .35, 1.2, IRON, 7); for (let i = -1; i < 4; i += .7) G.box(x + i + 1, 1.5, z + 1.12, .3, 1.2, .05, IRON); }
function gasholder(G, x, z, R, fill) {
  K.cyl(G, x, 0, z, R, fill, '#4f6660', 20, '#5d766e'); for (let y = 2.5; y < fill; y += 2.8) K.cyl(G, x, y, z, R + .15, .2, '#3f524e', 20);
  K.dome(G, x, fill, z, R, 2.2, '#5d766e', 20);
  const H = 22, N = 12, p = (i, y) => { const a = i / N * 6.2832; return [x + Math.cos(a) * (R + 1.2), y, z + Math.sin(a) * (R + 1.2)]; };
  for (let i = 0; i < N; i++) { G.rod(p(i, 0), p(i, H), .28, .22, '#8a5248', 4); for (const y of [H * .5, H]) G.rod(p(i, y), p(i + 1, y), .14, .14, '#8a5248'); G.rod(p(i, H * .5), p(i + 1, H), .07, .07, '#8a5248'); G.rod(p(i + 1, H * .5), p(i, H), .07, .07, '#8a5248'); }
}
function shed(G, x, z, col, r) { G.box(x, 0, z, 2.6, 2, 2.2, col); K.gable(G, x, 2, z, 3, 2.6, .8, '#4a4650', col); G.box(x - .5, 0, z + 1.12, .8, 1.6, .06, '#3f3028'); G.box(x + 1.7, 0, z + .5, .9, 1, .9, '#35607a', r()); }
function furniture(Geo, lamps, r) {
  const G = new Geo(), q = places.square, P = places.park;
  K.lampPosts(G, lamps, 'works');
  // sidings: rails, wagons, the shunter, buffers, a gantry crane
  for (const z of RAILS) for (const s of [-.9, .9]) G.box(0, .04, z + s, HALF * 2, .16, .14, '#9a9298');
  let n = 0; for (const z of RAILS) for (let x = -162 + (n % 3) * 7; x < 164; x += 10.2) { n++; if (Math.abs(Math.abs(x) - 57) < 12 || r() > .62) continue; wagon(G, x, z, n % 5 === 0 ? 1 : n % 3 === 0 ? 2 : 0, ['#6d3d31', '#4f5a4a', '#8a5a3a', '#55535e', '#3f4f66'][n % 5]); }
  loco(G, 26, -166); loco(G, -84, -150);
  for (const z of RAILS) { G.box(-169, .3, z, 1, 1.2, 2.4, '#a0392f'); }
  for (const x of [98, 128]) for (const z of [-170, -146]) { G.box(x, 0, z, 1, 11, 1, '#d7a03f'); } for (const x of [98, 128]) G.box(x, 11, -158, 1.2, 1, 26, '#d7a03f'); G.box(113, 11.4, -158, 31, 1.3, 1.4, '#d7a03f'); G.box(108, 10, -158, 2.4, 1.4, 2.4, IRON); G.rod([108, 10, -158], [108, 5, -158], .06, .06, IRON); G.box(108, 3.6, -158, 3.4, 1.4, 2, RUST);
  // signal posts and a signal box
  for (const [x, z] of [[-45, -154], [45, -162], [160, -154]]) { G.rod([x, 0, z], [x, 7, z], .14, .1, CREAM, 4); G.box(x, 6.4, z, .5, 1.4, .5, IRON); G.box(x, 7.2, z + .28, .22, .22, .06, '#d8402f'); G.box(x, 6.7, z + .28, .22, .22, .06, '#5fbf6a'); }
  G.box(-38, 0, -144, 5, 3, 4, BRICK); G.box(-38, 3, -144, 5.6, 2.2, 4.6, '#2a3040'); K.gable(G, -38, 5.2, -144, 6.4, 5.2, 1.6, SLATE, CREAM);
  gasholder(G, -150, -120, 13.5, 15); gasholder(G, -116, -120, 13.5, 7);
  for (const [a, b] of [[[-133, 1, -108], [-70, 1, -108]], [[-70, 1, -108], [-70, 1, -96]]]) G.rod(a, b, .6, .6, RUST, 6);
  // allotments: sheds, bean poles, water butts, a greenhouse
  for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) { const x = -48 + i * 12.8, z = 112 + j * 14; shed(G, x + 2, z + 2, ['#7a6248', '#4f6a4a', '#6f4a3a', '#55606a'][(i + j) % 4], r); for (let q = 0; q < 5; q++) { const a = x + 6 + q; G.rod([a - .4, 0, z + 8], [a, 2.2, z + 9], .05, .05, '#8a6a48'); G.rod([a + .4, 0, z + 10], [a, 2.2, z + 9], .05, .05, '#8a6a48'); G.box(a, .8, z + 9, .5, 1, .8, '#4f6a3a', 0, .5); } for (let q = 0; q < 8; q++) G.box(x + 1.5 + r() * 8, 0, z + 4 + r() * 7, .6, .4, .6, ['#6f8a50', '#8aa05a', '#7a6a8a'][q % 3], r()); }
  G.box(8, 0, 123, 4, 1.8, 3, '#b9d0d0'); K.gable(G, 8, 1.8, 123, 4.2, 3.4, 1, '#c8dcdc', '#b9d0d0'); for (let i = -2; i <= 2; i += 1) G.box(8 + i, 0, 124.55, .1, 1.8, .06, '#efeae0');
  // canal: coping, narrowboats, a lock, iron bridges
  for (const z of [CANAL[0] - .5, CANAL[1] + .5]) for (let a = -HALF; a < HALF; a += 6) { if ([-57, 57].some(R => Math.abs(a + 3 - R) < 9)) continue; G.box(a + 3, 0, z, 6, .3, .6, '#8d8278'); G.box(a + 1, .3, z, .3, .5, .3, IRON); }
  for (const [x, col] of [[-148, '#2f4a3a'], [-112, '#7a2f34'], [-18, '#22303f'], [22, '#8a5a2a'], [104, '#2f4a3a'], [140, '#7a2f34']]) { const z = 151.5 + (Math.abs(x) % 5); K.frustum(G, x, .02, z, 17, 2.6, .9, -.2, col, '#3a3038'); G.box(x - 1, .9, z, 11, 1.1, 2, col); G.box(x - 1, 2, z, 11.2, .2, 2.2, CREAM); for (let i = -4; i <= 4; i += 2) G.box(x - 1 + i, 1.3, z + 1.02, .7, .45, .05, '#efd9a0'); K.cyl(G, x + 3, 2.2, z, .18, .8, IRON, 6); }
  for (const s of [-1, 1]) { G.box(70 + s * .8, 0, (CANAL[0] + CANAL[1]) / 2, .6, 1.4, CANAL[1] - CANAL[0], '#2b2830', s * .12); G.box(70 + s * 3, 1.2, CANAL[0] - 1, 6, .35, .5, CREAM, s * .5); }
  for (const R of [-57, 57]) for (const s of [-7.3, 7.3]) { const mid = (CANAL[0] + CANAL[1]) / 2, half = (CANAL[1] - CANAL[0]) / 2 + 2; G.box(R + s, 0, mid, .4, .35, half * 2, IRON); G.box(R + s, 2, mid, .3, .3, half, IRON); for (let z = -half; z <= half; z += 3.4) G.box(R + s, 0, mid + z, .25, 2.2 - Math.abs(z) * .1, .25, IRON); }
  // coal heaps, skips, pallets by the works
  for (const [x, z, R] of [[64, -135, 4], [68, -108, 3], [166, -136, 5], [164, -106, 3.4]]) K.cyl(G, x, 0, z, R, R * .6, '#201d24', 9, '#2b2830', .2);
  // the Rec, the square's statue of a hammerman, benches and bollards
  for (let i = 0; i < 6; i++) K.bench(G, P.x - 30 + i * 12, P.z + (i % 2 ? 6 : 10), 3.14 + (i % 3 - 1) * .2);
  G.box(q.x, 0, q.z, 3.4, 1.4, 3.4, '#6f6660'); G.box(q.x, 1.4, q.z, 1, 2.2, .7, '#4e6b5f'); G.box(q.x, 3.6, q.z, .55, .6, .55, '#4e6b5f'); G.rod([q.x + .5, 3, q.z], [q.x + 1.6, 4.8, q.z], .14, .14, '#4e6b5f'); G.box(q.x + 1.7, 4.6, q.z, .9, .5, .5, '#4e6b5f');
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832 + .5; K.bench(G, q.x + Math.cos(a) * 9, q.z + Math.sin(a) * 9, -a - 1.5708); }
  for (let x = q.x - 18; x <= q.x + 18; x += 4.5) G.box(x, 0, q.z + 14.4, .4, .9, .4, IRON);
  K.playground(G, places.play, '#a0392f', '#3f6a7a'); K.goals(G, places.pitch); K.busStop(G, '#5a2f28', '#8a8f96');
  K.fenceRect(G, places.yard, .8, IRON, 1.8); K.fenceRect(G, places.pitch, 1.6, IRON, 1.1); K.fenceRect(G, places.play, .6, '#a0392f', .9);
  // works fence and post boxes
  K.fence(G, 62.5, -99, 62.5, -143, IRON, 2.4); K.fence(G, 169, -99, 169, -143, IRON, 2.4);
  for (const [x, z] of [[-68, 46], [48, 46], [68, -10]]) { K.cyl(G, x, 0, z, .42, 1.4, '#8a2c2c', 8); K.dome(G, x, 1.4, z, .48, .3, IRON, 8); }
  return G.geometry();
}
function signs(sg) {
  sg('works', 'BRASK ENGINE WORKS', '#2b2830', '#e9dcc0', 30, 8.6, .5); sg('shop', 'BRASK CO-OPERATIVE', '#5a2f28', '#f3ead6', 19, 5.4, .3); sg('cafe', 'THE NIGHT OWL', '#22303f', '#ffd98a', 9, 4.2, .25); sg('pub', 'THE SHUNTERS’ ARMS', '#2f4a3a', '#ecc988', 11, 4.2, .25);
  sg('cinema', 'THE GAIETY', '#3a1f2c', '#ffd98a', 18, 8, .3); sg('clinic', 'HEALTH CENTRE', '#e6e2da', '#b5433c', 9, 4.6, .25, -8); sg('police', 'POLICE', '#2c4a86', '#eef0f6', 7, 4.4, .25, -8);
  sg('school', 'BRASK SCHOOL', '#d9c79c', '#4a3a30', 13, 6.5, .25); sg('hall', 'WORKERS’ INSTITUTE', '#d8cfbd', '#4a2f28', 14, 6, 2.1); sg('office', 'RAILWAY HOUSE', '#2b2830', '#e9dcc0', 14, 6.6, .25);
}
function far(box, r) {
  K.farBlocks(box, r, 150, () => true, (x, z) => { const h = 6 + r() * 8, L = 24 + r() * 36, c = ['#7d554a', '#6f625e', '#8a6a5c'][Math.floor(r() * 3)]; box(x, 0, z, L, h, 14, c); box(x, h, z, L, 2.6, 14.6, '#4a4650', 0, 1, .1); if (r() > .7) { box(x + L * .3, 0, z, 3.6, 26 + r() * 20, 3.6, '#80503f', 0, .65); } });
  for (const [x, z] of [[-290, -250], [-235, -280], [-175, -300], [300, -230], [330, -150]]) { // cooling towers
    box(x, 0, z, 40, 16, 40, '#a7a19e', .8, .72); box(x, 16, z, 29, 14, 29, '#aba5a2', .8, .84); box(x, 30, z, 24.4, 12, 24.4, '#afa9a6', .8, 1.14); box(x, 42, z, 27.8, 1, 27.8, '#8d8784', .8);
    for (let i = 0; i < 3; i++) box(x + 6 + i * 10, 45 + i * 9, z, 20 + i * 8, 9 + i * 2, 18 + i * 6, '#cfcbce', i + .4, .7);
  }
}
export default { ground, trees, trims, furniture, signs, far, smoke: STACKS.map(([dx, h]) => [113 + dx, h + .5, -137]) };
