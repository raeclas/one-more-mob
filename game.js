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
  atk: 10, hp: 100, tierGrowth: 3,      // gear base per tier
  perLevel: 0.025, perLevelHigh: 0.2,   // triangular growth, second triangle after +10
  maxPlus: 20,
  chance: [[3, 1], [7, 0.30], [10, 0.12], [15, 0.04], [20, 0.015]], // [below +n, chance]
  cost: 40,                             // per attempt, grows with tierGrowth
  swing: 0.8, crit: 0.1, critMult: 2,
  bossSwing: 1.2,
  holdDelay: 450, holdEvery: 420,       // ms: press this long to start repeating, then one attempt per tick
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
const POEMS = [ // one line per enhancement band, shown on the splash
  'A blade is only metal until it is tested.',
  'Every strike remembers the last.',
  'Few edges survive this fire.',
  'Here, most hands start to shake.',
  'Past this point, only stubbornness.',
];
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
const bandAt = n => BAL.chance.findIndex(([below]) => n < below);
const costOf = it => Math.round(BAL.cost * BAL.tierGrowth ** it.tier);
const mobHp = f => BAL.mobHp * BAL.zoneGrowth ** f;
const goldBase = f => BAL.gold * BAL.zoneGrowth ** f;
const threat = f => BAL.threat * BAL.zoneGrowth ** f;
const packAt = (hp, f) => Math.max(1, Math.min(BAL.packMax, Math.floor(hp / threat(f))));
const avgGold = f => goldBase(f) * (1 + BAL.bonusChance + BAL.jackpotChance * BAL.jackpotMult);
const bossHp = b => BAL.bossHp * BAL.tierGrowth ** b;
const bossDps = b => BAL.bossDps * BAL.tierGrowth ** b;
const dropChance = b => BAL.bossDrop[Math.min(b, BAL.bossDrop.length - 1)];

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
  boss: 0, farm: false, dry: 0 });   // boss = chosen boss, farm = fighting it on a loop, dry = kills since its last drop
let S;
try { S = JSON.parse(localStorage.getItem('omm2')); } catch { S = null; }
if (!S || S.v !== 2) S = fresh();
if (S.down == null) { S.down = S.field; S.open = S.field; } // saves from before zones and bosses split
for (const k of ['weapon', 'armor']) if (typeof S[k].drop === 'number') S[k].drop = { tier: S[k].drop, plus: 0, fails: 0 }; // saves from before spares
if (S.boss == null) Object.assign(S, { boss: S.down, farm: false, dry: 0 });
const cur = () => (S.spare && S[S.sel].drop) || S[S.sel];   // the item Attempt works on
const save = () => { S.last = Date.now(); localStorage.setItem('omm2', JSON.stringify(S)); };

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = id => document.getElementById(id);

// ---------- Ink drawing ----------
const INK = '#0c0c0c', PAPER = '#f3f3f0';
const ACCENT = INK; // colour knob, see --accent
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
// A slash arc: the cut that crosses the target on every hit
function slashArc(ctx, x, y, r, a0, a1, width, color) {
  const pts = []; for (let i = 0; i <= 16; i++) { const a = a0 + (a1 - a0) * i / 16; pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r * 0.55]); }
  taper(ctx, pts, width, color);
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
  const groups = Math.min(Math.ceil(n / 5), 3);
  for (let g = 0; g < groups; g++) {
    const gx = x - (groups - g) * 30, inG = Math.min(5, n - g * 5);
    for (let i = 0; i < Math.min(inG, 4); i++) { ctx.beginPath(); ctx.moveTo(gx + i * 5, y - 12); ctx.lineTo(gx + i * 5, y); ctx.stroke(); }
    if (inG === 5) { ctx.beginPath(); ctx.moveTo(gx - 3, y - 2); ctx.lineTo(gx + 19, y - 11); ctx.stroke(); }
  }
  if (n > 15) { ctx.font = `900 11.5px ${UI}`; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic'; ctx.fillText(`${n}`, x - groups * 30 - 6, y); }
  ctx.restore();
}

// Backdrop per field, in screentone on the white sky, cycling motifs
function backdrop(ctx, w, h, ground, f, t) {
  const k = f % FIELDS.length, m = k % 4;
  ctx.save(); ctx.fillStyle = tone(ctx, INK, 5);
  if (m === 0) { ctx.beginPath(); ctx.arc(w * 0.74, h * 0.3, h * 0.2, 0, 7); ctx.fill(); }                           // moon disc in tone
  if (m === 1) { for (let i = 0; i < 5; i++) ctx.fillRect(w * (0.08 + i * 0.2), ground - h * (0.36 + wob(i + k, 0.1)), w * 0.05, h); } // pillars
  if (m === 2) { ctx.beginPath(); ctx.moveTo(0, ground); for (let i = 0; i <= 8; i++) ctx.lineTo(w * i / 8, ground - h * (0.12 + Math.abs(wob(i + k, 0.16)))); ctx.lineTo(w, ground); ctx.fill(); } // ridgeline
  if (m === 3) { ctx.fillRect(w * 0.6, ground - h * 0.55, w * 0.08, h); ctx.fillRect(w * 0.52, ground - h * 0.58, w * 0.24, h * 0.04); } // a tower
  ctx.restore();
  // rain on the rain temple and drowned steps
  if (k === 1 || k === 6) { ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = 0.5; for (let i = 0; i < 40; i++) { const x = ((i * 53 + t * 260) % (w + 40)) - 20, y = ((i * 97 + t * 520) % ground); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 6, y + 16); ctx.stroke(); } ctx.restore(); }
}

// Hero: a stick figure with a sword
function drawHero(ctx, x, y, s, pose, t, hurt) { // stick figure. pose 0..1 = lunge
  const fg = hurt ? PAPER : INK, bob = Math.sin(t * 2.4) * 1.5 * (1 - pose);
  ctx.save(); ctx.translate(x + pose * 34 * s, y); ctx.scale(s, s);
  ctx.strokeStyle = fg; ctx.fillStyle = fg; ctx.lineWidth = 4.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const lean = pose * 10, hip = [-lean * 0.3, -50 + bob + pose * 6], neck = [lean, -90 + bob + pose * 8];
  const line = (...pts) => { ctx.beginPath(); ctx.moveTo(...pts[0]); for (const q of pts.slice(1)) ctx.lineTo(...q); ctx.stroke(); };
  // legs: knees bent, stance widens into the lunge
  line(hip, [-10 - pose * 12, -26], [-16 - pose * 20, 0]);
  line(hip, [10 + pose * 16, -28 + pose * 4], [12 + pose * 26, 0]);
  line(hip, neck);
  // head
  ctx.beginPath(); ctx.arc(neck[0] + 2, neck[1] - 12, 10, 0, 7); ctx.fill();
  // back arm swings opposite the blade
  const sh = [neck[0], neck[1] + 6];
  line(sh, [sh[0] - 12 + pose * 4, sh[1] + 16], [sh[0] - 18 + pose * 6, sh[1] + 30 - pose * 12]);
  // sword arm: raised behind the head at rest, cut forward on the lunge
  const ang = -2.2 + pose * 2.5, hand = [sh[0] + Math.cos(ang) * 30, sh[1] + Math.sin(ang) * 30];
  line(sh, [sh[0] + Math.cos(ang + 0.5) * 16, sh[1] + Math.sin(ang + 0.5) * 16], hand);
  // blade: a straight line past the hand, thinner, with a small guard
  const bx = Math.cos(ang + 0.35), by = Math.sin(ang + 0.35);
  ctx.lineWidth = 2.4; line([hand[0] - bx * 6, hand[1] - by * 6], [hand[0] + bx * 80, hand[1] + by * 80]);
  ctx.lineWidth = 3; line([hand[0] - by * 6 + bx * 4, hand[1] + bx * 6 + by * 4], [hand[0] + by * 6 + bx * 4, hand[1] - bx * 6 + by * 4]);
  ctx.restore();
}

// Mobs: stick creatures to match the hero, one build per zone (index = zone). Bosses reuse the build, bigger, crowned.
const MOBS = [
  { k: 'biped', hunch: .5, arms: 'reach' },                  // Ash Walker
  { k: 'ghost', droop: 1 },                                  // Weeping Shade
  { k: 'biped', head: 'square' },                            // Paper Face
  { k: 'quad' },                                             // Thorn Hound
  { k: 'biped', weapon: 'spear', shield: 1 },                // Gate Warden
  { k: 'biped', tall: 1.3, arms: 'long', head: 'none' },     // Faceless
  { k: 'biped', hat: 1, weapon: 'staff' },                   // Rain Monk
  { k: 'biped', wings: 1, head: 'beak', weapon: 'spear' },   // Crow Knight
  { k: 'eel' },                                              // Glass Eel
  { k: 'ghost', head: 'crescent' },                          // Moon Shade
  { k: 'biped', weapon: 'bell' },                            // Bell Ringer
  { k: 'ghost', tall: 1.35 },                                // Salt Wraith
  { k: 'quad', antlers: 1 },                                 // Rust Stag
  { k: 'biped', weapon: 'sword' },                           // Mirrorborn
  { k: 'biped', small: .7, horns: 1, hop: 1 },               // Cinder Imp
  { k: 'blob', arms: 1 },                                    // Ink Spirit
  { k: 'biped', arms: 'up', mouth: 1 },                      // Frost Cantor
  { k: 'biped', hunch: .8, weapon: 'staff' },                // Stair Pilgrim
  { k: 'biped', crown: 1, robe: 1 },                         // Drowned Courtier
  { k: 'blob', eyes: 3 },                                    // Blot
];
function drawMob(ctx, x, y, s, f, t, hit, dead, boss) {
  const m = MOBS[f % MOBS.length], sc = s * (boss ? 1.5 : 1) * (m.small || 1);
  ctx.save(); ctx.translate(x + (hit ? 7 : 0), y); ctx.scale(-sc, sc);   // drawn facing right, flipped to face the hero
  if (dead) ctx.globalAlpha = Math.max(0, 1 - dead * 2.4);
  ctx.strokeStyle = ctx.fillStyle = INK; ctx.lineCap = ctx.lineJoin = 'round';
  ctx.lineWidth = (boss ? 5.5 : 4.5) / (m.small || 1);
  const line = (...p) => { ctx.beginPath(); ctx.moveTo(...p[0]); for (const q of p.slice(1)) ctx.lineTo(...q); ctx.stroke(); };
  const dot = (cx, cy, r) => { ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill(); };
  const slit = (cx, cy) => { ctx.fillStyle = PAPER; ctx.fillRect(cx - 3, cy - 1, 6, 2); if (boss) ctx.fillRect(cx - 9, cy - 1, 4, 2); ctx.fillStyle = INK; };
  const bob = Math.sin(t * 2.6 + f) * 1.5, T = m.tall || 1;
  let top = [0, -100];   // where a boss crown sits

  if (m.k === 'biped') {
    const lift = m.hop ? -Math.abs(Math.sin(t * 5)) * 10 : 0;
    const hip = [0, -50 * T + bob + lift], neck = [(m.hunch || 0) * 14, -90 * T + (m.hunch || 0) * 14 + bob + lift], sh = [neck[0], neck[1] + 6];
    if (m.robe) { ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(hip[0] - 4, hip[1] - 14); ctx.lineTo(-18, 0); ctx.quadraticCurveTo(0, -6 + Math.sin(t * 3) * 3, 18, 0); ctx.lineTo(hip[0] + 4, hip[1] - 14); ctx.fill(); }
    else { line(hip, [-8, -26 * T + lift], [-12, lift]); line(hip, [8, -26 * T + lift], [12, lift]); }
    line(hip, neck);
    const hd = [neck[0] + 2, neck[1] - 12];
    if (m.head === 'square') { ctx.fillRect(hd[0] - 9, hd[1] - 11, 18, 22); ctx.fillStyle = PAPER; ctx.fillRect(hd[0] - 5, hd[1] - 7, 10, 14); ctx.fillStyle = INK; dot(hd[0] - 1, hd[1] - 2, 1.6); dot(hd[0] + 3, hd[1] - 2, 1.6); }
    else if (m.head !== 'none') { dot(hd[0], hd[1], 10); slit(hd[0] + 3, hd[1] - 1); }
    if (m.head === 'beak') { ctx.beginPath(); ctx.moveTo(hd[0] + 8, hd[1] - 4); ctx.lineTo(hd[0] + 24, hd[1] + 1); ctx.lineTo(hd[0] + 8, hd[1] + 4); ctx.fill(); }
    if (m.mouth) dot(hd[0] + 4, hd[1] + 4, 0), (ctx.fillStyle = PAPER, dot(hd[0] + 4, hd[1] + 4, 3.2), ctx.fillStyle = INK);
    if (m.hat) { ctx.beginPath(); ctx.moveTo(hd[0] - 22, hd[1] - 4); ctx.lineTo(hd[0], hd[1] - 22); ctx.lineTo(hd[0] + 22, hd[1] - 4); ctx.fill(); }
    if (m.horns) { line([hd[0] - 4, hd[1] - 8], [hd[0] - 8, hd[1] - 20]); line([hd[0] + 5, hd[1] - 8], [hd[0] + 8, hd[1] - 20]); }
    if (m.crown) { line([hd[0] - 8, hd[1] - 10], [hd[0] - 8, hd[1] - 18], [hd[0] - 3, hd[1] - 13], [hd[0] + 2, hd[1] - 20], [hd[0] + 6, hd[1] - 13], [hd[0] + 10, hd[1] - 18], [hd[0] + 9, hd[1] - 10]); }
    if (m.wings) { const fl = Math.sin(t * 4) * 6; ctx.beginPath(); ctx.moveTo(...sh); ctx.lineTo(sh[0] - 44, sh[1] - 34 + fl); ctx.lineTo(sh[0] - 30, sh[1] - 10 + fl); ctx.lineTo(sh[0] - 40, sh[1] + 2 + fl); ctx.lineTo(sh[0] - 6, sh[1] + 20); ctx.fill(); }
    top = [hd[0], hd[1] - (m.hat ? 24 : 12)];
    // arms
    const sway = Math.sin(t * 2.6 + f) * 3;
    if (m.arms === 'reach') { line(sh, [sh[0] + 14, sh[1] + 4 + sway], [sh[0] + 30, sh[1] + 2 + sway]); line(sh, [sh[0] + 12, sh[1] + 10 - sway], [sh[0] + 28, sh[1] + 10 - sway]); }
    else if (m.arms === 'long') { line(sh, [sh[0] - 14, sh[1] + 26], [sh[0] - 20 + sway, sh[1] + 60]); line(sh, [sh[0] + 16, sh[1] + 26], [sh[0] + 24 - sway, sh[1] + 60]); }
    else if (m.arms === 'up') { line(sh, [sh[0] - 12, sh[1] - 14], [sh[0] - 16, sh[1] - 32 + sway]); line(sh, [sh[0] + 12, sh[1] - 14], [sh[0] + 16, sh[1] - 32 - sway]); }
    else {
      line(sh, [sh[0] - 8, sh[1] + 16], [sh[0] - 10, sh[1] + 32]);                 // back arm down
      if (m.weapon === 'sword') {                                                   // mirror of the hero's guard
        const a = -2.2 + Math.sin(t * 2) * .1, hand = [sh[0] + Math.cos(a) * 30, sh[1] + Math.sin(a) * 30];
        line(sh, [sh[0] + Math.cos(a + .5) * 16, sh[1] + Math.sin(a + .5) * 16], hand);
        ctx.lineWidth *= .55; line(hand, [hand[0] + Math.cos(a + .35) * 80, hand[1] + Math.sin(a + .35) * 80]); ctx.lineWidth /= .55;
      } else {
        const hand = [sh[0] + 18, sh[1] + 20]; line(sh, [sh[0] + 12, sh[1] + 12], hand);
        if (m.weapon === 'spear') { ctx.lineWidth *= .6; line([hand[0], hand[1] + 30], [hand[0] + 4, hand[1] - 80]); ctx.lineWidth /= .6; ctx.beginPath(); ctx.moveTo(hand[0] + 4, hand[1] - 92); ctx.lineTo(hand[0] + 9, hand[1] - 76); ctx.lineTo(hand[0] - 1, hand[1] - 76); ctx.fill(); }
        if (m.weapon === 'staff') { ctx.lineWidth *= .6; line([hand[0] + 2, 0], [hand[0] - 2, hand[1] - 50]); ctx.lineWidth /= .6; }
        if (m.weapon === 'bell') { ctx.lineWidth *= .6; line(hand, [hand[0] + 6, hand[1] - 34]); ctx.lineWidth /= .6; const sw = Math.sin(t * 5) * .3; ctx.save(); ctx.translate(hand[0] + 6, hand[1] - 34); ctx.rotate(sw); ctx.beginPath(); ctx.moveTo(-10, 16); ctx.quadraticCurveTo(-8, 0, 0, 0); ctx.quadraticCurveTo(8, 0, 10, 16); ctx.closePath(); ctx.fill(); ctx.restore(); }
        if (m.shield) { ctx.fillRect(hand[0] + 2, hand[1] - 20, 16, 34); ctx.strokeStyle = PAPER; ctx.lineWidth = 1.5; ctx.strokeRect(hand[0] + 5, hand[1] - 17, 10, 28); ctx.strokeStyle = INK; ctx.lineWidth = boss ? 5.5 : 4.5; }
      }
    }
  } else if (m.k === 'ghost') {
    const fl = -14 + Math.sin(t * 2) * 4, h = 92 * T;
    ctx.beginPath(); ctx.moveTo(-12, fl - h + 20); ctx.quadraticCurveTo(0, fl - h - 4, 12, fl - h + 20);
    ctx.lineTo(20, fl); for (let i = 4; i >= 0; i--) ctx.lineTo(-20 + i * 10, fl - (i % 2 ? 8 : 0) + Math.sin(t * 5 + i) * 2);
    ctx.closePath(); ctx.fill();
    const hy = fl - h + 22 + (m.droop ? 6 : 0);
    if (m.head === 'crescent') { ctx.fillStyle = PAPER; ctx.beginPath(); ctx.arc(2, hy - 6, 9, 0, 7); ctx.fill(); ctx.fillStyle = INK; dot(-2, hy - 8, 8); }
    slit(5, hy); if (m.droop) { ctx.fillStyle = PAPER; ctx.fillRect(4, hy + 3, 1.5, 10); ctx.fillStyle = INK; }
    line([10, fl - h * 0.5], [24, fl - h * 0.35 + Math.sin(t * 3) * 4]);   // one reaching arm
    top = [0, fl - h];
  } else if (m.k === 'quad') {
    const w = Math.sin(t * 6) * 6, back = [-22, -34 + bob], fr = [18, -36 + bob];
    line(back, fr);
    line(back, [-24 - w * .5, -16], [-26 + w, 0]); line(back, [-18 + w * .5, -16], [-16 - w, 0]);
    line(fr, [18 + w * .5, -16], [20 - w, 0]); line(fr, [22 - w * .5, -16], [26 + w, 0]);
    line(back, [-36, -48 + Math.sin(t * 7) * 4]);                                        // tail
    const hd = [32, -50 + bob]; line(fr, hd); dot(hd[0], hd[1], 8); line(hd, [hd[0] + 14, hd[1] + 4]); slit(hd[0] + 2, hd[1] - 2);
    if (m.antlers) { line([hd[0] - 2, hd[1] - 6], [hd[0] - 8, hd[1] - 26], [hd[0] - 16, hd[1] - 34]); line([hd[0] - 6, hd[1] - 18], [hd[0] + 2, hd[1] - 30]); line([hd[0] + 3, hd[1] - 6], [hd[0] + 8, hd[1] - 24], [hd[0] + 4, hd[1] - 36]); }
    if (!m.antlers) for (let i = 0; i < 4; i++) line([-16 + i * 9, -34 + bob], [-18 + i * 9, -42 + bob]);   // thorns along the back
    top = [hd[0], hd[1] - 10];
  } else if (m.k === 'eel') {
    const pts = []; for (let i = 0; i <= 14; i++) { const px = -44 + i * 5.5; pts.push([px, -50 + Math.sin(px * .12 + t * 4) * 9]); }
    ctx.lineWidth *= 1.5; line(...pts); ctx.lineWidth /= 1.5;
    const hd = pts[pts.length - 1]; dot(hd[0] + 4, hd[1], 9); slit(hd[0] + 7, hd[1] - 1);
    for (let i = 2; i < 12; i += 3) line(pts[i], [pts[i][0] - 4, pts[i][1] - 10]);      // fins
    top = [hd[0], hd[1] - 10];
  } else if (m.k === 'blob') {
    ctx.beginPath(); for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI * 2, r = 28 + Math.sin(a * 3 + t * 3) * 3 + Math.sin(a * 5 - t * 2) * 2; ctx.lineTo(Math.cos(a) * r, -30 + Math.sin(a) * r * .9); } ctx.fill();
    for (let i = 0; i < (m.eyes || 2); i++) slit(-4 + i * 10, -36 + (i % 2) * 6);
    if (m.arms) { line([20, -32], [34, -40 + Math.sin(t * 3) * 6], [42, -30]); line([-20, -30], [-34, -20], [-38, -8]); }
    top = [0, -62];
  }
  if (boss && !m.crown) line([top[0] - 10, top[1] - 2], [top[0] - 10, top[1] - 12], [top[0] - 4, top[1] - 6], [top[0], top[1] - 14], [top[0] + 4, top[1] - 6], [top[0] + 10, top[1] - 12], [top[0] + 10, top[1] - 2]);
  ctx.restore();
}

// Gear art, one fixed scale. Marks accrue at +3, +7, +10, +15, +20. inv = drawn on the black selected panel.
function drawGear(ctx, w, h, key, it, fails, inv) {
  const fg = inv ? PAPER : INK, bg = inv ? INK : PAPER;
  ctx.clearRect(0, 0, w, h);
  const cx = w / 2, cy = h / 2 + 2, n = it.plus;
  // Straight edges only: every shape is a polygon, joins are mitred, so the ink stays sharp.
  const poly = (...p) => { ctx.beginPath(); ctx.moveTo(...p[0]); for (const q of p.slice(1)) ctx.lineTo(...q); ctx.closePath(); };
  const seg = (...p) => { ctx.beginPath(); ctx.moveTo(...p[0]); for (const q of p.slice(1)) ctx.lineTo(...q); ctx.stroke(); };
  ctx.save(); ctx.translate(cx, cy); ctx.lineJoin = 'miter'; ctx.lineCap = 'butt'; ctx.miterLimit = 10;
  if (key === 'weapon') {
    ctx.rotate(-0.62);
    ctx.fillStyle = bg; ctx.strokeStyle = fg; ctx.lineWidth = 1.6;
    poly([-6, -3.4], [54, -3.4], [70, 0.6], [-6, 3.6]); ctx.fill(); ctx.stroke();      // blade: flat spine, long cut point
    ctx.fillStyle = fg; poly([-6, 0], [56, 0], [70, 0.6], [-6, 3.6]); ctx.fill();        // dark bevel down to the edge
    if (n >= 3) { ctx.strokeStyle = bg; ctx.lineWidth = 0.8; seg([-2, 2.4], [58, 1.4]); }  // bright line along the edge
    poly([-6, -10], [-2, 0], [-6, 10], [-10, 0]); ctx.fill();                            // diamond guard
    ctx.fillRect(-34, -2.8, 25, 5.6);                                                    // grip
    poly([-34, -4.5], [-42, 0], [-34, 4.5]); ctx.fill();                                 // pommel
    if (n >= 7) { ctx.fillStyle = bg; for (let i = 0; i < 4; i++) { const x = -30 + i * 5.5; poly([x, -2.8], [x + 2.5, 0], [x, 2.8], [x - 2.5, 0]); ctx.fill(); } }  // wrap
    if (n >= 15) { ctx.fillStyle = fg; poly([-42, 0], [-54, -7], [-50, 0], [-54, 7]); ctx.fill(); }   // tail spike
  } else {
    ctx.fillStyle = fg;
    poly([-9, -38], [-24, -32], [-34, -4], [-26, -2], [-21, -18], [-22, 38], [-3, 38], [0, 2],
         [3, 38], [22, 38], [21, -18], [26, -2], [34, -4], [24, -32], [9, -38], [0, -20]); ctx.fill();   // long coat, open front
    ctx.strokeStyle = bg; ctx.lineWidth = 1.2;
    seg([-9, -38], [-3, -6]); seg([9, -38], [3, -6]);                                    // lapels
    seg([-21, -18], [-23, -30]); seg([21, -18], [23, -30]);                              // sleeve seams
    if (n >= 3) { ctx.fillStyle = bg; ctx.fillRect(-21, 6, 19, 2); ctx.fillRect(2, 6, 19, 2); }   // belt
    if (n >= 7) { seg([-14, 10], [-11, 36]); seg([14, 10], [11, 36]); }                  // pleats
    if (n >= 15) { ctx.fillStyle = bg; poly([-24, -32], [-30, -16], [-20, -26]); ctx.fill(); poly([24, -32], [30, -16], [20, -26]); ctx.fill(); }   // shoulder plates
  }
  ctx.restore();
  // level numeral, large and set in the title face
  ctx.font = `800 30px ${TITLE}`; ctx.textAlign = 'right'; ctx.textBaseline = 'top'; ctx.fillStyle = fg;
  ctx.fillText('+' + n, w - 10, 0);
  if (fails) tally(ctx, fails, w - 10, h - 4, fg);
}

// ---------- Battle simulation ----------
const battle = $('battle');
const B = { pack: 1, mobDmg: 0, swingT: 0, pose: 0, hitT: 0, deadT: 0, boss: null, heroHurt: 0, fx: [], shakeT: 0, t: 0, invertT: 0, slashSeed: 0 };
function addFx(o) { B.fx.push(Object.assign({ life: 0, max: 0.9 }, o)); if (B.fx.length > 40) B.fx.shift(); }
const heroAtk = () => gearPower('weapon', S.weapon);
const heroHp = () => gearPower('armor', S.armor);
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
    if (packSize() > B.pack) addFx({ kind: 'balloon', who: 'mob', text: packSize() === BAL.packMax ? 'All of us, then.' : 'More of us.', max: 1.6 });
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
  if (B.boss) return bossWon();
  const g = goldBase(S.field) * B.pack;
  let gold = g, jackpot = false;
  if (Math.random() < BAL.bonusChance) gold += g;
  if (Math.random() < BAL.jackpotChance) { gold += g * BAL.jackpotMult; jackpot = true; }
  S.gold += gold; S.kills += B.pack;
  openNext();
  addFx({ kind: 'gold', text: '+' + fmt(gold), x: 0.72, y: 0.7, max: 1 });
  if (jackpot) { B.invertT = 0.12; addFx({ kind: 'balloon', who: 'hero', text: 'Heavy pockets.', max: 1.8 }); say(`A fortune falls from the ${field(S.field)[1]}: ${fmt(gold)} gold.`); }
}

function openNext() {
  if (S.field !== S.open || S.kills < BAL.unlockKills) return;
  S.open++;
  addFx({ kind: 'balloon', who: 'hero', text: 'The road goes on.', max: 2 });
  say(`${fieldName(S.open)} opens. Travel there from the Map.`);
}
function startBoss(b = S.boss) {
  if (B.boss || b > S.down) return;
  if (b !== S.boss) S.dry = 0;
  S.boss = b; S.farm = true;
  B.boss = { b, heroDmg: 0, swingT: 0 };
  B.mobDmg = 0; B.deadT = 0; B.swingT = 0;
  addFx({ kind: 'balloon', who: 'mob', text: 'You came alone?', max: 2.4 });
  say(`${bossName(b)} steps out of the dark. It strikes back.`);
  save(); render();
}
function leaveBoss() {
  if (!B.boss) return;
  S.farm = false; B.boss = null; B.mobDmg = 0; B.deadT = 0;
  say(`You leave ${bossName(S.boss)}. Back to the road.`);
  save(); render();
}
// A drop lands as the spare for its slot, unless you already hold that tier or better: then it is lost.
function giveDrop(key, t) {
  const it = S[key];
  if (t <= Math.max(it.tier, it.drop ? it.drop.tier : -1)) return true;
  it.drop = { tier: t, plus: 0, fails: 0 }; return false;
}
// Bosses pay no gold. Every kill rolls once for gear (no pity). The first kill only opens the next boss.
function bossKill(b) {
  const first = b === S.down; if (first) S.down++;
  S.dry++;
  if (Math.random() >= dropChance(b)) return { first };
  const key = Math.random() < 0.5 ? 'weapon' : 'armor', dupe = giveDrop(key, b + 1), dry = S.dry;
  S.dry = 0;
  return { first, key, dupe, dry };
}
function bossWon() {   // the boss rises again after a short gap
  const b = B.boss.b, t = b + 1, r = bossKill(b);
  B.boss = { b, heroDmg: 0, swingT: -BAL.bossGap };
  const piece = r.key && `${tierName(t)} ${GEAR[r.key].noun}`;
  if (r.key && !r.dupe) {
    splashResult({ kick: `${bossName(b)} falls, after ${r.dry} kill${r.dry > 1 ? 's' : ''}.`, word: 'Dropped', white: true,
      line: `${piece}.`, sub: `It waits as your spare. Raise it, then equip.${r.first ? ` ${bossName(S.down)} is open.` : ''}` });
    say(`${piece} dropped. Raise it before you equip it.`);
  } else if (r.first) {
    splashResult({ kick: `${bossName(b)} is cut down.`, word: 'Severed', white: true,
      line: r.key ? `${piece}, one you already hold.` : 'Nothing left behind.', sub: `${bossName(S.down)} is open. The hunt goes on.` });
    say(`${bossName(S.down)} is open. ${bossName(b)} rises again.`);
  } else if (r.key) {
    addFx({ kind: 'balloon', who: 'hero', text: 'Already have one.', max: 1.6 });
    say(`${piece} again. You already hold one.`);
  } else say(`${bossName(b)} falls. ${S.dry} kill${S.dry > 1 ? 's' : ''} without a drop.`);
  save(); render();
}
function bossLost() {
  const name = bossName(B.boss.b);
  S.farm = false; B.boss = null; B.mobDmg = 0;
  splashResult({ kick: `${name} still stands.`, word: 'Fallen', white: false,
    line: 'Not this time.', sub: 'Raise your Coat for more HP or your Blade for more ATK, then return.' });
  addFx({ kind: 'balloon', who: 'mob', text: 'Come back stronger.', max: 3.4 });
  say(`Cut down by ${name}. Back to the road.`);
  save(); render();
}

// ---------- Battle rendering ----------
function drawBattle() {
  const [ctx, w, h] = fitCanvas(battle);
  ctx.save();
  if (B.shakeT && !reduceMotion) ctx.translate((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7);
  const ground = h * 0.74;
  ctx.fillStyle = PAPER; ctx.fillRect(-10, -10, w + 20, ground + 10);
  backdrop(ctx, w, h, ground, S.field, B.t);
  ctx.fillStyle = INK; ctx.fillRect(-10, ground, w + 20, h - ground + 10);          // black ground slab

  // lunge speedlines behind the hero
  if (B.pose > 0.4) { ctx.save(); ctx.globalAlpha = (B.pose - 0.4) * 1.5; ctx.fillStyle = INK; for (let i = 0; i < 12; i++) { const yy = h * 0.22 + i * h * 0.04; ctx.fillRect(w * 0.02, yy, w * (0.18 + wob(i, 0.08)), 1.2); } ctx.restore(); }

  const s = Math.min(w / 360, h / 290) * 1.15;
  drawHero(ctx, w * 0.26, ground, s, B.pose, B.t, B.heroHurt > 0);
  if (B.boss) drawMob(ctx, w * 0.72, ground, s, B.boss.b, B.t, B.hitT > 0, B.deadT || 0, true);
  else for (let i = B.pack - 1; i >= 0; i--) {   // back of the pack first; the front one stands where a lone mob would
    const k = 1 - i * 0.07, gap = Math.min(0.09, 0.22 / Math.max(1, B.pack - 1));
    drawMob(ctx, w * (0.72 + i * gap) + (i % 2 ? 0 : -6 * s), ground, s * k, S.field, B.t + i * 1.3, B.hitT > 0, B.deadT || 0, false);
  }

  // HP: a hairline gauge, enemy right, hero left during a boss
  const tH = targetHp(), left = Math.max(0, 1 - B.mobDmg / tH);
  gauge(ctx, w * 0.52, 16, w * 0.44, left, 'right', B.boss ? bossName(B.boss.b) : field(S.field)[1] + (B.pack > 1 ? ` ×${B.pack}` : ''), fmt(tH * left));
  if (B.boss) { const hp = heroHp(), hl = Math.max(0, 1 - B.boss.heroDmg / hp); gauge(ctx, w * 0.04, 16, w * 0.44, hl, 'left', 'You', fmt(hp * hl)); }

  for (const f of B.fx) {
    const p = f.life / f.max;
    ctx.globalAlpha = p > 0.7 ? (1 - p) / 0.3 : 1;
    if (f.kind === 'slash') { const a = -0.6 + f.a * 0.5; ctx.globalAlpha = 1 - p; slashArc(ctx, w * 0.72, ground - 52 * s, (f.crit ? 78 : 58) * s, Math.PI + a, a + 0.2, f.crit ? 7 : 4.5, PAPER); slashArc(ctx, w * 0.72, ground - 52 * s, (f.crit ? 78 : 58) * s, Math.PI + a, a + 0.2, f.crit ? 2.2 : 1.2, INK); }
    if (f.kind === 'num') numText(ctx, f.text, f.x * w, f.y * h - p * 26, f.crit ? 34 : 20, f.hurt ? PAPER : INK, f.hurt ? INK : PAPER, f.crit ? -0.08 : 0);
    if (f.kind === 'gold') numText(ctx, f.text, f.x * w, f.y * h - p * 22 + 30, 15, PAPER, INK, 0, UI);
    if (f.kind === 'balloon') { ctx.globalAlpha = 1; const a = p > 0.8 ? (1 - p) / 0.2 : 1, hero = f.who === 'hero'; balloon(ctx, f.text, (hero ? 0.32 : 0.62) * w, h * 0.17, (hero ? 0.28 : 0.7) * w, h * 0.33, a); }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  // crit / jackpot: the whole panel inverts for a frame
  if (B.invertT && !reduceMotion) { ctx.save(); ctx.globalCompositeOperation = 'difference'; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); ctx.restore(); }
}
function gauge(ctx, x, y, w, v, side, name, val) {
  ctx.fillStyle = INK; ctx.fillRect(x, y, w, 1);
  const fw = w * v; ctx.fillRect(side === 'right' ? x + w - fw : x, y - 3, fw, 6);
  ctx.font = `900 11.5px ${UI}`; ctx.textBaseline = 'top'; ctx.textAlign = side;
  ctx.fillText(`${name.toUpperCase()}  ${val}`, side === 'right' ? x + w : x, y + 8);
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
  const label = `${spare ? 'Spare ' : ''}${tierName(it.tier)} ${GEAR[key].noun}`;
  splashAttempt({
    kick: tries === 1 ? `${label}, +${before} to +${before + 1}.` : `${label}, ${tries} tries at ${pct(chanceAt(before))} each.`,
    fast, odds: chanceAt(before), line: POEMS[bandAt(before)] ?? POEMS[POEMS.length - 1], win: wins > 0,
    word: wins ? `+${it.plus}` : tries === 1 ? 'Not yet' : `0 / ${tries}`,
    sub: wins ? (tries > 1 ? `${wins} of ${tries} held. ` : '') + `${GEAR[key].stat} ${fmt(gearPower(key, it))}.` : `${fmt(cost * tries)} gold spent. ${misses()} misses in a row.`,
  });
  say(wins ? `${label} holds at +${it.plus}.` : `${label} stays at +${it.plus}.`);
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
function paintSplash(mode) { // 'hold' | 'win' | 'lose'
  const [ctx, w, h] = fitCanvas(splashArt);
  ctx.clearRect(0, 0, w, h);
  if (mode === 'hold') { ctx.fillStyle = tone(ctx, PAPER, 9); ctx.fillRect(0, h * 0.62, w, h * 0.38); }
  if (mode === 'win') { speedlines(ctx, w, h, w / 2, h * 0.46, 120, Math.min(w, h) * 0.32, Math.random() * 99, INK); }
  if (mode === 'lose') { // one diagonal cut through the black
    taper(ctx, [[-20, h * 0.78], [w * 0.5, h * 0.42], [w + 20, h * 0.12]], 12, PAPER);
  }
}
function openSplash() { sizeSplash(); splash.classList.remove('cut', 'lose'); splash.classList.add('on'); clearTimeout(splashTimer); }
function closeSplash() { splash.classList.remove('on', 'cut', 'white', 'lose'); clearTimeout(splashTimer); }
function layout(kick, centerNodes, sub) {
  splashCopy.innerHTML = '';
  const c = el('div', 'center'); centerNodes.forEach(n => c.append(n));
  splashCopy.append(el('div', 'kick', kick, 'splash-head'), c, el('div', 'sub', sub || ''));
}
function splashAttempt({ kick, odds, line, win, word, sub, fast }) {
  openSplash(); splash.classList.remove('white'); paintSplash('hold');
  layout(kick, [el('div', 'big', pct(odds)), el('div', 'line', line)], '');
  const hold = fast ? 120 : reduceMotion ? 200 : odds >= 1 ? 320 : 900;   // held button: skip the suspense
  splashTimer = setTimeout(() => {
    splash.classList.toggle('white', win); splash.classList.toggle('lose', !win); paintSplash(win ? 'win' : 'lose');
    layout(kick, [el('div', 'word', word)], sub);
    splash.classList.add('cut');
    if (win && !reduceMotion) { const pg = $('page'); pg.classList.remove('flash'); void pg.offsetWidth; pg.classList.add('flash'); }
    splashTimer = setTimeout(closeSplash, 1700);
  }, hold);
}
function splashResult({ kick, word, white, line, sub }) {
  openSplash(); splash.classList.toggle('white', white); splash.classList.toggle('lose', !white); paintSplash(white ? 'win' : 'lose');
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
  return n >= BAL.packMax ? `They come ${n} at a time, the most there are.` : `They come ${n === 1 ? 'one' : n} at a time. ${n + 1} at ${fmt(threat(f) * (n + 1))} HP.`;
}
const winTime = b => Math.ceil(bossHp(b) / avgHit()) * BAL.swing;
const lastTime = b => Math.ceil(heroHp() / (bossDps(b) * BAL.bossSwing)) * BAL.bossSwing;
function fightRead(b) { // rough read of the boss fight at current gear
  const win = Math.ceil(bossHp(b) / avgHit()) * BAL.swing;
  const last = Math.ceil(heroHp() / (bossDps(b) * BAL.bossSwing)) * BAL.bossSwing;
  return win <= last ? `You'd win in about ${fmtSec(win)}.` : `You'd fall in ${fmtSec(last)}; it needs ${fmtSec(win)} of cutting.`;
}
function card(cls, num, title, state, rows) {
  const li = el('li', `zone ${cls}`), h = el('div', 'zone-h');
  h.append(el('span', 'label', num), el('b', '', title), el('span', 'label state', state));
  const dl = el('dl', 'foe');
  for (const [k, name, detail] of rows) { const dd = el('dd', ''); dd.append(el('strong', '', name), el('br', ''), detail); dl.append(el('dt', '', k), dd); }
  li.append(h, dl); return li;
}
function renderMap() {
  $('map-you').textContent = `Your ATK ${fmt(heroAtk())} · HP ${fmt(heroHp())} · ${fmt(goldPerSec(S.field))} gold/s here`;
  $('zones').innerHTML = ''; $('bosses').innerHTML = '';
  for (let f = 0; f < Math.max(FIELDS.length, S.open + 2); f++) {
    const st = f === S.field ? 'here' : f <= S.open ? 'open' : 'locked';
    const li = card(st, `Zone ${f + 1}`, fieldName(f), st === 'here' ? 'Farming' : st === 'open' ? 'Open' : 'Locked',
      [['Mob', field(f)[1], `${fmt(mobHp(f))} HP · ${fmt(goldBase(f))} gold a kill`]]);
    const swings = Math.ceil(mobHp(f) / avgHit());
    li.append(el('p', 'read', f === S.open + 1 ? `Opens after ${BAL.unlockKills} kills in ${fieldName(S.open)}. Falls in ${swings} swing${swings > 1 ? 's' : ''}.` : `Falls in ${swings} swing${swings > 1 ? 's' : ''}. ${packRead(f)} About ${fmt(goldPerSec(f))} gold/s.`));
    if (st === 'open') { const go = el('button', 'go', 'Farm here'); go.disabled = !!B.boss; go.onclick = () => travel(f); li.append(go); }
    $('zones').append(li);
  }
  for (let b = 0; b < Math.max(FIELDS.length, S.down + 1); b++) {
    const st = b < S.down ? 'open' : b === S.down ? 'here' : 'locked';
    const li = card(st, `Boss ${b + 1}`, bossName(b), st === 'here' ? 'Next' : st === 'open' ? 'Cut down' : 'Later',
      [['Hits', `${fmt(bossDps(b) * BAL.bossSwing)} a blow`, `${fmt(bossHp(b))} HP`],
       ['Drop', `${pct(dropChance(b))} a kill`, `${tierName(b + 1)} Blade or Coat`]]);
    li.append(el('p', 'read', fightRead(b)));
    if (b <= S.down) {
      const on = !!B.boss && B.boss.b === b, go = el('button', 'go', on ? 'Fighting' : 'Fight');
      go.disabled = on; go.onclick = () => { mapDlg.close(); leaveBoss(); startBoss(b); };
      li.append(go);
    }
    $('bosses').append(li);
  }
}
function travel(f) {
  if (B.boss || f > S.open) return;
  S.field = f; S.kills = 0; Object.assign(B, { mobDmg: 0, deadT: 0, fx: [] });
  mapDlg.close(); say(`${fieldName(f)}. ${field(f)[1]}s ahead.`); save(); render();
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
  $('chapter').textContent = S.field === S.open ? `Zone ${S.field + 1} · ${Math.min(S.kills, BAL.unlockKills)}/${BAL.unlockKills}` : `Zone ${S.field + 1} · ${S.kills} cut`;
  $('gold').textContent = fmt(S.gold);
  for (const key of ['weapon', 'armor']) {
    const it = S[key], cost = costOf(it), sel = S.sel === key;
    $(`${key}-name`).textContent = `${tierName(it.tier)} ${GEAR[key].noun}`;
    $(`${key}-stat`).textContent = `${GEAR[key].stat} ${fmt(gearPower(key, it))}`;
    $(`${key}-pct`).textContent = it.plus >= BAL.maxPlus ? 'Max' : pct(chanceAt(it.plus));
    $(`${key}-cost`).textContent = it.plus >= BAL.maxPlus ? 'no further' : `${fmt(cost)} g / try`;
    const f = S.fails[key];
    $(`${key}-tally`).textContent = f ? `, ${f} misses in a row` : '';
    const sp = it.drop, spareSel = sel && S.spare && !!sp;
    $(`gear-${key}`).setAttribute('aria-pressed', String(sel && !spareSel));
    $(`spare-${key}`).hidden = !sp;
    if (sp) {
      const pick = $(`pick-${key}`);
      pick.setAttribute('aria-pressed', String(spareSel));
      pick.textContent = `Spare: ${tierName(sp.tier)} +${sp.plus} · ${GEAR[key].stat} ${fmt(gearPower(key, sp))} · ${sp.plus >= BAL.maxPlus ? 'Max' : pct(chanceAt(sp.plus))}`;
    }
    const [ctx, w, h] = fitCanvas($(`${key}-art`));
    drawGear(ctx, w, h, key, it, f, sel && !spareSel);
  }
  const it = cur(), cost = costOf(it), maxed = it.plus >= BAL.maxPlus, noun = (it !== S[S.sel] ? 'Spare ' : '') + GEAR[S.sel].noun;
  $('attempt').disabled = maxed || S.gold < cost;
  $('attempt-sub').textContent = maxed ? `${noun} is complete` : S.gold < cost ? `Need ${fmt(cost - S.gold)} more gold` : `${noun} · ${pct(chanceAt(it.plus))} · ${fmt(cost)} g`;
  $('boss').querySelector('b').textContent = B.boss ? 'Leave' : 'Boss';
  $('boss-sub').textContent = B.boss ? `${bossName(B.boss.b)} · ${S.dry} dry · ${pct(dropChance(B.boss.b))}` : bossName(S.boss);
}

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
  say(`${tierName(sp.tier)} ${GEAR[key].noun} +${sp.plus} drawn. The old one waits as your spare.`);
  save(); render();
}
// Tap = one attempt. Hold = keep attempting until released, out of gold, or maxed.
let holdT = 0;
const stopHold = () => { clearTimeout(holdT); holdT = 0; };
const holdLoop = () => { holdT = attempt(true) ? setTimeout(holdLoop, BAL.holdEvery) : 0; };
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
$('boss').addEventListener('click', () => { closeSplash(); B.boss ? leaveBoss() : startBoss(); });
splash.addEventListener('click', closeSplash);
const multiBtns = document.querySelectorAll('.multi button[data-n]');
const syncMulti = () => multiBtns.forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.n) === Number(S.multi))));
multiBtns.forEach(b => b.addEventListener('click', () => { S.multi = Number(b.dataset.n); syncMulti(); save(); }));
syncMulti();
$('reset').addEventListener('click', () => {
  if (!confirm('Wipe this save? Gold, gear and fields reset.')) return;
  S = fresh(); Object.assign(B, { mobDmg: 0, boss: null, deadT: 0, fx: [] });
  save(); render(); say('A new road. Chapter 1.');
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
    let dupes = 0;
    for (let i = 0; i < fights; i++) { const r = bossKill(b); if (r.key) r.dupe ? dupes++ : got.push(`${tierName(b + 1)} ${GEAR[r.key].noun}`); }
    const m = Math.round(away / 60);
    if (show) requestAnimationFrame(() => splashResult({ kick: `While you were away, ${m >= 60 ? Math.floor(m / 60) + 'h ' : ''}${m % 60}m.`, word: got.length ? 'Dropped' : 'Nothing', white: got.length > 0,
      line: got.length ? [...new Set(got)].join(', ') + '.' : dupes ? 'Every drop was one you already hold.' : 'No drops this time.', sub: `${fights} ${bossName(b)} kills.` }));
  } else {
  const killTime = Math.max(BAL.swing, Math.ceil(mobHp(S.field) / heroAtk()) * BAL.swing) + 0.5;
  const pack = packSize(), kills = Math.floor(away / killTime) * pack, gold = kills * avgGold(S.field);
  S.gold += gold; S.kills += kills; openNext();
  const m = Math.round(away / 60);
  if (show) requestAnimationFrame(() => splashResult({ kick: `While you were away, ${m >= 60 ? Math.floor(m / 60) + 'h ' : ''}${m % 60}m.`, word: '+' + fmt(gold), white: true,
    line: 'The blade kept working.', sub: `${kills} ${field(S.field)[1]}s cut down.` }));
  }
  if (S.farm && (fighting || !B.boss)) requestAnimationFrame(() => startBoss(S.boss));   // pick the hunt back up
  save(); render();
}
const firstRun = !S.seen;
S.seen = true;
if (firstRun) S.last = Date.now(); else catchUp();
if (S.farm && !B.boss) requestAnimationFrame(() => startBoss(S.boss));
say(firstRun ? 'Ash Road. Your blade works on its own. When to gamble the gold is your call.' : `${fieldName(S.field)}. Zone ${S.field + 1}.`);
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
console.assert(POEMS.length === BAL.chance.length, 'one verse per odds band');
console.assert(TIERS.length >= FIELDS.length + 1, 'every boss drop has a tier name');
