// ---------- Balance knobs (tune while playtesting) ----------
const BAL = {
  mobHp: 40, zoneGrowth: 1.75,          // mob HP and gold per zone: about two zones per gear tier
  gold: 5,                              // base gold per kill, grows with zoneGrowth
  unlockKills: 25,                      // kills in your newest zone to open the next
  threat: 60, packMax: 5,               // pack size = HP / threat, threat grows with zoneGrowth; the Blade cleaves the whole pack
  bonusChance: 0.2, jackpotChance: 0.05, jackpotMult: 20,
  bossHp: 2000, bossDps: 20,            // boss b grows with tierGrowth: wants tier-b gear near +15
  bossDrop: [0.04, 0.03, 0.02],         // chance a kill drops gear, by boss (last value repeats). Reference map, solo: 4% / 3% / 2%
  bossGap: 0.5,                         // s between farmed boss fights
  statChance: 0.03, statPts: 4,         // chance a boss kill drops stat points; boss b drops statPts * tierGrowth^b
  ptHp: 10,                             // 1 point = 1 ATK or ptHp HP
  atk: 10, hp: 100, tierGrowth: 3,      // gear base per tier
  perLevel: 0.025, perLevelHigh: 0.2,   // triangular growth, second triangle after +10
  maxPlus: 20,
  chance: [[3, 1], [7, 0.30], [10, 0.12], [15, 0.04], [20, 0.015]], // [below +n, chance]
  cost: 40,                             // per attempt, grows with tierGrowth
  swing: 0.8, crit: 0.1, critMult: 2,
  bossSwing: 1.2,
  holdDelay: 600, holdEvery: 420,       // ms: press this long to start repeating, then one attempt per tick
  offlineCapSec: 8 * 3600,
};

// [field, mob, boss]
const FIELDS = [
  ['Ash Road', 'Ash Walker', 'The Gravekeeper'],
  ['Drowned Steps', 'Weeping Shade', 'The Tide Widow'],
  ['Lantern Ward', 'Paper Face', 'The Lamplighter'],
  ['Bone Orchard', 'Thorn Hound', 'The Orchard King'],
  ['Red Gate', 'Gate Warden', 'Ninefold'],
  ['Silent Market', 'Faceless', 'The Broker'],
  ['Rain Temple', 'Rain Monk', 'Abbot of Rain'],
  ['Crow Tower', 'Crow Knight', 'Black Feather'],
  ['Glass Sea', 'Glass Eel', 'Leviathan of Glass'],
  ['Last Moon', 'Moon Shade', 'The Last Light'],
  ['Hollow Bell', 'Bell Ringer', 'The Silent Choir'],
  ['Salt Flats', 'Salt Wraith', 'The Pale Surveyor'],
  ['Iron Forest', 'Rust Stag', 'The Smith Below'],
  ['Mirror Halls', 'Mirrorborn', 'The Second You'],
  ['Ember Wells', 'Cinder Imp', 'Mother of Embers'],
  ['Paper Shrine', 'Ink Spirit', 'The Last Scribe'],
  ['Frozen Choir', 'Frost Cantor', 'The Winter Bishop'],
  ['Thousand Stairs', 'Stair Pilgrim', 'The Summit Judge'],
  ['Sunken Throne', 'Drowned Courtier', 'The Sunken Queen'],
  ['End of Ink', 'Blot', 'The Blank Page'],
];
const TIERS = ['Rusted', 'Iron', 'Tempered', 'Black Steel', 'Moonsteel', 'Ashen', 'Storm', 'Void', 'Starfall', 'Crowned',
  'Eclipse', 'Dread', 'Hallowed', 'Wraithbone', 'Sunforged', 'Nightglass', 'Kingsbane', 'Oathsworn', 'Endless', 'Inkborn', 'Last Ink'];
const field = f => FIELDS[f % FIELDS.length];
const lap = i => i < FIELDS.length ? '' : ` ${['II', 'III', 'IV', 'V'][Math.floor(i / FIELDS.length) - 1] ?? Math.floor(i / FIELDS.length) + 1}`;
const fieldName = f => field(f)[0] + lap(f);
const bossName = b => field(b)[2] + lap(b);
const tierName = t => TIERS[t] ?? `T${t + 1}`;
const GEAR = { weapon: { noun: 'Blade', stat: 'ATK' }, armor: { noun: 'Coat', stat: 'HP' } };

// ---------- Formulas ----------
const tri = k => k <= 0 ? 0 : k * (k + 1) / 2;
const plusMult = n => 1 + BAL.perLevel * tri(Math.min(n, 20)) + BAL.perLevelHigh * tri(Math.min(Math.max(n - 10, 0), 10));
const gearPower = (key, it) => (key === 'weapon' ? BAL.atk : BAL.hp) * BAL.tierGrowth ** it.tier * plusMult(it.plus);
const chanceAt = n => n >= BAL.maxPlus ? 0 : BAL.chance.find(([below]) => n < below)[1];
const costOf = it => Math.round(BAL.cost * BAL.tierGrowth ** it.tier);
const mobHp = f => BAL.mobHp * BAL.zoneGrowth ** f;
const goldBase = f => BAL.gold * BAL.zoneGrowth ** f;
const threat = f => BAL.threat * BAL.zoneGrowth ** f;
const packAt = (hp, f) => Math.max(1, Math.min(BAL.packMax, Math.floor(hp / threat(f))));
const avgGold = f => goldBase(f) * (1 + BAL.bonusChance + BAL.jackpotChance * BAL.jackpotMult);
const bossHp = b => BAL.bossHp * BAL.tierGrowth ** b;
const bossDps = b => BAL.bossDps * BAL.tierGrowth ** b;
const dropChance = b => BAL.bossDrop[Math.min(b, BAL.bossDrop.length - 1)];
const statPts = b => Math.round(BAL.statPts * BAL.tierGrowth ** b);

const fmt = n => {
  if (n < 1000) return String(Math.floor(n));
  const u = ['K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
  const e = Math.min(Math.floor(Math.log10(n) / 3), u.length);
  const v = n / 1000 ** e;
  return (v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : Math.floor(v)) + u[e - 1];
};
const pct = c => c >= 1 ? '100%' : c >= 0.1 ? Math.round(c * 100) + '%' : (c * 100).toFixed(1) + '%';

// ---------- State ----------
const fresh = () => ({ v: 2, gold: 120, field: 0, open: 0, down: 0, kills: 0,
  weapon: { tier: 0, plus: 0, drop: null }, armor: { tier: 0, plus: 0, drop: null },   // drop = spare item { tier, plus, fails }
  fails: { weapon: 0, armor: 0 }, sel: 'weapon', spare: false, multi: 1, last: Date.now(), seen: false,
  boss: 0, farm: false, dry: 0,      // boss = chosen boss, farm = fighting it on a loop, dry = kills since its last drop
  stat: { pts: 0, atk: 0 } });       // stat points from bosses; atk of them go to ATK, the rest to HP
let S;
try { S = JSON.parse(localStorage.getItem('omm2')); } catch { S = null; }
if (!S || S.v !== 2) S = fresh();
if (S.down == null) { S.down = S.field; S.open = S.field; } // saves from before zones and bosses split
for (const k of ['weapon', 'armor']) if (typeof S[k].drop === 'number') S[k].drop = { tier: S[k].drop, plus: 0, fails: 0 }; // saves from before spares
if (S.boss == null) Object.assign(S, { boss: S.down, farm: false, dry: 0 });
if (!S.stat) S.stat = { pts: 0, atk: 0 };   // saves from before stat points
const cur = () => (S.spare && S[S.sel].drop) || S[S.sel];   // the item Attempt works on
const save = () => { S.last = Date.now(); localStorage.setItem('omm2', JSON.stringify(S)); };

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = id => document.getElementById(id);

// ---------- Ink drawing ----------
const INK = '#2a1d24', PAPER = '#ece4d6';   // plum outline of the island tiles, bone paper
const ACCENT = '#d47634', GOLD = '#e0a020', BLOOD = '#e05040', LEAF = '#80c030';   // bars on the ink track: 4.2 and 7.6:1
const HERO_COL = '#f6f0e4';   // bone hero: reads on every zone's sky
// Per zone (FIELDS order): [main, ground], sampled from that zone's island art. Sky and backdrop are mixed from main.
const ZONE_COL = [['#c07030', '#503020'], ['#4090c0', '#602020'], ['#907050', '#605030'], ['#80c030', '#a05020'], ['#b02020', '#401050'],
  ['#b08040', '#503020'], ['#4090c0', '#2050a0'], ['#80c030', '#602020'], ['#70d0e0', '#2050a0'], ['#b08060', '#805030'],
  ['#c09000', '#602020'], ['#d0a0a0', '#805030'], ['#307020', '#104030'], ['#d0c0b0', '#805030'], ['#b02020', '#401050'],
  ['#b08060', '#805030'], ['#70d0e0', '#102090'], ['#907050', '#503020'], ['#4090c0', '#2050a0'], ['#702030', '#401050']];
const lum = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
function mix(a, b, t) {   // hex colours, t = share of b
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
function fitCanvas(c) {
  const r = c.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
  if (c.width !== Math.round(r.width * d) || c.height !== Math.round(r.height * d)) { c.width = Math.round(r.width * d); c.height = Math.round(r.height * d); }
  const ctx = c.getContext('2d'); ctx.setTransform(d, 0, 0, d, 0, 0);
  return [ctx, r.width, r.height];
}
const tones = {};
function tone(ctx, color = INK, step = 5) {
  const k = color + step;
  if (!tones[k]) {
    const t = document.createElement('canvas'); t.width = t.height = step * 2;
    const x = t.getContext('2d'); x.fillStyle = color;
    x.beginPath(); x.arc(step / 2, step / 2, step * 0.2, 0, 7); x.arc(step * 1.5, step * 1.5, step * 0.2, 0, 7); x.fill();
    tones[k] = ctx.createPattern(t, 'repeat');
  }
  return tones[k];
}
const wob = (i, a = 1) => Math.sin(i * 12.9898 + 4.1) * a;
const UI = '"Zen Kaku Gothic New", sans-serif', TITLE = '"Shippori Mincho B1", serif';

function speedlines(ctx, w, h, cx, cy, n, inner, seed, color) {
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + wob(i + seed, 0.05);
    const r0 = inner * (0.8 + Math.abs(wob(i * 3 + seed, 0.5))), r1 = Math.hypot(w, h);
    const th = 0.004 + Math.abs(wob(i * 7 + seed, 0.012));
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a - th) * r1, cy + Math.sin(a - th) * r1);
    ctx.lineTo(cx + Math.cos(a + th) * r1, cy + Math.sin(a + th) * r1);
    ctx.fill();
  }
}
// A tapered stroke: thick in the middle, needle at both ends
function taper(ctx, pts, width, color) {
  ctx.fillStyle = color; ctx.beginPath();
  const L = [], R = [];
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i], [nx, ny] = pts[Math.min(i + 1, pts.length - 1)], [px, py] = pts[Math.max(i - 1, 0)];
    let dx = nx - px, dy = ny - py; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const wv = width * Math.sin(Math.PI * i / (pts.length - 1));
    L.push([x - dy * wv, y + dx * wv]); R.push([x + dy * wv, y - dx * wv]);
  }
  L.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  R.reverse().forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.closePath(); ctx.fill();
}
function numText(ctx, text, x, y, size, fill, edge, rot = 0, font = TITLE) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.font = `800 ${size}px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'miter';
  ctx.lineWidth = size * 0.2; ctx.strokeStyle = edge; ctx.strokeText(text, 0, 0);
  ctx.fillStyle = fill; ctx.fillText(text, 0, 0);
  ctx.restore();
}
function balloon(ctx, text, x, y, tailX, tailY, alpha) {
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.font = `500 14px ${TITLE}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const w = ctx.measureText(text).width + 30, h = 36;
  ctx.fillStyle = PAPER; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x - 6, y + h / 2 - 3); ctx.lineTo(tailX, tailY); ctx.lineTo(x + 6, y + h / 2 - 3); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(x, y, w / 2, h / 2, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillRect(x - 7, y + h / 2 - 5, 14, 4);
  ctx.fillStyle = INK; ctx.fillText(text, x, y + 1);
  ctx.restore();
}
// Fail tally: fine cuts, grouped in fives (four strokes and a slash)
function tally(ctx, n, x, y, color) {
  ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 1.6; ctx.lineCap = 'square';
  const groups = Math.min(Math.ceil(n / 5), 2);   // past ten the label carries the count
  for (let g = 0; g < groups; g++) {
    const gx = x - (groups - g) * 30, inG = Math.min(5, n - g * 5);
    for (let i = 0; i < Math.min(inG, 4); i++) { ctx.beginPath(); ctx.moveTo(gx + i * 5, y - 12); ctx.lineTo(gx + i * 5, y); ctx.stroke(); }
    if (inG === 5) { ctx.beginPath(); ctx.moveTo(gx - 3, y - 2); ctx.lineTo(gx + 19, y - 11); ctx.stroke(); }
  }
  ctx.font = `900 11.5px ${UI}`; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(`${n} MISS${n > 1 ? 'ES' : ''}`, x - groups * 30 - 6, y);
  ctx.restore();
}

// Backdrop per field: the zone's own island (the Map's art) floats in its sky, bobbing slowly
const ISLES = [];
function isle(k) {
  if (!ISLES[k]) { ISLES[k] = new Image(); ISLES[k].src = `assets/islands/${String(k).padStart(2, '0')}.png`; }
  return ISLES[k].complete && ISLES[k].naturalWidth ? ISLES[k] : null;
}
function backdrop(ctx, w, h, ground, f, t) {
  const k = f % FIELDS.length, zc = ZONE_COL[k % ZONE_COL.length], im = isle(k);
  if (im && ground > 190) {   // skipped on short phones, where it would crowd the hero
    // a small distant landmark, top-left: half scale = one art pixel per device pixel on 2x phone screens
    const z = 0.5, iw = im.width * z, ih = im.height * z, bob = reduceMotion ? 0 : Math.round(Math.sin(t * 0.8) * 2);
    ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 0.9;
    ctx.drawImage(im, 12, 36 + bob, iw, ih);
    ctx.restore();
  }
  // rain on the rain temple and drowned steps
  if (k === 1 || k === 6) { ctx.save(); ctx.strokeStyle = mix(zc[0], INK, 0.3); ctx.lineWidth = 1; for (let i = 0; i < 40; i++) { const x = ((i * 53 + t * 260) % (w + 40)) - 20, y = ((i * 97 + t * 520) % ground); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 6, y + 16); ctx.stroke(); } ctx.restore(); }
}

// Sprites: Kenney 1-Bit Pack (CC0), 16px tiles in a 49x22 sheet, tinted to ink and to paper once loaded.
// fx.png: Kenney Particle Pack shapes crushed to 32px 1-bit (slash, scratch, star, dirt, ring).
const SPR = {};
for (const [key, src] of [['sheet', 'assets/1bit.png'], ['fx', 'assets/fx.png']]) {
  const im = new Image();
  im.onload = () => {
    SPR[key] = {}; SPR[key].src = im;
    for (const col of [INK, PAPER]) tint(key, col);
    if (SPR.sheet && SPR.fx) render();   // gear cards only redraw on render
  };
  im.src = src;
}
function tint(key, col) {   // the sheet recoloured to one colour, made once per colour
  if (!SPR[key][col]) {
    const im = SPR[key].src, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = im.width; c.height = im.height;
    x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
    SPR[key][col] = c;
  }
  return SPR[key][col];
}
const zoom = s => Math.max(2, Math.round(s * 6));   // whole-pixel zoom keeps the 1-bit edges sharp
function spr(ctx, [c, r], x, y, z, col = INK, flip = false) {   // x,y = bottom centre
  if (!SPR.sheet) return;
  ctx.save(); ctx.imageSmoothingEnabled = false; ctx.translate(Math.round(x), Math.round(y)); if (flip) ctx.scale(-1, 1);
  ctx.drawImage(tint('sheet', col), c * 16, r * 16, 16, 16, -8 * z, -16 * z, 16 * z, 16 * z); ctx.restore();
}
const FX = { slash: 0, scratch: 1, star: 2, dirt: 3, ring: 4 };
function fxSpr(ctx, n, cx, cy, size, rot = 0) {   // paper body, ink rim: reads on the paper sky and on a black mob
  if (!SPR.fx) return;
  const o = size / 32, sx = FX[n] * 32;
  ctx.save(); ctx.imageSmoothingEnabled = false; ctx.translate(cx, cy); ctx.rotate(rot);
  for (const [dx, dy] of [[-o, 0], [o, 0], [0, -o], [0, o], [-o, -o], [o, o], [-o, o], [o, -o]]) ctx.drawImage(SPR.fx[INK], sx, 0, 32, 32, dx - size / 2, dy - size / 2, size, size);
  ctx.drawImage(SPR.fx[PAPER], sx, 0, 32, 32, -size / 2, -size / 2, size, size); ctx.restore();
}

// A sprite in one colour with a 1px ink outline, like the island tiles
function rimmed(ctx, tile, x, y, z, col, flip = false) {
  for (const [dx, dy] of [[-z, 0], [z, 0], [0, -z], [0, z]]) spr(ctx, tile, x + dx, y + dy, z, INK, flip);
  spr(ctx, tile, x, y, z, col, flip);
}
// Hero: a knight with sword and shield. pose 0..1 = lunge
const HERO = [27, 0];
function drawHero(ctx, x, y, s, pose, t, hurt) {
  const z = zoom(s), hop = pose ? 0 : Math.sin(t * 2.4) > 0.6 ? z : 0;
  const hx = x + pose * 34 * s, hy = y - hop;
  rimmed(ctx, HERO, hx, hy, z, hurt ? BLOOD : HERO_COL);
  if (hurt) return;
  // the sword (tile columns 12-15) wears the Blade's tier colour
  ctx.save(); ctx.beginPath(); ctx.rect(Math.round(hx) + 4 * z, Math.round(hy) - 16 * z, 4 * z, 16 * z); ctx.clip();
  spr(ctx, HERO, hx, hy, z, TIER_COL[S.weapon.tier % TIER_COL.length]); ctx.restore();
}

// Mobs: one sprite per zone (index = zone, same order as FIELDS), flipped to face the hero. Bosses: same sprite, 1.5x, crowned.
const MOBS = [[29, 6], [27, 8], [24, 8], [31, 7], [24, 9], [26, 6], [24, 6], [26, 7], [28, 8], [28, 6],
              [25, 9], [27, 6], [28, 7], [28, 0], [23, 9], [25, 8], [26, 3], [31, 9], [29, 3], [25, 5]];
const CROWN = [43, 2];
function drawMob(ctx, x, y, s, f, t, hit, dead, boss) {
  const z = zoom(s * (boss ? 1.5 : 1)), zc = Math.max(2, Math.round(z / 2)), hop = Math.sin(t * 2.6 + f) > 0.7 ? z : 0, mx = x + (hit ? 7 : 0);
  ctx.save();
  if (dead) ctx.globalAlpha = Math.max(0, 1 - dead * 2.4);
  rimmed(ctx, MOBS[f % MOBS.length], mx, y - hop, z, mix(ZONE_COL[f % ZONE_COL.length][0], INK, 0.45), true);   // ink rim keeps a pack readable where sprites overlap
  if (boss) rimmed(ctx, CROWN, mx, y - hop - 16 * z + 6 * zc, zc, GOLD);
  ctx.restore();
}

// Gear art: a sprite per tier (20 blades; coats cycle through 6 armours). inv = drawn on the black selected panel.
const BLADES = [[32, 6], [33, 6], [34, 6], [35, 6], [36, 6], [32, 7], [33, 7], [34, 7], [35, 7], [36, 7],
                [32, 8], [33, 8], [34, 8], [35, 8], [36, 8], [32, 9], [33, 9], [34, 9], [35, 9], [36, 9]];
// One colour per gear tier: rust, iron, tempered blue, black steel, moonsteel, ash, storm, void, starfall, crowned gold... then cycles
const TIER_COL = ['#a05020', '#9a9aa4', '#4090c0', '#4a3a50', '#b8e8f8', '#b0a090', '#70d0e0', '#702090', '#f0d070', '#e0a020',
                  '#80c030', '#d0a0a0', '#c07030', '#2050a0', '#b02020', '#e0e0c0', '#307020', '#c09000', '#70d0e0', '#f0f0f0'];
const COATS = [[33, 1], [34, 1], [35, 1], [36, 1], [37, 1], [38, 1]];
function drawGear(ctx, w, h, key, it, fails, inv) {
  const fg = inv ? PAPER : INK, n = it.plus, z = Math.max(2, Math.floor(Math.min(w, h) / 22));
  ctx.clearRect(0, 0, w, h);
  const set = key === 'weapon' ? BLADES : COATS;
  rimmed(ctx, set[it.tier % set.length], w / 2, h / 2 + 8 * z, z, TIER_COL[it.tier % TIER_COL.length]);
  // level numeral, large and set in the title face
  ctx.font = `800 30px ${TITLE}`; ctx.textAlign = 'right'; ctx.textBaseline = 'top'; ctx.fillStyle = fg;
  ctx.fillText('+' + n, w - 10, 0);
  if (fails) tally(ctx, fails, w - 10, h - 4, fg);
}

// ---------- Battle simulation ----------
const battle = $('battle');
const B = { pack: 1, mobDmg: 0, swingT: 0, pose: 0, hitT: 0, deadT: 0, boss: null, heroHurt: 0, fx: [], shakeT: 0, t: 0, invertT: 0, slashSeed: 0 };
function addFx(o) { B.fx.push(Object.assign({ life: 0, max: 0.9 }, o)); if (B.fx.length > 40) B.fx.shift(); }
const heroAtk = () => gearPower('weapon', S.weapon) + S.stat.atk;
const heroHp = () => gearPower('armor', S.armor) + (S.stat.pts - S.stat.atk) * BAL.ptHp;
function addPts(n) {   // new points follow the current split (half and half for the first ones)
  const share = S.stat.pts ? S.stat.atk / S.stat.pts : 0.5;
  S.stat.pts += n; S.stat.atk = Math.round(S.stat.pts * share);
}
const targetHp = () => B.boss ? bossHp(B.boss.b) : mobHp(S.field);
const packSize = () => packAt(heroHp(), S.field);

function step(dt) {
  B.t += dt;
  B.pose = Math.max(0, B.pose - dt * 4);
  B.hitT = Math.max(0, B.hitT - dt);
  B.heroHurt = Math.max(0, B.heroHurt - dt);
  B.shakeT = Math.max(0, B.shakeT - dt);
  B.invertT = Math.max(0, B.invertT - dt);
  for (const f of B.fx) f.life += dt;
  B.fx = B.fx.filter(f => f.life < f.max);
  if (B.deadT) { B.deadT += dt; if (B.deadT > 0.5) { B.deadT = 0; B.mobDmg = 0; } return; }
  if (!B.mobDmg && !B.boss && packSize() !== B.pack) {   // a fresh group steps up
    if (packSize() > B.pack && B.t > 1) addFx({ kind: 'balloon', who: 'mob', text: `×${packSize()}`, max: 1.6 });
    B.pack = packSize();
  }

  B.swingT += dt;
  if (B.swingT >= BAL.swing) {
    B.swingT -= BAL.swing;
    const crit = Math.random() < BAL.crit;
    const dmg = heroAtk() * (crit ? BAL.critMult : 1) * (0.9 + Math.random() * 0.2);
    B.mobDmg += dmg; B.pose = 1; B.hitT = 0.12; B.slashSeed = Math.random();
    addFx({ kind: 'slash', a: B.slashSeed, max: 0.28, crit });
    addFx({ kind: 'num', text: fmt(dmg), crit, x: 0.72 + Math.random() * 0.08, y: 0.36, max: 0.85 });
    if (crit) { B.shakeT = 0.2; B.invertT = 0.07; }
    if (B.mobDmg >= targetHp()) killTarget();
  }
  if (B.boss) {
    B.boss.swingT += dt;
    if (B.boss.swingT >= BAL.bossSwing) {
      B.boss.swingT -= BAL.bossSwing;
      const d = bossDps(B.boss.b) * BAL.bossSwing * (0.85 + Math.random() * 0.3);
      B.boss.heroDmg += d; B.heroHurt = 0.15;
      addFx({ kind: 'num', text: fmt(d), hurt: true, x: 0.27, y: 0.36, max: 0.85 });
      if (B.boss.heroDmg >= heroHp()) bossLost();
    }
  }
}

function killTarget() {
  B.deadT = 0.001;
  addFx({ kind: 'burst', a: Math.random(), max: 0.35 });
  if (B.boss) return bossWon();
  const g = goldBase(S.field) * B.pack;
  let gold = g, jackpot = false;
  if (Math.random() < BAL.bonusChance) gold += g;
  if (Math.random() < BAL.jackpotChance) { gold += g * BAL.jackpotMult; jackpot = true; }
  S.gold += gold; S.kills += B.pack;
  openNext();
  addFx({ kind: 'gold', text: '+' + fmt(gold), x: 0.72, y: 0.7, max: 1 });
  if (jackpot) { B.invertT = 0.12; say(`Jackpot: +${fmt(gold)} gold.`); }
}

function openNext() {
  if (S.field !== S.open || S.kills < BAL.unlockKills) return;
  S.open++;
  say(`Zone ${S.open + 1} unlocked: ${fieldName(S.open)}.`);
}
function startBoss(b = S.boss) {
  if (B.boss || b > S.down) return;
  if (b !== S.boss) S.dry = 0;
  S.boss = b; S.farm = true;
  B.boss = { b, heroDmg: 0, swingT: 0 };
  B.mobDmg = 0; B.deadT = 0; B.swingT = 0;
  say(`Fighting ${bossName(b)}.`);
  save(); render();
}
function leaveBoss() {
  if (!B.boss) return;
  S.farm = false; B.boss = null; B.mobDmg = 0; B.deadT = 0;
  say(`Left ${bossName(S.boss)}.`);
  save(); render();
}
// A drop lands as the spare for its slot, unless you already hold that tier or better: then it is lost.
function giveDrop(key, t) {
  const it = S[key];
  if (t <= Math.max(it.tier, it.drop ? it.drop.tier : -1)) return true;
  it.drop = { tier: t, plus: 0, fails: 0 }; return false;
}
// Bosses pay no gold. Every kill rolls once for gear and once for stat points (no pity). The first kill also opens the next boss.
function bossKill(b) {
  const first = b === S.down; if (first) S.down++;
  const pts = Math.random() < BAL.statChance ? statPts(b) : 0;
  if (pts) addPts(pts);
  S.dry++;
  if (Math.random() >= dropChance(b)) return { first, pts };
  const key = Math.random() < 0.5 ? 'weapon' : 'armor', dupe = giveDrop(key, b + 1), dry = S.dry;
  S.dry = 0;
  return { first, pts, key, dupe, dry };
}
function bossWon() {   // the boss rises again after a short gap
  const b = B.boss.b, t = b + 1, r = bossKill(b);
  B.boss = { b, heroDmg: 0, swingT: -BAL.bossGap };
  const piece = r.key && `${tierName(t)} ${GEAR[r.key].noun}`, pts = r.pts ? ` +${r.pts} stat points.` : '';
  if (r.pts) addFx({ kind: 'gold', text: `+${r.pts} pts`, x: 0.72, y: 0.7, max: 1.4 });
  if (r.key && !r.dupe) {
    splashResult({ kick: `${bossName(b)} · kill ${r.dry}`, word: 'Drop', white: true,
      line: piece, sub: `Added as spare.${r.first ? ` ${bossName(S.down)} unlocked.` : ''}${pts}` });
    say(`${piece} dropped. Added as spare.${pts}`);
  } else if (r.first) {
    splashResult({ kick: bossName(b), word: 'Beaten', white: true,
      line: r.key ? `${piece} dropped, already held.` : '', sub: `${bossName(S.down)} unlocked.${pts}` });
    say(`${bossName(S.down)} unlocked.${pts}`);
  } else if (r.key) {
    say(`${piece} dropped, already held.${pts}`);
  } else say(r.pts ? pts.trim() : `No drop. ${S.dry} kill${S.dry > 1 ? 's' : ''} since the last.`);
  save(); render();
}
function bossLost() {
  const b = B.boss.b, name = bossName(b);
  S.farm = false; B.boss = null; B.mobDmg = 0;
  splashResult({ kick: name, word: 'Defeated', white: false,
    line: '', sub: needRead(b) });
  say(`Lost to ${name}.`);
  save(); render();
}

// ---------- Battle rendering ----------
function drawBattle() {
  const [ctx, w, h] = fitCanvas(battle);
  ctx.save();
  if (B.shakeT && !reduceMotion) ctx.translate((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7);
  const ground = h * 0.8, zc = ZONE_COL[S.field % ZONE_COL.length];
  ctx.fillStyle = mix(zc[0], PAPER, 0.4); ctx.fillRect(-10, -10, w + 20, ground + 10);
  backdrop(ctx, w, h, ground, S.field, B.t);
  ctx.fillStyle = zc[1]; ctx.fillRect(-10, ground, w + 20, h - ground + 10);          // ground slab in the island's dark tone
  ctx.fillStyle = zc[0]; ctx.fillRect(-10, ground, w + 20, 5);   // lit top edge, like the island tiles' top face
  ctx.fillStyle = INK; ctx.fillRect(-10, ground, w + 20, 2); ctx.fillRect(-10, ground + 5, w + 20, 1);

  // lunge speedlines behind the hero
  if (B.pose > 0.4) { ctx.save(); ctx.globalAlpha = (B.pose - 0.4) * 1.5; ctx.fillStyle = INK; for (let i = 0; i < 12; i++) { const yy = h * 0.22 + i * h * 0.04; ctx.fillRect(w * 0.02, yy, w * (0.18 + wob(i, 0.08)), 1.2); } ctx.restore(); }

  const s = Math.min(w / 360, h / 290) * 1.15;
  drawHero(ctx, w * 0.26, ground, s, B.pose, B.t, B.heroHurt > 0);
  if (B.boss) drawMob(ctx, w * 0.72, ground, s, B.boss.b, B.t, B.hitT > 0, B.deadT || 0, true);
  else for (let i = B.pack - 1; i >= 0; i--) {   // back of the pack first; the front one stands where a lone mob would
    const k = (B.pack > 1 ? 0.8 : 1) - i * 0.08, gap = Math.min(0.12, 0.26 / Math.max(1, B.pack - 1));
    drawMob(ctx, w * (0.72 + i * gap) + (i % 2 ? 0 : -6 * s), ground, s * k, S.field, B.t + i * 1.3, B.hitT > 0, B.deadT || 0, false);
  }

  // HP: a hairline gauge, enemy right, hero left during a boss
  const tH = targetHp(), left = Math.max(0, 1 - B.mobDmg / tH);
  gauge(ctx, w * 0.52, 16, w * 0.44, left, 'right', B.boss ? bossName(B.boss.b) : field(S.field)[1] + (B.pack > 1 ? ` ×${B.pack}` : ''), fmt(tH * left));
  if (B.boss) { const hp = heroHp(), hl = Math.max(0, 1 - B.boss.heroDmg / hp); gauge(ctx, w * 0.04, 16, w * 0.44, hl, 'left', 'You', fmt(hp * hl)); }

  for (const f of B.fx) {
    const p = f.life / f.max;
    ctx.globalAlpha = p > 0.7 ? (1 - p) / 0.3 : 1;
    if (f.kind === 'slash' || f.kind === 'burst') {
      const z = zoom(s * (B.boss ? 1.5 : 1)), cy = ground - 8 * z, k = 16 * z;
      if (f.kind === 'burst') { ctx.globalAlpha = 1; fxSpr(ctx, 'ring', w * 0.72, cy, k * (1.2 + p)); fxSpr(ctx, 'dirt', w * 0.72, cy, k * (1 + p * 0.6), f.a * 6); }
      else if (f.crit) { fxSpr(ctx, 'scratch', w * 0.72, cy, k * 2); fxSpr(ctx, 'star', w * 0.72, cy, k * 1.5); }
      else fxSpr(ctx, 'slash', w * 0.72, cy, k * 1.6, 0.2 + f.a * 0.6);
    }
    if (f.kind === 'num') numText(ctx, f.text, f.x * w, f.y * h - p * 26, f.crit ? 34 : 20, f.hurt ? PAPER : INK, f.hurt ? INK : PAPER, f.crit ? -0.08 : 0);
    if (f.kind === 'gold') numText(ctx, f.text, f.x * w, f.y * h - p * 22 + 30, 15, GOLD, INK, 0, UI);
    if (f.kind === 'balloon') { ctx.globalAlpha = 1; const a = p > 0.8 ? (1 - p) / 0.2 : 1, hero = f.who === 'hero'; balloon(ctx, f.text, (hero ? 0.32 : 0.62) * w, h * 0.17, (hero ? 0.28 : 0.7) * w, h * 0.33, a); }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  // crit / jackpot: the whole panel inverts for a frame
  if (B.invertT && !reduceMotion) { ctx.save(); ctx.globalAlpha = 0.45; ctx.fillStyle = GOLD; ctx.fillRect(0, 0, w, h); ctx.restore(); }
}
function gauge(ctx, x, y, w, v, side, name, val) {
  ctx.fillStyle = INK; ctx.fillRect(x, y - 4, w, 8);
  const fw = (w - 2) * v; ctx.fillStyle = side === 'right' ? BLOOD : LEAF; ctx.fillRect(side === 'right' ? x + w - 1 - fw : x + 1, y - 3, fw, 6);
  ctx.font = `900 11.5px ${UI}`; ctx.textBaseline = 'top'; ctx.textAlign = side; ctx.lineJoin = 'round';
  const tx = side === 'right' ? x + w : x, txt = `${name.toUpperCase()}  ${val}`;
  ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.strokeText(txt, tx, y + 8);   // bone label, ink edge: reads on any sky
  ctx.fillStyle = PAPER; ctx.fillText(txt, tx, y + 8);
}

// ---------- Enhancement ----------
function attempt(fast) {
  const key = S.sel, it = cur(), spare = it !== S[key], cost = costOf(it);
  const miss = n => spare ? (it.fails = n) : (S.fails[key] = n), misses = () => spare ? it.fails : S.fails[key];
  if (it.plus >= BAL.maxPlus || S.gold < cost) return false;
  const before = it.plus, want = Number(S.multi);
  let tries = 0, wins = 0;
  while (tries < want && S.gold >= cost && it.plus < BAL.maxPlus) {
    S.gold -= cost; tries++;
    if (Math.random() < chanceAt(it.plus)) { it.plus++; wins++; miss(0); } else miss(misses() + 1);
  }
  const label = `${spare ? 'Spare ' : ''}${tierName(it.tier)} ${GEAR[key].noun}`, col = TIER_COL[it.tier % TIER_COL.length];
  // Most results play on the card; the full splash is kept for big moments: a long-shot win or a milestone +10/+15/+20
  const big = wins > 0 && (chanceAt(before) < 0.1 || [10, 15, 20].some(m => before < m && it.plus >= m));
  if (!big) cardResult(spare ? `spare-${key}` : `gear-${key}`, wins > 0, wins ? `+${it.plus}` : tries === 1 ? 'Failed' : `0/${tries}`, col,
    tries > 1 ? `${wins}/${tries} hit · −${fmt(cost * tries)} g` : '');
  else splashAttempt({
    kick: tries === 1 ? `${label} +${before} to +${before + 1}` : `${label} · ${tries} tries`,
    fast, odds: chanceAt(before), line: '', win: wins > 0, col,
    word: wins ? `+${it.plus}` : tries === 1 ? 'Failed' : `0 / ${tries}`,
    sub: wins ? (tries > 1 ? `${wins} of ${tries} hit · ` : '') + `${GEAR[key].stat} ${fmt(gearPower(key, it))}` : `−${fmt(cost * tries)} gold · ${misses()} misses in a row`,
  });
  say(wins ? `${label} +${it.plus}.` : `${label} failed at +${it.plus}.`);
  save(); render();
  return true;
}

// Splash: black field, the odds held in silence with one line of verse, then the cut.
const splash = $('splash'), splashCopy = $('splash-copy'), splashArt = $('splash-art');
let splashTimer = 0;
function sizeSplash() {
  const a = document.querySelector('.actions').getBoundingClientRect(), p = $('page').getBoundingClientRect();
  splash.style.height = (a.top - p.top - parseFloat(getComputedStyle($('page')).getPropertyValue('--gutter'))) + 'px';
}
// col: speedline colour on a win (gear tier colour or gold), slash colour on a loss. odds: rarer wins get denser lines.
function paintSplash(mode, col, odds = 0.5) { // 'hold' | 'win' | 'lose'
  const [ctx, w, h] = fitCanvas(splashArt);
  ctx.clearRect(0, 0, w, h);
  if (mode === 'hold') { ctx.fillStyle = tone(ctx, mix(ZONE_COL[S.field % ZONE_COL.length][0], PAPER, 0.25), 9); ctx.fillRect(0, h * 0.62, w, h * 0.38); }
  if (mode === 'win') {
    const n = Math.round(70 + 110 * Math.min(1, Math.max(0, 1 - odds) ** 2));
    const c = col || GOLD, light = lum(c) > 0.35;
    speedlines(ctx, w, h, w / 2, h * 0.46, n, Math.min(w, h) * 0.32, Math.random() * 99, mix(c, light ? INK : PAPER, 0.35));
  }
  if (mode === 'lose') { // one diagonal cut through the plum
    taper(ctx, [[-20, h * 0.78], [w * 0.5, h * 0.42], [w + 20, h * 0.12]], 12, col || ACCENT);
  }
}
function openSplash() { sizeSplash(); splash.classList.remove('cut', 'lose'); splash.classList.add('on'); clearTimeout(splashTimer); }
function closeSplash() { splash.classList.remove('on', 'cut', 'white', 'lose'); clearTimeout(splashTimer); }
function winGround(col) {   // a win fills the splash with the gear's colour; '' resets to the CSS plum/bone
  splash.style.background = col || ''; splash.style.color = col ? (lum(col) > 0.45 ? INK : PAPER) : '';
}
function layout(kick, centerNodes, sub) {
  splashCopy.innerHTML = '';
  const c = el('div', 'center'); centerNodes.forEach(n => c.append(n));
  splashCopy.append(el('div', 'kick', kick, 'splash-head'), c, el('div', 'sub', sub || ''));
}
// Card result: the +N stamps onto the card over a tier-colour burst, or an ember slash cuts it and it shakes
function cardResult(id, win, word, col, sub = '') {
  const card = $(id);
  card.querySelector('.stamp')?.remove();
  const st = el('span', `stamp ${win ? 'hit' : 'miss'}`); st.setAttribute('aria-hidden', 'true');
  st.append(el('b', '', word)); if (sub) st.append(el('small', '', sub));
  st.style.setProperty('--stamp-col', lum(col) > 0.35 ? mix(col, INK, 0.45) : col);   // pale tiers darkened so the rays read on bone
  card.append(st);
  card.classList.remove('shake'); void card.offsetWidth; if (!win) card.classList.add('shake');
  setTimeout(() => st.remove(), 900);
}
function splashAttempt({ kick, odds, line, win, word, sub, fast, col }) {
  openSplash(); splash.classList.remove('white'); winGround(''); paintSplash('hold');
  layout(kick, [el('div', 'big', pct(odds)), el('div', 'line', line)], '');
  const hold = fast ? 120 : reduceMotion ? 200 : odds >= 1 ? 320 : 900;   // held button: skip the suspense
  splashTimer = setTimeout(() => {
    splash.classList.toggle('white', win); splash.classList.toggle('lose', !win); winGround(win ? col : ''); paintSplash(win ? 'win' : 'lose', win ? col : ACCENT, odds);
    layout(kick, [el('div', 'word', word)], sub);
    splash.classList.add('cut');
    if (win && !reduceMotion) { const pg = $('page'); pg.classList.remove('flash'); void pg.offsetWidth; pg.classList.add('flash'); }
    splashTimer = setTimeout(closeSplash, 1700);
  }, hold);
}
function splashResult({ kick, word, white, line, sub }) {
  openSplash(); splash.classList.toggle('white', white); splash.classList.toggle('lose', !white); winGround(white ? GOLD : ''); paintSplash(white ? 'win' : 'lose', white ? GOLD : BLOOD, 0.1);
  layout(kick, [el('div', 'word', word), el('div', 'line', line)], sub);
  splash.classList.add('cut');
  splashTimer = setTimeout(closeSplash, 2800);
}
function el(tag, cls, text, id) { const e = document.createElement(tag); e.className = cls; if (text != null) e.textContent = text; if (id) e.id = id; return e; }

// ---------- Map ----------
const avgHit = () => heroAtk() * (1 + BAL.crit * (BAL.critMult - 1));
const fmtSec = s => s < 120 ? `${Math.round(s)}s` : s < 7200 ? `${Math.round(s / 60)}m` : 'hours';
const goldPerSec = f => avgGold(f) * packAt(heroHp(), f) / (Math.ceil(mobHp(f) / avgHit()) * BAL.swing + 0.5);
function packRead(f) {
  const n = packAt(heroHp(), f);
  return n >= BAL.packMax ? `Pack ${n}/${BAL.packMax}.` : `Pack ${n}/${BAL.packMax}, ${n + 1} at ${fmt(threat(f) * (n + 1))} HP.`;
}
const winTime = b => Math.ceil(bossHp(b) / avgHit()) * BAL.swing;
const lastTime = b => Math.ceil(heroHp() / (bossDps(b) * BAL.bossSwing)) * BAL.bossSwing;
const canWin = b => winTime(b) <= lastTime(b);
const bossTarget = () => !B.boss && canWin(S.down) ? S.down : S.boss;   // the Boss button pushes on when it can, else farms
function needRead(b) {   // what wins: ATK enough to kill before you fall, or HP enough to outlast the boss
  const hit = bossDps(b) * BAL.bossSwing, hits = Math.max(1, Math.floor(lastTime(b) / BAL.swing));
  const atk = heroAtk() * bossHp(b) / hits / avgHit(), hp = hit * Math.ceil(winTime(b) / BAL.bossSwing);
  return `Need ATK ${fmt(atk)} or HP ${fmt(hp)} (now ${fmt(heroAtk())} / ${fmt(heroHp())}).`;
}
function fightRead(b) { // rough read of the boss fight at current gear
  const win = winTime(b), last = lastTime(b);
  return win <= last ? `Win in ~${fmtSec(win)}.` : `Lose: you last ${fmtSec(last)}, need ${fmtSec(win)}. ${needRead(b)}`;
}
function card(cls, num, title, state, rows) {
  const li = el('li', `zone ${cls}`), h = el('div', 'zone-h');
  h.append(el('span', 'label', num), el('b', '', title), el('span', 'label state', state));
  const dl = el('dl', 'foe');
  for (const [k, name, detail] of rows) { const dd = el('dd', ''); dd.append(el('strong', '', name), el('br', ''), detail); dl.append(el('dt', '', k), dd); }
  li.append(h, dl); return li;
}
function renderMap() {
  $('map-you').textContent = `ATK ${fmt(heroAtk())} · HP ${fmt(heroHp())} · ${fmt(goldPerSec(S.field))} gold/s`;
  $('zones').innerHTML = ''; $('bosses').innerHTML = '';
  for (let f = 0; f < Math.max(FIELDS.length, S.open + 2); f++) {
    const st = f === S.field ? 'here' : f <= S.open ? 'open' : 'locked';
    const li = card(st, `Zone ${f + 1}`, fieldName(f), st === 'here' ? 'Here' : st === 'open' ? 'Open' : 'Locked',
      [['Mob', field(f)[1], `${fmt(mobHp(f))} HP · ${fmt(goldBase(f))} gold per kill`]]);
    const isle = el('img', 'isle'); isle.alt = ''; isle.src = `assets/islands/${String(f % FIELDS.length).padStart(2, '0')}.png`;   // drawn by tools/islands.py
    li.insertBefore(isle, li.children[1]);
    const swings = Math.ceil(mobHp(f) / avgHit());
    li.append(el('p', 'read', f === S.open + 1 ? `Unlocks at ${BAL.unlockKills} kills in Zone ${S.open + 1}.` : `${swings} swing${swings > 1 ? 's' : ''} per kill. ${packRead(f)} ~${fmt(goldPerSec(f))} gold/s.`));
    if (st === 'open') { const go = el('button', 'go primary', 'Go'); go.disabled = !!B.boss; go.onclick = () => travel(f); li.append(go); }
    $('zones').append(li);
  }
  for (let b = 0; b < Math.max(FIELDS.length, S.down + 1); b++) {
    const st = b < S.down ? 'open' : b === S.down ? 'here' : 'locked';
    const li = card(st, `Boss ${b + 1}`, bossName(b), st === 'here' ? 'Next' : st === 'open' ? 'Beaten' : 'Locked',
      [['Hits', `${fmt(bossDps(b) * BAL.bossSwing)} per hit`, `${fmt(bossHp(b))} HP`],
       ['Drop', `${pct(dropChance(b))} per kill`, `${tierName(b + 1)} Blade or Coat`],
       ['Stats', `${pct(BAL.statChance)} per kill`, `${fmt(statPts(b))} stat points`]]);
    const art = el('canvas', 'boss-art'); art.setAttribute('aria-hidden', 'true'); li.insertBefore(art, li.children[1]);
    art.width = art.height = 192; const c = art.getContext('2d'); c.scale(2, 2); drawMob(c, 48, 92, 0.35, b, 0, false, 0, true);   // fixed size: the list may be hidden when drawn
    const win = canWin(b), read = el('p', `read ${win ? 'win' : 'lose'}`);
    read.append(el('span', 'verdict', win ? 'Win' : 'Lose'), ' ', fightRead(b).replace(/^(Win|Lose):? ?/, ''));
    li.append(read);
    if (b <= S.down) {
      const on = !!B.boss && B.boss.b === b, go = el('button', `go${win && !on ? ' primary' : ''}`, on ? 'Fighting' : 'Fight');
      go.disabled = on; go.onclick = () => { mapDlg.close(); leaveBoss(); startBoss(b); };
      li.append(go);
    }
    $('bosses').append(li);
  }
}
function travel(f) {
  if (B.boss || f > S.open) return;
  S.field = f; S.kills = 0; Object.assign(B, { mobDmg: 0, deadT: 0, fx: [] });
  mapDlg.close(); say(`Travelled to Zone ${f + 1}.`); save(); render();
}
const mapDlg = $('map');
$('map-open').addEventListener('click', () => { closeSplash(); renderMap(); mapDlg.showModal(); });
$('map-close').addEventListener('click', () => mapDlg.close());
const mapTabs = document.querySelectorAll('.map-tabs button');
mapTabs.forEach(b => b.addEventListener('click', () => {
  mapTabs.forEach(t => { const on = t === b; t.setAttribute('aria-pressed', String(on)); $(t.dataset.tab).hidden = !on; });
  mapDlg.scrollTop = 0;
}));

// ---------- UI ----------
const say = t => { $('narration').textContent = t; };
function render() {
  $('fieldName').textContent = fieldName(S.field);
  $('chapter').textContent = S.field === S.open ? `Zone ${S.field + 1} · ${Math.min(S.kills, BAL.unlockKills)}/${BAL.unlockKills} kills` : `Zone ${S.field + 1} · ${fmt(S.kills)} kills`;
  $('gold').textContent = fmt(S.gold);
  for (const key of ['weapon', 'armor']) {
    const it = S[key], cost = costOf(it), sel = S.sel === key;
    $(`${key}-name`).textContent = `${tierName(it.tier)} ${GEAR[key].noun}`;
    $(`${key}-stat`).textContent = `${GEAR[key].stat} ${fmt(gearPower(key, it))}`;
    $(`${key}-pct`).textContent = it.plus >= BAL.maxPlus ? 'Max' : pct(chanceAt(it.plus));
    $(`${key}-cost`).textContent = it.plus >= BAL.maxPlus ? '' : `${fmt(cost)} g / try`;
    const f = S.fails[key];
    $(`${key}-tally`).textContent = f ? `, ${f} misses in a row` : '';
    const sp = it.drop, spareSel = sel && S.spare && !!sp;
    $(`gear-${key}`).setAttribute('aria-pressed', String(sel && !spareSel));
    $(`spare-${key}`).hidden = !sp;
    if (sp) {
      const pick = $(`pick-${key}`);
      pick.setAttribute('aria-pressed', String(spareSel));
      pick.textContent = `Spare ${tierName(sp.tier)} +${sp.plus} · ${sp.plus >= BAL.maxPlus ? 'Max' : pct(chanceAt(sp.plus))}`;
      const d = gearPower(key, sp) - gearPower(key, it), eq = $(`equip-${key}`);
      eq.replaceChildren('Equip', el('small', '', `${GEAR[key].stat} ${d >= 0 ? '+' : '−'}${fmt(Math.abs(d))}`)); eq.classList.toggle('worse', d < 0);
      eq.setAttribute('aria-label', `Equip spare: ${GEAR[key].stat} ${d >= 0 ? 'up' : 'down'} ${fmt(Math.abs(d))}`);
      pick.setAttribute('aria-label', `Spare ${tierName(sp.tier)} ${GEAR[key].noun} +${sp.plus}, ${GEAR[key].stat} ${fmt(gearPower(key, sp))}`);
    }
    const [ctx, w, h] = fitCanvas($(`${key}-art`));
    drawGear(ctx, w, h, key, it, f, false);
    // a cold streak warms the card: the chance you'd have hit by now
    $(`gear-${key}`).style.setProperty('--heat', it.plus >= BAL.maxPlus ? 0 : (1 - (1 - chanceAt(it.plus)) ** f).toFixed(2));
  }
  const it = cur(), cost = costOf(it), maxed = it.plus >= BAL.maxPlus, noun = (it !== S[S.sel] ? 'Spare ' : '') + GEAR[S.sel].noun;
  $('attempt').disabled = maxed || S.gold < cost;
  $('attempt-sub').textContent = maxed ? `${noun} maxed` : S.gold < cost ? `Need ${fmt(cost - S.gold)} more gold` : `${noun} · ${pct(chanceAt(it.plus))} · ${Number(S.multi) > 1 ? `×${S.multi} · ${fmt(cost * S.multi)} g` : `${fmt(cost)} g`}`;
  $('stats').hidden = !S.stat.pts;
  const split = $('split'), hpPts = S.stat.pts - S.stat.atk;
  split.max = S.stat.pts; split.disabled = !!B.boss;
  if (document.activeElement !== split) split.value = S.stat.atk;   // don't fight a drag in progress
  $('stat-hp').textContent = `HP +${fmt(hpPts * BAL.ptHp)}`;
  $('stat-atk').textContent = `ATK +${fmt(S.stat.atk)}`;
  $('stat-note').textContent = B.boss ? `${fmt(S.stat.pts)} points · locked in a fight` : `${fmt(S.stat.pts)} points · drag to split`;
  $('boss').querySelector('b').textContent = B.boss ? 'Leave' : 'Boss';
  const tb = bossTarget(), ready = !B.boss && canWin(tb);
  const sub = $('boss-sub'); sub.textContent = B.boss ? `${pct(dropChance(B.boss.b))} drop · ${S.dry} kills` : `${bossName(tb)} · ${ready ? `~${fmtSec(winTime(tb))}` : 'too strong'}`;
  if (ready) sub.prepend(el('span', 'verdict', 'Win'), ' ');
}

$('split').addEventListener('input', e => { if (B.boss) return; S.stat.atk = Math.max(0, Math.min(S.stat.pts, Number(e.target.value))); render(); });
$('split').addEventListener('change', save);
for (const key of ['weapon', 'armor']) {
  $(`gear-${key}`).addEventListener('click', () => { S.sel = key; S.spare = false; render(); });
  $(`pick-${key}`).addEventListener('click', () => { S.sel = key; S.spare = true; render(); });
  $(`equip-${key}`).addEventListener('click', () => equip(key));
}
function equip(key) {   // spare and worn trade places; + levels and miss streaks are kept
  const it = S[key], sp = it.drop;
  if (!sp) return;
  S[key] = { tier: sp.tier, plus: sp.plus, drop: { tier: it.tier, plus: it.plus, fails: S.fails[key] } };
  S.fails[key] = sp.fails || 0; S.sel = key; S.spare = false;
  say(`Equipped ${tierName(sp.tier)} ${GEAR[key].noun} +${sp.plus}.`);
  save(); render();
}
// Tap = one attempt. Hold = keep attempting until released, out of gold, or maxed.
let holdT = 0;
const stopHold = () => { clearTimeout(holdT); holdT = 0; attemptBtn.classList.remove('holding'); };
const holdLoop = () => { attemptBtn.classList.add('holding'); holdT = attempt(true) ? setTimeout(holdLoop, BAL.holdEvery) : (attemptBtn.classList.remove('holding'), 0); };
const attemptBtn = $('attempt');
attemptBtn.addEventListener('pointerdown', e => {
  if (e.button || attemptBtn.disabled) return;
  attemptBtn.setPointerCapture(e.pointerId);   // the splash opens on top; keep the release on the button
  closeSplash(); attempt();
  holdT = setTimeout(holdLoop, BAL.holdDelay);
});
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) attemptBtn.addEventListener(ev, stopHold);
attemptBtn.addEventListener('click', e => { if (e.detail === 0) { closeSplash(); attempt(); } });   // keyboard
attemptBtn.addEventListener('contextmenu', e => e.preventDefault());
$('boss').addEventListener('click', () => { closeSplash(); B.boss ? leaveBoss() : startBoss(bossTarget()); });
splash.addEventListener('click', closeSplash);
const multiBtns = document.querySelectorAll('.multi button[data-n]');
const syncMulti = () => multiBtns.forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.n) === Number(S.multi))));
multiBtns.forEach(b => b.addEventListener('click', () => { S.multi = Number(b.dataset.n); syncMulti(); save(); }));
syncMulti();
$('reset').addEventListener('click', () => {
  if (!confirm('Wipe save? All progress is lost.')) return;
  S = fresh(); Object.assign(B, { mobDmg: 0, boss: null, deadT: 0, fx: [] });
  save(); render(); say('Save wiped.');
});
addEventListener('keydown', e => { if (e.key === 'Escape') closeSplash(); });

// ---------- Offline earnings ----------
// Runs on load and whenever the tab comes back: a restored or unfrozen tab does not reload,
// and the loop does not run while hidden, so time away is credited here either way.
function catchUp() {
  const away = Math.min((Date.now() - S.last) / 1000, BAL.offlineCapSec);
  S.last = Date.now();
  if (away < 2) return;
  const show = away > 60, fighting = !!B.boss;
  if (fighting) { B.boss = null; B.mobDmg = 0; }   // a fight in progress is replaced by the simulated ones
  if (S.farm && winTime(S.boss) <= lastTime(S.boss)) {   // farming a boss you can beat: keep farming it
    const b = S.boss, fights = Math.floor(away / (winTime(b) + BAL.bossGap)), got = [];
    let dupes = 0, pts = 0;
    for (let i = 0; i < fights; i++) { const r = bossKill(b); pts += r.pts; if (r.key) r.dupe ? dupes++ : got.push(`${tierName(b + 1)} ${GEAR[r.key].noun}`); }
    const m = Math.round(away / 60);
    if (show) requestAnimationFrame(() => splashResult({ kick: `Away ${m >= 60 ? Math.floor(m / 60) + 'h ' : ''}${m % 60}m`, word: got.length || pts ? 'Drop' : 'No drop', white: got.length + pts > 0,
      line: [...new Set(got), pts && `+${fmt(pts)} stat points`].filter(Boolean).join(', ') || (dupes ? `${dupes} drop${dupes > 1 ? 's' : ''}, already held.` : ''), sub: `${fights} ${bossName(b)} kills.` }));
  } else {
  const killTime = Math.max(BAL.swing, Math.ceil(mobHp(S.field) / heroAtk()) * BAL.swing) + 0.5;
  const pack = packSize(), kills = Math.floor(away / killTime) * pack, gold = kills * avgGold(S.field);
  S.gold += gold; S.kills += kills; openNext();
  const m = Math.round(away / 60);
  if (show) requestAnimationFrame(() => splashResult({ kick: `Away ${m >= 60 ? Math.floor(m / 60) + 'h ' : ''}${m % 60}m`, word: '+' + fmt(gold), white: true,
    line: '', sub: `${kills} kills.` }));
  }
  if (S.farm && (fighting || !B.boss)) requestAnimationFrame(() => startBoss(S.boss));   // pick the hunt back up
  save(); render();
}
const firstRun = !S.seen;
S.seen = true;
if (firstRun) S.last = Date.now(); else catchUp();
if (S.farm && !B.boss) requestAnimationFrame(() => startBoss(S.boss));
say(firstRun ? 'Kills earn gold. Spend it on attempts.' : '');
save();

// ---------- Loop ----------
let prev = performance.now(), saveT = 0, uiT = 0;
function frame(now) {
  const dt = Math.min((now - prev) / 1000, 0.25); prev = now;
  step(dt); drawBattle();
  uiT += dt; if (uiT > 0.25) { uiT = 0; render(); }
  saveT += dt; if (saveT > 3) { saveT = 0; save(); }
  requestAnimationFrame(frame);
}
addEventListener('beforeunload', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); else catchUp(); });
addEventListener('pageshow', e => { if (e.persisted) catchUp(); });   // tab restored from the back/forward cache
document.fonts.ready.then(render);
render();
requestAnimationFrame(frame);

// Self-check of the progression math
console.assert(chanceAt(0) === 1 && chanceAt(3) === 0.3 && chanceAt(19) === 0.015 && chanceAt(20) === 0, 'chance steps');
console.assert(Math.abs(plusMult(20) - 17.25) < 1e-9 && Math.abs(plusMult(10) - 2.375) < 1e-9, 'plus growth');
console.assert(gearPower('weapon', { tier: 1, plus: 0 }) < gearPower('weapon', { tier: 0, plus: 20 }), 'new tier +0 weaker than old +20');
console.assert(packAt(0, 0) === 1 && packAt(threat(3) * 2.5, 3) === 2 && packAt(1e30, 0) === BAL.packMax, 'pack size');
{ const keep = S.stat; S.stat = { pts: 10, atk: 3 }; addPts(10); console.assert(S.stat.pts === 20 && S.stat.atk === 6, 'new points follow the split'); S.stat = keep; }
console.assert(TIERS.length >= FIELDS.length + 1, 'every boss drop has a tier name');
