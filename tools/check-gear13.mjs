// Checks the 13-slot gear trial (GEAR-RULES.md, field3d/gear13.js, field3d/omni13.js). Run: node tools/check-gear13.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as N from '../field3d/gear13.js';
import * as D from '../field3d/data.js';
import * as R from '../field3d/rules.js';
import * as O from '../field3d/omni13.js';
N.start();

const seeded = (a = 7) => () => { a |= 0; a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
Math.random = seeded(1);   // tickets learn with it
const t0 = Date.now(), at = id => N.SLOTS.findIndex(s => s.id === id);
const wear = (ids, set = 39) => { const eq = Array(15).fill(null); for (const id of ids) eq[at(id)] = { k: `n${at(id) < 8 && set > 1 ? 5 * set : set}.${at(id)}`, p: 16 }; return eq; };   // set: which five bosses
const use = (o = {}) => { const s = { tiers: 1, cls: 'omni', lvl: 1, xp: 0, gold: 0, perm: 0, skills: { Q: 3, W: 3, E: 3, R: 3 }, eq: Array(15).fill(null), bag: Array(88).fill(null), streak: [], boss: 0, beat: 0, lastBoss: 0, fbT: {}, spT: D.SPECIAL.map(() => 0), ...o }; R.useSave(s); return s; };

// a. gates: one more boss always asks more, and two fully forged pieces of boss 1 are enough for boss 2
for (let b = 1; b < 195; b++) assert.ok(N.need(b) > N.need(b - 1), `gate ${b + 1}`);
assert.ok(N.need(1) <= 2 * (N.BASE + 12) && N.need(1) > N.BASE + 20); assert.ok(N.need(194) < 8 * (194 * N.BASE + 12));
assert.equal(D.EQ.length, 15); use(); assert.equal(R.bestBoss(), 0);
console.log('a ok: 15 slots, gates for boss 2, 3, 4, 5, 6, 11, 195:', [1, 2, 3, 4, 5, 10, 194].map(N.need).join(' '));

// b. five tiers are worth +16, Attack rises with every tier and every +
for (let i = 0; i < 8; i++) for (let tier = 1; tier <= 195; tier++) {
  const info = (p, t = tier) => N.info({ k: `n${t}.${i}`, p }).st, near = (a, b) => Object.keys(a).every(k => Math.abs(a[k] / b[k] - 1) < 1e-9);
  if (tier <= 190) assert.ok(near(info(0, tier + 5), info(16)), `slot ${i} tier ${tier}`); if (tier < 195) assert.ok(info(0, tier + 1).atk > info(0).atk);
  for (let p = 1; p <= 20; p++) assert.ok(info(p).atk > info(p - 1).atk, `attack slot ${i} tier ${tier} +${p}`);
}
console.log('b ok: five tiers = +16, Attack rises with every tier and every +');

// c. drops and trading
{ const s = use(), rand = seeded(5); let gear = 0, tk = 0, both = 0; const n = 60000;
  for (let i = 0; i < n; i++) { const got = R.bossRoll(rand), a = got.some(x => /Tier 1 /.test(x[0])), b = got.some(x => x[0] === 'Skill ticket!'); gear += a; tk += b; both += a && b; }
  assert.ok(Math.abs(gear / n / 0.02 - 1) < 0.1, `gear ${gear / n}`); assert.ok(Math.abs(tk / n / 0.04 - 1) < 0.07, `tickets ${tk / n}`); assert.ok(Math.abs(both / n / 0.0008 - 1) < 0.4, `both ${both}`);
  const owned = [...s.eq, ...s.bag].filter(Boolean).map(it => it.k).sort();
  assert.deepEqual(owned, [0, 1, 2, 3, 4, 5, 6, 7].map(i => `n1.${i}`)); assert.equal(s.dup[0], gear - 8);
  console.log(`c drops: gear ${(gear / n * 100).toFixed(2)}%, ticket ${(tk / n * 100).toFixed(2)}%, both ${both} times; ${s.dup[0]} duplicates kept as a count`); }
{ const s = use({ eq: wear(['shoes'], 1) }), B = D.BOSSES[0], belt = `n1.${at('belt')}`;
  s.dup[0] = 2; assert.equal(N.trade(s, B, belt), null); s.dup[0] = 5; assert.equal(N.trade(s, B, `n1.${at('shoes')}`), null, 'already have it'); assert.equal(N.trade(s, B, `n2.${at('belt')}`), null, 'another boss');
  assert.match(N.trade(s, B, belt)[0], /Belt/); assert.equal(s.dup[0], 2); assert.equal(s.eq[at('belt')].k, belt);
}
{ const s = use({ eq: wear(N.SLOTS.slice(0, 8).map(x => x.id), 1) }); s.dup[0] = 9; assert.equal(N.trade(s, D.BOSSES[0]), null, 'all owned: nothing to buy'); }
{ const s = use({ eq: wear(['weapon'], 4), bag: Array.from({ length: 88 }, (_, i) => ({ k: `n${i % 9 + 1}.0`, p: 0, ...(i % 9 ? {} : { l: 1 }) })), boss: 20 }); R.bossRoll(() => 0);
  assert.ok(s.bag.some(x => x.k === 'n21.0')); assert.equal(s.bag.filter(x => x.k === 'n1.0').length, 10, 'locked ones stay'); assert.equal(s.bag.filter(x => x.k === 'n2.0').length, 9, 'the oldest replaced piece made way'); }
{ const it = (k, p) => ({ k, p }), old = { v: 3, cls: 'omni', lvl: 900, gold: 5, perm: 7, beat: 6, skills: { Q: 2 }, boss: 6, lastBoss: 6, streak: [1], spT: [9], away: null, eq: [it('b6.0', 15), it('b6.1', 14), it('b5.2', 16), it('b6.3', 12), it('b5.4', 20), it('b4.0', 16), it('c0', 2), ...Array(10).fill(null)], bag: [it('c2', 1), it('s2', 9), it('b1.1', 3), it('x1.0', 0)] }, was = JSON.stringify(old), n = N.bring(old), u = use(n);
  assert.equal(JSON.stringify(old), was, 'the old save is not touched'); assert.deepEqual([n.lvl, n.gold, n.perm, n.beat, n.skills.Q], [900, 5, 7, 6, 2]);
  assert.ok(n.eq.slice(0, 8).every((x, i) => x.k.endsWith('.' + i))); assert.deepEqual([n.eq[13].k, n.eq[14].k], ['c0', 'c2']); assert.ok(R.bestBoss() >= 6, `stays at boss 7: ${R.bestBoss()}`);
  const low = N.bring({ ...old, beat: 0, eq: [it('s1', 5), ...Array(16).fill(null)], bag: [] }); assert.deepEqual(low.eq.filter(Boolean), [it('s1', 5)]); }
{ const old = { cls: 'omni', eq: [{ k: 'n2.0', p: 3 }, ...Array(14).fill(null)], bag: [{ k: 'n1.7', p: 1 }, { k: 'n2.8', p: 0 }], dup: { 0: 2 } }; N.ready(old); N.ready(old);
  assert.deepEqual([old.eq[0].k, old.bag[0].k, old.bag[1].k, old.dup[0]], ['n10.0', 'n1.7', 'n2.8', undefined], 'a save from the first trial keeps its gear'); }
{ const s = use(), slot = at('aura'), court = D.SPECIAL.filter(B => B.aura13), drop = i => { s.boss = court[i].id; return R.bossRoll(() => 0); };
  drop(2); assert.equal(s.eq[slot].k, 'a3'); drop(0); assert.equal(s.eq[slot].k, 'a3'); drop(4); assert.equal(s.eq[slot].k, 'a5'); assert.ok(s.bag.every(x => !x), 'an Aura never goes into the bag'); }
{ const full = () => Array.from({ length: 88 }, () => ({ k: 's0', p: 0 })), b = D.BOSSES.findIndex(B => B.charm);
  const s = use({ bag: full(), boss: b }), got = R.bossRoll(() => 0), tal = got.at(-1);
  assert.match(tal[1], /lost/, 'a talisman lost to a full bag says so'); assert.ok(s.bag.every(x => x.k === 's0'));
  const says = id => { const s = use({ eq: wear(N.SLOTS.slice(0, 12).map(x => x.id), 1), bag: full(), boss: id }), g = R.bossRoll(() => 0)[0]; return `"${g[0]} ${g[1]}" (dup count ${s.dup[id] || 0})`; };
  console.log(`c full bag: talisman -> "${tal[0]} ${tal[1]}"; new gear over a worn piece -> ${says(10)}`); }
console.log('c ok: trading, full bag, old saves, Aura');

// hit() itself
{ const s = use({ eq: wear(['shoulder', 'head']) }), g = R.gear(), cut = { n: 7, pool: 5, due: true }, out = O.hit(O.newFight(), cut, g, 0, true, seeded(2), []);
  assert.ok(g.cut === 0 && !out.some(e => e.free) && cut.n === 0 && cut.pool === 0, 'no Sub weapon: no free cut, nothing counted');
  for (const e of out) assert.equal(O.dealt(cut, e, 1e99) > 0, true); assert.equal(cut.pool, 0);
  s.eq = wear(['sub', 'shoulder', 'head']); const g2 = R.gear(), c2 = { n: 0, pool: 1000, due: true }, o2 = O.hit(O.newFight(), c2, g2, 0, true, seeded(2), []);
  assert.deepEqual([o2[0].id, o2[0].free, o2[0].crits, o2[0].copy, o2[0].d, o2.filter(e => e.free).length], ['R', true, 0, false, g2.cut * 1000, 1]); assert.equal(c2.due, false); assert.equal(c2.pool, 0);
  assert.equal(O.dealt(c2, o2[0], 1e99), o2[0].d); assert.equal(c2.pool, 0, 'the free cut does not feed the next'); assert.equal(O.dealt(c2, o2[1], 3), 3); assert.equal(c2.pool, 3);
  for (const haste of [0, 1, 1.5, 3]) { const r = seeded(4); let n = 0; for (let i = 0; i < 20000; i++) n += O.strikes({ haste }, r); assert.ok(Math.abs(n / 20000 / Math.max(1, (1 + haste) / 2) - 1) < 0.02); } }

// d. measured damage against my own formula. A boss that never falls: its health is 10,000 times what it will lose.
const damage = (hp, sec, seed, cut) => { const m = { x: 0, z: 0, r: 0, hp, back: 0, mark: 0, big: true }; R.brawl([m], { x: 0, z: 0 }, sec, () => assert.fail('it fell'), seeded(seed), cut); return hp - m.hp; };
{ use({ eq: wear(['sub', 'shoulder', 'head']) }); const T = O.tally(R.gear(), seeded(3)), real = damage(T.dps * 6000 * 1e4, 6000, 9) / 6000;
  assert.ok(Math.abs(Object.values(T.share).reduce((a, b) => a + b, 0) - 1) < 1e-9, 'the skill shares add up to all the damage'); assert.ok(Math.abs(T.dps / real - 1) < 0.1, `tally ${T.dps} against the real fight ${real}`); }
function formula(eq) {   // damage a second, from the items' own numbers
  const st = {}; for (const it of eq) if (it) for (const [k, v] of Object.entries(N.info(it).st)) st[k] = (st[k] || 0) + v;
  const v = k => st[k] || 0, rate = 5 * (1 + v('haste')), p = c => c * (1 + v('often')), up = c => 1 - (1 - p(c)) ** (4 * rate);
  const skills = 3 * 1 + up(0.02) * 3 * 150 + p(0.03) * 3 * 500 + p(0.03) * 3 * 4000;
  return rate * R.attack() * (1 + 0.01 * up(0.03)) * (1 + v('bossd')) * (1 + v('critc') * (1 + v('critd'))) * (1 + (1 + v('again')) * skills);
}
for (const [name, ids] of [['nothing', []], ['head', ['head']], ['shoulder', ['shoulder']], ['shoulder+ring', ['shoulder', 'ring']], ['necklace', ['necklace']], ['shoes', ['shoes']], ['top', ['top']], ['all', ['head', 'shoulder', 'ring', 'necklace', 'shoes', 'top']]]) {
  const eq = wear(ids); use({ eq }); const sec = 30000, want = formula(eq), got = damage(want * sec * 1e4, sec, 11) / sec;
  console.log(`d ${name.padEnd(14)} measured/formula ${(got / want).toFixed(3)}`); assert.ok(Math.abs(got / want - 1) < 0.04, name);
}

// e. the free cut at 200% (set 39 +16), measured as damage per point of Attack
{ const skills = { Q: 3, W: 3, E: 3, R: 3, T: 3, F: 3, D: 3 }, ids = ['shoes'];
  const run = sub => { use({ eq: wear(sub ? [...ids, 'sub'] : ids), skills: { ...skills } }); return { atk: R.attack(), cut: R.gear().cut }; };
  const long = sub => { const { atk, cut } = run(sub), sec = 100000; return { cut, x: damage(atk * sec * 1e10, sec, sub ? 21 : 22, { n: 0, pool: 0, due: false }) / atk / sec }; };
  const no = long(false), yes = long(true), m = yes.x / no.x, full = 1 + yes.cut;
  console.log(`e long fight: x${m.toFixed(3)} (1 + cut = x${full.toFixed(3)})`); assert.ok(Math.abs(m / full - 1) < 0.05);
  // bosses that last about 20 s with the Sub weapon; the count and total carry over, what the free cut spills past a kill is lost
  const seconds = (sub, hp) => { const { atk } = run(sub), sec = 40000, gap = 2.5; let kills = 0; const cut = { n: 0, pool: 0, due: false }, foe = { x: 0, z: 0, r: 0, hp: hp * atk, back: 0, mark: 0, big: true };
    R.brawl([foe], { x: 0, z: 0 }, sec, (b, now) => { kills++; b.hp = hp * atk; b.back = now + gap; }, seeded(31), cut); return sec / kills - gap; };
  const hp = no.x * full * 20, tYes = seconds(true, hp), short = seconds(false, hp) / tYes;
  console.log(`e ${tYes.toFixed(1)} s bosses, carried over: x${short.toFixed(3)}`); assert.ok(short < full && short > 1 + 0.6 * yes.cut); }

// f. 12 hours away in the arena, going back to a special boss each time it has rested
{ const S = D.SPECIAL[0], keep = [S.drop, D.BOSSES[0].hp, S.hp]; S.drop = 1;   // every special kill drops, so kills can be counted
  for (const [name, hp] of [['one-hit kills', 0], ['30 s fights', 30]]) {
    const s = use({ lvl: 1, eq: wear(N.SLOTS.slice(0, 12).map(x => x.id)), skills: { Q: 3, W: 3, E: 3, R: 3, T: 3, F: 3, D: 3 }, beat: 5, farm: { 0: 1 } });
    if (hp) D.BOSSES[0].hp = S.hp = formula(s.eq) * hp; const c0 = Date.now(), out = R.catchUp({ b: 0 }, 43200, seeded(41)), ms = Date.now() - c0;
    const n = out.drops.filter(x => /Necklace/.test(x[0])).length;
    console.log(`f ${name}: ${out.boss} kills, special fought ${n} times (every ${(43200 / n / 60).toFixed(1)} min), ${ms} ms`);
    assert.ok(n >= 120 && n <= 145, 'about every 5 minutes'); assert.ok(s.spT.every(t => t >= 0 && t <= 300)); assert.ok(ms < 3000);
  }
  [S.drop, D.BOSSES[0].hp, S.hp] = keep; }

// g. the usual game is untouched
{ const r = spawnSync(process.execPath, ['tools/check-rules.mjs'], { cwd: fileURLToPath(new URL('..', import.meta.url)), encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr); console.log('g ok: check-rules.mjs passes'); }
console.log(`all gear13 checks passed in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
