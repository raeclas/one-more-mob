// Checks the game's numbers against values read from the map (season 3.02; field3d/map.js holds its tables). Run: node tools/check-rules.mjs
import assert from 'node:assert/strict';
import { GEAR, TRY, EQ, SP, ZONES, AREAS, BOSSES, SPECIAL, SKILLS, CLASSES, WHEEL } from '../field3d/data.js';
import { useSave, bossRoll, isOpen, lockText, permGain, fieldLoot, upgradeSave, bestBoss, fmt, attack, gear, grow, info, itemLevel, bossNeed, need, ODDS, ticketName, lootText, interval, speed, catchUp, brawl, inLine, roam, palSees, shamanPick, fieldFoes, cdOf, setHaste, usable, dotScale, dotEvery } from '../field3d/rules.js';

const seeded = (a = 7) => () => { a |= 0; a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// Damage a second to one boss that never falls, over 20 minutes away, for the save in use
const dps = (sec = 1200) => { const m = { x: 0, z: 0, r: 0, hp: 1e16, back: 0, mark: 0, big: true }; brawl([m], { x: 0, z: 0 }, sec, () => {}, seeded(3)); return (1e16 - m.hp) / sec; };
const eq = (...items) => [...items, ...Array(12 - items.length).fill(null)];
useSave({ lvl: 1, perm: 0, skills: { Q: 1 }, eq: eq(...Array(6).fill({ k: 's0', p: 0 })) });
assert.equal(attack(), 16);   // (10 + 0 + 6 x 1 + 1) x 1 - 1
useSave({ lvl: 96, perm: 5, skills: { Q: 1 }, eq: eq({ k: 'b1.3', p: 16 }, { k: 'b1.3', p: 0 }, { k: 's2', p: 0 }) });
assert.equal(attack().toFixed(6), (10 + 95 + 5 + grow(GEAR[0][0], 16) + 1296 + 100).toFixed(6), 'attack: base + level + flat perm + gear');   // Blade = crit piece, no attack %
useSave({ lvl: 1, perm: 0, skills: {}, eq: eq({ k: 'b1.1', p: 0 }, { k: 'b1.1', p: 0 }) });
assert.equal(+attack().toFixed(6), +((10 + 2 * 1296 + 1) * 1.088 * 1.088 - 1).toFixed(6), 'attack %: multiplies item by item');
useSave({ lvl: 1, perm: 0, skills: {}, eq: eq({ k: 'b1.3', p: 16 }, { k: 'b1.3', p: 0 }) });
assert.equal(itemLevel(), 17 + 1);   // (tier 6 - 6) x 30 + 1 + p, per boss piece
assert.equal(grow([450, 10, 80], 20), 450 + 210 * 10 + 55 * 80);
assert.equal(bossNeed(0), 0); assert.equal(bossNeed(2), 282);
assert.equal(need(1), 200); assert.equal(need(2), 450);
assert.deepEqual([0, 3, 7, 10, 15].map(p => ODDS(p, TRY[0])), [1, 0.3, 0.12, 0.018, 0.0045]);
assert.equal(ODDS(15, TRY[45]), 0.003); assert.equal(ODDS(19, info({ k: 'b195.0', p: 19 }).odds), 0.003);
assert.equal(info({ k: 's1', p: 12 }).st.atk, 30 + 78 * 3 + 3 * 8 * 3);
// zones: the map's 109, in its order (spot values read from its tables)
assert.equal(ZONES.length, 109); assert.deepEqual([...new Set(ZONES.map(z => z.name))].length, 109); assert.deepEqual(AREAS.map(a => ZONES.filter(z => z.area === a).length), [15, 15, 15, 15, 15, 15, 15, 4]);
assert.deepEqual(ZONES.slice(0, 11).map(z => z.slots.length), [28, 28, 28, 28, 28, 28, 32, 32, 32, 40, 36]);
assert.deepEqual(ZONES.slice(0, 3).map(z => [z.hp, z.roll, z.sure, z.xp]), [[100, 1, 1, 22 * 1.75], [500, 5, 5, 55 * 1.75], [2000, 20, 20, 120 * 1.75]]);
{ const z = ZONES[10]; assert.deepEqual([z.hp, z.roll, z.perm, z.cap, z.req.lvl, z.bag, z.bagX, z.fbGold, z.fbBack], [1e9, 163000, 3, 13500, 2750, 0.0015, 40, 3260000, 50]); }
assert.deepEqual([12, 18, 19].map(f => { const z = ZONES[f - 1]; return [z.fbBack, z.fbGold / z.roll, z.bag, z.bagX, z.req.lvl]; }), [[125, 20, 0.0015, 40, 2750], [125, 20, 0.0015, 40, 2750], [125, 10, 0.008, 20, 5000]]);
for (let i = 1; i < 109; i++) assert.ok((i === 11 || ZONES[i].hp > ZONES[i - 1].hp) && ZONES[i].roll > ZONES[i - 1].roll && (ZONES[i].req.boss || 0) >= (ZONES[i - 1].req.boss || 0) && ZONES[i].cap >= ZONES[i - 1].cap, `zone ${i + 1} follows the one before`);   // zone 12 really is easier than 11 in the map: 205M against 1B
{ const s = { lvl: 5000, perm: 0, skills: {}, eq: eq(), beat: 0 }, z = ZONES[60]; useSave(s); assert.ok(!isOpen(z)); assert.match(lockText(z), /boss \d+ beaten and .* attack/); s.perm = 1e30; assert.ok(!isOpen(z)); s.beat = z.req.boss; assert.ok(isOpen(z)); }
// permanent attack: x1.5 up to a quarter of the cap, less from three quarters, never past it
{ const z = ZONES[10], s = { lvl: 1, perm: 0, skills: {}, eq: eq() }, at = (perm, n = 1, fb = false) => { s.perm = perm; useSave(s); return +permGain(z, n, fb).toFixed(9); };
  assert.deepEqual([at(0), at(3374), at(3375), at(3375, 1, true), at(9000), at(12150), at(13499), at(13500), at(0, 2)], [4.5, 4.5, 3, 4.5, 3, 1.2, 0.06, 0, 9]); s.perm = 0; useSave(s); assert.equal(permGain(ZONES[9], 1), 0); }
{ let g = 0, n = 0, bag = 0; const N = 4e5, r = Math.random; Math.random = seeded(9); useSave({ lvl: 1, perm: 0, skills: {}, eq: eq() }); for (let i = 0; i < N; i++) { const L = fieldLoot(ZONES[18], false); g += L.g; n += L.n; if (L.bag) bag++; } Math.random = r;
  assert.ok(Math.abs(n / N / 0.025 - 1) < 0.05 && Math.abs(bag / N / 0.008 - 1) < 0.07 && Math.abs(g / N / ZONES[18].roll / 0.36 - 1) < 0.05, 'zone 19: 2.5% permanent attack, 0.8% Money Bag, gold 20% + 0.8% x 20'); }
// bosses and tickets
assert.deepEqual([BOSSES.length, SPECIAL.length], [195, 38]); assert.equal(BOSSES.map(B => B.ticket || '-').join('').replace(/-+$/, ''), 'QWEERRRTTTTFFFFDDD');
assert.deepEqual([BOSSES[0].hp, BOSSES[0].need, +BOSSES[0].drop.toFixed(9), BOSSES[0].cost], [4607089.8, 0, 0.04, 5574]);
assert.deepEqual([36, 194].map(bossNeed), [6408, 34860]); assert.equal(fmt(BOSSES[194].hp).length < 9, true);
for (let b = 1; b < 195; b++) assert.ok(BOSSES[b].hp > BOSSES[b - 1].hp && BOSSES[b].cost > BOSSES[b - 1].cost && BOSSES[b].need > BOSSES[b - 1].need, `boss ${b + 1}: more health, dearer tries`);
{ const S = SPECIAL[6]; assert.deepEqual([S.hp, S.need, S.cd, S.ticket], [1.3551317e16, 45, 360, 'SQ']); }
assert.equal(ticketName(SKILLS.find(s => s.id === 'D')), 'Boss 16'); assert.match(ticketName(SKILLS.find(s => s.id === 'SQ')), /pecial/); assert.match(ticketName(SKILLS.find(s => s.id === 'M')), /pecial/);
assert.equal(SKILLS.filter(s => s.group === 'rts').map(s => s.id).join(), 'R,T,SQ');
assert.match(lootText(BOSSES[14]), /Beginner Talisman 0\.03%/);
// attack speed (map: 0.5 s x 100 / (100 + whole-percent level bonus), never under 0.10 s)
for (const [lvl, iv] of [[1, 0.5], [10, 0.5], [11, 0.5 / 1.01], [101, 0.5 / 1.1], [4001, 0.1], [5000, 0.1]]) {
  useSave({ lvl, perm: 0, skills: { Q: 1 }, eq: eq() }); assert.equal(+interval().toFixed(9), +iv.toFixed(9), `interval at level ${lvl}`);
}
// the attack-speed shop weapon (map I05T): +30..+40% to +10, then the map's steps to +180% at +20, past the +400% level cap;
// item level 30 only at +20; 0.45% odds from +15 (other shop weapons keep 1.8%)
const lum = p => { const e = eq(); e[0] = { k: 's3', p }; return e; };
for (const [p, pc] of [[0, 30], [10, 40], [11, 65], [19, 160], [20, 180]]) assert.equal(info({ k: 's3', p }).st.aspd, pc / 100, `speed weapon +${p}`);
useSave({ lvl: 1, perm: 0, skills: { Q: 1 }, eq: lum(0) }); assert.equal(+interval().toFixed(9), +(0.5 / 1.3).toFixed(9));
useSave({ lvl: 1, perm: 0, skills: { Q: 1 }, eq: lum(20) }); assert.equal(+interval().toFixed(9), +(0.5 / 2.8).toFixed(9));
useSave({ lvl: 5000, perm: 0, skills: { Q: 1 }, eq: lum(0) }); assert.equal(+speed().toFixed(9), 5.3, 'gear speed adds past the +400% cap'); assert.equal(interval(), 0.1);
useSave({ lvl: 1, perm: 0, skills: { Q: 1 }, eq: lum(19) }); assert.equal(itemLevel(), 0);
useSave({ lvl: 1, perm: 0, skills: { Q: 1 }, eq: lum(20) }); assert.equal(itemLevel(), 30);
for (const k of ['s0', 's3']) { const f = info({ k, p: 15 }); assert.equal(ODDS(15, f.odds), k === 's0' ? 0.018 : 0.0045); }
// hero classes: 10 skills each in slot order, M on a 300 s cooldown; a save's class picks the live skill table
for (const [c, C] of Object.entries(CLASSES)) {
  assert.equal(C.skills.map(s => s.id).join(), 'Q,W,E,R,T,F,D,SQ,SW,M', c); assert.ok(c === 'vespera' || C.skills[9].cd >= 240, c);
  const order = (C.order || '').split(' '), extra = c === 'crusader' ? ['D', 'SQ', 'SW'] : [];   // those three only come with Apocalypse
  for (const s of C.skills) if (s.act) assert.ok(order.includes(s.id) || extra.includes(s.id), `${c} ${s.id} is in the auto-cast order`);
  for (const s of C.skills) assert.ok(s.chance > 0 ? s.chance <= 1 && (s.coef > 0 || (s.pick || s.roll)?.every(a => a.coef > 0) || s.boost || s.haste || s.vision || s.beads) : s.perm || s.step, `${c} ${s.name}`);
}
const allSkills = { Q: 3, W: 1, E: 1, R: 1, T: 1, F: 1, D: 1, SQ: 1, SW: 1, M: 1 }, htk = {};
for (const c of Object.keys(CLASSES)) { useSave({ cls: c, lvl: 1, perm: 0, skills: allSkills, eq: eq() }); assert.equal(SKILLS, CLASSES[c].skills); htk[c] = dps(); assert.ok(htk[c] > 0 && isFinite(htk[c]), c); }
assert.equal(new Set(Object.values(htk)).size, Object.keys(CLASSES).length, 'each class hits differently');
useSave({ lvl: 1, perm: 0, skills: { Q: 1 }, eq: eq() }); assert.equal(SKILLS, CLASSES.omni.skills, 'a save with no class is Omniblade');
assert.equal(cdOf(CLASSES.desperado.skills[3], 5), 26, 'Wild Shot: 36 - 2 x level');
useSave({ cls: 'over', lvl: 1, perm: 0, skills: { Q: 1 }, eq: eq() }); const castOnly = dps();
useSave({ cls: 'over', lvl: 1, perm: 0, skills: { Q: 1, W: 1 }, eq: eq() }); assert.ok(dps() > castOnly, 'a cast on cooldown adds damage');
// always-on class skills count in gear(), by level and by attack; learning one shows up at once
const hec = { cls: 'hecate', lvl: 1, perm: 0, skills: { Q: 2 }, eq: eq() }; useSave(hec); assert.equal(gear().basic, 2, 'Wicked Curiosity: +100% a level');
hec.skills.T = 5; assert.equal(+gear().atkpct.toFixed(9), 0.09, 'Emergency Love Aid: 6% + 0.6% a level');
hec.perm = 1e5; assert.equal(+gear().atkpct.toFixed(9), 0.075, 'from 100K permanent attack: 5% + 0.5%'); hec.perm = 0;
hec.skills.SQ = 1; assert.equal(gear().basic, 0, 'Eternal Possession takes the place of Wicked Curiosity');
useSave({ cls: 'vespera', lvl: 1, perm: 0, skills: { Q: 2, D: 1 }, eq: eq() }); assert.equal(+speed().toFixed(9), 2.1, 'Vespera: +30% a Q level, +50% a D level');
assert.equal(dotScale(), 0.1); assert.deepEqual([0, 400, 800, 1200].map(dotEvery), [0.2, 0.15, 0.1, 0.05]);
useSave({ cls: 'omni', lvl: 1, perm: 0, skills: { Q: 2, D: 1 }, eq: eq() }); assert.equal(speed(), 1, 'another class with the same levels gets none of it');
assert.ok(Math.abs(WHEEL.reduce((a, b) => a + b) - 0.9) < 1e-9, 'the wheel leaves 10% for nothing');
// a skill that needs a summon does nothing in the average without it, and Double Shot stops once Professional is known
const avg = (cls, skills) => { useSave({ cls, lvl: 1, perm: 0, skills, eq: eq() }); return dps(); };
assert.equal(avg('necro', { Q: 1, F: 1 }), avg('necro', { Q: 1 })); assert.ok(avg('necro', { Q: 1, T: 1, F: 1 }) > avg('necro', { Q: 1, T: 1 }));
// SQ replaces Q and SW replaces W (E for Shaman and Blazing Flower), except for Vespera
const left = cls => { useSave({ cls, lvl: 1, perm: 0, skills: allSkills, eq: eq() }); return SKILLS.filter(s => !usable(s)).map(s => s.id).join(); };
for (const c of Object.keys(CLASSES)) assert.equal(left(c), c === 'vespera' ? '' : c === 'shaman' || c === 'flower' ? 'Q,E' : 'Q,W', c);
assert.equal(avg('blade', { Q: 1, SQ: 1 }), avg('blade', { SQ: 1 })); assert.ok(avg('vespera', { SQ: 1, W: 1 }) > avg('vespera', { SQ: 1 }));
assert.equal(CLASSES.raksha.auto, 0.015, "Rakshasa's marks deal 1.5% when they go off by themselves");
setHaste(30); useSave({ lvl: 1, perm: 0, skills: { Q: 1 }, eq: eq() }); assert.equal(+interval().toFixed(9), +(0.5 / 1.3).toFixed(9), 'haste speeds hits');
useSave({ lvl: 1, perm: 0, skills: { Q: 1 }, eq: lum(10) }); assert.equal(+speed().toFixed(9), 1.82, 'a timed buff multiplies the attack speed from gear (1.4 x 1.3)'); setHaste(0);
// time away: a fast-forward of what Auto was doing, kill by kill, on the growing save; rewards and drops rolled as in live play
const fresh = (o = {}) => Object.assign({ lvl: 1, xp: 0, gold: 0, perm: 0, skills: { Q: 1 }, eq: eq(...Array(6).fill({ k: 's0', p: 0 })), bag: Array(88).fill(null), streak: [], boss: 0, lastBoss: 0, fbT: {}, spT: SPECIAL.map(() => 900) }, o);
let s1 = fresh(); useSave(s1); const r1 = catchUp({ z: 0 }, 3600, seeded());
let s2 = fresh(); useSave(s2); const r2 = catchUp({ z: 0 }, 3600, seeded());
assert.deepEqual(r1, r2, 'same rolls, same result');
assert.ok(r1.kills > 1000 && r1.kills < 3600 / 0.7, 'a fresh hero kills steadily, never faster than the walk');
assert.ok(s1.lvl > 1 && r1.fb >= 40 && r1.fb <= 72, 'levels up; the zone boss comes back every 50 s');
assert.equal(s1.gold, r1.gold); assert.equal(s1.spT[0], 0);
assert.ok(r1.gold >= r1.kills * ZONES[0].sure, 'gold is rolled: at least the sure gold per kill');
let s3 = fresh(); useSave(s3); const half = catchUp({ z: 0 }, 1800, seeded(1)).kills, later = catchUp({ z: 0 }, 1800, seeded(2)).kills;
assert.ok(later >= half, 'pace keeps up or rises after level-ups');
let s4 = fresh({ fbT: { 5: 100, 0: 40 } }); useSave(s4); const r4 = catchUp({}, 60);
assert.equal(r4.kills + r4.boss, 0); assert.deepEqual(s4.fbT, { 5: 40 }, 'with nothing running, only the timers run');
let s5 = fresh(); useSave(s5); assert.equal(catchUp({ z: 22 }, 12 * 3600).kills, 0, 'a field boss too strong to kill blocks the hunt, as Auto would');
// arena: the same boss over and over, every drop rolled, items into the bag
let s6 = fresh({ perm: 1e9 }); useSave(s6); const r6 = catchUp({ b: 0 }, 3600, seeded(3));
assert.ok(r6.boss > 1000, 'a strong hero beats the first boss about every 2.5 s');
assert.equal(s6.bag.filter(Boolean).length, r6.drops.filter(([, d]) => /In your bag/.test(d)).length, 'every gear drop went into the bag');
assert.ok(r6.drops.length > 0 && r6.drops.length < r6.boss, 'drops are rare rolls, not one per kill');
assert.ok(s6.streak[0] >= 0 && r6.kills === 0, 'no field kills while in the arena');
let s7 = fresh({ perm: 1e30, spT: SPECIAL.map(() => 0) }); useSave(s7); const r7 = catchUp({ b: SP + 37 }, 600, seeded(4));
assert.ok(s7.boss === s7.lastBoss && s7.spT[37] > SPECIAL[37].cd - 600 && s7.spT[37] < SPECIAL[37].cd - 600 + 30 && r7.boss > 1, 'a special falls once, rests, then the ladder boss takes over');
// areas away: a crowd skill also pays for the monsters around the target, as far as it reaches; one-enemy classes gain nothing from the crowd.
// Live runs of 240 s on field 10 (tools/live-vs-away.js): Overmind 191, Hell Bringer 187, Indra 143, Majesty 20 a minute
ZONES[9].fbBack = 150;   // the live runs were timed when the zone boss took 150 s to return
const rate = (cls, z = 9, o = {}) => { const s = fresh({ cls, lvl: 5000, skills: { ...allSkills }, eq: eq(), ...o }); useSave(s); return catchUp({ z }, 3600, seeded(5)).kills / 60; };
for (const [cls, lo, hi] of [['over', 170, 240], ['hell', 170, 230], ['indra', 120, 165], ['majesty', 17, 25]]) { const k = rate(cls); assert.ok(k > lo && k < hi, `${cls}: ${k.toFixed(1)} kills a minute away`); }
assert.ok(rate('hell', 9, { skills: { Q: 1, F: 1 } }) > 5 * rate('hell', 9, { skills: { Q: 1 } }), 'one area skill clears the crowd');
// timed buffs away: damage a second on one tough boss, level 1,000, no gear, against 299 s of the real game (tools/live-vs-away.js, 'boss')
for (const [cls, live] of [['astarte', 4.892e7], ['desperado', 2.852e7], ['trooper', 1.8e7], ['blade', 4.076e7], ['shaman', 3.664e7], ['crusader', 2.289e7]]) {
  useSave({ cls, lvl: 1000, perm: 0, skills: allSkills, eq: eq() }); const k = dps(36000) / live; assert.ok(k > 0.92 && k < 1.08, `${cls}: ${k.toFixed(2)} of live damage`);
}
// each buff adds something on its own: skills without it, then with it
for (const [cls, id, base] of [['astarte', 'F', { E: 1 }], ['astarte', 'SW', { E: 1 }], ['astarte', 'D', { E: 1 }], ['desperado', 'T', { E: 1 }], ['desperado', 'SW', { E: 1 }], ['trooper', 'T', { SQ: 1 }], ['crusader', 'F', { E: 1 }], ['shaman', 'F', { W: 1 }], ['shaman', 'SQ', { W: 1 }]])
  assert.ok(avg(cls, { ...base, [id]: 1 }) > avg(cls, base) * 1.01, `${cls} ${id} counts while away`);
assert.ok((avg('astarte', { E: 1, F: 1, SW: 1 }) - avg('astarte', { E: 1 })) > avg('astarte', { E: 1, F: 1 }) + avg('astarte', { E: 1, SW: 1 }) - 2 * avg('astarte', { E: 1 }), "Astarte's Chaser buffs run together, so they multiply");
const box = [6, 4], o0 = { x: 0, z: 0 }, ahead = { x: 1, z: 0 };   // a strip 6 long and 4 wide
assert.deepEqual([[5, 1], [7, 0], [3, 3], [-1, 0]].map(([x, z]) => inLine({ x, z }, o0, ahead, box)), [true, false, false, false]);
// Shaman's Auto, case by case (map SLV268ShamanAuto). All at level 1 with every skill known: the gauge holds 55. w: seconds until each slot is ready
const pick = (orbs, w, o = {}) => shamanPick({ orbs, lv: id => ({ Q: 0, E: 0, ...o.lv })[id] ?? 1, wait: id => id === 'Q' || id === 'E' ? Infinity : w[id] ?? 20, beads: o.beads || 0, iv: 0.2 });
const far = { M: 200, W: 0 };
assert.equal(pick(44, { ...far, SQ: 0, D: 0 }), 'SQ', 'Rosary first on a gauge 80% full'); assert.equal(pick(43, { ...far, SQ: 0, D: 0 }), 'D', 'below that, the other casts go first');
assert.equal(pick(28, { SQ: 0, M: 0 }), 'SQ', 'half full and M ready: spend before M refills'); assert.equal(pick(27, { SQ: 0, M: 0 }), 'M');
assert.equal(pick(28, { ...far, SQ: 0, SW: 0 }), 'SQ', 'and before Binding Formation overflows the gauge');
for (const id of ['M', 'SW']) { assert.notEqual(pick(40, { SQ: 1.5, W: 20, [id]: 0 }), id, `${id} waits for a stocked Rosary due within 2 s`); assert.equal(pick(40, { SQ: 2.5, W: 20, [id]: 0 }), id); assert.equal(pick(30, { SQ: 1.5, W: 20, [id]: 0 }), id, 'but not on a low gauge'); }
assert.equal(pick(41, { SQ: 1.5, W: 20, F: 0 }), null, 'Prayer Beads wait too when their 15 orbs would spill'); assert.equal(pick(40, { SQ: 1.5, W: 20, F: 0 }), 'F');
assert.equal(pick(10, { ...far, SQ: 0, T: 1 }), null, 'Rosary waits up to 1.5 s for a source of orbs'); assert.equal(pick(10, { ...far, SQ: 0, T: 2 }), 'SQ', 'no longer than that');
assert.equal(pick(55, { ...far, SQ: 3 }), null, 'no Orb of Inner Power in the last 3 s before Rosary'); assert.equal(pick(1, { ...far, SQ: 40 }), null, 'it needs 2 orbs');
assert.equal(pick(40, { ...far, SQ: 40 }), 'W', 'plenty is still to come'); assert.equal(pick(10, { ...far, SQ: 40 }), null, 'below the reserve');
assert.equal(pick(40, { M: 200, W: 0, SQ: 10, SW: 40, F: 40, D: 40, T: 40, R: 40 }), null, 'nothing else would refill the gauge in time'); assert.equal(pick(4, { ...far, SQ: Infinity }), 'W', 'without Rosary, spend freely');
assert.equal(pick(4, { ...far, SQ: Infinity }, { beads: 3 }), null, 'but keep what the beads will use');
// summoned units pick their own fights: the nearest enemy they can see, not the hero's; they stay where the fight leaves them
const foe = (x, o) => ({ x, z: 0, hp: 5, back: 0, ...o }), pal = o => ({ x: 0, z: 0, t: 0, end: 50, ...o }), hits = [];
const nick = { every: 0.55, speed: 1000, d: 5, side: { chance: 0, d: 5, r: 10 } }, strike = (m, d, at) => { hits.push([m.x, +at.toFixed(2)]); m.back = 99; };
let p1 = pal(); roam([p1], [foe(12), foe(-6), foe(22)], nick, 5, strike); assert.deepEqual(hits.map(h => h[0]), [-6, 12], 'nearest first, nothing beyond 1,000 units');
assert.ok(p1.x > 0 && p1.x < 12, 'it walked over and stayed there');
hits.length = 0; roam([pal({ end: 3 })], [foe(3)], { ...nick, every: 1 }, 60, (m, d, at) => hits.push(at)); assert.deepEqual(hits, [0, 1, 2], 'a clone stops when its time is up');
hits.length = 0; roam([pal()], [foe(3), foe(8), foe(12)], { ...nick, side: { chance: 1, d: 5, r: 10 } }, 0, strike); assert.deepEqual(hits.map(h => h[0]), [3, 8], 'Black Web reaches around the unit, not the target');
useSave({ cls: 'necro', lvl: 1, perm: 0, skills: { Q: 1, E: 1, R: 1 }, eq: eq() }); assert.equal(CLASSES.necro.skills[3].at, 2, 'Black Energy Wave is around Nicholas');
assert.equal(fieldFoes(ZONES[9], 5).filter(m => m.fb && m.back === 5).length, 1); assert.equal(fieldFoes(ZONES[9], 0).length, 41);
// units that fight on their own while away, on one tough boss, against the sum by hand: attack x coefficient x hits a second. Attack is 1,009 at level 1,000
const alone = (cls, ids) => { useSave({ cls, lvl: 1000, perm: 0, skills: Object.fromEntries(ids.map(k => [k, 1])), eq: eq() }); return dps(36000); };
for (const [cls, id, base, hand] of [['necro', 'E', ['Q'], (135 + 0.2 * 1800) / 0.55], ['necro', 'R', ['Q', 'E'], 10000 / 24], ['flower', 'W', ['Q'], 2 * 1300 / 1.5 * 50 / 60]]) {
  const k = (alone(cls, [...base, id]) - alone(cls, base)) / (1009 * hand); assert.ok(k > 0.95 && k < 1.05, `${cls} ${id}: ${k.toFixed(2)} of the sum by hand`);
}
// everything a field pays while away is in the save once, and the top level earns no EXP
{ const s = fresh({ cls: 'over', lvl: 5000, skills: { ...allSkills }, eq: eq(), perm: 1e4 }); useSave(s); const r = catchUp({ z: 11 }, 3600, seeded(6)); assert.ok(r.perm > 0 && r.xp === 0); assert.equal(s.perm, 1e4 + r.perm, 'permanent attack is paid once'); assert.equal(s.gold, r.gold); }
// every set: a full six at +20 opens the next boss, the odds and prices come from the boss, chances stay under the map's ceilings
const SIX = [0, 1, 2, 3, 4, 3], hero = (b, p) => ({ cls: 'omni', lvl: 5000, perm: 0, skills: { Q: 1 }, eq: eq(...SIX.map(c => ({ k: `b${b}.${c}`, p }))) });
for (let b = 1; b < 195; b++) { useSave(hero(b, 20)); assert.ok(itemLevel() >= bossNeed(b), `boss ${b + 1} opens with six pieces at +20`); const g = gear(); assert.ok(g.critp <= 0.35 && g.procp <= 0.22 && g.critp > 0 && g.procp > 0); assert.equal(info({ k: `b${b}.0`, p: 0 }).cost, BOSSES[b - 1].cost); }
// a long dry spell ends in a sure drop from boss 136, beating a boss is remembered, and a special never counts for the ladder
{ const B = BOSSES[135], s = fresh({ boss: 135 }); useSave(s); assert.ok(B.limit > 0 && !BOSSES[134].limit); s.streak[135] = B.limit - 1; bossRoll(() => 0.999); assert.equal(s.bag.filter(Boolean).length, 1); assert.equal(s.beat, 136); s.boss = SP; bossRoll(() => 0.999); assert.equal(s.beat, 136); }
// the avatars: critical, extra hit and skill criticals; gear() folds them in
{ const s = fresh({ eq: [...eq({ k: 'b20.3', p: 0 }, { k: 'b20.2', p: 0 }), null, null, { k: 'x1.0', p: 0 }, { k: 'x1.1', p: 0 }, { k: 'x1.2', p: 0 }] }), c = GEAR[19][7][0], x = GEAR[19][5][0]; useSave(s);
  assert.deepEqual(EQ.slice(-3), ['aw', 'aa', 'ac']); assert.ok(Math.abs(gear().crit - ((1 + c) * 1.117809 - 1)) < 1e-9 && Math.abs(gear().proc - ((1 + x) * 1.117809 - 1)) < 1e-9); assert.equal(gear().scrit, 0.07489897); }
// a save from before these numbers keeps its things: the old special ring is special 7's, its boss is found again, twice is the same as once
{ const s = fresh({ boss: 100, eq: [...eq({ k: 'b4.3', p: 9 }), null, null], btimes: [[3], [4], [5], [6], [7]] }); s.eq[11] = { k: 'x1.0', p: 5 }; s.btimes[100] = [9]; upgradeSave(s); assert.deepEqual([s.eq[11].k, s.beat, s.boss, s.btimes[100]], ["x7.0", 5, 0, undefined]); assert.deepEqual(upgradeSave(structuredClone(s)), s); }
console.log('rules check: all pass');
