// The hero as a 2D sprite: his game motions photographed from 8 fixed sides, a few pictures a second, and pixelised, then shown on a flat card like the drawn monsters.
// The recipe (size, camera, colours, dark outline) is that of the approved sheet, concepts/sprite8. Taken live, so every sword move exists from every side without a huge sheet.
import * as THREE from 'three';

const CELL = 256, SS = 4, TALL = 3.4 * CELL / 208, UP = 0.42, FOOT = 0.5 - 0.85 * Math.cos(UP) / TALL;   // CELL: the picture in pixels, wider than the sheet's 208 so that no sword leaves it; TALL: how much of him (in his own units) it shows; UP: how far its camera looks down; FOOT: where the ground is in it, from below
const EVERY = { idle: 0.15, run: 0.09, strike: 0.05 }, STEP = Math.PI / 4;
const FULL = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const SMALL = `varying vec2 v; uniform sampler2D pic;
  vec3 toS(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(0.41667)) - 0.055, step(0.0031308, c)); } vec3 toL(vec3 c){ return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
  void main(){ vec3 s = vec3(0.0); float n = 0.0; ivec2 o = ivec2(gl_FragCoord.xy) * ${SS};
    for (int y = 0; y < ${SS}; y++) for (int x = 0; x < ${SS}; x++) { vec4 c = texelFetch(pic, o + ivec2(x, y), 0); if (c.a > 0.5) { s += toS(c.rgb); n += 1.0; } }
    if (n <= ${(SS * SS * 0.42).toFixed(2)}) { gl_FragColor = vec4(0.0); return; }
    gl_FragColor = vec4(toL(clamp(floor(((s / n - 0.502) * 1.12 + 0.502) * 15.0 + 0.5) / 15.0, 0.0, 1.0)), 1.0); }`;
const LINE = `varying vec2 v; uniform sampler2D pic; float a(ivec2 p){ return texelFetch(pic, p, 0).a; }
  void main(){ ivec2 p = ivec2(gl_FragCoord.xy); vec4 c = texelFetch(pic, p, 0); if (c.a < 0.5 && a(p + ivec2(1, 0)) + a(p - ivec2(1, 0)) + a(p + ivec2(0, 1)) + a(p - ivec2(0, 1)) > 0.5) c = vec4(0.007, 0.006, 0.019, 1.0); gl_FragColor = c; }`;

export const spriteSun = new THREE.Vector3(-8, 14, 6);   // the light stays with the picture, whichever way he faces
// model: the posed 3D hero, taken out of the game's scene. k: his own units in one unit of the world. stand: makes the card's depth that of something upright
export function heroSprite(renderer, model, k, stand) {
  const target = (n, o) => { const t = new THREE.WebGLRenderTarget(n, n, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, ...o }); t.texture.colorSpace = THREE.SRGBColorSpace; return t; };
  const big = target(CELL * SS, { depthBuffer: true }), small = target(CELL), done = target(CELL, { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true });
  const set = new THREE.Scene(), hold = new THREE.Group(), h = TALL / 2, cam = new THREE.OrthographicCamera(-h, h, h, -h, 0.1, 20); model.scale.setScalar(1); model.position.set(0, 0, 0); hold.add(model); set.add(hold);
  cam.position.set(0, 0.85 + Math.sin(UP) * 6, Math.cos(UP) * 6); cam.lookAt(0, 0.85, 0);
  const pass = (frag, from) => { const s = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: FULL, fragmentShader: frag, uniforms: { pic: { value: from.texture } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending })); q.frustumCulled = false; s.add(q); return s; };
  const shrink = pass(SMALL, big), line = pass(LINE, small);
  const size = TALL / k, mat = new THREE.MeshBasicMaterial({ map: done.texture, alphaTest: 0.5, side: THREE.DoubleSide, fog: false }); stand(mat, true);
  const flat = new THREE.PlaneGeometry(size, size, 1, 2).translate(0, size * (0.5 - FOOT), 0); for (const i of [2, 3]) { flat.attributes.position.setY(i, 0); flat.attributes.uv.setY(i, FOOT); }   // the middle row of corners sits at his feet
  const card = new THREE.Mesh(flat, mat); card.rotation.order = 'YXZ';
  let side = 0, last = '', at = -9; const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  return { card, pic: done, map: done.texture, cell: CELL, foot: FOOT, px: size / CELL,   // px: one dot of him in the world
    // turn: the way he faces, twist: how far a sword move turns him from it, yaw: the game camera. pose(): puts the model in this moment's pose
    show(kind, turn, twist, yaw, now, pose) {
      const way = wrap(turn - yaw); if (Math.abs(wrap(way - side * STEP)) > STEP * 0.6) side = (Math.round(way / STEP) + 8) % 8;   // 0.6: a little past the middle, so he doesn't flicker between two sides
      const sort = EVERY[kind] ? kind : 'strike', key = kind + side; if (key === last && now - at < EVERY[sort]) return;
      last = key; at = now; pose(); hold.rotation.y = side * STEP + (sort === 'strike' ? twist : 0);
      const was = renderer.getRenderTarget(), alpha = renderer.getClearAlpha(); renderer.setClearAlpha(0);
      for (const [t, s] of [[big, set], [small, shrink], [done, line]]) { renderer.setRenderTarget(t); renderer.render(s, cam); }
      renderer.setRenderTarget(was); renderer.setClearAlpha(alpha);
    } };
}
