// What everything that moves leaves behind: footprints, paw prints and tyre tracks, kept in one picture of the ground.
// The ground shader reads it: snow is pressed down, fallen leaves are swept aside. Fresh snow and wind slowly fill it in again.
import * as THREE from '../vendor/three.module.min.js';
import { hash, clamp, mulberry } from './util.js';
import { walkLanes, driveLanes } from './world.js';

export const REACH = 344; // metres each way from the middle of town
const MAX = 3000;
export class Trails {
  constructor(R, small) {
    this.R = R; const N = this.N = Math.min(R.capabilities.maxTextureSize, small ? 4096 : 8192); this.rt = new THREE.WebGLRenderTarget(N, N, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage); this.b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', this.a); g.setAttribute('iB', this.b);
    // iA: x, z, heading, kind (0 shoe, 1 tyre, 2 paw, 3 soft sweep). iB: half width, half length, strength, spare
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, toneMapped: false,
      vertexShader: `attribute vec4 iA, iB; varying vec2 vP, vS; varying float vK, vO; void main() { vP = position.xy; vK = iA.w; vO = iB.z; vS = iB.xy; vec2 q = position.xy * iB.xy; float c = cos(iA.z), s = sin(iA.z); vec2 w = iA.xy + vec2(q.x * c + q.y * s, -q.x * s + q.y * c); gl_Position = vec4(w.x / ${REACH}., -w.y / ${REACH}., 0., 1.); }`,
      fragmentShader: `varying vec2 vP, vS; varying float vK, vO; void main() { float a; if (vK < .5) { float e = length(vec2(vP.x * (1.15 - vP.y * .2), max(0., abs(vP.y) - .35) * 1.5)); a = smoothstep(1., .55, e) * (1. - .45 * smoothstep(.16, .04, abs(vP.y + .3))); } else if (vK < 1.5) { float m = vP.y * vS.y; a = smoothstep(1., .6, abs(vP.x)) * (.74 + .26 * step(.45, fract(m * 5. + abs(vP.x) * .8))); } else if (vK < 2.5) { vec2 p = vP; float d = length(p - vec2(0., -.35)) - .42; for (int i = 0; i < 3; i++) d = min(d, length(p - vec2(float(i - 1) * .55, .42 + (i == 1 ? .2 : 0.))) - .24); a = smoothstep(.14, -.1, d); } else a = pow(max(0., 1. - length(vP)), .8); gl_FragColor = vec4(a * vO, 0., 0., 1.); }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.mesh); this.cam = new THREE.Camera(); this.n = 0; this.who = new Map(); this.tick = 0;
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.heal = new THREE.Mesh(tri, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.ReverseSubtractEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { k: { value: 0 } }, vertexShader: 'void main() { gl_Position = vec4(position, 1.); }', fragmentShader: 'uniform float k; void main() { gl_FragColor = vec4(k, 0., 0., 1.); }' })); this.heal.frustumCulled = false; this.hs = new THREE.Scene(); this.hs.add(this.heal); this.owed = 0; this.tile = 0;
    const t = R.getRenderTarget(); R.setRenderTarget(this.rt); const c = R.getClearColor(new THREE.Color()), al = R.getClearAlpha(); R.setClearColor(0, 1); R.clear(); R.setClearColor(c, al); R.setRenderTarget(t); this.queue = [];
  }
  get texture() { return this.rt.texture; }
  put(x, z, a, k, w, l, s) { if (this.n >= MAX) { this.queue.length < 700000 && this.queue.push(x, z, a, k, w, l, s); return; } const i = this.n++ * 4, A = this.a.array, B = this.b.array; A[i] = x; A[i + 1] = z; A[i + 2] = a; A[i + 3] = k; B[i] = w; B[i + 1] = l; B[i + 2] = s; }
  mark(id, x, z) { let w = this.who.get(id); if (!w) { w = { x, z, f: 1, t: 0 }; this.who.set(id, w); w.t = this.tick; return null; } w.t = this.tick; return w; }
  foot(id, x, z, a, sc) { // one shoe after the other
    if (!this.live) return; const w = this.mark(id, x, z); if (!w) return; const dx = x - w.x, dz = z - w.z, d = Math.hypot(dx, dz), step = .62 * sc; if (d < step) return; if (d > 9) { w.x = x; w.z = z; return; }
    const h = Math.atan2(dx, dz), n = Math.min(14, Math.floor(d / step)); for (let i = 1; i <= n; i++) { w.f = -w.f; const f = i * step / d, o = w.f * .11 * sc; this.put(w.x + dx * f + Math.cos(h) * o, w.z + dz * f - Math.sin(h) * o, h + w.f * .12, 0, .085 * sc, .17 * sc, .92); if (i % 2) this.put(w.x + dx * f, w.z + dz * f, h, 3, .42 * sc, .5 * sc, .34); } w.x += dx * n * step / d; w.z += dz * n * step / d;
  }
  paw(id, x, z, sc) { if (!this.live) return; const w = this.mark(id, x, z); if (!w) return; const dx = x - w.x, dz = z - w.z, d = Math.hypot(dx, dz), step = .3 * sc; if (d < step) return; if (d > 7) { w.x = x; w.z = z; return; } const h = Math.atan2(dx, dz), n = Math.min(12, Math.floor(d / step)); for (let i = 1; i <= n; i++) { w.f = -w.f; const f = i * step / d, o = w.f * .08 * sc; this.put(w.x + dx * f + Math.cos(h) * o, w.z + dz * f - Math.sin(h) * o, h, 2, .065 * sc, .075 * sc, .85); } w.x += dx * n * step / d; w.z += dz * n * step / d; }
  wheels(id, x, z, a, half = .74, wide = .14) { if (!this.live) return; const w = this.mark(id, x, z); if (!w) return; const dx = x - w.x, dz = z - w.z, d = Math.hypot(dx, dz); if (d < .7) return; w.x = x; w.z = z; if (d > 34) return; const h = Math.atan2(dx, dz), cx = x - dx / 2, cz = z - dz / 2; for (const s of [-half, half]) this.put(cx + Math.cos(h) * s, cz - Math.sin(h) * s, h, 1, wide, d / 2 + .12, .95); this.put(cx, cz, h, 3, 1.5, d / 2 + .8, .38); }
  seed(S) { // so a snowy morning does not open on untouched ground
    const r = mulberry(S.day + 7), day = 6 + clamp(S.pulse?.busy || 0) * 4; for (const l of walkLanes) { const L = Math.hypot(l[2] - l[0], l[3] - l[1]), ux = (l[2] - l[0]) / L, uz = (l[3] - l[1]) / L; for (let i = 0; i < day; i++) { const a = r() * L * .6, b = a + L * (.2 + r() * .6), off = (r() - .5) * 1.7, h = Math.atan2(ux, uz) + (r() > .5 ? Math.PI : 0), ph = r() * 9; let f = 1; for (let q = a; q < Math.min(b, L); q += .8) { f = -f; const o = off + f * .12 + Math.sin(q * .12 + ph) * .3; this.put(l[0] + ux * q + uz * o, l[1] + uz * q - ux * o, h + f * .1, 0, .1, .2, .62 + r() * .3); } } }
    for (const l of driveLanes) { const L = Math.hypot(l[2] - l[0], l[3] - l[1]), ux = (l[2] - l[0]) / L, uz = (l[3] - l[1]) / L, h = Math.atan2(ux, uz), main = L > 200; for (let i = 0; i < (main ? 9 : 4); i++) { const lane = main ? (i % 2 ? 1.95 : -1.95) : 0, ph = r() * 6; for (let q = 0; q < L; q += 5) { const o = lane + Math.sin(q * .06 + ph) * .34; for (const s of [-.74, .74]) this.put(l[0] + ux * (q + 2.5) + uz * (o + s), l[1] + uz * (q + 2.5) - ux * (o + s), h + Math.cos(q * .06 + ph) * .02, 1, .15, 2.7, .7 + r() * .25); } } }
  }
  stroll(r) { // at high speed nobody is drawn walking, but the prints still build up
    const l = walkLanes[Math.floor(r() * walkLanes.length)], L = Math.hypot(l[2] - l[0], l[3] - l[1]), ux = (l[2] - l[0]) / L, uz = (l[3] - l[1]) / L, h = Math.atan2(ux, uz), off = (r() - .5) * 1.8; let f = 1; for (let q = r() * L * .5, e = q + 30; q < Math.min(e, L); q += .8) { f = -f; const o = off + f * .12; this.put(l[0] + ux * q + uz * o, l[1] + uz * q - ux * o, h, 0, .1, .2, .8); }
  }
  update(S, snow, litter, coarse) {
    this.live = snow > .04 || litter > .06; this.tick++; if (this.live && !this.seeded) { this.seeded = 1; this.seed(S); } if (!this.live) { if (this.seeded) { this.seeded = 0; this.owed = 255; this.queue.length = 0; } }
    if (coarse && this.live && this.tick % 3 === 0) this.stroll(Math.random);
    if (this.t0 === undefined || S.t < this.t0) this.t0 = S.t; const mins = S.t - this.t0; this.t0 = S.t; this.owed = Math.min(255, this.owed + mins * (S.weather.k === 'snow' ? 255 / 420 : snow > .04 ? 255 / 9000 : 255 / 2600));
    if (this.tick % 900 === 0) for (const [k, w] of this.who) if (this.tick - w.t > 600) this.who.delete(k);
    const R = this.R; if (this.owed < 2 && !this.n && !this.queue.length && !this.job) return; const was = R.getRenderTarget(), ac = R.autoClear, sh = R.shadowMap.needsUpdate; R.autoClear = false; R.shadowMap.needsUpdate = false; R.setRenderTarget(this.rt);
    // fill in a sixteenth of the picture each frame
    if (this.owed >= 2 && !this.job) { this.job = Math.floor(this.owed); this.owed -= this.job; this.tile = 0; } if (this.job) { const q = this.N / 4, i = this.tile++; this.rt.scissorTest = true; this.rt.scissor.set((i % 4) * q, Math.floor(i / 4) * q, q, q); R.setRenderTarget(this.rt); this.heal.material.uniforms.k.value = this.job / 255; R.render(this.hs, this.cam); this.rt.scissorTest = false; R.setRenderTarget(this.rt); if (this.tile === 16) this.job = 0; }
    if (this.n) { this.g.instanceCount = this.n; this.a.needsUpdate = this.b.needsUpdate = true; R.render(this.sc, this.cam); } this.n = 0; R.setRenderTarget(was); R.autoClear = ac; R.shadowMap.needsUpdate = sh;
    if (this.queue.length) { const q = this.queue, m = Math.min(q.length, MAX * 7); const cut = q.splice(0, m); for (let i = 0; i < m; i += 7) this.put(cut[i], cut[i + 1], cut[i + 2], cut[i + 3], cut[i + 4], cut[i + 5], cut[i + 6]); }
  }
}
