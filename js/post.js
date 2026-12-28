// The finishing pass. The scene is drawn in high dynamic range with its depth, then gets, in order: soft contact shading in corners,
// reflections in wet ground, glow round bright things, a real miniature lens (blur by distance from the plane in focus, with round
// highlights), and a film curve with the colours of the hour. On a phone that cannot keep up it steps down by itself.
// Ground writes "how mirror-like am I" into alpha as 1 - wetness; everything else leaves alpha at 1.
import * as THREE from '../vendor/three.module.min.js';
import { clamp, lerp, smooth } from './util.js';
import { unitAt } from './services.js';

let on = true, level = 0, slow = 0, last = 0, ema = .016, kit = null, broken = false, focus = 0;
try { on = localStorage.getItem('ol-look') !== '0'; } catch { }
export const postOn = () => on;
export function setPost(v) { on = !!v; level = 0; slow = 0; try { localStorage.setItem('ol-look', on ? '1' : '0'); } catch { } }
export function resize() { } // the targets follow the drawing buffer, checked each frame
export const grade = { exposure: 1, warm: 0, night: 0, blur: 1 }; // set by View.light; photo mode may change blur

const VS = 'varying vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const mat = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
const U = v => ({ value: v ?? null }), v2 = () => U(new THREE.Vector2());

function make() {
  const cam = { uD: U(), uNF: v2(), uSpan: U(100), uAsp: U(1) };
  const DEP = 'uniform sampler2D uD; uniform vec2 uNF; uniform float uSpan, uAsp; float dep(vec2 p) { return uNF.x + texture2D(uD, p).r * (uNF.y - uNF.x); }'; // metres from the camera (the view is parallel, so depth is linear)
  const RND = 'float rnd(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }';
  // corners and the ground under things: how much of the sky is hidden
  const ao = mat(`${DEP} ${RND} uniform vec2 uPx; void main() { float d = dep(vUv); vec2 m = vec2(uSpan * uAsp, uSpan);
      float r1 = dep(vUv + vec2(uPx.x, 0.)) - d, r2 = d - dep(vUv - vec2(uPx.x, 0.)), u1 = dep(vUv + vec2(0., uPx.y)) - d, u2 = d - dep(vUv - vec2(0., uPx.y));
      float gx = (abs(r1) < abs(r2) ? r1 : r2) / (uPx.x * m.x), gy = (abs(u1) < abs(u2) ? u1 : u2) / (uPx.y * m.y); vec3 n = normalize(vec3(gx, gy, 1.));
      float R = clamp(uSpan * .022, .7, 5.5), a0 = rnd(gl_FragCoord.xy) * 6.2832, o = 0.; for (int i = 0; i < 14; i++) { float f = (float(i) + .5) / 14., a = a0 + float(i) * 2.4; vec2 q = vec2(cos(a), sin(a)) * sqrt(f) * R; float e = d - dep(vUv + q / m); vec3 v = vec3(q, e); float l = length(v); o += max(0., dot(v, n) - .03 * R - uPx.y * uSpan * 1.6) / (l + .001) * smoothstep(R * 2.2, R * .6, abs(e)); }
      gl_FragColor = vec4(clamp(1. - o / 14. * 1.9, 0., 1.), d / uNF.y, 0., 1.); }`, { ...cam, uPx: v2() });
  const aob = mat(`uniform sampler2D uT; uniform vec2 uDir; uniform float uTol; void main() { vec4 c = texture2D(uT, vUv); float s = c.r, w = 1.; for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec4 q = texture2D(uT, vUv + uDir * float(i)); float k = max(0., 1. - abs(q.g - c.g) * uTol); s += q.r * k; w += k; } gl_FragColor = vec4(s / w, c.g, 0., 1.); }`, { uT: U(), uDir: v2(), uTol: U(300) });
  // light the scene with the shading, and mirror it in wet ground: with a parallel camera a reflection always runs straight up the screen
  const lit = mat(`${DEP} ${RND} uniform sampler2D uS, uA, uN; uniform float uUp, uIn, uRef, uT; uniform vec3 uSky, uAoC; void main() { vec4 s = texture2D(uS, vUv); vec3 c = s.rgb; float a = texture2D(uA, vUv).r;
      float wet = clamp(1. - s.a, 0., 1.); if (wet > .01 && uRef > .01) { float d = dep(vUv), best = 0.; vec2 wv = vec2((vUv.x - .5) * uSpan * uAsp, (vUv.y - .5) * uSpan); float rip = (texture2D(uN, wv * .21 + uT * .01).r - texture2D(uN, wv * .37 - uT * .013).r) * .022 * min(1., 60. / uSpan); vec3 r = uSky; float j = rnd(gl_FragCoord.xy), T = min(34., uSpan * .6);
        for (int i = 0; i < 44; i++) { float t = pow((float(i) + .35 + j * .4) / 44., 1.4) * T + .05; vec2 p = vUv + vec2(rip * (1. + t * .12), t * uUp / uSpan); if (p.y > 1.) break; float q = dep(p), e = d + t * uIn; if (q < e - .06 && q > e - 7.) { vec2 sp = vec2(.0016, .0011) * (1. + t * .16); r = (min(texture2D(uS, p).rgb, vec3(6.)) * 2. + min(texture2D(uS, p + sp).rgb, vec3(6.)) + min(texture2D(uS, p - sp).rgb, vec3(6.)) + min(texture2D(uS, p + vec2(sp.x, -sp.y)).rgb, vec3(6.)) + min(texture2D(uS, p + vec2(-sp.x, sp.y)).rgb, vec3(6.))) / 6.; best = 1. - smoothstep(T * .55, T, t) * .7; break; } }
        c = mix(c, mix(uSky * .55, r, best), wet * uRef); }
      c *= mix(uAoC, vec3(1.), a); gl_FragColor = vec4(min(c, vec3(40.)), dep(vUv)); }`, { ...cam, uS: U(), uA: U(), uN: U(), uUp: U(0), uIn: U(0), uRef: U(0), uT: U(0), uSky: U(new THREE.Color()), uAoC: U(new THREE.Color('#77709a')) });
  const down = mat('uniform sampler2D uT; uniform vec2 uPx; uniform float uCut; void main() { vec3 c = texture2D(uT, vUv).rgb * .5; for (int i = 0; i < 4; i++) c += texture2D(uT, vUv + uPx * vec2(i % 2 == 0 ? -1. : 1., i < 2 ? -1. : 1.)).rgb * .125; if (uCut > 0.) { float m = max(c.r, max(c.g, c.b)); c *= smoothstep(uCut, uCut * 2.6, m) / (1. + m * .06); } gl_FragColor = vec4(c, 1.); }', { uT: U(), uPx: v2(), uCut: U(0) });
  const up = mat('uniform sampler2D uT; uniform vec2 uPx; void main() { vec3 c = texture2D(uT, vUv).rgb * .25; for (int i = 0; i < 4; i++) { c += texture2D(uT, vUv + uPx * vec2(i % 2 == 0 ? -1. : 1., i < 2 ? -1. : 1.)).rgb * .0625; c += texture2D(uT, vUv + uPx * (i == 0 ? vec2(1.5, 0.) : i == 1 ? vec2(-1.5, 0.) : i == 2 ? vec2(0., 1.5) : vec2(0., -1.5))).rgb * .125; } gl_FragColor = vec4(c, 1.); }', { uT: U(), uPx: v2() }); up.blending = THREE.AdditiveBlending; up.transparent = true;
  // the lens. Sharp things in front keep their edges; blur grows with distance from the plane in focus
  const LENS = 'uniform float uFocus, uBand, uK; float coc(float d) { return smoothstep(0., 1., (abs(d - uFocus) - uBand) / (uBand * 2.4)) * uK; }';
  const dof = mat(`${LENS} ${RND} uniform sampler2D uT; uniform vec2 uR; void main() { vec4 c = texture2D(uT, vUv); float k = coc(c.a); vec3 s = c.rgb; float w = 1., mk = k; if (uK > .01) { float a0 = rnd(gl_FragCoord.xy) * 1.2; for (int i = 1; i < 34; i++) { float f = sqrt(float(i) / 33.), a = a0 + float(i) * 2.39996; vec4 q = texture2D(uT, vUv + vec2(cos(a), sin(a)) * f * uR * max(k, .12)); float kq = coc(q.a), g = smoothstep(f * k - .12, f * k + .02, q.a > c.a ? min(kq, k) : kq); g *= 1. + 1.6 * smoothstep(.8, 3., max(q.r, max(q.g, q.b))); s += q.rgb * g; w += g; } } gl_FragColor = vec4(s / w, k); }`, { uT: U(), uR: v2(), uFocus: U(600), uBand: U(20), uK: U(1) });
  const comp = mat(`${LENS} ${RND} uniform sampler2D uS, uB, uG; uniform float uGlow, uExp, uNight, uWarm, uT, uFade; uniform vec3 uFadeC; uniform vec2 uBx; uniform sampler2D uN;
    vec3 film(vec3 x) { x *= .74; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
    void main() { vec4 s = texture2D(uS, vUv); vec3 b = texture2D(uB, vUv).rgb * .4; for (int i = 0; i < 4; i++) b += texture2D(uB, vUv + uBx * (i == 0 ? vec2(1., .4) : i == 1 ? vec2(-1., -.4) : i == 2 ? vec2(-.4, 1.) : vec2(.4, -1.))).rgb * .15; float k = coc(s.a); vec3 c = mix(s.rgb, b, smoothstep(.02, .3, k));
      c += texture2D(uG, vUv).rgb * uGlow; vec2 d = (vUv - vec2(.5, .53)) * vec2(1.1, 1.); c *= 1. - smoothstep(.34, .86, length(d)) * .42; c = film(c * uExp);
      float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, 1.16 - uNight * .06); // a little richer than life, as paint on a model is
      c += (1. - l) * (1. - l) * mix(vec3(-.004, .001, .012), vec3(-.004, .002, .02), uNight) + l * l * vec3(.02, .008, -.018) * (1. + uWarm);
      if (uFade > .001) { vec2 q = (vUv - .5) * vec2(.55, 1.1); float n = texture2D(uN, q * .32 / (1. + uFade * .5) + .5).r * .65 + texture2D(uN, q * .9 + .2).r * .35; float f = smoothstep(-.16, .16, uFade * 1.5 - .25 - n + (length(q) - .3) * .3 * (1. - uFade)); c = mix(c, uFadeC * uFadeC * (.8 + n * .4), clamp(f, 0., 1.)); } c = pow(max(c, 0.), vec3(1. / 2.2)); c = mix(c, c * c * (3. - 2. * c), .08); c += (rnd(gl_FragCoord.xy + uT * 60.) - .5) * .014; gl_FragColor = vec4(c, 1.); }`,
    { uS: U(), uB: U(), uG: U(), uGlow: U(.1), uExp: U(1), uNight: U(0), uWarm: U(0), uT: U(0), uFade: U(0), uN: U(), uFadeC: U(new THREE.Color('#dfe6ef')), uBx: v2(), uFocus: dof.uniforms.uFocus, uBand: dof.uniforms.uBand, uK: dof.uniforms.uK });
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const mesh = new THREE.Mesh(tri, comp); mesh.frustumCulled = false; const scene = new THREE.Scene(); scene.add(mesh);
  return { cam3: new THREE.Camera(), cam, ao, aob, lit, down, up, dof, comp, mesh, scene, size: new THREE.Vector2(), key: '', t: {} };
}
function targets(R) {
  R.getDrawingBufferSize(kit.size); const w = kit.size.x, h = kit.size.y, key = w + 'x' + h + ':' + level; if (key === kit.key) return; drop(); kit.key = key; const T = kit.t;
  const rt = (k, o = {}) => new THREE.WebGLRenderTarget(Math.max(2, Math.round(w / k)), Math.max(2, Math.round(h / k)), { depthBuffer: false, type: THREE.HalfFloatType, ...o }), d = level ? 2 : 1;
  const depth = new THREE.DepthTexture(w, h, THREE.UnsignedInt248Type); depth.format = THREE.DepthStencilFormat; depth.minFilter = depth.magFilter = THREE.NearestFilter;
  T.main = rt(1, { depthBuffer: true, stencilBuffer: true, samples: level ? 2 : 4, depthTexture: depth }); T.lit = rt(1); T.a = rt(2 * d); T.b = rt(2 * d); T.dof = rt(2 * d); for (let i = 0; i < 6; i++) T['g' + i] = rt(2 << i);
}
function drop() { for (const k in kit.t) { kit.t[k].depthTexture?.dispose(); kit.t[k].dispose(); } kit.t = {}; kit.key = ''; }
function pass(R, m, to, clear = true) { kit.mesh.material = m; R.setRenderTarget(to); R.autoClear = clear; R.render(kit.scene, kit.cam3); R.autoClear = true; }
export const fade = { k: 0, color: '#dfe6ef' }; // clouds between the levels of the map

function lens(V, cam) { // where the plane in focus is, how deep it is and how strong the blur
  const s = V.focusSpan || V.span, L = kit.dof.uniforms, dir = new THREE.Vector3(), p = new THREE.Vector3(), o = V.o; let fx = 0, fz = 0, x = V.x, z = V.z, y = 0; if (V.level) { x = V.tx; z = V.tz; y = V.ty || 0; }
  else if (V.follow && V.selPos) { x = V.selPos[0]; z = V.selPos[1]; } else if (V.unit && V.S) { const u = V.S.units?.find(u => u.id === V.unit); if (u && unitAt(V.S, u, o)) { x = o[0]; z = o[1]; } }
  cam.getWorldDirection(dir); p.set(x, y, z).sub(cam.position); const want = p.dot(dir) - (V.level ? 0 : (V.lift || 0) * s * 1.54); focus += (want - focus) * (Math.abs(want - focus) > s ? 1 : .2);
  L.uFocus.value = focus; L.uBand.value = s * (V.level === 2 ? .3 : lerp(.34, .24, smooth(20, 80, s)) + .1 * smooth(240, 600, s)); L.uK.value = grade.blur * (V.level === 2 ? .4 : V.level ? .9 : smooth(14, 50, s) * (1 - .45 * smooth(260, 640, s)) * .92 + .08);
}
// first ease off, then stop for this visit
function watch() {
  const now = performance.now(), dt = (now - last) / 1000; last = now; if (dt > .5 || /shot/.test(location.search)) return;
  ema = ema * .95 + dt * .05; slow = ema > 1 / 24 ? slow + dt : Math.max(0, slow - dt * 2);
  if (slow > 6) { level++; slow = 0; ema = .016; }
}

export function render(V, scene = V.scene, cam = V.cam) {
  const R = V.r; R.info.autoReset = false; R.info.reset(); R.toneMappingExposure = grade.exposure * .8;
  if (!on || broken || level > 1) { R.setRenderTarget(null); R.render(scene, cam); if (kit && kit.key) drop(); return; }
  watch(); 
  try {
    kit ||= make(); targets(R); const T = kit.t, C = kit.cam, span = (cam.top - cam.bottom), w = T.main.width, h = T.main.height, night = grade.night;
    R.setRenderTarget(T.main); R.render(scene, cam);
    C.uD.value = T.main.depthTexture; C.uNF.value.set(cam.near, cam.far); C.uSpan.value = span; C.uAsp.value = w / h; lens(V, cam);
    kit.ao.uniforms.uPx.value.set(1 / w, 1 / h); pass(R, kit.ao, T.a); const B = kit.aob.uniforms; B.uTol.value = cam.far / clamp(span * .03, 1, 12); B.uT.value = T.a.texture; B.uDir.value.set(1 / T.a.width, 0); pass(R, kit.aob, T.b); B.uT.value = T.b.texture; B.uDir.value.set(0, 1 / T.a.height); pass(R, kit.aob, T.a);
    const L = kit.lit.uniforms, el = V.level ? .6 : 33 * Math.PI / 180, se = Math.sin(el), ce = Math.cos(el); L.uS.value = T.main.texture; L.uA.value = T.a.texture; L.uN.value = V.noise; L.uUp.value = 2 * se * ce; L.uIn.value = ce * ce - se * se; L.uRef.value = V.level ? 0 : 1; L.uT.value = performance.now() / 1000 % 1000; L.uSky.value.copy(V.skyC || V.scene.background); L.uAoC.value.set('#77709a').lerp(new THREE.Color('#2a2c4c'), night); pass(R, kit.lit, T.lit);
    // glow
    const D = kit.down.uniforms; D.uCut.value = lerp(1.15, .75, night); let src = T.lit; for (let i = 0; i < 6; i++) { const t = T['g' + i]; D.uT.value = src.texture; D.uPx.value.set(1 / src.width, 1 / src.height); pass(R, kit.down, t); D.uCut.value = 0; src = t; }
    const P = kit.up.uniforms; for (let i = 5; i > 0; i--) { const s = T['g' + i]; P.uT.value = s.texture; P.uPx.value.set(1 / s.width, 1 / s.height); pass(R, kit.up, T['g' + (i - 1)], false); }
    const F = kit.dof.uniforms, rad = .021; F.uT.value = T.lit.texture; F.uR.value.set(rad * h / w, rad); pass(R, kit.dof, T.dof);
    const c = kit.comp.uniforms; c.uS.value = T.lit.texture; c.uB.value = T.dof.texture; c.uG.value = T.g0.texture; c.uBx.value.set(1 / T.dof.width, 1 / T.dof.height); c.uGlow.value = lerp(.05, .13, night); c.uExp.value = grade.exposure; c.uNight.value = night; c.uWarm.value = grade.warm; c.uT.value = L.uT.value % 1; c.uFade.value = clamp(fade.k); c.uN.value = V.noise; c.uFadeC.value.set(fade.color); pass(R, kit.comp, null);
  } catch (e) { // fall back to the plain picture
    console.warn(e); broken = true; R.setRenderTarget(null); R.render(scene, cam);
  }
}
