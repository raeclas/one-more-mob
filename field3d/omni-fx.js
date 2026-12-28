// Part the Shadow, an Omniblade effect kept as a possibility (OMNIBLADE-SKILLS.md). The game doesn't load it, only the test page does. Looks only; every effect starts and lands on
// the one target of the hit. Shapes are flat with an ink edge, so they read on the bright grass, where plain glow washes out.
// ctx: { camera, addFx, juice, hero: () => unit }. A target is a game unit: x, z, r, h, obj. Test page: tools/omni-skills.html.
import * as THREE from 'three';

const R = (a, b) => a + Math.random() * (b - a), clamp = v => Math.max(0, Math.min(1, v)), out = p => 1 - Math.pow(1 - p, 3), ramp = (t, a, b) => clamp((t - a) / (b - a));
const C = v => new THREE.Color(v), INK = C(0x141a33), WHITE = C(0xffffff);
const quad = new THREE.PlaneGeometry(2, 2); quad.userData.shared = true;

// The game throws an effect's material away when it ends, and with the last one its shader. The first of each kind is kept, so no hit has to rebuild it.
const VIOLET = C(0x4c1fc4), kept = new Set(), keep = (kind, m) => { if (!kept.has(kind)) { kept.add(kind); m.userData.shared = true; } return m; };

// One brush cut: a bent sliver, white inside, then its colour, then ink. head draws it on, tail wipes it off.
const cutMat = (color, edge, core, bend, thick) => keep('cut', new THREE.ShaderMaterial({
  uniforms: { color: { value: C(color) }, edge: { value: C(edge) }, core: { value: C(core) }, bend: { value: bend }, thick: { value: thick }, head: { value: 0 }, tail: { value: 0 } },
  transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
  vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec2 v; uniform vec3 color, edge, core; uniform float bend, thick, head, tail;
    void main(){
      float a = -1.0 + 2.0 * tail, b = -1.0 + 2.0 * head; if (v.x < a || v.x > b) discard;
      float u = (v.x - a) / max(b - a, 0.001), w = thick * pow(max(4.0 * u * (1.0 - u), 0.0), 0.7) * (0.55 + 0.45 * u) * (1.0 - 0.6 * tail);
      float d = abs(v.y - bend * (0.5 - v.x * v.x)) / max(w, 0.0001), s = clamp(fwidth(d), 0.001, 0.5); if (d > 1.5) discard;
      vec3 c = mix(core, color, smoothstep(0.42 - s, 0.42 + s, d)); c = mix(c, edge, smoothstep(0.72 - s, 0.72 + s, d));
      float o = 1.0 - smoothstep(1.0 - s, 1.0 + s, d); if (o < 0.01) discard;
      gl_FragColor = vec4(c, o);
      #include <colorspace_fragment>
    }` }));

// The target's own shadow, thrown long on the ground and kept on one side of a line, so two of these are the shadow in two pieces.
const shadowMat = u => {
  const m = new THREE.MeshBasicMaterial({ color: 0x1b1030, side: THREE.DoubleSide, fog: false });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'uniform vec3 foot, cut; uniform vec2 dir; uniform float len, side, gap; varying float vSide;\n' + s.vertexShader.replace('#include <project_vertex>', `
      vec4 wp = modelMatrix * vec4(transformed, 1.0); wp.xz += dir * max(wp.y, 0.0) * len; vSide = (dot(wp.xz, cut.xy) - cut.z) * side; wp.xz += cut.xy * side * gap; wp.y = foot.y;
      vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = 'varying float vSide;\n' + s.fragmentShader.replace('void main() {', 'void main() { if (vSide < 0.0) discard;');
  };
  return keep('shadow', m);
};

// Painted frames (tools/fx/brush.py): red is the bright core, green the ink, blue the light around it.
const load = f => { const t = new THREE.TextureLoader().load(new URL('./assets/fx/omni/' + f, import.meta.url).href); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; };
const STROKE = { map: load('stroke.webp'), rows: 3 }, SPLASH = { map: load('splash.webp'), rows: 2 };
const paintMat = (sheet, { ink = 0x160a2b, light = 0x8a4dff, core = 0xffffff, glow = 0.75, test = false } = {}) => keep('paint' + test, new THREE.ShaderMaterial({
  uniforms: { map: { value: sheet.map }, rows: { value: sheet.rows }, frame: { value: 0 }, alpha: { value: 1 }, glow: { value: glow }, ink: { value: C(ink) }, light: { value: C(light) }, core: { value: C(core) } },
  transparent: true, depthWrite: false, depthTest: test, side: THREE.DoubleSide,
  vertexShader: `varying vec2 v; uniform float frame, rows; void main(){ float k = floor(frame + 0.001); v = vec2((mod(k, 4.0) + uv.x) / 4.0, 1.0 - (floor(k / 4.0) + 1.0 - uv.y) / rows); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `varying vec2 v; uniform sampler2D map; uniform vec3 ink, light, core; uniform float alpha, glow;
    void main(){
      vec3 p = texture2D(map, v).rgb; p = smoothstep(vec3(0.03), vec3(0.97), p); float g = p.b * glow * (1.0 - p.g), a = p.g + g; vec3 c = light * g + ink * p.g; c = mix(c, core, p.r); a = max(a, p.r); if (a < 0.01) discard;
      gl_FragColor = vec4(c / a, a * alpha);
      #include <colorspace_fragment>
    }` }));
// A soft round patch on the ground: dark for the blink of the hit, violet for the light it throws.
const spotMat = color => keep('spot', new THREE.ShaderMaterial({
  uniforms: { color: { value: C(color) }, alpha: { value: 0 } }, transparent: true, depthWrite: false,
  vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec2 v; uniform vec3 color; uniform float alpha; void main(){ float a = atan(v.y, v.x), r = length(v) * (1.0 + 0.09 * sin(a * 3.0 + 1.0) + 0.05 * sin(a * 7.0) + 0.02 * sin(a * 23.0 + 2.0)), d = clamp(1.0 - r, 0.0, 1.0); gl_FragColor = vec4(color, alpha * smoothstep(0.0, 0.85, d));
    #include <colorspace_fragment>
    }` }));
// One half of the target: its own material, cut off at a plane, moved aside, lit by the cut. The cut face itself is a flat sheet on that plane, shown only
// where the inside is: back faces count up, front faces count down (stencil), so what is left over is the inside. Needs a renderer made with stencil: true.
const splitMat = (src, u) => {
  const m = src.clone(), hull = src.side === THREE.BackSide || src.name === 'Outline' || src.isMeshBasicMaterial; m.userData = {}; if (src.userData.e0) m.emissive.copy(src.userData.e0); const fill = { value: hull ? 0 : 1 };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, { fill });
    s.vertexShader = 'uniform vec4 plane; uniform vec3 shift; uniform float side; varying float vSide;\n' + s.vertexShader.replace('#include <project_vertex>', `
      vec4 wp = modelMatrix * vec4(transformed, 1.0); vSide = (dot(wp.xyz, plane.xyz) - plane.w) * side; wp.xyz += shift;
      vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = 'uniform float lit, size, fill, flash; varying float vSide;\n' + s.fragmentShader.replace('void main() {', 'void main() { if (vSide < 0.0) discard;').replace('#include <opaque_fragment>', `#include <opaque_fragment>
      float e = exp(-vSide / size * 3.2);
      if (fill > 0.5) { gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.42, 0.16, 1.0), e * lit * 0.75); if (vSide < size * 0.03 * lit) gl_FragColor.rgb = vec3(1.0, 0.94, 1.0); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.92, 0.80, 1.0), flash); }`);
  };
  return keep('split' + m.type + !!m.map + m.vertexColors + hull, m);
};

const countMat = (u, back) => {
  const m = new THREE.MeshBasicMaterial({ side: back ? THREE.BackSide : THREE.FrontSide, colorWrite: false, depthWrite: false, depthTest: false, stencilWrite: true, stencilWriteMask: 0x3f, stencilZPass: back ? THREE.IncrementWrapStencilOp : THREE.DecrementWrapStencilOp });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'uniform vec4 plane; uniform vec3 shift; uniform float side; varying float vSide;\n' + s.vertexShader.replace('#include <project_vertex>', `
      vec4 wp = modelMatrix * vec4(transformed, 1.0); vSide = (dot(wp.xyz, plane.xyz) - plane.w) * side; wp.xyz += shift;
      vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = 'varying float vSide;\n' + s.fragmentShader.replace('void main() {', 'void main() { if (vSide < 0.0) discard;');
  };
  return keep('count' + back, m);
};
// Only a closed piece has an inside to fill; a mouth or a patch lying on the skin has none. Gives the shape with just its closed pieces (null: none), worked out once for each.
const solid = g => {
  if (g.userData.solid !== undefined) return g.userData.solid;
  const a = g.attributes.position, ix = g.index?.array, n = ix ? ix.length : a.count, id = new Map(), edge = new Map(), up = [], v = new Int32Array(n), top = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < n; i++) { const p = ix ? ix[i] : i, k = Math.round(a.getX(p) * 2e3) + ',' + Math.round(a.getY(p) * 2e3) + ',' + Math.round(a.getZ(p) * 2e3); let q = id.get(k); if (q === undefined) { id.set(k, q = id.size); up.push(q); } v[i] = q; }
  for (let i = 0; i < n; i += 3) for (let j = 0; j < 3; j++) { const p = v[i + j], q = v[i + (j + 1) % 3]; if (p === q) continue; up[top(p)] = top(q); const k = p < q ? p * 1e6 + q : q * 1e6 + p; edge.set(k, (edge.get(k) || 0) + (p < q ? 1 : -1)); }
  const open = new Set(), keepIx = []; for (const [k, c] of edge) if (c) open.add(top(Math.floor(k / 1e6)));
  for (let i = 0; i < n; i += 3) if (!open.has(top(v[i]))) for (let j = 0; j < 3; j++) keepIx.push(ix ? ix[i + j] : i + j);
  let o = null; if (keepIx.length) { o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(keepIx); o.userData.shared = true; }
  return g.userData.solid = o;
};
const faceMat = () => keep('face', new THREE.ShaderMaterial({   // the cut face: deep violet, a few pale streaks along the cut
  uniforms: { flash: { value: 0 } }, side: THREE.DoubleSide, stencilWrite: true, stencilWriteMask: 0x3f, stencilFuncMask: 0x3f, stencilRef: 0, stencilFunc: THREE.NotEqualStencilFunc, stencilFail: THREE.ZeroStencilOp, stencilZFail: THREE.ZeroStencilOp, stencilZPass: THREE.ZeroStencilOp,
  vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec2 v; uniform float flash; void main(){ float k = sin(v.y * 95.0 + sin(v.x * 9.0) * 1.5) * sin(v.y * 41.0 + 1.0); vec3 c = mix(vec3(0.085, 0.02, 0.30), vec3(0.24, 0.08, 0.72), smoothstep(0.55, 0.62, k)); gl_FragColor = vec4(mix(c, vec3(0.92, 0.80, 1.0), flash), 1.0);
    #include <colorspace_fragment>
    }` }));

const windMat = () => keep('wind', new THREE.ShaderMaterial({
  uniforms: { t: { value: 0 }, alpha: { value: 0 }, color: { value: C(0x54e6b4) }, edge: { value: C(0x0c5a50) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec2 v; uniform float t, alpha; uniform vec3 color, edge;
    void main(){
      float w = sin(fract(v.x * 1.5 - t) * 3.1416); w *= smoothstep(0.0, 0.1, v.x) * smoothstep(1.0, 0.8, v.x);
      float d = abs(v.y - 0.5) * 2.0 / max(w, 0.001); if (d > 1.0) discard;
      gl_FragColor = vec4(d < 0.45 ? vec3(1.0) : d < 0.75 ? color : edge, alpha);
      #include <colorspace_fragment>
    }` }));
function coil(turns, r0, r1, width) {   // a ribbon wound around the y axis from 0 to 1
  const n = 72, pos = [], uv = [], ix = [];
  for (let i = 0; i <= n; i++) { const k = i / n, a = k * turns * Math.PI * 2, r = r0 + (r1 - r0) * k; for (const j of [0, 1]) { pos.push(Math.cos(a) * r, k + (j - 0.5) * width, Math.sin(a) * r); uv.push(k, j); } if (i < n) { const o = i * 2; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
}
const plateGeo = [6, 5, 6, 7].map((n, k) => {   // armour plates: uneven, bevelled, a little curved like a shell
  const s = new THREE.Shape(); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + k, r = 0.5 * (0.8 + 0.35 * Math.abs(Math.sin(i * 2.3 + k))); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r * 1.15); }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelThickness: 0.06, bevelSize: 0.09, bevelSegments: 1 }); g.userData.shared = true; g.userData.line = new THREE.EdgesGeometry(g, 25); g.userData.line.userData.shared = true; return g;
});

export function makeOmniFx({ camera, addFx, juice, hero }) {
  const q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0), base = new THREE.Vector3(), tip = new THREE.Vector3();
  const reach = (tg, k, min) => Math.max(min, tg.r * k);
  const front = (tg, up = 0.5) => new THREE.Vector3(tg.x, tg.h * up, tg.z + tg.r * 0.5);
  // a cut facing the camera: at, its angle on the screen, half length; on: seconds to draw it, dur: seconds in all
  function cut(at, angle, size, { color = 0x7fc4ff, edge = INK, core = WHITE, bend = 0.12, thick = 0.09, on = 0.07, hold = 0.03, dur = 0.24, wait = 0, drift = 0, order = 20 } = {}) {
    const m = new THREE.Mesh(quad, cutMat(color, edge, core, bend, thick)), u = m.material.uniforms, dir = new THREE.Vector3(); m.position.copy(at); m.scale.set(size, size, 1); m.renderOrder = order; m.visible = false;
    let t = -wait;
    return addFx(m, dur + wait, (o, p, dt) => {
      t += dt; o.visible = t > 0; o.quaternion.copy(camera.quaternion).multiply(q.setFromAxisAngle(Z, angle));
      u.head.value = out(clamp(t / on)); u.tail.value = Math.pow(ramp(t, on + hold, dur), 1.6);
      if (drift) o.position.addScaledVector(dir.set(1, 0, 0).applyQuaternion(o.quaternion), drift * dt);
    });
  }
  const chips = (at, n, size, color, edge) => { for (let i = 0; i < n; i++) { const a = R(0, 6.28); cut(at.clone().add(new THREE.Vector3(Math.cos(a) * size * 0.3, Math.sin(a) * size * 0.25, 0)), a, size * R(0.14, 0.3), { color, edge, bend: 0, thick: 0.12, on: 0.05, dur: 0.22, drift: size * R(2.5, 5) }); } };

  // the blade of light, from hilt to tip, in the world; read once from its own mesh
  let blade = null;
  function findBlade() {
    const h = hero(), mesh = h.obj.getObjectByName('Light'), bone = h.obj.getObjectByName('Sword'); if (!mesh || !bone) return false;
    const inv = mesh.skeleton.boneInverses[mesh.skeleton.bones.indexOf(bone)], a = mesh.geometry.attributes.position, v = new THREE.Vector3();
    const pts = []; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(mesh.bindMatrix).applyMatrix4(inv); pts.push(v.clone()); }
    pts.sort((p, s) => p.lengthSq() - s.lengthSq()); return { bone, from: pts[0], to: pts[pts.length - 1] };
  }

  let busy = 0, moves = 0;   // seconds left of a big move: the small cuts of Bright Edge wait
  let wind = 0, gusts = 0, calm = true, flip = 1;   // wind: seconds left of Part the Wind
  const FX = {
    Q(tg) { if (busy > 0) return;   // Bright Edge: every hit. In the wind it turns green and drags a gust through the target
      flip = -flip; const s = reach(tg, 0.95, 1), at = front(tg, tg.r > 1 ? R(0.38, 0.6) : R(0.8, 1.1)); at.x += R(-0.25, 0.25) * tg.r; const a = flip * R(0.35, 0.75) + (flip < 0 ? Math.PI : 0);
      if (wind > 0) {
        cut(at, a, s * 1.35, { color: 0x54e6b4, edge: 0x0c5a50, bend: 0.2 * flip, thick: 0.1, dur: 0.28 });
        for (const k of [-1, 1]) cut(at.clone().add(new THREE.Vector3(R(-0.2, 0.2), k * s * R(0.3, 0.45), 0)), a + R(-0.08, 0.08), s * R(0.6, 0.85), { color: 0x9af5d6, edge: 0x1a7a6a, bend: 0.12 * flip, thick: 0.045, wait: R(0.03, 0.07), on: 0.1, dur: 0.32, drift: s * 3 });
      } else cut(at, a, s, { bend: 0.16 * flip, thick: 0.07, dur: 0.2 });
    },
    W(tg) {   // Part the Armour: a shell of plates shows for a blink, one cut goes through it, and it falls off in pieces
      const S = reach(tg, 1, 0.7), at = front(tg), ang = 0.75, g = new THREE.Group(), list = [], n = tg.r > 1 ? [5, 6, 5, 4] : [2, 3, 2];
      n.forEach((k, row) => { for (let i = 0; i < k; i++) {
        const az = (k > 1 ? i / (k - 1) - 0.5 : 0) * 2.1, up = 0.26 + row * (n.length > 3 ? 0.17 : 0.24), ring = Math.sqrt(1 - Math.pow((up - 0.48) * 1.3, 2)) * tg.r * 1.12, geo = plateGeo[(i + row) % 4];
        const mat = new THREE.MeshLambertMaterial({ color: 0x6aa6ff, emissive: 0x9cc8ff, emissiveIntensity: 1, transparent: true, opacity: 0.74, depthWrite: false }), m = new THREE.Mesh(geo, mat), ink = new THREE.LineSegments(geo.userData.line, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true }));
        m.add(ink); m.position.set(tg.x + Math.sin(az) * ring, tg.h * up, tg.z + Math.cos(az) * ring); m.rotation.set(-0.25 + (0.48 - up), az, R(-0.2, 0.2)); const sc = tg.r * (tg.r > 1 ? 0.46 : 0.8); m.scale.setScalar(sc);
        const side = Math.sign((m.position.y - at.y) * Math.cos(ang) - (m.position.x - at.x) * Math.sin(ang)) || 1;   // which side of the cut
        list.push({ m, ink, sc, side, v: new THREE.Vector3(Math.sin(az) * 2.4 - side * 1.6 + R(-0.6, 0.6), side > 0 ? R(3.5, 5.5) : R(1, 2.5), R(1.6, 3)), w: new THREE.Vector3(R(-5, 5), R(-4, 4), R(-5, 5)), wait: R(0, 0.07) }); g.add(m);
      } });
      let t = 0; addFx(g, 0.85, (o, p, dt) => {
        t += dt;
        for (const e of list) {
          const m = e.m, pop = clamp(t / 0.06); m.material.emissiveIntensity = Math.max(0.55, 1 - ramp(t, 0.05, 0.16)); m.scale.setScalar(e.sc * (1.25 - 0.25 * pop));
          if (t < 0.15 + e.wait) continue;
          e.v.y -= 20 * dt; m.position.addScaledVector(e.v, dt); m.rotation.x += e.w.x * dt; m.rotation.y += e.w.y * dt; m.rotation.z += e.w.z * dt;
          if (m.position.y < 0.15 && e.v.y < 0) { m.position.y = 0.15; e.v.y *= -0.35; e.v.x *= 0.6; e.v.z *= 0.6; e.w.multiplyScalar(0.5); }
          const f = 1 - ramp(t, 0.5, 0.82); m.material.opacity = 0.74 * f; e.ink.material.opacity = f;
        }
      });
      cut(at, ang, S * 1.75, { color: 0x6fb2ff, bend: 0.05, thick: 0.075, wait: 0.09, on: 0.07, hold: 0.06, dur: 0.32 });
      let hit = 0; addFx(new THREE.Group(), 0.16, (o, p) => { if (p >= 1 && !hit++) { chips(at, 7, S * 1.5, 0xbfdcff, INK); juice(0.12); } });
    },
    E(tg) {   // Part the Wind: four seconds of wind wound around the blade
      const s = reach(tg, 1.25, 1.2), h0 = hero();
      for (let i = 0; i < 3; i++) cut(new THREE.Vector3(h0.x, 0.9 + i * 0.55, h0.z), i * 2.1, 1.9 - i * 0.2, { color: 0x54e6b4, edge: 0x0c5a50, bend: 0.75, thick: 0.07, wait: i * 0.05, on: 0.14, hold: 0.04, dur: 0.42 });
      cut(front(tg), 0.2, s, { color: 0x54e6b4, edge: 0x0c5a50, bend: 0.3, thick: 0.13, wait: 0.06, dur: 0.4 }); cut(front(tg), Math.PI - 0.45, s * 0.9, { color: 0x9af5d6, edge: 0x0c5a50, bend: -0.25, thick: 0.09, wait: 0.12, dur: 0.4 });
      blade ??= findBlade(); if (!blade) return;
      wind = 4; const id = ++gusts, was = calm; calm = false;   // a new wind takes over from one still blowing
      const g = new THREE.Group(), coils = [[3.2, 0.12, 0.26, 0.15, 2.4], [2.4, 0.26, 0.12, 0.11, 3.1]].map(([n, a, b, w, sp], i) => { const m = new THREE.Mesh(coil(n, a, b, w), windMat()); m.rotation.y = i * Math.PI; m.userData.sp = sp; m.renderOrder = 15; g.add(m); return m; });
      let t = 0; addFx(g, 4, (o, p, dt) => {
        t += dt; g.visible = id === gusts; if (!g.visible) return;
        wind = p >= 1 ? 0 : 4 - t; if (p >= 1) calm = true;
        blade.bone.updateWorldMatrix(true, false); base.copy(blade.from).applyMatrix4(blade.bone.matrixWorld); tip.copy(blade.to).applyMatrix4(blade.bone.matrixWorld);
        g.position.copy(base); g.scale.set(1, tip.distanceTo(base) * 1.25, 1); g.quaternion.setFromUnitVectors(Y, tip.sub(base).normalize());
        for (const m of coils) { m.material.uniforms.t.value += dt * m.userData.sp; m.material.uniforms.alpha.value = (was ? clamp(t * 8) : 1) * clamp((4 - t) * 3); m.rotation.y -= dt * 9; }
      });
    },
    R0(tg) {   // the first version of Part the Shadow, kept for comparing
      // he cuts the shadow on the ground, and the body it belongs to is cut with it
      const dir = new THREE.Vector2(0.84, 0.54).normalize(), k = tg.r * 0.8 + tg.h * 0.24, mid = new THREE.Vector2(tg.x + dir.x * k, tg.z + dir.y * k), n = new THREE.Vector2(0.98, 0.2).normalize();
      const U = side => ({ foot: { value: new THREE.Vector3(0, 0.05 + side * 0.004, 0) }, cut: { value: new THREE.Vector3(n.x, n.y, mid.dot(n)) }, dir: { value: dir }, len: { value: 0 }, side: { value: side }, gap: { value: 0 } });
      const halves = [], us = [U(1), U(-1)], S = reach(tg, 1, 0.8);
      const src = []; tg.obj.traverse(o => { if (o.isMesh && o.visible && !o.userData.fx) src.push(o); });
      for (const o of src) for (const u of us) {
        const mat = shadowMat(u), m = o.isSkinnedMesh ? new THREE.SkinnedMesh(o.geometry, mat) : new THREE.Mesh(o.geometry, mat); if (o.isSkinnedMesh) m.bind(o.skeleton, o.bindMatrix); else { m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale); }
        m.userData.fx = true; m.frustumCulled = false; o.parent.add(m); halves.push(m);
      }
      let t = 0, hit = 0; addFx(new THREE.Group(), 0.95, (o, p, dt) => {
        t += dt; const len = 1.1 * out(ramp(t, 0, 0.12)) * (1 - Math.pow(ramp(t, 0.68, 0.93), 2)), gap = (out(ramp(t, 0.16, 0.34)) - ramp(t, 0.7, 0.9)) * S * 0.34;
        for (const u of us) { u.len.value = len; u.gap.value = Math.max(0, gap); }
        if (t > 0.24 && !hit++) { chips(front(tg), 8, S * 1.6, 0xb98cff, 0x1b1030); juice(0.22); }
        if (p >= 1) for (const m of halves) { m.removeFromParent(); if (!m.material.userData.shared) m.material.dispose(); }
      });
      // the cut on the ground lies flat; its angle follows the line between the halves
      const line = new THREE.Mesh(quad, cutMat(0xb98cff, 0x1b1030, 0xffffff, 0, 0.05)), lu = line.material.uniforms; line.renderOrder = 18; line.rotation.set(-Math.PI / 2, 0, Math.atan2(-n.x, -n.y)); line.position.set(mid.x, 0.12, mid.y); line.scale.set(S * 2.1, S * 2.1, 1);
      let lt = 0; addFx(line, 0.45, (o, p, dt) => { lt += dt; lu.head.value = out(ramp(lt, 0.09, 0.17)); lu.tail.value = Math.pow(ramp(lt, 0.2, 0.44), 1.6); });
      cut(front(tg, 0.88), Math.PI / 2 - 0.12, Math.max(S * 1.35, tg.h * 0.62), { color: 0x7a3dff, edge: 0xe9dcff, core: 0x1b1030, bend: 0.07, thick: 0.1, wait: 0.19, on: 0.08, hold: 0.08, dur: 0.42 });
    },
    // Part the Shadow: a low sweep cuts the target's shadow off the ground, and the body it belongs to comes apart with it, for a blink.
    // Seconds: 0 wind-up, shadow grows long; HIT the blade meets it; the body stands open; SHUT it closes; then the scar in the grass cools.
    R(tg) {
      const HIT = 0.13, OPEN = 0.26, SHUT = 0.58, END = 0.84, S = reach(tg, 1, 0.8), h = hero(), twice = tg.parted, small = tg.r < 1; let mine = 0; if (busy <= 0) { h.play?.('rise'); busy = 0.55; mine = ++moves; }
      const dir = new THREE.Vector2(0.84, 0.54).normalize(), k = tg.r * 0.74 + tg.h * 0.2, mid = new THREE.Vector2(tg.x + dir.x * k, tg.z + dir.y * k), n = new THREE.Vector2(0.9, 0.43).normalize();
      // the plane through the body: it holds the line of sight, so the opening is seen edge on. His blade rises from his right to his left
      const ANG = 2.02, right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion), along = right.clone().multiplyScalar(Math.cos(ANG)).addScaledVector(up, Math.sin(ANG)), N = right.clone().multiplyScalar(Math.sin(ANG)).addScaledVector(up, -Math.cos(ANG)), heart = new THREE.Vector3(tg.x, tg.h * 0.5, tg.z), eye = camera.getWorldDirection(new THREE.Vector3()), P = N.clone().addScaledVector(eye, -0.45).normalize();   // tilted a little, so the inside of the far half shows
      const lit = { value: 0 }, flash = { value: 0 }, size = { value: S }, plane = { value: new THREE.Vector4(P.x, P.y, P.z, P.dot(heart)) };
      const cutU = side => ({ plane, lit, size, flash, side: { value: side }, shift: { value: new THREE.Vector3() } }), bodyU = [cutU(1), cutU(-1)];
      const shU = [1, -1].map(side => ({ foot: { value: new THREE.Vector3(0, 0.05 + side * 0.004, 0) }, cut: { value: new THREE.Vector3(n.x, n.y, mid.dot(n)) }, dir: { value: dir }, len: { value: 0 }, side: { value: side }, gap: { value: 0 } }));
      const src = [], shade = [], body = []; if (!twice) { tg.parted = true; tg.obj.traverse(o => { if (o.isMesh && o.visible && !o.userData.fx) src.push(o); }); }
      const twin = (o, mat, geo = o.geometry) => { const m = o.isSkinnedMesh ? new THREE.SkinnedMesh(geo, mat) : new THREE.Mesh(geo, mat); if (o.isSkinnedMesh) m.bind(o.skeleton, o.bindMatrix); else { m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale); } m.userData.fx = true; m.frustumCulled = false; o.parent.add(m); return m; };
      const girth = o => { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); return o.geometry.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis(); }, main = Math.max(0, ...src.map(girth));   // small parts stuck on the body (a heart, a nose) get no cut face of their own
      for (const o of src) { for (const u of shU) shade.push(twin(o, shadowMat(u))); bodyU.forEach((u, i) => { const m = twin(o, splitMat(o.material, u)); m.visible = false; body.push(m); if (o.material.side === THREE.BackSide || o.material.name === 'Outline' || o.material.isMeshBasicMaterial || girth(o) < main * 0.4 || !solid(o.geometry)) return; for (const back of [true, false]) { const c = twin(o, countMat(u, back), solid(o.geometry)); c.visible = false; c.renderOrder = 5 + i * 2; body.push(c); } }); }
      const faces = src.length ? bodyU.map((u, i) => { const m = new THREE.Mesh(quad, faceMat()); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(along, new THREE.Vector3().crossVectors(P, along).normalize(), P)); m.scale.setScalar(tg.h * 1.5 + tg.r); m.renderOrder = 6 + i * 2; m.visible = false; return m; }) : [];
      const flat = (mat, x, z, y, sx, sy, order, turn = 0) => { const m = new THREE.Mesh(quad, mat); m.rotation.set(-Math.PI / 2, 0, turn); m.position.set(x, y, z); m.scale.set(sx, sy, 1); m.renderOrder = order; return m; };
      const dark = flat(spotMat(0x0a0420), tg.x, tg.z, 0.035, S * 7, S * 7, 1), light = flat(spotMat(0x7a35ff), tg.x, tg.z + S * 0.3, 0.045, S * 2.5, S * 2.1, 2), scar = flat(paintMat(STROKE, { glow: 0.6, test: true }), mid.x, mid.y, 0.075, S * 1.75, S * 0.26, 3, Math.atan2(-n.x, -n.y) + Math.PI);
      const cutUp = new THREE.Mesh(quad, paintMat(STROKE, { test: small })), L = small ? 2.5 : Math.max(S * 1.5, tg.h * 0.72); cutUp.scale.set(L * 0.74, L * 0.11, 1); cutUp.renderOrder = 20; cutUp.position.copy(heart).addScaledVector(eye, -tg.r).addScaledVector(along, small ? 1.3 : 0); cutUp.quaternion.copy(camera.quaternion).multiply(q.setFromAxisAngle(Z, ANG));
      const spat = new THREE.Mesh(quad, paintMat(SPLASH, { test: small })); spat.scale.setScalar(L * 0.4); spat.renderOrder = 19; spat.position.copy(heart).addScaledVector(eye, -tg.r); spat.quaternion.copy(camera.quaternion);
      const all = new THREE.Group(); all.add(dark, light, scar, cutUp, spat, ...faces); const speed = tg.mixer?.timeScale ?? 1; let t = 0, hit = 0, open = false, done = false;
      const frames = (m, f, last) => { m.visible = f >= 0 && f <= last + 0.99; m.material.uniforms.frame.value = Math.min(last, Math.max(0, Math.floor(f))); };
      const shut = () => { if (done) return; done = true; for (const m of [...shade, ...body]) { m.removeFromParent(); if (!m.material.userData.shared) m.material.dispose(); } for (const o of src) o.visible = true; if (tg.mixer) tg.mixer.timeScale = speed; if (src.length) tg.parted = false; };
      const tint = v => { for (const m of h.mats) if (m.map) m.color.setRGB(1 + 0.6 * v, 1 + 0.3 * v, 1 + 1.3 * v); };
      addFx(all, 1.9, (o, p, dt) => {
        t += dt; if (mine === moves) busy = t < 0.55 ? 0.55 - t : 0;
        if (!done) {
          const len = 1.15 * out(ramp(t, 0, 0.13)) * (1 - Math.pow(ramp(t, 0.58, END), 2)), gap = (out(ramp(t, HIT, HIT + 0.14)) - ramp(t, SHUT, SHUT + 0.16)) * S * 0.36; for (const u of shU) { u.len.value = len; u.gap.value = Math.max(0, gap); }
          if (src.length) {
            const now_ = t >= OPEN && t < END; if (now_ !== open) { open = now_; for (const m of [...body, ...faces]) m.visible = now_; for (const s of src) s.visible = !now_; }
            const w = out(ramp(t, OPEN, OPEN + 0.09)) * (1 - Math.pow(ramp(t, SHUT, SHUT + 0.1), 2)) * S; lit.value = 1 - ramp(t, SHUT + 0.02, END); flash.value = 0.85 * (1 - ramp(t, OPEN + 0.02, OPEN + 0.1));
            bodyU[0].shift.value.copy(N).multiplyScalar(w * 0.24).addScaledVector(along, -w * 0.2); bodyU[1].shift.value.copy(N).multiplyScalar(-w * 0.16).addScaledVector(along, w * 0.03);
            faces.forEach((m, i) => { m.visible = open && w > S * 0.04; m.position.copy(heart).add(bodyU[i].shift.value); m.material.uniforms.flash.value = flash.value; });
            if (tg.mixer) tg.mixer.timeScale = t > OPEN && t < OPEN + 0.16 ? 0 : speed;
          }
          if (t >= END) shut();
        }
        if (t >= OPEN && !hit++) juice(0.3);
        dark.material.uniforms.alpha.value = 0.34 * ramp(t, HIT - 0.05, HIT + 0.05) * (1 - ramp(t, OPEN - 0.02, OPEN)); light.material.uniforms.color.value.setHex(0xe6d2ff).lerp(VIOLET, ramp(t, OPEN + 0.03, OPEN + 0.1)); light.material.uniforms.alpha.value = 0.85 * ramp(t, OPEN - 0.01, OPEN + 0.01) * (1 - ramp(t, OPEN + 0.1, 0.52)); const lw = (0.75 + 0.25 * out(ramp(t, OPEN, OPEN + 0.1))) * (1 - 0.75 * Math.pow(ramp(t, OPEN + 0.1, 0.62), 2)); light.scale.set(S * 2.5 * lw, S * 2.1 * lw, 1); tint(ramp(t, OPEN - 0.02, OPEN + 0.02) * (1 - ramp(t, OPEN + 0.06, 0.6)));
        const g = t - HIT + 0.035; frames(scar, g < 0.24 ? g * 3 / 0.07 > 3 ? 3 : g * 3 / 0.07 : 4 + (g - 0.24) / 1.45 * 8, 11);
        const b = t - OPEN + 0.03; frames(cutUp, b < 0.07 ? Math.min(3, b * 60) : 4 + (b - 0.07) / 0.17 * 8, 11); frames(spat, (t - OPEN) / 0.26 * 8, 7);
        if (p >= 1) { shut(); tint(0); }
      });
    },
  };
  return FX;
}
