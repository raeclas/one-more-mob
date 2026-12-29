// The slime kingdom: zones 1 to 12 are four kinds of slime, the first five bosses are the court. The old game (?old) never calls this. Only looks and names change: every number stays the game's own.
const art = (file, w, h, tall, high, wide) => ({ file: 'slime-' + file, w, h, tall, high, wide, foot: 8, cols: 14, fps: 10, idle: 12, die: 14 });   // tall: the figure in pixels; high: in the game; wide: its shadow, x the height
export const SLIME_ART = {
  slimePlain: art('plain', 120, 104, 50, 1.4, 1.5), slimeSprout: art('sprout', 120, 104, 80, 2.1, 0.9), slimeBucket: art('bucket', 120, 104, 82, 2.15, 0.8), slimeGuard: art('guard', 120, 104, 84, 2.2, 0.9),
  courtJester: art('jester', 272, 152, 116, 4.1, 1.5), courtGuard: art('royalguard', 272, 152, 128, 4.5, 1.2), courtAdvisor: art('advisor', 272, 152, 122, 4.3, 1.3), courtQueen: art('queen', 272, 152, 118, 4.2, 1.4), courtKing: art('king', 272, 152, 126, 4.8, 1.4) };
export const PLACES = [['Meadow', 'slimePlain', 'Slime'], ['Garden', 'slimeSprout', 'Sprout Slime'], ['Village', 'slimeBucket', 'Bucket Slime'], ['Castle', 'slimeGuard', 'Pot Guard Slime']];
const COURT = [['Jester Slime', 'courtJester'], ['Royal Guard Slime', 'courtGuard'], ['Advisor Slime', 'courtAdvisor'], ['Queen Slime', 'courtQueen'], ['King Slime', 'courtKing']];
export function crown({ ZONES, BOSSES, AREAS, MOBNAME }) {   // changes the lists in place, before the game reads them
  AREAS.splice(0, 1, 'Slime Kingdom', 'Zones 13 to 15'); for (const z of ZONES.slice(12, 15)) z.area = AREAS[1];
  ZONES.slice(0, 12).forEach((z, i) => { const [place, mob] = PLACES[Math.floor(i / 3)]; Object.assign(z, { name: `${place} ×${[1, 5, 20][i % 3]}`, area: AREAS[0], mob, tint: null }); });
  COURT.forEach(([name, mob], i) => Object.assign(BOSSES[i], { name, set: 'Slime ' + name.replace(' Slime', ''), mob, h: SLIME_ART[mob].high, r: 2.2, ver: 0 })); BOSSES[4].bubbles = true;
  for (const [, mob, name] of PLACES) MOBNAME[mob] = name;
}
// The four places: each has its ground and its own scenery, kept off the monsters' grid. Returns { ground: texture, group } for each.
export async function buildPlaces({ THREE, C, load, models, R, grassTex, canvasTex, phone }) {
  const [pave, wall, roof, wood, blossom] = await Promise.all(['pave', 'wall', 'roof', 'wood', 'tree'].map(n => load(`assets/hub/${n}.webp`)));
  for (const t of [pave, wall, roof, wood, blossom]) { t.colorSpace = THREE.SRGBColorSpace; if (t !== blossom) t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  const speck = (base, dots, more) => { const t = canvasTex(256, (g, s) => { g.fillStyle = base; g.fillRect(0, 0, s, s); more?.(g, s); for (let i = 0; i < 700; i++) { g.fillStyle = dots[i % dots.length]; g.globalAlpha = R(.25, .7); g.fillRect(R(0, s), R(0, s), R(2, 6), R(2, 5)); } g.globalAlpha = 1; }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(40, 40); return t; };
  const lawn = speck('#86b84c', ['#94c658', '#79ab42', '#a2cf66'], (g, s) => { g.fillStyle = '#7bad44'; g.fillRect(0, 0, s, s / 2); });   // mown in stripes
  const dirt = speck('#b8935f', ['#a88251', '#c8a570', '#9a7547', '#8a9a50']); pave.repeat.set(26, 26);
  const mat = (map, color, x = 1, y = 1) => { const t = map.clone(); t.repeat.set(x, y); return new THREE.MeshLambertMaterial({ map: t, color }); };
  const M = { plaster: mat(wall, 0xffe6c0, 1.4, .8), thatch: mat(wood, 0xffc080, 3, 1), beam: mat(wood, 0xffffff, .5, 1), stone: mat(wall, 0xc4cad8, 3, 1.4), tower: mat(wall, 0xb4bccd, 2, 2), blue: mat(roof, 0xffffff, 3, 1.5), red: new THREE.MeshLambertMaterial({ color: 0xb02030, side: THREE.DoubleSide }), gold: new THREE.MeshLambertMaterial({ color: 0xe8b840 }) };
  const place = () => { const g = new THREE.Group(); g.visible = false; return g; }, put = (g, geo, m, x, y, z, ry = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(C.x + x, y, C.z + z); o.rotation.y = ry; g.add(o); return o; };
  const prop = (g, name, x, z, s) => { const o = models[name].scene.clone(); o.position.set(C.x + x, 0, C.z + z); o.rotation.y = R(0, 6.28); o.scale.setScalar(s); g.add(o); };
  const some = (g, n, names, near, s0, s1) => { for (let i = 0; i < (phone ? n * .6 : n); i++) { let x, z; do { x = R(-42, 42); z = R(-34, 34); } while (Math.abs(x) < near && Math.abs(z) < near * .62); prop(g, names[Math.floor(R(0, names.length))], x, z, R(s0, s1)); } };
  const tree = (g, x, z, h) => { const o = put(g, new THREE.PlaneGeometry(h * .83, h).translate(0, h / 2, 0), blossomMat, x, 0, z); o.rotation.x = -.5; }, blossomMat = new THREE.MeshBasicMaterial({ map: blossom, alphaTest: .5, side: THREE.DoubleSide });
  const bloom = canvasTex(64, (g, s) => { g.translate(s / 2, s / 2); g.fillStyle = '#fff'; for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.ellipse(0, -17, 9, 14, 0, 0, 7); g.fill(); } g.fillStyle = '#ffc83a'; g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fill(); });
  const flowers = (g, spots, s0, s1) => {   // painted flowers lying open to the sky, all drawn in one go
    const o = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2 + .5), new THREE.MeshLambertMaterial({ map: bloom, alphaTest: .5, side: THREE.DoubleSide }), spots.length), d = new THREE.Object3D(), c = new THREE.Color();
    spots.forEach(([x, z, y = .2], i) => { d.position.set(C.x + x, y, C.z + z); d.rotation.y = R(-.5, .5); d.scale.setScalar(R(s0, s1)); d.updateMatrix(); o.setMatrixAt(i, d.matrix); o.setColorAt(i, c.setHex([0xffffff, 0xffb0d0, 0xfff0a0, 0xd8b8ff, 0xff8a80][Math.floor(R(0, 5))])); }); o.frustumCulled = false; g.add(o); };
  const meadow = place(); flowers(meadow, Array.from({ length: 60 }, () => [R(-38, 38), R(-28, 28)]).flatMap(([x, z]) => Array.from({ length: 4 }, () => [x + R(-1.3, 1.3), z + R(-1.1, 1.1)])), .4, .75); some(meadow, 60, ['grass', 'grass_large'], 0, 1.4, 2.4); some(meadow, 26, ['tree_oak', 'tree_default', 'tree_fat', 'rock_largeA'], 26, 2.4, 3.4);
  const garden = place();   // flower beds between the rows of slimes, hedges round the outside
  const beds = [], soil = new THREE.MeshLambertMaterial({ color: 0x6a4630 });
  for (const z of [-6.5, 0, 6.5]) for (const x of [-16.2, -3.2, 9.8]) { put(garden, new THREE.BoxGeometry(5.4, .16, 1.3), soil, x, .06, z); for (let i = 0; i < 12; i++) beds.push([x - 2.3 + (i % 6) * .92, z + (i < 6 ? -.32 : .32), .4]); }
  flowers(garden, beds, .75, 1);
  for (let x = -27; x <= 27; x += 2.7) for (const z of [-15.5, 15.5]) prop(garden, 'plant_bushLarge', x, z, 3); for (let z = -13; z <= 13; z += 2.7) for (const x of [-27, 27]) prop(garden, 'plant_bushLarge', x, z, 3);
  for (const [x, z, h] of [[-24, -21, 9], [-9, -22, 8], [8, -21, 9.5], [23, -22, 8.5], [-34, -6, 9], [34, -4, 9], [-33, 11, 8], [33, 13, 9]]) tree(garden, x, z, h);
  const village = place();
  const cottage = (x, z, ry, k = 1) => { const g = new THREE.Group(); const add = (geo, m, a, b, c, r = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(a, b, c); o.rotation.y = r; g.add(o); };
    add(new THREE.BoxGeometry(6, 3.2, 4.6), M.plaster, 0, 1.6, 0); const top = new THREE.CylinderGeometry(.01, 4.6, 2.9, 4, 1).rotateY(Math.PI / 4); top.scale(1.12, 1, .9); add(top, M.thatch, 0, 4.6, 0);
    add(new THREE.BoxGeometry(1.2, 2.1, .14), M.beam, -1.2, 1.05, 2.34); add(new THREE.BoxGeometry(1.3, 1, .14), M.gold, 1.5, 1.9, 2.34); for (const s of [-1, 1]) add(new THREE.BoxGeometry(.28, 3.2, .28), M.beam, s * 2.95, 1.6, 2.25); add(new THREE.BoxGeometry(.8, 1.8, .8), M.stone, 1.7, 5.1, -.6);
    g.position.set(C.x + x, 0, C.z + z); g.rotation.y = ry; g.scale.setScalar(k); village.add(g); };
  for (const [x, z, ry, k] of [[-22, -17, .15, 1.1], [-11, -18, -.1, 1], [1, -17.5, .05, 1.2], [13, -18, -.15, 1], [24, -17, .1, 1.1], [-31, -6, .9, 1], [-32, 7, 1.3, 1.1], [31, -5, -.9, 1.1], [32, 8, -1.3, 1], [-18, 19, 2.9, 1], [4, 20, 3.2, 1.1], [21, 19, 3.4, 1]]) cottage(x, z, ry, k);
  const cask = new THREE.CylinderGeometry(.5, .5, 1.2, 10); for (const [x, z] of [[-16, -14], [-15, -14.5], [-4.6, -14], [7, -14.2], [8, -14.8], [19, -14], [-26, -9], [26, 0], [-26, 3]]) put(village, cask, M.beam, x, .6, z);
  some(village, 40, ['grass', 'rock_smallA', 'rock_smallC', 'stump_old', 'plant_bush'], 25, 1.3, 2.1);
  const castle = place();   // a courtyard: walls, towers, banners and a carpet up the middle
  put(castle, new THREE.PlaneGeometry(4.4, 44).rotateX(-Math.PI / 2), M.red, 0, .03, 0); for (const s of [-1, 1]) put(castle, new THREE.PlaneGeometry(.3, 44).rotateX(-Math.PI / 2), M.gold, s * 2.1, .04, 0);
  for (const [x, z, w, ry] of [[-14, -22, 24, 0], [14, -22, 24, 0], [-27, 0, 44, Math.PI / 2], [27, 0, 44, Math.PI / 2], [-14, 22, 24, 0], [14, 22, 24, 0]]) { const n = z > 0 ? 1.4 : 5; put(castle, new THREE.BoxGeometry(w, n, 1.6), M.stone, x, n / 2, z, ry); if (z <= 0) for (let i = -w / 2 + 1; i < w / 2; i += 2.4) put(castle, new THREE.BoxGeometry(1.2, .9, 1.6), M.stone, x + Math.cos(ry) * i, n + .45, z + Math.sin(ry) * i, ry); }
  for (const [x, z] of [[-27, -22], [27, -22], [-3.4, -22], [3.4, -22], [-27, 22], [27, 22]]) { put(castle, new THREE.CylinderGeometry(2.2, 2.4, 8, 14), M.tower, x, 4, z); put(castle, new THREE.ConeGeometry(2.8, 4, 14), M.blue, x, 10, z); }
  for (const x of [-21, -15, -9, 9, 15, 21]) { put(castle, new THREE.PlaneGeometry(1.7, 3.2), M.red, x, 2.9, -21.1); put(castle, new THREE.CylinderGeometry(.06, .06, 2, 6).rotateZ(Math.PI / 2), M.gold, x, 4.5, -21.1); }
  return [[grassTex, meadow], [lawn, garden], [dirt, village], [pave, castle]].map(([ground, group]) => ({ ground, group }));
}
