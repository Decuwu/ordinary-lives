// The finishing pass: tilt shift and soft light over the drawn scene. View.draw calls render(V) in place of a plain render.
// The scene is drawn straight to the canvas as before (so blending, colour and smooth edges are unchanged), then copied into a
// texture, blurred at low resolution and laid back over itself. Nothing is converted between colour spaces, so brightness cannot shift.
import * as THREE from '../vendor/three.module.min.js';
import { clamp, lerp, smooth } from './util.js';
import { unitAt } from './services.js';

let on = true, level = 0, slow = 0, last = 0, ema = .016, kit = null, broken = false, focus = .5;
try { on = localStorage.getItem('ol-look') !== '0'; } catch { }
export const postOn = () => on;
export function setPost(v) { on = !!v; level = 0; slow = 0; try { localStorage.setItem('ol-look', on ? '1' : '0'); } catch { } }
export function resize(V) { } // the targets follow the drawing buffer size, checked each frame

const VS = 'varying vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
// how much out of focus a height on screen is
const AMT = 'uniform float uF, uBand, uK; float amt(float y) { return smoothstep(uBand, uBand + .34, abs(y - uF)) * uK; }';
const mat = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + fs, uniforms: u, depthTest: false, depthWrite: false });

function make() {
  const v2 = () => ({ value: new THREE.Vector2() }), f = () => ({ value: 0 }), tx = () => ({ value: null });
  const band = { uF: f(), uBand: f(), uK: f() };
  const down = mat('uniform sampler2D uT; uniform vec2 uPx; void main() { gl_FragColor = .25 * (texture2D(uT, vUv + uPx * vec2(-1., -1.)) + texture2D(uT, vUv + uPx * vec2(1., -1.)) + texture2D(uT, vUv + uPx * vec2(-1., 1.)) + texture2D(uT, vUv + uPx)); }', { uT: tx(), uPx: v2() });
  const GAUSS = 'vec4 c = texture2D(uT, vUv) * .2; for (int i = 1; i <= 4; i++) { float w = i == 1 ? .176 : i == 2 ? .121 : i == 3 ? .065 : .038; vec2 o = uDir * r * float(i) * .25; c += (texture2D(uT, vUv + o) + texture2D(uT, vUv - o)) * w; }';
  const blur = mat(`uniform sampler2D uT; uniform vec2 uDir; ${AMT} void main() { float r = amt(vUv.y); ${GAUSS} gl_FragColor = c; }`, { uT: tx(), uDir: v2(), ...band });
  const glow = mat(`uniform sampler2D uT; uniform vec2 uDir; void main() { float r = 1.; ${GAUSS} gl_FragColor = c; }`, { uT: tx(), uDir: v2() });
  const bright = mat('uniform sampler2D uT; void main() { vec3 c = texture2D(uT, vUv).rgb; float m = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.56, .93, m), 1.); }', { uT: tx() });
  const comp = mat(`uniform sampler2D uS, uH, uQ, uG; uniform float uNight; ${AMT}
    void main() { vec3 c = texture2D(uS, vUv).rgb; float a = amt(vUv.y);
      if (a > .001) { vec3 h = texture2D(uH, vUv).rgb; c = a < .4 ? mix(c, h, a / .4) : mix(h, texture2D(uQ, vUv).rgb, clamp((a - .4) / .4, 0., 1.)); }
      if (uNight > .01) { vec3 g = texture2D(uG, vUv).rgb; c += g * uNight * .85 * (1. - c * .5); }
      float l = dot(c, vec3(.299, .587, .114)); c = clamp(mix(vec3(l), c, 1.09), 0., 1.); c = mix(c, c * c * (3. - 2. * c), .09);
      vec2 d = (vUv - vec2(.5, .53)) * vec2(1.25, 1.05); c = mix(c, c * vec3(.62, .6, .7), smoothstep(.36, .8, length(d)) * .55);
      gl_FragColor = vec4(c, 1.); }`, { uS: tx(), uH: tx(), uQ: tx(), uG: tx(), uNight: f(), ...band });
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const mesh = new THREE.Mesh(tri, comp); mesh.frustumCulled = false; const scene = new THREE.Scene(); scene.add(mesh);
  return { down, blur, glow, bright, comp, mesh, scene, cam: new THREE.Camera(), size: new THREE.Vector2(), key: '', t: {}, checked: false };
}
function targets(R) {
  R.getDrawingBufferSize(kit.size); const w = kit.size.x, h = kit.size.y, key = w + 'x' + h + ':' + level; if (key === kit.key) return; drop(); kit.key = key;
  const full = new THREE.FramebufferTexture(w, h); full.minFilter = full.magFilter = THREE.LinearFilter;
  const d = level ? 2 : 1, rt = k => new THREE.WebGLRenderTarget(Math.max(2, Math.floor(w / k)), Math.max(2, Math.floor(h / k)), { depthBuffer: false });
  kit.t = { full, half: rt(2 * d), qa: rt(4 * d), qb: rt(4 * d), ga: rt(4 * d), gb: rt(4 * d) };
}
function drop() { for (const k in kit.t) kit.t[k].dispose(); kit.t = {}; kit.key = ''; }
function pass(R, m, to) { kit.mesh.material = m; R.setRenderTarget(to); R.render(kit.scene, kit.cam); }

function band(V) { // where on screen (0 bottom, 1 top) to keep sharp, and how hard to blur the rest
  const s = V.span, k = smooth(25, 62, s) * (1 - .62 * smooth(150, 370, s));
  let want = .5 + (V.lift || 0);
  if (V.follow && V.selPos) want = 1 - V.toScreen(V.selPos[0], 1.2, V.selPos[1])[1] / V.h;
  else if (V.unit && V.S) { const u = V.S.units?.find(u => u.id === V.unit); if (u && unitAt(V.S, u, V.o)) want = 1 - V.toScreen(V.o[0], 1.2, V.o[1])[1] / V.h; }
  focus += (clamp(want, .15, .85) - focus) * .2;
  const half = lerp(.3, .16, smooth(25, 75, s)) + .09 * smooth(150, 370, s);
  for (const m of [kit.blur, kit.comp]) { m.uniforms.uF.value = focus; m.uniforms.uBand.value = half; m.uniforms.uK.value = k; }
  return k;
}
// on a phone that cannot keep up, first blur at half the size, then stop for this visit
function watch() {
  const now = performance.now(), dt = (now - last) / 1000; last = now; if (dt > .5 || /shot/.test(location.search)) return;
  ema = ema * .95 + dt * .05; slow = ema > 1 / 24 ? slow + dt : Math.max(0, slow - dt * 2);
  if (slow > 5) { level++; slow = 0; ema = .016; }
}

export function render(V) {
  const R = V.r; R.info.autoReset = false; R.info.reset(); R.setRenderTarget(null); R.render(V.scene, V.cam);
  if (!on || broken || level > 1) { if (kit && kit.key) drop(); return; }
  watch(); if (level > 1) return;
  try {
    kit ||= make(); targets(R); const T = kit.t, night = V.night || 0;
    R.copyFramebufferToTexture(T.full);
    if (!kit.checked) { kit.checked = true; if (R.getContext().getError()) throw new Error('this device cannot copy the picture'); }
    const k = band(V), D = kit.down.uniforms, B = kit.blur.uniforms;
    D.uT.value = T.full; D.uPx.value.set(.5 / T.half.width, .5 / T.half.height); pass(R, kit.down, T.half);
    const rad = 4.6 / (level ? 2 : 1); // blur radius in small pixels at full strength
    if (k > .01) {
      D.uT.value = T.half.texture; D.uPx.value.set(.5 / T.qa.width, .5 / T.qa.height); pass(R, kit.down, T.qa);
      const q = rad * (T.qa.height / 316);
      B.uT.value = T.qa.texture; B.uDir.value.set(q / T.qa.width, 0); pass(R, kit.blur, T.qb);
      B.uT.value = T.qb.texture; B.uDir.value.set(0, q / T.qa.height); pass(R, kit.blur, T.qa);
    }
    if (night > .15) {
      const G = kit.glow.uniforms, q = rad * (T.ga.height / 316);
      kit.bright.uniforms.uT.value = T.half.texture; pass(R, kit.bright, T.gb);
      G.uT.value = T.gb.texture; G.uDir.value.set(q / T.ga.width, 0); pass(R, kit.glow, T.ga);
      G.uT.value = T.ga.texture; G.uDir.value.set(0, q / T.ga.height); pass(R, kit.glow, T.gb);
    }
    const C = kit.comp.uniforms; C.uS.value = T.full; C.uH.value = T.half.texture; C.uQ.value = T.qa.texture; C.uG.value = T.gb.texture; C.uNight.value = night > .15 ? night : 0;
    pass(R, kit.comp, null);
  } catch (e) { // fall back to the plain picture
    console.warn(e); broken = true; R.setRenderTarget(null); R.render(V.scene, V.cam);
  }
}
