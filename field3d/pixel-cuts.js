// Omniblade's ten cuts as pixel effects: the approved clip concepts/fx-rework.mp4 (tools/fx/pixel_fx.py) moved into shaders. Looks only, like omni-cuts.js, which lends its darkness, its order of strength and its sword moves.
// Every cut is painted into a small picture, one dot of it as big as one dot of the hero's sprite, in two layers: b behind him and the monsters, f in front of them. The pictures' blurred copies are the glow.
// Places are the clip's: 480 x 300 dots, y down, the target's middle at (207, 143). G is the ground under the target, and flatness follows the camera's height.
import * as THREE from 'three';

const TX = 207, TY = 143, PI = Math.PI, STEP = 30, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const COLOURS = ['4a0a3a b0164f ff3d6e ffa3b8 ffffff', '18205c 2b55cc 4fb0ff baf0ff ffffff', '5a1020 c22c18 ff701c ffc940 fffbe0', '2a1470 6a35e8 35c8ff b4fff2 ffffff', '4a1450 b03a5a ff9a24 ffdc60 fffdea', '0a4048 0f8a78 38dca0 b4ffd4 ffffff', '54201c c05a18 ffab2e ffe68a ffffff', '24104e 6428c8 b06aff ffd890 fffbec', '200810 8c0c22 f02440 ffe4e4 ffffff', '50505a 8c8c96 c8c8d0 f0f0f4 ffffff', '3a2a34 5c444c 86706c b0a092 d8cdb8'];
const [ROSE, MOON, FIRE, VOLT, GOLD, JADE, AMBER, NIGHT, BLOOD] = COLOURS.keys(), NAMES = ['ROSE', 'MOON', 'FIRE', 'VOLT', 'GOLD', 'JADE', 'AMBER', 'NIGHT', 'BLOOD', 'BONE', 'SMOKE'];
const RAMP = `const vec3 RAMP[${COLOURS.length * 5}] = vec3[](${COLOURS.flatMap(c => c.split(' ')).map(h => `vec3(${[0, 2, 4].map(i => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(4))})`)});\n`;

// The painter's tools. An amount from 0 to 1 becomes one of five colours, so everything looks drawn.
const TOOLS = `precision highp float; layout(location = 0) out vec4 oB; layout(location = 1) out vec4 oF;
${RAMP}${NAMES.map((n, i) => `const int ${n} = ${i};`).join(' ')}
const float PI = 3.14159265, TX = ${TX}.0, TY = ${TY}.0; uniform sampler2D grain; uniform vec2 o, hero; uniform float t, v, sc, G, flat_, seed; float X, Y; vec4 b = vec4(0.0), f = vec4(0.0);
float cl(float x){ return clamp(x, 0.0, 1.0); } float seg(float x, float a, float c){ return cl((x - a) / (c - a)); } float out3(float p){ return 1.0 - pow(1.0 - cl(p), 3.0); }
float nN(float x, float y){ return textureLod(grain, (floor(vec2(x + seed, y)) + 0.5) / 256.0, 0.0).r; } float nF(float x, float y){ return textureLod(grain, (floor(vec2(x + seed, y)) + 0.5) / 256.0, 0.0).g; }
void paint(inout vec4 c, float I, int r, float a){ int n = int(I >= 0.14) + int(I >= 0.32) + int(I >= 0.52) + int(I >= 0.72) + int(I >= 0.9); if (n > 0) c = c * (1.0 - a) + vec4(RAMP[r * 5 + n - 1], 1.0) * a; }
void paint(inout vec4 c, float I, int r){ paint(c, I, r, 1.0); }
float disc(float x, float y, float r){ return length(vec2(X - x, Y - y)) / r; }
float ring(float y, float r, float w){ return cl(1.0 - abs(length(vec2(X - TX, (Y - y) / flat_)) - r) / max(w, 0.5)) * step(0.05, w); }
float torn(float I, float h, float u, float gone){ return gone > 0.0 ? I * step(gone * 1.05, h * 0.55 + 0.45 * u + 0.02) : I; }
float stroke(float x0, float y0, float x1, float y1, float w, float head, float gone, float bend){
  vec2 d = vec2(x1 - x0, y1 - y0); float L = length(d); d /= L; float u = ((X - x0) * d.x + (Y - y0) * d.y) / L, q = (Y - y0) * d.x - (X - x0) * d.y - bend * L * 4.0 * u * (1.0 - u);
  if (u < 0.0 || u > head) return 0.0; float wd = w * sqrt(cl(u < 0.5 ? u * 2.0 : 2.0 - u * 2.0)); if (wd < 0.4) return 0.0;
  float h = nN(u * 40.0, q * 3.1 + 40.0); return torn(cl(1.25 - abs(q) / wd + (h - 0.5) * 0.5), h, u, gone); }
float crescent(float x, float y, float rx, float ry, float rot, float a0, float a1, float w, float head, float gone){
  float c = cos(rot), s = sin(rot); vec2 p = vec2((X - x) * c + (Y - y) * s, (Y - y) * c - (X - x) * s) / vec2(rx, ry); float q = length(p), an = mod((atan(p.y, p.x) - a0) * sign(a1 - a0), 2.0 * PI) / abs(a1 - a0);
  if (an > min(head, 1.0)) return 0.0; float k = sin(PI * pow(an, 0.8)); if (k < 0.04) return 0.0; float d = (1.0 - q) / (w * k + 0.001); if (d < -0.06 || d > 1.0) return 0.0;
  float h = nF(an * 26.0, q * 230.0); return torn(cl(1.12 - d * 0.95 + (h - 0.5) * cl(d * 2.0)), h, an, gone); }
void star(float x, float y, float r, int c, float k){ if (k <= 0.0) return; r *= k; float dx = abs(X - x) / r, dy = abs(Y - y) / r, e = pow(dx, 0.4) + pow(dy, 0.4), g = pow(abs(X - x + Y - y) / (r * 0.62), 0.4) + pow(abs(X - x - Y + y) / (r * 0.62), 0.4);
  paint(f, max(cl(1.0 - (e - 0.92) * 3.2) * step(e, 1.2), cl(1.0 - (g - 0.86) * 3.4) * step(g, 1.1)), c); }
void glyph(vec2 at, float r, float tt, int c, float k){ if (k <= 0.0) return; vec2 p = vec2(X - at.x, (Y - at.y) / flat_); float d = length(p), a = atan(p.y, p.x) + tt * 2.5, e = r * out3(k);
  float I = cl(1.0 - abs(d - e) / 2.2) * 0.8 + cl(1.0 - abs(d - e * 0.72) / 1.8) * 0.6 * step(mod(a * 12.0 / PI, 2.0), 1.3); if (d < e * 0.72 && d > e * 0.3) I += cl(1.0 - abs(abs(mod(a, PI / 3.0) - PI / 6.0) * d - e * 0.12) / 2.0) * 0.6; paint(b, cl(I), c); }
`;
const END = '\nvoid main(){ vec2 p = (floor(gl_FragCoord.xy) - o) / sc; X = TX + p.x; Y = TY - p.y; draw(); oB = b; oF = f; }';

// One entry a cut. hit: the blow in the clip's seconds, len: seconds after it, box: the part of the picture used, min: smallest size, fast: how much quicker than the clip the end goes, many: copies at once
// bits: layer (0 b, 1 f), how many, x, y, start after the blow, life, speed, colour, size, fall, from angle, to angle, flatness, streak
const UPW = [PI, 2 * PI], ALL = [0, 2 * PI];
const CUT = {
  Q: { hit: 0, len: 0.28, box: [90, 60, 330, 230], min: 0.6, many: 3, bits: () => [[1, 7, TX, 150, 0, 0.3, 260, JADE, 2, 30, ...ALL, 1, 2]], draw: `
    float m = seed > 128.0 ? 1.0 : -1.0, dy = mod(seed * 7.0, 40.0) - 20.0; paint(f, stroke(TX + m * 82.0, 118.0 + dy, TX - m * 78.0, 164.0 + dy * 0.6, 7.0, seg(v, 0.0, 0.05), seg(v, 0.07, 0.23), 0.07 * m), JADE);` },
  W: { hit: 0.34, len: 0.8, box: [50, 20, 380, 290], min: 0.6, fast: 1.4, bits: () => [[1, 46, TX, TY, 0.1, 0.75, 420, ROSE, 4, 40, ...ALL, 1, 3], [1, 26, TX, TY - 20, 0.1, 1.1, 170, ROSE, 4, 60, ...ALL, 1, 0]], draw: `
    glyph(hero, 34.0, t, ROSE, seg(t, 0.0, 0.16) * step(t, 0.5)); float g = seg(v, 0.22, 0.62);
    if (v > -0.06) paint(f, stroke(300.0, 78.0, 96.0, 214.0, 17.0, seg(v, -0.06, 0.02), g, 0.05), ROSE);
    if (v > 0.05) { paint(f, stroke(112.0, 80.0, 306.0, 212.0, 17.0, seg(v, 0.05, 0.12), seg(v, 0.3, 0.7), -0.05), ROSE); star(TX, TY, 95.0, ROSE, 1.0 - seg(v, 0.12, 0.36)); }
    if (v > 0.1) paint(b, ring(G, 40.0 + 95.0 * out3((v - 0.1) / 0.4), 7.0 * (1.0 - seg(v, 0.1, 0.5))), ROSE);` },
  E: { hit: 0.34, len: 0.9, box: [20, 20, 400, 300], min: 0.6, fast: 1.4, bits: () => [0, 1, 2].map(i => [1, 22, TX - 70, 114 + i * 34, i * 0.1, 0.8, 380, JADE, 3, 10, PI * 0.75, PI * 1.35, 1, 4]), draw: `
    glyph(hero, 34.0, t, JADE, seg(t, 0.0, 0.16) * step(t, 0.5));
    for (int i = 0; i < 3; i++) { float n = float(i), s = v - n * 0.1; if (s > -0.05) paint(f, crescent(TX + 6.0, 66.0 + n * 34.0, 128.0 - n * 6.0, 58.0, -0.22, 0.1, PI - 0.1, 0.42, seg(s, -0.05, 0.04), seg(s, 0.24, 0.6)), JADE); }
    if (v > 0.2) { star(TX - 30.0, 150.0, 74.0, JADE, 1.0 - seg(v, 0.22, 0.42)); float w = v - 0.2, q = out3(w / 0.5); for (int i = 0; i < 3; i++) { float n = float(i), a = w * 9.0 + n * 2.1, r = 70.0 + n * 26.0 + 60.0 * q; paint(b, crescent(TX, G - n * 5.0, r, r * flat_, 0.0, a, a + 2.6, 0.16, 1.0, seg(w, 0.2, 0.7)), JADE); } }` },
  R: { hit: 0.56, len: 1, box: [0, -40, 420, 300], min: 0.7, fast: 1.3, bits: G => [[1, 60, TX, G - 6, 0, 1, 430, MOON, 4, 30, ...UPW, 1, 3], [1, 40, TX, 108, 0.3, 1.2, 120, MOON, 3, 45, ...ALL, 1, 0]], draw: `
    float up = out3(t / 0.4), mx = TX + 4.0, my = 150.0 - 62.0 * up, r = 72.0, gone = seg(v, 0.3, 0.95), sl = v > 0.06 ? 20.0 * out3((v - 0.06) / 0.7) : 0.0;
    for (int i = 0; i < 2; i++) { float side = float(i) * 2.0 - 1.0, x = mx + side * sl * 0.5, y = my + side * sl * 0.9; if (v <= 0.06 && side < 0.0) continue; if (disc(x, y, r) >= 1.0 || v > 0.06 && ((Y - y) + (X - x) * 0.35) * side <= 0.0) continue;
      float I = 0.95 - 0.2 * step(0.74, nN((X - x) * 0.9 + 90.0, (Y - y) * 0.9 + 90.0)) - 0.2 * step(1.0, disc(x - 13.0, y - 10.0, r * 1.02)) - 0.24 * step(1.0, disc(x - 20.0, y - 16.0, r * 1.12)); if (gone > 0.0) I *= step(gone, nF(X * 1.5, Y * 1.5 + 30.0 * gone)); paint(b, I, MOON); }
    glyph(hero, 38.0, t, MOON, seg(t, 0.0, 0.16) * step(v, 0.1));
    if (v > -0.08) paint(f, crescent(TX, 108.0, 176.0, 104.0, -0.12, -0.25, PI + 0.3, 0.5, seg(v, -0.08, 0.06), seg(v, 0.24, 0.72)), MOON);
    if (v > -0.02) paint(f, crescent(TX, 104.0, 194.0, 120.0, -0.12, -0.1, PI + 0.1, 0.07, seg(v, -0.02, 0.12), seg(v, 0.16, 0.5)), MOON);
    if (v > 0.02) { star(232.0, 196.0, 80.0, MOON, 1.0 - seg(v, 0.02, 0.28)); paint(b, ring(G + 4.0, 60.0 + 120.0 * out3(v / 0.5), 9.0 * (1.0 - seg(v, 0.0, 0.5))), MOON); }` },
  T: { hit: 0.5, len: 0.9, box: [-10, 40, 430, 330], min: 0.7, fast: 1.3, bits: G => [[1, 80, TX, G - 8, 0, 0.9, 520, AMBER, 4, 20, ...ALL, 0.5, 4]], draw: `
    glyph(vec2(TX, G), 118.0, t, AMBER, seg(t, 0.0, 0.22) * step(v, 0.14)); float s = v + 0.16, cy = G - 18.0;
    for (int i = 0; i < 2; i++) { float n = float(i), rx = 172.0 + 22.0 * n, q = s - 0.06 * n; if (q < -0.05) continue; float I = crescent(TX, cy, rx, rx * flat_ * 1.1, -0.06, 0.9, 0.9 + 2.0 * PI * 0.96, 0.34 - 0.26 * n, seg(q, -0.05, 0.3), seg(q, 0.34, 0.85)); if (Y > cy - (X - TX) * 0.06) paint(f, I, AMBER); else paint(b, I, AMBER); }
    if (v > 0.0) { star(TX - 6.0, 150.0, 100.0, AMBER, 1.0 - seg(v, 0.02, 0.3)); paint(b, ring(G - 4.0, 60.0 + 160.0 * out3(v / 0.5), 10.0 * (1.0 - seg(v, 0.0, 0.55))), AMBER); }` },
  F: { hit: 0.5, len: 1.35, box: [-20, -230, 480, 330], min: 0.7, fast: 1.2, bits: G => [[1, 70, TX - 11, G - 10, 0, 1.1, 560, FIRE, 5, 190, PI * 1.08, PI * 1.92, 1, 3], [1, 44, TX - 11, G - 30, 0.2, 1.1, 150, FIRE, 3, -34, ...ALL, 1, 0]], draw: `
    float gx = TX - 11.0, gy = G; glyph(vec2(gx, gy), 66.0, -t, FIRE, seg(t, 0.0, 0.22) * step(v, 0.05)); float p = pow(seg(v, -0.24, 0.0), 1.4);
    if (v < 0.02 && p > 0.0) { float hx = 470.0 + (gx - 470.0) * p, hy = -190.0 + (gy + 170.0) * p, u = (X - hx) * 0.583 - (Y - hy) * 0.812, w = abs((X - hx) * 0.812 + (Y - hy) * 0.583), n = nN(u * 0.8 - t * 700.0, w * 2.2), wd = u < 0.0 ? 26.0 * sqrt(cl(1.0 + u / 26.0)) : 27.0 * pow(cl(1.0 - u / 250.0), 0.7);
      if (wd > 0.5) paint(f, cl(1.35 - w / wd * 0.95 - cl(u / 330.0) - (n - 0.35) * 0.9 * cl(u / 40.0)), FIRE); }
    if (v >= 0.0) { float q = out3(v / 0.32), fade = seg(v, 0.16, 0.66), ax = (X - gx) / (62.0 + 96.0 * q), d = length(vec2(ax, (Y - gy + 6.0) / (36.0 + 104.0 * q))), n = nN(X * 0.42, Y * 0.42 + v * 60.0) * 0.65 + nN(X * 0.95 + 50.0, Y * 0.95 + v * 120.0) * 0.35;
      if (d < 1.05 && Y < gy + 26.0 * sqrt(cl(1.0 - ax * ax))) paint(f, cl(1.62 - d - n * 0.95 - fade * 1.3), FIRE);
      vec2 e = vec2(X - gx, (Y - gy) / flat_); float c = atan(e.y, e.x), rr = length(e), ray = nF(c * 7.0 + 60.0, rr * 0.12 + 9.0); if (rr < 78.0 * q) paint(b, 0.2 * (1.0 - seg(v, 0.95, 1.3)), SMOKE, 0.55);
      if (rr < 128.0 * out3(v / 0.15) * (0.6 + 0.5 * ray)) paint(b, cl(1.2 - abs(mod(c * 9.0 / (2.0 * PI) + (nN(rr * 0.5, c * 3.0 + 30.0) - 0.5) * 0.5, 1.0) - 0.5) * rr / 4.2) * (1.0 - seg(v, 0.5, 1.3)), FIRE); paint(b, ring(gy, 50.0 + 165.0 * out3(v / 0.5), 12.0 * (1.0 - seg(v, 0.0, 0.5))), FIRE); }` },
  D: { hit: 1.06, len: 0.95, box: [-40, -30, 460, 330], min: 0.8, fast: 1.1, bits: () => [[1, 90, TX, TY, 0, 1, 620, VOLT, 4, 20, ...ALL, 1, 5], [1, 36, TX, TY, 0.1, 0.9, 200, VOLT, 3, -20, ...ALL, 1, 0]], draw: `
    glyph(vec2(TX, G - 4.0), 104.0, t, VOLT, seg(t, 0.05, 0.3) * step(v, 0.05)); float gy = G - 8.0;
    for (int i = 0; i < 8; i++) { float n = float(i), s = t - 0.3 - n * 0.085, a = mod(n * 3.0, 8.0) * PI / 4.0 + 0.35, dx = 165.0 * cos(a), dy = 132.0 * flat_ * sin(a); if (s >= 0.03) paint(f, stroke(TX + dx, gy - 44.0 + dy, TX - dx, gy - 44.0 - dy, v > -0.02 && v < 0.12 ? 15.0 : 7.0, seg(s, 0.03, 0.08), seg(v, 0.08, 0.45), mod(n, 2.0) * -0.04 + 0.02), VOLT); }
    if (v > -0.03) { star(TX, TY, 165.0, VOLT, 1.0 - seg(v, 0.02, 0.4)); paint(b, ring(G, 50.0 + 180.0 * out3(v / 0.5), 12.0 * (1.0 - seg(v, 0.0, 0.55))), VOLT); }` },
  SQ: { hit: 0.95, len: 1.25, box: [-900, -700, 1300, 900], min: 1, bits: () => [[1, 100, TX, 170, 0, 1.2, 640, NIGHT, 4, 30, ...ALL, 1, 5], [1, 50, TX, 120, 0.1, 1.15, 300, GOLD, 3, 60, ...ALL, 1, 0]], draw: `
    float live = dark * seg(t, 0.15, 0.4) * (1.0 - seg(v, 0.4, 0.9)); vec2 c = floor(vec2(X, Y) / 46.0), h = vec2(nF(c.x * 7.0 + 3.0, c.y * 13.0), nF(c.x * 11.0, c.y * 5.0 + 90.0)), at = abs(floor(vec2(X, Y) - c * 46.0 - 5.0 - h * 34.0)); float p = nF(c.x * 3.0 + 40.0, c.y * 17.0), tw = live * (0.5 + 0.5 * sin(t * 9.0 + p * 40.0));
    if (tw > 0.3 && (max(at.x, at.y) < (p > 0.7 ? 2.0 : 1.0) || p > 0.85 && tw > 0.6 && min(at.x, at.y) < 1.0 && max(at.x, at.y) < 5.0)) paint(b, p > 0.4 ? 1.0 : 0.8, NIGHT);
    glyph(hero, 46.0, t, NIGHT, seg(t, 0.2, 0.5) * step(v, 0.05)); star(hero.x - 26.0, hero.y - 34.0, 52.0, NIGHT, seg(t, 0.55, 0.7) * (1.0 - seg(t, 0.78, 0.9)));
    if (v > -0.07) paint(f, crescent(TX, 66.0, 262.0, 178.0, -0.1, -0.3, PI + 0.35, 0.48, seg(v, -0.07, 0.08), seg(v, 0.34, 0.95)), NIGHT);
    if (v > 0.0) { paint(f, crescent(TX, 60.0, 284.0, 196.0, -0.1, -0.1, PI + 0.1, 0.05, seg(v, 0.0, 0.14), seg(v, 0.25, 0.7)), GOLD); star(TX, 160.0, 150.0, NIGHT, 1.0 - seg(v, 0.04, 0.4)); paint(b, ring(G, 60.0 + 210.0 * out3(v / 0.6), 13.0 * (1.0 - seg(v, 0.0, 0.65))), NIGHT); }` },
  SW: { hit: 0.85, len: 1, box: [-900, -700, 1300, 900], min: 1, bits: () => [[1, 110, TX, 146, 0.03, 1, 760, BLOOD, 4, 60, -0.55, 0.3, 1, 6], [1, 60, TX, 146, 0.03, 0.9, 560, BLOOD, 4, 60, PI - 0.5, PI + 0.3, 1, 6]], draw: `
    glyph(hero, 40.0, t, BLOOD, seg(t, 0.05, 0.3) * step(v, 0.0)); if (v > -0.2 && v < 0.0) paint(f, stroke(-600.0, 290.0, 1014.0, -4.0, 3.0, seg(v, -0.2, -0.06), 0.0, 0.0), BLOOD);
    if (v >= 0.0) { float a = atan(Y - TY, X - TX), d = length(vec2(X - TX, Y - TY)); if (v < 0.42) paint(b, dark * cl((nF(a * 34.0 + 110.0, floor(t * 15.0) * 17.0) - 0.7) * 4.0) * cl((d - 120.0) / 60.0), BONE);
      paint(f, stroke(-600.0, 290.0, 1014.0, -4.0, 32.0, seg(v, 0.0, 0.04), seg(v, 0.36, 0.85), 0.0), BLOOD); paint(f, stroke(-560.0, 254.0, 980.0, -28.0, 4.0, seg(v, 0.03, 0.08), seg(v, 0.2, 0.5), 0.0), BLOOD); paint(f, stroke(-560.0, 316.0, 980.0, 34.0, 5.0, seg(v, 0.03, 0.08), seg(v, 0.2, 0.5), 0.0), BLOOD); }` },
  M: { hit: 1.35, len: 1.45, box: [-80, -420, 494, 370], min: 1, bits: G => [[0, 40, TX, G + 30, -1.05, 1.5, 260, GOLD, 3, -46, ...UPW, 0.1, 0], [1, 120, TX, G - 16, 0, 1.4, 760, GOLD, 5, 120, ...UPW, 1, 5], [1, 60, TX, G + 4, 0.2, 1.2, 420, GOLD, 3, -40, ...ALL, 0.4, 0]], draw: `
    float ey = 74.0, r = 50.0 * out3(seg(t, 0.1, 0.6)), an = atan(Y - ey, X - TX), d = length(vec2(X - TX, Y - ey)), live = seg(t, 0.3, 0.8) * (1.0 - seg(v, 0.1, 0.5));
    if (r > 1.0) { float reach = (30.0 + 42.0 * nN(an * 13.0 + 100.0, d * 0.25 - t * 55.0 + 20.0) + 26.0 * step(0.82, nF(an * 30.0 + 9.0, t * 9.0))) * live + 0.1; if (d > r - 2.0 && live > 0.0) paint(b, cl(1.15 - (d - r) / reach), GOLD); if (d < r - 1.0 && v < 0.3) b = vec4(0.063, 0.024, 0.1, 1.0); }
    glyph(vec2(TX, G - 4.0), 132.0, t * 0.6, GOLD, seg(t, 0.35, 0.8) * step(v, 0.1)); if (v > -0.32 && v < 0.0) paint(f, stroke(TX + 1.0, -420.0, TX, G + 260.0, 2.2, seg(v, -0.32, -0.2) * 0.72, 0.0, 0.0), GOLD);
    if (v >= -0.02) { float k = 1.0 - seg(v, 0.22, 0.7), n = nF(X * 3.0 + 20.0, Y * 0.5 - v * 900.0), wx = abs(X - TX) / (46.0 * out3((v + 0.04) / 0.1) * k + 0.01); if (k > 0.02 && Y < G + 10.0 * sqrt(cl(1.0 - wx * wx))) paint(f, cl(1.4 - wx - n * 0.55 * cl(wx * 1.6)), GOLD);
      for (int i = 0; i < 3; i++) { float j = float(i) * 0.09, sp = i == 0 ? 250.0 : i == 1 ? 190.0 : 120.0; if (v > j) paint(b, ring(G, 40.0 + sp * out3((v - j) / 0.6), 15.0 * (1.0 - seg(v, j, 0.7 + j))), GOLD); }
      float q = out3(v / 0.25); for (int i = 0; i < 2; i++) paint(f, crescent(TX, G, 150.0 * q + 1.0, 128.0 * q + 1.0, 0.0, -PI / 2.0, -PI / 2.0 + (i == 0 ? 1.75 : -1.75), 0.3, 1.0, seg(v, 0.2, 0.75)), GOLD); }` },
};

// The flying dots: every point works out its own way from its number. A streak is a chain of dots.
const BITS_V = `precision highp float; ${RAMP} uniform vec2 size, o, at, ang; uniform float sc, t, life, speed, big, grav, flat_, streak, seed; uniform int col; flat out vec3 c;
  float h(float n){ return fract(sin(n * 12.9898 + seed * 0.731) * 43758.5453); }
  void main(){ float chain = 1.0 + streak, n = floor(float(gl_VertexID) / chain), j = float(gl_VertexID) - n * chain, a = mix(ang.x, ang.y, h(n + 0.1)), p = t / (life * mix(0.5, 1.0, h(n + 0.5))), d = speed * mix(0.25, 1.0, h(n + 0.3)) * (1.0 - exp(-2.2 * t)) / 2.2;
    gl_PointSize = 1.0; gl_Position = vec4(3.0, 3.0, 0.0, 1.0); if (p < 0.0 || p >= 1.0 || j > floor(streak * (1.0 - p))) return;
    float s = max(1.0, floor(big * mix(0.5, 1.3, h(n + 0.7)) * (1.0 - p) * sc + 0.9)); vec2 way = vec2(cos(a), -sin(a) * flat_), q = floor((vec2(at.x + way.x * d, at.y + way.y * d - grav * t * t)) * sc - way * j * s + o); c = RAMP[col * 5 + min(4, int((1.0 - p) * 5.0))];
    gl_PointSize = s; gl_Position = vec4((q + s * 0.5) / size * 2.0 - 1.0, 0.0, 1.0); }`;
const BITS_F = 'precision highp float; layout(location = 0) out vec4 oB; layout(location = 1) out vec4 oF; flat in vec3 c; uniform float front; void main(){ oB = vec4(c, 1.0) * (1.0 - front); oF = vec4(c, 1.0) * front; }';
const SHOW_V = 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position.xy, 0.0, 1.0); }';
const SHOW_F = 'varying vec2 v; uniform sampler2D pic; void main(){ vec4 c = textureLod(pic, v, 0.0); vec3 g = textureLod(pic, v, 2.0).rgb * 0.2 + textureLod(pic, v, 3.0).rgb * 0.25 + textureLod(pic, v, 4.2).rgb * 0.3; vec2 e = smoothstep(vec2(0.0), vec2(0.06), v) * smoothstep(vec2(0.0), vec2(0.06), 1.0 - v); gl_FragColor = vec4(c.rgb + g * e.x * e.y * (1.0 - c.a * 0.8), c.a); }';
const GHOST_F = 'varying vec2 v; uniform sampler2D pic; uniform float k; void main(){ vec4 c = textureLod(pic, v, 0.0); if (c.a < 0.5) discard; gl_FragColor = vec4(mix(c.rgb, vec3(0.35, 0.84, 1.0), 0.75) * k, k); }';

// kit: what omni-cuts.js lends. renderer: paints the pictures. foes(): every monster on the field, so that the back layer stays behind them all
export function makePixelCuts({ renderer, camera, addFx, juice, hero, foes, kit: { stage, clear, claim, darken, stamp, only, LAYER, HERO, FOE, noise } }) {
  const plane = new THREE.PlaneGeometry(1, 1), full = new THREE.PlaneGeometry(2, 2), dots = new THREE.BufferGeometry(), eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), grain = noise(), rt = {}, v3 = new THREE.Vector3(), one = new THREE.Vector3(); plane.userData.shared = true;
  dots.setAttribute('position', new THREE.BufferAttribute(new Float32Array(840 * 3), 3));
  const u = o => Object.fromEntries(Object.entries(o).map(([k, value]) => [k, { value }])), show = (pic, front) => { const m = new THREE.ShaderMaterial({ uniforms: u({ pic, k: 1 }), vertexShader: SHOW_V, fragmentShader: SHOW_F, ...LAYER, ...(front ? only(HERO, 0) : only(HERO | FOE, 0)) }); m.userData.shared = true; return m; };
  // A set: one cut's picture, painter and sheets. Built once, used again and again.
  const build = c => {
    const pic = new THREE.WebGLRenderTarget(64, 64, { count: 2, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.NearestFilter }), sc = new THREE.Scene();
    const all = { grain, o: new THREE.Vector2(), hero: new THREE.Vector2(), t: 0, v: 0, sc: 1, G: 200, flat_: 0.42, seed: 0, dark: 0 }, paint = new THREE.Mesh(full, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u(all), vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: TOOLS + 'uniform float dark; void draw(){' + c.draw + '\n}' + END, blending: THREE.NoBlending, depthTest: false, depthWrite: false }));
    paint.frustumCulled = false; sc.add(paint);
    const bits = c.bits(200).map(() => { const g = dots.clone(), m = new THREE.Points(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u({ size: new THREE.Vector2(), o: all.o, at: new THREE.Vector2(), ang: new THREE.Vector2(), sc: 1, t: 0, life: 1, speed: 1, big: 1, grav: 0, flat_: 1, streak: 0, seed: 0, col: 0, front: 1 }), vertexShader: BITS_V, fragmentShader: BITS_F, ...LAYER })); m.frustumCulled = false; m.renderOrder = 1; sc.add(m); return m; });
    const sheet = i => { const m = new THREE.Mesh(plane, show(pic.textures[i], i)); m.renderOrder = i ? 22 : 12; m.frustumCulled = false; return m; };
    return { pic, sc, u: paint.material.uniforms, bits, back: sheet(0), front: sheet(1), k: -1 };
  };
  const setOf = id => { const list = rt[id] ||= Array.from({ length: CUT[id].many || 1 }, () => build(CUT[id])); return list.find(s => s.k < 0) || null; };
  let busy = null;   // the cut on show; a weaker one, or the same again, waits until its blow is over. He strikes ten times a second, and they would pile up

  // Starts a cut. at: real seconds until its blow; before it the clip's time is squeezed to fit. Returns its stage, or null if it has to wait
  function cast(id, rank, tg, at, { dark = 0 } = {}) {
    const c = CUT[id], h = hero(), art = h.art; if (!art || !clear(rank) || rank > 1 && busy && busy.k < busy.free && rank <= busy.rank) return null;
    const S = setOf(id); if (!S) return null;
    for (const m of foes()) if (!m.marked) { m.marked = true; stamp(m.obj, FOE); }
    const s = stage(tg, {}), px = art.px, right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion), sc = clamp(tg.h / (130 * px), c.min, 1.3), mid = s.mid.clone(), way = camera.getWorldDirection(new THREE.Vector3());
    const to = (x, y, z) => { v3.set(x, y, z).sub(mid); return [v3.dot(right) / px / sc, -v3.dot(up) / px / sc]; }, [hx, hy] = to(h.x, h.y || 0, h.z), flip = hx < 0 ? -1 : 1, G = TY + to(tg.x, 0, tg.z)[1];   // drawn with him on the right; turned over when he stands on the left
    // Only the part of the box that is on the screen, and a little more, is painted
    const deep = mid.clone().sub(camera.position).dot(way), tall = 2 * deep * Math.tan(camera.fov * PI / 360) / px, n = mid.clone().project(camera), wide = tall * camera.aspect, L = (n.x + 1) / 2 * wide + 60, Rr = (1 - n.x) / 2 * wide + 60, T = (1 - n.y) / 2 * tall + 60, B = (n.y + 1) / 2 * tall + 60, [x0, y0, x1, y1] = c.box;
    const l = Math.ceil(clamp((TX - x0) * sc, 32, flip > 0 ? L : Rr)), r = Math.ceil(clamp((x1 - TX) * sc, 32, flip > 0 ? Rr : L)), a = Math.ceil(clamp((TY - y0) * sc, 32, T)), b = Math.ceil(clamp((y1 - TY) * sc, 32, B)), W = Math.min(2048, Math.ceil((l + r) / 32) * 32), H = Math.min(2048, Math.ceil((a + b) / 32) * 32);
    if (S.pic.width !== W || S.pic.height !== H) S.pic.setSize(W, H);
    const flat = clamp(-way.y, 0.25, 0.95), seed = Math.floor(Math.random() * 256), q = S.u; q.o.value.set(l, b); q.hero.value.set(TX + Math.abs(hx), TY + hy); q.sc.value = sc; q.G.value = G; q.flat_.value = flat; q.seed.value = seed; q.dark.value = dark;
    const list = c.bits(G); S.bits.forEach((m, i) => { const [front, num, x, y, start, life, speed, col, big, grav, a0, a1, fl, streak] = list[i], w = m.material.uniforms; m.geometry.setDrawRange(0, num * (1 + streak)); m.start = start; w.size.value.set(W, H); w.at.value.set(x - TX, TY - y); w.ang.value.set(a0, a1); Object.entries({ sc, life, speed, big, grav, flat_: fl, streak, seed: seed + i, col, front }).forEach(([k, val]) => { w[k].value = val; }); });
    const put = (m, x, y, w, hh, turn = 1) => { m.onBeforeRender = (_, __, cam) => { v3.set(x * flip * px, y * px, 0).applyQuaternion(cam.quaternion).add(mid); m.matrixWorld.compose(v3, cam.quaternion, one.set(w * px * flip * turn, hh * px, 1)); }; };
    for (const m of [S.back, S.front]) { put(m, W / 2 - l, H / 2 - b, W, H); m.visible = false; }
    const fast = c.fast || 1, time = at + c.len / fast; let last = -1; S.k = 0; S.rank = rank; S.free = at + 0.3; if (rank > 1) busy = S;
    const g = new THREE.Group(); g.add(S.back, S.front);
    addFx(g, time, (_, p, dt) => {
      S.k += dt; const t = S.k < at ? S.k * c.hit / at : c.hit + (S.k - at) * fast, step = Math.floor(t * STEP);
      if (p >= 1) { S.k = -1; if (busy === S) busy = null; return; } if (step === last) return; last = step;
      q.t.value = step / STEP; q.v.value = step / STEP - c.hit; for (const m of S.bits) { const age = q.v.value - m.start; m.visible = age >= 0; m.material.uniforms.t.value = age; }
      const was = renderer.getRenderTarget(); renderer.setRenderTarget(S.pic); renderer.render(S.sc, eye); renderer.setRenderTarget(was); S.back.visible = S.front.visible = true;
    });
    return Object.assign(s, { put, sc, G, flat, art, real: t => t < c.hit ? t * at / c.hit : at + (t - c.hit) / fast });
  }

  const ghosts = [];   // the eight copies' materials, kept: thrown away, their shader was built again at every cut
  const cuts = {
    Q(tg) { cast('Q', 1, tg, 0); },
    W(tg) { const s = cast('W', 2, tg, 0.13); if (s) s.after(0.13, () => juice(0.05)); },
    E(tg) { const s = cast('E', 3, tg, 0.2); if (s) s.after(0.2, () => juice(0.08)); },
    R(tg) { const s = cast('R', 4, tg, 0.17); if (!s) return; s.swing(); s.after(0.17, () => juice(0.14)); },
    T(tg) { const s = cast('T', 5, tg, 0.17); if (!s) return; s.swing(); s.after(0.17, () => juice(0.2)); },
    F(tg) { const s = cast('F', 6, tg, 0.22); if (!s) return; s.swing(); s.after(0.22, () => juice(0.28)); },
    D(tg) {   // he is in eight places at once: blue copies of his picture around the target
      const END = 0.66, s = cast('D', 7, tg, END); if (!s) return; claim(7, 1.1); s.swing(); s.after(0.5, () => s.swing()); s.after(END, () => juice(0.34)); s.veil([0, 0.2, END - 0.13, 0.5], 0.4, { color: 0x180c4a, foe: 0 });
      const h = hero(), g = new THREE.Group(), list = []; for (let i = 0; i < 8; i++) { const a = (i * 3 % 8) * PI / 4 + 0.35, x = 132 * Math.cos(a) * s.sc, y = (TY - s.G + 8 - 132 * s.flat * Math.sin(a)) * s.sc, m = new THREE.Mesh(plane, ghosts[i] ||= Object.assign(new THREE.ShaderMaterial({ uniforms: u({ pic: s.art.map, k: 0 }), vertexShader: SHOW_V, fragmentShader: GHOST_F, ...LAYER, ...only(HERO | FOE, 0) }), { userData: { shared: true } })); m.frustumCulled = false; m.renderOrder = 13; m.visible = false; s.put(m, x, y + s.art.cell * (0.5 - s.art.foot), s.art.cell, s.art.cell, x < 0 ? -1 : 1); g.add(m); list.push(m); }
      let k = 0; addFx(g, 0.7, (_, p, dt) => { k += dt; const t = k * CUT.D.hit / END; h.obj.visible = p >= 1 || !(t > 0.3 && t < 0.96); list.forEach((m, i) => { const age = t - 0.3 - i * 0.085; m.visible = age >= 0; m.material.uniforms.k.value = clamp(0.95 - age * 1.5); }); });
    },
    SQ(tg) { const dark = clear(8) && !busyWith(8) && darken(), s = cast('SQ', 8, tg, 0.24, { dark: +dark }); if (!s) return; claim(8, 1.5, dark); s.after(0.1, () => s.swing()); s.after(0.24, () => juice(0.4)); if (dark) s.veil([0, 0.2, 0.7, 0.6], 0.84, { color: 0x0e0c34, foe: 0 }); },
    SW(tg) { const dark = clear(9) && !busyWith(9) && darken(), s = cast('SW', 9, tg, 0.24, { dark: +dark }); if (!s) return; claim(9, 1.15, dark); s.after(0.1, () => s.swing()); s.after(0.24, () => juice(0.5)); if (dark) { s.veil([0, 0.2, 0.04, 0.02], 0.7, { color: 0x0a0810, foe: 0 }); s.mono([0.24, 0.42, 0.33]); } },
    M(tg) { const dark = clear(10) && !busyWith(10) && darken(true), s = cast('M', 10, tg, 1.06, { dark: +dark }); if (!s) return; claim(10, 2.7, dark); s.after(0.9, () => s.swing()); s.after(1.06, () => juice(0.85)); s.veil([0, 0.3, 1.26, 0.7], dark ? 0.86 : 0.25, { color: 0x1a082c, foe: 0 }); },
  };
  const busyWith = rank => busy && busy.k < busy.free && rank <= busy.rank;
  // Builds every painter while the game loads, so the first cut of a kind doesn't stall the fight
  cuts.warm = () => { for (const id in CUT) { const S = setOf(id), was = renderer.getRenderTarget(); renderer.setRenderTarget(S.pic); renderer.render(S.sc, eye); renderer.setRenderTarget(was); } };
  return cuts;
}
