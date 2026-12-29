// The town the hero walks around in, and the platform bosses are summoned onto. Both are built once around the middle of the map, C;
// only the one you are in is shown. Lengths in here are the town's own; S turns them into the game's (the town was drawn around a hero 1.95 tall).
import * as THREE from 'three';
import { mergeGeometries } from './vendor/utils/BufferGeometryUtils.js';
import { C } from './data.js';

const S = 1.31, HAZE = 0xcfe4f6;
const rnd = a => () => { a |= 0; a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, r0 = rnd(11), rr = (a, b) => a + r0() * (b - a);   // the same town every time
const PEOPLE = [   // sx, sz: where the hero stops to talk
  { kind: 'zones', name: 'Zone guide', art: 'guide', x: 2.6, z: -13.2, look: -1, h: 2.1, sx: 1, sz: -11.6 },
  { kind: 'boss', name: 'Boss summoner', art: 'summoner', x: 5.6, z: 6.6, look: 1, h: 2.2, sx: 4.1, sz: 5.6 },
  { kind: 'forge', name: 'Smith', art: 'smith', x: -8.3, z: -4.9, look: 1, h: 2.3, sx: -6.2, sz: -4.4 },
  { kind: 'shop', name: 'Shopkeeper', art: 'shop', x: 8.1, z: -4.6, look: -1, h: 2.1, sx: 6.6, sz: -3.4 }];
const FRAME = [152, 184, 160], FRAMES = 12;   // sprites (tools/kit/town_idle.py): frame width, frame height, how tall a figure is in it

export async function makeHub({ scene, sky, sun, phone }) {   // sky, sun: the game's two lights
const still = matchMedia('(prefers-reduced-motion:reduce)').matches, TL = new THREE.TextureLoader();
const pic = async (u, rep) => { const t = await TL.loadAsync(u); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const T = Object.fromEntries(await Promise.all(['grass', 'wood', 'pave', 'wall', 'roof', 'smithy', 'shop', 'house', 'tree', 'tree2', 'palace', 'island', 'circle', 'hills'].map(async (n, i) => [n, await pic(`assets/hub/${n}.webp`, i < 5)])));
const mat = (map, color = 0xffffff, o = {}) => new THREE.MeshLambertMaterial({ map, color, ...o }), plain = (color, emissive = 0) => new THREE.MeshLambertMaterial({ color, emissive });
const M = { stone: mat(T.wall, 0xfff6ea, { emissive: 0x2e2a30 }), wood: mat(T.wood, 0xffe2c4), roof: mat(T.roof), gold: plain(0xe8b84c, 0x4a2c04), iron: plain(0x5a6076), crystal: plain(0x6fd6ff, 0x1f7fc4), rose: plain(0xf0a6ff, 0x8a35b8) };
const town = new THREE.Group(), pad = new THREE.Group(), solid = []; let into = town;   // into: the place being built
function add(geo, m, x, y, z, ry = 0, cast = true) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = cast; o.receiveShadow = true; into.add(o); return o; }
function box(w, h, d, s = 3) {   // a box whose texture keeps one size, s metres a repeat
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; for (let f = 0; f < 6; f++) for (let i = f * 4; i < f * 4 + 4; i++) uv.setXY(i, uv.getX(i) * dims[f][0] / s, uv.getY(i) * dims[f][1] / s); return g;
}
const soft = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 8, 64, 64, 64); r.addColorStop(0, '#000d'); r.addColorStop(.55, '#0007'); r.addColorStop(1, '#0000'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
const dim = {}; let lay = 0; function shade(x, z, w, d, ry = 0, op = .75, parent = into) { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), dim[op] ||= new THREE.MeshBasicMaterial({ map: soft, transparent: true, opacity: op, depthWrite: false })); o.position.set(x, .015 + (lay++ % 20) * .001, z); o.rotation.y = ry; parent.add(o); return o; }

// --- the ground: grass and paving blended by one painted mask
{
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), P = v => (v + 40) / 80 * 512; g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512); g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = 'round';
  const disc = (x, z, r) => { g.beginPath(); for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283, k = r * rr(.95, 1.05); g.lineTo(P(x + Math.cos(a) * k), P(z + Math.sin(a) * k)); } g.fill(); }, road = (pts, w) => { g.lineWidth = w / 80 * 512; g.beginPath(); pts.forEach(([x, z]) => g.lineTo(P(x), P(z))); g.stroke(); };
  g.filter = 'blur(2.5px)'; disc(0, 0, 9.5); disc(10.5, 3.5, 6.6); road([[0, 0], [0, -40]], 4.6); road([[0, 0], [-10, -6]], 5); road([[0, 0], [10, -7]], 5); road([[0, 0], [0, 40]], 4.4);
  const mask = new THREE.CanvasTexture(c), m = new THREE.MeshLambertMaterial({ map: T.grass }), geo = new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2);
  m.onBeforeCompile = s => { s.uniforms.cob = { value: T.pave }; s.uniforms.mask = { value: mask }; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform sampler2D cob, mask;\nvoid main() {').replace('#include <map_fragment>', 'vec4 a = texture2D(map, vMapUv * 11.), b = texture2D(cob, vMapUv * 14.); float big = texture2D(map, vMapUv * 1.7).g; a.rgb *= (.72 + .75 * big) * vec3(.82, 1.06, .86); float k = texture2D(mask, vMapUv).r; k = smoothstep(.35, .62, k + (b.r - .85) * .5); diffuseColor.rgb *= mix(a.rgb, b.rgb, k);'); };
  add(geo, m, 0, 0, 0, 0, false); const far = new THREE.Mesh(new THREE.CircleGeometry(120, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x86b06a })); far.position.y = -.05; town.add(far);
  const sky = new THREE.Mesh(new THREE.CylinderGeometry(88, 88, 46, 48, 1, true, Math.PI * .5, Math.PI), new THREE.MeshBasicMaterial({ map: T.hills, side: THREE.BackSide, fog: false })); sky.position.y = 12; town.add(sky);
}

// --- buildings: ivory stone, gold trim, steep blue roofs and slim towers
const floaters = []; function crystal(x, y, z, h, m = M.crystal, parent = into, bob = .14) { const o = new THREE.Mesh(new THREE.OctahedronGeometry(.5), m); o.scale.set(h * .42, h, h * .42); o.position.set(x, y, z); o.castShadow = true; parent.add(o); if (bob) floaters.push({ o, y, bob, spin: .5, at: x + z }); return o; }
const put = (g, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; }, scale = (geo, u, v) => { geo.attributes.uv.array.forEach((q, i, A) => A[i] = q * (i % 2 ? v : u)); return geo; };
function spire(g, x, z, r, h, roof, gem = M.crystal) {   // a round tower: stone, gold rings, a flared blue roof and a crystal on top
  put(g, scale(new THREE.CylinderGeometry(r, r * 1.06, h, 20, 1, true), Math.max(2, Math.round(r * 2)), h / 3), M.stone, x, h / 2, z); for (const y of [.12, h * .62, h - .1]) put(g, new THREE.CylinderGeometry(r * 1.12, r * 1.12, .16, 20), M.gold, x, y, z);
  const p = []; for (let i = 0; i <= 8; i++) { const k = i / 8; p.push(new THREE.Vector2(Math.max(.02, r * 1.42 * (1 - k) ** 1.35), roof * k)); } put(g, scale(new THREE.LatheGeometry(p, 20), Math.max(2, Math.round(r * 2.2)), roof / 3.4), M.roof, x, h, z);
  put(g, new THREE.SphereGeometry(.13, 10, 8), M.gold, x, h + roof, z); crystal(x, h + roof + .75, z, .8, gem, g);
}
function gable(w, d, rise, over = .5) {   // a pitched roof whose ridge runs along x
  const g = new THREE.Group(), len = Math.hypot(d / 2 + over, rise * (1 + over / (d / 2))), a = Math.atan2(rise, d / 2); for (const s of [1, -1]) { const o = put(g, box(w + over * 2, .2, len, 3.6), M.roof, 0, rise / 2 - over * Math.tan(a) / 2, s * (d / 2 + over) / 2); o.rotation.x = s * a; }
  put(g, box(w + over * 2 + .1, .2, .26), M.gold, 0, rise + .1, 0); for (const s of [1, -1]) { put(g, new THREE.ConeGeometry(.16, 1.1, 8), M.gold, s * (w / 2 + over), rise + .7, 0); }
  const tg = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, rise)])); tg.attributes.uv.array.forEach((v, i, A) => A[i] = v / 3); for (const s of [1, -1]) put(g, tg, M.stone, s * w / 2, 0, 0).rotation.y = s * Math.PI / 2;
  return g;
}
function house(face, x, z, ry, w, d, h, rise, side = 1, gem) {
  const g = new THREE.Group(); put(g, new THREE.PlaneGeometry(w, h), mat(T[face]), 0, h / 2, d / 2 + .02); put(g, box(w, h, d), M.stone, 0, h / 2, 0); const roof = gable(w, d, rise); roof.position.y = h; g.add(roof);
  for (const s of [-1, 1]) { put(g, new THREE.CylinderGeometry(.17, .2, h - .5, 12), M.stone, s * (w / 2 - .02), h / 2 - .25, d / 2 + .06); for (const y of [.15, h - .6]) put(g, new THREE.CylinderGeometry(.27, .27, .2, 12), M.gold, s * (w / 2 - .02), y, d / 2 + .06); } put(g, box(w + .3, .14, .2), M.gold, 0, h - .55, d / 2 + .06); put(g, box(w + .1, .3, .14), M.stone, 0, .15, d / 2 + .06);
  spire(g, side * (w / 2 + .25), -d / 4, 1.15, h + rise * .75, 4.2, gem);
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); g.position.set(x, 0, z); g.rotation.y = ry; town.add(g); shade(x, z, w * 1.5, d * 1.6, ry); solid.push({ x, z, ry, w: w / 2 + .5, d: d / 2 + .5 }); return g;
}
house('smithy', -11.5, -9, .55, 7.6, 5, 4.6, 3.6, -1); const shop = house('shop', 11.5, -10, -.55, 7.2, 5, 4.6, 3.6, 1, M.rose);
house('house', -19.5, 0, Math.PI / 2, 7, 5.5, 5.8, 3.9, 1); house('house', -19, 9.5, Math.PI / 2 + .1, 6.4, 5, 5.4, 3.6, -1, M.rose); house('house', 21.5, -4, -Math.PI / 2, 7, 5.5, 5.8, 3.9, -1); house('house', 22, 8, -Math.PI / 2 - .08, 6.6, 5, 5.4, 3.6, 1, M.rose);
{ const c = document.createElement('canvas'); c.width = 256; c.height = 32; const g = c.getContext('2d'); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#fbf4e4' : '#6a55b8'; g.fillRect(i * 32, 0, 32, 32); } g.fillStyle = '#e8bd55'; g.fillRect(0, 27, 256, 5); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const a = put(shop, new THREE.PlaneGeometry(4.6, 1.9), new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide }), -.7, 2.95, 3.3); a.rotation.x = -1.05; a.castShadow = true; for (const s of [-2.9, 1.5]) put(shop, new THREE.CylinderGeometry(.07, .07, 2.5, 8), M.gold, s, 1.25, 4.05).castShadow = true;
  const table = put(shop, box(4, .8, 1, 1.6), M.stone, -.7, .4, 3.6); table.castShadow = table.receiveShadow = true; put(shop, box(4.2, .12, 1.2), M.gold, -.7, .86, 3.6); for (let i = 0; i < 6; i++) crystal(-2.3 + i * .62, 1.2, 3.55 + (i % 2) * .22, .5, i % 3 ? M.crystal : M.rose, shop, 0); }
// the wall, two gate towers and a pointed arch
const WZ = -18; for (const s of [-1, 1]) { add(box(21, 4, 1.4), M.stone, s * 16.4, 2, WZ); add(box(21, .2, 1.7), M.gold, s * 16.4, 4.05, WZ); for (let i = 0; i < 6; i++) { const x = s * (8.2 + i * 3.4); add(box(.8, 1, .8), M.stone, x, 4.6, WZ); add(scale(new THREE.ConeGeometry(.62, 1.5, 4).rotateY(Math.PI / 4), 2, .6), M.roof, x, 5.8, WZ); } shade(s * 16.4, WZ + .4, 24, 4.4, 0, .6); solid.push({ x: s * 16.4, z: WZ, ry: 0, w: 11, d: 1.2 });
  spire(town, s * 4.4, WZ, 1.9, 9, 6); solid.push({ x: s * 4.4, z: WZ, ry: 0, w: 2.2, d: 2.2 }); shade(s * 4.4, WZ + .5, 7, 7, 0, .6); add(box(1.4, 4, 36), M.stone, s * 27, 2, 0); add(box(1.7, .2, 36), M.gold, s * 27, 4.05, 0); }
{ const side = (p, w, y, top) => { p.moveTo(-w, 0); p.lineTo(-w, y); p.quadraticCurveTo(-w, y + (top - y) * .7, 0, top); p.quadraticCurveTo(w, y + (top - y) * .7, w, y); p.lineTo(w, 0); return p; }, body = side(new THREE.Shape(), 2.9, 6.6, 9.6); body.holes.push(side(new THREE.Path(), 2.05, 3.6, 6.4));
  const g = new THREE.ExtrudeGeometry(body, { depth: 1.8, bevelEnabled: false, curveSegments: 14 }); g.attributes.uv.array.forEach((v, i, A) => A[i] = v / 3); add(g, M.stone, 0, 0, WZ - .9); for (const [w, y, t, r] of [[2.05, 3.6, 6.4, .13], [2.9, 6.6, 9.6, .11]]) { const pts = side(new THREE.Path(), w, y, t).getPoints(14).map(v => new THREE.Vector3(v.x, v.y, 0)); add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 70, r, 6), M.gold, 0, 0, WZ + .95); } crystal(0, 7.7, WZ + 1.3, 1.5); }
const flags = []; for (const bx of [-4.4, 4.4]) { const by = 4.9, bz = WZ + 2.2, f = add(new THREE.PlaneGeometry(1.4, 3.6, 6, 8), new THREE.MeshLambertMaterial({ color: 0x5a48b4, side: THREE.DoubleSide }), bx, by, bz); f.userData.y = f.geometry.attributes.position.array.slice(); flags.push(f); add(box(1.7, .12, .12), M.gold, bx, by + 1.85, bz); f.userData.e = add(new THREE.RingGeometry(.3, .42, 24), new THREE.MeshBasicMaterial({ color: 0xf6d682 }), bx, by + .3, bz + .17, 0, false); }
// the summoning pad, the training yard, and small things
const GATE = { x: 10.5, z: 3.5, r: 4.3, h: .34 }, PAD = { x: 0, z: 0, r: 5.2, h: .34, edge: 10.2 };
const top = (r, m, x, y, z, rep = 1) => add(scale(new THREE.CircleGeometry(r, 56).rotateX(-Math.PI / 2), rep, rep), m, x, y, z, 0, false);
add(scale(new THREE.CylinderGeometry(GATE.r, GATE.r + .25, GATE.h, 56, 1, true), 9, .16), M.stone, GATE.x, GATE.h / 2, GATE.z); top(GATE.r, mat(T.circle), GATE.x, GATE.h + .006, GATE.z); shade(GATE.x, GATE.z, 12, 12, 0, .6); add(new THREE.TorusGeometry(GATE.r, .07, 6, 64).rotateX(Math.PI / 2), M.gold, GATE.x, GATE.h, GATE.z);
for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + .5; crystal(GATE.x + Math.cos(a) * 4.9, 1.7, GATE.z + Math.sin(a) * 4.9, 1.1, i % 2 ? M.crystal : M.rose); }
into = pad;
// --- your own platform: a white deck of hex panels over a field of light
const MID = `((vW.xz - vec2(${C.x.toFixed(2)}, ${C.z.toFixed(2)})) / ${S.toFixed(3)})`;   // metres from the middle, in the town's own size
const U = { value: 0 }, UP = { value: 0 }, HEX = 'vec3 hex(vec2 p){ vec2 r = vec2(1., 1.7320508), a = mod(p, r) - r * .5, b = mod(p - r * .5, r) - r * .5, g = dot(a, a) < dot(b, b) ? a : b; return vec3(max(abs(g.x), dot(abs(g), r * .5)), p - g); }\nfloat rnd2(vec2 p){ return fract(sin(dot(floor(p * 7. + .5), vec2(12.99, 78.23))) * 43758.5); }\n';
function lit(color, body, o = {}) {   // a shaded, shadowed surface with lines of light drawn on it; q is metres from the middle, d the distance, c the paint, e the light
  const m = new THREE.MeshLambertMaterial({ color, ...o }); m.onBeforeCompile = s => { s.uniforms.t = U; s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = 'uniform float t; varying vec3 vW;\n' + HEX + s.fragmentShader.replace('#include <color_fragment>', `vec2 q = ${MID}; float d = length(q), an = atan(q.y, q.x); vec3 c = vec3(1.), e = vec3(0.);\n${body}\n diffuseColor.rgb *= c;`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += e;'); }; m.customProgramCacheKey = () => body; return m;
}
const raw = (frag, o = {}) => new THREE.ShaderMaterial({ uniforms: { t: U }, vertexShader: 'varying vec3 vW; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: 'uniform float t; varying vec3 vW; varying vec2 vUv;\n' + HEX + frag, ...o });
const NEON = new THREE.MeshBasicMaterial({ color: 0x35e6ff, fog: false }), PINK = new THREE.MeshBasicMaterial({ color: 0xff6ae6, fog: false }), SHELL = new THREE.MeshLambertMaterial({ color: 0xe2e9ff, emissive: 0x1c2352, flatShading: true }), DARK = new THREE.MeshLambertMaterial({ color: 0x4a55a8, flatShading: true }), motes = [];
{ const { x, z } = PAD, R = 11.9;
  const deck = lit(0xd3dcf8, `vec3 h = hex(q / 1.9); float w = fwidth(h.x) + .004, seam = smoothstep(.475 - w, .475 + w, h.x), k = rnd2(h.yz), hd = length(h.yz * 1.9), wave = exp(-abs(hd - mod(t * 5., 26.)) * 1.3);
    c = mix(vec3(.86 + .14 * k), vec3(.35, .4, .7), seam); e = vec3(.04, .62, .85) * seam * (.55 + 1.2 * wave) + vec3(.02, .3, .5) * wave * (1. - seam) * step(.35, k) * .8;`);
  add(new THREE.CylinderGeometry(R, R - .3, .5, 6).rotateY(Math.PI / 6 * 0), [SHELL, deck, SHELL], x, -.25, z); add(new THREE.CylinderGeometry(R - .25, R - 1.4, .3, 6), NEON, x, -.62, z, 0, false); add(new THREE.CylinderGeometry(R - .9, 4.5, 3, 6), DARK, x, -2.25, z, 0, false); add(new THREE.CylinderGeometry(4.6, 2, 2.4, 6), SHELL, x, -4.9, z, 0, false);
  const core = lit(0x8f9cd6, `float w = fwidth(d) * 1.2 + .012, turn = t * .35; vec3 cy = vec3(.05, .75, 1.), pk = vec3(1., .2, .85);
    #define RING(r, th) (1. - smoothstep(th, th + w, abs(d - r)))
    float ticks = step(.72, fract((an + turn) * 11.459)) * step(4.25, d) * step(d, 4.6), arcs = RING(3.55, .1) * step(.42, fract((an - turn * 1.6) * .4775)), arc2 = RING(2.35, .06) * step(.5, fract((an + turn * 2.2) * .6366));
    float tri = 0.; for (int i = 0; i < 3; i++) { float b = turn * .5 + float(i) * 2.0944; tri = max(tri, (1. - smoothstep(.04, .04 + w, abs(dot(q, vec2(cos(b), sin(b))) - 1.18))) * step(d, 2.36)); tri = max(tri, (1. - smoothstep(.04, .04 + w, abs(dot(q, vec2(cos(b), sin(b))) + 1.18))) * step(d, 2.36)); }
    float sweep = pow(fract((an + t * 1.1) * .15915), 5.) * step(d, 4.1) * .35; vec3 h = hex(q / .62); float seam = smoothstep(.45, .5, h.x) * step(d, 4.1) * .22;
    c = mix(vec3(1.), vec3(.42, .46, .8), smoothstep(4.95, 4.85, d)); e = cy * (RING(4.86, .05) + RING(4.1, .035) + ticks * .8 + arc2 + seam + sweep + tri * .8) + pk * (arcs + RING(.55, .05)) ;`);
  add(new THREE.CylinderGeometry(PAD.r, PAD.r + .2, PAD.h, 64), [SHELL, core, SHELL], x, PAD.h / 2, z); add(new THREE.TorusGeometry(PAD.r + .12, .05, 6, 80).rotateX(Math.PI / 2), NEON, x, .12, z, 0, false); shade(x, z, 14, 14, 0, .45);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(PAD.r - .1, PAD.r - .1, 3.2, 72, 1, true), raw('uniform float up; void main(){ float bars = .55 + .45 * step(.5, fract(vUv.x * 96.)), run = pow(fract(vUv.y * 1.5 - t * .5 + floor(vUv.x * 24.) * .37), 6.); float a = pow(1. - vUv.y, 2.6) * (.16 + .45 * up) * bars + run * (1. - vUv.y) * (.1 + .5 * up); gl_FragColor = vec4(mix(vec3(.3, .9, 1.), vec3(1., .5, .95), run * .5), a); }', { uniforms: { t: U, up: UP }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); wall.position.set(x, PAD.h + 1.6, z); pad.add(wall);
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, px = x + Math.sin(a) * (R - .9), pz = z + Math.cos(a) * (R - .9), back = Math.cos(a) < .4, h = back ? 4.6 : .9; add(new THREE.CylinderGeometry(back ? .2 : .42, back ? .8 : .62, h, 4), SHELL, px, h / 2, pz, a); add(new THREE.CylinderGeometry(back ? .63 : .56, back ? .66 : .59, .1, 4), NEON, px, h * .3, pz, a, false); if (back) { add(new THREE.BoxGeometry(.1, h * .5, .1), NEON, px - Math.sin(a) * .42, h * .62, pz - Math.cos(a) * .42, a, false); const o = add(new THREE.CylinderGeometry(.5, .16, .8, 4), SHELL, px, h + .75, pz, a), n = add(new THREE.OctahedronGeometry(.3), PINK, px, h + 1.6, pz, 0, false); floaters.push({ o, y: h + .75, bob: .1, spin: .4, at: i }, { o: n, y: h + 1.6, bob: .1, spin: -1, at: i }); } else shade(px, pz, 1.8, 1.8); }
  for (let i = 0; i < 26; i++) { const a = i * 2.4, d = 14.5 + (i * 7 % 13), y = -2.5 - (i * 5 % 7) * .7, r = .7 + (i % 4) * .35, o = add(new THREE.CylinderGeometry(r, r * .9, .28, 6), SHELL, x + Math.cos(a) * d, y, z + Math.sin(a) * d, 0, false), n = new THREE.Mesh(new THREE.CylinderGeometry(r * .93, r * .8, .1, 6), i % 5 ? NEON : PINK); n.position.y = -.19; o.add(n); floaters.push({ o, y, bob: .35, spin: 0, at: i }); }
  const field = new THREE.Mesh(new THREE.CircleGeometry(138, 64).rotateX(-Math.PI / 2), raw(`void main(){ vec2 q = ${MID}; float d = length(q); vec3 h = hex(q / 5.); float w = fwidth(h.x), seam = smoothstep(.485 - w, .485 + w, h.x) * exp(-d * .018), k = rnd2(h.yz), glow = pow(max(0., sin(t * .7 + k * 40.)), 12.) * step(.6, k) * exp(-d * .015);
    vec3 c = mix(vec3(.27, .33, .86), vec3(.42, .62, 1.), smoothstep(8., 70., d)); c = mix(c, vec3(.86, .86, 1.), smoothstep(50., 136., d)); c += vec3(.25, .75, .85) * seam * .75 + vec3(.25, .5, .5) * glow * .6; gl_FragColor = vec4(c, 1.); }`)); field.position.set(x, -11, z); pad.add(field);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(140, 40, 24), raw(`void main(){ float y = vW.y / ${(140 * S).toFixed(1)}; vec3 c = mix(vec3(.86, .86, 1.), vec3(.55, .74, 1.), smoothstep(-.08, .2, y)); c = mix(c, vec3(.36, .4, .95), smoothstep(.15, .8, y)); gl_FragColor = vec4(c, 1.); }`, { side: THREE.BackSide, depthWrite: false })); dome.position.set(x, 0, z); pad.add(dome);
  const g = new THREE.BufferGeometry(), n = 150, P = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = rr(0, 6.283), d = i < 90 ? rr(4.9, 5.2) : rr(9, 13); P.set([Math.cos(a) * d, rr(0, 6), Math.sin(a) * d], i * 3); motes.push(rr(.5, 1.6)); } g.setAttribute('position', new THREE.BufferAttribute(P, 3)); const dots = new THREE.Points(g, new THREE.PointsMaterial({ color: 0x8ff3ff, size: .09, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); dots.frustumCulled = false; dots.position.set(x, 0, z); pad.add(dots); motes.g = g;
}
// two light screens at the back say which boss it is
const screens = [-1, 1].map(s => { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const o = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 2.4), new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false })); pad.add(o); floaters.push({ o, y: 3.1, bob: .08, spin: 0, at: s }); return { c, t, o, s }; });
function board(...texts) { screens.forEach(({ c, t }, i) => { const g = c.getContext('2d'), [small, big] = texts[i]; g.clearRect(0, 0, 512, 256); g.fillStyle = '#1b3fae99'; g.fillRect(8, 8, 496, 240); g.fillStyle = '#7ff0ff22'; for (let y = 12; y < 248; y += 8) g.fillRect(8, y, 496, 3); g.strokeStyle = '#6ff0ff'; g.lineWidth = 5; g.strokeRect(8, 8, 496, 240); g.fillStyle = '#ff7ae8'; g.fillRect(8, 8, 90, 12); g.fillStyle = '#c8f8ff'; g.font = '600 34px system-ui'; g.fillText(small, 34, 78); g.fillStyle = '#fff'; let px = 104; do g.font = `900 ${px}px "Zen Kaku Gothic New", system-ui`; while (g.measureText(big).width > 440 && (px -= 6)); g.fillText(big, 32, 188); t.needsUpdate = true; }); }
into = town;
const halo = new THREE.Mesh(new THREE.RingGeometry(GATE.r - .16, GATE.r, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false })); halo.position.set(GATE.x, GATE.h + .02, GATE.z); town.add(halo);
const barrel = (x, z, s = 1) => { const p = [[.36, 0], [.45, .3], [.47, .5], [.45, .7], [.36, 1]].map(([r, y]) => new THREE.Vector2(r * s, y * s)), g = new THREE.LatheGeometry(p, 14); add(g, M.wood, x, 0, z); add(new THREE.CircleGeometry(.36 * s, 14).rotateX(-Math.PI / 2), M.gold, x, s, z, 0, false); for (const y of [.25, .75]) add(new THREE.TorusGeometry(.445 * s, .025, 6, 18).rotateX(Math.PI / 2), M.gold, x, y * s, z); shade(x, z, 1.7 * s, 1.7 * s); };
const crate = (x, z, s, ry) => { add(box(s, s, s, 1.2), M.wood, x, s / 2, z, ry); shade(x, z, s * 2, s * 2, ry); };
barrel(-6.6, -10.4, 1.1); barrel(-5.7, -10.9); crate(6.4, -11.6, 1, .2); barrel(7.3, -12.2);
{ const x = -7, z = -6.1; add(new THREE.CylinderGeometry(.42, .5, .6, 10), M.wood, x, .3, z); add(box(1, .2, .34), M.iron, x, .85, z, .4); add(box(.5, .22, .24), M.iron, x, .68, z, .4); shade(x, z, 2, 1.7); solid.push({ x, z, ry: 0, w: .7, d: .6 }); }
for (const [x, z, m] of [[-3.6, -13.6], [3.6, -13.6], [-13, -2.2, M.rose], [5.4, -6.4, M.rose], [-3, 9.6], [3, 9.6, M.rose]]) { add(new THREE.CylinderGeometry(.24, .32, .34, 8), M.stone, x, .17, z); add(new THREE.CylinderGeometry(.06, .09, 2.3, 8), M.gold, x, 1.45, z); add(new THREE.TorusGeometry(.42, .045, 6, 28, 5).rotateZ(-.93 + Math.PI), M.gold, x, 3, z); crystal(x, 3, z, .8, m, town, .05); shade(x, z, 1.3, 1.3); solid.push({ x, z, ry: 0, w: .35, d: .35 }); }
for (const [x, z] of [[-14.8, -5.2], [16.2, -5], [-15.4, 4], [15.6, 9.8], [-7.4, -14.6], [7.2, -14.4]]) { for (const [a, b, h, r] of [[0, 0, 1.7, .1], [.45, .2, 1.1, -.35], [-.42, .15, 1.2, .4], [.1, .45, .8, .2]]) crystal(x + a, h * .38, z + b, h, (x + z) % 2 > 0 ? M.rose : M.crystal, town, 0).rotation.z = r; shade(x, z, 2.4, 2); solid.push({ x, z, ry: 0, w: .8, d: .7 }); }
// painted trees that always face the camera
const cards = []; function card(tex, x, z, h) { const w = h * tex.image.width / tex.image.height, g = new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), o = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tex, alphaTest: .5, side: THREE.DoubleSide, emissive: 0x4a4458, emissiveIntensity: .6 })); o.geometry.attributes.normal.array.forEach((v, i, A) => A[i] = [0, 1, 0][i % 3]); o.position.set(x, -.1, z); town.add(o); cards.push(o); shade(x, z, h * .62, h * .5, 0, .6); }
for (const [x, z, h, p] of [[-15.6, -13.8, 7], [16.8, -13.6, 7.4], [-13.6, 6.4, 5.8], [-10.8, 3.4, 4.6, 1], [17.2, 1.6, 6], [-23, -10, 8, 1], [23, -13, 8, 1], [-8.6, -14.8, 5.6, 1], [8.8, -15.2, 5.8, 1], [17.8, 12, 6.4]]) card(p ? T.tree2 : T.tree, x, z, h); for (let i = 0; i < 46; i++) { const x = rr(-42, 42), z = rr(-46, -22); if (Math.abs(x) > 4.4) card(r0() < .5 ? T.tree2 : T.tree, x, z, rr(6, 10)); }
const far = (tex, x, y, z, h, bob) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(h * tex.image.width / tex.image.height, h).translate(0, h / 2, 0), new THREE.MeshBasicMaterial({ map: tex, alphaTest: .5 })); o.position.set(x, y, z); town.add(o); if (bob) floaters.push({ o, y, bob, spin: 0, at: x }); };
far(T.palace, 0, -2, -43, 24); for (const [x, y, z, h] of [[-27, 8, -40, 11], [27, 10, -46, 12], [-13, 15, -60, 8], [47, 13, -40, 10], [-48, 12, -44, 11]]) far(T.island, x, y, z, h, .5);


// --- people: our own drawn sprites, standing at their posts
const people = await Promise.all(PEOPLE.map(async P => {
  const p = { ...P }, [w, h, tall] = FRAME, t = await pic(`assets/sprites/town-${p.art}.png`); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.repeat.set(1 / FRAMES, 1); const k = p.h / tall;
  p.o = new THREE.Mesh(new THREE.PlaneGeometry(w * k, h * k).translate(0, (h / 2 - 8) * k, 0), new THREE.MeshBasicMaterial({ map: t, alphaTest: .5, side: THREE.DoubleSide })); p.o.position.set(p.x, .02, p.z); p.t = t; town.add(p.o); shade(p.x, p.z, p.h * .75, p.h * .55, 0, .9); solid.push({ x: p.x, z: p.z, ry: 0, w: .55, d: .45 }); return p;
}));

// --- everything that stands still and shares a material becomes one mesh, or a phone would draw several hundred
{ const moving = new Set([...floaters.map(f => f.o), ...flags, ...flags.map(f => f.userData.e), ...cards, ...people.map(p => p.o)]);
  for (const g of [town, pad]) { g.updateMatrixWorld(true); const same = new Map();
    (function walk(o) { if (moving.has(o)) return; if (o.isMesh && !Array.isArray(o.material) && !o.material.isShaderMaterial) { const k = [o.material.uuid, o.castShadow, o.receiveShadow].join(); same.has(k) ? same.get(k).push(o) : same.set(k, [o]); } o.children.forEach(walk); })(g);
    for (const list of same.values()) { if (list.length < 2) continue; const [o] = list, m = new THREE.Mesh(mergeGeometries(list.map(q => { const n = (q.geometry.index ? q.geometry.toNonIndexed() : q.geometry.clone()).applyMatrix4(q.matrixWorld); for (const a in n.attributes) if (!/^(position|normal|uv)$/.test(a)) n.deleteAttribute(a); return n; })), o.material); m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; for (const q of list) q.children.length ? q.geometry = new THREE.BufferGeometry() : q.removeFromParent(); g.add(m); } }
}
for (const g of [town, pad]) { g.scale.setScalar(S); g.position.set(C.x, 0, C.z); g.visible = false; scene.add(g); } pad.position.y = -PAD.h * S;   // the summoning disc is the ground there; the deck around it lies a step lower

// --- bosses are drawn in from the ground up
const cut = new THREE.Plane(new THREE.Vector3(0, -1, 0), 999), scan = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x7ff3ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); scan.scale.setScalar(3.8); pad.parent.add(scan);
let drawn = 1, tall = 0, clock = 0, where = '';
const inTown = (x, z) => [(x - C.x) / S, (z - C.z) / S], world = (x, z) => ({ x: C.x + x * S, z: C.z + z * S });

const day = { sky: [sky.color.getHex(), sky.groundColor.getHex(), sky.intensity], sun: [sun.color.getHex(), sun.intensity, sun.position.clone()] };   // the fields' own light
sun.shadow.mapSize.setScalar(phone ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35, far: 100 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .05; sun.shadow.autoUpdate = !phone; scene.add(sun.target);
for (const s of [-1, 1]) solid.push({ x: s * 18.1, z: -17.8, ry: 0, w: 11.9, d: 12.2 });   // nobody walks behind the smithy or the shop, where the camera can't follow
return {
  S, spots: people.map(p => ({ ...p, ...world(p.x, p.z), ax: world(p.sx, 0).x, az: world(0, p.sz).z, tagY: p.h * S + .5 })),
  boss: world(.7, 0), fight: world(-1.6, 2.4),   // where a boss stands, and where the hero arrives
  arrive: from => world(...from === 'boss' ? [GATE.x - 5.4, GATE.z + 3.4] : from === 'zone' ? [0, -13] : [0, 5.5]),
  enter(to) {   // shows a place with its own light: 'town', 'boss', or anything else for the fields
    where = to; town.visible = to === 'town'; pad.visible = to === 'boss'; scan.visible = pad.visible; const hub = town.visible || pad.visible;
    const [a, b, c] = hub ? [0xdcecff, 0x8f8a6a, 1.9] : day.sky; sky.color.setHex(a); sky.groundColor.setHex(b); sky.intensity = c; const [d, e, f] = hub ? [0xfff0d0, 2.9] : day.sun; sun.color.setHex(d); sun.intensity = e;
    if (hub) { sun.position.set(C.x - 14 * S, 24 * S, C.z + 13 * S); sun.target.position.set(C.x, 0, C.z); } else { sun.position.copy(f); sun.target.position.set(0, 0, 0); } sun.castShadow = hub; sun.shadow.needsUpdate = true;
    scene.background.setHex(hub ? HAZE : 0x9cc6e8); scene.fog.color.copy(scene.background); drawn = 1; cut.constant = 999; scan.material.opacity = 0;
    const thin = innerWidth <= 760; for (const { o, s } of screens) { o.position.x = thin ? s * 3.3 - .5 : s * 6.1; o.position.z = -7.9; o.rotation.y = -s * (thin ? .25 : .5); o.scale.setScalar(thin ? .72 : 1); }
    return to === 'town' ? [50 * S, 150 * S] : to === 'boss' ? [500, 600] : [30, 62];   // the haze: where it starts and ends
  },
  board, summon(u) {   // u: a boss that has just appeared
    u.obj.traverse(m => { if (!m.isMesh) return; m.castShadow = m.material.name !== 'Outline' && !phone; m.material.clippingPlanes = [cut]; m.material.clipShadows = true; }); tall = u.h * 1.25; drawn = still ? 1 : 0; cut.constant = still ? 999 : 0;
  },
  ground(x, z) { const [a, b] = inTown(x, z); return where === 'town' ? Math.hypot(a - GATE.x, b - GATE.z) < GATE.r ? GATE.h * S : 0 : where === 'boss' && Math.hypot(a, b) > PAD.r ? -PAD.h * S : 0; },
  keep(p) {   // holds a walker inside the place and out of its walls
    let [x, z] = inTown(p.x, p.z);
    if (where === 'boss') { const k = Math.min(1, (PAD.edge - .7) / Math.hypot(x, z)); x *= k; z *= k; }
    else { for (const s of solid) { const dx = x - s.x, dz = z - s.z, c = Math.cos(s.ry), n = Math.sin(s.ry), lx = dx * c - dz * n, lz = dx * n + dz * c, ox = s.w - Math.abs(lx), oz = s.d - Math.abs(lz); if (ox <= 0 || oz <= 0) continue; let ax = lx, az = lz; if (ox < oz) ax = Math.sign(lx || 1) * s.w; else az = Math.sign(lz || 1) * s.d; x = s.x + ax * c + az * n; z = s.z - ax * n + az * c; }
      x = Math.max(-16, Math.min(18, x)); z = Math.max(-16.5, Math.min(15, z)); }
    Object.assign(p, world(x, z));
  },
  step(dt, yaw, pitch, hero) {
    if (!town.visible && !pad.visible) return; clock += dt; const wave = still ? 0 : clock, up = 1 / Math.cos(Math.min(.9, pitch));
    if (town.visible) {
      const [hx, hz] = inTown(hero.x, hero.z), cy = Math.cos(yaw), sy = Math.sin(yaw); for (const c of cards) c.rotation.y = yaw; halo.material.opacity = .45 + .2 * Math.sin(wave * 1.6);
      for (const p of people) { p.t.offset.set(Math.floor(wave * 10 + p.h * 40) % FRAMES / FRAMES, 0); p.o.rotation.y = yaw; p.o.scale.set(Math.hypot(p.x - hx, p.z - hz) < 3.2 ? Math.sign((hx - p.x) * cy - (hz - p.z) * sy) || 1 : p.look, up, 1); }   // they turn to the hero when he is near
      if (!still) flags.forEach((f, n) => { const P = f.geometry.attributes.position, o = f.userData.y; for (let i = 0; i < P.count; i++) P.setZ(i, (1.6 - o[i * 3 + 1]) / 3.2 * (.1 + .13 * Math.sin(clock * 2 + n + o[i * 3 + 1] * 1.7))); P.needsUpdate = true; f.userData.e.position.z = f.position.z + .15 + .06 * Math.sin(clock * 2 + n); });
    } else {
      U.value = wave; if (drawn < 1) { drawn = Math.min(1, drawn + dt / .8); cut.constant = drawn < 1 ? drawn * tall : 999; scan.position.set(C.x + .7 * S, drawn * tall, C.z); scan.rotation.y = drawn * 3; } scan.material.opacity = drawn < 1 ? 1 : 0; UP.value = drawn < 1 ? 1 : Math.max(0, UP.value - dt * 1.5);
      if (!still) { const P = motes.g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i) + motes[i] * dt; P.setY(i, y > 6 ? 0 : y); } P.needsUpdate = true; }
    }
    if (!still) for (const f of floaters) { f.o.position.y = f.y + Math.sin(clock * 1.3 + f.at) * f.bob; if (f.spin) f.o.rotation.y = clock * f.spin + f.at; }
  },
};
}
