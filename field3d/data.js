// One More Mob (field3d): the map's numbers. Pure data, no DOM, no Three.js: the game and tools/check-rules.mjs both import it.
export const W = 56, H = 42, C = { x: W / 2, z: H / 2 };
// Field layout (map KZDn5N56dW8m): one monster every 500 units across the field's rect, standing still; each comes back at its own
// spot 3 s after it dies; one field boss in the centre. Rect sizes give 7x4 (fields 1-6), 8x4 (7-9), 8x5 (10), 6x6 (11-23).
export const GRID_STEP = 6.5, UNIT = GRID_STEP / 500, gridOf = i => i < 6 ? [7, 4] : i < 9 ? [8, 4] : i < 10 ? [8, 5] : [6, 6];
export const slots = i => { const [c, r] = gridOf(i), out = []; for (let a = 0; a < c; a++) for (let b = 0; b < r; b++) out.push([C.x + (a - (c - 1) / 2) * GRID_STEP, C.z + (b - (r - 1) / 2) * GRID_STEP]); return out; };

// The map's first 23 fields, grouped by the map's own travel items (Slave RPG 2.70, items I073-I07P) into 8 areas, one town gate
// each; every field is its own zone. Labels follow the map's run counts (5 Runs = 5x); field 10 and fields 22-23 have none. Inside an area HP steps about x5 / x4; gold is a 20% roll
// (fields 1-3 also pay it for sure); a Money Bag (0.15%, 0.8% from field 19: the map rolls 0-100 against 0.15) pays 60x the roll
// in fields 1-10, 40x in 11-18, 20x from 19 (deob.j DeriqMaLM, Jhifz3O9g0pD, fYkzDU1jGSlA). EXP stops after field 14.
// req: level and attack gates, as in the map (2.70 U1tcVzJIqV: 90K for 15-17, 180K for 18, 500K for 19-20, 650K for 21). Fields 3-7 use our elementals: water, earth, fire, lightning, void.
export const ZONES = [
  ['Old Temple', '1x', 'slime', null, 100, 1, 1, 22, { under: 100 }],
  ['Old Temple', '5x', 'slime', 0xd8f0ff, 500, 5, 5, 30, { under: 100 }],
  ['Old Temple', '20x', 'slime', 0xfff0b0, 2000, 20, 20, 40, { under: 100 }],
  ['Iron Quarry', '1x', 'snake', null, 5000, 0, 40, 50, { lvl: 10 }],
  ['Iron Quarry', '5x', 'snake', 0xffd8c0, 25000, 0, 200, 250, { lvl: 10 }],
  ['Iron Quarry', '20x', 'snake', 0xffb0a0, 100000, 0, 800, 1000, { lvl: 10 }],
  ['Tide Pools', '1x', 'elemWater', null, 5e5, 0, 1500, 2500, { lvl: 70 }],
  ['Tide Pools', '5x', 'elemWater', 0xc8f0ff, 2.5e6, 0, 7500, 12500, { lvl: 70 }],
  ['Tide Pools', '20x', 'elemWater', 0xb0ffe0, 1e7, 0, 30000, 50000, { lvl: 70 }],
  ['Deep Vault', '', 'elemWater', 0xd8c8ff, 1e8, 0, 150000, 100000, { lvl: 350 }],   // map: Terranium, its own area
  ['Stone Hollow', '1x', 'elemEarth', null, 1e9, 0, 1.4e6, 5e5, { lvl: 2750 }],
  ['Stone Hollow', '5x', 'elemEarth', 0xffe8c8, 5e9, 0, 7e6, 2.5e6, { lvl: 2750 }],
  ['Stone Hollow', '20x', 'elemEarth', 0xd0d0d8, 2e10, 0, 2.8e7, 1e7, { lvl: 2750 }],
  ['Stone Hollow', '50x', 'elemEarth', 0xffd890, 5e10, 0, 7e7, 5e7, { lvl: 2750 }],
  ['Ember Fields', '1x', 'elemFire', null, 1e11, 0, 1.4e8, 0, { lvl: 2750, atk: 9e4 }],
  ['Ember Fields', '5x', 'elemFire', 0xffd0f0, 5e11, 0, 7e8, 0, { lvl: 2750, atk: 9e4 }],
  ['Ember Fields', '20x', 'elemFire', 0xd0c8ff, 2e12, 0, 2.8e9, 0, { lvl: 2750, atk: 9e4 }],
  ['Ember Fields', '100x', 'elemFire', 0xffffff, 1e13, 0, 1.4e10, 0, { lvl: 2750, atk: 1.8e5 }],
  ['Storm Peaks', '1x', 'elemSpark', null, 3e13, 0, 4.2e10, 0, { lvl: 5000, atk: 5e5 }],
  ['Storm Peaks', '5x', 'elemSpark', 0xc8ffd0, 1.5e14, 0, 2.1e11, 0, { lvl: 5000, atk: 5e5 }],
  ['Storm Peaks', '10x', 'elemSpark', 0xffc8c8, 3e14, 0, 4.2e11, 0, { lvl: 5000, atk: 6.5e5 }],
  ['The Rift', '', 'elemVoid', null, 9e14, 0, 1.26e12, 0, { lvl: 5000, atk: 8e5 }],   // map: Stormy Route
  ['The Rift', '', 'elemVoid', 0xffb0d0, 4.5e15, 0, 6.3e12, 0, { lvl: 5000, atk: 1.2e6 }, 'Abyssal Rift'],   // map: Abyssal Stormy Route
].map(([area, step, mob, tint, hp, sure, roll, xp, req, name], i) => ({ name: name || (step ? `${area} ${step}` : area), area, step, mob, tint, hp, sure, roll, xp, req, bag: i >= 18 ? 0.008 : 0.0015, bagX: i < 10 ? 60 : i < 18 ? 40 : 20 }));
// Every per-field fact in one place. i: 0-based index (saves, grids); f: the map's 1-based field number (PERM, caps).
export const AREAS = [...new Set(ZONES.map(z => z.area))];
// Map bosses 1-6 at the original's forced x10 (x10 HP, x10 drop chance). No regen, like the original: a pure HP check.
// All our own Blender models (tools/blender/): slime_king.py, boss_kraken.py, boss_mole.py, boss_candle.py, boss_rat.py, boss_stareater.py.
export const BOSSES = [
  { name: 'Slime King', mob: 'slimeKing', hp: 2.5e7, drop: 0.04, h: 4.2, r: 2.6 },
  { name: 'Kraken', mob: 'bossKraken', hp: 1.8e9, drop: 0.03, h: 5.2, r: 2.6 },
  { name: 'Mole King', mob: 'bossMole', hp: 3.7e10, drop: 0.02, h: 5, r: 2.4 },
  { name: 'Wax Tyrant', mob: 'bossCandle', hp: 2.5e11, drop: 0.02, h: 5.2, r: 2.2 },
  { name: 'Volt Rat', mob: 'bossRat', hp: 7.6e11, drop: 0.02, h: 4.8, r: 2.2 },
  { name: 'Star Eater', mob: 'bossStareater', hp: 2.5e12, drop: 0.02, h: 5.6, r: 2.6 },
  // Bosses 7-20: map HP x10 and 2% drop (the map forces x10 up to boss 12; 13+ would let the player pick x1-x10, not built, so x10 here).
  // Nightmare / Transcendent versions reuse the base model with a tint, a bigger size and a glowing ring (ver 1 / 2).
  { name: 'Eclipse Panther', mob: 'bossPanther', hp: 5.2e13, drop: 0.02, h: 5, r: 2.4 },
  { name: 'Transcendent Star Eater', mob: 'bossStareater', hp: 4.5e14, drop: 0.02, h: 5.6, r: 2.6, ver: 2 },
  { name: 'Transcendent Eclipse Panther', mob: 'bossPanther', hp: 2.5e15, drop: 0.02, h: 5, r: 2.4, ver: 2 },
  { name: 'Yeti King', mob: 'bossYeti', hp: 1.2e16, drop: 0.02, h: 5.2, r: 2.6 },
  { name: 'Nightmare Yeti King', mob: 'bossYeti', hp: 4.8e16, drop: 0.02, h: 5.2, r: 2.6, ver: 1 },
  { name: 'Transcendent Yeti King', mob: 'bossYeti', hp: 1.9e17, drop: 0.02, h: 5.2, r: 2.6, ver: 2 },
  { name: 'Frost Wyrm', mob: 'bossWyrm', hp: 5.1e17, drop: 0.02, h: 5, r: 2.6 },
  { name: 'Nightmare Frost Wyrm', mob: 'bossWyrm', hp: 1.3e18, drop: 0.02, h: 5, r: 2.6, ver: 1 },
  { name: 'Transcendent Frost Wyrm', mob: 'bossWyrm', hp: 3.8e18, drop: 0.02, h: 5, r: 2.6, ver: 2 },
  { name: 'Flower Queen', mob: 'bossFlower', hp: 1.1e19, drop: 0.02, h: 5.2, r: 2.4 },
  { name: 'Transcendent Flower Queen', mob: 'bossFlower', hp: 3.1e19, drop: 0.02, h: 5.2, r: 2.4, ver: 2 },
  { name: 'Crystal Golem', mob: 'bossGolem', hp: 8.9e19, drop: 0.02, h: 5.4, r: 2.6 },
  { name: 'Nightmare Crystal Golem', mob: 'bossGolem', hp: 2.5e20, drop: 0.02, h: 5.4, r: 2.6, ver: 1 },
  { name: 'Transcendent Crystal Golem', mob: 'bossGolem', hp: 6.6e20, drop: 0.02, h: 5.4, r: 2.6, ver: 2 },
];
// Talisman / insignia second roll per boss (map %, x10 like the main drop): [kind, chance].
export const CHARM = { 7: [0, 0.0015], 8: [0, 0.003], 9: [0, 0.006], 10: [1, 0.0015], 11: [1, 0.0036], 12: [1, 0.012], 13: [1, 0.012], 14: [1, 0.012],
  15: [2, 0.0005], 16: [2, 0.001], 17: [2, 0.001], 18: [2, 0.001], 19: [2, 0.003] };
export const VER = [null, { tint: 0xffa8c8, size: 1.1, ring: 0xff3070 }, { tint: 0xfff0b8, size: 1.2, ring: 0xffd040 }];   // Nightmare, Transcendent
// Boss gear by tier (boss b = tier b+5), read from the map script (reference-map/deob.j). Per stat [base, step to +20, extra step past +10]:
// attack, skill damage, all damage, attack %, extra skill hit coefficient, critical damage, basic-attack damage.
export const TIER = [
  [[450,10,80],[0.1,0.001,0.005],[0.05,0.001,0.001],[0.1,0.0005,0.0005],[5,1,4],[2,0.08,0.4],[0.4,0.01,0.05]],
  [[684,15.2,121.8],[0.2,0.0016,0.008],[0.1,0.0013,0.0013],[0.15,0.001,0.001],[10,1.35,5.4],[3,0.16,0.8],[0.5,0.018,0.09]],
  [[1040,23.1,184.9],[0.3,0.0022,0.011],[0.15,0.0016,0.0016],[0.2,0.0015,0.0015],[15,1.82,7.28],[3.9,0.24,1.2],[0.6,0.026,0.13]],
  [[1580,35.1,280.9],[0.4,0.0028,0.014],[0.2,0.0019,0.0019],[0.25,0.002,0.002],[39.2,2.4,9.6],[5.27,0.32,1.6],[0.75,0.034,0.17]],
  [[2135,53.375,427],[0.5,0.0034,0.017],[0.25,0.0022,0.0022],[0.3,0.0025,0.0025],[54.9,3.24,12.96],[7.11,0.44,2.2],[1,0.042,0.21]],
  [[3245.2,81.13,649.04],[0.6,0.004,0.02],[0.3,0.0025,0.0025],[0.35,0.003,0.003],[76.9,4.37,17.48],[9.6,0.59,2.95],[1.25,0.05,0.25]],
  [[4932.7,123.318,986.541],[0.7,0.0046,0.023],[0.35,0.0028,0.0028],[0.4,0.0035,0.0035],[107.6,5.9,23.6],[12.9582,0.796699,3.98349],[1.5,0.058,0.29]],
  [[7497.71,187.443,1499.54],[0.8,0.00510908,0.0255454],[0.4,0.0031,0.0031],[0.45,0.004,0.004],[150.6,7.97,31.88],[17.4913,1.07581,5.37906],[1.75,0.066,0.33]],
  [[11396.5,284.913,2279.3],[0.9,0.0056745,0.0283725],[0.45,0.0034,0.0034],[0.5,0.0045,0.0045],[210.8,10.76,43.04],[23.61,1.45271,7.26354],[2,0.074,0.37]],
  [[17322.7,433.068,3464.54],[1,0.0063025,0.0315125],[0.5,0.0037,0.0037],[0.55,0.005,0.005],[295.2,14.53,58.12],[31.87,1.96165,9.80823],[2.25,0.082,0.41]],
  [[26330.5,658.263,5266.1],[1.19859,0.007,0.035],[0.55,0.004,0.004],[0.6,0.0055,0.0055],[362.251,16.5549,66.2197],[43.0231,2.64888,13.2444],[2.5,0.09,0.45]],
  [[40022.4,1000.56,8004.48],[1.43662,0.00979752,0.0489876],[0.6,0.0043,0.0043],[0.65,0.006,0.006],[444.531,18.862,75.4482],[58.0793,3.57688,17.8844],[2.75,0.098,0.49]],
  [[60834,1520.85,12166.8],[1.72192,0.013713,0.0685652],[0.65,0.0046,0.0046],[0.7,0.0065,0.0065],[545.5,21.4907,85.9628],[78.4046,4.83,24.15],[3,0.106,0.53]],
  [[92467.7,2311.69,18493.5],[2.06387,0.0191934,0.095967],[0.7,0.0049,0.0049],[0.75,0.007,0.007],[613.24,24.4857,97.9427],[105.843,6.5202,32.601],[3.25,0.114,0.57]],
  [[140551,3513.77,28110.2],[2.47374,0.026864,0.13432],[0.75,0.0052,0.0052],[0.8,0.0075,0.0075],[689.393,27.898,111.592],[142.883,8.80187,44.0093],[3.5,0.122,0.61]],
  [[213637,5340.94,42727.5],[2.965,0.0376,0.188],[0.8,0.0055,0.0055],[0.85,0.008,0.008],[775.002,31.786,127.144],[192.886,11.882,59.4099],[3.75,0.13,0.65]],
  [[324729,8118.22,64945.8],[3.55803,0.0526545,0.263272],[0.85,0.0058,0.0058],[0.9,0.0085,0.0085],[871.242,36.2157,144.863],[260.388,16.0399,80.1997],[4,0.138,0.69]],
  [[493588,12339.7,98717.6],[4.26968,0.0737365,0.368683],[0.9,0.0061,0.0061],[0.95,0.009,0.009],[979.434,41.2628,165.051],[351.512,21.6529,108.265],[4.25,0.146,0.73]],
  [[750254,18756.3,150051],[5.12366,0.10326,0.516298],[0.95,0.0064,0.0064],[1,0.0095,0.0095],[1101.06,47.0132,188.053],[474.526,29.2301,146.15],[4.5,0.154,0.77]],
  [[1.14039e+06,28509.6,228077],[6.14845,0.144603,0.723015],[1,0.0067,0.0067],[1.05,0.01,0.01],[1237.79,53.5651,214.26],[640.589,39.4588,197.294],[4.75,0.162,0.81]],
];
export const FORGE = [2e4, 9e4, 3e5, 7e6, 1e8, 7e8, 8e9, 7e10, 5.5e11, 1.8e12, 5.4e12, 1.62e13, 4.86e13, 1.5077e14, 6.9355e14, 2.70979e15, 1.51e16, 6.63e16, 2.411e17, 9.2e17];   // gold per enhance attempt, tiers 6-25 (map)
// Special bosses: own list, fixed x1, a cooldown after each kill, gear for the special slots (map S1-S6; only S1 so far).
// S1 (map: Face Collector Bernardo): 2e13 HP, 2.25% gear drop (1 of 3), a separate 1.875% ticket for Special Q, 15 min cooldown.
export const SPECIAL = [{ name: 'Mask Collector', mob: 'orc', tint: 0xb090ff, hp: 2e13, drop: 0.0225, tk: 0.01875, skill: 'SQ', cd: 900, h: 5.4, r: 2, set: 'Hollow' }];
// Their pieces (map I031 / I032 / I039): attack 3,417 + 114 / 911 steps, and a separate x(1 + %) on skill or basic damage. Tier 101:
// 8.2T gold a try at the tier 13+ odds. The staff is for another class only, as in the map (Overmind only).
export const XPIECES = [{ name: 'Ring', slot: 'sr', icon: 'Ring', st: 'skillx' }, { name: 'Pendant', slot: 'sn', icon: 'Orb', st: 'basicx' }, { name: 'Staff', slot: 'sw', icon: 'Blade', only: 'the Overmind class' }];
// Shop swords forge too (map: XgPwedhHkz6, cost Aw8WvmYIYN): attack + tri(+) x step, + tri(+ past 10) x 8 x step; normal odds.
export const SHOP = [{ name: 'Training Sword', atk: 1, step: 1, cost: 21, price: 1 }, { name: 'Iron Sword', atk: 30, step: 3, cost: 66, price: 500 }, { name: 'Knight Blade', atk: 100, step: 7, cost: 350, price: 5000 },
  // The map's 4th shop weapon (I05T): no attack, only attack speed (% by +, map XIr4bdb0BeRu), one per hero, item level 30 at +20.
  { name: 'Twilight Edge', aspd: p => p <= 10 ? 30 + p : [65, 75, 85, 95, 105, 115, 130, 145, 160][p - 11] || 180, cost: 3000, price: 10000, one: true }];
// Each boss drops one piece of its 5-piece set (our names; the map's numbers). Piece order follows the map:
// skill + all damage, attack %, extra skill hit (20% a hit), critical (35% a hit), basic-attack damage.
export const SETS = ['Royal Jelly', 'Tidecaller', 'Molehill', 'Tyrant', 'Volt', 'Starbite', 'Eclipse', 'Transcendent Starbite', 'Transcendent Eclipse',
  'Frostfur', 'Nightmare Frostfur', 'Transcendent Frostfur', 'Wyrmfrost', 'Nightmare Wyrmfrost', 'Transcendent Wyrmfrost',
  'Thornbloom', 'Transcendent Thornbloom', 'Golemheart', 'Nightmare Golemheart', 'Transcendent Golemheart'];
export const PIECES = ['Crown', 'Ring', 'Orb', 'Blade', 'Gauntlet'];
// Talismans and insignias: a rare second boss drop from boss 8. Two of the same combine into the next +, up to +6.
export const CHARMS = [
  { name: 'Talisman', slot: 'tal', st: p => ({ rts: p + 1 }) },
  { name: 'Transcendent Talisman', slot: 'tal', st: p => ({ fds: p + 1 }) },
  { name: 'Shining Insignia', slot: 'ins', st: p => ({ atk: [5e5, 1e6, 1.5e6, 2e6, 2.5e6, 3e6, 4e6][p], all: 0.1 + 0.05 * p }) },
  { name: 'Radiant Talisman', slot: 'tal', st: p => ({ atk: [7e5, 1.4e6, 2.1e6, 2.8e6, 3.5e6, 4.2e6, 5.5e6][p], rts: 7, allx: 0.04 * (p + 1) }) },
];
export const EQ = ['n', 'n', 'n', 'n', 'n', 'n', 'tal', 'tal', 'ins', 'sw', 'sn', 'sr'], EQNAME = { tal: 'Talisman', ins: 'Insignia', sw: 'Special weapon', sn: 'Special necklace', sr: 'Special ring' }, BAG = 88;
// Hero classes: numbers and rules from the 2.70 script (deob.j: coefficient table JLbbxZqrS, dispatch zATyM0R9YD, hit handler
// TpwvqCxyPtnA, Vespera's own VSP* functions), not only its tooltips. Damage = skill level x attack x coefficient.
// Class: order: which ready cast goes first; the map's auto-skill fires one cast per basic hit. swap: the slot SW replaces (SQ always
// replaces Q; null: this class keeps everything). auto: share of the damage when a mark goes off by itself.
// Skill, procs: chance a hit, nth (every Nth hit), every (adds to every hit); cd seconds between uses (or [base, minus per level]).
// Casts (act: 1): next: lands with the next basic hit; reset: ends every other cooldown but M's; needs: only while that slot's state is on.
// Reach: area in map units (x UNIT for metres: its 500-unit monster spacing is our GRID_STEP), around the hero, or the target with at: 1;
// areaL: [base, plus per level]; line: [length, width] ahead; none = one enemy. plus: a second area hit { coef, area }; others: what the
// rest of the crowd takes instead { coef, area }; multi: [hits, seconds between, seconds before], the coefficient split over them; delay.
// States: over seconds (or [base, per level]) in which each hit adds the skill's damage, or hits: that many hits; per: only every Nth hit;
// amp: skill damage +x a level; eye: Indra's; summon: fights by itself instead { n bodies, every seconds, side }. then: a state it also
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
    ['Light Sword Mastery', 1, 1, 0, { every: 1 }],
    ['Iron Cutter', 0.03, 500, 0, { cut: 1, note: 'all damage +1% for 4s; a new proc refreshes it, no stacking' }],
    ['Overdrive', 0.02, 150, 0, { over: 4, note: 'for 4s each basic hit adds this skill damage' }],
    ['Draw Slash', 0.03, 4000], ['Phantom Sword Dance', 0.02, 12000], ['Mind Blade', 0.02, 16000], ['Storm Form', 0.012, 42000],
    ['Meteor Fall', 0.005, 2e5], ['Formless Cut', 0.005, 3.2e5], ['Heavenly Emperor Flash', 0.05, 1.1e7, 0, M]]) },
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
    act('Lantern Fire', 2, 22), act('Arctic Fist', 14, 880, 1870, { multi: [14, 0.5, 0] }), act('Thunder Calling', 14, 2940, 1870), act('Astral Storm', 20, 5880, 1870, { multi: [14, 0.2, 0.5] }),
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
    act('Khai', 20, 2, 0, { over: 12 }), act('Doppelganger', 60, 1300, 0, { over: 50, summon: { n: 2, every: 1.5 }, note: 'two clones fight beside you, one hit each every 1.5s' }), act("Lion's Roar", 20, 4700, 800),
    act('Energy Field', 25, 12000, 1000), act('Lightning Dragon', 60, 1350, 0, { over: 40 }), act('Nen Flower', 40, 52000, 1500), act('Radiant Nen', 60, 1e5, 1500),
    act('Nen Shot', 8, 39000, 0, { line: [1440, 600] }), act("Grand Lion's Roar", 20, 72000, 1500), act('Nen Convergence: Creation', 300, 3.3e6, 1500)]) },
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
    wheel('Anti-Gravity Device', 45, [382255, 1500], [20000, 1500], [3200, 1000], { reset: 1 }),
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
    act('Summon Nicholas', 60, 135, 0, { over: 1e9, summon: { n: 1, every: 0.55, side: { chance: 0.2, coef: 1800, area: 800 } }, note: 'Nicholas stays and hits every 0.55s, with a 20% chance of 1,800x around him' }),
    act('Black Energy Wave', [25, 1], 10000, 1200, { at: 1, needs: 'E', note: 'needs Nicholas' }), act('Summon Vallacre the Slaughterer', 35, 720, 0, { over: 40 }),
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
  vespera: { name: 'Vespera', tint: 0xd090c0, about: 'poison, bleed and corruption eat at everyone she marks', swap: null, skills: sk(SLOTS, [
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
// Permanent attack (map: nP5rPErDigS, NqEKegh6JX6, KzNXWHld2cz, FRBEXFRSDlq, Cd4gBasDzbup): from field 11 each kill has a 2.5%
// chance to add a fixed amount for that field, x40 / x30 while below the previous area's cap; none once the area's cap is reached.
export const PERM = { 11: 1, 12: 5, 13: 20, 14: 50, 15: 2, 16: 10, 17: 40, 18: 200, 19: 6, 20: 30, 21: 60, 22: 120, 23: 600 };
export const permCap = f => f >= 19 ? 2.6e6 : f >= 15 ? 6e5 : f >= 11 ? 1.2e5 : 0;
// --- field bosses: one per field, 10x the field's monster HP, back 150 s after it falls (map timer COwEnzWzQC)
export const FB_RESPAWN = 150;
export const MOBNAME = { slime: 'Slime', snake: 'Striped Snake', elemWater: 'Water Elemental', elemEarth: 'Earth Elemental', elemFire: 'Fire Elemental', elemSpark: 'Lightning Elemental', elemVoid: 'Void Elemental' };

// Derived facts, so the rest of the code never recomputes them from an index.
ZONES.forEach((z, i) => Object.assign(z, { i, f: i + 1, inArea: ZONES.filter(y => y.area === z.area).indexOf(z), slots: slots(i), perm: PERM[i + 1] || 0, cap: permCap(i + 1),
  fbGold: z.roll * (i < 18 ? 20 : 10) }));   // field boss: the roll x20 (x10 from field 19), map f6Kge0mna
// Each boss's loot as data. Boss n's ticket (with its main drop) teaches slot n: 1 Q (a raise only), 2 W ... 7-9 D (map: tickets stop after boss 9).
BOSSES.forEach((B, i) => Object.assign(B, { id: i, set: SETS[i], pieces: 5, item: p => `b${i + 1}.${p}`, ticket: i < 9 ? SKILLS[Math.min(i, 6)].id : null, charm: CHARM[i] || null }));
SPECIAL.forEach((S, i) => Object.assign(S, { id: 100 + i, pieces: 3, item: p => `x${i + 1}.${p}`, ticket: S.skill, charm: null }));
// Talisman groups: R/T/SQ and F/D/SW skill levels.
for (const C of Object.values(CLASSES)) C.skills.forEach(s => { s.group = /^(R|T|SQ)$/.test(s.id) ? 'rts' : /^(F|D|SW)$/.test(s.id) ? 'fds' : null; });
