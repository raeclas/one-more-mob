// The gear trial's Omniblade fight, one strike at a time, for both the live game and the time-away replay (GEAR-RULES.md).
// He has no area skills, casts or summons, so a hit can be rolled exactly. rules.js imports this file: use what is imported only inside functions.
import { attack, usable, lvOf, interval, walk } from './rules.js';
import { SKILLS } from './data.js';

// Game times (seconds): when Eclipse Finisher is ready again, when Triple Slash's and X Slash's states end.
export const newFight = () => ({ ready: 0, triple: 0, cutT: 0, frac: 0 });
const some = (x, rand) => { const n = Math.floor(x); return n + (rand() < x - n ? 1 : 0); };   // the whole part for sure, the rest by chance
export const strikes = (g, rand) => some(Math.max(1, (1 + (g.haste || 0)) / 2), rand);   // 5 x (1 + haste) a second, shown up to 10, the rest as extra strikes
const cooldown = (s, g) => s.cd / ((1 + (g.often || 0)) * (1 + (g.haste || 0)));

// What the learned skills do, kept per gear object: gear() makes a new one whenever skills or worn items change.
const kits = new WeakMap();
function kit(g) {
  let K = kits.get(g); if (K) return K;
  const list = SKILLS.filter(usable).map(s => ({ s, id: s.id, c: s.coef * lvOf(s, g) }));
  const cuts = list.filter(o => !o.s.every && !o.s.over && !o.s.cd);
  K = { every: list.filter(o => o.s.every), over: list.filter(o => o.s.over), rolls: list.filter(o => !o.s.every), best: cuts.reduce((b, o) => !b || o.c > b.c ? o : b, null) };
  kits.set(g, K); return K;
}
// One strike at `now`: pushes { id, d, crits, copy, free } into out. bank: what dealt() adds to the free cut's total.
export function hit(F, cut, g, now, isBoss, rand, out) {
  const K = kit(g), bank = g.cut > 0;
  if (!bank) { cut.n = cut.pool = 0; cut.due = false; }   // no Sub weapon: nothing is counted
  else if (cut.due && K.best) { out.push({ id: K.best.id, d: g.cut * cut.pool, crits: 0, copy: false, free: true, bank: false }); cut.due = false; cut.pool = 0; }
  const base = attack(g) * ((1 + (g.all || 0)) * (1 + (g.allx || 0)) + (F.cutT > now ? 0.01 : 0)) * (1 + ((isBoss ? g.bossd : g.mobd) || 0));
  const skill = base * (1 + (g.skill || 0)) * (1 + (g.skillx || 0));
  const roll = (id, d) => { const n = some(g.critc || 0, rand), e = { id, d: d * (1 + n * (1 + (g.critd || 0))), crits: n, copy: false, free: false, bank }; out.push(e); return e; };
  const cast = (id, coef) => { const e = roll(id, coef * skill); for (let n = some(g.again || 0, rand); n > 0; n--) out.push({ ...e, copy: true }); };   // a copy is the finished number and starts nothing
  const state = F.triple > now;   // as it was before this strike's rolls
  roll('hit', base);
  for (const o of K.every) cast(o.id, o.c);
  if (state) for (const o of K.over) cast(o.id, o.c);
  for (const { s, id, c } of K.rolls) {
    if (s.cd ? now < F.ready || rand() >= s.chance : rand() >= s.chance * (1 + (g.often || 0))) continue;   // a cooldown is shortened, its chance stays
    if (s.cd) F.ready = now + cooldown(s, g);
    else if (bank && ++cut.n >= 10) { cut.n -= 10; cut.due = true; }
    if (s.over) F.triple = now + s.over;   // the proc itself deals nothing
    else { if (s.cut) F.cutT = now + 4; cast(id, c); }
  }
  return out;
}
// Damage really done by an event to a foe with `left` health; only that counts towards the free cut.
export function dealt(cut, e, left) { const d = Math.max(0, Math.min(e.d, left)); if (e.bank) cut.pool += d; return d; }
// One long fight against a boss that never falls: damage a second, and each skill's part of it. The Bonus Slash counts for the skill it uses.
export function tally(g, rand, sec = 6000) {
  const F = newFight(), cut = { n: 0, pool: 0, due: false }, out = [], share = {}, iv = interval(); let sum = 0;
  for (let t = 0; t < sec; t += iv) for (let k = strikes(g, rand); k > 0; k--) { out.length = 0; hit(F, cut, g, t, true, rand, out); for (const e of out) { const d = dealt(cut, e, Infinity); share[e.id] = (share[e.id] || 0) + d; sum += d; } }
  for (const id in share) share[id] /= sum;
  return { dps: sum / sec, share };
}
// The time-away replay: same targeting and walking as rules.js brawl(), every hit rolled. fell() pays for a kill and may change the save.
export function brawl13(foes, h, sec, fell, rand, cut = { n: 0, pool: 0, due: false }, gearNow) {
  const F = newFight(), out = [], far = m => Math.hypot(m.x - h.x, m.z - h.z);
  let g = gearNow(), t = 0, tg = null, hitT = 0;
  const M = SKILLS.find(s => s.cd); if (M) F.ready = rand() * cooldown(M, g);   // already mid-cooldown
  for (;;) {
    const fb = foes.find(m => m.fb && m.back <= t);
    if (!tg || fb && tg !== fb) {
      tg = fb || null; if (!tg) for (const m of foes) if (m.back <= t && (!tg || far(m) < far(tg))) tg = m;
      if (!tg) { t = Math.min(...foes.map(m => m.back)); if (t > sec) break; continue; }
      const d = far(tg);
      if (d > tg.r) { t += (d - tg.r) / walk(); h.x = tg.x + (h.x - tg.x) / d * tg.r; h.z = tg.z + (h.z - tg.z) / d * tg.r; }
      hitT = Math.max(hitT, t);
    }
    if (hitT > sec) break;
    const iv = interval();
    for (let k = strikes(g, rand); k > 0 && tg.hp > 0; k--) {   // strikes after the kill are not rolled, so a due free cut is not thrown at a corpse
      out.length = 0; hit(F, cut, g, hitT, !!tg.big, rand, out);
      for (const e of out) { if (tg.hp <= 0) break; tg.hp -= dealt(cut, e, tg.hp); }
    }
    t = hitT; hitT += iv;
    if (tg.hp <= 0) { fell(tg, t); g = gearNow(); tg = null; t += Math.min(0.3, iv * 0.6); }   // the swing holds the hero in place
  }
}
