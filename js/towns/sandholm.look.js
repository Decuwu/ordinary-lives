// How Sandholm is drawn: pastel guest houses with bay windows, the promenade, beach huts, the pier and the funfair.
import { places, buildings, HALF, SHORE } from '../world.js';
import * as K from './kit.js';

const CREAM = '#f1e9d8', TEAL = '#3f7a7a', PINK = '#d98a86', BLUE = '#7fa8bf', BUTTER = '#e5c16b', SAGE = '#93ad86', RED = '#b5433c';
const PASTEL = [PINK, BLUE, BUTTER, SAGE, '#c9a2c2', '#e59a6b'];

function ground(c) {
  const { g, gg, gs, k, X, r, dab } = c, W = (x0, z0, x1, z1, col, o) => K.area(c, x0, z0, x1, z1, col, o);
  // beach: dry sand, ripples, the wet edge
  W(-HALF, 79, HALF, HALF, '#d8be86', { grain: 14 });
  for (let i = 0; i < 5200; i++) dab(g, -HALF + r() * HALF * 2, 80 + r() * 28, .5 + r() * 4, .2 + r() * .6, (r() - .5) * .3, r() > .5 ? 'rgba(140,104,62,.1)' : 'rgba(250,234,190,.16)');
  const wet = g.createLinearGradient(0, X(98), 0, X(120)); wet.addColorStop(0, 'rgba(110,86,56,0)'); wet.addColorStop(.35, 'rgba(110,86,56,.5)'); wet.addColorStop(1, 'rgba(80,70,52,.8)'); g.fillStyle = wet; g.fillRect(0, X(98), X(HALF), X(HALF) - X(98));
  for (let i = 0; i < 900; i++) dab(g, -HALF + r() * HALF * 2, 97 + r() * 7, .1 + r() * .25, .08 + r() * .15, r() * 3, 'rgba(245,240,230,.5)');
  // the promenade: a broad band of pale flags with a painted edge
  W(-HALF, 62.5, HALF, 79, '#c9bea8', { grid: 2.2, line: 'rgba(110,92,70,.25)' });
  g.fillStyle = '#b5655c'; g.fillRect(0, X(70.6), X(HALF), 2.8 * k); g.fillStyle = '#eadfc6'; g.fillRect(0, X(78.2), X(HALF), .9 * k);
  // the funfair deck and the streets behind
  W(62, 80, 172, 99, '#9a8266', {}); g.strokeStyle = 'rgba(60,40,26,.3)'; g.lineWidth = Math.max(1, .12 * k); g.beginPath(); for (let z = 80; z <= 99; z += 1.4) { g.moveTo(X(62), X(z)); g.lineTo(X(172), X(z)); } g.stroke();
  W(62.5, -46, 172, 51.5, '#bcb19c', { grid: 3 }); W(62.5, -92, 172, -62.5, '#aaa292', {});
  for (const b of [0]) { W(-51.5, -35 + b, 51.5, -12, '#bfb49c', { grass: false }); W(-51.5, 2, 51.5, 25, '#bfb49c', {}); }
  // Bandstand Square: a sunburst of setts
  const q = places.square; W(q.x - 28, q.z - 13, q.x + 28, q.z + 13, '#d3c8ae', {});
  g.save(); g.beginPath(); g.rect(X(q.x - 28), X(q.z - 13), 56 * k, 26 * k); g.clip(); for (let i = 0; i < 24; i += 2) { g.fillStyle = 'rgba(181,101,92,.35)'; g.beginPath(); g.moveTo(X(q.x), X(q.z)); g.arc(X(q.x), X(q.z), 40 * k, i / 24 * 6.2832, (i + 1) / 24 * 6.2832); g.fill(); } g.restore();
  K.disc(c, q.x, q.z, 7, 7, '#c9bea8');
  // Marine Gardens: a bowling green and the crazy golf
  const P = places.park;
  W(P.x - 46, P.z - 17, P.x + 46, P.z + 17, '#8aa564', { grass: true, grain: 8 });
  W(P.x - 43, P.z - 14, P.x - 7, P.z + 14, '#4f6a3e', {}); W(P.x - 41, P.z - 12, P.x - 9, P.z + 12, '#69a04f', { grain: 60 });
  for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(210,235,170,.14)'; g.fillRect(X(P.x - 41 + i * 4), X(P.z - 12), 2 * k, 24 * k); }
  W(P.x - 2, P.z - 15, P.x + 44, P.z + 15, '#d9c493', {});
  for (let i = 0; i < 9; i++) K.disc(c, P.x + 4 + (i % 3) * 15, P.z - 10 + Math.floor(i / 3) * 10, 5.5, 3.2, '#5f9a55');
}

function trees(add, r) {
  for (const q of [-57, 57]) for (let p = -166; p < 56; p += 15) { if (Math.abs(Math.abs(p) - 57) < 10) continue; add(p, q - 8.8, .55 + r() * .2); add(q - 8.8, p, .55 + r() * .2); add(q + 8.8, p, .55 + r() * .2); }
  for (let i = 0; i < 60; i++) add(-170 + r() * 106, -68 + r() * 6, .6 + r() * .3);
  for (let i = 0; i < 50; i++) add(-50 + r() * 100, -64 - r() * 3, .5 + r() * .3);
  for (let i = 0; i < 90; i++) add(-170 + r() * 340, -172 + r() * 6, .9 + r() * .4);
  const P = places.park, q = places.square;
  return t => !(Math.abs(t.x - P.x) < 46 && Math.abs(t.z - P.z) < 18) && !(Math.abs(t.x - q.x) < 29 && Math.abs(t.z - q.z) < 14) && t.z < 56 && !(Math.abs(t.x - places.pitch.x) < 31 && Math.abs(t.z - places.pitch.z) < 18) && !(Math.abs(t.x - places.yard.x) < 34 && Math.abs(t.z - places.yard.z) < 12);
}

// ---- buildings
function guestHouses(G, b) { // eight houses in one block: gables, bay windows, porches, chimneys
  const F = K.frame(b), T = b.h, fh = (T - .6) / b.floors, w = F.L / 8;
  for (let i = 0; i < 8; i++) {
    const u = -F.L / 2 + (i + .5) * w, col = PASTEL[(i + b.idx * 2) % PASTEL.length], roof = ['#8f4f3c', '#5a5f72', '#a3583f'][(i + b.idx) % 3], [x, z] = F.at(u, 0);
    K.gable(G, x, T - .5, z, w - .2, F.D + .8, i % 2 ? 3.4 : 2.8, roof, col, F.X ? 'z' : 'x');
    for (const s of [-1, 1]) { F.bx(G, u, T - .45, s * (F.D / 2 + .3), w, .35, .3, CREAM); }
    F.bx(G, u + w / 2 - .5, T - .5, 0, .8, 4.6, 1.6, '#b7876a'); for (const v of [-.4, .4]) { const [a, c] = F.at(u + w / 2 - .5, v); K.cyl(G, a, T + 4.1, c, .2, .6, '#9a5a44', 5); }
    for (let f = 0; f < Math.min(2, b.floors); f++) { const y = f * fh + .55; F.bx(G, u - 2.2, y, F.D / 2 + .55, 3.2, 1.9, 1.1, col); F.bx(G, u - 2.2, y + .35, F.D / 2 + 1.12, 2.4, 1.2, .08, '#3a4658'); F.bx(G, u - 2.2, y + 1.9, F.D / 2 + .65, 3.5, .2, 1.4, CREAM); }
  }
  for (const u of K.doorsOf(b)) {
    F.bx(G, u, 0, F.D / 2 + .1, 1.6, 2.7, .2, [TEAL, RED, '#2f4b63', '#c98a3a'][Math.abs(Math.round(u)) % 4]); F.bx(G, u, 2.85, F.D / 2 + .8, 3, .18, 1.8, b.idx % 2 ? TEAL : RED);
    for (const s of [-1.3, 1.3]) F.bx(G, u + s, 0, F.D / 2 + 1.5, .16, 2.85, .16, CREAM);
    F.bx(G, u + 2.4, 1.6, F.D / 2 + 1.7, 1.2, .5, .1, CREAM); F.bx(G, u + 2.4, 0, F.D / 2 + 1.7, .1, 1.6, .1, '#5a5552'); // vacancies board
  }
  return G.geometry();
}
function trims(b, Geo) {
  const G = new Geo(), T = b.h, front = b.z + b.d / 2;
  if (b.flats) return guestHouses(G, b);
  if (b.type === 'hall') { K.parapet(G, b, '#8f8a86', CREAM); G.box(b.x - 8, T - .5, b.z, 5.4, 9, 5.4, CREAM); G.box(b.x - 8, T + 5, b.z + 2.75, 2.6, 2.6, .1, '#fdf8ea'); G.box(b.x - 8, T + 6.2, b.z + 2.85, .15, 1.1, .06, '#2c2a31'); G.box(b.x - 8, T + 8.5, b.z, 6.2, .5, 6.2, TEAL); K.dome(G, b.x - 8, T + 9, b.z, 2.9, 3, TEAL, 8); K.columns(G, b.x + 5, front + 1.4, 14, 5, 4.5, CREAM, .3); G.box(b.x + 5, 4.5, front + .9, 16, .5, 2, CREAM); K.flag(G, b.x + 10, T, b.z, [TEAL, CREAM, TEAL], 6); return G.geometry(); }
  if (b.type === 'cinema') { K.parapet(G, b, '#8f8a86', CREAM, 1.1); K.cyl(G, b.x, T - .5, b.z, 7, 2, CREAM, 14); K.dome(G, b.x, T + 1.5, b.z, 6.8, 5.6, PINK, 14); G.rod([b.x, T + 7, b.z], [b.x, T + 10, b.z], .15, .05, BUTTER); for (const s of [-1, 1]) { K.cyl(G, b.x + s * 9, T - .5, front - 2, 1.5, 3, CREAM, 8); K.dome(G, b.x + s * 9, T + 2.5, front - 2, 1.7, 2, TEAL, 8); } G.box(b.x, 3.4, front + 1.4, b.w - 1, .5, 2.8, RED); return G.geometry(); }
  return null;
}

// ---- the seafront
function palm(G, x, z, h) {
  G.rod([x, 0, z], [x + .25, h * .55, z], .24, .18, '#7a5f45', 5); G.rod([x + .25, h * .55, z], [x + .1, h, z], .18, .14, '#7a5f45', 5);
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.2832, c = Math.cos(a), s = Math.sin(a), m = [x + .1 + c * 1.5, h + .5, z + s * 1.5], e = [x + .1 + c * 3, h - .5, z + s * 3]; G.rod([x + .1, h, z], m, .2, .32, '#4f7a45', 4); G.rod(m, e, .32, .03, '#5c8a4c', 4); }
}
function hut(G, x, z, col) {
  G.box(x, .1, z, 2.6, 2.3, 2.4, col); for (let i = -1; i <= 1; i++) G.box(x + i * .8, .1, z - 1.22, .3, 2.3, .06, CREAM); G.box(x, .1, z - 1.24, .9, 1.8, .06, '#4a4650'); K.gable(G, x, 2.4, z, 2.9, 2.8, 1.1, '#efe6d0', col, 'z');
}
function bandstand(G, x, z) {
  K.cyl(G, x, 0, z, 5, .5, '#b9ae96', 8, '#d9cfb8'); for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * 6.2832; K.cyl(G, x + Math.cos(a) * 4.4, .5, z + Math.sin(a) * 4.4, .14, 3.2, CREAM, 6); G.box(x + Math.cos(a) * 4.5, 1.2, z + Math.sin(a) * 4.5, 1.6, .1, .1, TEAL, -a + 1.5708); }
  K.cyl(G, x, 3.7, z, 5.4, .35, CREAM, 8); K.cyl(G, x, 4.05, z, 5.4, 1.8, TEAL, 8, TEAL, 1.2); K.dome(G, x, 5.85, z, 1.2, 1, BUTTER, 8); G.rod([x, 6.7, z], [x, 8, z], .08, .04, BUTTER);
}
function bigWheel(G, x, z, R) {
  const cy = R + 2.6; for (const s of [-1.6, 1.6]) { for (const t of [-1, 1]) G.rod([x + t * R * .55, 0, z + s], [x, cy, z + s], .28, .2, '#d9d4cb', 4); }
  G.rod([x, cy, z - 1.8], [x, cy, z + 1.8], .45, .45, '#4a4650', 8);
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * 6.2832, b = (i + 1) / 16 * 6.2832, p = (g, s, m = 1) => [x + Math.cos(g) * R * m, cy + Math.sin(g) * R * m, z + s];
    for (const s of [-.7, .7]) { G.rod(p(a, s), p(b, s), .16, .16, CREAM, 4); G.rod([x, cy, z + s], p(a, s), .07, .07, RED, 3); G.rod(p(a, s, .6), p(b, s, .6), .07, .07, CREAM, 3); }
    const [px, py] = p(a, 0); G.rod([px, py, z - .7], [px, py, z + .7], .07, .07, '#4a4650'); G.box(px, py - 1.9, z, 1.7, 1.2, 1.4, PASTEL[i % 6], 0, 1.15); G.box(px, py - .55, z, 2, .25, 1.6, CREAM, 0, .5);
  }
}
function carousel(G, x, z) {
  K.cyl(G, x, 0, z, 5.2, .5, RED, 12, '#c9a24c'); K.cyl(G, x, .5, z, .6, 4, CREAM, 8);
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.2832, c = x + Math.cos(a) * 3.8, d = z + Math.sin(a) * 3.8; G.rod([c, .5, d], [c, 3.9, d], .07, .07, BUTTER); G.box(c, 1.3 + (i % 2) * .5, d, 1.1, .6, .4, PASTEL[i % 6], -a - 1.5708); G.box(c, 1.8 + (i % 2) * .5, d, .3, .5, .3, CREAM); }
  for (let i = 0; i < 12; i++) { const P = (j, r, y) => { const g = j / 12 * 6.2832; return [x + Math.cos(g) * r, y, z + Math.sin(g) * r]; }; G.quad(P(i + 1, 5.6, 4.2), P(i, 5.6, 4.2), P(i, .2, 6.6), P(i + 1, .2, 6.6), i % 2 ? RED : CREAM); G.box(...P(i + .5, 5.4, 3.75), .5, .45, .5, i % 2 ? CREAM : RED); }
  G.rod([x, 6.5, z], [x, 8, z], .1, .04, BUTTER);
}
function stall(G, x, z, col) {
  G.box(x, 0, z, 3.6, 1.1, 2.2, CREAM); G.box(x, 0, z - 1, 3.6, 2.8, .15, col); for (const s of [-1.7, 1.7]) G.box(x + s, 0, z + 1, .14, 2.6, .14, '#5a5552');
  for (let i = 0; i < 6; i++) G.box(x - 1.65 + i * .66, 2.6, z + .2, .66, .2, 2.8, i % 2 ? CREAM : col, 0, 1, 1, .2);
}
function furniture(Geo, lamps, r) {
  const G = new Geo(), q = places.square, P = places.park, pier = places.pier;
  K.lampPosts(G, lamps, 'seaside');
  // promenade: palms, railings with gaps to the beach, benches looking out to sea
  for (let x = -160; x < 170; x += 16) { if (Math.abs(Math.abs(x) - 57) < 9 || Math.abs(x - 20) < 7) continue; palm(G, x + 5, 64.6, 5.4 + r() * 1.6); K.bench(G, x - 3, 76.4, 0, TEAL, CREAM); }
  for (let x = -168; x < 60; x += 12) { if (Math.abs(x + 2 - 20) < 8 || Math.abs(x + 122) < 8) continue; K.fence(G, x, 79.4, x + 9, 79.4, CREAM, 1); }
  // beach huts, deckchairs, umbrellas, windbreaks
  for (let i = 0; i < 30; i++) { const x = -110 + i * 3.4; if (Math.abs(x - 20) < 6 || Math.abs(Math.abs(x) - 57) < 4) continue; hut(G, x, 83.4, [...PASTEL, TEAL, RED][i % 8]); }
  for (let i = 0; i < 46; i++) {
    const x = -166 + r() * 178, z = 90 + r() * 10, col = PASTEL[i % 6]; if (Math.abs(x - 20) < 7 || Math.hypot(x + 122, z - 88) < 13 || Math.abs(x + 38) < 8) continue;
    if (i % 3) { G.box(x, .3, z, .8, .1, 1.1, col, (r() - .5), 1, 1, .25); G.box(x, .5, z - .65, .8, 1, .1, col, 0, 1, 1, -.5); for (const s of [-.35, .35]) G.box(x + s, 0, z - .2, .08, .5, 1.2, '#8a6a48'); }
    else { G.rod([x, 0, z], [x, 2.3, z], .06, .06, CREAM, 4); K.cyl(G, x, 2.1, z, 1.7, .6, col, 8, CREAM, .1); G.box(x + 1.2, 0, z + .6, 1.4, .06, .9, CREAM, r()); }
  }
  bandstand(G, -38, 90);
  // the pier: deck, legs, rails, lamps and a theatre at the far end
  const px = pier.x, z0 = 80, z1 = 160;
  G.box(px, -.22, (z0 + z1) / 2, 9, .3, z1 - z0, '#8a6c4e'); for (let z = z0; z < z1; z += 1.6) G.box(px, .08, z, 8.8, .03, .2, '#6b5238');
  for (let z = 100; z <= z1; z += 8) for (const s of [-3.8, 3.8]) { G.rod([px + s, -6, z], [px + s, 0, z], .28, .24, '#3f4a4c', 6); G.rod([px + s, -4, z], [px - s * .2, -.4, z], .1, .1, '#3f4a4c'); }
  for (let z = 108; z < z1 - 14; z += 4) for (const s of [-4.4, 4.4]) K.fence(G, px + s, z, px + s, z + 4, CREAM, 1.1);
  G.box(px, -.22, z1 + 3, 18, .3, 14, '#8a6c4e'); for (const s of [-8, 8]) for (const t of [-2, 6]) G.rod([px + s, -6, z1 + t], [px + s, 0, z1 + t], .3, .26, '#3f4a4c', 6);
  G.box(px, .05, z1 + 3, 12, 4, 8, CREAM); for (let i = -4; i <= 4; i += 2) G.box(px + i, .9, z1 - 1.05, 1.1, 2, .1, TEAL); K.cyl(G, px, 4, z1 + 3, 4.6, .6, RED, 10); K.dome(G, px, 4.6, z1 + 3, 4.2, 3.4, TEAL, 10); G.rod([px, 8, z1 + 3], [px, 10.4, z1 + 3], .12, .04, BUTTER); K.flag(G, px - 5, 4, z1 + 3, [RED, CREAM], 3.5);
  for (const s of [-3.4, 3.4]) { G.box(px + s, 0, 80.6, 1, 4.4, 1, CREAM); K.dome(G, px + s, 4.4, 80.6, .8, .8, RED, 8); } G.box(px, 3.9, 80.6, 7.4, .9, .3, TEAL);
  // the funfair
  bigWheel(G, 140, 86, 11.5); carousel(G, 110, 89); for (const [x, z, col] of [[72, 84, RED], [79, 84, TEAL], [88, 95, BUTTER], [95, 84, PINK], [124, 94, TEAL], [164, 92, RED]]) stall(G, x, z, col);
  for (let x = 66; x < 168; x += 6) { G.rod([x, 0, 79.8], [x, 3.4, 79.8], .08, .08, CREAM); if (x < 162) for (let i = 0; i < 5; i++) G.box(x + i * 1.2 + .6, 3.2 - Math.sin((i + .5) / 5 * 3.14) * .5, 79.8, .3, .3, .3, PASTEL[(i + x / 6 | 0) % 6]); }
  // square: a floral clock and benches; gardens: the bowls and the crazy golf
  bandstand(G, q.x, q.z); for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) { K.bench(G, q.x + s * (11 + i * 6), q.z - 10, 0, TEAL, CREAM); K.bench(G, q.x + s * (11 + i * 6), q.z + 10, 3.14, TEAL, CREAM); } K.cyl(G, q.x + s * 22, 0, q.z, 3, .7, CREAM, 12, '#5f7a44'); for (let i = 0; i < 12; i++) G.box(q.x + s * 22 + Math.cos(i / 1.91) * 2.2, .7, q.z + Math.sin(i / 1.91) * 2.2, .7, .35, .7, i % 2 ? RED : BUTTER); palm(G, q.x + s * 22, q.z, 5); }
  for (let i = 0; i < 26; i++) { const x = P.x - 39 + r() * 28, z = P.z - 10 + r() * 20; K.cyl(G, x, 0, z, .22, .3, i % 3 ? '#2b2730' : CREAM, 8); }
  K.fenceRect(G, { x: P.x - 25, z: P.z, w: 36, d: 28 }, .4, CREAM, .7); G.box(P.x - 4.5, 0, P.z - 10, 3.6, 2.4, 3, CREAM); K.gable(G, P.x - 4.5, 2.4, P.z - 10, 4, 3.6, 1.3, TEAL, CREAM);
  const mx = P.x + 19, mz = P.z; K.cyl(G, mx, 0, mz, 1.6, 4, CREAM, 8, CREAM, 1.1); K.cyl(G, mx, 4, mz, 1.5, 1.4, RED, 8, RED, .1); for (let i = 0; i < 4; i++) { const a = i * 1.5708 + .5; G.rod([mx, 3.6, mz + 1.6], [mx + Math.cos(a) * 3, 3.6 + Math.sin(a) * 3, mz + 1.6], .1, .3, '#8a6a48', 4); }
  G.box(P.x + 34, 0, P.z - 9, 3, 1.8, 1, RED, 0, .1); G.box(P.x + 5, 0, P.z + 9, 3, .9, 1.2, BLUE, .6, .3, 1); G.rod([P.x + 34, 0, P.z + 8], [P.x + 34, 2.4, P.z + 8], .5, .5, BUTTER, 6); G.box(P.x + 19, 0, P.z + 11, 4, 1.1, .6, PINK);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) K.tree(G, P.x - 3 + s * 1.5, P.z - 14 + i * 9, 2.2, '#4f6a3a', 'ball');
  // play, goals, bus stop, fences
  K.playground(G, places.play, RED, BUTTER); K.goals(G, places.pitch); K.busStop(G, TEAL, '#a9c4c4');
  K.fenceRect(G, places.yard, .6, TEAL, 1.5);
  // ice cream carts and bins
  for (const x of [-92, -10, 36]) { G.box(x, .5, 68, 2, 1.2, 1.2, CREAM); G.box(x, .5, 68.62, 1.6, .5, .05, PINK); for (const s of [-.8, .8]) G.box(x + s, 0, 68, .2, .7, .7, '#2b2730'); G.rod([x - .9, 1.7, 68], [x - .9, 3.2, 68], .05, .05, CREAM); K.cyl(G, x - .9, 3, 68, 1.4, .5, RED, 8, CREAM, .1); }
  for (let x = -150; x < 170; x += 34) if (Math.abs(x - 20) > 6) K.bin(G, x, 77.8, TEAL);
  // front gardens: white picket fences and hydrangeas between the doors
  for (const b of buildings) if (b.flats) { const z = b.z + b.d / 2 + 3.4; for (const u of [-42, -20.8, 0, 20.8, 42]) { const w = Math.abs(u) === 42 ? 5 : 12, x = b.x + u - (u === 42 ? 1.6 : u === -42 ? -1.6 : 0); K.fence(G, x - w / 2, z, x + w / 2, z, '#f4eee0', .8); for (let i = -w / 2 + 1; i < w / 2; i += 2) G.box(x + i, 0, z - .9, 1.1, .5 + r() * .4, .9, ['#5f7a44', PINK, BLUE, '#6f8a4a'][Math.floor(r() * 4)], r(), .6); } }
  return G.geometry();
}
function signs(sg) {
  sg('shop', 'SANDHOLM STORES', TEAL, '#f7ecd2', 18, 5.6, .3); sg('cafe', 'THE TEAPOT', '#a8505a', '#f7ecd2', 8, 4.2, .25); sg('pub', 'THE LOBSTER POT', '#22303f', '#ecc988', 10, 4.2, .25);
  sg('cinema', 'THE PAVILION', '#5b2a48', '#ffd98a', 17, 7, .4); sg('clinic', 'SURGERY', '#e6e2da', '#b5433c', 8, 4, .25, -9); sg('police', 'POLICE', '#2c4a86', '#eef0f6', 7, 4.4, .25, -8);
  sg('school', 'SANDHOLM SCHOOL', '#e9d9ae', '#4a3a30', 14, 6.5, .25); sg('hall', 'TOWN HALL', '#d9ceb2', '#3f3a38', 9, 6, 2.2, 5); sg('works', 'ROCK WORKS', '#a8505a', '#f7ecd2', 18, 6.6, .25);
}
function far(box, r) {
  K.farBlocks(box, r, 150, (x, z) => z < 20, (x, z) => { const L = 14 + r() * 20, h = 6 + r() * 4, c = ['#e6d9c0', '#b5cbd2', '#e2b7a8', '#c3d0a8', '#ead48f'][Math.floor(r() * 5)]; box(x, 0, z, L, h, 10, c); box(x, h, z, L + .6, 3.4, 10.8, r() > .5 ? '#6a6f80' : '#a3684f', 0, 1, .05); });
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const x = s * (270 + i * 34 + r() * 20), z = 70 - i * 60; box(x, -8, z, 120, 30 + r() * 26, 110, ['#7f8a62', '#8d8a68', '#77825e'][i % 3], r() * 3, .35, .45); box(x + s * 8, -8, z + 40, 70, 16, 60, '#d9cbb0', r() * 3, .6); }
}
export default { ground, trees, trims, furniture, signs, far, boats: [[-60, 128, .5, 8, '#b5433c'], [-30, 146, 2.1, 7, '#e4ddcf'], [52, 134, 1.2, 9, '#35607a'], [78, 152, .3, 6, '#e5c16b'], [-120, 140, 1.8, 7, '#3f7a7a'], [128, 126, 2.6, 6, '#d98a86']] };
