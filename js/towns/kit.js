// Drawing parts shared by the town looks: street furniture, roofs, ground and wall textures. Nothing here runs until called.
import { BENCHES, SWINGS } from '../seats.js';
import { HALF } from '../world.js';

// ---- solid shapes
export function frustum(G, x, y, z, w, d, h, inset, col, top = col) { // a box whose top is drawn in by 'inset' metres: mansards, plinths
  const a = x - w / 2, b = x + w / 2, c = z - d / 2, e = z + d / 2, A = a + inset, B = b - inset, C = c + inset, E = e - inset, t = y + h;
  G.quad([a, y, e], [b, y, e], [B, t, E], [A, t, E], col); G.quad([b, y, c], [a, y, c], [A, t, C], [B, t, C], col);
  G.quad([b, y, e], [b, y, c], [B, t, C], [B, t, E], col); G.quad([a, y, c], [a, y, e], [A, t, E], [A, t, C], col);
  G.quad([A, t, E], [B, t, E], [B, t, C], [A, t, C], top);
}
export function gable(G, x, y, z, w, d, up, col, end, axis = 'x') { // pitched roof; the ridge runs along the axis
  const L = (axis === 'x' ? w : d) / 2, D = (axis === 'x' ? d : w) / 2, p = (u, h, v) => axis === 'x' ? [x + u, y + h, z + v] : [x + v, y + h, z - u];
  G.quad(p(-L, 0, D), p(L, 0, D), p(L, up, 0), p(-L, up, 0), col); G.quad(p(L, 0, -D), p(-L, 0, -D), p(-L, up, 0), p(L, up, 0), col);
  G.quad(p(L, 0, D), p(L, 0, -D), p(L, up, 0), p(L, up, 0), end); G.quad(p(-L, 0, -D), p(-L, 0, D), p(-L, up, 0), p(-L, up, 0), end);
}
export function cyl(G, x, y, z, r, h, col, sides = 10, top = col, r2 = r) { // upright drum with a lid; r2 = radius at the top
  const P = (i, R, t) => { const g = i / sides * 6.2832; return [x + Math.cos(g) * R, t, z + Math.sin(g) * R]; };
  for (let i = 0; i < sides; i++) { G.quad(P(i + 1, r, y), P(i, r, y), P(i, r2, y + h), P(i + 1, r2, y + h), col); G.quad([x, y + h, z], P(i + 1, r2, y + h), P(i, r2, y + h), P(i, r2, y + h), top); }
}
export function dome(G, x, y, z, r, h, col, sides = 14) {
  const n = 5; for (let k = 0; k < n; k++) { const a = k / n * 1.5708, b = (k + 1) / n * 1.5708; cyl(G, x, y + Math.sin(a) * h, z, Math.cos(a) * r, (Math.sin(b) - Math.sin(a)) * h, col, sides, col, Math.max(.05, Math.cos(b) * r)); }
}
export function columns(G, x, z, width, n, h, col, r = .35, y = 0) {
  for (let i = 0; i < n; i++) { const a = x - width / 2 + i * width / (n - 1); cyl(G, a, y, z, r, h, col, 6); G.box(a, y + h - .25, z, r * 2.8, .25, r * 2.8, col); }
}
export function parapet(G, b, roof, lip, up = .75) { // flat roof with a raised edge
  const { x, z, w, d } = b, T = b.h;
  G.quad([x - w / 2, T - .5, z + d / 2], [x + w / 2, T - .5, z + d / 2], [x + w / 2, T - .5, z - d / 2], [x - w / 2, T - .5, z - d / 2], roof);
  for (const s of [-1, 1]) { G.box(x, T - .5, z + s * (d / 2 - .1), w + .5, up, .45, lip); G.box(x + s * (w / 2 - .1), T - .5, z, .45, up, d + .5, lip); }
}
export function frame(b) { // local frame of a flats block: at(u along the long side, v out of the front) and bx() boxes in it
  const X = b.axis !== 'z', L = X ? b.w : b.d, D = X ? b.d : b.w;
  const at = (u, v) => X ? [b.x + u, b.z + v] : [b.x + v, b.z + u];
  return { X, L, D, at, bx: (G, u, y, v, lu, h, lv, col) => { const [x, z] = at(u, v); G.box(x, y, z, X ? lu : lv, h, X ? lv : lu, col); } };
}
export const doorsOf = b => [-.375, -.125, .125, .375].map(f => f * (b.axis === 'z' ? b.d : b.w));

// ---- street furniture
export function lampPosts(G, lamps, style) {
  for (const l of lamps) {
    if (style === 'ornate') { // black iron post, two globes
      cyl(G, l.x, 0, l.z, .28, .7, '#2c2a31', 6); G.rod([l.x, .7, l.z], [l.x, 4.8, l.z], .11, .08, '#2c2a31', 4);
      G.box(l.x, 4.5, l.z, l.dz ? 1.5 : .1, .1, l.dx ? 1.5 : .1, '#2c2a31');
      for (const s of [-.7, .7]) { const x = l.x + (l.dz ? s : 0), z = l.z + (l.dx ? s : 0); G.box(x, 4.6, z, .42, .5, .42, '#ecdfb4'); G.box(x, 5.1, z, .56, .16, .56, '#2c2a31'); }
      G.box(l.x, 4.8, l.z, .46, .6, .46, '#ecdfb4'); G.box(l.x, 5.4, l.z, .6, .2, .6, '#2c2a31');
    } else if (style === 'seaside') { // white post with a teal lantern
      cyl(G, l.x, 0, l.z, .22, .5, '#3f7a7a', 6); G.rod([l.x, .5, l.z], [l.x, 4.6, l.z], .09, .07, '#efeadc', 4);
      G.box(l.x, 4.6, l.z, .5, .6, .5, '#f1e2b0'); cyl(G, l.x, 5.2, l.z, .5, .35, '#3f7a7a', 8, '#3f7a7a', .05);
    } else if (style === 'modern') { // slim steel mast with a flat head
      G.rod([l.x, 0, l.z], [l.x, 7, l.z], .1, .08, '#8f9aa6', 4); G.box(l.x + l.dx * .9, 6.95, l.z + l.dz * .9, l.dx ? 2 : .5, .14, l.dz ? 2 : .5, '#c7ced6');
      G.box(l.x + l.dx * 1.6, 6.86, l.z + l.dz * 1.6, .5, .09, .5, '#dfe8f2');
    } else { // concrete works-town column
      G.box(l.x, 0, l.z, .34, .9, .34, '#3f3a40'); G.rod([l.x, .9, l.z], [l.x, 7.4, l.z], .12, .08, '#4c474d', 4);
      G.rod([l.x, 7.4, l.z], [l.x + l.dx * 1.9, 7.9, l.z + l.dz * 1.9], .06, .05, '#4c474d'); G.box(l.x + l.dx * 2.1, 7.7, l.z + l.dz * 2.1, .5, .22, .5, '#e7c98a');
    }
  }
}
export function goals(G, P) {
  const hw = P.w / 2; for (const s of [-1, 1]) { const x = P.x + s * hw; for (const o of [-3.6, 3.6]) G.rod([x, 0, P.z + o], [x, 2.4, P.z + o], .08, .08, '#efeae0', 4); G.rod([x, 2.4, P.z - 3.6], [x, 2.4, P.z + 3.6], .08, .08, '#efeae0', 4); G.box(x + s * 1.4, 0, P.z, .08, 1.2, 7.2, '#c9c6c0'); }
}
export function busStop(G, roof, glass) { // the stop is in the same place in every town
  G.box(30, 0, 47.8, 6, 2.4, .12, glass); G.box(30, 2.4, 48.6, 6.4, .2, 2, roof); for (const s of [-3, 3]) G.box(30 + s, 0, 48.6, .1, 2.4, 1.6, glass);
  G.box(30, .45, 48.3, 4.6, .1, .5, '#8a6a48'); G.rod([34.4, 0, 50.6], [34.4, 3, 50.6], .05, .05, '#4a464e'); G.box(34.4, 2.6, 50.6, .7, .7, .08, '#d7a03f');
}
export function playground(G, p, a, b) { // swings, a climbing tower with a slide, a sandpit
  const s = p.d < 15 ? .65 : 1;
  for (const o of [-3, 2]) { G.rod([p.x - 6, 0, p.z + o * s], [p.x - 5, 3, p.z + o * s], .09, .09, a); G.rod([p.x - 4, 0, p.z + o * s], [p.x - 5, 3, p.z + o * s], .09, .09, a); }
  G.rod([p.x - 5, 3, p.z - 3 * s], [p.x - 5, 3, p.z + 2 * s], .09, .09, b);
  for (const o of [-1.8, .8]) { SWINGS.push([p.x - 5, p.z + o * s]); G.box(p.x - 5, .6, p.z + o * s, .5, .1, .9, '#3f5f7a'); for (const q of [-.4, .4]) G.rod([p.x - 5, .6, p.z + o * s + q], [p.x - 5, 3, p.z + o * s + q], .025, .025, '#77727a'); }
  G.box(p.x + 3, 0, p.z - 2 * s, 1.6, 2.4, 1.6, a); G.box(p.x + 3, 2.4, p.z - 2 * s, 2.2, 1.3, 2.2, b, 0, .1); G.box(p.x + 3, .9, p.z + 1.4 * s, .9, .1, 4 * s, '#d9d3c8', 0, 1, 1, .5);
  G.box(p.x + 6, 0, p.z + 3 * s, 3, .35, 2.6, '#7a6248'); G.box(p.x + 6, .3, p.z + 3 * s, 2.6, .08, 2.2, '#d9bd8a');
}
export function bench(G, x, z, a, col = '#7a5e42', leg = '#3a363c') {
  BENCHES.push([x, z, a]);
  G.box(x, .42, z, 1.9, .09, .5, col, a); G.box(x, 0, z, 1.5, .42, .3, leg, a); G.box(x - Math.sin(a) * .25, .5, z - Math.cos(a) * .25, 1.9, .5, .07, col, a);
}
export function fence(G, x1, z1, x2, z2, col, h) {
  const L = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(L / 2.6)), a = Math.atan2(-(z2 - z1), x2 - x1);
  for (let i = 0; i <= n; i++) G.box(x1 + (x2 - x1) * i / n, 0, z1 + (z2 - z1) * i / n, .1, h, .1, col);
  for (const y of [h * .5, h]) G.box((x1 + x2) / 2, y - .06, (z1 + z2) / 2, L, .07, .07, col, a);
}
export function fenceRect(G, p, m, col, h) {
  const a = p.x - p.w / 2 - m, b = p.x + p.w / 2 + m, c = p.z - p.d / 2 - m, d = p.z + p.d / 2 + m;
  fence(G, a, c, b, c, col, h); fence(G, a, d, a, c, col, h); fence(G, b, c, b, d, col, h);
}
export function flag(G, x, y, z, cols, h = 6) { // pole with a flag of two or three stripes
  G.rod([x, y, z], [x, y + h, z], .09, .06, '#d9d4cb', 4); cols.forEach((c, i) => G.box(x + 1.25, y + h - .55 - i * .5, z, 2.3, .5, .08, c));
}
export function bin(G, x, z, col) { G.box(x, 0, z, .7, 1, .7, col); G.box(x, 1, z, .78, .12, .78, '#2f2b33'); }
export function tree(G, x, z, h, leaf, shape = 'cone') { // planted scenery that is not one of the game's trees: firs, clipped cones and balls
  G.rod([x, 0, z], [x, h * .3, z], .16, .12, '#4a3f38', 4);
  if (shape === 'cone') cyl(G, x, h * .25, z, h * .22, h * .75, leaf, 8, leaf, .05); else { cyl(G, x, h * .4, z, h * .2, h * .2, leaf, 9, leaf, h * .34); cyl(G, x, h * .6, z, h * .34, h * .25, leaf, 9, leaf, h * .12); }
}

// ---- ground painting (c is the object paint.js hands to LOOK.ground)
export function area(c, x0, z0, x1, z1, col, o = {}) { // paved or bare ground; grass = true keeps grass growing
  const { g, gg, k, X, r, dab } = c; g.fillStyle = col; g.fillRect(X(x0), X(z0), (x1 - x0) * k, (z1 - z0) * k);
  gg.fillStyle = o.grass ? '#fff' : '#000'; gg.fillRect(X(x0), X(z0), (x1 - x0) * k, (z1 - z0) * k);
  for (let i = 0; i < (x1 - x0) * (z1 - z0) / (o.grain || 9); i++) dab(g, x0 + r() * (x1 - x0), z0 + r() * (z1 - z0), .2 + r() * 1.1, .12 + r() * .5, r() * 3, r() > .5 ? 'rgba(30,28,30,.11)' : 'rgba(232,222,205,.09)');
  if (o.grid) { g.strokeStyle = o.line || 'rgba(50,45,42,.28)'; g.lineWidth = Math.max(1, .1 * k); g.beginPath(); for (let x = x0; x <= x1 + .01; x += o.grid) { g.moveTo(X(x), X(z0)); g.lineTo(X(x), X(z1)); } for (let z = z0; z <= z1 + .01; z += o.grid) { g.moveTo(X(x0), X(z)); g.lineTo(X(x1), X(z)); } g.stroke(); }
}
export function disc(c, x, z, rx, rz, col, grass) {
  const { g, gg, k, X } = c; for (const [ctx, f] of [[g, col], [gg, grass ? '#fff' : '#000']]) { ctx.fillStyle = f; ctx.beginPath(); ctx.ellipse(X(x), X(z), rx * k, rz * k, 0, 0, 7); ctx.fill(); }
}
export function water(c, x0, z0, x1, z1, deep, edge, stone) { // a river or canal strip running east to west, with stone banks
  const { g, gg, gs, k, X, r, dab } = c;
  area(c, x0, z0 - 2.2, x1, z1 + 2.2, stone, { grain: 5 });
  g.fillStyle = edge; g.fillRect(X(x0), X(z0), (x1 - x0) * k, (z1 - z0) * k); g.fillStyle = deep; g.fillRect(X(x0), X(z0 + 1.6), (x1 - x0) * k, (z1 - z0 - 3) * k);
  gs.fillStyle = '#000'; gs.fillRect(X(x0), X(z0), (x1 - x0) * k, (z1 - z0) * k);
  for (let i = 0; i < (x1 - x0) * 3; i++) dab(g, x0 + r() * (x1 - x0), z0 + 1 + r() * (z1 - z0 - 2), .6 + r() * 2.8, .08 + r() * .16, 0, r() > .6 ? 'rgba(190,210,215,.2)' : 'rgba(10,18,28,.2)');
  g.fillStyle = 'rgba(12,14,20,.45)'; g.fillRect(X(x0), X(z0), (x1 - x0) * k, 1.1 * k);
}

// ---- wall textures: 4 x 4 tiles of one window each; the window sits where the night lighting expects it
export function wallTile(rand, draw) {
  const T = 128, c = document.createElement('canvas'); c.width = c.height = T * 4; const g = c.getContext('2d');
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { g.save(); g.translate(i * T, j * T); g.beginPath(); g.rect(0, 0, T, T); g.clip(); draw(g, rand, T); g.restore(); }
  return c;
}
export function glassPane(g, r, x, y, w, h) { // window glass, sometimes with curtains or a blind
  const q = g.createLinearGradient(x, y, x + w, y + h); q.addColorStop(0, '#66768a'); q.addColorStop(.5, '#3a4354'); q.addColorStop(1, '#272c39'); g.fillStyle = q; g.fillRect(x, y, w, h);
  const cu = r(); if (cu < .4) { g.fillStyle = `rgba(${['214,200,180', '160,90,80', '150,165,160', '224,214,190'][Math.floor(r() * 4)]},.55)`; const s = w * (.14 + r() * .18); g.fillRect(x, y, s, h); g.fillRect(x + w - s, y, s, h); } else if (cu < .6) { g.fillStyle = 'rgba(220,212,196,.5)'; g.fillRect(x, y, w, h * (.2 + r() * .45)); }
}
export function blotches(g, r, T, n) { for (let i = 0; i < n; i++) { g.fillStyle = r() > .5 ? `rgba(50,44,52,${r() * .09})` : `rgba(246,238,224,${r() * .09})`; g.beginPath(); g.ellipse(r() * T, r() * T, 4 + r() * 24, 2 + r() * 10, r() * 3, 0, 7); g.fill(); } }
export const FAR = HALF + 42; // nothing in the distance stands closer than this
export function farBlocks(box, r, n, keep, each) { // scatter background buildings, away from the map and the roads out of it
  for (let i = 0; i < n; i++) { const x = (r() - .5) * 780, z = (r() - .5) * 780; if (Math.max(Math.abs(x), Math.abs(z)) < FAR || [-57, 57].some(R => Math.abs(x - R) < 26 || Math.abs(z - R) < 26) || !keep(x, z)) continue; each(x, z); }
}
