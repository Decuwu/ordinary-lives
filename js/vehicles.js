// Things the services and builders put on the streets: emergency and army vehicles, tape and barriers, cranes, diggers, scaffolding.
// Reads S.units, S.incidents and S.sites (shapes at the top of services.js and works.js). unitAt(S, u, o) in services.js gives a vehicle's place.
// Also the small things people carry (dog, pushchair, bag, cigarette) and, at an hour a second or faster, the soft flow that stands in for crowds.
import * as THREE from '../vendor/three.module.min.js';
import { clamp, lerp, smooth, hash, minOf } from './util.js';
import { COAST, SHORE, buildings, walkLanes, driveLanes } from './world.js';
import { LOCAL } from './country.js';
import { unitAt } from './services.js';
import { Geo } from './build3d.js';
import { softTex } from './paint.js';

// boxes to one mesh. part: 2 keeps its own colour, 3 headlamp, 4 tail lamp (the car paint material lights these at night)
function model(list, part = 2) {
  const G = new Geo(), pt = []; for (const [k, ...a] of list) { const n = G.p.length / 3; G.box(...a); for (let i = n; i < G.p.length / 3; i++) pt.push(k || part); }
  const g = G.geometry(); g.setAttribute('aPart', new THREE.Float32BufferAttribute(pt, 1)); return g;
}
const TYRE = '#1b1920', GLASS = '#2a3448';
const wheels = (hw, zs, s = .7) => zs.flatMap(z => [[0, -hw, 0, z, .26, s, s, TYRE], [0, hw, 0, z, .26, s, s, TYRE], [0, -hw - .02, s * .3, z, .24, s * .4, s * .4, '#8d8a92'], [0, hw + .02, s * .3, z, .24, s * .4, s * .4, '#8d8a92']]);
const lamps = (hw, f, b, y = .62) => [[3, -hw, y, f, .34, .18, .08, '#fff4d6'], [3, hw, y, f, .34, .18, .08, '#fff4d6'], [4, -hw, y, b, .26, .16, .06, '#d8402f'], [4, hw, y, b, .26, .16, .06, '#d8402f']];
// a stripe of alternating squares along both sides
const checker = (hw, y, z0, z1, a, b, h = .3) => { const out = [], n = Math.round((z1 - z0) / .45), w = (z1 - z0) / n; for (let i = 0; i < n; i++) for (const s of [-1, 1]) out.push([0, s * hw, y, z0 + (i + .5) * w, .04, h, w, i % 2 ? a : b]); return out; };
const van = (body, roof = body) => [[0, 0, .42, -.4, 1.92, 1.7, 3.5, body], [0, 0, .42, 1.95, 1.92, .72, 1.3, body], [0, 0, 1.14, 1.72, 1.86, .82, .84, GLASS, 0, .94, .7], [0, 0, 1.96, 1.55, 1.82, .14, .7, body], [0, 0, 2.12, -.4, 1.8, .08, 3.3, roof], [0, 0, .3, 2.66, 1.9, .2, .1, '#8d8a92'], ...wheels(.85, [1.7, -1.35], .74), ...lamps(.66, 2.62, -2.17, .72)];
// every vehicle: its boxes, and where the flashing lamps sit [half spread, height, forward], or none
const MODELS = {
  police: { L: 4.4, bar: [.36, 1.52, -.2], boxes: [[0, 0, .34, 0, 1.72, .52, 4.1, '#e8e8ea', 0, .97, .985], [0, 0, .86, -.18, 1.54, .1, 2.6, '#e8e8ea'], [0, 0, .9, -.2, 1.52, .5, 2.35, GLASS, 0, .84, .72], [0, 0, 1.38, -.2, 1.3, .08, 1.72, '#eef0f2'], [0, 0, 1.45, -.2, 1.1, .06, .35, '#2b2f3a'], ...checker(.87, .5, -1.9, 1.9, '#2450b4', '#e6d84a'), [0, 0, .87, 1.45, .9, .03, .7, '#2450b4'], [0, 0, .3, 2.05, 1.7, .16, .14, '#4a4750'], [0, 0, .3, -2.05, 1.7, .16, .14, '#4a4750'], ...wheels(.76, [1.25, -1.25], .62), ...lamps(.56, 2.04, -2.07, .56)] },
  police_van: { L: 5, bar: [.55, 2.24, 1.35], boxes: [...van('#e8e8ea'), ...checker(.98, .78, -2.1, 1.3, '#2450b4', '#e6d84a', .42), [0, 0, 1.5, -2.17, 1.3, .45, .05, GLASS]] },
  van: { L: 5, boxes: [...van('#9aa0a8', '#b9bcc2'), [0, 0, 1.1, -.4, 1.95, .06, 3.4, '#6d737d']] },
  prison: { L: 5.6, bar: [.6, 2.3, 1.35], boxes: [...van('#3a4256', '#e0ded8'), ...[-1.7, -.8, .1].flatMap(z => [[0, -.97, 1.55, z, .04, .32, .42, '#10131c'], [0, .97, 1.55, z, .04, .32, .42, '#10131c']]), ...checker(.98, .8, -2.1, 1.3, '#d8d8dc', '#3a4256', .2)] },
  ambulance: { L: 5.6, bar: [.66, 2.62, 1.15], boxes: [[0, 0, .42, 1.95, 1.94, .72, 1.3, '#e8d84e'], [0, 0, 1.14, 1.72, 1.88, .86, .84, GLASS, 0, .94, .7], [0, 0, 2, 1.45, 1.86, .3, .9, '#e8d84e'], [0, 0, .42, -.6, 2.16, 2.14, 3.5, '#eceae4'], [0, 0, 2.56, -.6, 2, .08, 3.3, '#e8d84e'], ...checker(1.09, .72, -2.3, 1.1, '#2f8a5a', '#e8d84e', .42), ...[-1.09, 1.09].flatMap(x => [[0, x, 1.5, -.9, .05, .7, .22, '#c8362e'], [0, x, 1.74, -.9, .05, .22, .7, '#c8362e']]), [0, 0, .9, -2.37, 1.6, 1.3, .04, '#d8a23a'], ...wheels(.9, [1.75, -1.5], .8), ...lamps(.68, 2.62, -2.37, .72)] },
  fire: { L: 8.6, bar: [.78, 2.95, 2.9], boxes: [[0, 0, .55, 2.85, 2.3, 2.2, 2.2, '#c23329'], [0, 0, 1.7, 3.5, 2.34, .82, .94, GLASS], [0, 0, 2.75, 2.85, 2.2, .14, 2.05, '#a82a22'], [0, 0, .55, -1, 2.3, 1.75, 5.2, '#c23329'], ...[-2.8, -1.3, .2].flatMap(z => [[0, -1.17, .8, z, .03, 1.3, 1.3, '#c9ccd2'], [0, 1.17, .8, z, .03, 1.3, 1.3, '#c9ccd2']]), ...checker(1.18, .58, -3.5, 3.9, '#e6d84a', '#c23329', .2), [0, -.55, 2.62, -.6, .12, .16, 6.4, '#d9dbe0'], [0, .55, 2.62, -.6, .12, .16, 6.4, '#d9dbe0'], ...Array.from({ length: 13 }, (_, i) => [0, 0, 2.66, -3.6 + i * .5, 1.1, .07, .08, '#d9dbe0']), [0, 0, 2.3, -3.4, 1.4, .34, .5, '#55525a'], [0, 0, .4, 4.05, 2.3, .4, .16, '#d9dbe0'], ...wheels(1.05, [2.9, -1.3, -2.7], 1), ...lamps(.8, 3.98, -3.62, .9)] },
  rescue: { L: 6.6, bar: [.66, 2.62, 1.95], boxes: [[0, 0, .55, 2.05, 2.1, 1.9, 1.7, '#d9762a'], [0, 0, 1.5, 2.56, 2.14, .76, .72, GLASS], [0, 0, .55, -.9, 2.14, .5, 4.1, '#d9762a'], [0, 0, 1.05, -.2, 2.1, 1.1, 2.2, '#d9762a'], ...checker(1.08, .66, -2.8, 2.8, '#e8e8ea', '#d9762a', .28), [0, 0, 1.05, -2.2, 1.6, .5, 1.1, '#4a4750'], [0, 0, 1.55, -2.35, .2, 1.4, .2, '#3a3840'], [0, 0, 2.85, -1.7, .18, .18, 1.5, '#3a3840'], [0, 0, 2.3, -.2, 1.3, .12, 2, '#c9ccd2'], ...wheels(.98, [2, -1.1, -2.3], .94), ...lamps(.72, 2.93, -2.98, .84)] },
  truck: { L: 6.8, bar: [.6, 2.75, 2.1], boxes: [[0, 0, .7, 2.3, 2.2, 1.35, 1.6, '#596340'], [0, 0, 2.05, 2.1, 2.1, .6, 1.2, GLASS, 0, .95, .8], [0, 0, 2.65, 2.05, 2.02, .12, 1.05, '#596340'], [0, 0, .7, -1, 2.3, .55, 4.6, '#4c5536'], [0, 0, 1.25, -1.1, 2.24, 1.2, 4.2, '#6f7350'], [0, 0, 2.45, -1.1, 2.24, .45, 4.2, '#6f7350', 0, .62, .98], [0, 0, 1.45, -3.22, 1.5, .85, .04, '#2b2c20'], [0, -1.13, 1.7, -1, .03, .42, .42, '#e6e0d4'], [0, 1.13, 1.7, -1, .03, .42, .42, '#e6e0d4'], ...wheels(1.02, [2.3, -1.2, -2.7], 1.06), ...lamps(.74, 3.12, -3.34, .9)] },
  tank: { L: 7, boxes: [[0, -1.35, 0, 0, .7, .9, 5.6, '#2f3026', 0, 1, .86], [0, 1.35, 0, 0, .7, .9, 5.6, '#2f3026', 0, 1, .86], ...[-2.1, -1.05, 0, 1.05, 2.1].flatMap(z => [[0, -1.72, .14, z, .06, .6, .6, '#55563f'], [0, 1.72, .14, z, .06, .6, .6, '#55563f']]), [0, 0, .5, 0, 2.3, .8, 5.4, '#616a43', 0, 1, .9], [0, -1.38, .92, 0, .8, .12, 5.5, '#566039'], [0, 1.38, .92, 0, .8, .12, 5.5, '#566039'], [0, 0, 1.3, -.4, 1.95, .7, 2.5, '#6a7349', 0, .72, .8], [0, .35, 2, -.7, .7, .2, .7, '#525a37'], [0, 0, 1.55, 2.5, .24, .24, 3.6, '#525a37'], [0, 0, 1.52, 4.35, .34, .32, .4, '#3f452b'], [0, -.7, 2, -1.2, .05, 1.5, .05, '#2b2830'], ...lamps(.8, 2.72, -2.72, .92)] },
  lifeboat: { L: 8.5, bar: [.3, 3.05, -.6], boxes: [[0, 0, 0, -.6, 3, .5, 6.4, '#1d2a48', 0, 1.06], [0, 0, .5, -.6, 3.18, .7, 6.4, '#e06a24', 0, 1.05], [0, 0, 0, 3.3, 3, 1.2, 1.5, '#e06a24', 0, .2, .7], [0, 0, 1.2, -.6, 3, .14, 6.4, '#35383f'], [0, 0, 1.34, -1, 1.9, 1.15, 2.6, '#e8e4da'], [0, 0, 1.85, -.9, 1.94, .45, 2.3, GLASS], [0, 0, 2.49, -1, 1.7, .14, 2.3, '#d9762a'], [0, 0, 2.6, -.6, .12, .45, .12, '#c9ccd2'], [0, -1.5, 1.34, .5, .06, .5, 3.4, '#c9ccd2', 0, 1, .98], [0, 1.5, 1.34, .5, .06, .5, 3.4, '#c9ccd2', 0, 1, .98]] },
  tipper: { L: 6.4, boxes: [[0, 0, .6, 2.15, 2.2, 1.5, 1.5, '#d7a03f'], [0, 0, 1.7, 2.62, 2.24, .66, .6, GLASS], [0, 0, .55, -.6, 1.6, .4, 4.4, '#3a3840'], [0, 0, .95, -.9, 2.3, .95, 3.6, '#c98a2c', 0, 1.04, 1.02], [0, 0, 1.75, -.9, 2.1, .34, 3.3, '#8a7a66', 0, .5, .6], ...wheels(1.02, [2.2, -.9, -2.2], 1), ...lamps(.74, 2.92, -2.74, .8)] },
};
const BLUE = new THREE.Color('#2f6bff'), BLUE2 = new THREE.Color('#9fc4ff'), AMBER = new THREE.Color('#ffa12a'), WARM = new THREE.Color('#ffe2ad'), RED = new THREE.Color('#ff4a32'), tint = new THREE.Color();
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), A = new THREE.Vector3(), B = new THREE.Vector3(), at = [0, 0, 0];
const frac = v => v - Math.floor(v);

export class Vehicles {
  constructor(V, patch, U) {
    this.V = V; this.t = 0; this.flow = 0; this.sig = ''; this.checked = -1e9; this.glows = []; this.cranes = []; this.diggers = []; this.mixers = []; this.meshes = [];
    const S = V.scene, inst = (geo, mat, cap, o = {}) => {
      const m = new THREE.InstancedMesh(geo, mat, cap); m.count = 0; m.visible = false; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if (o.col) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); if (o.cast) m.castShadow = true; if (o.recv !== 0) m.receiveShadow = true; if (o.order) m.renderOrder = o.order; S.add(m); this.meshes.push(m); return m;
    };
    this.veh = {}; const carM = () => V.cm.material; this.makeVeh = k => this.veh[k] ||= inst(model(MODELS[k].boxes), carM(), k === 'tipper' ? 24 : 16);
    this.inst = inst; this.patch = patch;
    const unit = new Geo(); unit.box(0, 0, 0, 1, 1, 1, '#fff'); const cube = unit.geometry();
    const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), soft = softTex('dot');
    const glow = new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    this.lamp = inst(cube, new THREE.MeshBasicMaterial(), 160, { col: 1, recv: 0 }); this.pool = inst(flat, glow, 120, { col: 1, recv: 0, order: 3 });
    this.trail = inst(flat, glow.clone(), 220, { col: 1, recv: 0, order: 3 });
  }
  // the pieces only some games need are made the first time they are wanted
  kit() {
    if (this.box) return; const { inst, V } = this, prop = V.prop;
    const unit = new Geo(); unit.box(0, 0, 0, 1, 1, 1, '#fff'); const cube = unit.geometry();
    this.box = inst(cube, prop, 2600, { col: 1, cast: 1 });
    this.sheet = inst(cube, new THREE.MeshLambertMaterial({ transparent: true, opacity: .42, depthWrite: false }), 160, { col: 1, order: 2 });
    const G = f => { const g = new Geo(); f(g); return g.geometry(); };
    this.cone = inst(G(g => { g.box(0, 0, 0, .55, .08, .55, '#26232c'); g.box(0, .08, 0, .36, .4, .36, '#e8641e', 0, .62); g.box(0, .48, 0, .23, .16, .23, '#eeeae0', 0, .8); g.box(0, .64, 0, .18, .2, .18, '#e8641e', 0, .4); }), prop, 240);
    this.skip = inst(G(g => { g.box(0, .15, 0, 1.6, 1.1, 2.6, '#c9962e', 0, 1.25, 1.3); g.box(0, 1.15, 0, 1.9, .12, 3.2, '#4a3f36'); for (let i = 0; i < 9; i++) g.box((hash(i, 1) - .5) * 1.3, 1.2, (hash(i, 2) - .5) * 2.4, .5, .25, .7, ['#8a8480', '#a9794a', '#6b5f5c'][i % 3], i); }), prop, 24, { cast: 1 });
    this.digger = inst(G(g => { for (const s of [-.85, .85]) g.box(s, 0, 0, .55, .62, 3, '#2b2a30', 0, 1, .86); g.box(0, .62, -.2, 1.9, .5, 2.4, '#e3a62c'); g.box(-.45, 1.12, .1, .85, 1.05, 1.1, '#39475a'); g.box(-.45, 2.17, .1, .95, .1, 1.2, '#e3a62c'); g.box(.35, 1.12, -.8, 1, .6, 1.1, '#c98a22'); }), prop, 12);
    this.arm = inst(G(g => { g.rod([.45, 1.1, .5], [.45, 3.3, 2.3], .2, .16, '#e3a62c', 4); g.rod([.45, 3.3, 2.3], [.45, 1.1, 3.9], .15, .12, '#e3a62c', 4); g.box(.45, .55, 4, .9, .6, .8, '#55504e', 0, 1.25); }), prop, 12);
    this.drum = inst(G(g => { const ring = (z, r, i) => [Math.cos(i / 8 * 6.2832) * r, Math.sin(i / 8 * 6.2832) * r, z]; for (let i = 0; i < 8; i++) for (const [z0, r0, z1, r1] of [[-.7, .35, -.2, .72], [-.2, .72, .35, .62], [.35, .62, .8, .34]]) g.quad(ring(z0, r0, i), ring(z0, r0, i + 1), ring(z1, r1, i + 1), ring(z1, r1, i), i % 3 ? '#d86a2a' : '#eee3cc'); }), prop, 12);
    // a crane's arm: one metre long, stretched to fit
    this.jib = inst(G(g => { for (const y of [0, 1]) g.box(.32, y, 0, 1.36, .14, .5, '#e8b023'); for (let i = 0; i <= 16; i++) g.box(-.34 + i * .083, 0, 0, .006, 1.1, .12, '#c98f18'); g.box(-.3, -.5, 0, .14, 1, 1.4, '#77727a'); g.box(.03, -1.5, .7, .07, 1.4, 1.1, '#e8e4da'); g.box(.72, -7, 0, .003, 7, .07, '#2b2830'); g.box(.72, -7.5, 0, .02, .5, .8, '#3a3840'); g.rod([0, 3, 0], [.85, 1.1, 0], .04, .04, '#3a3840'); g.rod([0, 3, 0], [-.32, 1.1, 0], .04, .04, '#3a3840'); g.box(0, 1, 0, .012, 2.1, .3, '#e8b023'); }), prop, 8);
  }
  put(m, x, y, z, ry, sx = 1, sy = sx, sz = sx, col = null, rx = 0, rz = 0) {
    const i = m.count; if (i >= m.instanceMatrix.count) return; M.compose(A.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), B.set(sx, sy, sz)); M.toArray(m.instanceMatrix.array, i * 16); if (col) m.setColorAt(i, col.isColor ? col : tint.set(col)); m.count = i + 1;
  }
  flush(m) { m.visible = m.count > 0; if (!m.count) return; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  // ---- things people carry; movers calls begin, then person for everyone drawn
  begin() { if (this.dog) this.dog.count = this.pram.count = this.bag.count = 0; this.embers = 0; this.ember ||= []; }
  extras() {
    if (this.dog) return; const inst = this.inst, G = f => { const g = new Geo(); f(g); return g.geometry(); }, prop = this.V.prop;
    this.dog = inst(G(g => { g.box(0, .3, 0, .28, .3, .72, '#fff'); g.box(0, .48, .42, .24, .26, .28, '#fff'); g.box(0, .48, .6, .12, .12, .14, '#3a2e28'); for (const x of [-.09, .09]) for (const z of [-.28, .28]) g.box(x, 0, z, .08, .32, .08, '#cfc6bc'); g.box(0, .52, -.42, .07, .3, .07, '#cfc6bc', 0, 1, 1, -.5); }), prop, 60, { col: 1 });
    this.pram = inst(G(g => { g.box(0, .45, 0, .5, .3, .75, '#3f5f7a', 0, 1.1); g.box(0, .75, -.2, .54, .28, .4, '#35506b', 0, .8, .7); for (const x of [-.24, .24]) for (const z of [-.26, .26]) g.box(x, 0, z, .07, .24, .24, '#1b1920'); g.rod([-.2, .7, -.35], [-.2, 1.05, -.62], .025, .025, '#3a3840'); g.rod([.2, .7, -.35], [.2, 1.05, -.62], .025, .025, '#3a3840'); g.box(0, 1.03, -.62, .46, .05, .05, '#3a3840'); }), prop, 60);
    this.bag = inst(G(g => { g.box(0, 0, 0, .2, .36, .34, '#fff', 0, .85); g.box(0, .36, 0, .04, .12, .18, '#55504e'); }), prop, 160, { col: 1 });
  }
  person(S, p, k, x, z, a, sc) {
    const act = p.act, rx = Math.cos(a), rz = -Math.sin(a);
    if (act === 'smoke' && k === 3) { if (this.embers < 40) { const e = this.ember[this.embers++] ||= [0, 0, 0]; e[0] = x + rx * .3 + Math.sin(a) * .3; e[1] = z + rz * .3 + Math.cos(a) * .3; e[2] = p.id; } return; }
    if (k !== 1) return; const dog = act === 'dog', shop = act === 'shop' || p.id % 11 === 0; let pram = false;
    if (!dog && p.id % 3 === 0 && p.kids?.length) for (const id of p.kids) { const c = S.byId.get(id); if (c && c.alive && S.day - c.born < 250) { pram = true; break; } }
    if (!dog && !pram && !shop) return; this.extras();
    if (dog) this.put(this.dog, x + rx * .75 + Math.sin(a) * .35, 0, z + rz * .75 + Math.cos(a) * .35, a, 1.15, 1.15, 1.15, ['#8a5a3c', '#2e2a2c', '#d8c9a2', '#e8e4da', '#a8733f'][p.id % 5]);
    else if (pram) this.put(this.pram, x + Math.sin(a) * .95, 0, z + Math.cos(a) * .95, a, 1.15);
    else if (sc > .85) this.put(this.bag, x + rx * .5, .38, z + rz * .5, a, 1.1, 1.1, 1.1, ['#d8c9a2', '#4e6b5f', '#b5533f', '#e8e4da'][p.id % 4]);
  }
  // ---- everything else, once a frame
  draw(S, now) {
    const t = now / 1000, dt = clamp(t - this.t, 0, .1); this.t = t; const night = this.V.night || 0, pool = this.pool, lamp = this.lamp;
    for (const k in this.veh) this.veh[k].count = this.makeCount?.[k] || 0; pool.count = lamp.count = this.trail.count = 0;
    if (now - this.checked > 500 || now < this.checked) { this.checked = now; this.check(S); }
    this.units(S, t, night); this.animate(t, night); this.flowing(S, t, dt, night);
    for (let i = 0; i < this.embers; i++) { const e = this.ember[i], g = .75 + .25 * Math.sin(t * 2.2 + e[2]); this.put(lamp, e[0], 1.55, e[1], 0, .09, .09, .09, tint.set('#ff8a3a').multiplyScalar(g)); if (night > .3) this.put(pool, e[0], .09, e[1], 0, 1.4, 1, 1.4, tint.set('#ff7a2a').multiplyScalar(.45 * night * g)); }
    for (const k in this.veh) this.flush(this.veh[k]); this.flush(pool); this.flush(lamp); this.flush(this.trail); if (this.dog) { this.flush(this.dog); this.flush(this.pram); this.flush(this.bag); } this.flush(this.V.sh);
  }
  shadow(x, z, a, w, l) { const k = this.V.shK || 0, sd = this.V.sd; if (!sd) return; const h = Math.hypot(sd[0], sd[2]) || 1, len = Math.min(5.5, h / sd[1]) * .6 * k; this.put(this.V.sh, x - sd[0] / h * len, .05, z - sd[2] / h * len, a, w, 1, l); }
  units(S, t, night) {
    const list = S.units, pool = this.pool; if (!list) return;
    for (let i = 0; i < list.length; i++) {
      const u = list[i], kind = u.veh === 'police' && u.svc === 'army' ? 'truck' : u.veh === 'van' && u.svc === 'police' ? 'police_van' : u.veh; const def = MODELS[kind]; if (!def) continue;
      if (this.V.coarse && u.state !== 'scene') continue; if (!unitAt(S, u, at)) continue; const [x, z, a] = at, mesh = this.makeVeh(kind), phase = i * 1.7;
      const water = kind === 'lifeboat' && COAST && z > SHORE - 2; let y = 0; if (water) y = (this.V.coast?.sea.position.y ?? -1.5) - .15 + Math.sin(t * 1.1 + phase) * .08;
      this.put(mesh, x, y, z, a, 1.08); if (!water) this.shadow(x, z, a, 3.2, def.L * 1.15);
      const sn = Math.sin(a), cs = Math.cos(a);
      if (night > .3 && (u.state === 'out' || u.state === 'back' || u.state === 'patrol') && !water) this.put(pool, x + sn * (def.L / 2 + 5), .09, z + cs * (def.L / 2 + 5), a, 6, 1, 13, tint.copy(WARM).multiplyScalar(.3 * night));
      if (!def.bar || u.state !== 'out' && u.state !== 'scene') continue;
      // two lamps taking turns, about one and a half times a second, always part lit so nothing strobes
      const [bx, by, bz] = def.bar, amber = u.svc === 'army' || kind === 'van';
      for (const s of [-1, 1]) { const k = .5 + .5 * clamp(Math.sin(t * 9 + phase) * s * 2, -1, 1), c = tint.copy(amber ? AMBER : BLUE).multiplyScalar(.35 + k * .9); if (k > .8 && !amber) c.lerp(BLUE2, .4); const lx = x + (bx * s * cs + bz * sn) * 1.08, lz = z + (-bx * s * sn + bz * cs) * 1.08; this.put(this.lamp, lx, y + by * 1.08, lz, a, .42, .2, .3, c); }
      const wave = .72 + .28 * Math.sin(t * 9 + phase);
      this.put(this.pool, x + cs * wave, .1, z - sn * wave, 0, 13, 1, 13, tint.copy(amber ? AMBER : BLUE).multiplyScalar((.05 + .42 * night) * wave));
    }
  }
  // ---- cordons and building sites: rebuilt only when they change
  check(S) {
    let sig = ''; for (const i of S.incidents || []) if (i.stage !== 'cleared' && i.r > 0) sig += i.id + i.stage + i.r + ',';
    for (const s of S.sites || []) sig += 's' + s.id + s.stage + Math.round(s.k * 10) + (s.gear || '') + (s.b >= 0 && S.bld[s.b] ? S.bld[s.b].hp > 97 : '') + ';';
    if (sig === this.sig) return; this.sig = sig; if (sig) this.kit(); else if (!this.box) return;
    this.glows.length = this.cranes.length = this.diggers.length = this.mixers.length = 0; for (const m of [this.box, this.sheet, this.cone, this.skip]) m.count = 0; this.makeCount = null; if (this.veh.tipper) this.veh.tipper.count = 0;
    for (const i of S.incidents || []) if (i.stage !== 'cleared' && i.r > 0) this.cordon(i);
    for (const s of S.sites || []) this.site(S, s);
    this.makeCount = this.veh.tipper ? { tipper: this.veh.tipper.count } : null; // the parked tippers stay put between rebuilds
    for (const m of [this.box, this.sheet, this.cone, this.skip]) this.flush(m); this.V.dirty = true;
  }
  b(x, y, z, a, w, h, d, col) { this.put(this.box, x, y, z, a, w, h, d, col); }
  cordon(i) {
    const R = i.r, n = clamp(Math.round(6.283 * R / 4), 7, 48);
    for (let k = 0; k < n; k++) {
      const q = k / n * 6.2832, q2 = (k + 1) / n * 6.2832, x = i.x + Math.cos(q) * R, z = i.z + Math.sin(q) * R, x2 = i.x + Math.cos(q2) * R, z2 = i.z + Math.sin(q2) * R, L = Math.hypot(x2 - x, z2 - z), a = Math.atan2(-(z2 - z), x2 - x);
      this.b(x, 0, z, 0, .12, 1.1, .12, '#c9c6c0'); this.b((x + x2) / 2, .86, (z + z2) / 2, a, L, .16, .05, k % 2 ? '#f2d21e' : '#e0b818');
    }
    for (let k = 0; k < 6; k++) { const q = k * 1.047 + i.id, r = R * (.55 + .25 * hash(i.id, k)); this.put(this.cone, i.x + Math.cos(q) * r, 0, i.z + Math.sin(q) * r, q, 1.25); }
    if (['crash', 'fire', 'flood', 'collapse', 'checkpoint', 'riot'].includes(i.type)) for (let k = 0; k < 4; k++) { const q = k * 1.571 + .5 + i.id, x = i.x + Math.cos(q) * (R + 1.6), z = i.z + Math.sin(q) * (R + 1.6); this.b(x, 0, z, q, .5, .09, .14, '#8a2f26'); this.glows.push({ x, y: .2, z, s: .2, col: RED, r: 3.5, k: .32, flare: 1 }); }
    if (i.stage === 'attended') for (const s of [-1, 1]) { const x = i.x + s * R * .75, z = i.z - R * .5; this.b(x, 0, z, 0, .9, .25, .9, '#e3a62c'); this.b(x, .25, z, 0, .12, 3.6, .12, '#77727a'); this.b(x, 3.75, z, 0, 1.3, .55, .3, '#3a3840'); this.glows.push({ x, y: 3.8, z: z + .18, s: .9, col: WARM, r: 6.5, k: .2, gx: i.x + s * R * .25, gz: i.z, night: 1 }); }
  }
  site(S, s) {
    const g = s.gear || [], has = n => g.includes(n), b = s.b >= 0 ? buildings[s.b] : null, x = s.x, z = s.z, w = s.w || b?.w || 10, d = s.d || b?.d || 10, full = b ? b.h : 8.7, stage = ['survey', 'clear', 'frame', 'walls', 'finish'].indexOf(s.stage), k = clamp(s.k || 0);
    const hw = w / 2 + 2.6, hd = d / 2 + 2.6;
    const edge = (f, x0, z0, x1, z1, step) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / step)), a = Math.atan2(-(z1 - z0), x1 - x0); for (let i = 0; i < n; i++) f(lerp(x0, x1, (i + .5) / n), lerp(z0, z1, (i + .5) / n), a, L / n, i); };
    const around = (f, hx, hz, step) => { edge(f, x - hx, z + hz, x + hx, z + hz, step); edge(f, x + hx, z - hz, x - hx, z - hz, step); edge(f, x + hx, z + hz, x + hx, z - hz, step); edge(f, x - hx, z - hz, x - hx, z + hz, step); };
    if (has('fence')) {
      if (s.kind === 'roadworks') around((px, pz, a, L, i) => { if (i % 2) { this.put(this.cone, px, 0, pz, 0, 1.3); return; } this.b(px, .55, pz, a, L * .9, .34, .1, '#e8e4da'); for (const o of [-.3, 0, .3]) this.b(px + Math.cos(a) * o * L, .55, pz - Math.sin(a) * o * L, a, L * .14, .36, .12, '#c8362e'); for (const o of [-.4, .4]) this.b(px + Math.cos(a) * o * L, 0, pz - Math.sin(a) * o * L, a, .12, .6, .55, '#55504e'); }, hw, hd, 2.4);
      else around((px, pz, a, L, i) => { if (i === 2 && pz > z) return; const ex = Math.cos(a) * L / 2, ez = -Math.sin(a) * L / 2; this.b(px - ex, 0, pz - ez, a, .09, 1.9, .09, '#8d9096'); for (const y of [.35, 1.05, 1.8]) this.b(px, y, pz, a, L, .06, .05, '#aeb2b8'); for (const o of [-.5, 0, .5]) this.b(px + ex * o, .35, pz + ez * o, a, .045, 1.5, .045, '#9aa0a8'); }, hw, hd, 3);
    }
    // a new building grows: columns, then walls, then a roof
    if (s.kind === 'new' && !b && stage >= 2) {
      const H = 7.5, up = stage === 2 ? H * (.25 + .75 * k) : H, walls = stage === 3 ? H * k : stage > 3 ? H : 0, nx = Math.max(1, Math.round(w / 4));
      this.b(x, 0, z, 0, w, .18, d, '#9a948c'); if (walls < H) for (let i = 0; i <= nx; i++) for (const q of [-d / 2 + .2, d / 2 - .2]) this.b(x - w / 2 + .2 + i * (w - .4) / nx, 0, z + q, 0, .3, up, .3, '#7d6a5c');
      if (stage === 2) for (let y = 2.5; y <= up; y += 2.5) for (const q of [-d / 2 + .2, d / 2 - .2]) this.b(x, y, z + q, 0, w, .22, .3, '#8a7462');
      if (walls > .3) { around((px, pz, a, L) => this.b(px, .18, pz, a, L, walls, .35, '#a9664c'), w / 2 - .2, d / 2 - .2, 40); for (let y = 1; y + 1.4 < walls; y += 2.5) for (let i = 0; i < nx; i++) for (const q of [-d / 2, d / 2]) this.b(x - w / 2 + (i + .5) * w / nx, y, z + q, 0, 1.3, 1.4, .1, '#2a3040'); }
      if (stage === 4) this.b(x, H, z, 0, w * clamp(.3 + k), .35, d + .4, '#4a4650');
    }
    // loose stuff while the ground is being cleared
    if (stage <= 1) for (let i = 0; i < 14 * (1 - (stage === 1 ? k * .8 : 0)); i++) { const px = x + (hash(s.id, i) - .5) * w * (b ? 1.2 : .8), pz = z + (b ? d / 2 + 1.2 : (hash(s.id, i + 30) - .5) * d * .8), q = .4 + hash(s.id, i + 60); this.b(px, 0, pz, i * 1.3, q, q * .55, q * .8, ['#8a8480', '#6d5a4c', '#a9794a', '#5b5553'][i % 4]); }
    if (has('scaffold')) {
      const top = b ? (s.kind === 'repair' && stage >= 0 && stage < 3 ? full * (.45 + .2 * stage) : full) : 7.5, sx = w / 2 + .9, sz = d / 2 + .9, lift = 2.6, levels = Math.max(1, Math.ceil(top / lift));
      around((px, pz, a, L) => { const ex = Math.cos(a) * L / 2, ez = -Math.sin(a) * L / 2; this.b(px - ex, 0, pz - ez, a, .11, levels * lift + 1, .11, '#b9bcc2'); for (let l = 1; l <= levels; l++) { this.b(px, l * lift, pz, a, L, .1, .8, '#a9855a'); this.b(px, l * lift + 1, pz, a, L, .06, .06, '#d7a03f'); } }, sx, sz, 3);
      if (stage < 4) around((px, pz, a, L, i) => { if ((i + s.id) % 3 === 1) return; this.put(this.sheet, px, lift, pz, a, L * .96, Math.max(1, (levels - 1) * lift), .06, (i + s.id) % 3 ? '#6fa0ad' : '#d9d6cc'); }, sx + .45, sz + .45, 3);
    }
    if (has('crane')) {
      const px = x - hw + .4, pz = z - hd + .4, H = full + 9;
      this.b(px, 0, pz, 0, 3, .5, 3, '#77727a'); for (const [ox, oz] of [[-.55, -.55], [.55, -.55], [-.55, .55], [.55, .55]]) this.b(px + ox, .5, pz + oz, 0, .16, H, .16, '#e8b023');
      for (let y = 1.6, i = 0; y < H; y += 1.6, i++) for (const q of [-.55, .55]) { this.b(px, y, pz + q, 0, 1.2, .09, .09, '#c98f18'); this.b(px + q, y, pz, 0, .09, .09, 1.2, '#c98f18'); }
      this.cranes.push({ x: px, y: H + .5, z: pz, len: clamp(Math.hypot(w, d) * .55, 11, 24), phase: s.id * 2.1, busy: stage >= 1 });
    }
    if (has('digger')) this.diggers.push({ x, z: b ? z + d / 2 + 2 : z, amp: w * .22, phase: s.id, busy: 1 });
    if (has('mixer')) { const px = x + w / 2 + 1.2, pz = z + d / 2 + 1.4; this.b(px, 0, pz, 0, 1.1, .3, 1.6, '#4a464e'); for (const q of [-.5, .5]) this.b(px, .3, pz + q, 0, .12, 1, .12, '#e3a62c'); this.mixers.push({ x: px, y: 1.45, z: pz, phase: s.id }); }
    if (has('skip')) this.put(this.skip, x + hw - 1.4, 0, z - hd + 2.2, hash(s.id, 4) * .3);
    if (has('truck')) { const m = this.makeVeh('tipper'); this.put(m, x - w * .2, 0, z + hd + 1.4, Math.PI / 2, 1.05); }
  }
  animate(t, night) {
    for (const g of this.glows) {
      if (g.night && night < .3) continue; const f = g.flare ? .85 + .1 * Math.sin(t * 5 + g.x) + .05 * Math.sin(t * 3.1 + g.z) : 1;
      this.put(this.lamp, g.x, g.y - g.s * .2, g.z, 0, g.s, g.s * .45, .12, tint.copy(g.col).multiplyScalar(f)); if (night > .2) this.put(this.pool, g.gx ?? g.x, .1, g.gz ?? g.z, 0, g.r * 2, 1, g.r * 2, tint.copy(g.col).multiplyScalar(g.k * night * f));
    }
    if (!this.box) return; this.jib.count = this.digger.count = this.arm.count = this.drum.count = 0;
    for (const c of this.cranes) this.put(this.jib, c.x, c.y, c.z, c.phase + (c.busy ? Math.sin(t * .11 + c.phase) * 1.9 : t * .02), c.len, 1, 1);
    for (const d of this.diggers) { const s = Math.sin(t * .22 + d.phase), x = d.x + s * d.amp, a = Math.PI / 2 * Math.sign(Math.cos(t * .22 + d.phase) || 1); this.put(this.digger, x, 0, d.z, a, 1.05); this.put(this.arm, x, 0, d.z, a + Math.sin(t * .63 + d.phase) * .7, 1.05, 1.05 * (.86 + .14 * Math.sin(t * 1.3 + d.phase)), 1.05); this.shadow(x, d.z, a, 3, 4.6); }
    for (const m of this.mixers) this.put(this.drum, m.x, m.y, m.z, 0, 1, 1, 1, null, -.38, t * 1.6 + m.phase);
    this.flush(this.jib); this.flush(this.digger); this.flush(this.arm); this.flush(this.drum);
  }
  // ---- at an hour a second or faster: a gentle stream of tiny figures on the pavements and soft lights running along the main roads
  flowing(S, t, dt, night) {
    this.flow = clamp(this.flow + (this.V.coarse ? dt : -dt) * 1.2); const F = this.flow; if (this.crowd) this.crowd.count = 0;
    if (F <= 0) { if (this.crowd) this.crowd.visible = false; return; }
    if (!this.crowd) { const g = new Geo(); g.box(0, 0, 0, .34, .7, .24, '#8a8590'); g.box(0, .7, 0, .46, .72, .3, '#fff', 0, .85); g.box(0, 1.44, 0, .28, .3, .28, '#d9b197'); this.crowd = this.inst(g.geometry(), this.V.prop, 600, { col: 1 }); this.cols = ['#b5533f', '#3f5f7a', '#d7a03f', '#4e6b5f', '#7a4a5f', '#c9c3ba', '#38405a', '#8a5a3c'].map(c => new THREE.Color(c)); }
    const h = (this.V.lm ?? minOf(S.t)) / 60, bump = (at, wide) => Math.exp(-Math.pow((h - at) / wide, 2));
    let busy = clamp(.04 + .5 * smooth(6, 9, h) * (1 - smooth(19, 23.5, h)) + .5 * bump(8, 1) + .55 * bump(17.6, 1.4) + .2 * bump(13, 1.2)); if (S.dis && S.dis.phase !== 'warning') busy *= .25; if (S.laws.curfew && (h > (S.laws.curfew > 1 ? 21 : 23) || h < 5)) busy *= .15;
    this.busy = this.busy === undefined ? busy : this.busy + (busy - this.busy) * Math.min(1, dt * .7);
    const n = walkLanes.length;
    for (let i = 0; i < 600; i++) {
      const show = clamp((this.busy - hash(i, 41)) * 7); if (!show) continue; const l = walkLanes[i < 360 || n <= 8 ? i % 8 : 8 + (i * 7) % (n - 8)], L = Math.hypot(l[2] - l[0], l[3] - l[1]); if (L < 6) continue;
      const dir = i % 2 ? 1 : -1, s = frac(hash(i, 42) + dir * t * (1.15 + hash(i, 43) * .5) / L), ends = clamp(Math.min(s, 1 - s) * L / 4), k = show * ends * F * 1.2; if (k < .05) continue;
      const vert = l[0] === l[2], o = (hash(i, 44) - .5) * 2.2;
      this.put(this.crowd, lerp(l[0], l[2], s) + (vert ? o : 0), 0, lerp(l[1], l[3], s) + (vert ? 0 : o), vert ? dir > 0 ? 0 : Math.PI : dir > 0 ? Math.PI / 2 : -Math.PI / 2, k, k, k, this.cols[i % 8]);
    }
    this.flush(this.crowd);
    if (!S.laws.cars || S.dis && S.dis.phase !== 'warning') return;
    for (let r = 0; r < 4 && r < driveLanes.length; r++) {
      const l = driveLanes[r], vert = l[0] === l[2], L = Math.hypot(l[2] - l[0], l[3] - l[1]), count = Math.floor(L / 24);
      for (const dir of [1, -1]) for (let i = 0; i < count; i++) {
        const s = frac((i + hash(r * 50 + i, dir + 3) * .6) / count + dir * t * 13 / L), ends = clamp(Math.min(s, 1 - s) * L / 14), o = dir * (vert ? -1.9 : 1.9);
        this.put(this.trail, lerp(l[0], l[2], s) + (vert ? o : 0), .11, lerp(l[1], l[3], s) + (vert ? 0 : o), vert ? 0 : Math.PI / 2, 1.9, 1, 13, tint.copy(dir > 0 ? WARM : RED).multiplyScalar((.3 + .5 * night) * ends * F * clamp(.25 + this.busy)));
      }
    }
  }
}
