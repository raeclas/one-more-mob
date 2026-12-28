// Plays the whole game from level 1 to boss --upto with the game's own rules, and reports how long each boss set takes.
// Run: node tools/auto-play.mjs [--rules field3d] [--against other-folder] [--runs 4] [--cls omni] [--upto 20]
// It hunts, levels, buys, forges, wears, fights and rolls every drop. Hours are hunting hours, with the next choice made at once.
// Field pay is a 15-minute sample of the game's time-away replay, carried forward; tries, kills and drops are rolled one by one.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';

const GOAL = 16, KILL_MAX = 60;   // Forge a set to +16, and further if the next gate asks for it; ignore fields where a monster takes over a minute
const seeded = a => () => { a |= 0; a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

async function play(dir, seed, cls, upto) {
  const at = f => pathToFileURL(path.resolve(dir, f)).href, R = await import(at('rules.js')), D = await import(at('data.js'));
  Math.random = seeded(seed);
  const save = { cls, lvl: 1, xp: 0, gold: 0, perm: 0, skills: { Q: 1 }, eq: D.EQ.map((_, i) => i < 6 ? { k: 's0', p: 0 } : null), bag: Array(D.BAG).fill(null), streak: [], boss: 0, lastBoss: 0, fbT: {}, spT: D.SPECIAL.map(() => 0) };
  let t = 0, last = 0, tries = 0, row = null; const due = D.SPECIAL.map(() => 0);   // due: when each special boss is back
  const rows = [];
  R.useSave(save);
  const step = what => { if (row && t - last > row.quiet) { row.quiet = t - last; row.quietOn = what; } last = t; };   // something got better
  const cost = it => R.info(it).cost, odds = it => { return R.ODDS(it.p, R.info(it).odds); };
  // average damage a second on one tough target
  const memo = new Map(), stateKey = () => JSON.stringify([save.eq, save.skills, save.lvl / 50 | 0, +save.perm.toPrecision(2)]);
  const cached = (k, f) => { if (!memo.has(k)) { if (memo.size > 5000) memo.clear(); memo.set(k, f()); } return memo.get(k); };
  const dps = () => cached('d' + stateKey(), () => { const hp = R.attack() * 1e15, m = { x: 0, z: 0, r: 0, hp, back: 0, mark: 0, big: true }; R.brawl([m], { x: 0, z: 0 }, 600, () => {}, seeded(1)); return (hp - m.hp) / 600; });
  const killTime = B => B.hp / dps() + R.BOSS_GAP;
  const goldOf = (z, r) => (r.kills - r.fb) * (z.sure + 0.2 * z.roll + z.bag * z.roll * z.bagX) + r.fb * z.fbGold;   // average gold for those kills
  // what a second in a field pays, as an average
  const pay = z => cached(['z', z.i, Math.round(Math.log(dps()) * 40), save.lvl / 50 | 0, z.perm && save.perm >= z.cap].join(), () => {
    const c = structuredClone(save); c.fbT = {}; R.useSave(c); const r = R.catchUp({ z: z.i }, 900, seeded(2)), n = r.kills - r.fb; R.useSave(save);
    return { g: goldOf(z, r) / 900, x: (n + r.fb * 15) * z.xp / 900, p: (n + r.fb * 15) * 0.025 / 900 };
  });
  const best = by => { const d = dps(); let top = null; for (const z of D.ZONES.filter(z => R.isOpen(z) && z.hp / d < KILL_MAX).slice(-6)) { const v = pay(z); if (!top || v[by] > top.v[by]) top = { z, v }; } return top; };
  const learnSkill = () => { const b = save.bag; for (let i = 0; i < b.length; i++) if (b[i]?.k[0] === 'c') {   // talismans: combine pairs, wear the best
    const it = b[i]; let j; while ((j = b.findIndex((o, n) => n !== i && o && o.k === it.k && o.p === it.p && it.p < 6)) >= 0) { b[j] = null; it.p++; }
    tryOn(i); } };
  const tryOn = i => {   // wear a bag item where it adds the most damage
    const it = save.bag[i], f = R.info(it); if (f.only) return false; const d0 = dps(); let win = null;
    D.EQ.forEach((s, n) => { if (s !== f.slot) return; const was = save.eq[n]; save.eq[n] = it; const d = dps(); if (d > (win?.d ?? d0 * 1.0001)) win = { n, d }; save.eq[n] = was; });
    if (!win) return false; save.bag[i] = save.eq[win.n]; save.eq[win.n] = it; step('upgrade'); return true;
  };
  const roll = id => { const keep = save.boss, sk = JSON.stringify(save.skills), n = save.bag.filter(Boolean).length; save.boss = id; const got = R.bossRoll(); save.boss = keep; if (JSON.stringify(save.skills) !== sk) step('skill'); if (id < D.SP && got.length && save.bag.filter(Boolean).length > n) step('drop'); return got.length; };
  const pass = sec => {   // time goes by; a special boss is taken each time it is back, if it falls quickly: the newest three, and any with a skill still to learn
    const from = t; t += sec; const open = D.SPECIAL.filter(S => S.need <= save.beat);
    for (const [n, S] of open.entries()) {
      const i = S.id - D.SP; if (n < open.length - 3 && !(S.ticket && !save.skills[S.ticket])) continue;
      const k = killTime(S); if (k > 60) continue;
      for (due[i] = Math.max(due[i], from); due[i] < from + sec; due[i] += S.cd + k) { t += k; if (roll(S.id)) for (const [n, it] of save.bag.entries()) if (it?.k[0] === 'x') { tryOn(n); save.bag[n] = null; } }
    }
  };
  const hunt = () => {   // one stretch in the best field: up to 5% of the time so far
    let c = best('g'); const next = Math.min(...D.ZONES.filter(z => z.req.lvl > save.lvl && z.req.boss <= (save.beat || 0)).map(z => z.req.lvl));
    if (next < Infinity) { const x = best('x'), want = 75 * (next * next - save.lvl * save.lvl); if (x?.v.x && want / x.v.x < Math.max(3600, t * 0.1)) c = x; }   // the next level gate is close: go for EXP
    if (!c || !(c.v.g > 0)) throw new Error('nothing left to hunt at ' + (t / 3600).toFixed(1) + ' h');
    return c;
  };
  const earn = need => { while (save.gold < need) {
    const { z, v } = hunt(), sec = Math.min(Math.max(120, t * 0.05), v.g ? Math.max(1, (need - save.gold) / v.g) : Infinity);
    save.gold += v.g * sec; R.addXp(v.x * sec); const won = v.p * sec; save.perm = Math.max(save.perm, Math.min(save.perm + R.permGain(z, 1) * won, z.cap || 0)); if (row) row.field = z.name; pass(sec); } };
  const forge = it => { let k = 1; const o = odds(it), c = cost(it); while (Math.random() >= o) k++; earn(k * c); save.gold -= k * c; tries += k; it.p++; step('forge'); };
  const worth = drops => {   // is one more + on something worn cheaper in time than the boss time it saves?
    const d0 = dps(), g = best('g').v.g, T = drops * killTime(D.BOSSES[save.boss]); let top = null;
    for (const it of save.eq) if (it && it.p < 20 && cost(it)) { const h = cost(it) / odds(it) / g; it.p++; const saved = T * (1 - d0 / dps()); it.p--; if (saved > h && (!top || saved / h > top.r)) top = { it, r: saved / h }; }
    return top?.it;
  };

  for (const [k, to] of [['s1', 10], ['s2', GOAL]]) for (let n = 0; n < 6; n++) {   // shop swords first
    earn(D.SHOP[+k[1]].price); save.gold -= D.SHOP[+k[1]].price; const it = { k, p: 0 }; save.bag[0] = it; tryOn(0); while (it.p < to) { forge(it); if (save.bag[0] === it) tryOn(0); } save.bag[0] = null;
  }
  const end = Math.min(upto, D.BOSSES.length);
  for (let b = 0; b < end; b++) {
    if (R.itemLevel() < R.bossNeed(b)) throw new Error(`boss ${b + 1} needs item level ${R.bossNeed(b)}, the hero has ${R.itemLevel()}`);
    const B = D.BOSSES[b], start = t, tries0 = tries; save.boss = save.lastBoss = b; last = t;
    row = { boss: b + 1, name: B.name, at: t, il: R.itemLevel(), need: R.bossNeed(b), atk: R.attack(), dps: dps(), lvl: save.lvl, perm: save.perm, kill: killTime(B), quiet: 0, quietOn: '', field: '', bossT: 0 }; rows.push(row);
    if (b === end - 1) { t += killTime(B); row.hours = (t - start) / 3600; row.tries = 0; break; }
    const mine = []; let grab;   // one of each of the five pieces, and a second of any one
    const kind = it => it.k.split('.')[1], fresh = it => it?.k.startsWith(`b${b + 1}.`) && !mine.includes(it) && (!mine.some(o => kind(o) === kind(it)) || new Set(mine.map(kind)).size === mine.length);
    while (mine.length < 6) {
      const have = new Set(mine.map(kind)).size, drops = Array.from({ length: 5 - have }, (_, i) => 5 / (i + 1)).reduce((a, v) => a + v, mine.length === have && have === 5 ? 1 : 0) / B.drop; while ((grab = worth(drops))) forge(grab);
      for (let got = 0; !got;) { const k = killTime(B); t += k; row.bossT += k; if (roll(b)) { got = save.bag.some(fresh); for (const [i, o] of save.bag.entries()) if (o?.k[0] === 'b' && !mine.includes(o) && !fresh(o)) save.bag[i] = null; learnSkill(); } }
      const it = save.bag.find(fresh); mine.push(it);
      while (it.p < GOAL) { forge(it); const i = save.bag.indexOf(it); if (i >= 0 && it.p >= 8) tryOn(i); }
      for (const [i, o] of save.bag.entries()) if (o?.k[0] === 'b' && !mine.includes(o)) save.bag[i] = null;   // old pieces are thrown away
    }
    mine.forEach((it, n) => { save.eq[n] = it; }); save.bag = save.bag.map(o => o?.k[0] === 'c' ? o : null);
    while (R.itemLevel() < R.bossNeed(b + 1) && mine.some(it => it.p < 20)) forge(mine.filter(it => it.p < 20).reduce((a, o) => o.p > a.p ? o : a));   // some gates ask for more than +18
    row.hours = (t - start) / 3600; row.tries = tries - tries0; row.bossT /= 3600; row.quiet /= 3600;
  }
  const z = best('g'), real = structuredClone(save); R.useSave(real); const drift = goldOf(z.z, R.catchUp({ z: z.z.i }, 36000, seeded(9))) / (z.v.g * 36000);   // the carried-forward pay against ten hours of the real replay
  return { rows, hours: t / 3600, tries, drift, lvl: save.lvl };
}

if (!isMainThread) parentPort.postMessage(await play(workerData.dir, workerData.seed, workerData.cls, workerData.upto).catch(e => ({ error: e.stack })));
else {
  const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
  const dirs = [arg('rules', 'field3d'), arg('against')].filter(Boolean), runs = +arg('runs', 4), cls = arg('cls', 'omni'), upto = +arg('upto', 20), t0 = Date.now();
  const one = (dir, seed) => new Promise((ok, no) => new Worker(fileURLToPath(import.meta.url), { workerData: { dir, seed, cls, upto } }).on('message', ok).on('error', no));
  const all = await Promise.all(dirs.map(dir => Promise.all(Array.from({ length: runs }, (_, i) => one(dir, i + 1)))));
  const mid = a => { a = [...a].sort((x, y) => x - y); return a[a.length >> 1]; }, h = v => v < 1 ? (v * 60).toFixed(0) + ' min' : v < 100 ? v.toFixed(1) + ' h' : v < 8766 ? (v / 24).toFixed(0) + ' days' : (v / 8766).toFixed(1) + ' years', big = n => n < 1e4 ? n.toFixed(0) : n.toExponential(1).replace('+', '');
  let bad = 0; const check = (ok, text) => { if (!ok) bad++; console.log((ok ? 'PASS  ' : 'FAIL  ') + text); };
  const stage = all.map(set => { const good = set.filter(r => !r.error); return good.length ? good[0].rows.map((r, i) => { const m = k => mid(good.map(g => g.rows[i][k])); return { ...r, at: m('at') / 3600, hours: m('hours'), quiet: m('quiet'), tries: m('tries'), kill: m('kill'), atk: m('atk'), bossT: m('bossT'), il: Math.min(...good.map(g => g.rows[i].il)) }; }) : []; });
  all.forEach((set, d) => {
    console.log(`\n${dirs[d]}, ${cls}, middle of ${runs} runs\n` + ['boss', 'opens after', 'item level', 'attack', 'a kill takes', 'time on this set', 'at the boss', 'tries', 'longest wait', 'best field'].join(' | '));
    for (const r of stage[d]) console.log([`${r.boss} ${r.name}`, h(r.at), `${r.il} of ${r.need}`, big(r.atk), r.kill < 90 ? r.kill.toFixed(0) + ' s' : h(r.kill / 3600), h(r.hours), r.hours ? (100 * r.bossT / r.hours).toFixed(0) + '%' : '', r.tries.toFixed(0), `${h(r.quiet)} (${r.quietOn || '-'})`, r.field].join(' | '));
    for (const r of set) if (r.error) console.log(r.error); else console.log(`run: last boss after ${h(r.hours)}, ${r.tries} tries, level ${r.lvl}, pay check ${r.drift.toFixed(2)}`);
  });
  if (process.argv.includes('--json')) { console.log('JSON' + JSON.stringify(stage[0])); process.exit(); }
  console.log('');
  const S = stage[0], good = all[0].filter(r => !r.error);
  check(good.length === runs, 'every run beats the last boss');
  check(good.every(r => r.rows.every(x => x.il >= x.need)), 'item level opens every boss');
  check(good.every(r => r.drift > 0.85 && r.drift < 1.15), 'the script\'s field pay fits ten hours of the real replay');
  const jump = S.slice(1, -1).map((r, i) => ({ r, x: r.hours / S[i].hours })), worst = jump.reduce((a, b) => b.x > a.x ? b : a, { x: 0 });
  check(worst.x < 6, `no set takes over 6 times the one before (worst: boss ${worst.r?.boss}, ${worst.x.toFixed(1)} times)`);
  const drop = jump.reduce((a, b) => b.x < a.x ? b : a); check(drop.x > 0.2, `no set flies by 5 times faster than the one before (worst: boss ${drop.r.boss}, ${(1 / drop.x).toFixed(1)} times)`);
  const dull = S.slice(0, -1).reduce((a, b) => b.quiet / b.hours > a.quiet / a.hours ? b : a);
  check(dull.quiet / dull.hours < 0.5, `no single wait is over half of its set (worst: boss ${dull.boss}, ${(100 * dull.quiet / dull.hours).toFixed(0)}%)`);
  if (stage[1]?.length) { const a = S.at(-1).at, b = stage[1].at(-1).at; check(a / b > 0.5, `the whole climb is not cut in half (${h(a)}, was ${h(b)})`); }
  console.log(`${bad ? bad + ' checks failed' : 'auto-play: all pass'}, ${((Date.now() - t0) / 1000).toFixed(0)} s`); process.exitCode = bad ? 1 : 0;
}
