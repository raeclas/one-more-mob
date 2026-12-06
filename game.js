// ---------- Balance knobs (tune while playtesting) ----------
const BAL = {
  mobHp: 40, zoneGrowth: 1.75,          // mob HP and gold per zone: about two zones per gear tier
  gold: 5,                              // base gold per kill, grows with zoneGrowth
  unlockKills: 25,                      // kills in your newest zone to open the next
  threat: 60, packMax: 5,               // pack size = HP / threat, threat grows with zoneGrowth; the Blade cleaves the whole pack
  bonusChance: 0.2, jackpotChance: 0.05, jackpotMult: 20,
  bossHp: 2000, bossDps: 20,            // boss b grows with tierGrowth: wants tier-b gear near +15
  wallJump: 2.2, wallStep: 1.1,         // the wall: bosses 8-12 each take x2.2 longer than the last, then x1.1 (shape of the reference map's kill times)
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
  bagSize: 8,                           // items waiting in the bag (boss drops, gear you took off)
  bookStep: 1.02, bookMilestone: 1.1, bookEvery: 10,   // Bestiary: every tier x1.02 ATK and HP, every 10th tier a further x1.1
  bookOpen: 2,                          // bosses beaten before the Bestiary opens (kills before then still count)
  autoOpen: 3, autoEvery: 10,           // Auto-forge: opens after this many bosses (moves to the first Retire once that exists); one attempt every autoEvery s
};
// Dev tools: open the game with ?dev in the URL
const DEV = { on: new URLSearchParams(location.search).has('dev'), forge: '', drops: false, speed: 1 };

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
const wallAt = b => BAL.wallJump ** Math.min(Math.max(b - 6, 0), 5) * BAL.wallStep ** Math.max(b - 11, 0);
const bossHp = b => BAL.bossHp * BAL.tierGrowth ** b * wallAt(b);
const bossDps = b => BAL.bossDps * BAL.tierGrowth ** b / wallAt(b); // longer fights, same total damage taken
const dropChance = b => BAL.bossDrop[Math.min(b, BAL.bossDrop.length - 1)];
const statPts = b => Math.round(BAL.statPts * BAL.tierGrowth ** b);

const fmt = n => {
  if (n < 1000) return String(Math.floor(n));
  const u = ['K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
  const e = Math.min(Math.floor(Math.log10(n) / 3), u.length);
  const v = n / 1000 ** e;
  return (v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : Math.floor(v)) + u[e - 1];
};
// Bestiary: a creature page tiers up at 10, 100, 1,000... kills; a boss page at 1, 10, 100... wins. Never resets.
const BOOK_FIRST = { mob: 10, boss: 1 };
const tierOf = (k, first) => { let n = 0; for (let th = first; k >= th; th *= 10) n++; return n; };
const pct = c => c >= 1 ? '100%' : c >= 0.1 ? Math.round(c * 100) + '%' : (c * 100).toFixed(1) + '%';

// ---------- State ----------
const fresh = () => ({ v: 2, gold: 120, field: 0, open: 0, down: 0, kills: 0,
  weapon: { tier: 0, plus: 0, fails: 0 }, armor: { tier: 0, plus: 0, fails: 0 },   // worn items; fails = misses in a row
  bag: [], bagNew: false,            // bag items { key, tier, plus, fails }
  sel: 'weapon', multi: 1, last: Date.now(), seen: false,
  boss: 0, farm: false, dry: 0,      // boss = chosen boss, farm = fighting it on a loop, dry = kills since its last drop
  stat: { pts: 0, atk: 0 },          // stat points from bosses; atk of them go to ATK, the rest to HP
  book: { mob: Array(20).fill(0), boss: Array(20).fill(0) }, bookNew: false,
  auto: { on: false, t: 0, tries: 0, wins: 0, spent: 0, key: 'weapon', stop: 20, keep: 0 }, autoNew: false });   // Auto-forge: t = seconds towards the next try; key = the gear it works on; stops at +stop; never spends below keep gold   // Bestiary kills per creature and wins per boss, by zone
let S;
try { S = JSON.parse(localStorage.getItem('omm2')); } catch { S = null; }
if (!S || S.v !== 2) S = fresh();
if (S.down == null) { S.down = S.field; S.open = S.field; } // saves from before zones and bosses split
for (const k of ['weapon', 'armor']) if (typeof S[k].drop === 'number') S[k].drop = { tier: S[k].drop, plus: 0, fails: 0 }; // saves from before spares
if (S.boss == null) Object.assign(S, { boss: S.down, farm: false, dry: 0 });
if (!S.stat) S.stat = { pts: 0, atk: 0 };   // saves from before stat points
S.auto = { on: false, t: 0, tries: 0, wins: 0, spent: 0, key: S.sel, stop: BAL.maxPlus, keep: 0, ...S.auto };   // saves from before Auto-forge, or before its target, stop and keep
if (!S.book) S.book = { mob: Array(20).fill(0), boss: Array(20).fill(0) };   // saves from before the Bestiary
if (!S.bag) {   // saves from before the bag: spares move into it, miss streaks onto the items
  S.bag = [];
  for (const k of ['weapon', 'armor']) {
    const it = S[k]; it.fails = (S.fails && S.fails[k]) || 0;
    if (it.drop) S.bag.push({ key: k, tier: it.drop.tier, plus: it.drop.plus, fails: it.drop.fails || 0 });
    delete it.drop;
  }
  delete S.fails; delete S.spare;
}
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
const wob = (i, a = 1) => Math.sin(i * 12.9898 + 4.1) * a;
const UI = '"Zen Kaku Gothic New", sans-serif', TITLE = '"Shippori Mincho B1", serif';

// Canvas numeral: Mincho with a counter-colour stroke
function numText(ctx, text, x, y, size, fill, edge, rot = 0, font = TITLE) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.font = `800 ${size}px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.24; ctx.strokeStyle = edge; ctx.strokeText(text, 0, 0);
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
function fxSpr(ctx, n, cx, cy, size, rot = 0) {   // paper body, ink rim: reads on any zone sky and on a dark mob
  if (!SPR.fx) return;
  const o = size / 32, sx = FX[n] * 32;
  ctx.save(); ctx.imageSmoothingEnabled = false; ctx.translate(cx, cy); ctx.rotate(rot);
  for (const [dx, dy] of [[-o, 0], [o, 0], [0, -o], [0, o], [-o, -o], [o, o], [-o, o], [o, -o]]) ctx.drawImage(SPR.fx[INK], sx, 0, 32, 32, dx - size / 2, dy - size / 2, size, size);
  ctx.drawImage(SPR.fx[PAPER], sx, 0, 32, 32, -size / 2, -size / 2, size, size); ctx.restore();
}

// A sprite in one colour with a 1px ink outline, like the island tiles
function rimmed(ctx, tile, x, y, z, col, flip = false, rim = INK) {   // rim: bone on a dark card
  for (const [dx, dy] of [[-z, 0], [z, 0], [0, -z], [0, z]]) spr(ctx, tile, x + dx, y + dy, z, rim, flip);
  spr(ctx, tile, x, y, z, col, flip);
}
// Hero: a knight with sword and shield. pose 0..1 = lunge
const HERO = [27, 0];
function drawHero(ctx, x, y, s, pose, t, hurt) {
  const z = zoom(s), hop = pose ? 0 : Math.sin(t * 2.4) > 0.6 ? z : 0;
  const hx = x + pose * 34 * s, hy = y - hop;
  if (ELTHEN) return elHero(ctx, hx, y, z, t, hurt);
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
function drawMob(ctx, x, y, s, f, t, hit, dead, boss, rim = INK) {
  // hit 0..1 (1 = just struck): knocked back and easing home; flashes bone for the first frames
  const z = zoom(s * (boss ? 1.5 : 1)), zc = Math.max(2, Math.round(z / 2)), hop = Math.sin(t * 2.6 + f) > 0.7 ? z : 0, mx = x + hit * hit * 12 * s;
  if (ELTHEN) return elMobDraw(ctx, mx, y, z, f, t, hit, dead, boss);
  ctx.save();
  if (dead) ctx.globalAlpha = Math.max(0, 1 - dead * 2.4);
  rimmed(ctx, MOBS[f % MOBS.length], mx, y - hop, z, hit > 0.6 ? PAPER : mix(ZONE_COL[f % ZONE_COL.length][0], INK, 0.45), true, rim);   // ink rim keeps a pack readable where sprites overlap
  if (boss) rimmed(ctx, CROWN, mx, y - hop - 16 * z + 6 * zc, zc, GOLD, false, rim);
  ctx.restore();
}

// ---------- Test art: Elthen's free sprites, only with ?elthen in the URL ----------
// ponytail: prototype; five mob sheets cycle across all 20 zones and the Minotaur stands in for every boss
const ELTHEN = new URLSearchParams(location.search).has('elthen');
// [row, frames] per animation; foot = the feet line in the cell; flip = sheet faces right, so mirror it to face the hero
// size: body heights differ a lot inside the same 32px cell (slime 8px, ghoul 23px), so small ones draw larger
const elMob = (src, n, size = 1, flip = true) => ({ src, cell: 32, foot: 31, size, flip, idle: [0, n[0]], atk: [2, n[2]], hurt: [3, n[3]], death: [4, n[4]] });
const EL = {
  hero: { src: 'adventurer', cell: 32, foot: 30, size: 1, idle: [0, 13], atk: [[2, 10], [3, 10], [4, 10]], hurt: [6, 4] },
  ghoul: elMob('ghoul', [4, 8, 6, 4, 6]), imp: elMob('imp', [7, 8, 6, 4, 6], 1.5), fire: elMob('fire', [8, 6, 8, 6, 8], 1.2),
  golem: elMob('golem', [5, 8, 7, 5, 5], 1.5), slime: elMob('slime', [4, 8, 7, 4, 7], 1.7),
  minotaur: { src: 'minotaur', cell: 96, foot: 63, size: 1, flip: false, idle: [10, 5], atk: [13, 9], hurt: [17, 3], death: [19, 6] },   // rows 10-19 face left
};
const EL_MOBS = ['ghoul', 'imp', 'fire', 'golem', 'slime'], ELIMG = {};
if (ELTHEN) for (const p of [...Object.values(EL).map(e => `elthen/${e.src}`), 'elthen/collectables', 'pimen/hit1', 'pimen/hit2', 'shikashi/icons'])
  ELIMG[p.split('/')[1]] = Object.assign(new Image(), { src: `assets/${p}.png` });
if (ELTHEN) ELIMG.icons.onload = () => render();   // gear cards only redraw on render
// Pimen hit sparks (CC-BY): 4 frames of 64x32 stacked down the sheet, starting at y0
const PFX = { hit1: 32, hit2: 0 };
let fxTmp;   // scratch canvas for tinting a spark frame
function elFx(ctx, n, p, x, y, k, tint) {   // tint = a colour: the blade band's hits land in the tier colour
  const im = ELIMG[n]; if (!im.naturalWidth) return;
  let src = im, sy = PFX[n] + Math.min(3, Math.floor(p * 4)) * 32;
  if (tint) {
    fxTmp ||= document.createElement('canvas'); fxTmp.width = 64; fxTmp.height = 32;
    const tx = fxTmp.getContext('2d'); tx.drawImage(im, 0, sy, 64, 32, 0, 0, 64, 32);
    tx.globalCompositeOperation = 'source-atop'; tx.globalAlpha = 0.9; tx.fillStyle = tint; tx.fillRect(0, 0, 64, 32);
    src = fxTmp; sy = 0;
  }
  ctx.save(); ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, 0, sy, 64, 32, Math.round(x - 32 * k), Math.round(y - 16 * k), 64 * k, 32 * k); ctx.restore();
}
// Shikashi icons (32x32 grid): swords on row 5, coats on row 7; tiers cycle through them
const SHI = { weapon: [[0, 5], [1, 5], [4, 5], [5, 5], [3, 5], [7, 5], [2, 5], [6, 5]], armor: [[6, 7], [7, 7], [5, 7], [4, 7], [8, 7], [13, 7]] };
function shiIcon(ctx, key, tier, cx, cy, z) {
  const im = ELIMG.icons; if (!im?.naturalWidth) return;
  const [c, r] = SHI[key][tier % SHI[key].length];
  ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(im, c * 32, r * 32, 32, 32, Math.round(cx - 16 * z), Math.round(cy - 16 * z), 32 * z, 32 * z); ctx.restore();
}
let elTmp;   // scratch canvas for the bone hit-flash
// one frame of an animation; t = seconds into it; x,y = feet; k = whole-pixel scale
function elFrame(ctx, key, [row, n], t, fps, x, y, k, { loop = true, flash = false, img } = {}) {
  const e = EL[key], im = img || ELIMG[e.src];
  if (!(im.naturalWidth || im instanceof HTMLCanvasElement)) return;   // recoloured sheets are canvases
  const c = e.cell, f = loop ? Math.floor(t * fps) % n : Math.min(n - 1, Math.max(0, Math.floor(t * fps)));
  let src = im, sx = f * c, sy = row * c;
  if (flash) {
    elTmp ||= document.createElement('canvas'); elTmp.width = elTmp.height = c;
    const tx = elTmp.getContext('2d'); tx.drawImage(im, sx, sy, c, c, 0, 0, c, c);
    const [col, a] = flash === true ? [PAPER, 1] : flash;   // true = a white hit flash; [colour, amount] = a tint
    tx.globalCompositeOperation = 'source-atop'; tx.globalAlpha = a; tx.fillStyle = col; tx.fillRect(0, 0, c, c);
    src = elTmp; sx = sy = 0;
  }
  ctx.save(); ctx.imageSmoothingEnabled = false; ctx.translate(Math.round(x), Math.round(y)); if (e.flip) ctx.scale(-1, 1);
  ctx.drawImage(src, sx, sy, c, c, -c * k / 2, -(e.foot + 1) * k, c * k, c * k); ctx.restore();
}
// Blade bands (test art): the hero's blade wears its tier colour, and every 5 levels adds an effect;
// a new tier brings a new sword and starts the cycle again. +5 coloured trail, +10 pulsing glow, +15 sparks, +20 steady aura
const BLADE = { '50565d': 0.25, '7e8590': 0.5, '9299a4': 0.7, 'f1f0fd': 1 }, TRAIL = { 'd4d4d7': 0.8, 'ffffff': 1 };   // the sheet's blade greys and slash-trail whites
const band = it => Math.min(4, Math.floor(it.plus / 5)), heroSheets = {};
function heroSheet(tier, trail) {   // the adventurer sheet recoloured once per tier, plus a blade-only mask for the glow
  const id = (tier % TIER_COL.length) + (trail ? 't' : ''), im = ELIMG.adventurer;
  if (heroSheets[id]) return heroSheets[id];
  if (!im.naturalWidth) return { sheet: im };
  const c = document.createElement('canvas'), m = document.createElement('canvas'); c.width = m.width = im.width; c.height = m.height = im.height;
  const x = c.getContext('2d'); x.drawImage(im, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data, md = new ImageData(c.width, c.height);
  const col = TIER_COL[tier % TIER_COL.length], rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const hex = ((p[i] << 16) | (p[i + 1] << 8) | p[i + 2]).toString(16).padStart(6, '0'), L = BLADE[hex], T = trail && TRAIL[hex];
    if (L == null && !T) continue;
    const out = rgb(L == null ? mix(col, '#ffffff', T * 0.4) : L < 1 ? mix('#000000', col, Math.min(1, 0.3 + L)) : mix(col, '#ffffff', 0.55));
    p.set(out, i);
    if (L != null) { md.data.set(out, i); md.data[i + 3] = 255; }
  }
  x.putImageData(d, 0, 0); m.getContext('2d').putImageData(md, 0, 0);
  return heroSheets[id] = { sheet: c, mask: m };
}
function elHero(ctx, x, y, z, t, hurt) {
  const k = Math.max(2, Math.round(z * 0.75)), at = (B.swingT + 0.2) % BAL.swing;   // the attack starts 0.2 s before the hit lands on its 4th frame
  const b = band(S.weapon), hs = heroSheet(S.weapon.tier, b >= 1), col = TIER_COL[S.weapon.tier % TIER_COL.length];
  const [anim, tt, fps, loop] = hurt ? [EL.hero.hurt, 0.15 - B.heroHurt, 26, false] : at < 0.5 ? [EL.hero.atk[(B.swings || 0) % 3], at, 20, false] : [EL.hero.idle, t, 8, true];
  elFrame(ctx, 'hero', anim, tt, fps, x, y, k, { loop, img: hs.sheet });
  if (b < 2 || !hs.mask) return;
  for (let j = 0, n = b >= 4 ? 7 : 4; j < n; j++) {   // motes drift up from the blade hand, so the band shows even while the hero stands idle
    const ph = (t * 0.5 + j / n) % 1, q = Math.max(3, Math.round(k * (1.6 - ph)));
    ctx.globalAlpha = Math.min(1, (1 - ph) * 1.6); ctx.fillStyle = j % 2 ? col : mix(col, '#ffffff', 0.6);
    ctx.fillRect(Math.round(x + (5 + Math.sin(j * 2.3 + t * 1.7) * 7) * k), Math.round(y - (4 + ph * 20) * k), q, q);
  }
  ctx.globalAlpha = 1;
  ctx.save(); ctx.shadowColor = mix(col, "#ffffff", 0.3); ctx.shadowBlur = k * (b >= 4 ? 8 : 6);
  ctx.globalAlpha = b >= 4 ? 1 : reduceMotion ? 0.5 : 0.4 + 0.3 * Math.sin(t * 3);   // +10 pulses; +20 holds steady and brighter
  for (let i = b >= 4 ? 3 : 2; i > 0; i--) elFrame(ctx, 'hero', anim, tt, fps, x, y, k, { loop, img: hs.mask });
  ctx.restore();
}
function elMobDraw(ctx, x, y, z, f, t, hit, dead, boss, haze) {
  const key = boss ? 'minotaur' : EL_MOBS[f % EL_MOBS.length], e = EL[key], k = Math.max(2, Math.round(z * (boss ? 0.4 : 0.75) * e.size));
  const lead = 0.45, bs = boss && B.boss ? B.boss.swingT - (BAL.bossSwing - lead) : -1;   // a boss winds up before its blow lands
  ctx.save();
  if (dead > 0.4) ctx.globalAlpha = Math.max(0, 1 - (dead - 0.4) * 10);
  if (dead) elFrame(ctx, key, e.death, dead, e.death[1] / 0.4, x, y, k, { loop: false });
  else if (hit > 0) elFrame(ctx, key, e.hurt, (1 - hit) * 0.12, e.hurt[1] / 0.2, x, y, k, { loop: false, flash: hit > 0.6 });
  else if (bs > 0) elFrame(ctx, key, e.atk, bs, e.atk[1] / lead, x, y, k, { loop: false });
  else elFrame(ctx, key, e.idle, t, 8, x, y, k, { flash: haze });
  ctx.restore();
}

// Gear art: a sprite per tier (20 blades; coats cycle through 6 armours). inv = draw the numeral and tally in paper (for a dark card).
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
  if (ELTHEN) {   // the card shows the band too: a glow that grows every 5 levels, gold at +20
    const b = band(it); ctx.save(); ctx.shadowColor = b >= 4 ? GOLD : TIER_COL[it.tier % TIER_COL.length]; ctx.shadowBlur = [0, 4, 8, 12, 16][b];
    for (let i = b >= 3 ? 2 : 1; i > 0; i--) shiIcon(ctx, key, it.tier, w / 2, h / 2 + 4, Math.max(2, Math.ceil(z / 2)));
    ctx.restore();
  } else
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
const bookTiers = () => ['mob', 'boss'].reduce((a, kind) => a + S.book[kind].reduce((t, k) => t + tierOf(k, BOOK_FIRST[kind]), 0), 0);
const bookMult = (T = bookTiers()) => BAL.bookStep ** T * BAL.bookMilestone ** Math.floor(T / BAL.bookEvery);
const bookOpen = () => S.down >= BAL.bookOpen;
const autoOpen = () => S.down >= BAL.autoOpen;
const heroAtk = () => (gearPower('weapon', S.weapon) + S.stat.atk) * bookMult();
const heroHp = () => (gearPower('armor', S.armor) + (S.stat.pts - S.stat.atk) * BAL.ptHp) * bookMult();
function addPts(n) {   // new points follow the current split (half and half for the first ones)
  const share = S.stat.pts ? S.stat.atk / S.stat.pts : 0.5;
  S.stat.pts += n; S.stat.atk = Math.round(S.stat.pts * share);
}
const targetHp = () => B.boss ? bossHp(B.boss.b) : mobHp(S.field);
const packSize = () => packAt(heroHp(), S.field);

function step(dt) {
  // hit-stop: on impact the picture holds for a few frames (v = 0); swings, kills and gold keep real time, so income is unchanged
  const v = B.stopT > 0 ? 0 : dt; B.stopT = Math.max(0, (B.stopT || 0) - dt);
  B.t += v;
  B.pose = Math.max(0, B.pose - v * 4);
  B.hitT = Math.max(0, B.hitT - v);
  B.heroHurt = Math.max(0, B.heroHurt - dt);
  B.shakeT = Math.max(0, B.shakeT - dt);
  B.invertT = Math.max(0, B.invertT - dt);
  for (const f of B.fx) f.life += v;
  B.fx = B.fx.filter(f => f.life < f.max);
  if (S.auto.on && autoOpen() && (S.auto.t += dt) >= BAL.autoEvery && !autoBusy()) { S.auto.t = 0; autoTry(); }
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
    B.mobDmg += dmg; B.pose = 1; B.hitT = 0.12; B.slashSeed = Math.random(); B.swings = (B.swings || 0) + 1;
    if (!reduceMotion) B.stopT = crit ? 0.09 : 0.05;
    addFx({ kind: 'slash', a: B.slashSeed, max: 0.28, crit });
    addFx({ kind: 'impact', a: B.slashSeed, max: crit ? 0.26 : 0.2, crit });
    if (ELTHEN && band(S.weapon) >= 1) addFx({ kind: 'arc', max: 0.22, crit });
    if (ELTHEN && band(S.weapon) >= 3) addFx({ kind: 'spark', a: Math.random(), max: crit ? 0.5 : 0.4, crit });
    // r = share of the target's HP this hit took: chip damage stays small, a one-shot is huge
    addFx({ kind: 'num', text: fmt(dmg), crit, r: dmg / targetHp(), dir: Math.random() < 0.5 ? -1 : 1, x: 0.72 + Math.random() * 0.08, y: 0.36, max: 0.85 });
    if (crit) { B.shakeT = 0.2; B.invertT = 0.07; }
    if (B.mobDmg >= targetHp()) killTarget();
  }
  if (B.boss) {
    B.boss.swingT += dt;
    if (B.boss.swingT >= BAL.bossSwing) {
      B.boss.swingT -= BAL.bossSwing;
      const d = bossDps(B.boss.b) * BAL.bossSwing * (0.85 + Math.random() * 0.3);
      B.boss.heroDmg += d; B.heroHurt = 0.15;
      addFx({ kind: 'num', text: fmt(d), hurt: true, r: 0, dir: -1, x: 0.27, y: 0.36, max: 0.85 });
      if (B.boss.heroDmg >= heroHp()) bossLost();
    }
  }
}

function killTarget() {
  B.deadT = 0.001;
  addFx({ kind: 'burst', a: Math.random(), max: 0.35, big: !!B.boss });   // a small ring per kill; the big one is kept for bosses and jackpots
  if (B.boss) return bossWon();
  const g = goldBase(S.field) * B.pack;
  let gold = g, jackpot = false;
  if (Math.random() < BAL.bonusChance) gold += g;
  if (Math.random() < BAL.jackpotChance) { gold += g * BAL.jackpotMult; jackpot = true; }
  S.gold += gold; S.kills += B.pack;
  bookAdd('mob', S.field, B.pack, true);
  openNext();
  addFx({ kind: 'gold', text: '+' + fmt(gold), x: 0.72, y: 0.7, max: 1 });
  if (ELTHEN) for (let i = jackpot ? 14 : Math.min(6, 2 + B.pack); i > 0; i--)
    addFx({ kind: 'coin', vx: Math.random() * 2.2 - 1.3, vy: 0.3 + Math.random() * 0.8, max: 0.8 + Math.random() * 0.3 });
  if (jackpot) { B.invertT = 0.12; addFx({ kind: 'burst', a: Math.random(), max: 0.5, big: true }); say(`Jackpot: +${fmt(gold)} gold.`); }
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
// A drop goes into the bag, unless you already hold that tier or better in its slot, or the bag is full: then it is lost.
const heldTier = key => Math.max(S[key].tier, ...S.bag.filter(i => i.key === key).map(i => i.tier));
function giveDrop(key, t) {
  if (t <= heldTier(key)) return 'held';
  if (S.bag.length >= BAL.bagSize) return 'full';
  S.bag.push({ key, tier: t, plus: 0, fails: 0 }); S.bagNew = true; return 'new';
}
// Bosses pay no gold. Every kill rolls once for gear and once for stat points (no pity). The first kill also opens the next boss.
function bossKill(b, live = false) {
  const first = b === S.down; if (first) S.down++;
  bookAdd('boss', b, 1, live);
  const pts = DEV.drops || Math.random() < BAL.statChance ? statPts(b) : 0;
  if (pts) addPts(pts);
  S.dry++;
  if (!DEV.drops && Math.random() >= dropChance(b)) return { first, pts };
  const key = Math.random() < 0.5 ? 'weapon' : 'armor', got = giveDrop(key, b + 1), dry = S.dry;
  S.dry = 0;
  return { first, pts, key, got, dry };
}
function bossWon() {   // the boss rises again after a short gap
  const b = B.boss.b, t = b + 1, r = bossKill(b, true);
  const opened = (r.first && S.down === BAL.bookOpen ? ' The Bestiary opens.' : '') + (r.first && S.down === BAL.autoOpen ? ' The forge can now work on its own: open Auto.' : '');
  if (r.first && S.down === BAL.bookOpen) S.bookNew = true;
  if (r.first && S.down === BAL.autoOpen) S.autoNew = true;
  B.boss = { b, heroDmg: 0, swingT: -BAL.bossGap };
  const piece = r.key && `${tierName(t)} ${GEAR[r.key].noun}`, pts = r.pts ? ` +${r.pts} stat points.` : '';
  if (r.pts) addFx({ kind: 'gold', text: `+${r.pts} pts`, x: 0.72, y: 0.7, max: 1.4 });
  const lost = r.got === 'full' ? 'bag full' : 'already held';
  if (r.key && r.got === 'new') {
    panelResult({ kick: `${bossName(b)} · kill ${r.dry}`, word: 'Drop', white: true,
      line: piece, sub: `Added to Items.${r.first ? ` ${bossName(S.down)} unlocked.` : ''}${pts}${opened}` });
    say(`${piece} dropped. Added to Items.${pts}${opened}`);
  } else if (r.first) {
    panelResult({ kick: bossName(b), word: 'Beaten', white: true,
      line: r.key ? `${piece} dropped, ${lost}.` : '', sub: `${bossName(S.down)} unlocked.${pts}${opened}` });
    say(`${bossName(S.down)} unlocked.${pts}${opened}`);
  } else if (r.key) {
    say(`${piece} dropped, ${lost}.${pts}`);
  } else say(r.pts ? pts.trim() : `No drop. ${S.dry} kill${S.dry > 1 ? 's' : ''} since the last.`);
  save(); render();
}
function bossLost() {
  const b = B.boss.b, name = bossName(b);
  S.farm = false; B.boss = null; B.mobDmg = 0;
  panelResult({ kick: name, word: 'Defeated', white: false,
    line: '', sub: needRead(b) });
  say(`Lost to ${name}. ${needRead(b)}`);   // the lesson stays after the stamp fades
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
  const hit = B.hitT / 0.12;
  if (B.boss) drawMob(ctx, w * 0.72, ground, s, B.boss.b, B.t, hit, B.deadT || 0, true);
  else if (ELTHEN) for (let i = B.pack - 1; i >= 0; i--)   // test art is wider: the pack stands in depth, each one further back, higher and smaller
    elMobDraw(ctx, w * (0.72 + i * 0.07) + hit * hit * 12 * s, ground - i * 14 * s, zoom(s * (1 - i * 0.2)), S.field, B.t + i * 1.3, hit, B.deadT || 0, false, i && [mix(zc[0], PAPER, 0.4), 0.18 * i]);
  else for (let i = B.pack - 1; i >= 0; i--) {   // back of the pack first; the front one stands where a lone mob would
    const k =(B.pack > 1 ? 0.8 : 1) - i * 0.08, gap = Math.min(0.12, 0.26 / Math.max(1, B.pack - 1));
    drawMob(ctx, w * (0.72 + i * gap) + (i % 2 ? 0 : -6 * s), ground, s * k, S.field, B.t + i * 1.3, hit, B.deadT || 0, false);
  }

  // HP: a hairline gauge, enemy right, hero left during a boss
  const tH = targetHp(), left = Math.max(0, 1 - B.mobDmg / tH);
  gauge(ctx, w * 0.52, 16, w * 0.44, left, 'right', B.boss ? bossName(B.boss.b) : field(S.field)[1] + (B.pack > 1 ? ` ×${B.pack}` : ''), fmt(tH * left));
  if (B.boss) { const hp = heroHp(), hl = Math.max(0, 1 - B.boss.heroDmg / hp); gauge(ctx, w * 0.04, 16, w * 0.44, hl, 'left', 'You', fmt(hp * hl)); }

  for (const f of B.fx) {
    const p = f.life / f.max;
    ctx.globalAlpha = p > 0.7 ? (1 - p) / 0.3 : 1;
    if (ELTHEN && (f.kind === 'slash' || f.kind === 'burst')) {   // test art: Pimen sparks; a plain kill shows coins instead of a ring
      const z = zoom(s * (B.boss ? 1.5 : 1)), cy = ground - 8 * z, k = Math.max(2, Math.round(z * 0.45));
      const tint = band(S.weapon) >= 1 && mix(TIER_COL[S.weapon.tier % TIER_COL.length], '#ffffff', 0.25);
      if (f.kind === 'slash') elFx(ctx, f.crit ? 'hit1' : 'hit2', p, w * 0.72, cy, f.crit ? k + 1 : k, tint);
      else if (f.big) elFx(ctx, 'hit1', p, w * 0.72, cy, k * 2);
    }
    else if (f.kind === 'slash' || f.kind === 'burst') {
      const z = zoom(s * (B.boss ? 1.5 : 1)), cy = ground - 8 * z, k = 16 * z;
      if (f.kind === 'burst') { ctx.globalAlpha = f.big ? 1 : 1 - p; const r = f.big ? 1.2 + p : 0.7 + p * 0.4; fxSpr(ctx, 'ring', w * 0.72, cy, k * r); fxSpr(ctx, 'dirt', w * 0.72, cy, k * r * 0.8, f.a * 6); }
      else if (f.crit) { fxSpr(ctx, 'scratch', w * 0.72, cy, k * 2); fxSpr(ctx, 'star', w * 0.72, cy, k * 1.5); }
      else fxSpr(ctx, 'slash', w * 0.72, cy, k * 1.6, 0.2 + f.a * 0.6);
    }
    if (f.kind === 'impact') {   // ink streaks burst out from the hit, like speed lines
      const z = zoom(s * (B.boss ? 1.5 : 1)), cx = w * 0.72, cy = ground - 8 * z, R = (f.crit ? 70 : 48) * s * (B.boss ? 1.3 : 1), n = f.crit ? 12 : 8;
      ctx.lineCap = 'round';
      for (const [col, lw] of [[PAPER, 7], [INK, 3.5]]) {
        ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath();
        for (let i = 0; i < n; i++) {
          const ang = (f.a + i / n) * 6.283 + wob(i, 0.25), a = R * (0.3 + 0.7 * p), b = a + R * (0.55 - 0.45 * p) * (1 + wob(i + 3, 0.3));
          ctx.moveTo(cx + Math.cos(ang) * a, cy + Math.sin(ang) * a); ctx.lineTo(cx + Math.cos(ang) * b, cy + Math.sin(ang) * b);
        }
        ctx.stroke();
      }
    }
    if (f.kind === 'num') {
      // lands big and settles, rises then sags as it fades; size follows the hit's share of the target's HP
      const size = (f.hurt ? 20 : (f.crit ? 28 : 18) + 20 * Math.min(1, Math.sqrt(f.r))) * (p < 0.1 ? 1.4 - 4 * p : 1);
      numText(ctx, f.text, (f.x + f.dir * 0.05 * p) * w, f.y * h - 44 * p + 30 * p * p, size,
        f.hurt ? BLOOD : f.crit ? INK : PAPER, f.crit ? PAPER : INK, f.crit ? -0.08 : 0);
    }
    if (f.kind === 'arc') {   // blade band +5: a wide sweep in the tier colour from the hero towards the foe
      const col = TIER_COL[S.weapon.tier % TIER_COL.length], z = zoom(s), cx = w * 0.5, cy = ground - 10 * z, R = w * 0.22, a0 = -1.2, a1 = a0 + 2 * Math.min(1, p * 3);
      ctx.globalAlpha = 1 - p; ctx.lineCap = 'butt';
      for (const [c, lw] of [[col, (f.crit ? 16 : 11) * s], [mix(col, '#ffffff', 0.6), (f.crit ? 6 : 4) * s]]) {
        ctx.strokeStyle = c; ctx.lineWidth = lw * (1 - p * 0.6); ctx.beginPath(); ctx.arc(cx, cy, R, Math.max(a0, a1 - 1.2), a1); ctx.stroke();
      }
    }
    if (f.kind === 'spark') {   // blade band +15: tier-coloured sparks fly off the blow, more and whiter on a crit
      const col = TIER_COL[S.weapon.tier % TIER_COL.length], z = zoom(s * (B.boss ? 1.5 : 1)), cy = ground - 8 * z, q = Math.max(3, Math.round(s * 6)), e = 1 - (1 - p) ** 2;
      ctx.globalAlpha = 1 - p * p;
      for (let j = 0, n = f.crit ? 14 : 8; j < n; j++) {
        const r = (f.a * 7.3 + j * 0.618) % 1, r2 = (f.a * 3.1 + j * 0.382) % 1, ang = -1.7 + r * 2.3, d = (40 + r2 * 70) * s * (f.crit ? 1.4 : 1) * e;
        ctx.fillStyle = j % 3 ? col : f.crit ? '#ffffff' : mix(col, '#ffffff', 0.6);
        ctx.fillRect(Math.round(w * 0.72 + Math.cos(ang) * d), Math.round(cy + Math.sin(ang) * d + p * p * 30 * s), q, q);
      }
    }
    if (f.kind === 'coin' && ELIMG.collectables?.naturalWidth) {   // pops up from the kill, falls, then is pulled down-right towards the Gold counter
      const t1 = 0.45, q = Math.min(p, t1) / t1, k = Math.max(3, Math.round(s * 5));
      let x = w * 0.72 + f.vx * w * 0.22 * q, y = ground - 30 * s - f.vy * h * 0.45 * q + h * 0.4 * q * q;
      if (p > t1) { const u = ((p - t1) / (1 - t1)) ** 2; x += (w * 0.97 - x) * u; y += (h + 12 - y) * u; }
      ctx.imageSmoothingEnabled = false; ctx.drawImage(ELIMG.collectables, 0, 128, 32, 32, Math.round(x - 16 * k), Math.round(y - 16 * k), 32 * k, 32 * k);
    }
    if (f.kind === 'gold') numText(ctx, f.text, f.x * w, f.y * h - p * 22 + 30, 15, GOLD, INK, 0, UI);
    if (f.kind === 'balloon') { ctx.globalAlpha = 1; const a = p > 0.8 ? (1 - p) / 0.2 : 1, hero = f.who === 'hero'; balloon(ctx, f.text, (hero ? 0.32 : 0.62) * w, h * 0.17, (hero ? 0.28 : 0.7) * w, h * 0.33, a); }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  // crit / jackpot: the whole panel washes gold for a frame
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
const forgeRoll = () => DEV.forge === 'hit' ? -1 : DEV.forge === 'miss' ? 2 : Math.random();
// Attempts on any item, worn or in the bag. card = where the result stamps: an element id, or a function returning the element after render.
function attemptOn(key, it, card, want = Number(S.multi), auto = false) {
  const cost = costOf(it);
  if (it.plus >= BAL.maxPlus || S.gold < cost) return false;
  const before = it.plus, hero = it === S[key] && typeof card === 'string', power = () => hero ?   // main screen: the hero's total; Items page: what the item gives
    (key === 'weapon' ? heroAtk() : heroHp()) : gearPower(key, it), p0 = power();
  let tries = 0, wins = 0, streak = 0;   // streak = misses in a row before the first hit
  while (tries < want && S.gold >= cost && it.plus < BAL.maxPlus) {
    S.gold -= cost; tries++;
    if (forgeRoll() < chanceAt(it.plus)) { if (!wins) streak = it.fails; it.plus++; wins++; it.fails = 0; } else it.fails++;
  }
  const label = `${it === S[key] ? '' : 'Bag '}${tierName(it.tier)} ${GEAR[key].noun}`, col = TIER_COL[it.tier % TIER_COL.length];
  // a long-shot win or a milestone +10/+15/+20 stamps bigger and longer
  const big = wins > 0 && (chanceAt(before) < 0.1 || [10, 15, 20].some(m => before < m && it.plus >= m));
  if (auto) { S.auto.tries += tries; S.auto.wins += wins; S.auto.spent += cost * tries; if (!wins) { render(); return true; } }   // Auto-forge misses stay quiet
  say(`${auto ? 'Auto-forge: ' : ''}${wins ? `${label} +${it.plus}.` : `${label} failed at +${it.plus}.`}`);
  save(); render();
  // every win says what it gained; the less likely the hit, the bigger and longer the stamp; a broken streak is named
  const odds = 1 - chanceAt(before), kick = [auto && 'Auto-forge', wins && streak >= 3 && `after ${streak} misses`, !wins && tries > 1 && it.fails >= 3 && `${it.fails} in a row`].filter(Boolean).join(' · ');
  cardResult(typeof card === 'function' ? card() : card, wins > 0, wins ? `+${it.plus}` : tries === 1 ? 'Failed' : `0/${tries}`, col,
    [wins && `${hero ? '' : 'Gives '}${GEAR[key].stat} ${fmt(p0)} → ${fmt(power())}`, tries > 1 && `${wins}/${tries} hit · −${fmt(cost * tries)} g`,
     tries === 1 && !wins && `−${fmt(cost)} g${it.fails >= 2 ? ` · ${it.fails} in a row` : ''}`],   // a miss shows its cost and the streak it feeds
    { big, kick, odds, ms: big ? 1800 : wins ? 900 + odds * 700 : 900 });
  return true;
}
const attempt = () => attemptOn(S.sel, S[S.sel], `gear-${S.sel}`);
// Auto-forge: one try per tick on the gear you pinned on its page, the same as a ×1 tap.
// It stops at the + level you set and never spends below the gold you keep. Returns why it is waiting, or '' when it can try.
function autoWait() {
  const a = S.auto, it = S[a.key], cost = costOf(it);
  if (it.plus >= Math.min(a.stop, BAL.maxPlus)) return `Stopped at +${it.plus}`;
  if (S.gold - cost < a.keep) return S.gold < cost ? 'Waiting for gold' : `Waiting: keeping ${fmt(a.keep)} g`;
  return '';
}
// It holds its tick while you are holding Attempt or a stamp is still on its card, so it never steps on your own result
const autoBusy = () => !!holdT || !!$(`gear-${S.auto.key}`)?.querySelector('.stamp');
const autoTry = () => !autoWait() && attemptOn(S.auto.key, S[S.auto.key], `gear-${S.auto.key}`, 1, true);
// Time away: the ticks you missed, paid from the gold you have after the away earnings
function autoAway(away) {
  const a = S.auto;
  if (!a.on || !autoOpen()) return '';
  const it = S[a.key], cost = costOf(it), before = it.plus;
  let n = Math.floor((away + a.t) / BAL.autoEvery), tries = 0, wins = 0;
  a.t = 0;
  while (n-- > 0 && !autoWait()) {
    S.gold -= cost; tries++;
    if (forgeRoll() < chanceAt(it.plus)) { it.plus++; wins++; it.fails = 0; } else it.fails++;
  }
  a.tries += tries; a.wins += wins; a.spent += cost * tries;
  return tries ? ` Auto-forge: ${tierName(it.tier)} ${GEAR[a.key].noun} +${before} to +${it.plus}, ${tries} tries, −${fmt(cost * tries)} g.` : '';
}

// Result stamp: the word lands on a card (attempts) or on the battle panel (bosses, time away),
// over a colour burst on a win or an ember slash on a loss. Big moments stamp larger and stay longer.
function cardResult(id, win, word, col, lines = [], { kick = '', ms = 900, big = false, odds = 0 } = {}) {
  const card = typeof id === 'string' ? $(id) : id;
  card.querySelector('.stamp')?.remove();
  const st = el('span', `stamp ${win ? 'hit' : 'miss'}${big ? ' big' : ''}`); st.setAttribute('aria-hidden', 'true');
  st.style.setProperty('--ms', ms + 'ms');
  st.style.setProperty('--odds', odds);   // 0 to 1: how unlikely the result was; a gear card sizes its win stamp by it
  if (kick) st.append(el('small', 'kick', kick));
  st.append(el('b', '', word));
  for (const t of [].concat(lines)) if (t) st.append(el('small', '', t));
  st.style.setProperty('--stamp-col', lum(col) > 0.35 ? mix(col, INK, 0.45) : col);   // pale tiers darkened so the rays read on bone
  card.append(st);
  card.classList.remove('shake'); void card.offsetWidth; if (!win) card.classList.add('shake');
  if (win && big && !reduceMotion) { const pg = $('page'); pg.classList.remove('flash'); void pg.offsetWidth; pg.classList.add('flash'); }
  setTimeout(() => st.remove(), ms);
}
const panelResult = ({ kick, word, white, line, sub }) => cardResult(battle.parentElement, white, word, white ? GOLD : BLOOD, [line, sub], { kick, ms: 2800, big: true });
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
  let best = 0; for (let f = 1; f <= S.open; f++) if (goldPerSec(f) > goldPerSec(best)) best = f;   // most gold/s at current gear
  for (let f = 0; f < Math.max(FIELDS.length, S.open + 2); f++) {
    const st = f === S.field ? 'here' : f <= S.open ? 'open' : 'locked';
    const li = card(st, `Zone ${f + 1}`, fieldName(f), st === 'here' ? 'Here' : st === 'open' ? 'Open' : 'Locked',
      [['Mob', field(f)[1], `${fmt(mobHp(f))} HP · ${fmt(goldBase(f))} gold per kill`]]);
    const isle = el('img', 'isle'); isle.alt = ''; isle.src = `assets/islands/${String(f % FIELDS.length).padStart(2, '0')}.png`;   // drawn by tools/islands.py
    li.insertBefore(isle, li.children[1]);
    const swings = Math.ceil(mobHp(f) / avgHit());
    li.append(el('p', 'read', f === S.open + 1 ? `Unlocks at ${BAL.unlockKills} kills in Zone ${S.open + 1}.` : `${swings} swing${swings > 1 ? 's' : ''} per kill. ${packRead(f)} ~${fmt(goldPerSec(f))} gold/s.`));
    if (f === best) li.lastChild.prepend(el('span', 'verdict', 'Best gold/s'), ' ');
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
    art.width = art.height = 192; const c = art.getContext('2d'); c.scale(2, 2); drawMob(c, 48, 92, 0.35, b, 0, false, 0, true, st === 'here' ? PAPER : INK);   // fixed size: the list may be hidden when drawn
    const win = canWin(b), read = el('p', `read ${win ? 'win' : 'lose'}`);
    read.append(el('span', 'verdict', win ? 'Win' : 'Lose'), ' ', fightRead(b).replace(/^(Win|Lose):? ?/, '').replace(/^./, c => c.toUpperCase()));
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
$('map-open').addEventListener('click', () => {
  renderMap(); mapDlg.showModal();
  const tab = [...document.querySelectorAll('.map-tabs button')].find(b => b.getAttribute('aria-pressed') === 'true')?.dataset.tab || 'zones';
  $(tab).querySelector('.here')?.scrollIntoView({ block: 'center' });   // the road is long: start where you are
});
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
    $(`${key}-stat`).textContent = `${GEAR[key].stat} ${fmt(key === 'weapon' ? heroAtk() : heroHp())}`;   // the hero's total, the number bosses check
    $(`${key}-pct`).textContent = it.plus >= BAL.maxPlus ? 'Max' : pct(chanceAt(it.plus));
    $(`${key}-cost`).textContent = it.plus >= BAL.maxPlus ? '' : `${fmt(cost)} g / try`;
    const f = it.fails;
    $(`${key}-tally`).textContent = f ? `, ${f} misses in a row` : '';
    $(`gear-${key}`).setAttribute('aria-pressed', String(sel));
    const [ctx, w, h] = fitCanvas($(`${key}-art`));
    drawGear(ctx, w, h, key, it, f, false);
    // a cold streak warms the card: the chance you'd have hit by now
    $(`gear-${key}`).style.setProperty('--heat', it.plus >= BAL.maxPlus ? 0 : (1 - (1 - chanceAt(it.plus)) ** f).toFixed(2));
    // Auto-forge's mark on the card it works on: a countdown, or why it waits
    const tag = $(`${key}-auto`), wait = autoWait();
    if (tag) { tag.hidden = !(S.auto.on && autoOpen() && S.auto.key === key); tag.textContent = `Auto · ${wait ? (wait[0] === 'S' ? 'done' : 'waits') : `${Math.max(0, Math.ceil(BAL.autoEvery - S.auto.t))}s`}`; }
  }
  const it = S[S.sel], cost = costOf(it), maxed = it.plus >= BAL.maxPlus, noun = GEAR[S.sel].noun;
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
  // Journal cards: icon, name, one number. Auto inverts while it runs.
  const aw = autoWait(), aOn = S.auto.on && autoOpen();
  $('items-open').classList.toggle('new', !!S.bagNew);
  $('items-st').textContent = S.bag.length ? `${S.bag.length} in bag` : 'Worn';
  $('book-open').hidden = !bookOpen(); $('book-open').classList.toggle('new', !!S.bookNew);
  $('book-st').textContent = `×${bookMult(bookTiers()).toFixed(2)}`;
  $('auto-open').hidden = !autoOpen(); $('auto-open').classList.toggle('new', !!S.autoNew); $('auto-open').classList.toggle('on', aOn);
  $('auto-st').textContent = !aOn ? 'Off' : aw ? (aw[0] === 'S' ? 'Done' : 'Waits') : `${Math.max(0, Math.ceil(BAL.autoEvery - S.auto.t))}s`;
  $('journal-open').classList.toggle('new', !!(S.bagNew || S.bookNew || S.autoNew));
  if (SPR.sheet) for (const cv of document.querySelectorAll('canvas[data-ico]')) {
    const [c, r] = cv.dataset.ico.split(',').map(Number), on = cv.parentElement.classList.contains('on');
    if (cv.dataset.on === String(on)) continue;   // redraw only when the card flips
    cv.dataset.on = on; cv.width = cv.height = 32; const x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
    x.drawImage(tint('sheet', on ? PAPER : INK), c * 16, r * 16, 16, 16, 0, 0, 32, 32);
  }
  if ($('auto')?.open) updateAuto();
}

$('split').addEventListener('input', e => { if (B.boss) return; S.stat.atk = Math.max(0, Math.min(S.stat.pts, Number(e.target.value))); render(); });
$('split').addEventListener('change', save);
for (const key of ['weapon', 'armor']) $(`gear-${key}`).addEventListener('click', () => { S.sel = key; render(); });

// ---------- Items ----------
// Worn gear on top, the bag below. Bag items can be forged before you swap them in, so a new tier needn't cost you a dip.
function equip(i) {   // the bag item and the worn one trade places; + levels and miss streaks stay with each
  const b = S.bag[i], key = b.key, worn = S[key];
  S[key] = { tier: b.tier, plus: b.plus, fails: b.fails };
  S.bag[i] = { key, tier: worn.tier, plus: worn.plus, fails: worn.fails };
  S.sel = key;
  say(`Equipped ${tierName(b.tier)} ${GEAR[key].noun} +${b.plus}.`);
  save(); render(); renderItems();
}
function discard(i) {
  const b = S.bag[i];
  if (!confirm(`Throw away ${tierName(b.tier)} ${GEAR[b.key].noun} +${b.plus}?`)) return;
  S.bag.splice(i, 1); save(); render(); renderItems();
}
function itemRow(key, it, id, i) {
  const worn = i == null, li = el('li', `item${worn ? ' worn' : ''}`, null, id);
  const art = el('canvas', 'item-art'); art.setAttribute('aria-hidden', 'true'); art.width = art.height = 112;
  const c = art.getContext('2d'), set = key === 'weapon' ? BLADES : COATS;
  rimmed(c, set[it.tier % set.length], 56, 92, 4, TIER_COL[it.tier % TIER_COL.length]);
  const info = el('div', 'item-info'), maxed = it.plus >= BAL.maxPlus, cost = costOf(it);
  const d = gearPower(key, it) - gearPower(key, S[key]);
  info.append(el('b', '', `${tierName(it.tier)} ${GEAR[key].noun} +${it.plus}`),
    el('span', 'label', `Gives ${GEAR[key].stat} ${fmt(gearPower(key, it))}${worn ? ' · worn' : ` · ${d >= 0 ? '+' : '−'}${fmt(Math.abs(d))}`}`),
    el('span', 'item-odds', maxed ? 'Max' : `${pct(chanceAt(it.plus))} · ${fmt(cost)} g${it.fails ? ` · ${it.fails} misses` : ''}`));
  const btns = el('div', 'item-btns'), n = Number(S.multi);
  const forge = el('button', 'go primary', n > 1 ? `Forge ×${n}` : 'Forge');
  forge.disabled = maxed || S.gold < cost;
  forge.onclick = () => attemptOn(key, it, () => { renderItems(); return $(id); });
  btns.append(forge);
  if (!worn) {
    const eq = el('button', `go${d < 0 ? ' worse' : ''}`, 'Equip'); eq.onclick = () => equip(i);
    const bin = el('button', 'wipe', 'Throw away'); bin.onclick = () => discard(i);
    btns.append(eq, bin);
  }
  li.append(art, info, btns);
  return li;
}
function renderItems() {
  const box = $('item-list'); if (!box) return;
  box.innerHTML = '';
  box.append(el('h3', 'label item-head', 'Worn'));
  for (const key of ['weapon', 'armor']) box.append(itemRow(key, S[key], `item-${key}`));
  box.append(el('h3', 'label item-head', `Bag ${S.bag.length}/${BAL.bagSize}`));
  // stronger first within each slot, Blades before Coats; i keeps the real bag index
  S.bag.map((it, i) => [it, i]).sort(([a], [b]) => a.key.localeCompare(b.key) * -1 || gearPower(b.key, b) - gearPower(a.key, a))
    .forEach(([it, i]) => box.append(itemRow(it.key, it, `item-bag-${i}`, i)));
  if (!S.bag.length) box.append(el('p', 'read', 'Empty. Boss drops land here, and gear you take off.'));
  $('items-gold').textContent = fmt(S.gold);
}
const itemsDlg = $('items');
$('items-open')?.addEventListener('click', () => { S.bagNew = false; renderItems(); itemsDlg.showModal(); render(); });
$('items-close')?.addEventListener('click', () => itemsDlg.close());
// ---------- Automation ----------
// Opens after boss 3 for now (later: the first Retire). One switch so far: Auto-forge. Faster ticks and bulk come with Legacy.
const autoDlg = $('auto');
let autoUi = null;   // the page's live parts: built once when it opens, then only their text changes, so taps and focus survive the redraw
function autoPair(label, opts, get, set) {   // a ×1/×10-style choice: the chosen one is underlined
  const g = el('div', 'multi'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', label);
  const bs = opts.map(([v, t]) => { const b = el('button', '', t); b.type = 'button'; b.onclick = () => { set(v); save(); render(); }; g.append(b); return [v, b]; });
  return { g, sync: () => bs.forEach(([v, b]) => b.setAttribute('aria-pressed', String(get() === v))) };
}
function autoSet(name, control, hint) {   // a settings row: label (and a live hint) left, control right
  const r = el('label', 'auto-set'), left = el('span', 'auto-set-l');
  left.append(el('span', 'label', name)); if (hint) left.append(hint);
  r.append(left, control); return r;
}
function buildAuto() {
  const onOff = autoPair('Auto-forge', [[false, 'Off'], [true, 'On']], () => S.auto.on, v => { S.auto.on = v; S.auto.t = 0; say(v ? 'Auto-forge is on.' : 'Auto-forge is off.'); });
  const target = autoPair('Works on', ['weapon', 'armor'].map(k => [k, GEAR[k].noun]), () => S.auto.key, v => { S.auto.key = v; S.auto.t = 0; });
  const stop = el('select', 'auto-in');
  for (let n = 1; n <= BAL.maxPlus; n++) stop.append(new Option(`+${n}`, n));
  stop.onchange = () => { S.auto.stop = Number(stop.value); save(); render(); };
  const keep = el('input', 'auto-in'), keepHint = el('span', 'item-odds');
  Object.assign(keep, { type: 'number', min: 0, step: 1, inputMode: 'numeric' });
  const keepVal = () => Math.max(0, Math.floor(Number(keep.value) || 0));
  keep.oninput = () => { keepHint.textContent = keepRead(keepVal()); };   // echo as you type: 250000 reads 250K
  keep.onchange = () => { S.auto.keep = keepVal(); keep.value = S.auto.keep; save(); render(); };
  const head = el('div', 'auto-head'), top = el('div', 'auto-top'), status = el('p', 'auto-status'), bar = el('div', 'auto-bar'), fill = el('span');
  const gear = el('span', 'item-odds'), tally = el('span', 'item-odds');
  bar.setAttribute('aria-hidden', 'true'); bar.append(fill);
  top.append(el('b', 'auto-name', 'Auto-forge'), onOff.g);
  head.append(top, status, bar, gear, tally);
  const box = el('div', 'item auto-box');
  const works = el('div', 'auto-set'); works.append(el('span', 'label', 'Works on'), target.g);   // a group of buttons, so not a <label>
  box.append(head, works, autoSet('Stop at', stop), autoSet('Keep gold', keep, keepHint));
  $('auto-list').replaceChildren(box, el('p', 'read', 'It keeps going while you are away. Misses are quiet; hits stamp the card. It waits while you hold Attempt.'));
  autoUi = { box, onOff, target, stop, keep, keepHint, status, fill, gear, tally };
}
const keepRead = n => n ? `Keeps ${fmt(n)} g` : 'Spends down to 0 g';
function updateAuto() {
  if (!autoUi) return;
  const a = S.auto, u = autoUi, it = S[a.key], wait = autoWait(), left = Math.max(0, Math.ceil(BAL.autoEvery - a.t));
  u.onOff.sync(); u.target.sync();
  u.box.classList.toggle('on', a.on);
  if (document.activeElement !== u.stop) u.stop.value = a.stop;
  if (document.activeElement !== u.keep) { u.keep.value = a.keep; u.keepHint.textContent = keepRead(a.keep); }
  u.status.textContent = !a.on ? 'Off' : wait || (autoBusy() ? 'Waiting for your stamp' : `Next try in ${left} s`);
  u.fill.style.width = a.on && !wait ? `${Math.min(100, a.t / BAL.autoEvery * 100)}%` : '0%';
  u.gear.textContent = `${tierName(it.tier)} ${GEAR[a.key].noun} +${it.plus} · ${it.plus >= BAL.maxPlus ? 'Max' : `${pct(chanceAt(it.plus))} · ${fmt(costOf(it))} g`} · one try every ${BAL.autoEvery} s`;
  u.tally.textContent = a.tries ? `${fmt(a.tries)} ${a.tries === 1 ? 'try' : 'tries'} · ${fmt(a.wins)} ${a.wins === 1 ? 'hit' : 'hits'} · −${fmt(a.spent)} g so far` : 'No tries yet.';
}
$('auto-open')?.addEventListener('click', () => { S.autoNew = false; buildAuto(); updateAuto(); autoDlg.showModal(); render(); });
$('auto-close')?.addEventListener('click', () => autoDlg.close());
// A second Close at the foot of each page, in thumb reach
const journalDlg = $('journal');
$('journal-open').addEventListener('click', () => { render(); journalDlg.showModal(); });
$('journal-close').addEventListener('click', () => journalDlg.close());
for (const d of [mapDlg, itemsDlg, $('book'), autoDlg, journalDlg]) if (d) {   // a footer bar: content scrolls under its rule instead of under a floating button
  const f = el('div', 'closefoot'), b = el('button', 'mapbtn', 'Close');
  b.onclick = () => d.id === 'book' ? $('book-back').click() : d.close();   // the Bestiary's foot mirrors its top: Back on a page
  f.append(b); d.append(f);
}

// ---------- Bestiary ----------
// A page per creature and per boss. Kills fill it; each tier writes one more fact and raises ATK and HP for good.
const LORE = {
  mob: ['It walks the road it burned, looking for the house it left.', 'Its tears climb the steps instead of falling.',
    'Each one wears the face of someone who lit a lantern and forgot why.', 'It buries what it kills under the orchard, and the trees grow teeth.',
    'It still checks papers. No one has carried any for a hundred years.', 'It trades its face for whatever you were about to say.',
    'It prays for the rain to stop, and has never once been answered.', 'It swore an oath to the tower. The crows kept the rest of it.',
    'You only ever see it where it has already been.', 'It is the shadow the moon leaves behind when it sets.',
    'It rings for a funeral that has not happened yet.', 'It was a sailor once. The sea kept everything but the salt.',
    'Its antlers are old swords. Some still have names on them.', 'It moves a moment before you do.',
    'It eats the last warmth of anything that falls asleep.', 'It spilled from a story that was never finished.',
    'It sings one note, and the note freezes in the air.', 'It has climbed so long it forgot what waits at the top.',
    'It bows to a queen no one else can see.', 'A mistake on the page that learned to move.'],
  boss: ['He buries the road behind every traveller, so no one can turn back.', 'She waits on the steps for a ship that sank with her name on it.',
    'He lights every lantern but his own.', 'His crown is grafted to his head. It still flowers in spring.',
    'Nine gates, nine keys, and a guardian folded into each.', 'Everything has a price. He already knows yours.',
    'He made the rain a vow. It cannot leave until he does.', 'The crows answer to him, and he answers to no one.',
    'The sea turned to glass the day it surfaced.', 'When it goes out, the night forgets there was ever a day.',
    'They sang the bell to sleep, then could not stop singing.', 'He measures the flats each morning. They are always a little larger.',
    'Every blade in the forest was his. He wants them back.', 'It knows every choice you made, and the ones you did not.',
    'Every fire in the world began as one of her children.', 'He writes down every knight who passes. Most entries are short.',
    'His sermon has lasted a hundred winters. No one may leave.', 'At the top of the stairs, he weighs what you carried up.',
    'Her court drowned with her and still keeps her rules.', 'Past here, nothing has been written. Not even you.'],
};
const bookName = (kind, k) => field(k)[kind === 'mob' ? 1 : 2];
function bookFacts(kind, k) {   // one fact per tier, in order
  return kind === 'mob'
    ? [`First met on ${field(k)[0]}.`, `${fmt(mobHp(k))} HP. ${fmt(goldBase(k))} gold a kill.`,
       `Runs in packs of up to ${BAL.packMax}; your HP decides how many come at once.`, LORE.mob[k]]
    : [`Beaten in ${field(k)[0]}.`, `${fmt(bossHp(k))} HP. Drops ${tierName(k + 1)} gear, a Blade or a Coat.`,
       `Hits for ${fmt(bossDps(k) * BAL.bossSwing)} every ${BAL.bossSwing} seconds.`, LORE.boss[k]];
}
// Count kills. live = happening on screen: a new tier stamps the battle panel, a milestone stamps big.
function bookAdd(kind, i, n, live = false) {
  const a = S.book[kind], k = i % FIELDS.length, first = BOOK_FIRST[kind];
  const t0 = tierOf(a[k], first), T0 = bookTiers();
  a[k] += n;
  const t1 = tierOf(a[k], first);
  if (t1 === t0 || !bookOpen()) return;
  S.bookNew = true;
  if (!live) return;
  const T1 = T0 + t1 - t0, name = bookName(kind, k);
  if (Math.floor(T1 / BAL.bookEvery) > Math.floor(T0 / BAL.bookEvery))
    cardResult(battle.parentElement, true, 'Milestone', GOLD, [`${name} · tier ${t1}`, `ATK and HP ×${bookMult(T1).toFixed(2)}`], { kick: 'Bestiary', ms: 2800, big: true });
  else cardResult(battle.parentElement, true, `Tier ${t1}`, ZONE_COL[k][0], [name], { kick: 'Bestiary', ms: 1400 });
  say(`Bestiary: ${name} reached tier ${t1}.`);
}
const bookDlg = $('book');
let bookPage = null;   // [kind, k] while a page is open, else the index
function drawPortrait(cv, kind, k) {
  const [ctx, w, h] = fitCanvas(cv), ground = Math.round(h * 0.82), zc = ZONE_COL[k];
  ctx.fillStyle = mix(zc[0], PAPER, 0.4); ctx.fillRect(0, 0, w, ground);
  ctx.fillStyle = zc[1]; ctx.fillRect(0, ground, w, h - ground);
  ctx.fillStyle = zc[0]; ctx.fillRect(0, ground, w, 4);
  ctx.fillStyle = INK; ctx.fillRect(0, ground, w, 2);
  drawMob(ctx, w / 2, ground, 0.7, k, 0, false, 0, kind === 'boss');
}
function renderBook() {
  const T = bookTiers(), top = $('book-back');
  top.textContent = bookPage ? 'Back' : 'Close';
  const foot = $('book')?.querySelector('.closefoot button'); if (foot) foot.textContent = top.textContent;
  $('book-sum').hidden = !!bookPage;
  const body = $('book-body'); body.innerHTML = '';
  if (bookPage) return renderBookPage(body, ...bookPage);
  $('book-tiers').textContent = T;
  $('book-bonus').textContent = `×${bookMult(T).toFixed(2)}`;
  $('book-ms').textContent = `${T % BAL.bookEvery} / ${BAL.bookEvery} to the next milestone`;
  $('book-ms-bar').style.width = `${100 * (T % BAL.bookEvery) / BAL.bookEvery}%`;
  for (const [title, kind] of [['Creatures', 'mob'], ['Bosses', 'boss']]) {
    const counts = S.book[kind], first = BOOK_FIRST[kind];
    const head = el('div', 'book-head'); head.append(el('h3', '', title), el('span', 'label', `${counts.filter(c => c >= first).length} / ${counts.length} met`));
    const grid = el('ul', 'book-grid');
    counts.forEach((kills, k) => {
      const li = el('li', ''), t = tierOf(kills, first);
      if (!t) { const b = el('span', 'book-cell locked', '?'); b.setAttribute('aria-label', 'Not met yet'); li.append(b); grid.append(li); return; }
      const b = el('button', 'book-cell'), name = bookName(kind, k);
      b.setAttribute('aria-label', `${name}, tier ${t}, ${fmt(kills)} ${kind === 'mob' ? 'kills' : 'wins'}`);
      const art = el('canvas', ''); art.width = art.height = 96; art.setAttribute('aria-hidden', 'true');
      const c = art.getContext('2d'); c.scale(2, 2); drawMob(c, 24, 46, 0.33, k, 0, false, 0, kind === 'boss');
      const bar = el('span', 'book-track'); bar.append(el('i', '')); bar.firstChild.style.width = `${100 * kills / (first * 10 ** t)}%`;
      b.append(el('span', 'book-tier', t), art, el('span', 'book-name', name.replace(/^The /, '')), bar);
      b.onclick = () => { bookPage = [kind, k]; renderBook(); bookDlg.scrollTop = 0; };
      li.append(b); grid.append(li);
    });
    body.append(head, grid);
  }
}
function renderBookPage(body, kind, k) {
  const kills = S.book[kind][k], first = BOOK_FIRST[kind], t = tierOf(kills, first), next = first * 10 ** t, facts = bookFacts(kind, k), word = kind === 'mob' ? 'kills' : 'wins';
  const pic = el('div', 'book-portrait'), cv = el('canvas', ''); cv.setAttribute('aria-hidden', 'true'); pic.append(cv);
  const who = el('div', ''); who.append(el('h3', 'book-title', bookName(kind, k)), el('span', 'label', `${kind === 'boss' ? 'Boss of ' : ''}${field(k)[0]}`));
  const count = el('div', 'book-count'), bar = el('span', 'book-track'); bar.append(el('i', '')); bar.firstChild.style.width = `${100 * kills / next}%`;
  const num = el('b', '', fmt(kills)); num.append(' ', el('span', 'label', `/ ${fmt(next)}`));
  count.append(el('span', 'label', `${word} · tier ${t}`), num, bar);
  const notes = el('ol', 'book-notes');
  for (let n = 1; n <= Math.max(facts.length, t + 1); n++) {
    const known = n <= Math.min(t, facts.length), li = el('li', `book-note${known ? (n === t ? ' new' : '') : ' blank'}`);
    li.append(el('span', 'book-n', n), el('p', '', known ? facts[n - 1] : `${fmt(first * 10 ** (n - 1))} ${word}${n > facts.length ? ' · the page keeps counting' : ''}`));
    notes.append(li);
  }
  body.append(pic, who, count, notes, el('p', 'book-share', `This page gives ATK and HP ×${(BAL.bookStep ** t).toFixed(2)}, and its tiers count towards every milestone.`));
  requestAnimationFrame(() => drawPortrait(cv, kind, k));
}
$('book-open')?.addEventListener('click', () => { S.bookNew = false; bookPage = null; renderBook(); bookDlg.showModal(); render(); });
$('book-back')?.addEventListener('click', () => { if (bookPage) { bookPage = null; renderBook(); } else bookDlg.close(); });

// Tap = one attempt. Hold = keep attempting until released, out of gold, or maxed.
let holdT = 0;
const stopHold = () => { clearTimeout(holdT); holdT = 0; attemptBtn.classList.remove('holding'); };
const holdLoop = () => { attemptBtn.classList.add('holding'); holdT = attempt(true) ? setTimeout(holdLoop, BAL.holdEvery) : (attemptBtn.classList.remove('holding'), 0); };
const attemptBtn = $('attempt');
attemptBtn.addEventListener('pointerdown', e => {
  if (e.button || attemptBtn.disabled) return;
  attemptBtn.setPointerCapture(e.pointerId);
  attempt();
  holdT = setTimeout(holdLoop, BAL.holdDelay);
});
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) attemptBtn.addEventListener(ev, stopHold);
attemptBtn.addEventListener('click', e => { if (e.detail === 0) { attempt(); } });   // keyboard
attemptBtn.addEventListener('contextmenu', e => e.preventDefault());
$('boss').addEventListener('click', () => { B.boss ? leaveBoss() : startBoss(bossTarget()); });
const multiBtns = document.querySelectorAll('.multi button[data-n]');
const syncMulti = () => multiBtns.forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.n) === Number(S.multi))));
multiBtns.forEach(b => b.addEventListener('click', () => { S.multi = Number(b.dataset.n); syncMulti(); save(); }));
syncMulti();
$('reset').addEventListener('click', () => {
  if (!confirm('Wipe save? All progress is lost.')) return;
  S = fresh(); Object.assign(B, { mobDmg: 0, boss: null, deadT: 0, fx: [] });
  save(); render(); say('Save wiped.');
});

// ---------- Offline earnings ----------
// Runs on load and whenever the tab comes back: a restored or unfrozen tab does not reload,
// and the loop does not run while hidden, so time away is credited here either way.
function catchUp() {
  const away = Math.min((Date.now() - S.last) / 1000, BAL.offlineCapSec);
  S.last = Date.now();
  if (away < 2) return;
  const show = away > 60, fighting = !!B.boss, tiers0 = bookTiers();
  const bookLine = () => { const n = bookTiers() - tiers0; return bookOpen() && n ? ` +${n} Bestiary tier${n > 1 ? 's' : ''}.` : ''; };
  if (fighting) { B.boss = null; B.mobDmg = 0; }   // a fight in progress is replaced by the simulated ones
  if (S.farm && winTime(S.boss) <= lastTime(S.boss)) {   // farming a boss you can beat: keep farming it
    const b = S.boss, fights = Math.floor(away / (winTime(b) + BAL.bossGap)), got = [];
    let dupes = 0, pts = 0;
    for (let i = 0; i < fights; i++) { const r = bossKill(b); pts += r.pts; if (r.key) r.got !== 'new' ? dupes++ : got.push(`${tierName(b + 1)} ${GEAR[r.key].noun}`); }
    const m = Math.round(away / 60), forged = autoAway(away);
    if (show) requestAnimationFrame(() => panelResult({ kick: `Away ${m >= 60 ? Math.floor(m / 60) + 'h ' : ''}${m % 60}m`, word: got.length || pts ? 'Drop' : 'No drop', white: got.length + pts > 0,
      line: [...new Set(got), pts && `+${fmt(pts)} stat points`].filter(Boolean).join(', ') || (dupes ? `${dupes} drop${dupes > 1 ? 's' : ''} lost: already held or bag full.` : ''), sub: `${fights} ${bossName(b)} kills.${bookLine()}${forged}` }));
  } else {
  const killTime = Math.max(BAL.swing, Math.ceil(mobHp(S.field) / heroAtk()) * BAL.swing) + 0.5;
  const pack = packSize(), kills = Math.floor(away / killTime) * pack, gold = kills * avgGold(S.field);
  S.gold += gold; S.kills += kills; bookAdd('mob', S.field, kills); openNext();
  const m = Math.round(away / 60), forged = autoAway(away);
  if (show) requestAnimationFrame(() => panelResult({ kick: `Away ${m >= 60 ? Math.floor(m / 60) + 'h ' : ''}${m % 60}m`, word: '+' + fmt(gold), white: true,
    line: '', sub: `${kills} kills.${bookLine()}${forged}` }));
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
  requestAnimationFrame(frame);   // first, so one thrown frame can't stop the battle
  for (let i = 0; i < DEV.speed; i++) step(dt);
  drawBattle();
  uiT += dt; if (uiT > 0.25) { uiT = 0; render(); }
  saveT += dt; if (saveT > 3) { saveT = 0; save(); }
}
addEventListener('beforeunload', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); else catchUp(); });
addEventListener('pageshow', e => { if (e.persisted) catchUp(); });   // tab restored from the back/forward cache
document.fonts.ready.then(render);
render();
requestAnimationFrame(frame);

// ---------- Dev tools (?dev in the URL) ----------
// A panel of cheats for playtesting: gold, bosses, drops, luck, speed, time skips. Built here so the markup stays clean.
if (DEV.on) {
  const dlg = el('dialog', 'map dev', null, 'dev'), list = el('div', 'zones dev-list'), info = el('p', 'map-you');
  const top = el('header', 'map-top'), close = el('button', 'wipe', 'Close');
  top.append(el('h2', '', 'Dev'), close); close.onclick = () => dlg.close();
  dlg.append(top, info, list); $('page').append(dlg);
  const refresh = () => {
    save(); render();
    info.textContent = `Gold ${fmt(S.gold)} · zone ${S.field + 1}/${S.open + 1} open · ${S.down} bosses beaten · ${fmt(S.stat.pts)} pts · speed ×${DEV.speed}`;
    list.querySelectorAll('[data-pick]').forEach(b => { const [k, v] = b.dataset.pick.split('='); b.setAttribute('aria-pressed', String(String(DEV[k]) === v)); });
  };
  const row = (title, btns) => {
    const r = el('div', 'dev-row'); r.append(el('span', 'label', title));
    for (const [text, fn, pick] of btns) { const b = el('button', 'go', text); if (pick) b.dataset.pick = pick; b.onclick = () => { fn(); refresh(); }; r.append(b); }
    list.append(r);
  };
  const setPlus = n => { const it = S[S.sel]; it.plus = Math.max(0, Math.min(BAL.maxPlus, n)); it.fails = 0; };
  const newTier = key => { const t = heldTier(key) + 1, r = giveDrop(key, t); say(r === 'new' ? `Dev: ${tierName(t)} ${GEAR[key].noun} added to Items.` : 'Dev: bag full.'); };
  const skip = min => { S.last -= min * 60000; catchUp(); };
  row('Gold', [['×10', () => { S.gold = Math.max(S.gold, 100) * 10; }], ['+1 hour of best zone', () => { S.gold += goldPerSec(S.open) * 3600; }], ['Zero', () => { S.gold = 0; }]]);
  row('Bosses', [['Beat next', () => { S.down++; }], ['Un-beat last', () => { S.down = Math.max(0, S.down - 1); S.boss = Math.min(S.boss, S.down); }],
    ['+10 stat drops', () => addPts(statPts(Math.max(0, S.down - 1)) * 10)]]);
  row('Zones', [['Open next', () => { S.open++; }], ['Go to newest', () => { if (!B.boss) { S.field = S.open; S.kills = 0; } }]]);
  row('Items', [['New Blade tier', () => newTier('weapon')], ['New Coat tier', () => newTier('armor')], ['Empty bag', () => { S.bag = []; }]]);
  row('Selected worn', [['−1', () => setPlus(S[S.sel].plus - 1)], ['+1', () => setPlus(S[S.sel].plus + 1)], ['+10', () => setPlus(10)], ['+20', () => setPlus(20)]]);
  row('Forge luck', [['Normal', () => { DEV.forge = ''; }, 'forge='], ['Always hit', () => { DEV.forge = 'hit'; }, 'forge=hit'], ['Always miss', () => { DEV.forge = 'miss'; }, 'forge=miss']]);
  row('Boss drops', [['Normal', () => { DEV.drops = false; }, 'drops=false'], ['Every kill', () => { DEV.drops = true; }, 'drops=true']]);
  row('Speed', [1, 5, 20].map(n => [`×${n}`, () => { DEV.speed = n; }, `speed=${n}`]));
  row('Auto-forge', [['Every 1 s', () => { BAL.autoEvery = 1; }], ['Every 10 s', () => { BAL.autoEvery = 10; }]]);
  row('Time away', [['10m', () => skip(10)], ['1h', () => skip(60)], ['8h', () => skip(480)]]);
  row('Save', [['Wipe', () => $('reset').click()]]);
  const open = el('button', 'mapbtn', 'Dev'); open.onclick = () => { refresh(); dlg.showModal(); };
  $('map-open').parentElement.append(open);
  window.dev = DEV;   // console: dev.speed = 50, dev.forge = 'hit'
}

// Self-check of the progression math
console.assert(chanceAt(0) === 1 && chanceAt(3) === 0.3 && chanceAt(19) === 0.015 && chanceAt(20) === 0, 'chance steps');
console.assert(Math.abs(plusMult(20) - 17.25) < 1e-9 && Math.abs(plusMult(10) - 2.375) < 1e-9, 'plus growth');
console.assert(gearPower('weapon', { tier: 1, plus: 0 }) < gearPower('weapon', { tier: 0, plus: 20 }), 'new tier +0 weaker than old +20');
console.assert(packAt(0, 0) === 1 && packAt(threat(3) * 2.5, 3) === 2 && packAt(1e30, 0) === BAL.packMax, 'pack size');
{ const keep = S.stat; S.stat = { pts: 10, atk: 3 }; addPts(10); console.assert(S.stat.pts === 20 && S.stat.atk === 6, 'new points follow the split'); S.stat = keep; }
console.assert(TIERS.length >= FIELDS.length + 1, 'every boss drop has a tier name');
{ const keep = S.bag, kw = S.weapon, kn = S.bagNew; S.bag = []; S.weapon = { tier: 2, plus: 0, fails: 0 };
  console.assert(giveDrop('weapon', 2) === 'held' && giveDrop('weapon', 3) === 'new' && giveDrop('weapon', 3) === 'held', 'bag drop rules');
  S.bag = Array(BAL.bagSize).fill({ key: 'armor', tier: 0, plus: 0, fails: 0 });
  console.assert(giveDrop('weapon', 9) === 'full', 'bag full'); S.bag = keep; S.weapon = kw; S.bagNew = kn; }
console.assert(tierOf(9, 10) === 0 && tierOf(10, 10) === 1 && tierOf(999, 10) === 2 && tierOf(1, 1) === 1 && tierOf(10, 1) === 2, 'Bestiary tiers');
console.assert(Math.abs(bookMult(10) - 1.02 ** 10 * 1.1) < 1e-9 && bookMult(0) === 1, 'Bestiary bonus');
