// The game's 13-slot gear. The rules are in GEAR-RULES.md. Pure data and rules: no DOM, no Three.js.
// The old game (?old) never turns `on`, and then nothing here has any effect.
import { BOSSES, CHARMS, EQ, EQNAME, MOBNAME, SHOP, SPECIAL, SP, TRY, AREAS, ZONES } from './data.js';
import { crown } from './slimes.js';
export let on = false;
// key: the stat it gives; [a, z]: its size in percent at the first tier and at the last; share: its part of a tier's Attack; extra: from special bosses.
// Saved items and save.eq hold a slot's place in this list: add new slots at the end and never reorder, or players' gear turns into other pieces.
export const SLOTS = [
  { id: 'weapon', name: 'Weapon', key: 'atkpct', size: [10, 200], share: 0.2, icon: 'blade' }, { id: 'sub', name: 'Sub weapon', key: 'sub', size: [10, 200], share: 0.1, icon: 'subweapon' },
  { id: 'head', name: 'Head', key: 'again', size: [5, 100], icon: 'crown' }, { id: 'shoulder', name: 'Shoulder', key: 'critc', size: [10, 200], icon: 'shoulder' },
  { id: 'top', name: 'Top', key: 'bossd', size: [10, 200], icon: 'top' }, { id: 'bottom', name: 'Bottom', key: 'mobd', size: [10, 200], icon: 'bottom' },
  { id: 'belt', name: 'Belt', key: 'goldx', size: [5, 100], icon: 'belt' }, { id: 'shoes', name: 'Shoes', key: 'haste', size: [10, 300], icon: 'shoes' },
  { id: 'ring', name: 'Ring', key: 'critd', size: [10, 100], extra: 1, icon: 'ring' }, { id: 'necklace', name: 'Necklace', key: 'often', size: [5, 50], extra: 1, icon: 'necklace' },
  { id: 'bracelet', name: 'Bracelet', key: 'cls', size: [5, 50], extra: 1, icon: 'bracelet' }, { id: 'earrings', name: 'Earrings', key: 'luck', size: [5, 50], extra: 1, icon: 'earrings' },
  { id: 'aura', name: 'Aura', key: 'aura', icon: 'aura' }];
const at = id => SLOTS.findIndex(s => s.id === id), SHARE = 0.7 / 6, ACC = 0.02;   // the six other normal pieces share the rest; an accessory gives a little Attack on top
export const NORMAL = SLOTS.map((S, i) => S.icon !== 'aura' && !S.extra ? i : -1).filter(i => i >= 0);   // the 8 pieces every ordinary boss can drop, of its own tier
const EXTRA = ['necklace', 'ring', 'bracelet', 'earrings'].map(at);   // special bosses take turns
const PACE = 2, RARE = 0.017, AURA = [0.05, 0.06, 0.07, 0.08, 0.09];   // AURA: the Extreme court, jester to king; later Extreme bosses are to reach 20%
export const BASE = 5, GATE = 12, TRADE = 3, REST = 300;
// Attack of the 8 normal pieces together, at bosses 0 (nothing yet), 5, 10 ... 195. Made by tools/gear13-tune.mjs: the hero then hits as hard as the old game's.
export const ATK = /*ATK*/[20000, 115500, 373500, 951000, 2153000, 4608000, 9762000, 18820000, 37820000, 76620000, 140300000, 290400000, 589500000, 1097000000, 2230000000, 4522000000, 8371000000, 12380000000, 25830000000, 49420000000, 98160000000, 180000000000, 351600000000, 718000000000, 1358000000000, 2664000000000, 5206000000000, 10150000000000, 19600000000000, 38440000000000, 77030000000000, 157100000000000, 310900000000000, 603300000000000, 1251000000000000, 2460000000000000, 4973000000000000, 10140000000000000, 21170000000000000, 44060000000000000]/*ATK*/;
const total = t => { t -= 0.2; const i = Math.max(0, Math.min(ATK.length - 2, Math.floor(t))); return ATK[i] * (ATK[i + 1] / ATK[i]) ** (t - i); };   // 0.2: measured with pieces two tiers old
// Items: 'n<tier>.<slot>' a piece of that boss, 1 to 195 (an accessory: 'n<which special boss>.<slot>'), 'a<1-5>' an Aura; p is its +. Five tiers are worth +16.
export const parse = it => { if (it?.k[0] === 'a') return { slot: at('aura'), n: +it.k.slice(1) }; if (it?.k[0] !== 'n') return null; const [num, slot] = it.k.slice(1).split('.').map(Number); return { slot, tier: SLOTS[slot].extra ? 5 * num : num }; };
const COURT = ['Jester', 'Royal Guard', 'Advisor', 'Queen', 'King'];
export function info(it) {   // same shape as rules.js info()
  const { tier, slot, n } = parse(it), S = SLOTS[slot];
  if (n) return { name: `Extreme ${COURT[n - 1]} Aura`, slot: 'aura', kind: 'aura', icon: 'aura', st: { aura: AURA[n - 1] } };
  const t = (S.extra ? tier / 5 - 1 : (tier - 1) / 5) + it.p / 16, [a, z] = S.size;   // t: 0 to 39.8, five bosses to one
  return { name: `Tier ${tier} ${S.name}${it.p ? ' +' + it.p : ''}`, slot: S.id, kind: S.extra ? 'special' : 'boss', icon: S.icon, boss: S.extra ? 0 : tier, tier, cost: BOSSES[tier - 1].cost, odds: TRY[tier - 1],
    st: { atk: total(t) * (S.extra ? ACC : S.share || SHARE), [S.key]: (a + (z - a) * Math.sqrt(t / 39.8)) / 100 } };
}
export const level = it => { const q = parse(it); return !q || q.n || SLOTS[q.slot].extra ? 0 : q.tier * BASE + it.p; };
export const itemLevel = save => save.eq.reduce((s, it) => s + level(it), 0);
// Boss b (from 0) asks for what about PACE drops from every boss before it give on average, forged to +12. Each drop lands in any of the 8 slots, so older pieces stay on.
const KEEP = (7 / 8) ** PACE;   // the chance that a slot gets nothing from one boss
export const need = b => { let x = 0; for (let j = 0; j < b; j++) x += KEEP ** j * (1 - KEEP) * ((b - j) * BASE + GATE); return Math.round(8 * x); };
// What the worn pieces add up to. The Aura raises the Attack and the bonus of the other twelve, not the talisman and the insignia.
export function sum(save, infoOf, g, MUL, SET) {   // MUL, SET: how rules.js gear() combines two items with the same stat
  const aura = save.eq.reduce((x, it) => Math.max(x, it?.k[0] === 'a' ? AURA[+it.k.slice(1) - 1] : 0), 0);
  Object.assign(g, { sub: 0, again: 0, critc: 0, bossd: 0, mobd: 0, goldx: 0, haste: 0, critd: 0, often: 0, cls: 0, luck: 0, aura });
  for (const it of save.eq) if (it && it.k[0] !== 'a') { const x = it.k[0] === 'n' || it.k[0] === 's' ? 1 + aura : 1; for (const [k, v] of Object.entries(infoOf(it).st)) g[k] = MUL[k] ? (1 + g[k]) * (1 + v * x) - 1 : SET[k] ? v : (g[k] || 0) + v * x; }
  g.cut = g.sub * (1 + g.cls);   // the free cut's share of the damage since the last one
  return g;
}
// --- drops: gear, ticket and talisman are three rolls; Earrings raise them all
export const has = (save, k) => [...save.eq, ...save.bag].some(it => it?.k === k);
export const keysOf = B => B.id >= SP ? B.aura13 ? ['a' + B.aura13] : [`n${B.set13}.${EXTRA[(B.set13 - 1) % 4]}`] : NORMAL.map(s => `n${B.id + 1}.${s}`);
const slotFor = k => EQ.indexOf(info({ k, p: 0 }).slot);
function room(save) {   // a free bag cell; in a full bag the oldest unlocked piece that a newer one has replaced makes way
  const free = save.bag.indexOf(null); if (free >= 0) return free;
  let best = -1, low = 1e9; save.bag.forEach((it, i) => { const q = parse(it); if (!q?.tier || it.l || SLOTS[q.slot].extra) return; const w = parse(save.eq[q.slot]); if (w?.tier > q.tier && q.tier < low) { low = q.tier; best = i; } });
  return best;
}
function take(save, k) {   // a new piece: straight on when it can only help, else into the bag; an Aura never goes into the bag
  const it = { k, p: 0 }, i = slotFor(k), was = save.eq[i], q = parse(it), w = parse(was);
  if (q.n) { if (was && w.n >= q.n) return 'The one you wear is as strong'; save.eq[i] = it; return 'Worn at once'; }
  if (!was) { save.eq[i] = it; return 'Worn at once'; }
  const j = room(save); if (j < 0) return null;
  if (was.k[0] === 's' && info(it).st.atk >= swordAtk(was)) { save.bag[j] = was; save.eq[i] = it; return 'Worn at once'; }
  save.bag[j] = it; return 'In your bag';
}
let swordAtk = () => 0; export const setSword = f => { swordAtk = f; };
export const missing = (save, B) => B.id < SP ? keysOf(B).filter(k => !has(save, k)) : [];   // what duplicates can buy: any piece of this boss you don't have
export const canTrade = (save, B) => (save.dup[B.id] || 0) >= TRADE && missing(save, B).length > 0;
export function trade(save, B, k = missing(save, B)[0]) {   // returns [name, where it went] or null
  if (!canTrade(save, B) || !missing(save, B).includes(k)) return null; const w = take(save, k); if (!w) return null;
  save.dup[B.id] -= TRADE; return [info({ k, p: 0 }).name, w];
}
export function roll(save, B, g, rand, learn, charm) {   // one boss kill: a list of drops, like bossRoll(). learn() pays a ticket, charm(k) a talisman
  const got = [], x = 1 + g.luck, id = B.id; if (id < SP) save.beat = Math.max(save.beat || 0, id + 1); else { const i = id - SP; if (B.cd) { save.spT[i] = B.cd; save.farm[i] ??= 1; } }   // a special boss you have beaten once is visited again when it has rested
  if (rand() < B.drop * x || B.limit && (save.streak[id] || 0) + 1 >= B.limit) {
    save.streak[id] = 0; const keys = keysOf(B), k = keys[Math.floor(rand() * keys.length)], name = info({ k, p: 0 }).name, dupe = has(save, k) || k[0] === 'a' && +(save.eq[slotFor(k)]?.k.slice(1) || 0) >= +k.slice(1), w = dupe ? null : take(save, k);
    if (w) got.push([name + '!', w, name]);
    else if (keys.length > 1) { save.dup[id] = (save.dup[id] || 0) + 1; got.push([dupe ? `Another ${name}` : name, !dupe ? 'Your bag is full, kept as a duplicate' : missing(save, B).length ? `${B.name}: ${Math.min(TRADE, save.dup[id])} of ${TRADE} for a missing piece` : 'You have them all', 'Duplicate ' + name]); }
    else got.push(dupe ? [`Another ${name}`, 'You already have it', 'Duplicate ' + name] : [name, 'Your bag is full, it was lost', name + ' (bag full, lost)']);
  } else save.streak[id] = (save.streak[id] || 0) + 1;
  if (B.ticket && rand() < B.tk * x) got.push(['Skill ticket!', learn()]);
  if (B.charm && rand() < B.charm[1] * x) got.push(charm('c' + B.charm[0]));
  return got;
}
export const odds = (B, g) => { const p = v => Math.min(1, v * (1 + g.luck)); return { gear: p(B.drop), ticket: B.ticket ? p(B.tk) : 0, charm: B.charm ? p(B.charm[1]) : 0 }; };   // the chances roll() uses, for the windows
export const back = (save, rest = save.spT) => SPECIAL.findIndex((S, i) => S.cd && save.farm[i] && !(rest[i] > 0) && S.need <= (save.beat || 0));   // a rested special boss to go back to, or -1
// --- turning it on: rewrites the lists in place, before the game reads them
export function start() {
  on = true; EQ.splice(0, EQ.length, ...SLOTS.map(s => s.id), 'tal', 'ins'); for (const s of SLOTS) EQNAME[s.id] = s.name;
  crown({ ZONES, BOSSES, AREAS, MOBNAME });
  const specials = SPECIAL.slice(), tk = s => s < 8 ? null : s < 10 ? 'SQ' : s < 17 ? 'SW' : s === 17 ? 'M' : null;   // the rare skills come about where they do now
  for (const B of BOSSES) { if (B.ticket) B.tk = B.drop; B.drop /= 2; B.limit *= 2; B.need = need(B.id); }
  specials.forEach((S, i) => { const s = i + 1; Object.assign(S, { set13: s, need: 5 * s, hp: BOSSES[5 * s - 1].hp * 2.2, drop: RARE, cd: REST, ticket: tk(s), tk: 0.02, cost: BOSSES[5 * s - 1].cost, set: 'Special ' + s }); });   // 2.2: as the map's own first special bosses
  COURT.forEach((n, i) => { const B = BOSSES[i]; SPECIAL.push({ id: SP + SPECIAL.length, name: `Extreme ${B.name}`, set: `Extreme ${n}`, mob: B.mob, bubbles: B.bubbles, h: B.h * 1.15, r: B.r, ver: 0, aura: [0xff5a8a, 0x5aa0ff, 0xb070ff, 0xff8ad8, 0xffc040][i], aura13: i + 1, need: 5, hp: BOSSES[i + 5].hp, drop: 0.02, cd: 0, tk: 0, ticket: null, charm: null, pieces: 1 }); });
  SHOP.length = 3; for (const d of SHOP) { d.atk *= 6; d.step *= 6; d.cost *= 6; d.price *= 6; }   // one sword does what six did
}
export function bring(old) {   // an Omniblade from the old game, already through upgradeSave: progress stays, the six old pieces become eight of the same bosses' tiers. The old save itself is not touched.
  const s = structuredClone(old), worn = s.eq.filter(it => it?.k[0] === 'b').map(it => ({ tier: +it.k.slice(1).split('.')[0], p: Math.min(20, it.p) })).sort((a, b) => b.tier - a.tier || b.p - a.p);
  const all = [...s.eq, ...s.bag].filter(Boolean), sword = all.filter(it => /^s[0-2]$/.test(it.k)).sort((a, b) => b.k.localeCompare(a.k) || b.p - a.p)[0], eq = Array(EQ.length).fill(null);
  NORMAL.slice(0, Math.round(worn.length * 8 / 6)).forEach((slot, i) => { const w = worn[i % worn.length]; eq[slot] = { k: `n${w.tier}.${slot}`, p: w.p }; });
  eq[0] ||= sword ? { k: sword.k, p: sword.p } : { k: 's0', p: 0 };
  const charms = all.filter(it => it.k[0] === 'c').sort((a, b) => b.p - a.p); for (const slot of ['tal', 'ins']) { const i = charms.findIndex(it => CHARMS[+it.k.slice(1)].slot === slot); if (i >= 0) eq[EQ.indexOf(slot)] = charms.splice(i, 1)[0]; }
  Object.assign(s, { eq, bag: charms, streak: [], spT: [], btimes: [], boss: 0, lastBoss: 0, dup: {}, farm: {}, tiers: 1, away: null }); return s;
}
export const further = (a, b) => (a.beat || 0) - (b.beat || 0) || (a.lvl || 0) - (b.lvl || 0);   // above 0: a is further in the game
export function ready(save) {   // what this game adds to a save
  delete save.noGear;   // the old game's switch for gear drops; there is none here
  save.dup ||= {}; save.farm ||= {}; save.cut ||= { n: 0, pool: 0, due: false };
  if (!save.tiers) {   // a save from when five bosses shared a set
    const from = [4, 3, 2, 2, 1, 1, 0, 0]; for (const it of [...save.eq, ...save.bag]) if (it?.k[0] === 'n') { const [n, slot] = it.k.slice(1).split('.').map(Number); if (slot < 8) it.k = `n${5 * (n - 1) + 1 + from[slot]}.${slot}`; }
    save.dup = {}; save.tiers = 1;
  }
  return save;
}
