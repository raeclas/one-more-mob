// Omniblade's ten cuts, weakest to strongest. Looks only: they deal no damage, and the target is only lit or darkened with the rest of the picture.
// The shapes are the ones painted in tools/fx/ladder.py, moved into shaders so they can be drawn on, held and torn away.
// Places are written as in those pictures: x and y from 0 to 1, y down, the target's middle at (.5, .335), him at (.5, .545), one picture 16 m wide on Slime King.
// ctx: { camera, addFx, juice, hero: () => unit }. A target is a game unit: x, z, r, h, obj. Needs a renderer made with stencil: true (he stands in front of his own cuts).
import * as THREE from 'three';
import { makePixelCuts } from './pixel-cuts.js';

const R = (a, b) => a + Math.random() * (b - a), clamp = v => Math.max(0, Math.min(1, v)), ramp = (t, a, b) => clamp((t - a) / (b - a)), out = p => 1 - Math.pow(1 - p, 3), rad = Math.PI / 180;
const C = h => new THREE.Color().setHex(h, THREE.LinearSRGBColorSpace);   // colours go to the screen as they are, like in the painted pictures
const WHITE = 0xffffff, PALE = 0xc4e4ff, BLUE = 0x4a88ff, INK = 0x0e0a1a, VIOLET = 0x5c2cd6, GOLD = 0xffc454, CREAM = 0xfff5d6, EMBER = 0xe68024;
const HERO = 0x80, FOE = 0x40, share = g => { g.userData.shared = true; return g; }, quad = share(new THREE.PlaneGeometry(2, 2));
// The game throws an effect's material away when it ends, and with the last one its shader. The first of each kind is kept, so no hit has to rebuild it.
const kept = new Set(), keep = (kind, m) => { if (!kept.has(kind)) { kept.add(kind); m.userData.shared = true; } return m; };

// Hairs: long smears of noise (red) and soft lumps (green), both spread evenly from 0 to 1.
let grainTex = null; const grain = () => grainTex ||= noise(1, 25, 6, 6);
function noise(r1, r2, g1, g2) {   // two fields of noise, each blurred up and down, then sideways
  const N = 256, field = (ry, rx) => {
    let a = Float32Array.from({ length: N * N }, Math.random);
    const pass = (r, step, line) => { const b = new Float32Array(N * N); for (let l = 0; l < N; l++) { let s = 0; for (let i = -r; i <= r; i++) s += a[l * line + ((i + N) % N) * step]; for (let i = 0; i < N; i++) { b[l * line + i * step] = s; s += a[l * line + ((i + r + 1) % N) * step] - a[l * line + ((i - r + N) % N) * step]; } } a = b; };
    for (let i = 0; i < 3; i++) { pass(rx, 1, N); pass(ry, N, 1); }
    const ix = Uint32Array.from(a, (_, i) => i).sort((p, q) => a[p] - a[q]), o = new Uint8Array(N * N); ix.forEach((p, i) => { o[p] = i / (N * N) * 256; }); return o;
  };
  const a = field(r1, r2), b = field(g1, g2), d = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { d[i * 4] = a[i]; d[i * 4 + 1] = b[i]; d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

const VERT = 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', FULL = 'varying vec2 v; void main(){ v = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const LAYER = { transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };   // rgb already times alpha; light on top costs no alpha
const only = (mask, ref) => ({ stencilWrite: true, stencilWriteMask: 0, stencilFuncMask: mask, stencilRef: ref, stencilFunc: THREE.EqualStencilFunc });   // draw only where the picture is him, the target, or neither
const U = o => { const u = {}; for (const k in o) u[k] = { value: o[k] }; return u; };
const mat = (kind, uniforms, fragmentShader, extra = {}, vertexShader = VERT) => keep(kind, new THREE.ShaderMaterial({ uniforms: U(uniforms), vertexShader, fragmentShader, ...LAYER, ...extra }));

const PAINT = `varying vec2 v; uniform sampler2D grain; uniform vec3 core, mid, edge; uniform float w, ink, rim, peak, dry, glow, gain, head, gone, seed, unit;
  const vec3 INK = vec3(0.055, 0.039, 0.102);
  float ss(float a, float b, float x){ return smoothstep(a, b, x); }`;
// A crescent: sharp bright rim outside, hairs inside. head draws it on, gone tears it off along its hairs, oldest part first.
const ARC = PAINT + `uniform float a0, sg, sp; uniform vec2 rr;
  void main(){
    vec2 p = vec2(v.x, -v.y) * 1.25; float r = length(p) + 1e-6, u = mod((degrees(atan(p.y, p.x)) - a0) * sg, 360.0) / sp;
    float fr = fwidth(r); if (u > head || u > 1.0) discard;
    float U = clamp(u / max(head, 0.001), 0.0, 1.0), pk = mix(0.86, peak, ss(0.75, 1.0, head)), R0 = min(rr.x, rr.y);
    float th = w * pow(ss(0.0, pk, U), 0.8) * (1.0 - pow(ss(pk, 1.0, U), 1.6)) * (1.0 - 0.3 * gone) + 1e-4, k0 = (1.0 - r) / th;
    float lo = texture2D(grain, vec2(u * 0.9 + seed, (clamp(k0, -0.2, 1.6) * min(420.0, w * R0 * 1890.0) + 90.0) / 256.0)).r; lo = 0.5 + (lo - 0.5) * ss(3.0, 20.0, th / fr);
    float sharp = 1.6 * fr / th, wear = u * 2.6 - 0.35 - gone * 3.35;
    float a = ss(-sharp, sharp * 0.5, k0) * (1.0 - ss(0.30, 1.02, k0 + (lo - 0.5) * dry * 1.5)) * ss(-0.05, 0.10, lo + wear) * step(0.003, th) * gain;
    float far = r > 1.0 ? (r - 1.0) * R0 : max(0.0, k0 - 0.6) * th * R0, g = (0.5 * exp(-far / 0.008) + 0.32 * exp(-far / 0.028)) * ss(0.0, 0.03, th * R0) * ss(-0.5, 0.4, 0.5 + wear) * glow * gain;
    float k = clamp(k0 + (lo - 0.5) * 0.28, 0.0, 1.0); vec3 c = mix(core, mid, ss(rim, rim + 0.16, k)); c = mix(c, edge, ss(0.32, 0.62, k));
    c = mix(c, INK, ss(rim + 0.10, rim + 0.20, k) * ink); c = mix(c, edge, ss(0.80, 0.93, lo) * ss(0.2, 0.4, k0) * (1.0 - ss(0.7, 1.0, k0)) * 0.8 * step(0.01, ink));
    gl_FragColor = vec4(c * a + (edge * g + core * exp(-far / 0.004) * g * 0.5) * (1.0 - a * ss(0.0, 0.2, ink) * step(r, 1.0)), a);
  }`;
// A straight cut: needle ends, bright middle, hairs along its sides, ink around it. box: half length and half height of the sheet, in pictures
const LINE = PAINT + `uniform vec2 box; uniform float len, bend, belly;
  void main(){
    float u = v.x * box.x / len + 0.5, y = v.y * box.y, U = clamp(u / max(head, 0.001), 0.0, 1.0), fy = fwidth(y); if (u < 0.0 || u > min(head, 1.0)) discard;
    float off = y - bend * len * 4.0 * u * (1.0 - u), b = mix(0.88, belly, ss(0.7, 1.0, head));
    float th = w * (U < b ? ss(-0.05, b, U) : pow(1.0 - ss(b, 1.0, U), 1.2)) * pow(1.0 - gone, 1.4) + 1e-5, d = abs(off) / th;
    float lo = texture2D(grain, vec2(u * 0.94 + seed, (clamp(off / w, -6.0, 6.0) * 55.0 + 250.0) / 256.0)).r, sharp = clamp(1.2 * fy / th, 0.0, 3.0), wear = ss(-0.05, 0.10, lo + u * 1.6 + 0.2 - gone * 2.6);
    float a = (1.0 - ss(1.0 - sharp, 1.001 + sharp * 0.3, d + (lo - 0.5) * dry)) * gain * wear, big = 0.0, bs = 0.0;
    if (ink > 0.0) { float e = d / (1.0 + ink * 1.7) + (lo - 0.5); big = (1.0 - ss(0.9, 1.1, e)) * gain * wear; bs = (1.0 - ss(0.95, 1.35, e)) * 0.8 * gain * wear; }
    float far = max(0.0, abs(off) - th * (1.0 + ink)), g = (0.5 * exp(-far / 0.007) + 0.3 * exp(-far / 0.024)) * ss(0.0, 0.004, th) * glow * gain * wear * (1.0 - gone);
    vec3 c = edge * bs; float o = bs; c = mix(c, INK, big); o = mix(o, 1.0, big); c = mix(c, mix(core, mid, ss(0.55, 0.9, clamp(d, 0.0, 1.0))), a); o = mix(o, 1.0, a);
    gl_FragColor = vec4(c + edge * g * (1.0 - o), o);
  }`;
const STAR = `varying vec2 v; uniform vec3 color; uniform vec4 arms; uniform float turn, k;
  float arm(float t, float l){ float c = cos(t), s = sin(t), a = abs(v.x * c + v.y * s) / max(l, 0.001), b = abs(v.y * c - v.x * s) / 0.035; float q = max(0.0, 1.0 - a); return q * q * exp(-pow(b / max(q, 0.05), 2.0)); }
  void main(){ float d = length(v); vec3 c = color * exp(-pow(d * 5.2, 2.0)) * 0.9 + arm(turn, arms.x) + arm(turn + 1.5708, arms.y) + arm(turn + 0.7, arms.z) + arm(turn - 0.7, arms.w); gl_FragColor = vec4(c * k, 0.0); }`;
const DUST = `varying vec2 v; uniform sampler2D grain; uniform vec3 color; uniform float k, hollow, seed;
  void main(){ float d = length(v), t = atan(v.y, v.x) / 6.28318; float n = texture2D(grain, vec2(d * 0.24 - k * 0.05 + seed, t * 2.0)).g * 0.5 + texture2D(grain, vec2(d * 0.5 + seed, t * 5.0)).g * 0.5;
    float a = (1.0 - smoothstep(0.55, 1.0, d + (n - 0.5) * 0.9)) * smoothstep(hollow * 0.7, hollow + 0.01, d) * smoothstep(0.3, 0.8, n - (1.0 - k) * 0.35) * k; gl_FragColor = vec4(color * a, a); }`;
const RAYS = `varying vec2 v; uniform sampler2D grain; uniform vec3 color; uniform vec2 at; uniform float k, seed, asp, r0;
  void main(){ vec2 p = (v - at) * vec2(asp, 1.0); float t = atan(p.y, p.x) / 6.28318, d = length(p), n = texture2D(grain, vec2(0.13 + seed * 0.37, t * 2.0 + seed)).r, m = texture2D(grain, vec2(0.61 + seed * 0.53, t * 3.0 + seed)).r;
    float e = pow(max(n, m), 5.0), a = smoothstep(0.40, 0.75, e * smoothstep(r0, r0 * 2.6, d)) * k; gl_FragColor = vec4(color * a, a); }`;
const VEIL = `varying vec2 v; uniform vec3 color; uniform vec2 at; uniform float k, hole, asp;
  void main(){ float d = length((v - at) * vec2(asp, 1.2)), a = k * (hole > 0.0 ? mix(0.55, 1.0, smoothstep(0.15, hole, d)) : 1.0); gl_FragColor = vec4(color * a, a); }`;
const LIGHT = 'varying vec2 v; uniform vec3 color; uniform float k; void main(){ float d = length(v); gl_FragColor = vec4(color * k * exp(-d * d * 4.5) * (1.0 - smoothstep(0.8, 1.0, d)), 1.0); }';
// The picture drawn so far, in black and white. dark: what white on the ground is brought down to; he stays pure black and white
const MONO = 'varying vec2 v; uniform sampler2D pic; uniform float k, him; void main(){ vec3 c = texture2D(pic, v * 0.5 + 0.5).rgb; float b = dot(c, vec3(0.3333)); b = mix(smoothstep(0.30, 0.62, b) * 0.30 + 0.02, smoothstep(0.25, 0.60, b), him); gl_FragColor = vec4(vec3(b) * k, k); }';

// Flecks thrown from a point: ink, or sparks. One mesh for all of them, moved in the shader.
const flecks = (() => {
  const n = 180, pos = [], rnd = [], ix = []; for (let i = 0; i < n; i++) { const r = [Math.random(), Math.random(), Math.random(), i / n]; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x, y, 0); rnd.push(...r); } const o = i * 4; ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('rnd', new THREE.Float32BufferAttribute(rnd, 4)); g.setIndex(ix); return share(g);
})();
const FLECK_V = `attribute vec4 rnd; varying vec2 v; varying float far; uniform float p, many, size, spread, ang, wide, fall, seed;
  void main(){ vec3 q = fract(rnd.xyz + seed * vec3(1.0, 1.7, 2.3)); float s = (q.x * 2.0 - 1.0), t = ang + s * abs(s) * wide, go = 1.0 - pow(1.0 - p, 3.0), f = spread * pow(q.y, 0.6);
    vec2 d = vec2(cos(t), sin(t)); float z = size * mix(0.25, 1.0, pow(q.z, 1.6)) * (1.25 - f / spread) * (1.0 - smoothstep(0.35 + 0.4 * q.x, 1.0, p)); if (rnd.w > many) z = 0.0;
    float l = 1.0 + 2.6 * (1.0 - p) * f / spread; v = position.xy; far = f / spread; vec2 e = position.xy * vec2(l, 1.0) * z * 2.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(d * f * go + vec2(d.x * e.x - d.y * e.y, d.y * e.x + d.x * e.y) - vec2(0.0, fall * p * p), 0.0, 1.0); }`;
const FLECK_F = 'varying vec2 v; uniform vec3 color, halo; uniform float lit; void main(){ float d = length(v), a = 1.0 - smoothstep(0.38, 0.55, d); gl_FragColor = vec4(color * a + halo * lit * exp(-d * d * 5.0) * (1.0 - smoothstep(0.7, 1.0, d)), a); }';

// Seconds from the start of a cut to its hit; the damage number waits for it.
export const CUT_HIT = { W: 0.13, E: 0.2, R: 0.17, T: 0.17, F: 0.22, D: 0.66, SQ: 0.24, SW: 0.24, M: 1.06 };

// renderer and foes: give both to get the pixel cuts (pixel-cuts.js) in place of the ones below
export function makeOmniCuts({ camera, addFx, juice, hero, renderer, foes }) {
  const q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), v3 = new THREE.Vector3();
  const stamp = (obj, bit) => obj.traverse(o => { for (const m of [].concat(o.isMesh && o.material || [])) if (!m.userData.fx && m.stencilRef !== bit) Object.assign(m, { stencilWrite: true, stencilRef: bit, stencilWriteMask: HERO | FOE, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }); });
  const punch = {}, lens = () => { camera.zoom = 1 + Object.values(punch).reduce((a, b) => a + b, 0); camera.updateProjectionMatrix(); };
  let big = null, flip = 1;   // big: the strongest dark cut still playing. Weaker ones wait for it to finish
  const clear = rank => !big || rank > big.rank;
  const claim = (rank, sec, dark) => { const me = big = { rank, dark: dark || !!big?.dark }; addFx(new THREE.Group(), sec, (o, p) => { if (p >= 1 && big === me) big = null; }); };

  // Only Light Speed Slash dims the light a little; the cuts below it only add light, or the ground would pulse at ten hits a second.
  // The whole screen goes dark at most once in REST seconds, shared by every cut but the last one; in between the same cut plays in daylight. Chance alone would
  // darken it every few seconds, sometimes twice in a row. Never for someone who asked their device for less motion.
  const REST = 30, still = matchMedia('(prefers-reduced-motion: reduce)'); let night = null;
  const darken = always => { if (still.matches || night && !always) return false; const me = night = {}; addFx(new THREE.Group(), REST, (o, p) => { if (p >= 1 && night === me) night = null; }); return true; };

  // One cut's place on the screen: flat towards the camera, through the target's middle. face: turn the picture so that he is always on the near side of the cut
  function stage(tg, { min = 0, face = false, mirror = false } = {}) {
    const h = hero(); stamp(h.obj, HERO); stamp(tg.obj, FOE);
    const S = Math.max(min, 4.2 + 4.5 * tg.r), right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion), mid = new THREE.Vector3(tg.x, tg.h * 0.5, tg.z), me = new THREE.Vector3(h.x, h.h * 0.4, h.z); mid.hub = mid; me.hub = me;
    // The player may turn the camera while a cut plays: before each drawing, turn the sheet the same way about its hub (the target or him), so it stays flat to the screen
    const start = camera.quaternion.clone().invert(), follow = (o, hub) => { o.onBeforeRender = (r, sc, cam) => { q.copy(cam.quaternion).multiply(start); v3.copy(o.position).sub(hub).applyQuaternion(q).add(hub); o.matrixWorld.compose(v3, q.multiply(o.quaternion), o.scale); }; };
    const d = me.clone().sub(mid), turn = face ? Math.atan2(d.dot(up), d.dot(right)) + Math.PI / 2 : 0, mx = mirror ? -1 : 1, c = Math.cos(turn), n = Math.sin(turn);
    const from = (o, x, y, k = S) => { const a = x * mx * k, b = y * k; return Object.assign(o.clone().addScaledVector(right, a * c - b * n).addScaledVector(up, a * n + b * c), { hub: o }); };
    const at = (x, y) => from(mid, x - 0.5, 0.335 - y), by = (x, y, k) => from(me, x - 0.5, 0.545 - y, k);   // measured from the target, or from him
    const sheet = (m, pos, sx, sy, rot, order) => { const o = new THREE.Mesh(quad, m); o.position.copy(pos); o.scale.set(sx * mx, sy, 1); o.renderOrder = order; o.frustumCulled = false; o.userData.rot = turn + mx * rot; o.quaternion.copy(camera.quaternion).multiply(q.setFromAxisAngle(Z, o.userData.rot)); o.visible = false; follow(o, pos.hub); return o; };
    const base = o => ({ grain: grain(), core: C(o.core ?? WHITE), mid: C(o.mid ?? PALE), edge: C(o.edge ?? BLUE), ink: o.ink ?? 0, dry: o.dry ?? 0.5, glow: o.glow ?? 0.5, gain: o.gain ?? 1, head: 0, gone: 0, seed: Math.random(), unit: S });
    const mask = o => o.behind ? only(HERO | FOE, 0) : only(HERO, 0);
    // on: seconds to draw it, hold: seconds it stands, off: seconds to tear away. swell: how much it grows as it leaves
    const run = (o, m, { t = 0, on = 0.08, hold = 0.05, off = 0.2, swell = 0 }) => { const u = m.material.uniforms, sc = m.scale.clone(); let k = -t; return addFx(m, t + on + hold + off, (_, p, dt) => { k += dt; m.visible = k > 0 && p < 1; u.head.value = Math.max(0.02, out(clamp(k / on))); const g = ramp(k, on + hold, on + hold + off); u.gone.value = Math.pow(g, 1.3); if (swell) m.scale.set(sc.x * (1 + swell * out(g)), sc.y * (1 + swell * out(g)), 1); }); };
    const tall = 2 * mid.clone().sub(camera.position).dot(camera.getWorldDirection(v3)) * Math.tan(camera.fov * rad / 2) / S, wide = tall * camera.aspect;   // how much of the picture the screen shows
    return {
      S, at, by, mid, me, tg, tall, wide,
      arc(pos, rx, ry, rot, a0, a1, w, time, o = {}, k = S) { const m = mat('arc' + !!o.behind, { ...base(o), w, rim: o.rim ?? 0.1, peak: o.peak ?? 0.55, a0, sg: Math.sign(a1 - a0), sp: Math.abs(a1 - a0), rr: new THREE.Vector2(rx, ry) }, ARC, mask(o)); return run(o, sheet(m, pos, rx * k * 1.25, ry * k * 1.25, -rot * rad, 20 + (o.order || 0)), time); },
      line(x0, y0, x1, y1, w, time, o = {}, place = at, k = S) { const L = Math.hypot(x1 - x0, y1 - y0), bend = o.bend ?? 0, by_ = w * (1 + (o.ink || 0) * 1.7) * 1.7 + Math.abs(bend) * L + 0.07; const m = mat('line' + !!o.behind, { ...base(o), w, belly: o.belly ?? 0.45, bend, len: L, box: new THREE.Vector2(L / 2, by_), rim: 0, peak: 0 }, LINE, mask(o)); return run(o, sheet(m, place((x0 + x1) / 2, (y0 + y1) / 2), L / 2 * k, by_ * k, Math.atan2(y0 - y1, x1 - x0), 22 + (o.order || 0)), time); },
      star(pos, r, time, color = PALE, arms = [1, 0.7, 0.35, 0.35], tilt = 0) { const [t, sec] = time, m = sheet(mat('star', { color: C(color), arms: new THREE.Vector4(...arms).multiplyScalar(0.5), turn: tilt, k: 0 }, STAR, only(HERO, 0)), pos, r * S * 2, r * S * 2, 0, 30), u = m.material.uniforms, s0 = m.scale.x; let k = -t; addFx(m, t + sec, (_, p, dt) => { k += dt; m.visible = k > 0; const e = clamp(k / sec); u.k.value = 1.25 * Math.pow(1 - e, 1.5); const s = s0 * (0.7 + 0.5 * out(e)); m.scale.set(s, s, 1); }); },
      drops(pos, n, spread, size, time, { color = INK, halo = BLUE, lit = 0, ang = null, wide = Math.PI, fall = 0.05 } = {}) {
        const [t, sec] = time, m = mat('fleck', { p: 0, many: n / 180, size: size * S, spread: spread * S, ang: ang === null ? 0 : -ang, wide: ang === null ? 3.1416 : wide * 1.6, fall: fall * S, seed: Math.random(), color: C(color), halo: C(halo), lit }, FLECK_F, only(HERO, 0), FLECK_V), o = new THREE.Mesh(flecks, m); o.position.copy(pos); o.scale.x = mx; o.quaternion.copy(camera.quaternion).multiply(q.setFromAxisAngle(Z, turn)); follow(o, pos.hub); o.renderOrder = 28; o.frustumCulled = false; o.visible = false; let k = -t;
        addFx(o, t + sec, (_, p, dt) => { k += dt; o.visible = k > 0; m.uniforms.p.value = clamp(k / sec); });
      },
      dust(pos, rx, ry, color, amount, time, hollow = 0) { const [t, sec] = time, m = sheet(mat('dust', { grain: grain(), color: C(color), k: 0, hollow, seed: Math.random() }, DUST, only(HERO | FOE, 0)), pos, rx * S, ry * S, 0, 12), sc = m.scale.clone(); let k = -t; addFx(m, t + sec, (_, p, dt) => { k += dt; m.visible = k > 0; const e = clamp(k / sec); m.material.uniforms.k.value = amount * Math.min(1, e * 12) * (1 - e); const s = 0.55 + 0.6 * out(e); m.scale.set(sc.x * s, sc.y * s, 1); }); },
      light(pos, r, color, amount, time) { const [t, up_, hold, off] = time, m = sheet(mat('light', { color: C(color), k: 0 }, LIGHT, { blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor }), pos, r * S * 2, r * S * 1.6, 0, 11); let k = -t; addFx(m, t + up_ + hold + off, (_, p, dt) => { k += dt; m.visible = k > 0; m.material.uniforms.k.value = amount * ramp(k, 0, up_) * (1 - out(ramp(k, up_ + hold, up_ + hold + off))); }); },
      // the light of the picture goes down: k for the ground, foe for the target, him for himself
      veil([t, in_, hold, off], k, { color = 0x020409, foe = k * 0.7, him = 0, hole = 0 } = {}) {
        [[HERO | FOE, 0, k], [HERO | FOE, FOE, foe], [HERO, HERO, him]].forEach(([mask_, ref, amount], i) => { if (!amount) return; const m = new THREE.Mesh(quad, mat('veil' + i, { color: C(color), at: new THREE.Vector2(), k: 0, hole, asp: 1 }, VEIL, only(mask_, ref), FULL)), u = m.material.uniforms; m.renderOrder = 10; m.frustumCulled = false; m.visible = false; let s = -t; addFx(m, t + in_ + hold + off, (_, p, dt) => { s += dt; m.visible = s > 0; const e = ramp(s, in_ + hold, in_ + hold + off); u.k.value = amount * out(ramp(s, 0, in_)) * (1 - e * e * (3 - 2 * e)); v3.copy(mid).project(camera); u.at.value.set(v3.x, v3.y); u.asp.value = camera.aspect; }); });
      },
      rays(pos, [t, sec], color, amount, r0 = 0.45, fps = 14) { const m = new THREE.Mesh(quad, mat('rays', { grain: grain(), color: C(color), at: new THREE.Vector2(), k: 0, seed: 0, asp: 1, r0 }, RAYS, only(HERO, 0), FULL)), u = m.material.uniforms; m.renderOrder = 18; m.frustumCulled = false; m.visible = false; let k = -t; addFx(m, t + sec, (_, p, dt) => { k += dt; m.visible = k > 0; u.k.value = amount * (1 - Math.pow(clamp(k / sec), 2)); u.seed.value = Math.floor(k * fps) * 0.618 % 1; v3.copy(pos).project(camera); u.at.value.set(v3.x, v3.y); u.asp.value = camera.aspect; }); },
      // one frame of black and white: the picture so far is copied and drawn back without its colours
      mono([t, sec, off]) {
        const size = new THREE.Vector2(); let pic = null; const pair = [0, 1].map(him => { const m = new THREE.Mesh(quad, mat('mono', { pic: null, k: 0, him }, MONO, only(HERO, him * HERO), FULL)); m.renderOrder = 14 + him; m.frustumCulled = false; m.visible = false; return m; });
        pair[0].onBeforeRender = r => { r.getDrawingBufferSize(size); if (!pic || pic.image.width !== size.x || pic.image.height !== size.y) { pic?.dispose(); pic = new THREE.FramebufferTexture(size.x, size.y); } r.copyFramebufferToTexture(pic); for (const m of pair) m.material.uniforms.pic.value = pic; };
        const g = new THREE.Group(); g.add(...pair); let k = -t; addFx(g, t + sec + off, (_, p, dt) => { k += dt; for (const m of pair) { m.visible = k > 0; m.material.uniforms.k.value = 1 - ramp(k, sec, sec + off); } if (p >= 1) { pic?.dispose(); pic = null; for (const m of pair) m.material.uniforms.pic.value = null; } });
      },
      // light on the target's outline, so it stays readable in the dark: its ink outline drawn once more in colour
      rim(color, [t, in_, hold, off]) { const list = []; tg.obj.traverse(o => { if (o.isMesh && o.visible && o.material.isMeshBasicMaterial && !o.material.map && !o.userData.fx) list.push(o); });   // a flat material with a picture is a 2D sprite, not an outline
        const m = keep('rim', new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false })); m.color.setHex(color); m.userData.fx = true; const twins = list.map(o => { const c = o.isSkinnedMesh ? new THREE.SkinnedMesh(o.geometry, m) : new THREE.Mesh(o.geometry, m); if (o.isSkinnedMesh) c.bind(o.skeleton, o.bindMatrix); else { c.position.copy(o.position); c.quaternion.copy(o.quaternion); c.scale.copy(o.scale); } m.side = o.material.side; c.userData.fx = true; c.frustumCulled = false; c.renderOrder = 16; o.parent.add(c); return c; });
        let k = -t; addFx(new THREE.Group(), t + in_ + hold + off, (_, p, dt) => { k += dt; m.opacity = ramp(k, 0, in_) * (1 - ramp(k, in_ + hold, in_ + hold + off)); if (p >= 1) { for (const c of twins) c.removeFromParent(); if (!m.userData.shared) m.dispose(); } }); },
      after(t, fn) { addFx(new THREE.Group(), t, (_, p) => { if (p >= 1) fn(); }); },
      zoom(key, amount, [t, in_, hold, off]) { let k = -t; addFx(new THREE.Group(), t + in_ + hold + off, (_, p, dt) => { k += dt; punch[key] = amount * out(ramp(k, 0, in_)) * (1 - ramp(k, in_ + hold, in_ + hold + off)); if (p >= 1) delete punch[key]; lens(); }); },
      swing() { hero().play?.('rise'); },
    };
  }

  const SPARK = { color: WHITE, halo: BLUE, lit: 0.8 }, DUSTY = 0xccdbc2;
  const cuts = {
    rest() { night = null; },   // for the test page: the next cut may go dark again
    dark: () => !!big?.dark,   // true while a dark cut plays: the game then leaves out its white hit flash
    Q(tg) {   // Trailing Light: one thin line, every hit
      if (!clear(1)) return; flip = -flip; const s = stage(tg, { mirror: flip < 0 }), y = R(-0.035, 0.035), k = R(-0.03, 0.03);
      s.line(0.345, 0.405 + y + k, 0.665, 0.275 + y - k, 0.0085, { on: 0.05, hold: 0.02, off: 0.13 }, { bend: 0.09, belly: 0.62, dry: 0.35, glow: 0.45 });
    },
    W(tg) {   // X Slash: two crossing lines and a spark where they meet
      if (!clear(2)) return; const s = stage(tg), o = { bend: 0.075, belly: 0.6, dry: 0.4, glow: 0.6 };
      s.line(0.325, 0.455, 0.69, 0.195, 0.0125, { on: 0.06, hold: 0.12, off: 0.2 }, o); s.line(0.675, 0.455, 0.31, 0.195, 0.0125, { t: 0.09, on: 0.06, hold: 0.05, off: 0.2 }, { ...o, bend: -0.075 });
      s.star(s.at(0.5, 0.30), 0.07, [0.13, 0.22]); s.drops(s.at(0.5, 0.30), 26, 0.20, 0.0038, [0.13, 0.32], SPARK); s.after(0.13, () => juice(0.05));
    },
    E(tg) {   // Triple Slash: two arcs around him, then three parallel cuts 0.06 s apart
      if (!clear(3)) return; const s = stage(tg);
      s.light(s.me, 0.26, PALE, 0.3, [0, 0.08, 0.1, 0.25]); s.arc(s.by(0.5, 0.55, 16), 0.165, 0.085, -6, 150, 385, 0.3, { on: 0.16, off: 0.28, swell: 0.25 }, { dry: 0.6, glow: 0.45, gain: 0.9 }, 16); s.arc(s.by(0.5, 0.49, 16), 0.125, 0.062, 2, 330, 520, 0.28, { t: 0.07, on: 0.16, off: 0.28, swell: 0.25 }, { dry: 0.6, glow: 0.4, gain: 0.8 }, 16);
      for (let i = 0; i < 3; i++) s.line(0.30 + i * 0.012, 0.455 - i * 0.072, 0.735 - i * 0.012, 0.345 - i * 0.072, 0.0185 - i * 0.0025, { t: 0.06 + i * 0.06, on: 0.07, hold: 0.17 - i * 0.06, off: 0.26 }, { bend: 0.095, belly: 0.62, dry: 0.55, ink: 0.25, glow: 0.6 });
      s.star(s.at(0.63, 0.30), 0.07, [0.24, 0.24]); s.drops(s.at(0.55, 0.33), 34, 0.26, 0.004, [0.18, 0.4], SPARK); s.after(0.2, () => juice(0.08));
    },
    R(tg) {   // Crescent Slash: one wide crescent of light and ink
      if (!clear(4)) return; const s = stage(tg, { face: true }); s.swing(); const e = s.at(0.80, 0.20);
      s.light(s.at(0.5, 0.42), 0.34, PALE, 0.35, [0.08, 0.08, 0.08, 0.3]); s.dust(s.at(0.5, 0.5), 0.33, 0.085, DUSTY, 0.6, [0.12, 0.6], 0.45);
      s.arc(s.at(0.5, 0.215), 0.345, 0.235, -8, 190, -8, 0.4, { t: 0.09, on: 0.13, hold: 0.09, off: 0.34, swell: 0.05 }, { ink: 0.8, peak: 0.6, rim: 0.13, dry: 0.6, glow: 0.7 });
      s.drops(e, 40, 0.19, 0.006, [0.18, 0.5], { ang: -0.9, wide: 0.55 }); s.after(0.17, () => juice(0.14));
    },
    T(tg) {   // Wheel Slash: a full circle around him that passes through the target
      if (!clear(5)) return; const s = stage(tg, { min: 12 }); s.swing();
      s.light(s.me, 0.42, PALE, 0.5, [0.08, 0.12, 0.12, 0.35]); s.dust(s.by(0.5, 0.56), 0.46, 0.28, DUSTY, 0.55, [0.2, 0.7], 0.6);
      s.arc(s.by(0.5, 0.545), 0.39, 0.235, -7, 75, 415, 0.34, { t: 0.08, on: 0.24, hold: 0.09, off: 0.42, swell: 0.07 }, { ink: 0.85, peak: 0.6, rim: 0.13, dry: 0.6, glow: 0.8 }); s.arc(s.by(0.5, 0.54), 0.43, 0.268, -7, 180, 400, 0.045, { t: 0.18, on: 0.2, hold: 0.04, off: 0.34, swell: 0.12 }, { glow: 0.5, gain: 0.8 });
      s.star(s.at(0.53, 0.30), 0.12, [0.17, 0.3], PALE, [1.3, 0.7, 0.35, 0.35], 0.14); s.drops(s.at(0.53, 0.30), 60, 0.27, 0.005, [0.17, 0.5], SPARK); s.drops(s.by(0.86, 0.62), 40, 0.14, 0.0062, [0.3, 0.5], { ang: 1.2, wide: 0.5 }); s.after(0.17, () => juice(0.2));
    },
    F(tg) {   // Meteoric Cut: a thin line down from the sky, then a thick cut along it at HIT, with cracks in the ground
      if (!clear(6)) return; const s = stage(tg, { min: 10 }), HIT = 0.22, x = 0.405, y = 0.475, g = s.at(x, y); s.swing();
      s.line(0.655, -0.08, x, y + 0.015, 0.0022, { on: 0.1, hold: 0.1, off: 0.05 }, { bend: 0.035, glow: 0.8 });
      s.line(0.655, -0.08, x, y + 0.015, 0.030, { t: HIT - 0.04, on: 0.05, hold: 0.14, off: 0.34 }, { bend: 0.035, ink: 1, belly: 0.68, glow: 0.95 }); s.line(0.73, -0.04, 0.475, 0.43, 0.007, { t: HIT, on: 0.05, hold: 0.07, off: 0.26 }, { bend: 0.04, belly: 0.6 }); s.line(0.59, -0.04, 0.345, 0.42, 0.006, { t: HIT + 0.02, on: 0.05, hold: 0.05, off: 0.26 }, { bend: 0.04, belly: 0.6 });
      for (const [a, l] of [[-168, 0.20], [-150, 0.13], [178, 0.16], [150, 0.17], [120, 0.13], [95, 0.11], [12, 0.12], [40, 0.11]]) s.line(x, y, x + Math.cos(a * rad) * l, y + Math.sin(a * rad) * l * 0.6, 0.007, { t: HIT, on: 0.06, hold: 0.2, off: 0.35 }, { core: INK, mid: INK, belly: 0.12, dry: 1, glow: 0.35, order: -4 });
      s.light(s.at(0.48, 0.38), 0.42, PALE, 0.8, [HIT, 0.02, 0.08, 0.4]); s.dust(g, 0.27, 0.12, 0xdbe0d6, 0.9, [HIT, 0.9], 0.15); s.star(g, 0.13, [HIT, 0.34], PALE, [1.2, 0.5, 0.5, 0.5]); s.star(s.at(0.51, 0.29), 0.08, [HIT - 0.02, 0.2]); s.drops(g, 80, 0.27, 0.008, [HIT, 0.75], { ang: -1.9, wide: 1, fall: 0.16 }); s.after(HIT, () => juice(0.38));
    },
    D(tg) {   // Light Speed Slash: the picture dims, 26 cuts land at a rising rate, and all of them fade together at END
      if (!clear(7)) return; const END = 0.66, s = stage(tg, { min: 9 }), c = s.at(0.5, 0.345); claim(7, 1.1); s.swing(); s.after(0.5, () => s.swing());
      s.veil([0, 0.2, END - 0.13, 0.5], 0.26, { foe: 0.05, hole: 1.2 });
      for (let i = 0; i < 26; i++) { const t = R(0, Math.PI), l = R(0.2, 0.46), x = 0.5 + R(-0.09, 0.09), y = 0.355 + R(-0.075, 0.075), b = i > 19, dx = Math.cos(t) * l * (i % 2 ? 1 : -1), dy = Math.sin(t) * l * 0.85 * (i % 2 ? 1 : -1), at = 0.06 + 0.46 * Math.pow(i / 25, 0.7); s.line(x - dx, y - dy, x + dx, y + dy, b ? 0.0095 : R(0.002, 0.0042), { t: at, on: 0.045, hold: Math.max(0.02, (b ? END : END - 0.06) - at - 0.045), off: b ? 0.3 : 0.2 }, { bend: R(-0.05, 0.05), ink: b ? 0.8 : 0, edge: i % 3 ? BLUE : VIOLET, dry: 0.3, glow: 0.6, gain: b ? 1 : R(0.65, 1), order: b ? 1 : 0 }); if (i % 6 === 5) s.after(at, () => juice(0.1)); }
      s.light(s.mid, 0.36, PALE, 0.5, [0.1, 0.4, 0.12, 0.05]); s.light(s.mid, 0.5, PALE, 0.6, [END, 0.03, 0.05, 0.4]); s.star(c, 0.16, [END - 0.02, 0.36], PALE, [1.2, 0.9, 0.6, 0.6]); s.drops(c, 80, 0.46, 0.006, [END, 0.6], SPARK); s.after(END, () => juice(0.34));
    },
    SQ(tg) {   // Nightfall Cut: the screen goes dark, a small star, then a gold crescent wider than the screen
      if (!clear(8)) return; const HIT = 0.24, s = stage(tg, { min: 13, face: true }), dark = darken(); claim(8, 1.5, dark); s.after(0.1, () => s.swing());
      if (dark) s.veil([0, 0.22, 0.45, 0.8], 0.8, { foe: 0.4, him: 0.08 }); s.rim(GOLD, [0.06, 0.14, 0.5, 0.5]); s.star(s.at(0.62, 0.52), 0.05, [0.07, 0.2], CREAM);
      s.arc(s.at(0.5, 0.10), 0.54, 0.37, -10, 194, -16, 0.4, { t: HIT - 0.06, on: 0.17, hold: 0.2, off: 0.6, swell: 0.06 }, { core: CREAM, mid: GOLD, edge: EMBER, ink: 1, rim: 0.09, peak: 0.58, dry: 0.55, glow: 1.1 }); s.arc(s.at(0.5, 0.10), 0.575, 0.4, -10, 172, -2, 0.03, { t: HIT, on: 0.2, hold: 0.1, off: 0.45, swell: 0.12 }, { mid: GOLD, edge: GOLD, dry: 0.2, glow: 0.9 });
      s.light(s.at(0.5, 0.42), 0.42, 0xffd99e, dark ? 1.3 : 0.35, [HIT, 0.03, 0.16, 0.5]); s.star(s.at(0.55, 0.405), 0.16, [HIT + 0.01, 0.42], GOLD, [1.5, 0.5, 0.3, 0.3], 0.17); s.drops(s.at(0.90, 0.20), 60, 0.24, 0.01, [HIT + 0.05, 0.8], { ang: -1.2, wide: 0.6 }); s.drops(s.at(0.5, 0.38), 90, 0.55, 0.0045, [HIT, 1.0], { color: CREAM, halo: GOLD, lit: 0.9, fall: 0.08 }); s.after(HIT, () => juice(0.42));
    },
    SW(tg) {   // Throat Slash: the screen darkens for 0.24 s, then turns black and white while one line crosses all of it
      if (!clear(9)) return; const HIT = 0.24, s = stage(tg, { min: 11 }), w = { edge: WHITE, mid: WHITE }, T = { t: HIT, on: 0.03, hold: 0.27, off: 0.4 }, dark = darken(); claim(9, 1.15, dark); s.after(0.1, () => s.swing());
      if (dark) s.veil([0, 0.2, 0.04, 0.02], 0.72, { foe: 0.5, him: 0.3 }); s.line(0.1, 0.44, 0.9, 0.272, 0.0012, { t: 0.1, on: 0.1, hold: 0.04, off: 0.03 }, { ...w, glow: 0.4 });
      if (dark) { s.mono([HIT, 0.3, 0.4]); s.rim(WHITE, [HIT, 0.01, 0.3, 0.3]); s.rays(s.mid, [HIT, 0.5], 0x9e9ea8, 0.9); }
      s.line(-0.42, 0.548, 1.42, 0.162, 0.052, T, { ...w, edge: dark ? WHITE : BLUE, ink: 0.55, belly: 0.5, dry: 0.35, glow: 1 }); s.line(-0.3, 0.582, 1.3, 0.247, 0.006, { ...T, t: HIT + 0.03, off: 0.25 }, { ...w }); s.line(-0.3, 0.462, 1.3, 0.121, 0.005, { ...T, t: HIT + 0.05, off: 0.25 }, { ...w });
      s.drops(s.at(0.5, 0.355), 90, 0.6, 0.007, [HIT, 0.75], { color: WHITE, halo: WHITE, lit: 0.6 }); s.zoom('SW', 0.06, [HIT, 0.04, 0.26, 0.4]); s.after(HIT, () => juice(0.5));
    },
    M(tg) {   // Eclipse Finisher: the screen goes dark, a gold ring is drawn around them both at RING, and a cut comes down at HIT
      if (!clear(10)) return; const RING = 0.34, HIT = 1.06, s = stage(tg, { min: 12 }), x = 0.405, y = 0.47, g = s.at(x, y), au = { core: CREAM, mid: 0xffe08c, edge: GOLD }, rx = Math.min(0.60, s.wide * 0.44), ry = Math.min(0.55, s.tall * 0.46, rx * 1.25), o = s.at(0.5, 0.40), dark = darken(true); claim(10, 2.7, dark); s.after(0.24, () => s.swing()); s.after(0.88, () => s.swing());
      s.veil([0, 0.34, 1.35, 0.8], dark ? 0.94 : 0.25, { color: 0x03040c, foe: dark ? 0.5 : 0.02, him: dark ? 0.1 : 0 }); s.rim(0xfff0c8, [0.2, 0.2, 1.3, 0.6]); s.drops(s.at(0.5, 0.62), 60, 0.6, 0.004, [0.1, 1.5], { color: CREAM, halo: GOLD, lit: 0.9, fall: -0.2 });
      s.arc(o, rx, ry, -24, 112, 424, 0.3, { t: RING, on: 0.36, hold: 0.62, off: 0.7, swell: 0.08 }, { ...au, core: 0xfffae6, ink: 1, rim: 0.26, peak: 0.58, dry: 0.45, glow: 1.3, behind: true, order: -3 }); s.arc(o, rx * 1.09, ry * 1.09, -24, 150, 410, 0.03, { t: RING + 0.1, on: 0.36, hold: 0.5, off: 0.6, swell: 0.12 }, { core: WHITE, mid: GOLD, edge: GOLD, dry: 0.2, glow: 0.9, behind: true, order: -3 });
      s.light(s.at(0.5, 0.42), 0.5, 0xffdc9e, 0.8, [RING, 0.3, 0.2, 0.2]); s.line(0.80, -0.34, x - 0.035, y + 0.10, 0.002, { t: 0.82, on: 0.12, hold: 0.1, off: 0.05 }, { ...au, bend: 0.02, glow: 1 });
      s.line(0.80, -0.34, x - 0.035, y + 0.10, 0.058, { t: HIT - 0.04, on: 0.05, hold: 0.24, off: 0.6 }, { core: WHITE, mid: 0xfff0bf, edge: GOLD, bend: 0.02, ink: 0.8, belly: 0.64, dry: 0.4, glow: 1.3 }); for (const [d, w, k] of [[0.10, 0.010, 1], [-0.115, 0.009, 1], [0.17, 0.005, 0.8], [-0.18, 0.0045, 0.8]]) s.line(0.76 + d, -0.16, x + d, y + 0.02, w, { t: HIT + Math.abs(d) * 0.3, on: 0.05, hold: 0.12, off: 0.4 }, { bend: 0.02, edge: GOLD, belly: 0.6, glow: 0.8, gain: k });
      for (const [a, l] of [[-172, 0.38], [165, 0.34], [142, 0.30], [118, 0.28], [8, 0.40], [30, 0.36], [55, 0.30]]) s.line(x, y, x + Math.cos(a * rad) * l, y + Math.sin(a * rad) * l * 0.7, 0.009, { t: HIT, on: 0.07, hold: 0.25, off: 0.6 }, { core: 0xfff2cc, mid: GOLD, edge: GOLD, belly: 0.1, dry: 1, glow: 0.8, order: -1 });
      s.rays(g, [HIT, 0.6], 0xffd180, 0.8, 0.5); s.dust(g, 0.46, 0.2, 0xffe09e, 0.9, [HIT, 1.3], 0.1); s.light(g, 0.6, 0xffdc9e, 2.2, [HIT, 0.02, 0.18, 0.8]); s.star(s.at(x + 0.02, y - 0.01), 0.3, [HIT, 0.6], 0xffe6b3, [1.5, 0.5, 0.4, 0.4]); s.drops(g, 120, 0.52, 0.013, [HIT, 1.1], { color: CREAM, halo: GOLD, lit: 0.8, ang: -1.6, wide: 1.2, fall: 0.3 }); s.drops(s.at(0.5, 0.4), 170, 0.75, 0.006, [HIT, 1.5], { color: CREAM, halo: GOLD, lit: 0.9, fall: 0.12 });
      s.zoom('M', 0.09, [RING, 0.6, 0.35, 0.8]); s.after(HIT, () => juice(0.85));
    },
  };
  return foes ? Object.assign(cuts, makePixelCuts({ renderer, camera, addFx, juice, hero, foes, kit: { stage, clear, claim, darken, stamp, only, LAYER, HERO, FOE, noise: () => noise(3, 3, 1, 1) } })) : cuts;
}
