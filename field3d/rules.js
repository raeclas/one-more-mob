// One More Mob (field3d): the map's rules as pure functions of the save. No DOM, no Three.js.
import { CLASSES, SHOP, XPIECES, SPECIAL, CHARMS, TIER, SETS, PIECES, FORGE, SKILLS, BOSSES, FB_RESPAWN, WHEEL, ZONES, useClass } from './data.js';
let save;
export const useSave = s => { save = s; useClass(s.cls); };   // the save is one hero; its class picks the skill table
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
let haste = 0;   // % attack speed from timed skills (Apostle Transformation, Ancient Trigger, Dark Knight's Overdrive); live play only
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
let gearKey = '', gearVal = null;   // cached: equipment and skill levels change far less often than hits
const permAt = (v, lv, atk) => { const [b, p] = Array.isArray(v[0]) ? v[atk < 1e5 ? 0 : atk < 5e7 ? 1 : 2] : v; return b + p * lv; };
export function gear() {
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
// Every reward and drop is rolled as in live play; only how long each kill takes is an average (hitsToKill), which keeps it fast.
// A field kill takes MOVE (walking to the next monster) + the swing lock + every hit after the first one (the first lands on arrival).
// MOVE was fitted by replaying update()'s movement (speed 6.5, reach, nearest target, field boss first, 3 s respawns) on fields 1,
// 10 and 11 at 0.5/0.25/0.1 s attacks and 1-10 hits: it lands within 0.1 s a kill of the replay.
export const MOVE = 0.75;
export const killTime = hp => { const iv = interval(); return MOVE + Math.min(0.3, iv * 0.6) + (hitsToKill(hp) - 1) * iv; };
export function hitsToKill(hp, g = gear()) {   // average basic attacks to kill hp; damage past what's left is wasted, so each part counts up to hp
  const atk = attack(g), iv = interval(), amp = (1 + g.all) * (1 + g.allx), sk = (1 + g.skill) * (1 + g.skillx) * amp * (1 + g.scrit * g.scritd), cap = d => Math.min(d, hp);
  const up = (p, dur) => 1 - (1 - p) ** (dur / iv);   // share of hits inside a state that each hit starts or renews with chance p
  const bas = (1 + g.basic) * (1 + g.basicx) * amp, hit = atk * bas, cls = classOf(), lvs = id => { const s = SKILLS.find(s => s.id === id); return usable(s) ? lvOf(s, g) : 0; };
  if (save.cls === 'vespera') return Math.max(1, hp / (cap(hit) + vesperaAvg(atk, iv, up, cap, lvs)));
  let every = 0, events = 0, chainS = null, orbS = null, orbIn = 0, all = 0, mark = 0;
  const phUp = up(SKILLS.reduce((n, s) => n + (s.phantom && usable(s) ? s.chance : 0), 0), 8);   // Rakshasa: share of time the phantom is out
  for (const s of SKILLS) if (s.every && usable(s)) every += s.coef * atk * lvOf(s, g) * sk;   // Omniblade's Q, Astarte's Battle Mastery
  let ev = g.crit > 0 ? 0.65 * cap(hit + every) + 0.35 * cap(hit * Math.max(1, g.crit) + every) : cap(hit + every);
  if (g.proc > 0) ev += 0.2 * cap(atk * g.proc * sk);
  for (const s of SKILLS) {
    if (s.every || !usable(s) || s.needs && !save.skills[s.needs]) continue;
    const lv = lvOf(s, g), own = cls.auto && s.chance < 1 ? cls.auto : 1;   // Rakshasa's marks go off by themselves while you're away
    if (s.chain) chainS = s;
    if (s.cost) { orbS = s; continue; }
    const rate = s.nth ? 1 / s.nth : s.cd ? 1 / (cdOf(s, lv) / iv + 1 / s.chance) : own < 1 ? 1 / (0.5 / iv + 1 / s.chance) : s.chance;   // uses per hit; a cooldown (or a waiting mark) adds its wait
    const dmg = c => cap(c * atk * lv * own * (s.basic ? bas : sk));
    const vs = s.pick ? s.pick.map(a => [a, 1 / s.pick.length]) : s.roll ? s.roll.map((a, i) => [a, WHEEL[i]]) : [[s, 1]];
    orbIn += rate * (Array.isArray(s.gain) ? 1 + s.gain[0] : Math.min(50, s.gain || 0));
    for (const [a, share] of vs) {
      const r = rate * share;
      if (a.then) { const on = up(r, a.then.over); if (a.then.all) all += on * a.then.all * lv; else ev += on * dmg(a.then.coef); }
      if (a.mark) mark = Math.min(1, a.mark[0] / cdOf(s, lv)) * a.mark[1] * lv;
      if (a.summon) { ev += a.summon.n * iv / a.summon.every * (dmg(a.coef) + (a.summon.side ? a.summon.side.chance * dmg(a.summon.side.coef) : 0)); continue; }   // they fight on their own clock
      if (a.hits) { ev += Math.min(1, a.hits * r) * dmg(a.coef); continue; }
      if (a.over) { const on = s.cd ? Math.min(1, durOf(a.over, lv) / cdOf(s, lv)) : up(r, a.over); ev += on * dmg(a.coef) / (a.per || 1); events += on / (a.per || 1); continue; }   // each hit in the state adds it
      if (a.eye) { const on = up(r, a.eye.dur); ev += on * a.eye.chance * dmg(a.coef) + on * (a.eye.end || r) * dmg(a.eye.burst); continue; }   // a rough share
      if (!a.coef) continue;
      ev += r * (dmg(a.coef * (a.ph ? 1 + (a.ph[0] - 1) * phUp : 1)) + (a.plus ? dmg(a.plus.coef) : 0)); events += r * (a.multi ? a.multi[0] : 1);
    }
  }
  // ponytail: boosts, haste, Miracle Vision, Apocalypse, Prayer Beads, orb bursts and areas aren't averaged, so away gains run low for classes that lean on them
  if (orbS) ev += Math.min(1, (orbIn + 1 / orbEvery(lvs('F'))) / orbS.cost) * cap(orbS.coef * atk * lvOf(orbS, g) * sk);   // Orb of Inner Power, as often as orbs come in
  if (chainS) ev += chainS.chain * (events - chainS.chance) * cap(chainS.coef * atk * lvOf(chainS, g) * bas);   // Revolver after other skills
  if (all) ev += events * cap(all * atk * bas);   // Ouroboros adds to every skill hit
  if (mark) ev += cap(mark * atk * sk) + events * cap(mark * atk * bas);   // Hammer of Repentance: every hit, and every skill hit
  const W = SKILLS.find(s => s.cut); if (W && usable(W)) ev *= 1 + 0.01 * up(W.chance, 4);
  return Math.max(1, hp / ev);
}
function vesperaAvg(atk, iv, up, cap, lv) {   // her skills use attack only
  const [Q, W, E, R, F, D, SQ, SW, M] = ['Q', 'W', 'E', 'R', 'F', 'D', 'SQ', 'SW', 'M'].map(lv), d = c => cap(c * atk), asp = speed() * 100 - 100, sc = dotScale();
  const poison = W && 90 * (W + SQ), bleed = E && 180 * 1.5 * (E + SW), corrupt = R && 850 * (R + M);   // 1.5: between one and two bleed stacks
  const live = poison * up(0.09, 8) + bleed * up(0.07, 6) + corrupt * up(0.04, 7), tick = d(live * 50 * sc * dotFast(asp));
  return 0.25 * d(35 * (Q && Q + D)) + 0.25 * d(25000 * D) + 0.02 * d(13200 * F) + 0.0175 * d(48000 * SQ) + 0.01 * d(242000 * SW) + 0.007 * d(1.6666e7 * M)
    + (iv / dotEvery(asp) + 1 / 3 + (D && Q ? 0.25 : 0)) * tick + 0.09 * d(poison * sc) + 0.07 * d(bleed * sc) + 0.04 * d(corrupt * sc) + (M ? 0.007 * d(live * 50 * sc * 15 * M) : 0);
}
export const BOSS_GAP = 2.5;   // seconds between an arena boss falling and the next one standing (bossT)
export function catchUp(a, sec, rand = Math.random) {   // a: the away mark { z field index | b boss id }; sec: seconds away. Changes the save.
  haste = 0; const out = { kills: 0, fb: 0, boss: 0, gold: 0, xp: 0, perm: 0, lv0: save.lvl, drops: [] }, z = ZONES[a.z];
  let t = 0, fbT = z && save.fbT[z.i] || 0;   // when this field's boss is back, in seconds from leaving
  for (let i = 0; i < save.spT.length; i++) save.spT[i] = Math.max(0, save.spT[i] - sec);   // every timer keeps running while you're away
  for (const i in save.fbT) if ((save.fbT[i] -= sec) <= 0) delete save.fbT[i];
  if (a.b != null && (a.b < 100 || !save.spT[a.b - 100])) for (save.boss = a.b; ;) {   // arena: the same boss again and again; a special rests, then the ladder boss
    const B = curB(), dt = BOSS_GAP + (hitsToKill(B.hp) - 1) * interval();
    if (t + dt > sec) break;
    t += dt; out.boss++; out.drops.push(...bossRoll(rand));
    if (B.cd) { save.spT[save.boss - 100] = Math.max(0, B.cd - (sec - t)); save.boss = save.lastBoss; }
  }
  if (z) for (;;) {
    const fb = fbT <= t, dt = killTime(z.hp * (fb ? 10 : 1));   // Auto takes the field boss first
    if (t + dt > sec) break;
    t += dt;
    const L = fieldLoot(z, fb, rand), p = permGain(z, L.n, fb);
    if (fb) { out.fb++; fbT = t + FB_RESPAWN; }
    out.kills++; out.gold += L.g; out.perm += p; save.gold += L.g; save.perm += p;
    if (save.lvl < MAXLV) { out.xp += L.x; save.xp += L.x; while (save.lvl < MAXLV && save.xp >= need(save.lvl)) { save.xp -= need(save.lvl); save.lvl++; } }
  }
  if (z) { if (fbT > sec) save.fbT[z.i] = fbT - sec; else delete save.fbT[z.i]; }
  return out;
}
