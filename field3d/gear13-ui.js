// Texts of the 13-slot gear game: the hero sheet's numbers and what a skill does. Its windows are gear13-window.js and places13.js, its bar hud13.js.
import { fmt, STAT, gear, attack, speed, itemLevel, lvOf, swapOf, skillById } from './rules.js';

const num = v => +v.toFixed(v < 10 ? 2 : 1);
// Talismans raise the skills in groups; the page never shows the skills' key letters, so the names stand in the explanation.
const names = ids => ids.map(id => skillById(id).name).join(', ');
for (const [k, ids] of [['rts', ['R', 'T', 'SQ']], ['fds', ['F', 'D', 'SW']], ['qwe', ['Q', 'W', 'E']], ['m', ['M']]]) STAT[k].splice(0, 3, ids.length > 1 ? 'Skill level' : `${names(ids)} level`, STAT[k][1], ids.length > 1 ? `For ${names(ids)}.` : '');
STAT.every[0] = 'All skill levels';
export const statName = k => STAT[k][0] + (STAT[k][2] ? `<small>${STAT[k][2]}</small>` : '');

export function makeUI(x) {
  const { save } = x;
  function heroHtml() {
    const g = gear(), HIDE = ['atk', 'cut', 'cls', 'aura'];   // these are already inside the other totals
    return x.line('Attack', fmt(attack())) + x.line('Permanent attack', fmt(save.perm)) + x.line('Attacks per second', num(2 * speed())) + x.line('Item level', fmt(itemLevel()))
      + Object.entries(g).map(([k, v]) => [k, k === 'sub' ? g.cut : v]).filter(([k, v]) => v > 0 && !HIDE.includes(k) && STAT[k]).map(([k, v]) => x.line(statName(k), STAT[k][1](v))).join('');
  }
  function skillText(s) {   // when it triggers, then what it does at the hero's level
    const g = gear(), lv = lvOf(s, g) || 1, by = swapOf(s.id), often = 1 + g.often, dmg = `${fmt(s.coef * lv)}× Attack`;
    if (by && save.skills[by]) return `Replaced by ${skillById(by).name}.`;
    if (s.every) return `Every hit deals ${dmg} extra.`;
    const when = `${num(Math.min(1, s.chance * (s.cd ? 1 : often)) * 100)}% chance on every hit.`;
    if (s.over) return `${when} For ${s.over} seconds, every hit deals ${dmg} extra.`;
    return `${when} Deals ${dmg}.${s.cut ? ' All damage +1% for 4 seconds.' : ''}${s.cd ? ` Cooldown: ${num(s.cd / (often * (1 + g.haste)))} seconds.` : ''}`;
  }
  return { heroHtml, skillText };
}
