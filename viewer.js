// The 3D engine: loads the packed anatomy, draws it with one mesh per system, and picks parts on the GPU.
import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { MeshoptDecoder } from './vendor/meshopt_decoder.js';

const W = 64, H = 64;               // state textures: one texel per part (room for 4096)
const ORDER = ['muscles', 'bones', 'senses', 'joints', 'skin', 'arteries', 'veins', 'heart', 'organs', 'nerves', 'brain', 'lymph', 'repro', 'fascia'];

const VERT = `
precision highp float; precision highp int; precision highp sampler2D;
in vec4 aPos; in vec4 aNrm;
uniform sampler2D uState, uColor, uMeta; uniform vec3 uOrg, uFocus, uSpread; uniform float uStep, uExplode, uMode; uniform int uPass; uniform vec2 uBeat; uniform float uBreath;
uniform vec3 uJp[2], uJa[2], uJd[2]; uniform vec4 uJq[2]; uniform float uWork; uniform vec4 uPull; uniform mat3 uTurn;
vec3 rot(vec3 v, vec3 a, float t){ float c = cos(t), s = sin(t); return v * c + cross(a, v) * s + a * dot(a, v) * (1. - c); }
// How far a soft point follows joint j: 0 stays with the body, 1 moves with the limb. Bones use a fixed value instead.
float follow(int j, vec3 p){
  float d = dot(p - uJp[j], uJd[j]), w = uJq[j].w > .5 ? smoothstep(0., uJq[j].y, d) : smoothstep(-uJq[j].y, uJq[j].y, d), edge = mix(.203, .166, smoothstep(.9, 1.07, p.y));
  if (uJq[j].z < 1.5) return p.x > edge && p.y < 1.35 ? w : 0.;
  if (uJq[j].z < 2.5) return p.x < edge ? w * smoothstep(.0, .045, p.x + max(0., .84 - p.y) * 1.5) : 0.;
  return w;
}
out vec3 vN, vV, vP, vW; flat out float vFlag, vDir; out float vAO, vKind, vT; flat out vec4 vS; flat out vec3 vC; flat out float vTex; flat out vec3 vAx; flat out int vId;
void main(){
  int id = int(aPos.w + .5); ivec2 uv = ivec2(id % ${W}, id / ${W});
  vec4 s = texelFetch(uState, uv, 0); vId = id; vS = s;
  bool ghost = s.a > .25;
  bool shown = s.r > .5 || (uMode > .5 && s.g > .5);
  if (!shown || (uPass == 0 && ghost) || (uPass == 1 && !ghost) || (uPass == 2 && ghost)) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec4 c = texelFetch(uColor, uv, 0); vC = c.rgb; vTex = c.a;
  vec4 m0 = texelFetch(uMeta, ivec2(uv.x, uv.y), 0), m1 = texelFetch(uMeta, ivec2(uv.x, uv.y + ${H}), 0);
  vec3 p = aPos.xyz * uStep - uOrg, nn = aNrm.xyz; vec4 m2 = texelFetch(uMeta, ivec2(uv.x, uv.y + 128), 0); vP = p - m0.xyz; vAx = m1.xyz;
  vFlag = m0.w; vDir = m1.w;
  if (vFlag > .5 && vFlag < 2.5) {                    // heartbeat: ventricles squeeze towards their long axis, atria just before them
    const vec3 base = vec3(.018, 1.318, .02), apex = vec3(.074, 1.242, .066); vec3 ax = normalize(apex - base); float len = distance(base, apex), s0 = dot(p - base, ax);
    float ve = smoothstep(-.05, .4, s0 / len), keep = 1. - smoothstep(1.312, 1.345, p.y); vec3 rad = p - base - ax * s0;
    p -= (rad * .2 + ax * max(s0, 0.) * .1) * uBeat.x * ve * keep; p -= (p - vec3(.004, 1.3, .016)) * .1 * uBeat.y * (1. - ve) * keep;
  } else if (vFlag > 2.5) {                           // breathing: ribs swing up and out, lungs follow, the diaphragm drops
    float k = .3 + .7 * smoothstep(1.43, 1.24, p.y), dz = p.z + .07; p.x *= 1. + .05 * uBreath * k; p.z = -.07 + dz * (1. + .075 * uBreath * k); p.y += .055 * uBreath * max(dz, 0.);
    if (vFlag > 3.5) p.y -= .02 * uBreath * smoothstep(1.34, 1.2, p.y);
  }
  if (uJq[0].y > 0.) {
    vec3 p0 = p; if (s.b > .25 && s.b < .75 && vTex > .9 && m2.z > 0.) { float t = dot(vP, vAx) / m2.z; p += (vP - vAx * dot(vP, vAx)) * .24 * uWork * exp(-3. * t * t); }   // a working muscle thickens
    for (int j = 0; j < 2; j++) if (uJq[j].y > 0.) { float w = j == 0 ? m2.x : m2.y; if (w < 0.) w = follow(j, p0); if (w > 0.) { p = uJp[j] + rot(p - uJp[j], uJa[j], uJq[j].x * w); nn = rot(nn, uJa[j], uJq[j].x * w); } }
  }
  vW = p;
  p += (m0.xyz - uFocus) * uSpread * uExplode;
  if (uPull.w > 0. && s.b > .75) { p = m0.xyz + uTurn * (p - m0.xyz) + uPull.xyz * uPull.w; nn = uTurn * nn; }
  vec4 mv = viewMatrix * vec4(p, 1.); vV = -mv.xyz;
  vN = mat3(viewMatrix) * nn;
  vKind = aNrm.w < 0. ? 1. : 0.; vAO = (aNrm.w < 0. ? -aNrm.w - 1. : aNrm.w) / 127.;
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = `
precision highp float; precision highp int;
in vec3 vN, vV, vP, vW; flat in float vFlag, vDir; uniform vec4 uCut; uniform float uFlow; in float vAO, vKind, vT; flat in vec4 vS; flat in vec3 vC; flat in float vTex; flat in vec3 vAx; flat in int vId;
uniform vec4 uPull; uniform float uDark; uniform float uMode, uSplit; uniform vec3 uLens; uniform vec2 uOff; uniform int uPass; uniform vec3 uAccent, uTendon; uniform float uGhost;
out vec4 o;
float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
void main(){
  if (uMode > .5) {
    vec2 px = gl_FragCoord.xy + uOff;
    bool inside = uMode < 1.5 ? distance(px, uLens.xy) < uLens.z : px.x > uSplit;
    if ((inside ? vS.g : vS.r) < .5) discard;
  }
  bool cutOn = uCut.w < 90. && vFlag > .5 && vFlag < 1.5; if (cutOn && dot(vW, uCut.xyz) > uCut.w) discard;
  if (uPass == 2) { o = vec4(float((vId + 1) & 255) / 255., float((vId + 1) >> 8) / 255., 0., 1.); return; }
  vec3 v = normalize(vV), n = dot(vN, vN) > 1e-4 ? normalize(vN) : v; float nv = dot(n, v); bool cap = cutOn && nv < 0.; if (nv < 0.) { n = -n; nv = -nv; }
  if (cap) { n = normalize(mat3(viewMatrix) * uCut.xyz); nv = max(.2, dot(n, v)); }
  float sel = vS.b > .75 ? 1. : vS.b > .25 ? .45 : vS.b > .2 ? .3 : 0.; if (vS.b > .75) sel *= 1. - .92 * uPull.w;
  vec3 c = lin(vC);
  if (uPass == 1) {                                   // see-through shell: strongest at the edges
    bool glass = vS.a < .75; float f = pow(1. - nv, glass ? 2.2 : 1.8);
    float a = glass ? .05 + .5 * f : (.015 + .3 * f) * uGhost; c = mix(c, vec3(.5), glass ? .1 : .35);
    c = mix(c, lin(uAccent), sel * .7); a = mix(a, .75, sel * .6); o = vec4(pow(c, vec3(1./2.2)) * a, a); return;
  }
  float gloss = .18, fib = 0.;
  if (vTex > .9) {                                    // muscle fibres follow the long axis of each muscle
    vec3 q = vP - vAx * dot(vP, vAx) * .965; float fw = length(fwidth(q)) * 900.;
    fib = (noise(q * 900.) * .65 + noise(q * 2100.) * .35 - .5) * clamp(1.6 - fw * .8, 0., 1.);
    c = mix(c, lin(uTendon), smoothstep(.15, .85, vKind)); c *= 1. + fib * mix(.95, .3, vKind); gloss = .34;
  } else {
    if (vTex > .6) c = mix(c, vec3(.5, .6, .57), vKind * .6);         // cartilage ends on bone
    float g = noise(vP * 420.) - .5; c *= 1. + g * .14 * clamp(1.5 - length(fwidth(vP)) * 420., 0., 1.); gloss = vTex > .6 ? .1 : vTex > .3 ? .42 : .2;
  }
  float ao = .14 + .86 * smoothstep(.0, 1., pow(vAO, .8)); if (uCut.w < 90.) ao = mix(ao, 1., .55);
  if (cap) { c = (vTex > .9 ? lin(vec3(.76, .31, .28)) : lin(vC) * .42) * (1. + (noise(vW * 700.) - .5) * .35); gloss = .12; fib = 0.; ao = .95; }
  vec3 L1 = normalize(vec3(-.45, .62, .68)), L2 = normalize(vec3(.8, .05, .35)), up = normalize(vec3(0., 1., .25));
  float d1 = max(0., dot(n, L1) * .88 + .12), d2 = max(0., dot(n, L2)), hemi = dot(n, up) * .5 + .5;
  vec3 light = vec3(1.0, .97, .93) * d1 * 1.5 * mix(.55, 1., ao) + vec3(.62, .7, .85) * d2 * .42 * ao + mix(vec3(.30, .25, .27), vec3(.62, .64, .68), hemi) * ao * .78;
  vec3 hv = normalize(L1 + v); float sp = pow(max(0., dot(n, hv)), 38.) * gloss * (1. + fib) * ao;
  light = mix(light, light * vec3(1.03, .98, .97) * .88, uDark); if (vTex > .9) c = mix(c, c * c * 1.2 + c * vec3(.62, .42, .42), uDark * (1. - vKind) * .6);
  vec3 rim = vec3(.78, .70, 1.) * pow(1. - nv, 2.6) * smoothstep(-.25, .7, dot(n, normalize(vec3(.75, .35, -.45)))) * .85 + vec3(1., .78, .68) * pow(1. - nv, 3.) * smoothstep(-.1, .8, dot(n, normalize(vec3(-.8, .3, -.4)))) * .6;
  c = c * light + sp + rim * uDark * (.35 + .65 * ao); c += pow(1. - nv, 4.) * .1 * ao;
  c = mix(c, lin(uAccent) * (.35 + light * .75) + sp, sel * .78);
  if (uFlow > -.5 && abs(vDir) > .5) {                // bands that run away from the heart in arteries and back to it in veins
    float w = fract(uFlow - vDir * distance(vW, vec3(.025, 1.29, .03)) / .42), b = smoothstep(.62, .95, w) * (1. - smoothstep(.95, 1., w));
    c = c * (.5 + 1.1 * b) + lin(vC) * b * .9 + vec3(.5, .42, .4) * b * b * .55;
  }
  c = c / (1. + c * .16); o = vec4(pow(clamp(c, 0., 1.), vec3(1. / 2.2)), 1.);
}`;

export class Viewer {
  constructor(canvas) {
    this.canvas = canvas;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.setClearColor(0, 0); r.autoClear = false;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(24, 1, 0.02, 30);
    this.ctl = new OrbitControls(this.cam, canvas); Object.assign(this.ctl, { enableDamping: true, dampingFactor: 0.12, minDistance: 0.06, maxDistance: 16, zoomToCursor: true, rotateSpeed: 0.8 });
    this.ctl.addEventListener('change', () => this.draw());
    this.ctl.addEventListener('end', () => this.onsettle?.());
    this.ctl.addEventListener('start', () => { this.tween = null; this.moved = true; });
    this.parts = []; this.sys = {}; this.frame = []; this.maxDpr = 2; this.scale = 1;
    this.state = new Uint8Array(W * H * 4); this.color = new Uint8Array(W * H * 4); this.meta = new Float32Array(W * H * 3 * 4); this.base = new Uint8Array(W * H);
    const tex = (d, h, t) => { const x = new THREE.DataTexture(d, W, h, THREE.RGBAFormat, t); x.magFilter = x.minFilter = THREE.NearestFilter; x.needsUpdate = true; return x; };
    this.tS = tex(this.state, H, THREE.UnsignedByteType); this.tC = tex(this.color, H, THREE.UnsignedByteType); this.tM = tex(this.meta, H * 3, THREE.FloatType);
    this.u = { uState: { value: this.tS }, uColor: { value: this.tC }, uMeta: { value: this.tM }, uOrg: { value: new THREE.Vector3() }, uStep: { value: 1 }, uFocus: { value: new THREE.Vector3(0, 1, 0) }, uSpread: { value: new THREE.Vector3(1, 0.25, 1) }, uExplode: { value: 0 }, uMode: { value: 0 }, uSplit: { value: 0 }, uLens: { value: new THREE.Vector3() }, uOff: { value: new THREE.Vector2() }, uAccent: { value: new THREE.Vector3(0.36, 0.17, 0.85) }, uTendon: { value: new THREE.Vector3(0.91, 0.86, 0.78) }, uGhost: { value: 0.62 }, uBeat: { value: new THREE.Vector2() }, uBreath: { value: 0 }, uFlow: { value: -1 }, uJp: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uJa: { value: [new THREE.Vector3(1, 0, 0), new THREE.Vector3(1, 0, 0)] }, uJd: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uJq: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uWork: { value: 0 }, uDark: { value: 1 }, uPull: { value: new THREE.Vector4() }, uTurn: { value: new THREE.Matrix3() }, uCut: { value: new THREE.Vector4(0, 0, 1, 99) } };
    this.move = null; this.spin = new THREE.Quaternion(); this.out = 0; this.live = null; this.playing = true; this.bpm = 72; this.phase = 0; this.air = 0; this.ox = this.oy = 0; this.pads = () => ({ l: 0, r: 0, t: 0, b: 0 });
    const mat = (pass, o) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...this.u, uPass: { value: pass } }, side: THREE.DoubleSide, ...o });
    this.mats = [mat(0, {}), mat(1, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), mat(2, { blending: THREE.NoBlending })];
    this.target = new THREE.WebGLRenderTarget(1, 1); this.px = new Uint8Array(4);
    // a pool of light on the floor, in its own scene so it is never picked
    this.floor = true; this.back = new THREE.Scene(); const pool = new THREE.Mesh(new THREE.CircleGeometry(0.62, 64), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { uDark: this.u.uDark }, vertexShader: 'varying vec2 q; void main(){ q = position.xy / .62; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 q; uniform float uDark; void main(){ float r = length(q), a = pow(max(0., 1. - r), 1.6) * .34 + smoothstep(.02, .0, abs(r - .93)) * .16, s = exp(-dot(q - vec2(.0, -.02), q) * 22.) * .55; vec3 c = mix(vec3(.2, .16, .24), vec3(.80, .70, .95), uDark); a *= mix(.35, 1., uDark); gl_FragColor = vec4(c * a * (1. - s), a); }', premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    pool.rotation.x = -Math.PI / 2; this.back.add(pool);
    this.look([0, 0.872, 0, 0.885], [0.12, 0.04, 1], true);
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement); this.resize();
    canvas.addEventListener('webglcontextrestored', () => this.draw());
  }

  async load(base, onProgress) {
    const A = this.atlas = await (await fetch(base + 'atlas.json')).json();
    this.u.uOrg.value.set(...A.org); this.u.uStep.value = A.step;
    const rgb = A.colors.map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)));
    const FIB = new Set(['muscle', 'tendon', 'heart']), BONE = new Set(['bone', 'cart', 'tooth', 'joint', 'capsule']), WET = new Set(['liver', 'spleen', 'kidney', 'stom', 'intest', 'colon', 'lung', 'eye', 'artery', 'vein', 'pa', 'pv', 'bladder', 'gall']);
    for (const s of Object.keys(A.parts)) {
      this.sys[s] = { first: this.parts.length, count: 0, ready: false };
      for (const p of A.parts[s]) for (let m = 0; m <= p[2]; m++) {
        const [name, side, , ci, nv, ni, b, ax, span, mean, latin] = p, id = this.parts.length, f = m ? -1 : 1, kind = A.kinds[ci];
        const lo = [m ? -b[3] : b[0], b[1], b[2]].map(v => v / 1e4), hi = [m ? -b[0] : b[3], b[4], b[5]].map(v => v / 1e4);
        this.parts.push({ id, name, side: m ? 2 : side, sys: s, kind, latin: latin || '', lo, hi, c: lo.map((v, i) => (v + hi[i]) / 2), mean: [mean[0] * f, mean[1], mean[2]] });
        const j = ((id * 7919) % 97) / 97 - 0.5, k = FIB.has(kind) || s === 'bones' ? 0.16 : 0.08;       // small shade differences tell neighbours apart
        rgb[ci].forEach((v, i) => { this.color[id * 4 + i] = Math.max(0, Math.min(255, v * (1 + j * k))); });
        this.color[id * 4 + 3] = FIB.has(kind) ? 255 : BONE.has(kind) ? 180 : WET.has(kind) ? 110 : 40;
        const q = this.parts[id], near = q.c[1] > 1.2 && q.c[1] < 1.4 && Math.abs(q.c[0]) < 0.12;
        q.flag = s === 'heart' ? (/leaflet|papillary/i.test(name) ? 2 : 1) : near && ((s === 'arteries' && /coronary|circumflex artery of heart|interventricular|marginal|ascending aorta|pulmonary trunk|aortic arch/i.test(name)) || (s === 'veins' && /cardiac vein|coronary sinus|ventric|superior vena cava|pulmonary vein/i.test(name))) ? 1
          : s === 'bones' && /\brib$|costal cart|sternum|xiphoid/i.test(name) ? 3 : (s === 'organs' && /lobe of (left|right) lung|bronch/i.test(name)) || (s === 'muscles' && name === 'Diaphragm') ? 4 : 0;
        q.flow = kind === 'artery' || kind === 'pa' ? 1 : kind === 'vein' || kind === 'pv' ? -1 : 0;
        this.meta.set([...q.mean, q.flag], id * 4); this.meta.set([ax[0] * f, ax[1], ax[2], q.flow], (W * H + id) * 4); this.meta[(W * H * 2 + id) * 4 + 2] = Math.max(0.01, (span[1] - span[0]) / 2); this.sys[s].count++;
      }
    }
    this.tC.needsUpdate = this.tM.needsUpdate = true; onProgress('index', 0.06);
    await MeshoptDecoder.ready; const total = Object.values(A.files).reduce((a, f) => a + f[1] + f[3], 0); let got = 0;
    const get = async s => {
      const res = await fetch(`${base}${s}.json`); if (!res.ok) throw new Error(`${s}: ${res.status}`);
      const chunks = [], dec = new TextDecoder();
      if (res.body) { const rd = res.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; chunks.push(dec.decode(value, { stream: true })); got += value.length * 0.75; onProgress('load', 0.06 + 0.94 * Math.min(1, got / total)); } } else chunks.push(await res.text());
      const b64 = JSON.parse(chunks.join('')).mesh; if (Uint8Array.fromBase64) return Uint8Array.fromBase64(b64);
      const bin = atob(b64), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
      return buf;
    };
    for (let i = 0; i < ORDER.length; i += 3) {
      const set = ORDER.slice(i, i + 3), bufs = await Promise.all(set.map(get));
      for (let k = 0; k < set.length; k++) { this.build(set[k], bufs[k]); onProgress('ready', 0.06 + 0.94 * Math.min(1, got / total), set[k]); await new Promise(r => setTimeout(r)); }
    }
    this.near = await fetch(base + 'near.json').then(r => r.json()).catch(() => null); onProgress('done', 1);
  }

  build(s, buf) {
    const A = this.atlas, [nV, lv, nI, li] = A.files[s], V = new Uint8Array(nV * 12), I = new Uint8Array(nI * 4);
    MeshoptDecoder.decodeVertexBuffer(V, nV, 12, buf.subarray(0, lv)); MeshoptDecoder.decodeIndexBuffer(I, nI, 4, buf.subarray(lv, lv + li));
    const v16 = new Uint16Array(V.buffer), i8 = new Int8Array(V.buffer), idx = new Uint32Array(I.buffer), L = A.parts[s];
    let tv = 0, ti = 0; for (const p of L) { tv += p[4] * (1 + p[2]); ti += p[5] * (1 + p[2]); }
    const P = new Uint16Array(tv * 4), N = new Int8Array(tv * 4), X = new Uint32Array(ti), flip = Math.round(2 * A.org[0] / A.step);
    let sv = 0, si = 0, dv = 0, di = 0, id = this.sys[s].first;
    for (const p of L) {
      for (let m = 0; m <= p[2]; m++, id++) {
        for (let k = 0; k < p[4]; k++) {
          const a = (sv + k) * 6, b = (sv + k) * 12, d = (dv + k) * 4, ao = V[b + 7] >> 1;
          P[d] = m ? flip - v16[a] : v16[a]; P[d + 1] = v16[a + 1]; P[d + 2] = v16[a + 2]; P[d + 3] = id;
          N[d] = m ? -i8[b + 8] : i8[b + 8]; N[d + 1] = i8[b + 9]; N[d + 2] = i8[b + 10]; N[d + 3] = V[b + 6] ? -ao - 1 : ao;
        }
        this.parts[id].v = [dv, p[4]]; const off = dv - sv; for (let k = 0; k < p[5]; k++) X[di + k] = idx[si + k] + off;
        dv += p[4]; di += p[5];
      }
      sv += p[4]; si += p[5];
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('aPos', new THREE.BufferAttribute(P, 4)); g.setAttribute('aNrm', new THREE.BufferAttribute(N, 4)); g.setIndex(new THREE.BufferAttribute(X, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 3);
    const meshes = this.mats.slice(0, 2).map((m, i) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = i; o.visible = false; this.scene.add(o); return o; });
    Object.assign(this.sys[s], { meshes, P, N, ready: true });
  }

  // fn(part) -> { a, b, hi, ghost }: in the main view, in the compare view, 0/1/2 highlight, 0 solid / 1 glass / 2 faint
  apply(fn) {
    for (const s of Object.values(this.sys)) s.any = [false, false];
    for (const p of this.parts) {
      const q = fn(p), i = p.id * 4; this.state[i] = q.a ? 255 : 0; this.state[i + 1] = q.b ? 255 : 0; this.state[i + 2] = this.base[p.id] = q.hi === 2 ? 255 : q.hi ? 128 : 0; this.state[i + 3] = q.ghost === 2 ? 255 : q.ghost ? 128 : 0;
      p.on = q.a || q.b; p.solid = !q.ghost; if (p.on) this.sys[p.sys].any[q.ghost ? 1 : 0] = true;
    }
    this.sync(); this.tS.needsUpdate = true; this.draw();
  }
  sync() { for (const s of Object.values(this.sys)) s.meshes?.forEach((m, i) => { m.visible = !!s.any?.[i]; }); }
  hover(id) { if (this.hov === id) return; for (const h of [this.hov, id]) if (h != null) { const i = h * 4 + 2; if (this.state[i] < 200) this.state[i] = h === id ? (this.move ? 60 : 128) : this.base[h]; } this.hov = id; this.tS.needsUpdate = true; this.draw(); }

  resize() {
    const b = this.canvas.parentElement, w = b.clientWidth, h = b.clientHeight; if (!w || !h) return;
    this.w = w; this.h = h; this.dpr = Math.min(devicePixelRatio || 1, this.maxDpr) * this.scale; this.r.setPixelRatio(this.dpr); this.r.setSize(w, h, false);
    this.aim(); if (this.home && !this.moved) this.look(...this.home, true); else this.recenter(); this.onresize?.(); this.draw();
  }
  // The canvas fills the window behind the panels, so the picture is shifted to sit in the free space between them
  aim() { this.cam.aspect = this.w / this.h; this.cam.setViewOffset(this.w, this.h, -this.ox, -this.oy, this.w, this.h); }
  recenter() { const p = this.pads(); this.ox = (p.l - p.r) / 2; this.oy = (p.t - p.b) / 2; if (this.w) this.aim(); this.draw(); }
  // Fit a sphere [x,y,z,r] seen from direction d
  look(at, d, now) {
    this.home = [at, d]; this.moved = false; const t = new THREE.Vector3(at[0], at[1], at[2]), dir = new THREE.Vector3(...d).normalize(), h = this.h || 1, p = this.pads();
    const wide = Math.max(90, (this.w || 1) - p.l - p.r - 2 * (this.inset || 0)), high = Math.max(120, h - p.t - p.b), tan = Math.tan(this.cam.fov * Math.PI / 360), f = tan * Math.min(high, wide * (at[3] > 0.5 ? 2.2 : 1)) / h;
    const to = { t, p: t.clone().addScaledVector(dir, at[3] / f) }, ox = (p.l - p.r) / 2, oy = (p.t - p.b) / 2;
    if (now || matchMedia('(prefers-reduced-motion: reduce)').matches) { this.tween = null; this.ox = ox; this.oy = oy; if (this.w) this.aim(); this.ctl.target.copy(to.t); this.cam.position.copy(to.p); this.ctl.update(); this.draw(); this.onsettle?.(); return; }
    const s0 = new THREE.Spherical().setFromVector3(this.cam.position.clone().sub(this.ctl.target)), s1 = new THREE.Spherical().setFromVector3(to.p.clone().sub(to.t));
    let dt = s1.theta - s0.theta; dt -= Math.round(dt / (2 * Math.PI)) * 2 * Math.PI;
    this.tween = { k: 0, t0: this.ctl.target.clone(), t1: to.t, s0, s1, dt, o0: [this.ox, this.oy], o1: [ox, oy], at: performance.now() }; this.draw();
  }
  dir() { return this.cam.position.clone().sub(this.ctl.target).normalize().toArray(); }
  step(now) {
    const w = this.tween; if (!w) return; const k = Math.min(1, (now - w.at) / 900), e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
    const s = new THREE.Spherical(Math.exp(Math.log(w.s0.radius) * (1 - e) + Math.log(w.s1.radius) * e), w.s0.phi + (w.s1.phi - w.s0.phi) * e, w.s0.theta + w.dt * e);
    this.ox = w.o0[0] + (w.o1[0] - w.o0[0]) * e; this.oy = w.o0[1] + (w.o1[1] - w.o0[1]) * e; this.aim();
    this.ctl.target.lerpVectors(w.t0, w.t1, e); this.cam.position.setFromSpherical(s).add(this.ctl.target); if (k >= 1) { this.tween = null; this.onsettle?.(); }
  }
  zoom(f) { this.moved = true; this.tween = null; this.cam.position.sub(this.ctl.target).multiplyScalar(f).add(this.ctl.target); this.ctl.update(); this.draw(); }
  turn(a) { this.moved = true; this.tween = null; this.cam.position.sub(this.ctl.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), a).add(this.ctl.target); this.ctl.update(); this.draw(); }

  draw() { if (!this.raf && !this.paused) this.raf = requestAnimationFrame(t => { this.raf = 0; this.render(t); }); }
  render(now = performance.now()) {
    this.step(now); const dt = Math.min(0.1, Math.max(0, (now - (this.prev ?? now)) / 1000)); this.prev = now; this.pulse(dt); const gap = (this.want || 0) - this.out; if (gap) { this.out = Math.abs(gap) < 0.004 ? this.want : this.out + gap * Math.min(1, dt * 7); this.u.uPull.value.w = this.out; } else this.u.uPull.value.w = this.out; const more = !!((this.want || 0) - this.out) | !!this.ctl.update(dt || 0.016) || this.tween || (this.live && this.playing); this.u.uOff.value.set(0, 0);
    this.r.setRenderTarget(null); this.r.clear(); if (this.floor) this.r.render(this.back, this.cam); this.r.render(this.scene, this.cam); this.onframe?.();
    // keep slow graphics chips responsive: lower the resolution if frames take too long
    if (this.last && now - this.last < 400) { this.frame.push(now - this.last); if (this.frame.length > 24) { const m = this.frame.sort((a, b) => a - b)[12]; this.frame = []; if (m > 45 && this.scale > 0.5) { this.scale *= 0.75; this.resize(); } } }
    this.last = now; if (more) this.draw();
  }
  // Set up a movement: which joints turn, and which parts are stiff (bones, teeth) and so must not bend
  setMove(m) {
    this.move = m; const u = this.u, row = (W * H * 2) * 4, stiff = new Set(['bone', 'tooth', 'nail', 'cart']);
    for (let j = 0; j < 2; j++) { const q = m?.joints[j]; u.uJq.value[j].set(0, q ? q.blend : 0, q ? q.region : 0, q?.twist ? 1 : 0); if (q) { u.uJp.value[j].set(...q.at); u.uJa.value[j].set(...q.axis).normalize(); u.uJd.value[j].set(...q.dir).normalize(); } }
    for (const p of this.parts) for (let j = 0; j < 2; j++) {
      const q = m?.joints[j]; let w = 0;
      if (q) { if (q.region < 3 && (p.hi[0] < 0 || ['organs', 'heart', 'brain', 'repro'].includes(p.sys) && p.kind !== 'hair')) w = 0; else { const r = q.stiff?.find(([re]) => re.test(p.name)); w = r ? r[1] : stiff.has(p.kind) && (p.sys === 'bones' || p.sys === 'skin') ? (this.follow(q, p.mean) > 0.5 ? 1 : 0) : -1; } }
      this.meta[row + p.id * 4 + j] = w;
    }
    this.tM.needsUpdate = true; this.bend(0, 0);
  }
  // deg: one angle per joint; work: 0 to 1, how hard the chosen muscles pull
  bend(deg, work) { const m = this.move; this.angle = deg; m?.joints.forEach((q, j) => { this.u.uJq.value[j].x = deg * q.turn * Math.PI / 180; }); this.u.uWork.value = m ? work : 0; this.draw(); }
  follow(q, c) {
    const k = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, dir = new THREE.Vector3(...q.dir).normalize(), d = new THREE.Vector3(c[0] - q.at[0], c[1] - q.at[1], c[2] - q.at[2]).dot(dir), w = q.twist ? k(0, q.blend, d) : k(-q.blend, q.blend, d), e = 0.203 + (0.166 - 0.203) * k(0.9, 1.07, c[1]);
    return q.region === 1 ? (c[0] > e && c[1] < 1.35 ? w : 0) : q.region === 2 ? (c[0] < e && c[0] > 0 ? w : 0) : w;
  }
  // Where a part's centre sits on screen when the joint is at a given angle (used to follow the pointer)
  bentAt(p, deg) {
    const v = new THREE.Vector3(...p.c), row = (W * H * 2 + p.id) * 4; this.move.joints.forEach((q, j) => { let w = this.meta[row + j]; if (w < 0) w = this.follow(q, p.c); const at = new THREE.Vector3(...q.at); v.sub(at).applyAxisAngle(new THREE.Vector3(...q.axis).normalize(), deg * q.turn * w * Math.PI / 180).add(at); });
    v.project(this.cam); return [(v.x * 0.5 + 0.5) * this.w, (0.5 - v.y * 0.5) * this.h];
  }
  // Lift the selected parts out of the body, towards the viewer, so they can be turned on their own
  takeOut(ps) {
    if (!ps) { this.want = 0; this.ctl.enableRotate = true; this.draw(); return; }
    const c = new THREE.Vector3(), box = new THREE.Box3(); ps.forEach(p => { c.add(new THREE.Vector3(...p.mean)); box.expandByPoint(new THREE.Vector3(...p.lo)); box.expandByPoint(new THREE.Vector3(...p.hi)); }); c.divideScalar(ps.length);
    const r = box.getSize(new THREE.Vector3()).length() / 2, q = this.pads(), room = Math.min(this.h - q.t - q.b, this.w - q.l - q.r), eye = this.cam.position, D = r / (Math.tan(this.cam.fov * Math.PI / 360) * room / this.h) * 1.12, far = eye.distanceTo(c), dir = this.ctl.target.clone().sub(eye).normalize();
    this.u.uPull.value.set(...eye.clone().addScaledVector(dir, Math.max(0.05, Math.min(D, far * 0.92))).sub(c).toArray(), this.out); this.spin.identity(); this.u.uTurn.value.identity(); this.tween = null; this.want = 1; this.ctl.enableRotate = false; if (matchMedia('(prefers-reduced-motion: reduce)').matches) this.out = 1; this.draw();
  }
  turnOut(dx, dy) {
    const right = new THREE.Vector3().setFromMatrixColumn(this.cam.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(this.cam.matrixWorld, 1);
    this.spin.premultiply(new THREE.Quaternion().setFromAxisAngle(up, dx * 0.01)).premultiply(new THREE.Quaternion().setFromAxisAngle(right, dy * 0.01)); this.u.uTurn.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(this.spin)); this.draw();
  }
  // Advance the heartbeat, the breath and the blood flow
  pulse(dt) {
    const L = this.live, u = this.u; if (!L) { u.uBeat.value.set(0, 0); u.uBreath.value = 0; u.uFlow.value = -1; return; }
    if (this.playing) { const a = this.phase; this.phase += dt * this.bpm / 60; this.air += dt / 4.2; const c = Math.floor(this.phase), f = this.phase - c; if (L.beat) { if (a < c + 0.16 && f >= 0.16) this.onbeat?.(0); if (a < c + 0.5 && f >= 0.5) this.onbeat?.(1); } }
    const f = this.phase % 1, bump = (a, b, c, d) => { const s = (x, y) => { const k = Math.max(0, Math.min(1, (f - x) / (y - x))); return k * k * (3 - 2 * k); }; return s(a, b) - s(c, d); };
    u.uBeat.value.set(L.beat ? bump(0.14, 0.32, 0.44, 0.72) : 0, L.beat ? bump(0, 0.08, 0.12, 0.26) : 0);
    const g = this.air % 1; u.uBreath.value = L.breath ? (g < 0.42 ? 0.5 - 0.5 * Math.cos(Math.PI * g / 0.42) : 0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, (g - 0.42) / 0.5))) : 0; u.uFlow.value = L.flow ? this.phase % 1000 : -1;
  }
  // Slice the heart: k runs from 0 (whole) to 1 (cut to the back)
  cut(k) { const n = new THREE.Vector3(-0.3, 0.12, 1).normalize(), a = n.dot(new THREE.Vector3(0.03, 1.285, 0.085)), b = n.dot(new THREE.Vector3(0.02, 1.285, -0.02)); this.u.uCut.value.set(n.x, n.y, n.z, k == null ? 99 : a + (b - a) * k); this.draw(); }
  pick(x, y) {
    const d = this.dpr, pw = Math.round(this.w * d), ph = Math.round(this.h * d), px = Math.floor(x * d), py = Math.floor(y * d), c = this.cam;
    c.setViewOffset(pw, ph, px - this.ox * d, py - this.oy * d, 1, 1); this.u.uOff.value.set(px, ph - 1 - py); this.scene.overrideMaterial = this.mats[2];
    const hid = Object.values(this.sys).flatMap(s => s.meshes?.[1].visible ? [s.meshes[1]] : []); hid.forEach(m => { m.visible = false; });
    this.r.setRenderTarget(this.target); this.r.clear(); this.r.render(this.scene, c); this.r.readRenderTargetPixels(this.target, 0, 0, 1, 1, this.px);
    this.r.setRenderTarget(null); this.scene.overrideMaterial = null; hid.forEach(m => { m.visible = true; }); this.aim(); this.u.uOff.value.set(0, 0);
    const id = this.px[0] + this.px[1] * 256 - 1; return id >= 0 && this.px[3] ? this.parts[id] : null;
  }
  // For each part, find a point on its surface that the viewer can really see (null if it is hidden from here)
  anchors(list) {
    const w = 320, h = Math.max(1, Math.round(w * this.h / this.w)), rt = new THREE.WebGLRenderTarget(w, h), buf = new Uint8Array(w * h * 4), mode = this.u.uMode.value; this.cam.updateMatrixWorld();
    const glass = new Set(list.filter(p => !p.solid)), hid = Object.values(this.sys).flatMap(s => s.meshes?.[1].visible ? [s.meshes[1]] : []); hid.forEach(m => { m.visible = false; });
    this.u.uMode.value = 0; this.scene.overrideMaterial = this.mats[2]; this.r.setRenderTarget(rt); this.r.clear(); this.r.render(this.scene, this.cam); this.r.readRenderTargetPixels(rt, 0, 0, w, h, buf);
    this.r.setRenderTarget(null); this.scene.overrideMaterial = null; this.u.uMode.value = mode; hid.forEach(m => { m.visible = true; }); rt.dispose();
    const px = new Map(list.map(p => [p.id, []])); for (let i = 0; i < w * h; i++) { const a = px.get(buf[i * 4] + buf[i * 4 + 1] * 256 - 1); if (a) a.push(i); }
    const V = new THREE.Vector3(), eye = this.cam.position, cut = this.u.uCut.value;
    return list.map(p => {
      const a = px.get(p.id); if (glass.has(p)) return p.c; if (a.length < 12) return null;
      let mx = 0, my = 0; for (const i of a) { mx += i % w; my += Math.floor(i / w); } mx /= a.length; my /= a.length;
      let best = 1e9, bi = 0; for (const i of a) { const x = i % w, y = Math.floor(i / w); let d = (x - mx) ** 2 + (y - my) ** 2; for (const o of [-2, 2, -2 * w, 2 * w]) if (buf[(i + o) * 4] !== buf[i * 4] || buf[(i + o) * 4 + 1] !== buf[i * 4 + 1]) d += 60; if (d < best) { best = d; bi = i; } }
      const tx = (bi % w + 0.5) / w * 2 - 1, ty = (Math.floor(bi / w) + 0.5) / h * 2 - 1, { P, N } = this.sys[p.sys], st = this.u.uStep.value, o = this.u.uOrg.value, off = this.shift(p); let bd = 1e9, pt = null;
      for (let k = p.v[0]; k < p.v[0] + p.v[1]; k++) {
        const x = P[k * 4] * st - o.x, y = P[k * 4 + 1] * st - o.y, z = P[k * 4 + 2] * st - o.z; if (p.flag === 1 && cut.w < 90 && x * cut.x + y * cut.y + z * cut.z > cut.w) continue; if (cut.w > 90 && N[k * 4] * (eye.x - x - off[0]) + N[k * 4 + 1] * (eye.y - y - off[1]) + N[k * 4 + 2] * (eye.z - z - off[2]) < 0) continue;
        V.set(x + off[0], y + off[1], z + off[2]).project(this.cam); const d = ((V.x - tx) * this.w) ** 2 + ((V.y - ty) * this.h) ** 2 + V.z * 4; if (d < bd) { bd = d; pt = [x, y, z]; }
      }
      return pt;
    });
  }
  shift(p) { const f = this.u.uFocus.value, s = this.u.uSpread.value, e = this.u.uExplode.value; return [(p.mean[0] - f.x) * s.x * e, (p.mean[1] - f.y) * s.y * e, (p.mean[2] - f.z) * s.z * e]; }
  // Screen position of a point on a part, following the Separate slider
  project(p, at = p.c) {
const o = this.shift(p), v = new THREE.Vector3(at[0] + o[0], at[1] + o[1], at[2] + o[2]).project(this.cam);
    return [(v.x * 0.5 + 0.5) * this.w, (0.5 - v.y * 0.5) * this.h];
  }
  compare(mode, x, y, r) { const d = this.dpr; this.u.uMode.value = mode; this.u.uSplit.value = x * d; this.u.uLens.value.set(x * d, (this.h - y) * d, r * d); this.draw(); }
  explode(k, focus, spread) { this.u.uExplode.value = k; if (focus) this.u.uFocus.value.set(...focus); if (spread) this.u.uSpread.value.set(...spread); this.draw(); }
  colors(accent) { this.u.uAccent.value.set(...accent); this.draw(); }
}
