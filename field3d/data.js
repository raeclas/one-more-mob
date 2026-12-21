// One More Mob (field3d): the map's numbers. Pure data, no DOM, no Three.js: the game and tools/check-rules.mjs both import it.
export const W = 56, H = 42, C = { x: W / 2, z: H / 2 };
// Field layout (map KZDn5N56dW8m): one monster every 500 units across the field's rect, standing still; each comes back at its own
// spot 3 s after it dies; one field boss in the centre. Rect sizes give 7x4 (fields 1-6), 8x4 (7-9), 8x5 (10), 6x6 (11-23).
export const GRID_STEP = 6.5, gridOf = i => i < 6 ? [7, 4] : i < 9 ? [8, 4] : i < 10 ? [8, 5] : [6, 6];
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
// Omniblade (the map's Sword God): every skill is a passive that rolls on each basic hit. Damage = skill level x attack x coefficient.
// A new hero knows only Q. Boss n's ticket (comes with its main drop) is for slot n: boss 1 Q (a raise only), boss 2 W, boss 3 E,
// boss 4 R, 5 T, 6 F, 7-9 D. SQ comes from the Mask Collector (special boss 1); SW and M from special bosses not built yet.
// The first ticket learns the skill at level 1; each later copy has a 5% chance to raise it, up to level 7.
export const SKILLS = [
  { id: 'Q', name: 'Light Sword Mastery', chance: 1, coef: 1 },
  { id: 'W', name: 'Iron Cutter', chance: 0.03, coef: 500, note: 'all damage +1% for 4s; a new proc refreshes it, no stacking' },
  { id: 'E', name: 'Overdrive', chance: 0.02, coef: 150, note: 'for 4s each basic hit adds this skill damage' },
  { id: 'R', name: 'Draw Slash', chance: 0.03, coef: 4000 },
  { id: 'T', name: 'Phantom Sword Dance', chance: 0.02, coef: 12000 },
  { id: 'F', name: 'Mind Blade', chance: 0.02, coef: 16000 },
  { id: 'D', name: 'Storm Form', chance: 0.012, coef: 42000 },
  { id: 'SQ', name: 'Meteor Fall', chance: 0.005, coef: 2e5 },
  { id: 'SW', name: 'Formless Cut', chance: 0.005, coef: 3.2e5 },
  { id: 'M', name: 'Heavenly Emperor Flash', chance: 0.05, coef: 1.1e7, cd: 300 },
];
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
SKILLS.forEach(s => { s.group = /^(R|T|SQ)$/.test(s.id) ? 'rts' : /^(F|D|SW)$/.test(s.id) ? 'fds' : null; });
