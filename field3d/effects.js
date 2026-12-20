// Custom skill effects, drawn in code: procedural canvas textures, simple meshes and one scrolling shader.
// Each skill picks its targets, shows its effect and deals damage through ctx.hurt. Damage numbers are starting values.
import * as THREE from 'three';

const R = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function radial(g, x, y, r, stops) { const gr = g.createRadialGradient(x, y, 0, x, y, r); for (const [o, c] of stops) gr.addColorStop(o, c); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }

// White textures; colour comes from the material, so one texture serves every element.
export function makeTextures(tex) {
  tex.p_glow = canvasTex(128, 128, (g) => radial(g, 64, 64, 64, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,.6)'], [1, 'rgba(255,255,255,0)']]));
  tex.p_core = canvasTex(64, 64, (g) => radial(g, 32, 32, 32, [[0, 'rgba(255,255,255,1)'], [0.4, 'rgba(255,255,255,.9)'], [1, 'rgba(255,255,255,0)']]));
  tex.p_ring = canvasTex(256, 256, (g) => radial(g, 128, 128, 128, [[0, 'rgba(255,255,255,0)'], [0.72, 'rgba(255,255,255,0)'], [0.86, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0)']]));
  tex.p_streak = canvasTex(256, 64, (g, w, h) => {
    const v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(255,255,255,0)'); v.addColorStop(0.5, 'rgba(255,255,255,1)'); v.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = v; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-in';
    const hz = g.createLinearGradient(0, 0, w, 0); hz.addColorStop(0, 'rgba(0,0,0,0)'); hz.addColorStop(0.15, 'rgba(0,0,0,1)'); hz.addColorStop(0.85, 'rgba(0,0,0,1)'); hz.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = hz; g.fillRect(0, 0, w, h);
  });
  tex.p_runes = canvasTex(512, 512, (g) => {
    g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 12; g.lineWidth = 6;
    const c = 256, ring = (r, lw) => { g.lineWidth = lw; g.beginPath(); g.arc(c, c, r, 0, TAU); g.stroke(); };
    ring(240, 6); ring(214, 3); ring(120, 4);
    const poly = (n, r, rot) => { g.beginPath(); for (let i = 0; i <= n; i++) { const a = rot + i / n * TAU; g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); } g.stroke(); };
    g.lineWidth = 4; poly(3, 214, -Math.PI / 2); poly(3, 214, Math.PI / 2); poly(6, 120, 0);
    for (let i = 0; i < 36; i++) {   // glyphs between the two outer rings
      const a = i / 36 * TAU; g.save(); g.translate(c + Math.cos(a) * 227, c + Math.sin(a) * 227); g.rotate(a + Math.PI / 2); g.lineWidth = 3;
      g.beginPath(); const k = i % 4; if (k === 0) { g.moveTo(-6, -7); g.lineTo(0, 7); g.lineTo(6, -7); } else if (k === 1) { g.moveTo(-6, 0); g.lineTo(6, 0); g.moveTo(0, -7); g.lineTo(0, 7); } else if (k === 2) { g.arc(0, 0, 5, 0, TAU); } else { g.moveTo(-6, -6); g.lineTo(6, 6); g.moveTo(-6, 6); g.lineTo(6, -6); }
      g.stroke(); g.restore();
    }
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.lineWidth = 3; g.beginPath(); g.moveTo(c + Math.cos(a) * 120, c + Math.sin(a) * 120); g.lineTo(c + Math.cos(a) * 150, c + Math.sin(a) * 150); g.stroke(); }
  });
  tex.p_shard = canvasTex(64, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,.2)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,.2)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w, h * 0.55); g.lineTo(w / 2, h); g.lineTo(0, h * 0.55); g.closePath(); g.fill();
  });
  tex.p_smoke = canvasTex(128, 128, (g) => { for (let i = 0; i < 14; i++) radial(g, R(40, 88), R(40, 88), R(18, 40), [[0, 'rgba(255,255,255,.35)'], [1, 'rgba(255,255,255,0)']]); });
  tex.p_crack = canvasTex(512, 512, (g) => {
    g.strokeStyle = '#000'; g.shadowColor = '#b040ff'; g.shadowBlur = 18; g.lineCap = 'round';
    const branch = (x, y, a, len, w) => {
      if (w < 1 || len < 8) return;
      g.lineWidth = w; g.beginPath(); g.moveTo(x, y);
      let px = x, py = y; for (let s = 0; s < 4; s++) { a += R(-0.5, 0.5); px += Math.cos(a) * len / 4; py += Math.sin(a) * len / 4; g.lineTo(px, py); }
      g.stroke(); branch(px, py, a + R(-0.6, 0.6), len * 0.7, w * 0.65); if (Math.random() < 0.6) branch(px, py, a + R(-1, 1), len * 0.5, w * 0.5);
    };
    for (let i = 0; i < 9; i++) branch(256, 256, i / 9 * TAU + R(-0.2, 0.2), 120, 10);
    radial(g, 256, 256, 70, [[0, 'rgba(0,0,0,.9)'], [1, 'rgba(0,0,0,0)']]);
  });
}

export function makeSkills(ctx) {
  const { scene, camera, tex, addFx, burst, groundFx, spriteFx, decal, hurt, juice, after, tint, PHONE } = ctx;
  const hero = () => ctx.hero, alive = () => ctx.mobs().filter(m => !m.dead);
  const near = (x, z, r) => alive().filter(m => Math.hypot(m.x - x, m.z - z) < r);
  const d2h = m => Math.hypot(m.x - hero().x, m.z - hero().z);
  const nearest = r => alive().filter(m => d2h(m) < r).sort((a, b) => d2h(a) - d2h(b))[0];
  function densest(r, rad = 3.5) {   // the spot within r of the hero with the most monsters around it
    let best = null, bn = -1; const pool = alive().filter(m => d2h(m) < r);
    for (const m of pool) { const n = near(m.x, m.z, rad).length; if (n > bn) { bn = n; best = m; } }
    return best ? { x: best.x, z: best.z } : { x: hero().x + Math.cos(hero().face) * 5, z: hero().z + Math.sin(hero().face) * 5 };
  }
  const glow = (map, color, blending = THREE.AdditiveBlending, opacity = 1) => new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity, blending, depthWrite: false, side: THREE.DoubleSide });
  const sprite = (map, color, blending = THREE.AdditiveBlending) => new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, blending, depthWrite: false }));
  const flatGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); flatGeo.userData.shared = true;

  // A glowing line between two points, drawn as stretched sprites turned to match the line on screen.
  const pa = new THREE.Vector3(), pb = new THREE.Vector3();
  function beamSeg(a, b, color, width, dur) {
    const s = sprite(tex.p_streak, color); const mid = a.clone().add(b).multiplyScalar(0.5);
    pa.copy(a).project(camera); pb.copy(b).project(camera);
    const dx = (pb.x - pa.x) * camera.aspect, dy = pb.y - pa.y, k = camera.position.distanceTo(mid) * Math.tan(camera.fov * Math.PI / 360);   // screen-space length back in world units
    s.material.rotation = Math.atan2(dy, dx); s.position.copy(mid); s.scale.set(Math.hypot(dx, dy) * k * 1.25, width, 1);
    addFx(s, dur, (o, p) => { o.material.opacity = (1 - p) * (Math.random() < 0.85 ? 1 : 0.3); });
  }
  function bolt(a, b, color, width = 0.7, dur = 0.3, segs = 7) {
    for (let k = 0; k < 2; k++) {   // two jagged copies flicker against each other
      let prev = a.clone();
      for (let i = 1; i <= segs; i++) {
        const t = i / segs, p = a.clone().lerp(b, t); if (i < segs) p.add(new THREE.Vector3(R(-0.6, 0.6), R(-0.4, 0.6), R(-0.6, 0.6)));
        beamSeg(prev, p, k ? 0xffffff : color, k ? width * 0.45 : width, dur * (k ? 0.7 : 1)); prev = p;
      }
    }
  }
  function trail(x, y, z, color, size, dur = 0.25) { const s = sprite(tex.p_glow, color); s.position.set(x, y, z); s.scale.set(size, size, 1); addFx(s, dur, (o, p) => { o.material.opacity = 1 - p; o.scale.setScalar(size * (1 - p * 0.6)); }); }
  function shock(x, z, r, color, dur = 0.5) { groundFx('p_ring', x, z, 0.5, r * 2.2, color, dur); }

  const S = {};

  S.chain = { name: 'Chain', cd: 6, cast() {
    const h = hero(); let from = new THREE.Vector3(h.x, 1.3, h.z), cur = nearest(14), hit = new Set(), n = 0;
    for (let hop = 0; cur && hop < 12; hop++) {
      const to = new THREE.Vector3(cur.x, 0.9, cur.z), target = cur, f = from.clone();
      after(hop * 0.06, () => { bolt(f, to, 0x7fc8ff); burst('spark_04', to.x, to.y, to.z, 5, 0xbfe6ff, 6, 0.5, 0.35); trail(to.x, to.y, to.z, 0x9fd8ff, 2.2, 0.3); if (hurt(target, R(70, 90), 1)) n++; });
      hit.add(cur); from = to;
      cur = alive().filter(m => !hit.has(m) && Math.hypot(m.x - to.x, m.z - to.z) < 7).sort((a, b) => Math.hypot(a.x - to.x, a.z - to.z) - Math.hypot(b.x - to.x, b.z - to.z))[0];
    }
    after(0.75, () => juice(0.05, 0.25, 90, n));
  } };

  S.meteor = { name: 'Meteor', cd: 9, cast() {
    const h = hero(), c = densest(12), count = PHONE ? 10 : 14; let n = 0;
    groundFx('p_runes', c.x, c.z, 6, 9, 0xff7a2a, 2.2, { spin: 0.8 });
    for (let i = 0; i < count; i++) {
      const tx = c.x + R(-5, 5), tz = c.z + R(-5, 5), sx = tx + 7, sy = 22, sz = tz - 8, fall = 0.5;
      after(0.15 + i * 0.11, () => {
        const m = sprite(tex.p_core, 0xffd08a); m.scale.set(1.6, 1.6, 1); m.position.set(sx, sy, sz);
        addFx(m, fall, (o, p) => {
          o.position.set(sx + (tx - sx) * p, sy + (0 - sy) * p * p, sz + (tz - sz) * p);
          trail(o.position.x, o.position.y, o.position.z, 0xff6a20, 1.3, 0.3);
          if (p >= 1 && !o.userData.hit) {
            o.userData.hit = true;
            shock(tx, tz, 3, 0xff8a3a, 0.45); spriteFx('flare_01', tx, 0.8, tz, 5, 5, 0xffb050, 0.35, { grow: 1.6 });
            burst('p_glow', tx, 0.5, tz, 10, 0xff7020, 8, 0.9, 0.6); burst('smoke_04', tx, 0.8, tz, 3, 0x553322, 2, 2, 1.1); decal(tx, tz, 3.2);
            for (const mm of near(tx, tz, 2.8)) if (hurt(mm, R(90, 120), 1)) n++;
            juice(0.03, 0.35, 0, 0);
          }
        });
      });
    }
    after(0.15 + count * 0.11 + 0.6, () => juice(0, 0, 0, n));
  } };

  const iceMat = new THREE.MeshLambertMaterial({ color: 0xbfefff, emissive: 0x2a78b8, transparent: true, opacity: 0.9 }); iceMat.userData.shared = true;
  const spikeGeo = new THREE.ConeGeometry(0.32, 2.2, 5).translate(0, 1.1, 0); spikeGeo.userData.shared = true;
  S.frost = { name: 'Frost', cd: 7, cast() {
    const h = hero(); let n = 0;
    groundFx('p_runes', h.x, h.z, 4, 13, 0x8fe0ff, 1.6, { spin: -1 }); shock(h.x, h.z, 7, 0xbfefff, 0.5);
    for (let ring = 0; ring < 3; ring++) {
      const rad = 2 + ring * 2.2, cnt = PHONE ? 8 + ring * 4 : 10 + ring * 6;
      after(ring * 0.09, () => {
        for (let i = 0; i < cnt; i++) {
          const a = i / cnt * TAU + R(-0.1, 0.1), x = h.x + Math.cos(a) * rad, z = h.z + Math.sin(a) * rad;
          const sp = new THREE.Mesh(spikeGeo, iceMat); sp.position.set(x, 0, z); sp.rotation.set(R(-0.35, 0.35), R(0, TAU), R(-0.35, 0.35)); const sc = R(0.7, 1.3);
          addFx(sp, 1.1, (o, p) => {
            o.scale.set(sc, sc * Math.min(1, p / 0.1) * (p > 0.75 ? 1 - (p - 0.75) * 4 : 1), sc);
            if (p > 0.75 && !o.userData.shattered) { o.userData.shattered = true; burst('p_shard', x, 1, z, 2, 0xdff6ff, 5, 0.5, 0.5); }
          });
        }
      });
    }
    for (const m of near(h.x, h.z, 7.5)) { if (hurt(m, R(50, 70), 1)) n++; else { m.frozen = 2; tint(m, 0x3aa0ff, 2); } }
    burst('p_shard', h.x, 1, h.z, 16, 0xbfefff, 9, 0.6, 0.7);
    juice(0.08, 0.3, 140, n);
  } };

  const tornadoMat = () => new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, color: { value: new THREE.Color(0x8fd8b0) }, alpha: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vUv; uniform float t; uniform vec3 color; uniform float alpha; void main(){ float s = fract(vUv.x * 5.0 + vUv.y * 1.6 - t * 2.5); float band = smoothstep(0.0, 0.35, s) * (1.0 - smoothstep(0.35, 0.9, s)); float fade = smoothstep(0.0, 0.15, vUv.y) * (1.0 - smoothstep(0.7, 1.0, vUv.y)); gl_FragColor = vec4(color * band * fade * alpha, 1.0); }',
  });
  S.tornado = { name: 'Tornado', cd: 10, cast() {
    const h = hero(), dir = h.face, vx = Math.cos(dir) * 5, vz = Math.sin(dir) * 5, g = new THREE.Group();
    const layers = [[0.35, 1.9, 4.2, 1], [0.2, 1.2, 3.6, -1.6]].map(([rb, rt, ht, spin]) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, ht, 24, 1, true).translate(0, ht / 2, 0), tornadoMat()); m.userData.spin = spin; g.add(m); return m;
    });
    g.position.set(h.x + vx * 0.3, 0, h.z + vz * 0.3); let tick = 0;
    addFx(g, 3, (o, p, dt) => {
      o.position.x += vx * dt; o.position.z += vz * dt;
      for (const l of layers) { l.rotation.y += l.userData.spin * 8 * dt; l.material.uniforms.t.value += dt; l.material.uniforms.alpha.value = 0.6 * Math.min(1, p * 8) * (1 - Math.max(0, (p - 0.8) * 5)); }
      if (Math.random() < 0.5) burst('smoke_04', o.position.x + R(-1, 1), 0.3, o.position.z + R(-1, 1), 1, 0x9a8a6a, 2, 1.4, 0.7);
      for (const m of near(o.position.x, o.position.z, 4.5)) { if (m.still) continue; const dx = o.position.x - m.x, dz = o.position.z - m.z, d = Math.hypot(dx, dz) || 1; m.x += dx / d * 4 * dt + -dz / d * 3 * dt; m.z += dz / d * 4 * dt + dx / d * 3 * dt; }
      if ((tick -= dt) <= 0) { tick = 0.2; for (const m of near(o.position.x, o.position.z, 2.6)) hurt(m, R(22, 28), 0); }
    });
  } };

  S.judgment = { name: 'Judgment', cd: 9, cast() {
    const h = hero(), targets = alive().filter(m => d2h(m) < 13).sort(() => Math.random() - 0.5).slice(0, PHONE ? 8 : 12); let n = 0;
    groundFx('p_runes', h.x, h.z, 3, 5, 0xffe08a, 1.4, { spin: 2 });
    targets.forEach((m, i) => {
      const x = m.x, z = m.z;
      groundFx('p_runes', x, z, 2.6, 3.2, 0xffd060, 0.7 + i * 0.07, { spin: 3 });
      after(0.45 + i * 0.07, () => {
        const p = sprite(tex.p_streak, 0xfff2c0); p.material.rotation = Math.PI / 2; p.position.set(x, 6, z); p.scale.set(13, 2.4, 1);
        addFx(p, 0.45, (o, q) => { o.scale.set(13, 2.4 * (1 - q), 1); o.material.opacity = 1 - q; });
        spriteFx('flare_01', x, 0.6, z, 4, 4, 0xffffff, 0.3, { grow: 1.8 }); shock(x, z, 2, 0xffe08a, 0.4); burst('star_06', x, 0.5, z, 5, 0xfff2b0, 5, 0.5, 0.6);
        if (hurt(m, R(150, 200), 2)) n++;
        if (i === targets.length - 1) juice(0.06, 0.3, 160, n);
      });
    });
  } };

  const spikeDark = new THREE.MeshBasicMaterial({ color: 0x1c0a2a }); spikeDark.userData.shared = true;
  S.void = { name: 'Void', cd: 9, cast() {
    const h = hero(); let n = 0;
    const crack = new THREE.Mesh(flatGeo, new THREE.MeshBasicMaterial({ map: tex.p_crack, transparent: true, depthWrite: false })); crack.position.set(h.x, 0.04, h.z); crack.rotation.y = R(0, TAU);
    addFx(crack, 2.2, (o, p) => { const s = 3 + 13 * Math.min(1, p * 4); o.scale.set(s, 1, s); o.material.opacity = p > 0.7 ? (1 - p) / 0.3 : 1; });
    groundFx('p_ring', h.x, h.z, 2, 16, 0x9a40ff, 0.7);
    for (let i = 0; i < (PHONE ? 16 : 24); i++) {
      const a = R(0, TAU), r = R(1.5, 7.5), x = h.x + Math.cos(a) * r, z = h.z + Math.sin(a) * r;
      after(0.1 + r * 0.04, () => {
        const sp = new THREE.Mesh(spikeGeo, spikeDark); sp.position.set(x, 0, z); sp.rotation.set(R(-0.4, 0.4), 0, R(-0.4, 0.4)); const sc = R(0.8, 1.6);
        addFx(sp, 0.9, (o, p) => { o.scale.set(sc, sc * (p < 0.12 ? p / 0.12 : p > 0.7 ? (1 - p) / 0.3 : 1), sc); });
        trail(x, 2.2 * sc, z, 0xb050ff, 1.4, 0.5); burst('p_glow', x, 0.5, z, 3, 0x9a40ff, 3, 0.5, 0.9);
        for (const m of near(x, z, 1.6)) if (hurt(m, R(80, 100), 1)) n++;
      });
    }
    after(0.6, () => juice(0.06, 0.35, 0, n));
  } };

  S.blades = { name: 'Blades', cd: 8, cast() {
    const h = hero(), g = new THREE.Group(), count = 8, blades = [];
    for (let i = 0; i < count; i++) { const b = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.55).rotateX(-Math.PI / 2), glow(tex.p_streak, i % 2 ? 0xffe08a : 0xffffff)); g.add(b); blades.push(b); }
    let tick = 0, ang = 0;
    addFx(g, 1.8, (o, p, dt) => {
      o.position.set(hero().x, 1, hero().z); ang += dt * 9; const rad = 1.4 + 5 * Math.sin(Math.min(1, p * 1.4) * Math.PI / 2);
      blades.forEach((b, i) => { const a = ang + i / count * TAU; b.position.set(Math.cos(a) * rad, Math.sin(a * 2) * 0.15, Math.sin(a) * rad); b.rotation.y = -a - Math.PI / 2; b.material.opacity = 1 - Math.max(0, (p - 0.8) * 5); if (Math.random() < 0.3) trail(o.position.x + b.position.x, 1, o.position.z + b.position.z, 0xffc860, 0.8, 0.2); });
      if ((tick -= dt) <= 0) { tick = 0.15; for (const m of near(o.position.x, o.position.z, rad + 1)) if (Math.hypot(m.x - o.position.x, m.z - o.position.z) > rad - 1.2) { hurt(m, R(24, 30), 0); burst('spark_04', m.x, 0.9, m.z, 2, 0xffe0a0, 4, 0.4, 0.3); } }
    });
    juice(0.03, 0.15, 0, 0);
  } };

  S.breath = { name: 'Breath', cd: 7, cast() {
    const h = hero(), t = nearest(12); if (t) h.face = Math.atan2(t.z - h.z, t.x - h.x);
    const dir = h.face; let tick = 0;
    addFx(new THREE.Group(), 1.0, (o, p, dt) => {
      const hx = hero().x, hz = hero().z;
      for (let i = 0; i < (PHONE ? 3 : 5); i++) {
        const a = dir + R(-0.4, 0.4), sp = R(10, 15), s = sprite(tex.p_glow, [0xc86a18, 0xb04010, 0xd89030][i % 3]); s.position.set(hx + Math.cos(dir) * 0.8, 1, hz + Math.sin(dir) * 0.8); s.scale.set(0.6, 0.6, 1);
        addFx(s, 0.6, (q, pp, d) => { q.position.x += Math.cos(a) * sp * d; q.position.z += Math.sin(a) * sp * d; q.position.y += d * 0.8; const sc = 0.5 + pp * 2.4; q.scale.set(sc, sc, 1); q.material.opacity = (1 - pp) * 0.55; q.material.color.lerp(new THREE.Color(0x802010), d * 2); });
      }
      if ((tick -= dt) <= 0) { tick = 0.1; for (const m of alive()) { const dx = m.x - hx, dz = m.z - hz, d = Math.hypot(dx, dz); let da = Math.atan2(dz, dx) - dir; da = Math.atan2(Math.sin(da), Math.cos(da)); if (d < 9.5 && Math.abs(da) < 0.45) { hurt(m, R(14, 18), 0); tint(m, 0xff5020); } } }
      if (p > 0.9 && !o.userData.end) { o.userData.end = true; for (let k = 2; k < 9; k += 2) decal(hx + Math.cos(dir) * k, hz + Math.sin(dir) * k, 1.5 + k * 0.2); }
    });
    juice(0.02, 0.2, 0, 0);
  } };

  S.quake = { name: 'Quake', cd: 10, cast() {
    const h = hero(), rock = ctx.rockModels; let n = 0;
    for (let w = 0; w < 3; w++) after(w * 0.32, () => {
      const r = 4 + w * 3; shock(h.x, h.z, r, 0xc8a070, 0.55); groundFx('smoke_04', h.x, h.z, r, r * 2, 0x806040, 0.8);
      for (let i = 0; i < (PHONE ? 6 : 10); i++) {
        const a = R(0, TAU), rr = R(r * 0.4, r), x = h.x + Math.cos(a) * rr, z = h.z + Math.sin(a) * rr, src = rock[i % rock.length];
        const o = src.clone(); o.userData.keep = true; o.scale.setScalar(R(0.8, 1.6)); const v = new THREE.Vector3(R(-1.5, 1.5), R(6, 10), R(-1.5, 1.5)), spin = new THREE.Vector3(R(-6, 6), R(-6, 6), R(-6, 6)); o.position.set(x, 0, z);
        addFx(o, 1.4, (q, p, dt) => { v.y -= 22 * dt; q.position.addScaledVector(v, dt); if (q.position.y < 0) { q.position.y = 0; v.multiplyScalar(0.3); v.y = Math.abs(v.y); } q.rotation.x += spin.x * dt; q.rotation.z += spin.z * dt; if (p > 0.8) q.scale.multiplyScalar(0.9); });
        burst('smoke_04', x, 0.4, z, 1, 0x8a7050, 2, 1.6, 0.9);
      }
      for (const m of near(h.x, h.z, r)) if (hurt(m, R(55, 70), 1)) n++;
      juice(0.05, 0.6, 0, 0);
    });
    after(1, () => juice(0, 0, 0, n));
  } };

  S.arcane = { name: 'Arcane', cd: 8, cast() {
    const h = hero(), pool = alive().filter(m => d2h(m) < 13); if (!pool.length) return; let n = 0;
    for (let i = 0; i < (PHONE ? 12 : 18); i++) {
      const tgt = pool[i % pool.length], start = new THREE.Vector3(h.x, 1.4, h.z), mid = new THREE.Vector3(h.x + R(-4, 4), R(5, 8), h.z + R(-4, 4)), dur = R(0.5, 0.8);
      after(i * 0.04, () => {
        const orb = sprite(tex.p_core, 0xf0b0ff); orb.scale.set(0.9, 0.9, 1);
        addFx(orb, dur, (o, p) => {
          const end = new THREE.Vector3(tgt.x, 0.9, tgt.z), a = start.clone().lerp(mid, p), b = mid.clone().lerp(end, p); o.position.copy(a.lerp(b, p));
          trail(o.position.x, o.position.y, o.position.z, 0xb050ff, 0.7, 0.3);
          if (p >= 1 && !o.userData.hit) { o.userData.hit = true; spriteFx('flare_01', end.x, end.y, end.z, 2.5, 2.5, 0xff90ff, 0.25, { grow: 1.6 }); burst('p_glow', end.x, end.y, end.z, 4, 0xd070ff, 4, 0.4, 0.35); if (hurt(tgt, R(60, 80), 1)) n++; }
        });
      });
    }
    after(1.3, () => juice(0.04, 0.2, 0, n));
  } };

  S.hole = { name: 'Black hole', cd: 12, cast() {
    const c = densest(11, 5), g = new THREE.Group(); let n = 0;
    const core = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: 0x000000 })); core.position.y = 1.6; g.add(core);
    const disc1 = new THREE.Mesh(flatGeo, glow(tex.p_ring, 0xff8a30)), disc2 = new THREE.Mesh(flatGeo, glow(tex.p_runes, 0x9a50ff));
    disc1.position.y = 1.6; disc1.rotation.x = 0.35; disc2.position.y = 0.05; g.add(disc1, disc2); g.position.set(c.x, 0, c.z);
    const halo = sprite(tex.p_glow, 0x8040ff); halo.position.y = 1.6; g.add(halo);
    addFx(g, 2, (o, p, dt) => {
      const grow = Math.min(1, p * 5), s = 1.2 * grow * (p > 0.85 ? 1 - (p - 0.85) * 6 : 1);
      core.scale.setScalar(Math.max(0.01, s * 0.75)); disc1.scale.set(6 * grow, 1, 6 * grow); disc1.rotation.y += 5 * dt; disc2.scale.set(12 * grow, 1, 12 * grow); disc2.rotation.y -= 2 * dt; halo.scale.setScalar(5 * grow);
      if (Math.random() < 0.8) { const a = R(0, TAU), r = 7, s2 = sprite(tex.p_glow, 0xc080ff), sx = c.x + Math.cos(a) * r, sz = c.z + Math.sin(a) * r; s2.scale.set(0.5, 0.5, 1); addFx(s2, 0.5, (q, pp) => { q.position.set(sx + (c.x - sx) * pp, 0.3 + 1.3 * pp, sz + (c.z - sz) * pp); q.material.opacity = pp; }); }
      for (const m of near(c.x, c.z, 9)) { if (m.still) continue; const dx = c.x - m.x, dz = c.z - m.z, d = Math.hypot(dx, dz) || 1; if (d > 0.8) { m.x += dx / d * 5 * dt; m.z += dz / d * 5 * dt; } }
      if (p > 0.92 && !o.userData.boom) {
        o.userData.boom = true;
        shock(c.x, c.z, 7, 0xd0a0ff, 0.6); shock(c.x, c.z, 4, 0xffffff, 0.4); spriteFx('flare_01', c.x, 1.5, c.z, 9, 9, 0xe0c0ff, 0.5, { grow: 2 }); burst('p_glow', c.x, 1.5, c.z, 30, 0xb070ff, 14, 0.8, 0.7);
        for (const m of near(c.x, c.z, 5)) if (hurt(m, R(250, 300), 2)) n++;
        juice(0.14, 0.8, 260, n);
      }
    });
  } };

  S.poison = { name: 'Poison', cd: 9, cast() {
    const c = densest(10), puffs = []; let tick = 0;
    groundFx('p_runes', c.x, c.z, 7, 8, 0x60ff60, 4, { spin: 0.4, fadeIn: 0.05 });
    const g = new THREE.Group(); g.position.set(c.x, 0, c.z);
    for (let i = 0; i < (PHONE ? 12 : 18); i++) {
      const s = sprite(tex.p_smoke, i % 3 ? 0xe0ff70 : 0xb070e0, THREE.NormalBlending); const a = R(0, TAU), r = R(0, 4); s.position.set(Math.cos(a) * r, R(0.6, 2), Math.sin(a) * r);
      s.userData = { base: R(2.5, 4.5), ph: R(0, TAU), drift: new THREE.Vector2(R(-0.3, 0.3), R(-0.3, 0.3)) }; g.add(s); puffs.push(s);
    }
    addFx(g, 4, (o, p, dt) => {
      const fade = Math.min(1, p * 6) * (p > 0.8 ? (1 - p) * 5 : 1);
      for (const s of puffs) { const u = s.userData; u.ph += dt * 2; const sc = u.base * (1 + Math.sin(u.ph) * 0.12); s.scale.set(sc, sc, 1); s.position.x += u.drift.x * dt; s.position.z += u.drift.y * dt; s.material.opacity = 0.9 * fade; }
      if (Math.random() < 0.6) { const a = R(0, TAU), r = R(0, 4); burst('p_core', c.x + Math.cos(a) * r, 0.3, c.z + Math.sin(a) * r, 1, 0xb0ff80, 1.5, 0.35, 0.9); }
      if ((tick -= dt) <= 0) { tick = 0.25; for (const m of near(c.x, c.z, 4.5)) { hurt(m, R(10, 14), 0); tint(m, 0x40ff40); } }
    });
  } };

  return S;
}
