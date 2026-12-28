// Sound made in code, no files. Starts after the first touch, and only if the player has it switched on.
import { clamp, smooth, minOf, hash } from './util.js';
import { COAST, SHORE } from './world.js';
import { unitAt } from './services.js';

let on = false, ac = null, out = null, noise = null, L = null, G = null, waiting = false;
let birdAt = 0, clankAt = 0, boomed = null;
const at = [0, 0, 0];
try { on = localStorage.getItem('ol-sound') === '1'; } catch { }
export const isOn = () => on;

export function toggle(v) {
  on = !!v; try { localStorage.setItem('ol-sound', on ? '1' : '0'); } catch { }
  if (on) start(); else if (ac) ac.suspend();
}
// browsers only let sound start from a touch
function arm() {
  if (waiting || typeof document === 'undefined') return; waiting = true;
  const go = () => { waiting = false; removeEventListener('pointerdown', go, true); removeEventListener('keydown', go, true); if (on) start(); };
  addEventListener('pointerdown', go, true); addEventListener('keydown', go, true);
}
function start() {
  try {
    if (!ac) build(); if (ac.state === 'suspended') ac.resume();
  } catch (e) { console.warn(e); ac = null; on = false; }
}
function build() {
  const C = window.AudioContext || window.webkitAudioContext; ac = new C();
  out = ac.createGain(); out.gain.value = .55; const comp = ac.createDynamicsCompressor(); out.connect(comp); comp.connect(ac.destination);
  // four seconds of soft noise, shared by everything that hisses or rumbles
  noise = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate); const d = noise.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = (b + .04 * (Math.random() * 2 - 1)) * .985; d[i] = b * 2.2 + (Math.random() * 2 - 1) * .18; }
  const bed = (type, freq, q = .7) => { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(out); s.start(0, Math.random() * 4); return { f, g }; };
  L = { murmur: bed('bandpass', 430, 1.1), chatter: bed('bandpass', 950, 2.4), traffic: bed('lowpass', 190), wind: bed('bandpass', 320, .9), rain: bed('highpass', 1800), sea: bed('lowpass', 520), dig: bed('lowpass', 120, 2) };
  // crickets: a high note chopped into chirps
  const osc = (type, f) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.start(); return o; }, gain = v => { const g = ac.createGain(); g.gain.value = v; return g; };
  { const o = osc('sine', 4300), chop = gain(.5), lfo = osc('square', 14), depth = gain(.5), g = gain(0); lfo.connect(depth); depth.connect(chop.gain); o.connect(chop); chop.connect(g); g.connect(out); L.cricket = { g }; }
  // two voices for sirens, each placed left or right
  L.sirens = [0, 1].map(i => { const o = osc('triangle', 700), f = ac.createBiquadFilter(), g = gain(0), pan = ac.createStereoPanner ? ac.createStereoPanner() : gain(1); f.type = 'lowpass'; f.frequency.value = 1800; o.connect(f); f.connect(g); g.connect(pan); pan.connect(out); return { o, g, pan }; });
}
const set = (param, v, secs = .6) => param.setTargetAtTime(v, ac.currentTime, secs);
function blip(freq, to, len, vol, type = 'sine', pan = 0, when = 0) {
  const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.02, len / 3)); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g);
  if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(out); } else g.connect(out); o.start(t); o.stop(t + len + .05);
}
function rumble(vol) {
  const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.setValueAtTime(260, t); f.frequency.exponentialRampToValueAtTime(45, t + 6);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .25); g.gain.exponentialRampToValueAtTime(.001, t + 7); s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + 7.2);
}
// where something sits from the middle of the view: how loud, and how far left or right
function place(V, x, z) {
  const dx = x - V.x, dz = z - V.z, a = Math.PI / 4 + V.rotV * Math.PI / 2, side = dx * Math.cos(a) - dz * Math.sin(a), far = Math.hypot(dx, dz);
  return { pan: clamp(side / (V.span * .5 + 20), -.9, .9), vol: 1 / (1 + Math.pow(far / (45 + V.span * .35), 2)) };
}
export function update(g) {
  if (!G) { G = g; document.addEventListener('visibilitychange', () => { if (ac && document.hidden) ac.suspend(); }); if (on) arm(); }
  if (!on || !ac) return; const S = g.S, V = g.V; if (!S || !V) return;
  if (document.hidden || !g.speed) { if (ac.state === 'running') ac.suspend(); return; } if (ac.state === 'suspended') { ac.resume(); return; }
  const t = ac.currentTime, fast = !!V.coarse, near = 1 - .6 * smooth(70, 330, V.span), detail = fast ? 0 : 1, night = V.night || 0, W = S.weather, h = minOf(S.t) / 60, season = S.season?.s ?? 0;
  const people = fast ? 90 : V.pm.count, cars = fast ? 25 : V.cm.count, crowd = clamp(people / 260) * near;
  set(L.murmur.g.gain, crowd * .2); set(L.chatter.g.gain, crowd * crowd * .05 * detail); set(L.chatter.f.frequency, 800 + 400 * Math.sin(t * .7) + 150 * Math.sin(t * 2.3), .3);
  set(L.traffic.g.gain, (S.laws.cars ? clamp(cars / 130) : 0) * .32 * near);
  const gust = .5 + .3 * Math.sin(t * .23) + .2 * Math.sin(t * .61); set(L.wind.g.gain, (.025 + (W.k === 'rain' || W.k === 'snow' ? .1 : W.k === 'cloud' ? .05 : 0)) * (.5 + gust) * (1.6 - near)); set(L.wind.f.frequency, 240 + gust * 260, 1);
  set(L.rain.g.gain, W.k === 'rain' ? .14 : 0, 1.2);
  const coast = COAST ? clamp(1 - Math.max(0, SHORE - V.z) / 130) : 0; set(L.sea.g.gain, coast * (.16 + .12 * Math.sin(t * .8) * Math.sin(t * .29 + 1)), .5);
  set(L.cricket.g.gain, night > .6 && W.temp > 11 && W.k !== 'rain' && !fast ? .006 * near * (Math.sin(t * .9) > -.2 ? 1 : 0) : 0, .15);
  // birds by day, fewer in winter and in the wet
  if (t > birdAt) {
    birdAt = t + .6 + Math.random() * 3 + (season < -.3 ? 4 : 0);
    if (detail && night < .25 && W.k !== 'rain' && h > 5 && h < 20) { const base = 2400 + Math.random() * 1900, pan = Math.random() * 1.6 - .8, n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) blip(base * (1 + Math.random() * .12), base * (.8 + Math.random() * .5), .07 + Math.random() * .08, .018 * near * (h < 9 ? 1.6 : 1), 'sine', pan, i * .13); }
  }
  // sirens: the two loudest units out on a call, two notes taking turns
  let n = 0, a = null, b = null;
  if (detail) for (const u of S.units || []) if (u.state === 'out' && u.svc !== 'army' && unitAt(S, u, at)) { const q = place(V, at[0], at[1]); q.id = u.id; q.svc = u.svc; if (!a || q.vol > a.vol) { b = a; a = q; } else if (!b || q.vol > b.vol) b = q; n++; }
  for (let i = 0; i < 2; i++) {
    const s = L.sirens[i], q = i ? b : a; if (!q) { set(s.g.gain, 0, .2); continue; }
    const slow = q.svc === 'fire' ? .55 : q.svc === 'ambulance' ? .75 : .45, high = Math.floor((t + hash(q.id) * 2) / slow) % 2;
    set(s.o.frequency, (q.svc === 'fire' ? 520 : 650) * (high ? 1.33 : 1), .03); set(s.g.gain, .085 * q.vol * (.4 + .6 * near), .25); if (s.pan.pan) set(s.pan.pan, q.pan, .2);
  }
  // building work
  let site = null; if (detail) for (const s of S.sites || []) { const q = place(V, s.x, s.z); if (!site || q.vol > site.vol) { site = q; site.stage = s.stage; } }
  set(L.dig.g.gain, site && h > 7 && h < 18 ? .3 * site.vol * near * (.6 + .4 * Math.sin(t * 1.9)) : 0, .3);
  if (t > clankAt) { clankAt = t + .35 + Math.random() * 1.6; if (site && h > 7 && h < 18 && site.vol * near > .12) { const f = 500 + Math.random() * 1400; blip(f, f * .7, .12, .05 * site.vol * near, 'square', site.pan); } }
  // the ground shakes
  const D = S.dis; if (D && D.boom !== undefined && D.boom !== boomed) { if (S.t - D.boom < 60) rumble(.9); boomed = D.boom; }
}
