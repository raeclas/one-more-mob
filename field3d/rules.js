// One More Mob (field3d): the map's rules as pure functions of the save. No DOM, no Three.js.
import * as N from './gear13.js';   // the new game's 13-slot gear; N.on is false only in the old game (?old)
import { brawl13 } from './omni13.js';
import { C, GRID_STEP, UNIT, CLASSES, SHOP, XPIECES, SPECIAL, SP, CHARMS, TREASURE, TREASURES, GEAR, TRY, PIECES, SKILLS, BOSSES, WHEEL, ZONES, useClass } from './data.js';
let save;
export const useSave = s => { save = N.on ? N.ready(s) : s; held = false; useClass(s.cls); };   // the save is one hero; its class picks the skill table
export const fmt = n => { n = Math.round(n); if (n < 1e4) return n.toLocaleString('en'); for (const [v, s] of [[1e30, 'No'], [1e27, 'Oc'], [1e24, 'Sp'], [1e21, 'Sx'], [1e18, 'Qi'], [1e15, 'Q'], [1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']]) if (n >= v) return n >= 1e33 ? n.toExponential(2).replace('+', '') : +(n / v).toFixed(n / v < 100 ? 1 : 0) + s; };
export const tri = n => n * (n + 1) / 2;
export const grow = ([b, s1, s2], p) => b + tri(Math.min(p, 20)) * s1 + tri(Math.max(0, Math.min(p, 20) - 10)) * s2;   // the map's enhance curve
// Enhancing: +0..+20, a failure costs only the gold. The odds change at +3, +7, +10 and +15 and come with the item: info(it).odds. Boss gear follows the
// map's table for that boss (30%, 12%, 1.8%, 0.45%, sliding down to 24%, 9%, 1.2%, 0.3% from boss 29 to 45). Shop weapons keep 1.8% to the end, except the attack-speed one.
const EASY = [1, 0.3, 0.12, 0.018, 0.0045], FLAT = [1, 0.3, 0.12, 0.018, 0.018];
export const ODDS = (p, odds = EASY) => odds[p < 3 ? 0 : p < 7 ? 1 : p < 10 ? 2 : p < 15 ? 3 : 4];
// An item is { k, p }: k 's0'-'s2' shop, 'b<boss>.<piece>' boss gear, 'c<n>' talisman or insignia, 't<n>' treasure; p is its +.
export function info(it) {
  if (N.on && /^[na]/.test(it.k)) return N.info(it);
  if (it.k[0] === 's') { const d = SHOP[+it.k.slice(1)], q = Math.min(it.p, 20); return { name: d.name + (it.p ? ' +' + it.p : ''), slot: N.on ? 'weapon' : 'n', kind: 'shop', icon: 'Blade', tier: 0, cost: d.cost, odds: d.aspd ? EASY : FLAT, st: d.aspd ? { aspd: d.aspd(q) / 100 } : { atk: d.atk + tri(q) * d.step + tri(Math.max(0, q - 10)) * 8 * d.step } }; }
  if (it.k[0] === 'x') {
    const [n, pc] = it.k.slice(1).split('.').map(Number), S = SPECIAL[n - 1], X = XPIECES[S.first + pc], st = { atk: grow(S.atk, it.p) }, from = XPIECES.slice(S.first, S.first + pc).reduce((a, x) => a + x.st.length, 0);
    X.st.forEach((k, i) => { st[k] = grow(S.st[from + i], it.p); });
    return { name: `${S.set} ${X.name}${it.p ? ' +' + it.p : ''}`, slot: X.slot, kind: 'special', icon: X.icon, only: X.only, cost: S.cost, odds: TRY[S.need - 1], st };
  }
  if (it.k[0] === 'c') { const n = +it.k.slice(1), d = CHARMS[n], st = d.st(it.p); return { name: `${d.name} +${it.p}`, slot: d.slot, kind: 'charm', icon: d.slot, st }; }
  if (it.k[0] === 't') { const n = +it.k.slice(1), d = TREASURES[n]; return { name: d.name + (it.p ? ' +' + it.p : ''), slot: it.k, kind: 'treasure', icon: 'treasure', odds: TREASURE.odds, cost: d.cost, st: { atkpct: grow(TREASURE.atkpct, it.p) } }; }
  const [b, pc] = it.k.slice(1).split('.').map(Number), T = GEAR[b - 1], st = { atk: grow(T[0], it.p) };
  for (const [k, n] of [[['skill', 1], ['all', 2]], [['atkpct', 3]], [['procp', 4], ['proc', 5]], [['critp', 6], ['crit', 7]], [['basic', 8]]][pc]) st[k] = grow(T[n], it.p);
  return { name: `Boss ${b} ${PIECES[pc]}${it.p ? ' +' + it.p : ''}`, slot: 'n', kind: 'boss', icon: PIECES[pc], boss: b, cost: BOSSES[b - 1].cost, odds: TRY[b - 1], st };
}
export const pct = v => '+' + (v < 0.1 ? +(v * 100).toFixed(2) : v < 10 ? +(v * 100).toFixed(1) : fmt(v * 100)) + '%';
export const STAT = {   // [name, how the number is written, what it does when the name alone doesn't say it]
  atk: ['Attack', v => '+' + fmt(v)], atkpct: ['Attack %', pct], skill: ['Skill damage', pct], all: ['All damage', pct], allx: ['Final damage', pct, 'Multiplies all your damage.'], skillx: ['Final skill damage', pct], basicx: ['Final basic attack damage', pct],
  basic: ['Basic attack damage', pct], critp: ['Critical chance, up to 35%', pct], crit: ['Critical hit', v => '×' + (v < 100 ? +v.toFixed(2) : fmt(v))], critx: ['Final critical damage', pct],
  procp: ['Extra skill hit chance, up to 22%', pct], proc: ['Extra skill hit', v => (v < 100 ? +v.toFixed(2) : fmt(v)) + '× attack'], procx: ['Final extra skill hit', pct], scrit: ['Skill critical chance', pct], scritd: ['Skill critical damage', pct],
  sub: ['Bonus Slash', pct, 'After every 10 skills, your strongest skill hits for this share of the damage you dealt since the last Bonus Slash.'], again: ['Multi-hit', pct, 'Chance for a skill to hit one more time.'], critc: ['Critical chance', pct, 'Critical hits deal double damage. Above 100%, a hit can be critical twice.'], bossd: ['Boss damage', pct], mobd: ['Monster damage', pct], goldx: ['Gold gain', pct], haste: ['Attack speed', pct, 'Also raises movement speed and shortens the cooldown of Eclipse Finisher.'],
  critd: ['Critical damage', pct, 'Added to the damage of critical hits.'], often: ['Skill chance', pct, 'Skills trigger this much more often.'], cls: ['Bonus Slash damage', pct], luck: ['Drop rate', pct, 'For gear, skill tickets and talismans from bosses.'], aura: ['All gear stats', pct, 'Raises every stat on your other 12 pieces.'],
  aspd: ['Attack speed', pct], rts: ['R, T, SQ skill level', v => '+' + v], fds: ['F, D, SW skill level', v => '+' + v], qwe: ['Q, W, E skill level', v => '+' + v], m: ['M skill level', v => '+' + v], every: ['Every skill level', v => '+' + v],
};
export const statName = k => STAT[k][0] + (STAT[k][2] ? `<small>${STAT[k][2]}</small>` : '');
// Hero stats: each level gives +1 intelligence (+1 attack) and +1 agility (+0.1% attack speed, counted in whole percents, up to +400%).
export const need = l => l < 2 ? 200 : 150 * (l + 1);   // the map's hero EXP curve (war3mapMisc: 200 for level 2, then +150 per level); cap 5,000
export const MAXLV = 5000;
export const intel = () => save.lvl - 1, agi = () => save.lvl - 1;
// Map: cooldown = 0.5 s x 100 / (100 + bonus %), never under 0.10 s. The level bonus is whole percents (+1% per 10 levels, up to +400%).
// Overdrive's "+15% max attack speed" is never applied to the map's Omniblade (only to another hero), so it adds no speed here.
let haste = 0;   // % attack speed from timed skills (Apostle Transformation, Ancient Trigger, Dark Knight's Overdrive)
N.setSword(it => info(it).st.atk || 0);
export const setHaste = v => { haste = v; };
export const cdOf = (s, lv) => Array.isArray(s.cd) ? s.cd[0] - s.cd[1] * lv : s.cd;   // some cooldowns shorten with the skill's level
export const durOf = (v, lv) => Array.isArray(v) ? v[0] + v[1] * lv : v;   // a state's seconds; some grow with the skill's level
// The map gives a hero one of each pair: SQ takes Q's place, SW takes W's (E's for Shaman and Blazing Flower); Vespera keeps all ten.
const classOf = () => CLASSES[save.cls] || CLASSES.omni;
export const swapOf = id => { const e = classOf().swap; return e === null ? null : id === 'Q' ? 'SQ' : id === (e || 'W') ? 'SW' : null; };
export const usable = s => save.skills[s.id] > 0 && !(save.skills[swapOf(s.id)] > 0);
export const dotScale = () => { const l = itemLevel(); return l < bossNeed(2) ? 0.1 : Math.min(1, 0.136 + 0.036 * Math.floor((l - bossNeed(2)) / 180)); };   // Vespera's ticks by item level (VSPLevelDoTScale: from boss 3's gate)
export const dotEvery = asp => asp >= 1200 ? 0.05 : asp >= 800 ? 0.1 : asp >= 400 ? 0.15 : 0.2;   // seconds between them by attack speed % (VSPPulseDelay)
export const dotFast = asp => 1 + Math.min(1, Math.max(0, (asp - 1200) / 1000));
export const orbEvery = lv => Math.max(1, 14 - lv);   // Shaman: basic hits per power orb, fewer with 108 Prayer Beads
export const speed = () => N.on ? 2.5 * (1 + gear().haste) : (1 + Math.min(400, Math.floor(agi() / 10)) / 100 + gear().aspd) * (1 + haste / 100);   // agi / 10 = whole percents, no float drift; gear speed is past the +400% cap, a timed buff multiplies the lot (lBCHs8Xk)
export const interval = () => Math.max(save.cls === 'vespera' ? 0.02 : 0.1, 0.5 / speed());   // Vespera's floor is lower (VSPRefreshSpeed)
// Equipped stats combined the way the map does (deob.j aE6mjsSSlVg): attack %, and the radiant talisman's all damage, multiply
// item by item; skill %, all %, basic %, crit damage and extra-hit coefficient add up; talisman skill levels don't add (the last one counts).
export const MUL = { atkpct: 1, allx: 1, skillx: 1, basicx: 1 }, SET = { rts: 1, fds: 1, qwe: 1, m: 1, every: 1 };
let gearKey = '', gearVal = null, held = false;   // cached: equipment and skill levels change far less often than hits. held: the away replay knows nothing changed since the last kill
const permAt = (v, lv, atk) => { const [b, p] = Array.isArray(v[0]) ? v[atk < 1e5 ? 0 : atk < 5e7 ? 1 : 2] : v; return b + p * lv; };
export function gear() {
  if (held) return gearVal;
  const key = save.cls + JSON.stringify(save.skills) + (save.perm < 1e5 ? 0 : save.perm < 5e7 ? 1 : 2) + save.eq.map(it => it ? it.k + '+' + it.p : '').join();
  if (key === gearKey) return gearVal;
  const g = { atk: 0, aspd: 0, atkpct: 0, skill: 0, all: 0, allx: 0, basic: 0, crit: 0, proc: 0, rts: 0, fds: 0, qwe: 0, m: 0, every: 0, skillx: 0, basicx: 0, critp: 0, critx: 0, procp: 0, procx: 0, scrit: 0, scritd: 0 };
  if (N.on) { gearKey = key; return gearVal = N.sum(save, info, g, MUL, SET); }
  for (const it of save.eq) if (it) for (const [k, v] of Object.entries(info(it).st)) g[k] = MUL[k] ? (1 + g[k]) * (1 + v) - 1 : SET[k] ? v : g[k] + v;
  g.critp = Math.min(0.35, g.critp); g.procp = Math.min(0.22, g.procp);   // the map's ceilings
  g.crit = (1 + g.crit) * (1 + g.critx) - 1; g.proc = (1 + g.proc) * (1 + g.procx) - 1; g.critx = g.procx = 0;   // the avatars' share is in the totals now
  for (const s of SKILLS) if (s.perm && usable(s)) {   // always-on class skills (Hecate's buffs, Vespera's attack speed)
    for (const [k, v] of Object.entries(s.perm)) { const x = permAt(v, lvOf(s, g), save.perm); if (k === 'procx') g.proc *= 1 + x; else g[k] = MUL[k] ? (1 + g[k]) * (1 + x) - 1 : g[k] + x; }
    if (s.curse) { const l = itemLevel(); g.allx = (1 + g.allx) * (l < bossNeed(9) || l >= bossNeed(16) ? 1 : l < bossNeed(12) ? 3 : l < bossNeed(15) ? 2 : 1.2) - 1; }
  }
  g.scrit = Math.min(1, g.scrit); gearKey = key; return gearVal = g;
}
export const attack = (g = gear()) => (10 + intel() + save.perm + g.atk + 1) * (1 + g.atkpct) - 1;   // the map: (base + gear + 1) x (1 + attack %) - 1
export const lvOf = (s, g) => { const l = save.skills[s.id] || 0; return l && l + g[s.group] + g.every; };
// Item level (map v1ZWEH3PMD8, wbSsy8Bpnw): each boss piece in the 6 normal slots counts (boss - 1) x 30 + 1 + its +, with +20 as 29.
// The attack-speed shop weapon counts 30 at +20 (tOYUSFZhn). Six pieces of the set before at about +16 open the next boss, up to +19 late on (S3Need). A real rule of the world, shown like a gate's level requirement.
export const itemLevel = () => N.on ? N.itemLevel(save) : save.eq.slice(0, 6).reduce((s, it) => { const f = it && info(it); return s + (f && f.kind === 'boss' ? (f.boss - 1) * 30 + 1 + (it.p >= 20 ? 29 : it.p) : f && f.st.aspd && it.p >= 20 ? 30 : 0); }, 0);
export const bossNeed = i => BOSSES[i].need;
export const bestBoss = () => { const l = itemLevel(); return BOSSES.findLastIndex(B => l >= B.need); };   // the highest boss the hero may fight
export function learn(s) {   // returns what the ticket did, for the drop banner
  if (!s) return '';
  const lv = save.skills[s.id] || 0;
  if (!lv) { save.skills[s.id] = 1; return `New skill: ${s.name}!`; }
  if (lv < 7 && Math.random() < 0.05) { save.skills[s.id] = lv + 1; return `${s.name} rose to level ${lv + 1}!`; }
  return lv >= 7 ? `${s.name} is at level 7, its top` : `${s.name} ticket: no rise this time`;
}
export const isOpen = z => z.req.under ? save.lvl < z.req.under : save.lvl >= z.req.lvl && (save.beat || 0) >= z.req.boss && attack() >= z.req.atk;
export const lockText = z => z.req.under ? `below level ${z.req.under}` : [save.lvl < z.req.lvl && `level ${fmt(z.req.lvl)}`, (save.beat || 0) < z.req.boss && `boss ${z.req.boss} beaten`, attack() < z.req.atk && `${fmt(z.req.atk)} attack`].filter(Boolean).join(' and ');   // what is still missing

export const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const pctText = p => +(p * 100).toFixed(3) + '%';
export const skillById = id => SKILLS.find(s => s.id === id);
// One wording for a boss's loot, used by the old game's target card and log.
export const lootText = B => `${B.set} piece ${pctText(B.drop)}${B.ticket ? ` + ${skillById(B.ticket).name} ticket${B.tk ? ' ' + pctText(B.tk) : ''}` : ''}${B.charm ? ` · ${CHARMS[B.charm[0]].name} ${pctText(B.charm[1])}` : ''}`;
// Where a skill's ticket comes from: the first ladder boss that teaches it, else the special boss, else one not built yet.
export const ticketName = s => (BOSSES.find(B => B.ticket === s.id) || SPECIAL.find(S => S.ticket === s.id) || { name: 'a special boss' }).name;

// --- kill rewards, rolled like the map; the live game adds the effects, the time-away replay just adds them up
export const bossOf = id => id >= SP ? SPECIAL[id - SP] : BOSSES[id], curB = () => bossOf(save.boss);
// Who the hero fights next. A boss that rests after a kill (cd) is only visited; save.lastBoss is the one to come home to, a ladder boss or an Extreme one.
export const homeBoss = () => save.lastBoss < SP ? Math.min(save.lastBoss, bestBoss()) : save.lastBoss;
export function toBoss(id) { if (bossOf(id).cd && !curB().cd) save.lastBoss = save.boss; save.boss = id; }
export function nextBoss(rest = save.spT, auto = true) {   // after a kill. rest: seconds until each special boss is back; auto: may go back to a rested one by itself
  if (curB().cd) save.boss = homeBoss();
  const i = N.on && auto ? N.back(save, rest) : -1; if (i >= 0) toBoss(SP + i);
}
export const addBag = it => { const i = save.bag.indexOf(null); if (i < 0) return false; save.bag[i] = it; return true; };
// A drop is [headline, detail, its name in the time-away report]; a skill ticket has no third part, the report lists skills by themselves.
const found = it => { const name = info(it).name; return addBag(it) ? [name + '!', 'In your bag', name] : [name + '!', 'Your bag is full, it was lost', name + ' (bag full, lost)']; };
export const ticket = B => learn(skillById(B.ticket));
export function fieldLoot(z, fb, rand = Math.random) {   // { g gold, x EXP, n permanent-attack rolls won, bag Money Bag gold }
  const x = 1 + (gear().goldx || 0);   // the Belt
  if (fb) { let n = 0; for (let i = 0; i < 15; i++) if (rand() < 0.025) n++; return { g: z.fbGold * x, x: z.xp * 15, n, bag: 0 }; }   // map f6Kge0mna: roll x20 (x10 from zone 19), 15x EXP, 15 rolls
  const g = (z.sure + (rand() < 0.2 ? z.roll : 0)) * x, bag = rand() < z.bag ? z.roll * z.bagX * x : 0;   // sure gold (zones 1-3), a 20% roll, a rare Money Bag
  return { g: g + bag, x: z.xp, n: rand() < 0.025 ? 1 : 0, bag };
}
export function fieldPay(z, dps) {   // what fieldLoot() comes to a minute with this much damage a second; 0.7: the walk to the next monster
  const n = 60 / (z.hp / dps + 0.7);
  return { gold: (z.sure + z.roll * (0.2 + z.bag * z.bagX)) * n * (1 + (gear().goldx || 0)), xp: save.lvl >= MAXLV ? 0 : z.xp * n, perm: permGain(z, 1) * 0.025 * n };
}
export const bestZone = (k, dps) => ZONES.filter(isOpen).reduce((b, z) => fieldPay(z, dps)[k] > (b ? fieldPay(b, dps)[k] : 0) ? z : b, null);   // the open zone that pays the most k: gold, xp or perm
// Permanent attack (map nP5rPErDigS, QamVF0BpCMT): half as much again until a quarter of the zone's cap, less and less from three quarters of it, never past it.
export const permGain = (z, n, fb) => {
  const p = save.perm, c = z.cap; if (!z.perm || !n || p >= c) return 0;
  const early = fb ? p <= c / 4 : p < c / 4, late = p > 0.75 * c ? Math.max(0.02, 4 * (1 - p / c)) : 1;
  return Math.min(c - p, z.perm * (early ? 1.5 : 1) * late * n);
};
export function bossRoll(rand = Math.random) {
  if (N.on) return N.roll(save, curB(), gear(), rand, () => ticket(curB()), k => found({ k, p: 0 }));
  const B = curB(), id = save.boss, got = []; if (id < SP) save.beat = Math.max(save.beat || 0, id + 1);
  if (rand() < B.drop || B.limit && (save.streak[id] || 0) + 1 >= B.limit) {   // from boss 136 a long dry spell ends in a sure drop
    save.streak[id] = 0; const it = { k: B.item(Math.floor(rand() * B.pieces)), p: 0 }, tk = B.tk ? '' : ticket(B);   // ladder tickets come with the drop
    if (!save.noGear) { const f = found(it); if (tk) f[1] += ' · ' + tk; got.push(f); }
    else if (tk) got.push(['Skill ticket!', tk + ' · equipment drops are off']);   // map toggle: skip gear, keep tickets and talismans
  } else save.streak[id] = (save.streak[id] || 0) + 1;
  if (B.tk && rand() < B.tk) got.push(['Skill ticket!', ticket(B)]);   // special bosses roll their ticket on its own
  if (B.charm && rand() < B.charm[1]) got.push(found({ k: 'c' + B.charm[0], p: 0 }));
  if (B.cd) save.spT[id - SP] = B.cd;
  return got;
}

// --- time away: fast-forward what Auto was doing (a field hunt or an arena boss) kill by kill, on the save as it grows.
// Every reward and drop is rolled as in live play. The fighting is simplified to keep it fast: basic hits and one-enemy procs are an
// average per hit, area procs and rare big hits are rolled, and casts, buffs and power orbs run on their real clocks.
export const inLine = (m, from, to, [len, wide]) => {   // is m in a strip from `from` towards `to`?
  const ax = to.x - from.x, az = to.z - from.z, al = Math.hypot(ax, az) || 1, px = m.x - from.x, pz = m.z - from.z, along = (px * ax + pz * az) / al;
  return along >= 0 && along <= len && Math.abs(px * az - pz * ax) / al <= wide / 2;
};
// Shaman's Auto (map SLV268ShamanAuto): which slot to cast on this hit, or null. It spends orbs on Orb of Inner Power only when the orbs still
// to come will fill the gauge again for Explosive Rosary. lv(id): the level, 0 if unknown or replaced; wait(id): seconds until it's ready,
// Infinity if it can't be cast; beads: seconds of 108 Prayer Beads left; iv: seconds between hits.
export function shamanPick({ orbs, lv, wait, beads, iv }) {
  const f = lv('F'), w = lv('W'), cap = 50 + 5 * f, sq = wait('SQ'), up = id => wait(id) <= 0.01, plain = 1 / orbEvery(f), fast = 1 / orbEvery(2 * f);
  const hold = sq > 0.01 && sq <= 2 && orbs >= 0.65 * cap;   // a stocked Rosary is about to come: don't overflow the gauge now
  if (up('SQ') && (!w || orbs >= 0.8 * cap || orbs >= 0.5 * cap && (up('M') || up('SW') && orbs + 61 >= cap))) return 'SQ';
  if (!hold && up('M')) return 'M';
  if (!hold && up('SW')) return 'SW';
  if ((!hold || orbs + 15 <= cap) && up('F')) return 'F';
  for (const id of ['D', 'T', 'R', 'E', 'Q']) if (up(id)) return id;
  if (up('SQ')) { const next = Math.min(...['SW', 'M', 'F', 'D', 'T', 'R'].map(wait)); return orbs < 0.65 * cap && next <= 1.5 && w ? null : 'SQ'; }   // a source due within 1.5 s is worth the wait
  if (!w || orbs < 2 || !up('W')) return null;
  const need = beads > 0 && f ? Math.max(0, (0.25 - fast) * Math.min(beads, 3) / iv) + 2 : 0; if (orbs - 2 < need) return null;   // what the beads will use themselves
  if (sq === Infinity) return 'W';
  if (sq <= 3) return null;
  const till = Math.min(45, sq - 1), lit = Math.min(beads, till);
  let coming = orbs - 2 + ((till - lit) * plain + lit * (fast - 0.25)) / iv;
  if (wait('F') < till) coming += 15 + Math.min(20, till - wait('F')) * (fast - 0.25 - plain) / iv;
  for (const [id, n] of [['R', 7], ['T', 13], ['D', 25], ['SW', 61], ['E', 3], ['Q', 1]]) if (wait(id) < till) coming += n;   // one cast of each, against a boss
  if (wait('M') < till) coming = Math.max(coming, cap - need);
  let keep = cap * (0.25 + 0.55 * (1 - Math.min(1, sq / 15))); if (beads > 0 && 5000 * f > 1500 * w) keep = Math.max(keep, 0.35 * cap);
  return coming < (3000 * lv('SQ') > 1500 * w ? 0.95 : 0.8) * cap || orbs - 2 < keep ? null : 'W';
}
// Summoned units (map h00L, h00N): they go for the nearest enemy within 1,000 units, hit it from 400 away, and stay where the fight leaves them.
const SIGHT = 1000 * UNIT, REACH = 400 * UNIT + 0.5;
export const palSees = (p, foes, ok) => { let b = null, bd = SIGHT; for (const m of foes) { const d = Math.hypot(m.x - p.x, m.z - p.z); if (ok(m) && d < bd) { bd = d; b = m; } } return b; };
export const palWalk = (p, m) => Math.max(0, Math.hypot(m.x - p.x, m.z - p.z) - REACH);   // metres still to go before it can hit
// Runs them up to the time `to`. p: { x, z, tg, t: when it next acts, end }; hit: perHit's pal; hurt(foe, damage, at) returns true if it fell.
export function roam(pals, foes, hit, to, hurt, rand = Math.random) {
  for (const p of pals) while (p.t <= to && p.t < p.end) {
    if (!p.tg || p.tg.back > p.t || p.seen !== p.tg.back) { p.tg = palSees(p, foes, m => m.back <= p.t); if (!p.tg) { p.t += 0.25; continue; } p.seen = p.tg.back; }
    const go = palWalk(p, p.tg), d = Math.hypot(p.tg.x - p.x, p.tg.z - p.z);
    if (go > 0.01) { p.x += (p.tg.x - p.x) / d * go; p.z += (p.tg.z - p.z) / d * go; p.t += go / (hit.speed * UNIT); continue; }
    const near = hit.side && rand() < hit.side.chance && foes.filter(m => m.back <= p.t && Math.hypot(m.x - p.x, m.z - p.z) <= hit.side.r);
    hurt(p.tg, hit.d, p.t); if (near) for (const m of near) if (m.back <= p.t) hurt(m, hit.side.d, p.t);
    p.t += hit.every;
  }
}
// What a basic hit brings right now. on(id): is that slot's state or buff running; orbs: Shaman's. one: average damage to the target, hp at
// most, as damage past what's left is wasted. blasts: rolled procs, share = uses per hit (nth: every Nth hit exactly). casts: skills on a
// cooldown of cd seconds, each with a list of what it does (k: which outcome, share: its odds). Both hit with { d damage to the target, rest:
// to everyone else within r metres of the hero, or of the target with at, or in a line; n hits }. mark: Hammer of Repentance, what a marked
// enemy takes more from each basic hit and each skill hit. haste: attack speed % from procs, on average. orb: Shaman's orbs per hit. pal: a summoned unit's own hits.
export function perHit(hp, on, orbs) {
  const g = gear(), atk = attack(g), iv = interval(), cap = d => Math.min(d, hp), cls = classOf(), lvs = id => { const s = skillById(id); return usable(s) ? lvOf(s, g) : 0; };
  let more = 1, vis = 0, beads = false; const boost = {}, blasts = [], casts = [];
  for (const s of SKILLS) if (usable(s) && on(s.id)) {   // what the running buffs change
    const lv = lvOf(s, g), B = s.boost;
    if (s.amp) more += s.amp * lv;   // Apocalypse
    if (s.vision) { vis = lv; more *= 1 + 0.12 * lv; }   // Miracle Vision
    if (s.beads) beads = true;
    if (B) { const o = boost[B.id] ||= { add: 0, chance: 0, chanceAdd: 0, mul: 1 }; o.add += (B.add || 0) * lv; o.chance = Math.max(o.chance, B.chance || 0); o.chanceAdd += B.chanceAdd || 0; if (B.mul) o.mul *= B.mul[0] + B.mul[1] * lv; }
  }
  const amp = (1 + g.all) * (1 + g.allx), sk = (1 + g.skill) * (1 + g.skillx) * amp * (1 + g.scrit * g.scritd) * more, bas = (1 + g.basic) * (1 + g.basicx) * amp, hit = atk * bas;
  const up = (p, dur) => 1 - (1 - p) ** (dur / iv);   // share of hits inside a state that each hit starts or renews with chance p
  let every = 0, events = 0, extra = 0, mark = { hit: 0, skill: 0 }, haste = 0, orb = 0, pal = null;   // extra: what Revolver and Ouroboros add to every skill hit
  if (save.cls === 'vespera') return { one: cap(hit) + vesperaAvg(atk, iv, up, cap, lvs), blasts, casts, mark, haste, orb, pal };
  const phUp = up(SKILLS.reduce((n, s) => n + (s.phantom && usable(s) ? s.chance : 0), 0), 8);   // Rakshasa: share of time the phantom is out
  for (const s of SKILLS) if (s.every && usable(s)) every += s.coef * atk * lvOf(s, g) * sk;   // Omniblade's Q, Astarte's Battle Mastery
  let one = g.crit > 0 ? (1 - g.critp) * cap(hit + every) + g.critp * cap(hit * Math.max(1, g.crit) + every) : cap(hit + every);
  if (g.proc > 0) one += g.procp * cap(atk * g.proc * sk);
  for (const s of SKILLS) {
    if (s.every || !usable(s) || s.needs && !on(s.needs)) continue;
    const lv = lvOf(s, g), own = cls.auto && s.chance < 1 ? cls.auto : 1, b = boost[s.id] || { add: 0, chance: 0, chanceAdd: 0, mul: 1 };   // Rakshasa's marks go off by themselves while you're away
    const wide = vis && (s.id === 'Q' || s.id === 'SQ'), orb3 = s.cost && beads;   // Miracle Vision: Q and SQ reach 800 and add 1,100x its level. Prayer Beads: Orb of Inner Power deals triple and reaches 1200
    const raw = c => (c * lv + b.add + (wide ? 1100 * vis : 0)) * atk * own * (s.basic ? bas : sk) * b.mul * (orb3 ? 3 : 1); let i = 0;
    const blast = (share, coef, a = {}, n = 1, rest = coef) => ({ key: s.id + i++, share, d: raw(coef), rest: raw(rest), n, at: a.at, line: a.line && a.line.map(x => x * UNIT), r: (wide ? 800 : orb3 ? 1200 : a.areaL ? a.areaL[0] + a.areaL[1] * lv : a.area || 0) * UNIT });
    const does = (share, coef, a, n, rest) => {   // a crowd, or a rare hit that takes a real bite out of the target: rolled; the rest: into the average
      const o = blast(share, coef, a, n, rest);
      if (o.r || s.haste || share < 0.3 && o.d > hp / 20) blasts.push({ ...o, nth: s.nth || a.per, haste: s.haste }); else { one += share * cap(o.d); if (!s.chain) events += share * o.n; }
    };
    if (s.chain) extra += s.chain * raw(s.coef);
    const vs = s.pick ? s.pick.map(a => [a, 1 / s.pick.length]) : s.roll ? s.roll.map((a, i) => [a, WHEEL[i]]) : [[s, 1]], list = [], state = s.act && (s.over || s.hits);
    if (state && on(s.id)) {
      if (s.summon) {   // they fight on their own clock
        const { every, speed, side } = s.summon; pal = { every, speed, d: raw(s.coef), side: side && { chance: side.chance, d: raw(side.coef), r: side.area * UNIT } };
      } else if (s.coef) does(1 / (s.per || 1), s.coef, s);   // each hit in the state adds it
    }
    const rate = s.nth ? 1 / s.nth : own < 1 ? 1 / (0.5 / iv + 1 / s.chance) : (b.chance || s.chance) + b.chanceAdd;   // procs: uses per hit; a waiting mark adds its wait
    for (const [k, [a, share]] of vs.entries()) {
      const r = rate * share, m = a.multi ? a.multi[0] : 1, ph = i => a.ph ? 1 + (a.ph[i] - 1) * phUp : 1;
      if (a.then && on(s.id + 'then')) if (a.then.all) extra += a.then.all * lv * atk * bas; else does(1, a.then.coef, a.then);
      if (a.mark) mark = { hit: a.mark[1] * lv * atk * sk, skill: a.mark[1] * lv * atk * bas * more };
      if (s.cd) {
        if (state || !a.coef) continue;
        const outs = [blast(share, a.coef + (a.spend || 0) * orbs, a, m)]; if (a.plus) outs.push(blast(share, a.plus.coef, a.plus)); if (a.others) outs.push(blast(share, 0, a.others, 1, a.others.coef));
        for (const o of outs) list.push({ ...o, k, reset: a.reset, mark: a.mark && a.mark[0], then: a.then && a.then.over });
      } else if (a.over) { does(up(r, a.over), a.coef, a); if (a.haste) haste += up(r, a.haste[2]) * a.haste[0]; }
      else if (a.eye) { const live = up(r, a.eye.dur); does(live * a.eye.chance, a.coef, {}); does(live * (a.eye.end || r), a.eye.burst, a.eye); }   // a rough share
      else if (a.coef) does(r, a.coef * ph(0), a, m, a.coef * ph(1));
    }
    if (s.count) blasts.push({ key: 'count', share: s.chance / s.count, d: 0, rest: 0, n: 0, r: 0, reset: 1 });   // Majesty: every 40th proc ends the cooldowns
    if (s.cd) casts.push({ id: s.id, s, lv, cd: cdOf(s, lv) + iv * (1 / s.chance - 1), list, act: s.act && cls.order.split(' ').indexOf(s.id) + 1,   // act: its place in the auto-cast order, one a hit
      rides: s.act && !cls.order.split(' ').includes(s.id), dur: s.hits ? s.hits * iv : durOf(s.over, lv) || (s.boost ? s.boost.dur : s.vision || s.beads || 0) });   // rides: Battle Crusader's three that come with Apocalypse
  }
  if (lvs('W') && SKILLS.some(s => s.cost)) {   // Shaman: an orb every few hits; with the beads on, a hit may spend one
    const f = lvs('F'), d = 5000 * atk * f * sk; orb = 1 / orbEvery(beads ? 2 * f : f);
    if (beads && orbs >= 1) blasts.push({ key: 'bead', share: 0.25, d, rest: d, n: 1, r: 0, orbs: -1 });
  }
  one += events * cap(extra); for (const o of [...blasts, ...casts.flatMap(c => c.list)]) { if (o.d) o.d += o.n * extra; o.rest += o.n * extra; }
  if (pal) { pal.d += extra; if (pal.side) pal.side.d += extra; }
  mark.hit += events * mark.skill;
  const W = SKILLS.find(s => s.cut); if (W && usable(W)) { const x = 1 + 0.01 * up(W.chance, 4); one *= x; for (const o of blasts) { o.d *= x; o.rest *= x; } }
  return { one, blasts, casts, mark, haste, orb, pal };
}
// Auto fights the foes for sec seconds: a field boss first, then the nearest. A foe is { x, z, hp, back: when it stands again, mark: until
// when Hammer of Repentance marks it, r: how close the hero stands, fb: field boss, big: counts as a boss for orbs }. pay(foe, at) pays for a
// kill and sets the foe's hp and back.
export function brawl(foes, h, sec, pay, rand = Math.random, cut) {   // cut: the new game's free cut, carried on from the save
  if (N.on) { const fell = (m, at) => { held = false; pay(m, at); }; brawl13(foes, h, sec, fell, rand, cut, () => { held = false; const g = gear(); held = true; return g; }); held = false; return; }
  const fell = (m, at) => { held = false; pay(m, at); };
  const left = {}, ready = {}, until = {}, hastes = {}, far = (m, o = h) => Math.hypot(m.x - o.x, m.z - o.z);   // left: hits until each area proc; ready: when each cast is; until: when each state ends
  const past = rand() * 3600, on = id => until[id] > hitT, lv = id => { const s = skillById(id); return usable(s) ? lvOf(s, gear()) : 0; };   // past: how long the hero had been fighting, so casts and buffs are already mid-cycle
  const wait = b => b.nth || (b.share >= 1 ? 1 : Math.ceil(Math.log(1 - rand()) / Math.log(1 - b.share)) || 1);   // hits until a roll comes up
  let t = 0, tg = null, hitT = 0, fresh = 1, free = 0, orbs = 25, procHaste = 0, pals = [];   // hitT: the next basic hit; fresh: the first hit on this target is still to come; free: hits until another cast may go (one a hit)
  const buff = (c, at) => {   // what a cast starts
    const H = c.s?.haste, P = c.s?.summon; if (c.dur) until[c.id] = at + c.dur;
    if (P && at + c.dur > 0) pals = Array.from({ length: P.n }, (_, i) => { const a = 2 * Math.PI * i / P.n; return { x: h.x + Math.cos(a) * 250 * UNIT, z: h.z + Math.sin(a) * 250 * UNIT, t: Math.max(at, 0), end: at + c.dur }; });
    if (H) { const k = H[3] ? 'blade' : c.id, o = hastes[k]; hastes[k] = { t: H[3] && o?.t > at ? o.t + H[3] : at + H[2], pct: H[0] + H[1] * (c.lv || 0) }; }   // Neo: Blade's buffs are one, which later casts stretch
  };
  for (;;) {
    const fb = foes.find(m => m.fb && m.back <= t);
    if (!tg || fb && tg !== fb) {
      tg = fb || null; if (!tg) for (const m of foes) if (m.back <= t && (!tg || far(m) < far(tg))) tg = m;
      if (!tg) { t = Math.min(...foes.map(m => m.back)); if (t > sec) break; continue; }
      const d = far(tg); fresh = 1;
      if (d > tg.r) { t += (d - tg.r) / WALK; h.x = tg.x + (h.x - tg.x) / d * tg.r; h.z = tg.z + (h.z - tg.z) / d * tg.r; }
      hitT = Math.max(hitT, t);
    }
    if (hitT > sec) break;
    gear(); held = true; haste = procHaste; for (const k in hastes) if (hastes[k].t > hitT) haste += hastes[k].pct;
    let P = perHit(tg.hp, on, orbs);
    for (const c of P.casts) if (ready[c.id] == null) { ready[c.id] = c.cd - past % c.cd; buff(c, ready[c.id] - c.cd); }
    if (!t) P = perHit(tg.hp, on, orbs);
    const iv = interval(), one = P.one + (tg.mark > hitT ? P.mark.hit : 0), full = 50 + 5 * lv('F'); procHaste = P.haste;
    let n = Math.max(fresh, tg.hp / one), what = tg;   // what comes first, and after how many hits
    for (const b of P.blasts) { const o = left[b.key]?.share === b.share ? left[b.key] : left[b.key] = { share: b.share, n: wait(b) }, k = Math.max(fresh, o.n); if (k < n) { n = k; what = b; } }
    let limit = pals.length ? 1 : STEP;   // units may take the target first: look again each second
    if (P.orb) {   // Shaman picks by her orbs
      const wait = id => { const c = P.casts.find(c => c.id === id); return c ? Math.max(0, ready[id] - hitT) : Infinity; };
      const id = shamanPick({ orbs, lv, wait, beads: Math.max(0, (until.F || 0) - hitT), iv }), k = Math.max(fresh, free);
      if (id && k < n) { n = k; what = P.casts.find(c => c.id === id); } else if (!id) limit = 3 * iv;   // orbs and cooldowns move: ask again in a few hits
    } else for (const c of P.casts.sort((a, b) => (a.act || 0) - (b.act || 0))) {
      if (c.rides || c.dur > 1e6 && on(c.id)) continue;
      const k = Math.max(fresh, c.act ? free : 0, (ready[c.id] - hitT) / iv + 1); if (k < n) { n = k; what = c; }
    }
    const ends = [...Object.values(until), ...Object.values(hastes).map(o => o.t), tg.mark].filter(x => x > hitT);
    const most = (Math.min(hitT + limit, sec, ...ends) - hitT) / iv + 1; if (most < n) { n = most; what = null; }
    const at = hitT + (n - 1) * iv, aim = tg; let list = [];
    if (pals.length && P.pal) { pals = pals.filter(p => p.end > hitT - iv); roam(pals, foes, P.pal, at, (m, d, when) => { m.hp -= d + (m.mark > when ? P.mark.skill : 0); if (m.hp <= 0) { fell(m, when); if (m === tg) tg = null; } }, rand); }
    if (tg) tg.hp = what === tg ? 0 : tg.hp - n * one; fresh = 0; free = Math.max(0, free - n); orbs = Math.min(full, orbs + n * P.orb); for (const b of P.blasts) left[b.key].n -= n;
    if (what?.list) { for (const c of P.casts) if (c === what || c.rides && what.id === 'F') {   // a cast: roll its outcome
      let x = rand(); ready[c.id] = at + c.cd; if (c.act) free = 1;
      const o = c.list.find((b, i, l) => b.k !== l[i - 1]?.k && (x -= b.share) < 0), G = c.s?.gain; if (o) list.push(...c.list.filter(b => b.k === o.k));
      if (o?.then) until[c.id + 'then'] = at + o.then;
      buff(c, at);
      if (c.s?.spend) orbs = 0; else if (c.s?.cost) orbs -= c.s.cost;
      else if (G) orbs = Math.min(full, orbs + (Array.isArray(G) ? 1 + foes.reduce((n, m) => n + (m.back <= at && far(m) <= c.s.area * UNIT ? G[m.fb || m.big ? 1 : 0] : 0), 0) : G));
    } } else if (what && what !== aim) { left[what.key].n = wait(what); list = [what]; if (what.haste) buff({ s: what }, at); orbs += what.orbs || 0; }
    if (list[0]?.reset) for (const c of P.casts) if (c.act && c !== what && c.id !== 'M') ready[c.id] = at;
    for (const b of list) for (const m of foes) {
      if (m !== tg && (m.back > at || (b.line ? !inLine(m, h, aim, b.line) : far(m, b.at === 2 ? pals[0] || aim : b.at ? aim : h) > b.r))) continue;
      if (m === tg && b.at === 2 && far(m, pals[0] || aim) > b.r) continue;   // Nicholas's wave can miss the target
      if (b.mark) m.mark = at + b.mark;
      m.hp -= (m === tg ? b.d : b.rest) + (m.mark > at ? b.n * P.mark.skill : 0); if (m !== tg && m.hp <= 0) fell(m, at);
    }
    t = at; hitT = at + iv;
    if (tg && tg.hp <= 0) { fell(tg, at); tg = null; t = at + Math.min(0.3, iv * 0.6); }   // the swing holds the hero in place
  }
  haste = 0; held = false;
}
function vesperaAvg(atk, iv, up, cap, lv) {   // her skills use attack only
  const [Q, W, E, R, F, D, SQ, SW, M] = ['Q', 'W', 'E', 'R', 'F', 'D', 'SQ', 'SW', 'M'].map(lv), d = c => cap(c * atk), asp = speed() * 100 - 100, sc = dotScale();
  const poison = W && 90 * (W + SQ), bleed = E && 180 * 1.5 * (E + SW), corrupt = R && 850 * (R + M);   // 1.5: between one and two bleed stacks
  const live = poison * up(0.09, 8) + bleed * up(0.07, 6) + corrupt * up(0.04, 7), tick = d(live * 50 * sc * dotFast(asp));
  return 0.25 * d(35 * (Q && Q + D)) + 0.25 * d(25000 * D) + 0.02 * d(13200 * F) + 0.0175 * d(48000 * SQ) + 0.01 * d(242000 * SW) + 0.007 * d(1.6666e7 * M)
    + (iv / dotEvery(asp) + 1 / 3 + (D && Q ? 0.25 : 0)) * tick + 0.09 * d(poison * sc) + 0.07 * d(bleed * sc) + 0.04 * d(corrupt * sc) + (M ? 0.007 * d(live * 50 * sc * 15 * M) : 0);
}
export const walk = () => N.on ? WALK * (1 + gear().haste) : WALK;
export const WALK = 6.5, RESPAWN = 3;   // metres a second; seconds until a monster is back
const STEP = 60;   // a long fight is refigured this often, with what the hero gained since
export const fieldFoes = (z, fbT) => [...z.slots.map(([x, y]) => ({ x, z: y, r: 1.65, hp: z.hp, back: 0, mark: 0 })), { x: C.x, z: C.z, r: 1.9, hp: z.hp * 10, back: fbT, mark: 0, fb: true }];   // the field boss is last
export function addXp(x) {   // pays EXP into the save and says how much of it counted: none at the top level
  if (save.lvl >= MAXLV) return 0;
  save.xp += x; while (save.lvl < MAXLV && save.xp >= need(save.lvl)) { save.xp -= need(save.lvl); save.lvl++; }
  return x;
}
export function fieldFell(z, m, at, rand = Math.random) {   // one field kill away from the screen: pays into the save and sets when the monster is back
  const L = fieldLoot(z, m.fb, rand), p = permGain(z, L.n, m.fb);
  m.hp = z.hp * (m.fb ? 10 : 1); m.back = at + (m.fb ? z.fbBack : RESPAWN); m.mark = 0;
  save.gold += L.g; save.perm += p;
  return { g: L.g, x: addXp(L.x), p, fb: !!m.fb };
}
export const BOSS_GAP = 2.5;   // seconds between an arena boss falling and the next one standing (bossT)
export function catchUp(a, sec, rand = Math.random) {   // a: the away mark { z field index | b boss id }; sec: seconds away. Changes the save.
  const out = { kills: 0, fb: 0, boss: 0, gold: 0, xp: 0, perm: 0, lv0: save.lvl, drops: [] }, z = ZONES[a.z];
  const fbT = z && save.fbT[z.i] || 0;   // when this field's boss is back, in seconds from leaving
  const rest = [...save.spT];   // when each special boss has rested, in seconds from leaving
  for (let i = 0; i < save.spT.length; i++) save.spT[i] = Math.max(0, save.spT[i] - sec);   // every timer keeps running while you're away
  for (const i in save.fbT) if ((save.fbT[i] -= sec) <= 0) delete save.fbT[i];
  if (a.b != null) {   // arena: the same boss again and again; nextBoss() says who comes after a kill
    save.boss = rest[a.b - SP] > 0 ? homeBoss() : a.b;
    brawl([{ x: 0, z: 0, r: 0, hp: curB().hp, back: BOSS_GAP, mark: 0, big: true }], { x: 0, z: 0 }, sec, (m, at) => {
      const B = curB(); out.boss++; out.drops.push(...bossRoll(rand)); if (B.cd) rest[B.id - SP] = at + B.cd;
      nextBoss(rest.map(t => t - at - BOSS_GAP));
      m.hp = curB().hp; m.back = at + BOSS_GAP; m.mark = 0;
    }, rand, save.cut);
    rest.forEach((t, i) => { save.spT[i] = Math.max(0, t - sec); });
  }
  if (z) {
    const foes = fieldFoes(z, fbT), fb = foes[foes.length - 1];
    brawl(foes, { x: C.x, z: C.z + GRID_STEP }, sec, (m, at) => {   // the hero starts where enter() puts them
      const L = fieldFell(z, m, at, rand); out.kills++; if (L.fb) out.fb++; out.gold += L.g; out.xp += L.x; out.perm += L.p;
    }, rand, save.cut);
    if (fb.back > sec) save.fbT[z.i] = fb.back - sec; else delete save.fbT[z.i];
  }
  return out;
}
// Saves from before the map's season 3 numbers: special bosses moved to their own ids, the old special is number 7 now, and bosses beaten are remembered.
export function upgradeSave(s) {
  if (s.v >= 3) return s;
  const old = it => it && it.k[0] === 'x' ? { ...it, k: 'x7.' + it.k.split('.')[1] } : it, worn = [...s.eq, ...s.bag].filter(it => it?.k[0] === 'b').map(it => +it.k.slice(1).split('.')[0]);
  s.eq = s.eq.map(old); s.bag = s.bag.map(old); s.btimes = (s.btimes || []).slice(0, 100); s.streak = (s.streak || []).slice(0, 100);
  s.beat = Math.max(0, ...worn, s.btimes.findLastIndex(t => t?.length) + 1);
  if (s.boss >= 100) s.boss = 0; if (s.lastBoss >= 100) s.lastBoss = 0; if (s.away?.b >= 100) s.away = null;
  s.spT = []; s.fbT = {}; s.v = 3; return s;
}
