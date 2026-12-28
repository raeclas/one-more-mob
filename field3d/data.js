// One More Mob (field3d): the map's numbers. Pure data, no DOM, no Three.js: the game and tools/check-rules.mjs both import it.
import { FIELDS, LADDER, GEAR, TRY, SPECIALS, TICKETS, SPECIAL_TICKETS, TALISMANS } from './map.js';
export { GEAR, TRY };
export const W = 56, H = 42, C = { x: W / 2, z: H / 2 };
// Field layout (map KZDn5N56dW8m): one monster every 500 units across the field's rect, standing still; each comes back at its own
// spot 3 s after it dies; one field boss in the centre. Rect sizes give 7x4 (fields 1-6), 8x4 (7-9), 8x5 (10), 6x6 (from 11).
export const GRID_STEP = 6.5, UNIT = GRID_STEP / 500, gridOf = i => i < 6 ? [7, 4] : i < 9 ? [8, 4] : i < 10 ? [8, 5] : [6, 6];
export const slots = i => { const [c, r] = gridOf(i), out = []; for (let a = 0; a < c; a++) for (let b = 0; b < r; b++) out.push([C.x + (a - (c - 1) / 2) * GRID_STEP, C.z + (b - (r - 1) / 2) * GRID_STEP]); return out; };

// The map's 109 fields (season 3.02), nameless and without themes for now: the monsters are stand-ins that take turns. Each pays its gold on a 20% roll
// (zones 1-3 also pay it for sure). A Money Bag (0.15%, 0.8% from zone 19) pays 60x the roll in zones 1-10, 40x in 11-18, 20x from 19.
// Zones 1-11 give 75% more EXP than the map lists (S3FieldKillXP). req: level, boss beaten and attack, as in the map (TvVtp1WDSntf, S3FieldGate, S3FieldAP).
const MOBS = ['slime', 'snake', 'elemWater', 'elemEarth', 'elemFire', 'elemSpark', 'elemVoid'], TINTS = [null, 0xffe8c8, 0xc8ffd0, 0xffb0d0, 0xc8d8ff, 0xfff0b0];
const LEVEL = f => f >= 19 ? 5000 : f >= 11 ? 2750 : f === 10 ? 350 : f >= 7 ? 70 : f >= 4 ? 10 : 0, PER_GATE = 15;   // PER_GATE: zones behind one town gate
export const ZONES = FIELDS.map(([boss, hp, roll, xp, perm, cap, atk], i) => {
  const f = i + 1, g = Math.floor(i / PER_GATE) * PER_GATE;
  return { name: 'Zone ' + f, area: `Zones ${g + 1} to ${Math.min(g + PER_GATE, FIELDS.length)}`, i, f, size: i % 3, mob: MOBS[Math.floor(i / 3) % MOBS.length], tint: TINTS[Math.floor(i / 21) % TINTS.length],
    hp, roll, sure: f <= 3 ? roll : 0, xp: f <= 11 ? xp * 1.75 : xp, perm, cap, req: f <= 3 ? { under: 100 } : { lvl: LEVEL(f), boss, atk }, slots: slots(i),
    bag: f >= 19 ? 0.008 : 0.0015, bagX: f <= 10 ? 60 : f <= 18 ? 40 : 20, fbGold: roll * (f <= 18 ? 20 : 10), fbBack: f <= 11 ? 50 : 125 };   // the zone boss: 10x the health, the roll x20 or x10, 15x EXP, back after fbBack seconds
});
export const AREAS = [...new Set(ZONES.map(z => z.area))];
// The map's 195 bosses at x10 health and x10 drop chance: it forces that up to boss 12, and lets the player pick x1 to x10 after it (not built, so x10 here).
// No regen and no attacks: a pure HP check. No names for now; our eleven Blender models take turns, plain, then with a red ring, then a gold one.
const TIMES = 10, LOOKS = [['slimeKing', 4.2, 2.6], ['bossKraken', 5.2, 2.6], ['bossMole', 5, 2.4], ['bossCandle', 5.2, 2.2], ['bossRat', 4.8, 2.2], ['bossStareater', 5.6, 2.6], ['bossPanther', 5, 2.4], ['bossYeti', 5.2, 2.6], ['bossWyrm', 5, 2.6], ['bossFlower', 5.2, 2.4], ['bossGolem', 5.4, 2.6]];
export const BOSSES = LADDER.map(([hp, need, drop, limit, cost, charm, chance], i) => {
  const [mob, h, r] = LOOKS[i % LOOKS.length], name = 'Boss ' + (i + 1);
  return { id: i, name, set: name, mob, h, r, ver: Math.floor(i / LOOKS.length) % 3, hp: hp * TIMES, need, drop: drop * TIMES, limit, cost, pieces: 5, item: p => `b${i + 1}.${p}`, ticket: TICKETS[i] || null, charm: charm < 0 ? null : [charm, chance * TIMES] };
});
export const VER = [null, { tint: 0xffa8c8, size: 1.1, ring: 0xff3070 }, { tint: 0xfff0b8, size: 1.2, ring: 0xffd040 }];
// The map's 38 special bosses: always x1, a rest after each kill, open once a ladder boss is beaten. Their gear costs and rolls like that boss's.
// They have two kinds of loot: three avatars, or a ring, a pendant and a staff. SP: where their ids start.
export const SP = 1000;
export const SPECIAL = SPECIALS.map(([hp, need, drop, cd, tk, atk, st], i) => ({ id: SP + i, name: 'Special boss ' + (i + 1), set: 'Special ' + (i + 1), mob: 'orc', tint: [0xb090ff, 0xffb090, 0x90e0ff, 0xb0ff90][i % 4], h: 5.4, r: 2,
  hp, need, drop, cd, tk, ticket: SPECIAL_TICKETS[i], charm: null, cost: LADDER[need - 1][4], atk, st, first: st.length > 2 ? 0 : 3, pieces: 3, item: p => `x${i + 1}.${p}` }));
export const XPIECES = [{ name: 'Weapon Avatar', slot: 'aw', icon: 'Blade', st: ['critx'] }, { name: 'Aura Avatar', slot: 'aa', icon: 'Orb', st: ['procx'] }, { name: 'Clone Avatar', slot: 'ac', icon: 'Crown', st: ['scrit', 'scritd'] },
  { name: 'Ring', slot: 'sr', icon: 'Ring', st: ['skillx'] }, { name: 'Pendant', slot: 'sn', icon: 'Orb', st: ['basicx'] }, { name: 'Staff', slot: 'sw', icon: 'Blade', st: [], only: 'the Overmind class' }];
// Shop swords forge too (map: XgPwedhHkz6, cost Aw8WvmYIYN): attack + tri(+) x step, + tri(+ past 10) x 8 x step; normal odds.
export const SHOP = [{ name: 'Training Sword', atk: 1, step: 1, cost: 21, price: 1 }, { name: 'Iron Sword', atk: 30, step: 3, cost: 66, price: 500 }, { name: 'Knight Blade', atk: 100, step: 7, cost: 350, price: 5000 },
  // The map's 4th shop weapon (I05T): no attack, only attack speed (% by +, map XIr4bdb0BeRu), one per hero, item level 30 at +20.
  { name: 'Twilight Edge', aspd: p => p <= 10 ? 30 + p : [65, 75, 85, 95, 105, 115, 130, 145, 160][p - 11] || 180, cost: 3000, price: 10000, one: true }];
// Each boss drops one piece of its 5-piece set: skill + all damage, attack %, extra skill hit, critical, basic-attack damage.
export const PIECES = ['Crown', 'Ring', 'Orb', 'Blade', 'Gauntlet'];
// Treasures were our own extra. The map has none, so no boss drops them now; a save that already has one keeps it.
export const WORLD = 10, TREASURE = { atkpct: [0.1, 0.0054, 0.032], odds: [0.5, 0.15, 0.06, 0.009, 0.002] };
export const TREASURES = [{ name: 'Skyfall Shard', cost: 5.2e10 }, { name: 'Rift Lantern', cost: 3.2e14 }];
// Talismans and insignias: a rare second boss drop from boss 15. Two of the same combine into the next +, up to +6.
export const CHARMS = [['Talisman'], ['Transcendent Talisman'], ['Shining Insignia', 1], ['Radiant Talisman'], ['Beginner Talisman'], ['Transcendent Insignia', 1], ['Burning Insignia', 1], ['Luminous Talisman'], ['Liberated Insignia', 1], ['Judgement Insignia', 1]]
  .map(([name, ins], n) => ({ name, slot: ins ? 'ins' : 'tal', st: p => { const [atk, all, allx, rts, qwe, fds, m, every] = TALISMANS[n][p]; return Object.fromEntries(Object.entries({ atk, all, allx, rts, qwe, fds, m, every }).filter(([, v]) => v)); } }));
export const EQ = ['n', 'n', 'n', 'n', 'n', 'n', 'tal', 'tal', 'ins', 'sw', 'sn', 'sr', ...TREASURES.map((_, i) => 't' + i), 'aw', 'aa', 'ac'], EQNAME = { aw: 'Weapon avatar', aa: 'Aura avatar', ac: 'Clone avatar', tal: 'Talisman', ins: 'Insignia', sw: 'Special weapon', sn: 'Special necklace', sr: 'Special ring' }, BAG = 88;
// Hero classes: numbers and rules from the 2.70 script (deob.j: coefficient table JLbbxZqrS, dispatch zATyM0R9YD, hit handler
// TpwvqCxyPtnA, Vespera's own VSP* functions), not only its tooltips. Damage = skill level x attack x coefficient.
// Class: order: which ready cast goes first; the map's auto-skill fires one cast per basic hit. swap: the slot SW replaces (SQ always
// replaces Q; null: this class keeps everything). auto: share of the damage when a mark goes off by itself.
// Skill, procs: chance a hit, nth (every Nth hit), every (adds to every hit); cd seconds between uses (or [base, minus per level]).
// Casts (act: 1): next: lands with the next basic hit; reset: ends every other cooldown but M's; needs: only while that slot's state is on.
// Reach: area in map units (x UNIT for metres: its 500-unit monster spacing is our GRID_STEP), around the hero, the target with at: 1, or Nicholas with at: 2;
// areaL: [base, plus per level]; line: [length, width] ahead; none = one enemy. plus: a second area hit { coef, area }; others: what the
// rest of the crowd takes instead { coef, area }; multi: [hits, seconds between, seconds before], the coefficient split over them; delay.
// States: over seconds (or [base, per level]) in which each hit adds the skill's damage, or hits: that many hits; per: only every Nth hit;
// amp: skill damage +x a level; eye: Indra's; summon: units that fight by themselves instead { n bodies, every seconds, speed in
// units a second, side: a chance of an area hit around the unit }. fly: the shot travels, { step units every 1/32 s for 24 steps, r reach, first: stops at
// the first enemy }. lift: enemies this near the target rise for a second. then: a state it also
// starts; mark: seconds an enemy it hits takes the skill's 'mark' coefficient more from every skill hit.
// haste: [%, % per level, seconds, seconds added if already on], multiplies attack speed. boost: changes another slot for dur seconds.
// vision: Storm Trooper's state. chain: chance on every enemy another skill hits; basic: uses basic-attack multipliers. pull: [enemies,
// reach], 1 more: field bosses too. pick: Dark Knight, one version at random. roll: Geniewiz's wheel (WHEEL odds; the last 10% does
// nothing); all: added to every skill hit while on. count: every Nth proc resets cooldowns. Power orbs (Shaman): cost, gain (n, or [per
// enemy, per boss] in range), spend (x per orb), beads (seconds). Rakshasa: phantom (seconds it stays), ph [x on the target, x on the
// rest] while it is out. perm: always-on hero stats, [base, plus per level] or three of those by permanent attack (under 100K, under
// 50M, above); curse: Hecate's item-level final damage. Vespera's dots and procs have their own code; her numbers here feed it.
// Tickets teach by slot, whatever the class: boss 1 Q (a raise only), boss 2 W, boss 3 E, 4 R, 5 T, 6 F, 7-9 D, SQ from the Mask
// Collector (special boss 1); SW and M from special bosses not built yet. A new hero knows only Q. The first ticket learns a skill at
// level 1; each later copy has a 5% chance to raise it, up to level 7.
const act = (name, cd, coef, area, more) => [name, 1, coef, area, { cd, act: 1, ...more }];   // an active: cast when its cooldown is up
const sk = (ids, rows) => rows.map(([name, chance, coef, area, more], i) => ({ id: ids[i], name, chance, coef, ...(area ? { area } : {}), ...more }));
// Geniewiz: a cast rolls one of three outcomes; jack: what only a jackpot does.
export const WHEEL = [0.1, 0.5, 0.3];
const wheel = (name, cd, j, s, f, jack) => act(name, cd, 0, 0, { roll: [{ name: name + ': Jackpot', coef: j[0], area: j[1], ...jack }, { name, coef: s[0], area: s[1] }, { name: name + ': Failure', coef: f[0], area: f[1] }] });
const S12 = [[0.12, 0.012], [0.1, 0.01], [0.08, 0.008]], S6 = [[0.06, 0.006], [0.05, 0.005], [0.04, 0.004]];   // Hecate's stages
const SLOTS = ['Q', 'W', 'E', 'R', 'T', 'F', 'D', 'SQ', 'SW', 'M'], M = { cd: 300 };
export const CLASSES = {
  // Omniblade (the map's Sword God): Q is no roll, it adds to every basic hit; W and E are short buffs.
  omni: { name: 'Omniblade', tint: null, about: 'every hit adds its Q; two short buffs', skills: sk(SLOTS, [
    ['Trailing Light', 1, 1, 0, { every: 1 }],
    ['X Slash', 0.03, 500, 0, { cut: 1, note: 'all damage +1% for 4s; a new proc refreshes it, no stacking' }],
    ['Triple Slash', 0.02, 150, 0, { over: 4, note: 'for 4s each basic hit adds this skill damage' }],
    ['Crescent Slash', 0.03, 4000], ['Wheel Slash', 0.02, 12000], ['Meteoric Cut', 0.02, 16000], ['Light Speed Slash', 0.012, 42000],
    ['Nightfall Cut', 0.005, 2e5], ['Throat Slash', 0.005, 3.2e5], ['Eclipse Finisher', 0.05, 1.1e7, 0, M]]) },
  // Hell Bringer: blood; nearly everything hits a crowd.
  hell: { name: 'Hell Bringer', tint: 0xff8a80, about: 'blood; most skills hit a crowd', skills: sk(SLOTS, [
    ['Gore Cross', 0.05, 32], ['Blood Explosion', 0.03, 310, 700], ['Blood Sword', 0.024, 3650, 700], ['Blood Boom', 0.018, 3750, 1000],
    ['Outrage Break', 0.012, 1e4, 1200], ['Extreme Overkill', 0.009, 39000, 1500], ['Blood Riven', 0.008, 46000, 1500],
    ['Fury', 0.008, 38000, 1500], ['Blood Snatch', 0.008, 1.1e5, 1500], ['Blood Demon: Annihilation', 0.05, 3.5e6, 1500, M]]) },
  // Indra: waves; Eye of the Wave is a 12 s state that a second proc detonates.
  indra: { name: 'Indra', tint: 0x9fc8ff, about: 'waves; a state that a second proc detonates', skills: sk(SLOTS, [
    ['Wave Wheel Slash', 0.05, 27], ['Wave Release', 0.03, 480, 720], ['Explosive Wave Sword', 0.025, 1550, 800], ['Asura Spirit Crescent', 0.02, 3250, 860],
    ['Agni Pentacle', 0.015, 28000], ['Eye of the Wave', 0.013, 4650, 0, { eye: { dur: 12, chance: 0.15, burst: 5e4, area: 1200 },
      note: 'for 12s each basic hit has a 15% chance to deal this; a second proc ends it in a 50,000x burst around you' }],
    ['Thunder God', 0.01, 25000, 1200], ['Scorching Wave Formation', 0.01, 93000], ['Murderous Wave', 0.01, 5e4, 1200, { at: 1, multi: [5, 1, 0] }],
    ["Heavenly Thunder: Indra's Wrath", 0.05, 2.4e6, 1500, M]]) },
  // Dark Knight: each slot fires one of Hell Bringer's, Indra's or Omniblade's skills at random, at its own numbers.
  dark: { name: 'Dark Knight', tint: 0x9080b0, about: 'each proc is a random Hell Bringer, Indra or Omniblade skill', skills: sk(SLOTS, [
    ['Q Combo', 0.05, 27], ['W Combo', 0.027, 0, 0, { pick: [{ name: 'Blood Explosion', coef: 240, area: 700 }, { name: 'Wave Release', coef: 480, area: 720 }, { name: 'Iron Cutter', coef: 500, cut: 1, stack: 1 }] }],
    ['E Combo', 0.03, 0, 0, { pick: [{ name: 'Blood Sword', coef: 1440, area: 700 }, { name: 'Explosive Wave Sword', coef: 960, area: 800 }, { name: 'Overdrive', coef: 150, over: 4, haste: [15, 0, 4] }] }],
    ['R Combo', 0.024, 0, 0, { pick: [{ name: 'Blood Boom', coef: 1600, area: 1000 }, { name: 'Asura Spirit Crescent', coef: 2000, area: 860 }, { name: 'Draw Slash', coef: 4000 }] }],
    ['T Combo', 0.022, 0, 0, { pick: [{ name: 'Outrage Break', coef: 3200, area: 1200 }, { name: 'Agni Pentacle', coef: 14400 }, { name: 'Phantom Sword Dance', coef: 12000 }] }],
    ['F Combo', 0.017, 0, 0, { pick: [{ name: 'Extreme Overkill', coef: 8400, area: 1500 }, { name: 'Eye of the Wave', coef: 2400, eye: { dur: 12, chance: 0.12, end: 0.017, burst: 32000, area: 1200 } }, { name: 'Mind Blade', coef: 16000 }] }],
    ['D Combo', 0.013, 0, 0, { pick: [{ name: 'Blood Riven', coef: 14000, area: 1500 }, { name: 'Thunder God', coef: 11000, area: 1200 }, { name: 'Storm Form', coef: 42000 }] }],
    ['Special Q Combo', 0.01, 0, 0, { pick: [{ name: 'Fury', coef: 19000, area: 1500 }, { name: 'Scorching Wave Formation', coef: 60000 }, { name: 'Meteor Fall', coef: 2e5 }] }],
    ['Special W Combo', 0.01, 0, 0, { pick: [{ name: 'Blood Snatch', coef: 25000, area: 1500 }, { name: 'Murderous Wave', coef: 32000, area: 1200, multi: [5, 1, 0] }, { name: 'Formless Cut', coef: 3.2e5 }] }],
    ['The End of Time', 0.05, 0, 0, { cd: 300, pick: [{ name: 'Time Strike', coef: 9.6e6 }, { name: 'Time Explosion', coef: 1.6e6, area: 1500 }] }]]) },
  // Overmind: an elemental mage; every skill is a cast on its cooldown over a huge area. Sixth Element ends the others' cooldowns.
  over: { name: 'Overmind', tint: 0xb0a0ff, about: 'every skill is a big area cast on a cooldown', order: 'Q W E R T F SQ SW D M', skills: sk(SLOTS, [
    act('Lantern Fire', 2, 22, 0, { fly: { step: 47, r: 150, first: 1 } }), act('Arctic Fist', 14, 880, 1870, { multi: [14, 0.5, 0] }), act('Thunder Calling', 14, 2940, 1870), act('Astral Storm', 20, 5880, 1870, { multi: [14, 0.2, 0.5] }),
    act('Elemental Curtain', 18, 14000, 1870), act('The Gate', 17, 30000, 1870), act('Sixth Element', 45, 1e5, 1870, { note: 'ends every other cooldown but M', reset: 1 }),
    act('Halloween Buster', 42, 36000, 1870), act('Elemental Quake', 40, 2.75e5, 1870), act('Cosmic Calamity', 240, 1e7, 1870)]) },
  // Astarte: a spear maiden; Chaser procs, and her forms raise it.
  astarte: { name: 'Astarte', tint: 0xffd0a0, about: 'Chaser procs; forms and buffs raise it', order: 'R F SW D Q W SQ M', skills: sk(SLOTS, [
    act('Full Swing', 6, 32, 550), act('Lightning Strike', 10, 1000, 0, { next: 1, multi: [17, 0.1, 0.04], note: 'then 160x around you', plus: { coef: 160, area: 630 } }), ['Chaser', 0.12, 520, 620, { at: 1 }],
    act('Teana Transformation', 75, 270, 0, { over: 41 }), ['Battle Mastery', 1, 260, 0, { every: 1 }],
    act('Chaser Evolution', 75, 0, 0, { note: 'for 41s Chaser also deals 1,800x at this skill\'s level', boost: { id: 'E', dur: 41, add: 1800 } }), act('Apostle Transformation', 75, 0, 0, { note: 'attack speed +10% and +5% a level for 28s', haste: [10, 5, 28] }),
    act('Dance of the Apostle', 50, 2.6e5, 0, { next: 1 }), act('Goddess of War', 75, 950, 0, { note: 'Chaser at 40% for 41s', over: 41, boost: { id: 'E', dur: 41, chance: 0.4 } }), act('Extinction', 300, 1.1e7, 0, { next: 1 })]) },
  // Desperado: a gunslinger; Revolver Enhancement procs on hits and after any other skill, and the rest raise it.
  desperado: { name: 'Desperado', tint: 0xe0c090, about: 'one revolver proc that every other skill feeds', order: 'T D Q W R F SQ SW M', skills: sk(SLOTS, [
    act('Windmill', 6, 48, 550), act('Headshot', 5, 735, 0, { next: 1 }), ['Revolver Enhancement', 0.25, 1850, 0, { note: 'also 25% on every enemy another skill hits; uses basic-attack damage', chain: 0.25, basic: 1 }],
    act('Wild Shot', [36, 2], 3550, 800), act('Death by Revolver', 30, 0, 0, { note: 'Revolver x(5 + 0.35 a level) for 12s', boost: { id: 'E', dur: 12, mul: [5, 0.35] } }),
    act('Scud Genocide', 50, 70000, 1200), act('Seventh Flow', 50, 97500, 1200, { note: 'Revolver +7% chance for 10s', boost: { id: 'E', dur: 10, chanceAdd: 0.07 } }),
    act('Suppressive Fire', [30, 1.5], 62000, 0, { next: 1, multi: [10, 0.18, 0.18] }), act('Wipe Out', 30, 67000, 1250), act('Death Crisis', 300, 4.2e6, 1250)]) },
  // Storm Trooper: heavy weapons; two area procs, and Miracle Vision widens and powers them.
  trooper: { name: 'Storm Trooper', tint: 0xa8b8a0, about: 'two area procs; Miracle Vision widens them', order: 'T W E R F D SW M', skills: sk(SLOTS, [
    ['Heavy Weapon Handling', 0.21, 7, 0, { areaL: [350, 50] }], act('Flamethrower', 12, 800, 800), act('Laser Rifle', 20, 5250, 1000),
    act('Quantum Bomb', 28, 8400, 1500), act('Miracle Vision', 70, 0, 0, { note: 'for 40s Q and SQ reach 800 and add 1,100x at this skill\'s level; skill damage +12% a level', vision: 40 }), act('Ancient Trigger', 30, 28000, 1500, { note: 'attack speed +30% for 30s', haste: [30, 0, 30] }),
    act('Operation Raze', 51, 95000, 1500), ['Heavy Weapon Mastery', 0.21, 1522, 750], act('PT-15 Prototype', 53, 2.6e5, 1500), act('Decisive Battle', 300, 1.6e6, 1500)]) },
  // Striker: a boxer; every 5th punch procs, the rest are casts.
  striker: { name: 'Striker', tint: 0xffb0b0, about: 'every 5th punch procs; heavy casts', order: 'T R W E F D SW M', skills: sk(SLOTS, [
    ['Boxing Glove License', 1, 5, 520, { nth: 5 }], act('Low Kick', 6, 560, 500), act('One-Inch Punch', 15, 5200, 0, { next: 1 }), act('Rising Knuckle', [31, 1], 3222, 1200, { pull: [22, 1200], note: 'pulls up to 22 enemies to you' }),
    act('Power Fist', 60, 1100, 0, { over: 40 }), act("World's Strongest Low Kick", 50, 95000, 550, { note: 'lands after 5.8s', delay: 5.8 }), act("Emperor's Crushing Fist", 55, 1.2e5, 550),
    ['Limit Break', 1, 2250, 550, { nth: 5 }], act('Tiger Strike', 30, 2.1e5, 0, { next: 1 }), act('True Awakening Chain Strike', 300, 4.2e6, 1500, { pull: [35, 1500, 1], note: 'pulls up to 35 enemies to you' })]) },
  // Blazing Flower: a Nen fighter; cooldown nukes and two timed states.
  flower: { name: 'Blazing Flower', tint: 0xffe080, about: 'cooldown nukes and two timed states', order: 'Q W T E R F D SQ SW M', swap: 'E', skills: sk(SLOTS, [
    act('Khai', 20, 2, 0, { over: 12 }), act('Doppelganger', 60, 1300, 0, { over: 50, summon: { n: 2, every: 1.5, speed: 522 }, note: 'two clones fight beside you, one hit each every 1.5s' }), act("Lion's Roar", 20, 4700, 800),
    act('Energy Field', 25, 12000, 1000), act('Lightning Dragon', 60, 1350, 0, { over: 40 }), act('Nen Flower', 40, 52000, 1500), act('Radiant Nen', 60, 1e5, 1500),
    act('Nen Shot', 8, 39000, 0, { line: [1440, 600], fly: { step: 60, r: 300 } }), act("Grand Lion's Roar", 20, 72000, 1500), act('Nen Convergence: Creation', 300, 3.3e6, 1500)]) },
  // Hecate: five permanent buffs on herself, on from the moment they're learned, and four big casts.
  hecate: { name: 'Hecate', tint: 0xe0a0ff, about: 'permanent buffs on herself, and a few big casts', order: 'R F D M', skills: sk(SLOTS, [
    ['Wicked Curiosity', 0, 0, 0, { perm: { basic: [0, 1] }, note: 'basic-attack damage +100% a level' }],
    ['Favoritism', 0, 0, 0, { perm: { basicx: [0.1, 0.03] }, note: 'basic-attack damage +10% and +3% a level, separate' }],
    ['Forbidden Curse', 0, 0, 0, { perm: { procx: S12 }, curse: 1, note: 'extra skill hits stronger; final damage +200% at item level 1,590, +100% at 2,130, +20% at 2,670, none from 2,850' }],
    act('Burning Love', 30, 14000, 1000), ['Emergency Love Aid', 0, 0, 0, { perm: { atkpct: S6 }, note: 'attack +6% and +0.6% a level, separate; less as permanent attack grows' }],
    act('Marionette', 40, 45000, 1200), act('Forest of Dolls', 60, 90000, 1200),
    ['Eternal Possession', 0, 0, 0, { perm: { skillx: S12, allx: S12 }, note: 'skill damage and all damage +12% and +1.2% a level each, separate; less as permanent attack grows' }],
    ['Transcendent Favoritism', 0, 0, 0, { perm: { basicx: S12, scrit: [0.03, 0], scritd: [0.5, 0.05] }, note: 'basic-attack damage +12% and +1.2% a level, separate; skill hits have a 3% chance to deal +50% and +5% a level' }],
    act('Final Act', 300, 1.85e6, 1500)]) },
  // Geniewiz: every cast spins the Lottery Wheel.
  genie: { name: 'Geniewiz', tint: 0x90e0d0, about: 'every cast spins a wheel: jackpot, success, failure or nothing', order: 'D F Q W E R T SQ SW M', skills: sk(SLOTS, [
    wheel('Transform Flyswatter', 8, [265, 1000], [53, 400], [13, 400]), wheel('Acid Cloud', 15, [3100, 1200], [620, 800], [160, 800]),
    wheel('Lava Potion', 16, [12350, 1500], [1760, 1000], [330, 600]), wheel('Florae Collider', 20, [18800, 1500], [2456, 1000], [495, 1000]),
    wheel('Giant Flyswatter', 28, [1e5, 1500], [4000, 1000], [1000, 1000]),
    wheel('Fusion Craft', 32, [206555, 1500], [20000, 1500], [2000, 1000], { then: { name: 'Fusion Craft', coef: 1300, area: 750, at: 1, over: 15 } }),
    wheel('Ouroboros', 50, [232255, 1500], [20000, 1500], [4000, 1000], { then: { name: 'Ouroboros', all: 1750, over: 35 } }),
    wheel('Anti-Gravity Device', 45, [382255, 1500], [20000, 1500], [3200, 1000], { reset: 1, lift: 800 }),
    wheel('Florae Electric Rabbit', 75, [906250, 1500], [56000, 1500], [16000, 1000], { reset: 1 }),
    wheel('Ars Magna', 300, [2.5e7, 1500], [1.8e6, 1500], [960000, 1000], { reset: 1 })]) },
  // Shaman: casts gather power orbs, Orb of Inner Power and Explosive Rosary spend them.
  shaman: { name: 'Shaman', tint: 0xa0d0ff, about: 'casts gather power orbs; two skills spend them', order: 'SQ M SW F D T R E Q SQ W', swap: 'E', skills: sk(SLOTS, [
    act('Lightning Talisman', 10, 73, 550, { gain: 1, note: '+1 orb' }), act('Orb of Inner Power', 0.1, 1000, 680, { cost: 2, note: 'spends 2 orbs, but saves them up for Explosive Rosary; learning this starts the orbs: one every 14 basic hits, up to 50' }),
    act('Soul Absorption Talisman', 20, 6000, 800, { gain: 3, note: '+3 orbs' }), act("Dragon's Fury", [28, 1], 9500, 800, { gain: [1, 6], note: '+1 orb, +1 per enemy and +6 per boss in range' }),
    act('Oracle: Dragon Rain Ritual', [28, 1], 20000, 1200, { multi: [18, 0.2, 0], gain: [1, 12], note: '+1 orb, +1 per enemy and +12 per boss in range' }),
    act('108 Prayer Beads', 60, 0, 0, { gain: 15, beads: 20, note: '+5 max orbs a level and orbs come faster; +15 orbs, and for 20s Orb of Inner Power deals triple and hits have a 25% chance to spend an orb for 5,000x' }),
    act("Incarnation: Dragon's Wrath", 50, 155555, 1500, { gain: [2, 24], note: '+1 orb, +2 per enemy and +24 per boss in range' }),
    act('Explosive Rosary', 45, 42000, 1500, { spend: 3000, note: 'spends every orb, +3,000x each' }),
    act('Binding Formation', 45, 5e5, 1500, { gain: [5, 60], note: '+1 orb, +5 per enemy and +60 per boss in range' }),
    act("Celestial Maiden's Tale", 300, 4.2e6, 1500, { gain: 1e9, note: 'fills the orbs' })]) },
  // Majesty: strikes one enemy at a time.
  majesty: { name: 'Majesty', tint: 0xfff0b0, about: 'one-enemy sword strikes; Imperial Swordsmanship ends cooldowns', order: 'W SQ E R F D SW M', skills: sk(SLOTS, [
    ['Sheathing', 0.2, 5], act('Elemental Shift', 15, 120, 0, { hits: 20 }), act('Explosive Sword', 10, 4800, 0, { next: 1 }), act('Evil-Slaying Slash', 15, 15000, 0, { next: 1 }),
    ['Imperial Swordsmanship', 0.14, 1200, 0, { count: 40, note: 'every 40th proc ends every other cooldown but M' }],
    act('Ultimate Swordsmanship: Space-Time Slash', 35, 80000, 0, { next: 1 }), act('Ultimate Sword: Laevateinn', 45, 2e5, 0, { next: 1 }), act('Illusion Sword', 40, 1400, 0, { over: [10, 2] }),
    act('Demon-Slaying Sword', 60, 6e5, 0, { next: 1 }), act('Legion of Supreme', 300, 9.28e6, 0, { next: 1 })]) },
  // Rakshasa: a proc is a ghost mark on the skill's button for 3.5 s. Tapped in time it deals full damage; with Auto on it goes off by
  // itself after 0.5 s at 1.5% (VunzKDPW). A slot with a live mark rolls no new one.
  raksha: { name: 'Rakshasa', tint: 0xc0c0e0, about: 'ghost marks: tap the glowing skill in time for full damage', order: 'M', auto: 0.015, skills: sk(SLOTS, [
    ['Ghost Slash', 0.03, 133, 600, { ph: [2, 2] }], ['Phantom: Wheel Slash', 0.02, 640, 1000, { phantom: 8, note: 'summons the phantom for 8s' }],
    ['Soul Slash', 0.02, 2400, 1000, { ph: [2, 2] }], ['Combined Strike: Moon Slash', 0.02, 4800, 1200, { ph: [2, 2] }],
    ['Phantom: Execution', 0.018, 9600, 1200, { ph: [5, 1], phantom: 8, note: 'summons the phantom for 8s' }], ['Heavenly Ghost Slash', 0.015, 14400, 1500, { ph: [5, 1] }],
    ['Fatal Slash', 0.015, 22400, 1500, { ph: [6, 1], phantom: 8, note: 'summons the phantom for 8s' }], ['Demonic Ghost Dance', 0.013, 30000, 1500, { ph: [8, 1] }],
    ['Combined Strike: Abyss Slash', 0.01, 58000, 1500, { ph: [8, 1] }], act('Spectral Soul Annihilation', 300, 6.4e6, 1500)]) },
  // Neo: Blade: gun casts that hit one enemy and a crowd; each speeds up attacks for a few seconds.
  blade: { name: 'Neo: Blade', tint: 0xd0d8ff, about: 'gun casts that hit one enemy and the crowd, and speed up attacks', order: 'T SW D F R E W M', skills: sk(SLOTS, [
    ['Double Shot', 1, 27, 0, { nth: 5 }],
    act('Blending Pain', 12, 720, 0, { others: { coef: 160, area: 630 }, haste: [34, 0, 2, 1] }), act('Shaker Blast', 13, 5525, 0, { others: { coef: 2403, area: 630 }, haste: [34, 0, 3, 1] }),
    act('Last Order', 20, 11854, 0, { others: { coef: 9610, area: 630 }, haste: [34, 0, 4, 1.5] }), act('Trace', 60, 1177, 0, { over: 35 }),
    act('Showdown', 30, 50440, 0, { others: { coef: 64660, area: 630 }, haste: [34, 0, 5, 3] }), act('Daybreak', 45, 126100, 0, { others: { coef: 108050, area: 630 }, haste: [34, 0, 6, 4] }),
    ['Professional', 1, 45000, 0, { nth: 17, haste: [34, 0, 1, 1] }], act('Catharsis', 60, 458300, 0, { others: { coef: 378300, area: 630 }, haste: [34, 0, 7, 6] }),
    act('Testament', 300, 3.022e6, 1500)]) },
  // Neo: Necromancer: two summons; Vallacre's skills need Vallacre.
  necro: { name: 'Neo: Necromancer', tint: 0x90b090, about: 'summons Nicholas for good; Vallacre unlocks four more skills', order: 'E T D R F SQ M', skills: sk(SLOTS, [
    ['Dark Nail', 0.05, 27], ['Night Spirit', 0.03, 480, 500],
    act('Summon Nicholas', 60, 135, 0, { over: 1e9, summon: { n: 1, every: 0.55, speed: 1000, side: { chance: 0.2, coef: 1800, area: 800 } }, note: 'Nicholas picks his own targets and hits every 0.55s, with a 20% chance of 1,800x around him. When you leave the field he keeps fighting there until you summon him again' }),
    act('Black Energy Wave', [25, 1], 10000, 1200, { at: 2, needs: 'E', note: 'around Nicholas; needs him in the same field' }), act('Summon Vallacre the Slaughterer', 35, 720, 0, { over: 40 }),
    act('Phantom Storm', 19, 45000, 1500, { needs: 'T', note: 'needs Vallacre' }), act('Vallacre Incarnate', 37, 92000, 1500, { needs: 'T', haste: [30, 0, 10], note: 'needs Vallacre; attack speed +30% for 10s' }),
    act('Guillotine', 39, 1e5, 1500, { needs: 'T', note: 'needs Vallacre' }), ['Executioner Slash', 0.015, 68000, 800, { needs: 'T', note: 'needs Vallacre' }],
    act('Primordial Terror: Moros', 300, 4.2e6, 1500)]) },
  // Battle Crusader: holy skills that all cast themselves.
  crusader: { name: 'Battle Crusader', tint: 0xfff8e0, about: 'holy casts; three 22-second states', order: 'F R Q W E T M', skills: sk(SLOTS, [
    act('Pure White Blade', 5, 60), act('Deflect Wall', 15, 1027, 880), act('Blessing of Glory', 60, 350, 0, { over: 22 }),
    act('Hammer of Repentance', 30, 2600, 1000, { mark: [15, 650], note: 'marks everyone it reaches for 15s: every skill and hit of yours deals 650x more to them' }), act('Judgment of Justice', 30, 19000, 1200, { multi: [6, 0.4, 0.8] }),
    act('Apocalypse', 60, 900, 0, { over: 22, amp: 0.05, note: 'skill damage +5% a level while it lasts' }), act('Punishment', 60, 35000, 1500, { note: 'fires with Apocalypse' }),
    act('Thunder Hammer: Jupiter', 60, 19000, 640, { over: 22, per: 15, at: 1, note: 'every 15th hit in it; fires with Apocalypse' }), act('Spear of Destiny', 60, 2.2e5, 1500, { note: 'fires with Apocalypse' }), act('Final Judgment', 300, 3.2e6, 1500)]) },
  // Vespera: damage over time, from the script's VSP* functions. Her skills use attack only: no skill % or all damage % counts. The numbers
  // here are the direct hits and each status's base; vespera() in index.html and vesperaAvg in rules.js turn them into ticks (x50, by item level).
  vespera: { name: 'Vespera', tint: 0xd090c0, about: 'poison, bleed and corruption on every enemy she marks', swap: null, skills: sk(SLOTS, [
    ['Twin Daggers', 1, 35, 0, { nth: 4, perm: { aspd: [0, 0.3] }, note: 'attack speed +30% a level' }], ['Venomous Cut', 0.09, 90, 0, { dot: 8 }],
    ['Hemorrhage', 0.07, 180, 0, { dot: 6, stack: 2 }], ['Corruption Mark', 0.04, 850, 0, { dot: 7 }], ['Shadow Step', 0, 450, 0, { step: 1, note: 'each time a status lands she jumps to the nearest unmarked enemy and hits it; not against bosses' }],
    ['Spreading Decay', 0.02, 13200, 0, { note: 'renews poison, ticks everyone marked, and their ticks deal +20% for 4s' }],
    ['Frenzied Rhythm', 1, 25000, 0, { nth: 4, perm: { aspd: [0, 0.5] }, note: 'attack speed +50% a level, Twin Daggers +1 level a level, and one more tick with each Twin Daggers' }],
    ['Malicious Instinct', 0.0175, 44000, 0, { note: '+20% on a marked enemy; renews poison and ticks; Venomous Cut +1 level a level' }],
    ['Crimson Feast', 0.01, 242000, 0, { note: 'lands bleed and corruption, bursts the bleed and ticks twice; Hemorrhage +1 level a level' }],
    ['Bloom of Ruin', 0.007, 1.6666e7, 0, { note: 'lands all three, bursts 15 ticks a level, renews everyone marked, ticks +40% for 5s; Corruption Mark +1 level a level' }]]) },
  // Vagabond (the map's Neo: Vagabond): a pure proc ladder, mostly one enemy, the rarer the bigger.
  vaga: { name: 'Vagabond', tint: 0xc8f0a0, about: 'a proc ladder, mostly one enemy', skills: sk(SLOTS, [
    ['Soaring', 0.025, 53], ['Suppression', 0.02, 500, 700, { at: 1 }], ['Explosive Sword', 0.021, 2400], ['Cross Sword', 0.015, 9600],
    ['Exploding Palm', 0.011, 4400, 1300, { at: 1 }], ['Blooming Scripture', 0.011, 26000], ['Moonlight Dance', 0.007, 92000],
    ['Lotus Sword Dance', 0.006, 35000, 1300, { at: 1 }], ['Lotus Flash', 0.006, 2.1e5], ['Moonlit Night Dance', 0.05, 9.6e6, 0, M]]) },
};
export let SKILLS = CLASSES.omni.skills;   // the playing hero's skills; useClass switches it (a live binding for every importer)
export const useClass = c => { SKILLS = (CLASSES[c] || CLASSES.omni).skills; };
export const MOBNAME = Object.fromEntries(MOBS.map(m => [m, 'Monster']));
// Which talisman bonus lifts a skill.
for (const C of Object.values(CLASSES)) C.skills.forEach(s => { s.group = /^(R|T|SQ)$/.test(s.id) ? 'rts' : /^(F|D|SW)$/.test(s.id) ? 'fds' : s.id === 'M' ? 'm' : 'qwe'; });
