// How Vell is drawn: glass towers with crowns, the barrel-roofed market, roof gardens, clipped planting, sculpture and the monorail.
import { places, buildings, HALF } from '../world.js';
import * as K from './kit.js';
import aldermere from './aldermere.look.js';

const STEEL = '#c2ccd6', DARK = '#39434f', GLASS = '#5f93a8', PALE = '#e4e8ea', HEDGE = '#35543f', LIME = '#8fae4a', COPPER = '#c0855a';

const glassWall = (a, b, c, band, mullion) => rand => {
  return K.wallTile(rand, (g, r, T) => {
    const q = g.createLinearGradient(0, 0, T, T); q.addColorStop(0, a); q.addColorStop(.45, b); q.addColorStop(1, c); g.fillStyle = q; g.fillRect(0, 0, T, T);
    g.fillStyle = `rgba(${r() > .5 ? '255,255,255' : '10,30,50'},${r() * .16})`; g.fillRect(0, 0, T, T);
    K.glassPane(g, r, T * .24, T * .2, T * .52, T * .58); g.fillStyle = 'rgba(150,200,215,.3)'; g.fillRect(T * .24, T * .2, T * .52, T * .58);
    g.fillStyle = mullion; g.fillRect(0, 0, 5, T); g.fillRect(T - 5, 0, 5, T); g.fillStyle = band; g.fillRect(0, T * .84, T, T * .12); g.fillStyle = '#dbe2e6'; g.fillRect(0, T * .96, T, T * .04);
  });
};

function ground(c) {
  const { g, gg, k, X, r, dab } = c, W = (x0, z0, x1, z1, col, o) => K.area(c, x0, z0, x1, z1, col, o);
  W(-172, -172, -62.5, -62.5, '#8b9097', { grid: 4 }); W(-51.5, -172, 51.5, -62.5, '#8b9097', { grid: 4 }); W(62.5, -172, 172, -62.5, '#858a92', { grid: 4 });
  W(-172, -51.5, -62.5, 51.5, '#90959b', { grid: 4 }); W(-51.5, -51.5, 51.5, 51.5, '#a7abae', { grid: 2.6 }); W(62.5, -51.5, 172, 51.5, '#989a9b', { grid: 2 });
  W(-51.5, 62.5, 51.5, 102, '#9a9ea2', { grid: 3 }); W(62.5, 62.5, 172, 110, '#90949a', { grid: 3 });
  // lawns cut into the paving, with a steel edge
  const lawn = (x0, z0, x1, z1) => { g.fillStyle = '#d3d8da'; g.fillRect(X(x0 - .5), X(z0 - .5), (x1 - x0 + 1) * k, (z1 - z0 + 1) * k); W(x0, z0, x1, z1, '#58804a', { grass: true, grain: 8 }); };
  for (const x of [-158, -102]) { lawn(x, -160, x + 16, -142); lawn(x, -18, x + 16, 14); } for (const x of [-40, 24]) lawn(x, -160, x + 16, -142);
  // Exchange Plaza: black granite with pale bands running on the slant, a long reflecting pool
  const q = places.square;
  W(q.x - 40, q.z - 19, q.x + 40, q.z + 19, '#565c66', { grid: 3, line: 'rgba(20,22,30,.35)' });
  g.save(); g.beginPath(); g.rect(X(q.x - 40), X(q.z - 19), 80 * k, 38 * k); g.clip(); g.strokeStyle = 'rgba(214,220,226,.55)'; g.lineWidth = 1.1 * k; for (let i = -100; i < 100; i += 11) { g.beginPath(); g.moveTo(X(q.x + i), X(q.z - 19)); g.lineTo(X(q.x + i + 24), X(q.z + 19)); g.stroke(); } g.restore();
  W(q.x - 26, q.z - 5, q.x + 26, q.z + 5, '#c9cfd3', {}); K.disc(c, q.x, q.z, 1, 1, '#c9cfd3');
  g.fillStyle = '#2d5566'; g.fillRect(X(q.x - 24.5), X(q.z - 3.6), 49 * k, 7.2 * k);
  for (let i = 0; i < 90; i++) dab(g, q.x - 24 + r() * 48, q.z - 3 + r() * 6, .4 + r() * 2, .07 + r() * .12, 0, 'rgba(200,230,240,.35)');
  // Exchange Gardens: curving paths through clipped beds
  const P = places.park;
  W(P.x - 44, P.z - 20, P.x + 44, P.z + 20, '#4f7a47', { grass: true, grain: 8 });
  g.strokeStyle = '#d3d8d8'; g.lineCap = 'round'; g.lineWidth = 2.6 * k; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(X(P.x - 42), X(P.z + s * 16)); g.bezierCurveTo(X(P.x - 8), X(P.z - s * 24), X(P.x + 8), X(P.z + s * 24), X(P.x + 42), X(P.z - s * 16)); g.stroke(); }
  for (let i = 0; i < 16; i++) K.disc(c, P.x - 36 + (i % 8) * 10.4, P.z + (i < 8 ? -13 : 13), 2.8, 2.8, ['#8a5a78', '#c48a4a', '#7d8f9a'][i % 3], true);
  // the sports deck is artificial turf
  const F = places.pitch; W(F.x - 31, F.z - 18, F.x + 31, F.z + 18, '#2f6a6e', {}); W(F.x - 28, F.z - 16, F.x + 28, F.z + 16, '#3f8a58', {});
  W(-51.5, 141, 51.5, 172, '#8b9097', { grid: 4 });
}

function trees(add, r) {
  for (const q of [-57, 57]) for (let p = -165; p < 170; p += 13) { if (Math.abs(Math.abs(p) - 57) < 10) continue; add(p, q - 8.8, .55); if (q < 0) add(q - 8.8, p, .55); else add(q + 8.8, p, .55); }
  const grid = (x0, z0, nx, nz, s) => { for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) add(x0 + i * 6, z0 + j * 6, s); };
  grid(-48, 1, 2, 5, .5); grid(42, 1, 2, 5, .5); grid(-156, -158, 3, 3, .6); grid(-100, -158, 3, 3, .6); grid(-156, -15, 3, 5, .6);
  const P = places.park; for (let i = 0; i < 70; i++) add(P.x - 42 + r() * 84, P.z - 19 + r() * 38, .55 + r() * .4);
  const Y = places.yard, F = places.pitch;
  return t => !(Math.abs(t.x - F.x) < 33 && Math.abs(t.z - F.z) < 20) && !(Math.abs(t.x - Y.x) < 36 && Math.abs(t.z - Y.z) < 18) && !(Math.abs(t.x - places.play.x) < 13 && Math.abs(t.z - places.play.z) < 11) && !(Math.abs(t.x) < 28 && Math.abs(t.z - 14) < 8);
}

// ---- buildings
function shrubs(G, x, z, w, d, y) { // a roof garden: decking, planters and small trees
  G.box(x, y - .45, z, w, .12, d, '#9a7a58'); let i = 0;
  for (let a = x - w / 2 + 1.6; a < x + w / 2 - 1; a += 4.2) for (const b of [z - d / 2 + 1.4, z + d / 2 - 1.4]) { G.box(a, y - .4, b, 2.6, .7, 1.4, PALE); G.box(a, y + .3, b, 2.2, .6, 1.1, i % 3 ? HEDGE : LIME); if (i++ % 3 === 0) K.tree(G, a, b, 3, '#4f7a47', 'ball'); }
}
function tower(G, b) {
  const F = K.frame(b), T = b.h, fh = (T - .6) / b.floors, kind = b.idx % 4, { x, z, w, d } = b;
  K.parapet(G, b, '#4a525e', STEEL, 1.6);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) G.box(x + sx * (w / 2 + .12), 0, z + sz * (d / 2 + .12), .7, T + 1.6, .7, PALE); // corner fins
  for (let f = 4; f < b.floors; f += 4) { for (const s of [-1, 1]) { G.box(x, f * fh - .15, z + s * (d / 2 + .12), w + .3, .4, .3, PALE); G.box(x + s * (w / 2 + .12), f * fh - .15, z, .3, .4, d + .3, PALE); } }
  if (kind === 0) { K.frustum(G, x, T, z, w - 8, d - 6, 5, 0, GLASS, '#3f4a58'); G.box(x, T + 5, z, w - 7, .5, d - 5, STEEL); G.rod([x, T + 5, z], [x, T + 17, z], .3, .06, STEEL, 5); }
  else if (kind === 1) { shrubs(G, x, z, w - 3, d - 3, T); G.box(x - w / 2 + 6, T - .5, z, 7, 3.4, 8, DARK); }
  else if (kind === 2) { K.cyl(G, x, T - .5, z, d / 2 - 1.5, 1.4, DARK, 14, '#566270'); for (const [a, c, la, lc] of [[-2, 0, .8, 5], [2, 0, .8, 5], [0, 0, 3.4, .8]]) G.box(x + a, T + .92, z + c, la, .06, lc, '#f1e9d0'); for (const s of [-1, 1]) G.box(x + s * (w / 2 - 4), T - .5, z, 5, 2.6, 9, STEEL); }
  else { // a single sloping glass roof
    const L = x - w / 2, R = x + w / 2, F1 = z + d / 2, B = z - d / 2, y = T + .6, top = T + 7;
    G.quad([L, y, F1], [R, y, F1], [R, top, B], [L, top, B], GLASS); G.quad([R, y, B], [L, y, B], [L, top, B], [R, top, B], '#4a6472');
    G.quad([R, y, F1], [R, y, B], [R, top, B], [R, top, B], '#4a6472'); G.quad([L, y, B], [L, y, F1], [L, top, B], [L, top, B], '#4a6472');
  }
  for (const u of K.doorsOf(b)) { F.bx(G, u, 0, F.D / 2 + .08, 3.4, 3.4, .2, DARK); F.bx(G, u, 3.4, F.D / 2 + 1.1, 5, .22, 2.4, STEEL); for (const s of [-2.3, 2.3]) F.bx(G, u + s, 0, F.D / 2 + 2.1, .14, 3.4, .14, STEEL); }
  return G.geometry();
}
function market(G, b) { // a long glass barrel roof on iron ribs, stalls spilling out at the front
  const { x, z, w, d } = b, T = b.h, N = 10, p = (i, a) => { const g = i / N * 3.14159; return [a, T - .5 + Math.sin(g) * 8, z + Math.cos(g) * (d / 2 - .6)]; };
  for (let i = 0; i < N; i++) { G.quad(p(i, x - w / 2 + 1), p(i, x + w / 2 - 1), p(i + 1, x + w / 2 - 1), p(i + 1, x - w / 2 + 1), i % 2 ? '#86b4bd' : '#9cc4ca'); for (let a = x - w / 2 + 1; a <= x + w / 2 - 1; a += 7) G.rod(p(i, a), p(i + 1, a), .22, .22, '#3f6a5a'); }
  for (const s of [-1, 1]) { const a = x + s * (w / 2 - 1); for (let i = 0; i < N; i++) { const m = [a, T - .5, z]; s > 0 ? G.quad(p(i, a), m, m, p(i + 1, a), '#b0664a') : G.quad(p(i + 1, a), m, m, p(i, a), '#b0664a'); } }
  G.box(x, T + 7.4, z, w - 1, .6, 1.6, '#3f6a5a');
  for (let i = 0; i < 12; i++) { const a = x - w / 2 + 3 + i * 6; if (Math.abs(a - b.doorPts[0].x) < 3.4) continue; const col = ['#b5433c', '#3f7a5b', '#c9843e', '#2f5f8a'][i % 4]; for (let q = 0; q < 5; q++) G.box(a - 2 + q, 2.8, z + d / 2 + 1.1, 1, .12, 2.2, q % 2 ? PALE : col, 0, 1, 1, .28); G.box(a, 0, z + d / 2 + 1.6, 4.2, .9, 1.2, '#8a6a48'); for (let q = 0; q < 6; q++) G.box(a - 1.7 + q * .68, .9, z + d / 2 + 1.6, .55, .35, .8, ['#c9483c', '#d7a03f', '#6f9a4a', '#e08a3a'][(i + q) % 4]); }
  return G.geometry();
}
function trims(b, Geo) {
  const G = new Geo(), T = b.h, front = b.z + b.d / 2, { x, z, w, d } = b;
  if (b.flats) return tower(G, b);
  if (b.type === 'shop') return market(G, b);
  if (b.id === 'office') { K.parapet(G, b, '#4a525e', STEEL, 1.4); for (const sx of [-1, 1]) for (const sz of [-1, 1]) G.box(x + sx * w / 2, 0, z + sz * d / 2, .9, T + 2, .9, COPPER); K.frustum(G, x, T + .4, z, w - 6, d - 6, 6, 1.5, GLASS, DARK); K.frustum(G, x, T + 6.4, z, w - 12, d - 12, 5, 2, GLASS, DARK); G.rod([x, T + 11, z], [x, T + 24, z], .35, .05, STEEL, 5); G.box(x, 4.4, front + 1.6, 14, .3, 3.4, COPPER); return G.geometry(); }
  if (b.id === 'works') { K.parapet(G, b, '#4a525e', STEEL, 1.2); K.frustum(G, x, T + .3, z, w - 4, d - 4, 3, 3, '#86aab8', '#86aab8'); K.dome(G, x, T + 3.3, z, 7, 4.5, COPPER, 14); for (let i = -4; i <= 4; i++) G.box(x + i * 5, 0, front + 1, .7, T, .9, PALE); G.box(x, T - 5, front + 1.6, w - 2, 1.4, .5, '#22303f'); for (let i = 0; i < 26; i++) G.box(x - 20 + i * 1.6, T - 4.5 + (i * 7 % 3) * .2, front + 1.9, .9, .4, .1, i % 4 ? '#8fe0a0' : '#ff9a7a'); return G.geometry(); }
  if (b.type === 'cafe' || b.type === 'police' || b.type === 'clinic' || b.type === 'hospital' || b.type === 'school') { K.parapet(G, b, '#5a626c', PALE, .9); shrubs(G, x, z, w - 3, d - 3, T); if (b.type === 'clinic') { G.box(x, T + 1.5, front - 1, 1, 3.4, .4, '#d8574a'); G.box(x, T + 2.7, front - 1, 3.4, 1, .4, '#d8574a'); } const door = b.doorPts[0]; G.box(door.x, 0, front + .08, 3.4, 3, .2, DARK); G.box(door.x, 3, front + 1.1, 5, .22, 2.2, STEEL); return G.geometry(); }
  return null;
}

// ---- the street
function topiary(G, x, z, i) { G.box(x, 0, z, 1.4, .8, 1.4, '#3f4650'); if (i % 3 === 0) K.cyl(G, x, .8, z, .65, 2.4, HEDGE, 8, HEDGE, .05); else if (i % 3 === 1) for (let q = 0; q < 9; q++) { const a = q / 9 * 6.2832; G.rod([x, .8, z], [x + Math.cos(a) * .8, 2 + (q % 2) * .5, z + Math.sin(a) * .8], .1, .02, LIME, 3); } else { K.cyl(G, x, .8, z, .5, .6, HEDGE, 8, HEDGE, .7); K.cyl(G, x, 1.4, z, .7, .6, HEDGE, 8, HEDGE, .2); } }
function ring(G, x, y, z, R, tilt, col) { const p = i => { const a = i / 20 * 6.2832; return [x + Math.cos(a) * R, y + Math.sin(a) * R, z + Math.cos(a) * R * tilt]; }; for (let i = 0; i < 20; i++) G.rod(p(i), p(i + 1), .32, .32, col, 5); }
function train(G, z, col) { for (let i = 0; i < 3; i++) { const c = z + i * 7.4; G.box(57, 8.6, c, 2.4, 2.6, 6.8, PALE); G.box(57, 9.6, c, 2.5, 1, 6, '#2a3a4c'); G.box(57, 8.9, c, 2.52, .3, 6.82, col); G.box(57, 11.2, c, 2, .25, 6.2, STEEL); } }
function furniture(Geo, lamps, r) {
  const G = new Geo(), q = places.square, P = places.park;
  K.lampPosts(G, lamps, 'modern');
  // the monorail runs above the eastern main road, on pillars in the middle of it
  G.box(57, 7.9, 0, 1.3, .7, HALF * 2 + 40, '#d7dde0'); for (let z = -163; z <= 165; z += 21.8) { if (Math.abs(Math.abs(z) - 57) < 9) continue; G.box(57, 0, z, .9, 7.9, .9, '#aab4bc'); G.box(57, 7.5, z, 2.2, .45, 1.2, '#aab4bc'); }
  train(G, -110, '#c0504a'); train(G, 72, '#3f7a9a');
  G.box(60.4, 7.2, -30, 4.6, .4, 16, STEEL); for (const z of [-36, -30, -24]) { G.box(62.4, 0, z, .3, 11, .3, STEEL); } G.box(60.2, 11, -30, 5.6, .25, 17, GLASS);
  // the plaza: rings of steel, planters, benches along the water, a row of flags
  ring(G, q.x - 31, 4.4, q.z, 4, .5, COPPER); ring(G, q.x - 31, 5.4, q.z, 2.4, -.8, STEEL); G.box(q.x - 31, 0, q.z, 2.6, .5, 2.6, DARK);
  G.box(q.x + 31, 0, q.z, 3, .5, 3, DARK); for (let i = 0; i < 9; i++) G.box(q.x + 31, .5 + i * 1.1, q.z, 1.8 - i * .12, 1, 1.8 - i * .12, i % 2 ? STEEL : GLASS, i * .22);
  for (let x = -24; x <= 24; x += 8) { K.bench(G, q.x + x, q.z - 6.8, 0, PALE, DARK); K.bench(G, q.x + x, q.z + 6.8, 3.14, PALE, DARK); for (let i = 0; i < 3; i++) G.rod([q.x + x + i * 1.6 - 1.6, .05, q.z], [q.x + x + i * 1.6 - 1.6, 1 + (i === 1) * .8, q.z], .12, .02, '#d6eef4', 4); }
  let n = 0; for (let x = -36; x <= 36; x += 6) for (const z of [-15, 15]) if (Math.abs(x) > 5) topiary(G, q.x + x, q.z + z, n++);
  for (let x = -24; x <= 24; x += 12) K.flag(G, q.x + x, 0, q.z + 18, ['#2f5f8a', '#e4e8ea'], 7);
  // gardens: clipped hedges, a glass pavilion, benches
  for (let i = 0; i < 16; i++) { const x = P.x - 36 + (i % 8) * 10.4, z = P.z + (i < 8 ? -13 : 13); for (let a = 0; a < 6.28; a += .52) G.box(x + Math.cos(a) * 3, 0, z + Math.sin(a) * 3, 1.5, .7, .6, HEDGE, -a + 1.5708); topiary(G, x, z, i); }
  K.cyl(G, P.x, 0, P.z, 5.5, 3.6, '#8fc0cc', 8, '#8fc0cc'); K.cyl(G, P.x, 3.6, P.z, 6.4, .4, PALE, 8); K.cyl(G, P.x, 4, P.z, 3.5, 1.4, COPPER, 8, COPPER, .4);
  for (let i = 0; i < 6; i++) { K.bench(G, P.x - 30 + i * 12, P.z + 1, i % 2 ? 0 : 3.14, COPPER, DARK); }
  // street planters and bollards
  for (let x = 68; x < 170; x += 8) { topiary(G, x, 41.8, n++); } for (let x = -156; x < -66; x += 9) { topiary(G, x, -46, n++); topiary(G, x, 46, n++); }
  for (let x = -40; x <= 40; x += 4) G.box(x, 0, -8, .3, .9, .3, DARK); for (let x = 68; x < 168; x += 4) G.box(x, 0, -8.6, .3, .9, .3, DARK);
  K.playground(G, places.play, '#2f5f8a', '#c0504a'); K.goals(G, places.pitch); K.busStop(G, DARK, '#8fc0cc');
  K.fenceRect(G, places.yard, .6, DARK, 1.6); K.fenceRect(G, places.play, .6, STEEL, .9);
  const F = places.pitch; for (const z of [F.z - 18, F.z + 18]) K.fence(G, F.x - 31, z, F.x + 31, z, STEEL, 2.6); for (const x of [F.x - 31, F.x + 31]) K.fence(G, x, F.z - 18, x, F.z + 18, STEEL, 2.6);
  return G.geometry();
}
function signs(sg) {
  sg('shop', 'COVERED MARKET', '#2f4a42', '#f3ead6', 22, 4.8, .5, -12); sg('cafe', 'PRESS & GROUND', '#1f262e', '#f7ecd2', 10, 4.6, .25); sg('pub', 'THE BULL AND LEDGER', '#2a2430', '#ecc988', 12, 4.4, .25);
  sg('cinema', 'THE LUMEN', '#141a2e', '#9fe0ff', 20, 8, .3); sg('clinic', 'CLINIC', '#e4e8ea', '#b5433c', 8, 4.6, .25); sg('police', 'POLICE', '#2c4a86', '#eef0f6', 8, 5, .25, -8);
  sg('school', 'VELL ACADEMY', '#e4e8ea', '#22303f', 13, 6.5, .25); sg('hall', 'GUILDHALL', '#d5cdb8', '#3f3a38', 12, 8, .25); sg('works', 'VELL EXCHANGE', '#22303f', '#e4e8ea', 24, 7, 1.9); sg('office', 'KESTREL HOUSE', '#3a2a22', '#f0c9a0', 16, 7, .25);
}
function far(box, r) {
  K.farBlocks(box, r, 190, () => true, (x, z) => {
    const back = x + z < -60, h = back ? 26 + r() * 56 : 7 + r() * 9, w = 14 + r() * 14, c = ['#7896a8', '#8fa9b8', '#657d92', '#a9b6bd'][Math.floor(r() * 4)];
    box(x, 0, z, w, h, w, c); for (let y = 8; y < h; y += 9) box(x, y, z, w + .3, .5, w + .3, '#d5dde2'); if (back && r() > .5) box(x, h, z, w * .6, h * .18, w * .6, c, 0, .5);
  });
}
export default { walls: { glass: glassWall('#9cc0cc', '#5d8799', '#3f6072', '#27485a', '#d5dde2'), bronze: glassWall('#d0ad88', '#8d6b55', '#5c4538', '#3a2a24', '#e0cbb0'), stone: aldermere.walls.stone }, ground, trees, trims, furniture, signs, far };
