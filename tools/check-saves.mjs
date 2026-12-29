// Checks reading and moving saves without a browser: node tools/check-saves.mjs
import assert from 'node:assert/strict';
import * as N from '../field3d/gear13.js';
import * as D from '../field3d/data.js';
import * as R from '../field3d/rules.js';
import { read, moveOld, oldHeroes, newKey } from '../field3d/saves.js';
N.start();
const box = o => { const m = new Map(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)])); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); } }; };
const omni = (o = {}) => ({ v: 3, cls: 'omni', lvl: 500, gold: 9, perm: 3, beat: 6, skills: { Q: 2 }, eq: [{ k: 'b6.0', p: 5 }, ...Array(5).fill(null)], bag: [], ...o }), moved = b => read(b, newKey('h1'));

{ const b = box({ omm3d2: omni({ noGear: true }) }), was = b.m.get('omm3d2'); moveOld(b); const n = moved(b);
  assert.deepEqual([n.lvl, n.gold, n.beat], [500, 9, 6]); assert.equal(b.m.get('omm3d2'), was, 'the old save stays as it is');
  R.useSave(n); assert.ok(!('noGear' in n), 'the old drops switch does not come along');
  b.setItem(newKey('h1'), JSON.stringify({ ...n, lvl: 501 })); moveOld(b); assert.equal(moved(b).lvl, 501, 'only once'); }
{ const b = box({ omm3d2: { lvl: 40, gold: 5, skills: { Q: 1 }, slots: [{ i: 0, p: 2 }, { i: 4, p: 7 }] } }); moveOld(b); const n = moved(b);
  assert.equal(n.lvl, 40, 'the first save format moves too'); assert.ok(n.eq.some(it => it?.k.startsWith('n2.') && it.p === 7)); }
{ const heroes = { heroes: [{ id: 'h1', cls: 'omni' }, { id: 'h2', cls: 'omni' }] }, b = box({ 'omm3d-acct': heroes, omm3d2: '{"lvl":9', 'omm3d2:h2': omni() }); moveOld(b);
  assert.equal(moved(b).lvl, 500, 'a damaged save does not stop the others'); assert.equal(b.m.get('omm3d2:damaged'), '{"lvl":9'); assert.equal(b.m.get('omm3d2'), '{"lvl":9'); }
{ const b = box({ 'omm3d-acct': '{oops', omm3d2: omni() }); moveOld(b); assert.equal(moved(b).lvl, 500, 'a damaged hero list: the first hero is still found'); }
{ const b = box({ 'omm3d-acct': '{oops', omm3d2: omni({ cls: 'shaman', lvl: 900 }), 'omm3d2:h2': omni() }); moveOld(b); assert.deepEqual([moved(b).cls, moved(b).lvl], ['omni', 500], 'a damaged hero list: each save says its own class'); }
{ const b = box({ 'omm3d-acct': { heroes: [null, { id: 'h1', cls: 'omni' }] }, omm3d2: omni({ bag: [{ k: 'c999', p: 0 }] }) }); moveOld(b); assert.equal(moved(b), null); assert.equal(b.getItem('omm3d-moved'), null, 'a hero that cannot be moved does not stop the game, and is tried again'); }
{ const b = box({ omm3d2: 'null' }); moveOld(b); assert.equal(moved(b), null); }
{ const b = box({ omm3d2: omni({ lvl: 5, beat: 0 }), [newKey('h1')]: omni({ lvl: 900, beat: 9 }) }); moveOld(b); assert.equal(moved(b).lvl, 900, 'a hero already further stays'); }
{ const b = box({ 'omm3d-acct': { heroes: [{ id: 'h1', cls: 'shaman' }] }, omm3d2: omni({ cls: 'shaman' }) }); moveOld(b); assert.equal(moved(b), null); assert.equal(oldHeroes(b)[0].cls, 'shaman'); }

// who comes next in the arena
const X = D.SPECIAL.findIndex(S => S.aura13) + D.SP, set = o => { const s = { tiers: 1, cls: 'omni', lvl: 1, xp: 0, gold: 0, perm: 0, skills: { Q: 7 }, eq: Array(15).fill(null), bag: Array(88).fill(null), streak: [], beat: 9, boss: 0, lastBoss: 0, fbT: {}, spT: D.SPECIAL.map(() => 0), farm: { 0: 1 }, ...o }; R.useSave(s); return s; };
{ const s = set({ boss: X }); R.nextBoss(); assert.deepEqual([s.boss, s.lastBoss], [D.SP, X], 'off to a rested special boss, remembering the Extreme one');
  s.spT[0] = 300; R.nextBoss(); assert.equal(s.boss, X, 'and home again'); }
{ const s = set({ boss: X }); R.nextBoss(undefined, false); assert.equal(s.boss, X, 'Auto off: stays'); }
{ const s = set({ boss: D.SP, lastBoss: 150, spT: D.SPECIAL.map(() => 300) }); R.nextBoss(); assert.equal(s.boss, R.bestBoss(), 'a ladder boss closed since: the highest open one'); }
{ const hp = [D.SPECIAL[0].hp, D.SPECIAL[X - D.SP].hp]; D.SPECIAL[0].hp = D.SPECIAL[X - D.SP].hp = 1; const s = set({ boss: X, spT: D.SPECIAL.map((_, i) => i ? 0 : 100) }), seen = R.catchUp({ b: X }, 3600);
  assert.ok(seen.boss > 100); assert.ok(s.boss === X || s.lastBoss === X, 'an hour away: still on the Extreme boss'); assert.ok(s.streak[X] > 10 || seen.drops.some(d => /Aura/.test(d[0]))); [D.SPECIAL[0].hp, D.SPECIAL[X - D.SP].hp] = hp; }
for (const d of [...Array(400)].flatMap(() => { set({ boss: 0, beat: 0 }); return R.bossRoll(() => 0.001); })) assert.ok(d.length === 3 ? d[2] : /^Skill ticket/.test(d[0]), 'every drop says what the report calls it');
console.log('saves OK');
