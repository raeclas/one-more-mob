// One More Mob (field3d): the map's rules as pure functions of the save. No DOM, no Three.js.
import { C, GRID_STEP, UNIT, CLASSES, SHOP, XPIECES, SPECIAL, CHARMS, TIER, SETS, PIECES, FORGE, SKILLS, BOSSES, FB_RESPAWN, WHEEL, ZONES, useClass } from './data.js';
let save;
export const useSave = s => { save = s; held = false; useClass(s.cls); };   // the save is one hero; its class picks the skill table
export const fmt = n => { n = Math.round(n); if (n < 1e4) return n.toLocaleString('en'); for (const [v, s] of [[1e15, 'Q'], [1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']]) if (n >= v) return n >= v * 1e3 && v === 1e15 ? n.toExponential(2).replace('+', '') : +(n / v).toFixed(n / v < 100 ? 1 : 0) + s; };
export const tri = n => n * (n + 1) / 2;
export const grow = ([b, s1, s2], p) => b + tri(Math.min(p, 20)) * s1 + tri(Math.max(0, Math.min(p, 20) - 10)) * s2;   // the map's enhance curve
// Enhancing: +0..+20, a failure costs only the gold. Tier 13 and up (boss 8+) has lower odds, as in the map (pYhMC4icmje).
// Shop weapons keep 1.8% from +15 to +19 (flat15), except the attack-speed weapon, which drops to 0.45% like boss gear.
export const ODDS = (p, t, flat15) => p >= 15 && flat15 ? 0.018 : (t >= 13 ? [1, 0.24, 0.09, 0.012, 0.003] : [1, 0.3, 0.12, 0.018, 0.0045])[p < 3 ? 0 : p < 7 ? 1 : p < 10 ? 2 : p < 15 ? 3 : 4];
// An item is { k, p }: k 's0'-'s2' shop, 'b<boss>.<piece>' boss gear, 'c<n>' talisman or insignia; p is its +.
export function info(it) {
  if (it.k[0] === 's') { const d = SHOP[+it.k.slice(1)], q = Math.min(it.p, 20); return { name: d.name + (it.p ? ' +' + it.p : ''), slot: 'n', kind: 'shop', icon: 'Blade', tier: 0, cost: d.cost, flat15: !d.aspd, st: d.aspd ? { aspd: d.aspd(q) / 100 } : { atk: d.atk + tri(q) * d.step + tri(Math.max(0, q - 10)) * 8 * d.step } }; }
  if (it.k[0] === 'x') {
    const [n, pc] = it.k.slice(1).split('.').map(Number), X = XPIECES[pc], S = SPECIAL[n - 1], st = { atk: grow([3417, 114, 911], it.p) };
    if (X.st) st[X.st] = grow([0.01, 0.001, 0.001], it.p);
    return { name: `${S.set} ${X.name}${it.p ? ' +' + it.p : ''}`, slot: X.slot, kind: 'special', icon: X.icon, only: X.only, tier: 101, cost: 8.2e12, st };
  }
  if (it.k[0] === 'c') { const d = CHARMS[+it.k.slice(1)]; return { name: `${d.name} +${it.p}`, slot: d.slot, kind: 'charm', icon: d.slot, st: d.st(it.p) }; }
  const [b, pc] = it.k.slice(1).split('.').map(Number), tier = b + 5, T = TIER[tier - 6], st = { atk: grow(T[0], it.p) };
  if (pc === 0) { st.skill = grow(T[1], it.p); st.all = grow(T[2], it.p); }
  else st[['', 'atkpct', 'proc', 'crit', 'basic'][pc]] = grow(T[pc + 2], it.p);
  return { name: `${SETS[b - 1]} ${PIECES[pc]}${it.p ? ' +' + it.p : ''}`, slot: 'n', kind: 'boss', icon: PIECES[pc], boss: b, tier, cost: FORGE[tier - 6], st };
}
export const pct = v => '+' + (v < 0.1 ? +(v * 100).toFixed(2) : v < 10 ? +(v * 100).toFixed(1) : fmt(v * 100)) + '%';
export const STAT = {
  atk: ['Attack', v => '+' + fmt(v)], atkpct: ['Attack bonus', pct], skill: ['Skill damage', pct], all: ['All damage', pct], allx: ['All damage, separate', pct], skillx: ['Skill damage, separate', pct], basicx: ['Basic attack damage, separate', pct],
  basic: ['Basic attack damage', pct], crit: ['Critical hit (35% a hit)', v => '×' + +v.toFixed(2)], proc: ['Extra skill hit (20% a hit)', v => fmt(v) + '× attack'],
  aspd: ['Attack speed', pct], rts: ['R, T, SQ skill level', v => '+' + v], fds: ['F, D, SW skill level', v => '+' + v],
};
// Hero stats: each level gives +1 intelligence (+1 attack) and +1 agility (+0.1% attack speed, counted in whole percents, up to +400%).
export const need = l => l < 2 ? 200 : 150 * (l + 1);   // the map's hero EXP curve (war3mapMisc: 200 for level 2, then +150 per level); cap 5,000
export const MAXLV = 5000;
export const intel = () => save.lvl - 1, agi = () => save.lvl - 1;
// Map: cooldown = 0.5 s x 100 / (100 + bonus %), never under 0.10 s. The level bonus is whole percents (+1% per 10 levels, up to +400%).
// Overdrive's "+15% max attack speed" is never applied to the map's Omniblade (only to another hero), so it adds no speed here.
let haste = 0;   // % attack speed from timed skills (Apostle Transformation, Ancient Trigger, Dark Knight's Overdrive)
export const setHaste = v => { haste = v; };
export const cdOf = (s, lv) => Array.isArray(s.cd) ? s.cd[0] - s.cd[1] * lv : s.cd;   // some cooldowns shorten with the skill's level
export const durOf = (v, lv) => Array.isArray(v) ? v[0] + v[1] * lv : v;   // a state's seconds; some grow with the skill's level
// The map gives a hero one of each pair: SQ takes Q's place, SW takes W's (E's for Shaman and Blazing Flower); Vespera keeps all ten.
export const classOf = () => CLASSES[save.cls] || CLASSES.omni;
export const swapOf = id => { const e = classOf().swap; return e === null ? null : id === 'Q' ? 'SQ' : id === (e || 'W') ? 'SW' : null; };
export const usable = s => save.skills[s.id] > 0 && !(save.skills[swapOf(s.id)] > 0);
export const dotScale = () => { const l = itemLevel(); return l < 330 ? 0.1 : Math.min(1, 0.136 + 0.036 * Math.floor((l - 330) / 180)); };   // Vespera's ticks by item level (VSPLevelDoTScale)
export const dotEvery = asp => asp >= 1200 ? 0.05 : asp >= 800 ? 0.1 : asp >= 400 ? 0.15 : 0.2;   // seconds between them by attack speed % (VSPPulseDelay)
export const dotFast = asp => 1 + Math.min(1, Math.max(0, (asp - 1200) / 1000));
export const orbEvery = lv => Math.max(1, 14 - lv);   // Shaman: basic hits per power orb, fewer with 108 Prayer Beads
export const speed = () => (1 + Math.min(400, Math.floor(agi() / 10)) / 100 + gear().aspd) * (1 + haste / 100);   // agi / 10 = whole percents, no float drift; gear speed is past the +400% cap, a timed buff multiplies the lot (lBCHs8Xk)
export const interval = () => Math.max(save.cls === 'vespera' ? 0.02 : 0.1, 0.5 / speed());   // Vespera's floor is lower (VSPRefreshSpeed)
// Equipped stats combined the way the map does (deob.j aE6mjsSSlVg): attack %, and the radiant talisman's all damage, multiply
// item by item; skill %, all %, basic %, crit damage and extra-hit coefficient add up; talisman skill levels don't add (the last one counts).
export const MUL = { atkpct: 1, allx: 1, skillx: 1, basicx: 1 }, SET = { rts: 1, fds: 1 };
let gearKey = '', gearVal = null, held = false;   // cached: equipment and skill levels change far less often than hits. held: the away replay knows nothing changed since the last kill
const permAt = (v, lv, atk) => { const [b, p] = Array.isArray(v[0]) ? v[atk < 1e5 ? 0 : atk < 5e7 ? 1 : 2] : v; return b + p * lv; };
export function gear() {
  if (held) return gearVal;
  const key = save.cls + JSON.stringify(save.skills) + (save.perm < 1e5 ? 0 : save.perm < 5e7 ? 1 : 2) + save.eq.map(it => it ? it.k + '+' + it.p : '').join();
  if (key === gearKey) return gearVal;
  const g = { atk: 0, aspd: 0, atkpct: 0, skill: 0, all: 0, allx: 0, basic: 0, crit: 0, proc: 0, rts: 0, fds: 0, skillx: 0, basicx: 0, scrit: 0, scritd: 0 };
  for (const it of save.eq) if (it) for (const [k, v] of Object.entries(info(it).st)) g[k] = MUL[k] ? (1 + g[k]) * (1 + v) - 1 : SET[k] ? v : g[k] + v;
  for (const s of SKILLS) if (s.perm && usable(s)) {   // always-on class skills (Hecate's buffs, Vespera's attack speed)
    for (const [k, v] of Object.entries(s.perm)) { const x = permAt(v, lvOf(s, g), save.perm); if (k === 'procx') g.proc *= 1 + x; else g[k] = MUL[k] ? (1 + g[k]) * (1 + x) - 1 : g[k] + x; }
    if (s.curse) { const l = itemLevel(); g.allx = (1 + g.allx) * (l < 1590 || l > 2849 ? 1 : l < 2130 ? 3 : l < 2670 ? 2 : 1.2) - 1; }
  }
  gearKey = key; return gearVal = g;
}
export const attack = (g = gear()) => (10 + intel() + save.perm + g.atk + 1) * (1 + g.atkpct) - 1;   // the map: (base + gear + 1) x (1 + attack %) - 1
export const lvOf = (s, g) => { const l = save.skills[s.id] || 0; return l && l + (s.group ? g[s.group] : 0); };
// Item level (map v1ZWEH3PMD8, wbSsy8Bpnw): each boss piece in the 6 normal slots counts (tier - 6) x 30 + 1 + its +, with +20 as 29.
// The attack-speed shop weapon counts 30 at +20 (tOYUSFZhn). Boss n needs (n - 1) x 180 - 30 (J5AwCDf8). A real rule of the world, shown like a gate's level requirement.
export const itemLevel = () => save.eq.slice(0, 6).reduce((s, it) => { const f = it && info(it); return s + (f && f.kind === 'boss' ? (f.tier - 6) * 30 + 1 + (it.p >= 20 ? 29 : it.p) : f && f.st.aspd && it.p >= 20 ? 30 : 0); }, 0);
export const bossNeed = i => Math.max(0, i * 180 - 30);
export function learn(s) {   // returns what the ticket did, for the drop banner
  if (!s) return '';
  const lv = save.skills[s.id] || 0;
  if (!lv) { save.skills[s.id] = 1; return `New skill: ${s.name}!`; }
  if (lv < 7 && Math.random() < 0.05) { save.skills[s.id] = lv + 1; return `${s.name} rose to level ${lv + 1}!`; }
  return lv >= 7 ? `${s.name} is at level 7, its top` : `${s.name} ticket: no rise this time`;
}
export const isOpen = z => !z.req || (z.req.under ? save.lvl < z.req.under : save.lvl >= z.req.lvl && attack() >= (z.req.atk || 0));
export const lockText = z => z.req.under ? `below level ${z.req.under}` : [z.req.lvl && `level ${fmt(z.req.lvl)}`, z.req.atk && `${fmt(z.req.atk)} attack`].filter(Boolean).join(' and ');
// A field boss makes 15 rolls and adds them at once; the map checks its cap and catch-up with > / <= instead of >= / <.
export const under = (t, fb) => fb ? save.perm <= t : save.perm < t;
export const permBoost = (f, fb) => f >= 15 && f <= 17 && under(1.2e5, fb) ? 40 : f >= 19 && f <= 20 && under(6e5, fb) ? 30 : 1;

export const pctText = p => +(p * 100).toFixed(3) + '%';
export const skillById = id => SKILLS.find(s => s.id === id);
// One wording for a boss's loot, used by the arena list, the target card and the log.
export const lootText = B => `${B.set} piece ${pctText(B.drop)}${B.ticket ? ` + ${skillById(B.ticket).name} ticket${B.tk ? ' ' + pctText(B.tk) : ''}` : ''}${B.charm ? ` · ${CHARMS[B.charm[0]].name} ${pctText(B.charm[1])}` : ''}`;
// Where a skill's ticket comes from: the first ladder boss that teaches it, else the special boss, else one not built yet.
export const ticketName = s => (BOSSES.find(B => B.ticket === s.id) || SPECIAL.find(S => S.ticket === s.id) || { name: 'a special boss' }).name;

// --- kill rewards, rolled like the map; the live game adds the effects, the time-away replay just adds them up
export const curB = () => save.boss >= 100 ? SPECIAL[save.boss - 100] : BOSSES[save.boss];
export const addBag = it => { const i = save.bag.indexOf(null); if (i < 0) return false; save.bag[i] = it; return true; };
export const toBag = it => addBag(it) ? 'In your bag' : 'Your bag is full, it was lost';
export const ticket = B => learn(skillById(B.ticket));
export function fieldLoot(z, fb, rand = Math.random) {   // { g gold, x EXP, n permanent-attack rolls won, bag Money Bag gold }
  if (fb) { let n = 0; for (let i = 0; i < 15; i++) if (rand() < 0.025) n++; return { g: z.fbGold, x: z.xp * 15, n, bag: 0 }; }   // map f6Kge0mna: roll x20 (x10 from field 19), 15x EXP, 15 rolls
  const g = z.sure + (rand() < 0.2 ? z.roll : 0), bag = rand() < z.bag ? z.roll * z.bagX : 0;   // sure gold (fields 1-3), a 20% roll, a rare Money Bag
  return { g: g + bag, x: z.xp, n: rand() < 0.025 ? 1 : 0, bag };
}
export const permGain = (z, n, fb) => z.perm && n && under(z.cap, fb) ? z.perm * n * permBoost(z.f, fb) : 0;
export function bossRoll(rand = Math.random) {   // ladder and special bosses: the main drop (1 of its pieces) with its ticket, a talisman roll; specials then rest
  const B = curB(), id = save.boss, got = [];   // got: [headline, detail] pairs
  if (rand() < B.drop) {
    save.streak[id] = 0; const it = { k: B.item(Math.floor(rand() * B.pieces)), p: 0 }, tk = B.tk ? '' : ticket(B);   // ladder tickets come with the drop
    if (!save.noGear) got.push([info(it).name + '!', toBag(it) + (tk ? ' · ' + tk : '')]);
    else if (tk) got.push(['Skill ticket!', tk + ' · equipment drops are off']);   // map toggle: skip gear, keep tickets and talismans
  } else save.streak[id] = (save.streak[id] || 0) + 1;
  if (B.tk && rand() < B.tk) got.push(['Skill ticket!', ticket(B)]);   // special bosses roll their ticket on its own
  if (B.charm && rand() < B.charm[1]) { const it = { k: 'c' + B.charm[0], p: 0 }; got.push([info(it).name + '!', toBag(it)]); }
  if (B.cd) { save.spT[id - 100] = B.cd; if (itemLevel() < bossNeed(save.lastBoss)) save.lastBoss = BOSSES.findLastIndex((_, i) => itemLevel() >= bossNeed(i)); }
  return got;
}

// --- time away: fast-forward what Auto was doing (a field hunt or an arena boss) kill by kill, on the save as it grows.
// Every reward and drop is rolled as in live play. The fighting is simplified to keep it fast: basic hits and one-enemy procs are an
// average per hit, area procs and rare big hits are rolled, and casts, buffs and power orbs run on their real clocks.
export const inLine = (m, from, to, [len, wide]) => {   // is m in a strip from `from` towards `to`?
  const ax = to.x - from.x, az = to.z - from.z, al = Math.hypot(ax, az) || 1, px = m.x - from.x, pz = m.z - from.z, along = (px * ax + pz * az) / al;
  return along >= 0 && along <= len && Math.abs(px * az - pz * ax) / al <= wide / 2;
};
// What a basic hit brings right now. on(id): is that slot's state or buff running; orbs: Shaman's. one: average damage to the target, hp at
// most, as damage past what's left is wasted. blasts: rolled procs, share = uses per hit (nth: every Nth hit exactly). casts: skills on a
// cooldown of cd seconds, each with a list of what it does (k: which outcome, share: its odds). Both hit with { d damage to the target, rest:
// to everyone else within r metres of the hero, or of the target with at, or in a line; n hits }. mark: Hammer of Repentance, what a marked
// enemy takes more from each basic hit and each skill hit. haste: attack speed % from procs, on average. orb: Shaman's orbs per hit.
function perHit(hp, on, orbs) {
  const g = gear(), atk = attack(g), iv = interval(), cap = d => Math.min(d, hp), cls = classOf(), lvs = id => { const s = SKILLS.find(s => s.id === id); return usable(s) ? lvOf(s, g) : 0; };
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
  let every = 0, events = 0, extra = 0, mark = { hit: 0, skill: 0 }, haste = 0, orb = 0;   // extra: what Revolver and Ouroboros add to every skill hit
  if (save.cls === 'vespera') return { one: cap(hit) + vesperaAvg(atk, iv, up, cap, lvs), blasts, casts, mark, haste, orb };
  const phUp = up(SKILLS.reduce((n, s) => n + (s.phantom && usable(s) ? s.chance : 0), 0), 8);   // Rakshasa: share of time the phantom is out
  for (const s of SKILLS) if (s.every && usable(s)) every += s.coef * atk * lvOf(s, g) * sk;   // Omniblade's Q, Astarte's Battle Mastery
  let one = g.crit > 0 ? 0.65 * cap(hit + every) + 0.35 * cap(hit * Math.max(1, g.crit) + every) : cap(hit + every);
  if (g.proc > 0) one += 0.2 * cap(atk * g.proc * sk);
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
        const { n, every: sec, side } = s.summon; casts.push({ id: 'body', cd: sec / n, list: [blast(1, s.coef)] });
        if (side) casts.push({ id: 'side', cd: sec / n / side.chance, list: [blast(1, side.coef, { area: side.area, at: 1 })] });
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
  mark.hit += events * mark.skill;
  const W = SKILLS.find(s => s.cut); if (W && usable(W)) { const x = 1 + 0.01 * up(W.chance, 4); one *= x; for (const o of blasts) { o.d *= x; o.rest *= x; } }
  return { one, blasts, casts, mark, haste, orb };
}
// Auto fights the foes for sec seconds: a field boss first, then the nearest. A foe is { x, z, hp, back: when it stands again, mark: until
// when Hammer of Repentance marks it, r: how close the hero stands, fb: field boss, big: counts as a boss for orbs }. pay(foe, at) pays for a
// kill and sets the foe's hp and back.
export function brawl(foes, h, sec, pay, rand = Math.random) {
  const fell = (m, at) => { held = false; pay(m, at); };
  const left = {}, ready = {}, until = {}, hastes = {}, far = (m, o = h) => Math.hypot(m.x - o.x, m.z - o.z);   // left: hits until each area proc; ready: when each cast is; until: when each state ends
  const past = rand() * 3600, on = id => until[id] > hitT, lv = id => { const s = skillById(id); return usable(s) ? lvOf(s, gear()) : 0; };   // past: how long the hero had been fighting, so casts and buffs are already mid-cycle
  const wait = b => b.nth || (b.share >= 1 ? 1 : Math.ceil(Math.log(1 - rand()) / Math.log(1 - b.share)) || 1);   // hits until a roll comes up
  let t = 0, tg = null, hitT = 0, fresh = 1, free = 0, orbs = 25, procHaste = 0;   // hitT: the next basic hit; fresh: the first hit on this target is still to come; free: hits until another cast may go (one a hit)
  const buff = (c, at) => {   // what a cast starts
    const H = c.s?.haste; if (c.dur) until[c.id] = at + c.dur;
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
    for (const c of P.casts) if (ready[c.id] == null) { ready[c.id] = c.s ? c.cd - past % c.cd : hitT + c.cd; if (c.s) buff(c, ready[c.id] - c.cd); }
    if (!t) P = perHit(tg.hp, on, orbs);
    const iv = interval(), one = P.one + (tg.mark > hitT ? P.mark.hit : 0), full = 50 + 5 * lv('F'); procHaste = P.haste;
    let n = Math.max(fresh, tg.hp / one), what = tg;   // what comes first, and after how many hits
    for (const b of P.blasts) { const o = left[b.key]?.share === b.share ? left[b.key] : left[b.key] = { share: b.share, n: wait(b) }, k = Math.max(fresh, o.n); if (k < n) { n = k; what = b; } }
    const place = c => c.s?.spend && orbs < 0.8 * full ? 98 : c.act || 0;   // Explosive Rosary goes first only on a full enough gauge
    for (const c of P.casts.sort((a, b) => place(a) - place(b))) {
      if (c.rides || c.dur > 1e6 && on(c.id)) continue;
      let k = Math.max(fresh, c.act ? free : 0, (ready[c.id] - hitT) / iv + 1);
      if (c.s?.cost) {   // orbs are saved for Explosive Rosary, more the closer it is, as in autoCast
        const w = lv('SQ') ? ready.SQ - hitT : 1e9, need = c.s.cost + (lv('SQ') ? full * (0.25 + 0.55 * (1 - Math.min(1, w / 15))) : 0);
        if (w <= 3) continue; k = Math.max(k, Math.ceil((need - orbs) / P.orb)); if (orbs < need && (w - (k - 1) * iv) < 15) continue;
      }
      if (k < n) { n = k; what = c; }
    }
    const ends = [...Object.values(until), ...Object.values(hastes).map(o => o.t), tg.mark].filter(x => x > hitT);
    const most = (Math.min(hitT + STEP, sec, ...ends) - hitT) / iv + 1; if (most < n) { n = most; what = null; }
    const at = hitT + (n - 1) * iv; let list = [];
    tg.hp = what === tg ? 0 : tg.hp - n * one; fresh = 0; free = Math.max(0, free - n); orbs = Math.min(full, orbs + n * P.orb); for (const b of P.blasts) left[b.key].n -= n;
    if (what?.list) { for (const c of P.casts) if (c === what || c.rides && what.id === 'F') {   // a cast: roll its outcome
      let x = rand(); ready[c.id] = c.s ? at + c.cd : Math.max(ready[c.id] + c.cd, at); if (c.act) free = 1;
      const o = c.list.find((b, i, l) => b.k !== l[i - 1]?.k && (x -= b.share) < 0), G = c.s?.gain; if (o) list.push(...c.list.filter(b => b.k === o.k));
      if (o?.then) until[c.id + 'then'] = at + o.then;
      buff(c, at);
      if (c.s?.spend) orbs = 0; else if (c.s?.cost) orbs -= c.s.cost;
      else if (G) orbs = Math.min(full, orbs + (Array.isArray(G) ? 1 + foes.reduce((n, m) => n + (m.back <= at && far(m) <= c.s.area * UNIT ? G[m.fb || m.big ? 1 : 0] : 0), 0) : G));
    } } else if (what && what !== tg) { left[what.key].n = wait(what); list = [what]; if (what.haste) buff({ s: what }, at); orbs += what.orbs || 0; }
    if (list[0]?.reset) for (const c of P.casts) if (c.act && c !== what && c.id !== 'M') ready[c.id] = at;
    for (const b of list) for (const m of foes) {
      if (m !== tg && (m.back > at || (b.line ? !inLine(m, h, tg, b.line) : far(m, b.at ? tg : h) > b.r))) continue;
      if (b.mark) m.mark = at + b.mark;
      m.hp -= (m === tg ? b.d : b.rest) + (m.mark > at ? b.n * P.mark.skill : 0); if (m !== tg && m.hp <= 0) fell(m, at);
    }
    t = at; hitT = at + iv;
    if (tg.hp <= 0) { fell(tg, at); tg = null; t = at + Math.min(0.3, iv * 0.6); }   // the swing holds the hero in place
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
const WALK = 6.5, RESPAWN = 3, STEP = 60;   // metres a second; seconds until a monster is back; a long fight is refigured this often, with what the hero gained since
export const BOSS_GAP = 2.5;   // seconds between an arena boss falling and the next one standing (bossT)
export function catchUp(a, sec, rand = Math.random) {   // a: the away mark { z field index | b boss id }; sec: seconds away. Changes the save.
  const out = { kills: 0, fb: 0, boss: 0, gold: 0, xp: 0, perm: 0, lv0: save.lvl, drops: [] }, z = ZONES[a.z];
  const fbT = z && save.fbT[z.i] || 0;   // when this field's boss is back, in seconds from leaving
  for (let i = 0; i < save.spT.length; i++) save.spT[i] = Math.max(0, save.spT[i] - sec);   // every timer keeps running while you're away
  for (const i in save.fbT) if ((save.fbT[i] -= sec) <= 0) delete save.fbT[i];
  if (a.b != null && (a.b < 100 || !save.spT[a.b - 100])) {   // arena: the same boss again and again; a special rests, then the ladder boss
    save.boss = a.b;
    brawl([{ x: 0, z: 0, r: 0, hp: curB().hp, back: BOSS_GAP, mark: 0, big: true }], { x: 0, z: 0 }, sec, (m, at) => {
      const B = curB(); out.boss++; out.drops.push(...bossRoll(rand));
      if (B.cd) { save.spT[save.boss - 100] = Math.max(0, B.cd - (sec - at)); save.boss = save.lastBoss; }
      m.hp = curB().hp; m.back = at + BOSS_GAP; m.mark = 0;
    }, rand);
  }
  if (z) {
    const foes = z.slots.map(([x, y]) => ({ x, z: y, r: 1.65, hp: z.hp, back: 0, mark: 0 })), fb = { x: C.x, z: C.z, r: 1.9, hp: z.hp * 10, back: fbT, mark: 0, fb: true };
    brawl([...foes, fb], { x: C.x, z: C.z + GRID_STEP }, sec, (m, at) => {   // the hero starts where enter() puts them
      const L = fieldLoot(z, m.fb, rand), p = permGain(z, L.n, m.fb);
      if (m.fb) out.fb++;
      m.hp = z.hp * (m.fb ? 10 : 1); m.back = at + (m.fb ? FB_RESPAWN : RESPAWN); m.mark = 0;
      out.kills++; out.gold += L.g; out.perm += p; save.gold += L.g; save.perm += p;
      if (save.lvl < MAXLV) { out.xp += L.x; save.xp += L.x; while (save.lvl < MAXLV && save.xp >= need(save.lvl)) { save.xp -= need(save.lvl); save.lvl++; } }
    }, rand);
    if (fb.back > sec) save.fbT[z.i] = fb.back - sec; else delete save.fbT[z.i];
  }
  return out;
}
