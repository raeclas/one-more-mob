// The code-drawn textures of the 3D game, and the shading of our own hero.
import * as THREE from 'three';

const TAU = Math.PI * 2;

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function radial(g, x, y, r, stops) { const gr = g.createRadialGradient(x, y, 0, x, y, r); for (const [o, c] of stops) gr.addColorStop(o, c); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }

// White textures; colour comes from the material, so one texture serves every element.
export function makeTextures(tex) {
  tex.p_glow = canvasTex(128, 128, (g) => radial(g, 64, 64, 64, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,.6)'], [1, 'rgba(255,255,255,0)']]));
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
}

// Our own hero is drawn in two tones, lit and in shadow, by one sun. Each point's `_ink` holds the width of the dark line there (1 = 2.2 mm at his own size)
// and how it is lit: 1, the light is already in the paint (face, hair); 0, by the sun; -1, always in shadow (the coat's lining, drawn only from its own side,
// because it lies so close to the outside that it showed through folds as dark dots).
const SHADE = new THREE.Color(0.56, 0.56, 0.74), INK = new THREE.Color(0.012, 0.013, 0.03), INK_W = 0.0022;
export function heroMaterial(m, sun) {   // sun: the way to the light, in the world
  const o = new THREE.MeshBasicMaterial({ map: m.map, side: THREE.DoubleSide }), dir = { value: sun.clone().normalize() };
  o.onBeforeCompile = s => {
    s.uniforms.sun = dir; s.uniforms.shade = { value: SHADE };
    s.vertexShader = 'attribute vec2 _ink; varying float vLit; varying vec3 vN;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vN = mat3(modelMatrix) * objectNormal; vLit = _ink.y;');
    s.fragmentShader = 'uniform vec3 sun, shade; varying float vLit; varying vec3 vN;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n if (vLit < -0.5 && !gl_FrontFacing) discard; if (vLit < -0.5 || (vLit < 0.5 && dot(normalize(vN), sun) < -0.16)) diffuseColor.rgb *= shade;');
  };
  return o;
}
export function heroInk(mesh) {   // the line: the same mesh once more, a little fatter and seen from inside
  const g = mesh.geometry, k = g.attributes._ink, ix = g.index.array, line = new THREE.BufferGeometry(), keep = [];
  for (let i = 0; i < ix.length; i += 3) if (k.getX(ix[i]) || k.getX(ix[i + 1]) || k.getX(ix[i + 2])) keep.push(ix[i], ix[i + 1], ix[i + 2]);
  for (const n of ['position', 'normal', 'skinIndex', 'skinWeight', '_ink']) line.setAttribute(n, g.attributes[n]); line.setIndex(keep);
  const m = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
  m.onBeforeCompile = s => { s.vertexShader = 'attribute vec2 _ink;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n transformed += normal * _ink.x * ${INK_W};`); };
  const o = new THREE.SkinnedMesh(line, m); o.bind(mesh.skeleton, mesh.bindMatrix); o.frustumCulled = false; mesh.parent.add(o); return m;
}
