// One More Mob (field3d): the map's rules as pure functions of the save. No DOM, no Three.js.
import { SHOP, XPIECES, SPECIAL, CHARMS, TIER, SETS, PIECES, FORGE, SKILLS, BOSSES } from './data.js';
let save;
export const useSave = s => { save = s; };
export const fmt = n => { n = Math.round(n); if (n < 1e4) return n.toLocaleString('en'); for (const [v, s] of [[1e15, 'Q'], [1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']]) if (n >= v) return n >= v * 1e3 && v === 1e15 ? n.toExponential(2).replace('+', '') : +(n / v).toFixed(n / v < 100 ? 1 : 0) + s; };
export const tri = n => n * (n + 1) / 2;
export const grow = ([b, s1, s2], p) => b + tri(Math.min(p, 20)) * s1 + tri(Math.max(0, Math.min(p, 20) - 10)) * s2;   // the map's enhance curve
// Enhancing: +0..+20, a failure costs only the gold. Tier 13 and up (boss 8+) has lower odds, as in the map.
export const ODDS = (p, t) => (t >= 13 ? [1, 0.24, 0.09, 0.012, 0.003] : [1, 0.3, 0.12, 0.018, 0.0045])[p < 3 ? 0 : p < 7 ? 1 : p < 10 ? 2 : p < 15 ? 3 : 4];
// An item is { k, p }: k 's0'-'s2' shop, 'b<boss>.<piece>' boss gear, 'c<n>' talisman or insignia; p is its +.
export function info(it) {
  if (it.k[0] === 's') { const d = SHOP[+it.k.slice(1)], q = Math.min(it.p, 20); return { name: d.name + (it.p ? ' +' + it.p : ''), slot: 'n', kind: 'shop', icon: 'Blade', tier: 0, cost: d.cost, st: { atk: d.atk + tri(q) * d.step + tri(Math.max(0, q - 10)) * 8 * d.step } }; }
  if (it.k[0] === 'x') {
    const [n, pc] = it.k.slice(1).split('.').map(Number), X = XPIECES[pc], S = SPECIAL[n - 1], st = { atk: grow([3417, 114, 911], it.p) };
    if (X.st) st[X.st] = grow([0.01, 0.001, 0.001], it.p);
    return { name: `${S.set} ${X.name}${it.p ? ' +' + it.p : ''}`, slot: X.slot, kind: 'special', icon: X.icon, only: X.only, tier: 101, cost: 8.2e12, st };
  }
  if (it.k[0] === 'c') { const d = CHARMS[+it.k.slice(1)]; return { name: `${d.name} +${it.p}`, slot: d.slot, kind: 'charm', icon: d.slot, st: d.st(it.p) }; }
  const [b, pc] = it.k.slice(1).split('.').map(Number), tier = b + 5, T = TIER[tier - 6], st = { atk: grow(T[0], it.p) };
  if (pc === 0) { st.skill = grow(T[1], it.p); st.all = grow(T[2], it.p); }
  else st[['', 'atkpct', 'proc', 'crit', 'basic'][pc]] = grow(T[pc + 2], it.p);
  return { name: `${SETS[b - 1]} ${PIECES[pc]}${it.p ? ' +' + it.p : ''}`, slot: 'n', kind: 'boss', icon: PIECES[pc], boss: b, tier, cost: FORGE[tier - 6], st };
}
export const pct = v => '+' + (v < 0.1 ? +(v * 100).toFixed(2) : v < 10 ? +(v * 100).toFixed(1) : fmt(v * 100)) + '%';
export const STAT = {
  atk: ['Attack', v => '+' + fmt(v)], atkpct: ['Attack bonus', pct], skill: ['Skill damage', pct], all: ['All damage', pct], allx: ['All damage, separate', pct], skillx: ['Skill damage, separate', pct], basicx: ['Basic attack damage, separate', pct],
  basic: ['Basic attack damage', pct], crit: ['Critical hit (35% a hit)', v => '×' + +v.toFixed(2)], proc: ['Extra skill hit (20% a hit)', v => fmt(v) + '× attack'],
  rts: ['R, T, SQ skill level', v => '+' + v], fds: ['F, D, SW skill level', v => '+' + v],
};
// Hero stats: each level gives +1 intelligence (+1 attack) and +1 agility (+0.1% attack speed, counted in whole percents, up to +400%).
export const need = l => l < 2 ? 200 : 150 * (l + 1);   // the map's hero EXP curve (war3mapMisc: 200 for level 2, then +150 per level); cap 5,000
export const MAXLV = 5000;
export const intel = () => save.lvl - 1, agi = () => save.lvl - 1;
// Equipped stats combined the way the map does (deob.j aE6mjsSSlVg): attack %, and the radiant talisman's all damage, multiply
// item by item; skill %, all %, basic %, crit damage and extra-hit coefficient add up; talisman skill levels don't add (the last one counts).
export const MUL = { atkpct: 1, allx: 1, skillx: 1, basicx: 1 }, SET = { rts: 1, fds: 1 };
let gearKey = '', gearVal = null;   // cached: equipment changes far less often than hits
export function gear() {
  const key = save.eq.map(it => it ? it.k + '+' + it.p : '').join();
  if (key === gearKey) return gearVal;
  const g = { atk: 0, atkpct: 0, skill: 0, all: 0, allx: 0, basic: 0, crit: 0, proc: 0, rts: 0, fds: 0, skillx: 0, basicx: 0 };
  for (const it of save.eq) if (it) for (const [k, v] of Object.entries(info(it).st)) g[k] = MUL[k] ? (1 + g[k]) * (1 + v) - 1 : SET[k] ? v : g[k] + v;
  gearKey = key; return gearVal = g;
}
export const attack = (g = gear()) => (10 + intel() + save.perm + g.atk + 1) * (1 + g.atkpct) - 1;   // the map: (base + gear + 1) x (1 + attack %) - 1
export const lvOf = (s, g) => { const l = save.skills[s.id] || 0; return l && l + (s.group ? g[s.group] : 0); };
// Item level (map v1ZWEH3PMD8, wbSsy8Bpnw): each boss piece in the 6 normal slots counts (tier - 6) x 30 + 1 + its +, with +20 as 29.
// Boss n needs (n - 1) x 180 - 30 (J5AwCDf8). A real rule of the world, shown like a gate's level requirement.
export const itemLevel = () => save.eq.slice(0, 6).reduce((s, it) => { const f = it && info(it); return s + (f && f.kind === 'boss' ? (f.tier - 6) * 30 + 1 + (it.p >= 20 ? 29 : it.p) : 0); }, 0);
export const bossNeed = i => Math.max(0, i * 180 - 30);
export function learn(s) {   // returns what the ticket did, for the drop banner
  if (!s) return '';
  const lv = save.skills[s.id] || 0;
  if (!lv) { save.skills[s.id] = 1; return `New skill: ${s.name}!`; }
  if (lv < 7 && Math.random() < 0.05) { save.skills[s.id] = lv + 1; return `${s.name} rose to level ${lv + 1}!`; }
  return lv >= 7 ? `${s.name} is at level 7, its top` : `${s.name} ticket: no rise this time`;
}
export const isOpen = z => !z.req || (z.req.under ? save.lvl < z.req.under : save.lvl >= z.req.lvl && attack() >= (z.req.atk || 0));
export const lockText = z => z.req.under ? `below level ${z.req.under}` : [z.req.lvl && `level ${fmt(z.req.lvl)}`, z.req.atk && `${fmt(z.req.atk)} attack`].filter(Boolean).join(' and ');
// A field boss makes 15 rolls and adds them at once; the map checks its cap and catch-up with > / <= instead of >= / <.
export const under = (t, fb) => fb ? save.perm <= t : save.perm < t;
export const permBoost = (f, fb) => f >= 15 && f <= 17 && under(1.2e5, fb) ? 40 : f >= 19 && f <= 20 && under(6e5, fb) ? 30 : 1;

export const pctText = p => +(p * 100).toFixed(3) + '%';
export const skillById = id => SKILLS.find(s => s.id === id);
// One wording for a boss's loot, used by the arena list, the target card and the log.
export const lootText = B => `${B.set} piece ${pctText(B.drop)}${B.ticket ? ` + ${skillById(B.ticket).name} ticket${B.tk ? ' ' + pctText(B.tk) : ''}` : ''}${B.charm ? ` · ${CHARMS[B.charm[0]].name} ${pctText(B.charm[1])}` : ''}`;
// Where a skill's ticket comes from: the first ladder boss that teaches it, else the special boss, else one not built yet.
export const ticketName = s => (BOSSES.find(B => B.ticket === s.id) || SPECIAL.find(S => S.ticket === s.id) || { name: 'a special boss' }).name;
