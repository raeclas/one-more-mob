// Checks the game's numbers against values read from the map (reference-map/deob.j). Run: node tools/check-rules.mjs
import assert from 'node:assert/strict';
import { ZONES, AREAS, BOSSES, SPECIAL, SKILLS, CLASSES } from '../field3d/data.js';
import { useSave, attack, grow, info, itemLevel, bossNeed, need, ODDS, ticketName, lootText, interval, speed, catchUp, MOVE, hitsToKill, cdOf, setHaste } from '../field3d/rules.js';

const eq = (...items) => [...items, ...Array(12 - items.length).fill(null)];
useSave({ lvl: 1, perm: 0, skills: { Q: 1 }, eq: eq(...Array(6).fill({ k: 's0', p: 0 })) });
assert.equal(attack(), 16);   // (10 + 0 + 6 x 1 + 1) x 1 - 1
useSave({ lvl: 96, perm: 5, skills: { Q: 1 }, eq: eq({ k: 'b1.3', p: 16 }, { k: 'b1.3', p: 0 }, { k: 's2', p: 0 }) });
assert.equal(attack(), 10 + 95 + 5 + (450 + 136 * 10 + 21 * 80) + 450 + 100, 'attack: base + level + flat perm + gear');   // Blade = crit piece, no attack %
useSave({ lvl: 1, perm: 0, skills: {}, eq: eq({ k: 'b1.1', p: 0 }, { k: 'b1.1', p: 0 }) });
assert.equal(+attack().toFixed(6), +((10 + 900 + 1) * 1.1 * 1.1 - 1).toFixed(6), 'attack %: multiplies item by item');
useSave({ lvl: 1, perm: 0, skills: {}, eq: eq({ k: 'b1.3', p: 16 }, { k: 'b1.3', p: 0 }) });
assert.equal(itemLevel(), 17 + 1);   // (tier 6 - 6) x 30 + 1 + p, per boss piece
assert.equal(grow([450, 10, 80], 20), 450 + 210 * 10 + 55 * 80);
assert.equal(bossNeed(0), 0); assert.equal(bossNeed(2), 330);
assert.equal(need(1), 200); assert.equal(need(2), 450);
assert.deepEqual([0, 3, 7, 10, 15].map(p => ODDS(p, 6)), [1, 0.3, 0.12, 0.018, 0.0045]);
assert.equal(ODDS(15, 13), 0.003);
assert.equal(info({ k: 's1', p: 12 }).st.atk, 30 + 78 * 3 + 3 * 8 * 3);
// fields
assert.equal(ZONES.length, 23);
assert.deepEqual(ZONES.map(z => z.slots.length), [28, 28, 28, 28, 28, 28, 32, 32, 32, 40, ...Array(13).fill(36)]);
assert.equal(ZONES[13].perm, 50); assert.equal(ZONES[13].cap, 1.2e5); assert.equal(ZONES[9].perm, 0);
assert.equal(ZONES[17].fbGold, ZONES[17].roll * 20); assert.equal(ZONES[18].fbGold, ZONES[18].roll * 10);
assert.deepEqual(ZONES.slice(10, 14).map(z => z.inArea), [0, 1, 2, 3]);
// areas and gates as the map's travel items group them (2.70)
assert.deepEqual(AREAS.map(a => ZONES.filter(z => z.area === a).length), [3, 3, 3, 1, 4, 4, 3, 2]);
assert.deepEqual(ZONES.map(z => z.step).join(), '1x,5x,20x,1x,5x,20x,1x,5x,20x,,1x,5x,20x,50x,1x,5x,20x,100x,1x,5x,10x,,');
assert.deepEqual(ZONES.slice(14).map(z => z.req.atk), [9e4, 9e4, 9e4, 1.8e5, 5e5, 5e5, 6.5e5, 8e5, 1.2e6]);
assert.equal(ZONES[19].hp, 1.5e14);
assert.equal(new Set(ZONES.map(z => z.name)).size, 23);
// bosses and tickets
assert.deepEqual(BOSSES.map(B => B.ticket), ['Q', 'W', 'E', 'R', 'T', 'F', 'D', 'D', 'D', ...Array(11).fill(null)]);
assert.equal(ticketName(SKILLS.find(s => s.id === 'D')), 'Eclipse Panther');
assert.equal(ticketName(SKILLS.find(s => s.id === 'SQ')), SPECIAL[0].name);
assert.equal(ticketName(SKILLS.find(s => s.id === 'M')), 'a special boss');
assert.equal(SKILLS.filter(s => s.group === 'rts').map(s => s.id).join(), 'R,T,SQ');
assert.match(lootText(BOSSES[7]), /Talisman 0\.15%/);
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
for (const k of ['s0', 's3']) { const f = info({ k, p: 15 }); assert.equal(ODDS(15, f.tier, f.flat15), k === 's0' ? 0.018 : 0.0045); }
// hero classes: 10 skills each in slot order, M on a 300 s cooldown; a save's class picks the live skill table
for (const [c, C] of Object.entries(CLASSES)) {
  assert.equal(C.skills.map(s => s.id).join(), 'Q,W,E,R,T,F,D,SQ,SW,M', c); assert.ok(C.skills[9].cd >= 240, c);
  for (const s of C.skills) assert.ok(s.chance > 0 && s.chance <= 1 && (s.coef > 0 || s.pick?.every(a => a.coef > 0) || s.boost || s.haste || s.vision), `${c} ${s.name}`);
}
const allSkills = { Q: 3, W: 1, E: 1, R: 1, T: 1, F: 1, D: 1, SQ: 1, SW: 1, M: 1 }, htk = {};
for (const c of Object.keys(CLASSES)) { useSave({ cls: c, lvl: 1, perm: 0, skills: allSkills, eq: eq() }); assert.equal(SKILLS, CLASSES[c].skills); htk[c] = hitsToKill(1e9); assert.ok(htk[c] > 1 && isFinite(htk[c]), c); }
assert.equal(new Set(Object.values(htk)).size, Object.keys(CLASSES).length, 'each class hits differently');
useSave({ lvl: 1, perm: 0, skills: { Q: 1 }, eq: eq() }); assert.equal(SKILLS, CLASSES.omni.skills, 'a save with no class is Omniblade');
assert.equal(cdOf(CLASSES.desperado.skills[3], 5), 26, 'Wild Shot: 36 - 2 x level');
useSave({ cls: 'over', lvl: 1, perm: 0, skills: { Q: 1 }, eq: eq() }); const castOnly = hitsToKill(1e9);
useSave({ cls: 'over', lvl: 1, perm: 0, skills: { Q: 1, W: 1 }, eq: eq() }); assert.ok(hitsToKill(1e9) < castOnly, 'a cast on cooldown adds damage');
setHaste(30); useSave({ lvl: 1, perm: 0, skills: { Q: 1 }, eq: eq() }); assert.equal(+interval().toFixed(9), +(0.5 / 1.3).toFixed(9), 'haste speeds hits'); setHaste(0);
// time away: a fast-forward of what Auto was doing, kill by kill, on the growing save; rewards and drops rolled as in live play
const seeded = (a = 7) => () => { a |= 0; a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const fresh = (o = {}) => Object.assign({ lvl: 1, xp: 0, gold: 0, perm: 0, skills: { Q: 1 }, eq: eq(...Array(6).fill({ k: 's0', p: 0 })), bag: Array(88).fill(null), streak: [], boss: 0, lastBoss: 0, fbT: {}, spT: [900] }, o);
let s1 = fresh(); useSave(s1); const r1 = catchUp({ z: 0 }, 3600, seeded());
let s2 = fresh(); useSave(s2); const r2 = catchUp({ z: 0 }, 3600, seeded());
assert.deepEqual(r1, r2, 'same rolls, same result');
assert.ok(r1.kills > 1000 && r1.kills < 3600 / MOVE, 'a fresh hero kills steadily, never faster than the walk');
assert.ok(s1.lvl > 1 && r1.fb >= 20 && r1.fb <= 24, 'levels up; the field boss comes back every 150 s');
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
let s7 = fresh({ perm: 1e12, spT: [0] }); useSave(s7); const r7 = catchUp({ b: 100 }, 600, seeded(4));
assert.ok(s7.boss === s7.lastBoss && s7.spT[0] > SPECIAL[0].cd - 600 && s7.spT[0] < SPECIAL[0].cd - 600 + 30 && r7.boss > 1, 'a special falls once, rests, then the ladder boss takes over');
console.log('rules check: all pass');
