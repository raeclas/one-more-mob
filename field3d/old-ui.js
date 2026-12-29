// The old game's windows (?old): zones, bosses, shop, forge, gear with its item grid, and the hero pages. The new game's are in gear13-ui.js.
import { AREAS, BAG, BOSSES, CHARMS, CLASSES, EQ, EQNAME, SHOP, SPECIAL, TREASURES, WORLD, ZONES } from './data.js';
import { MAXLV, ODDS, STAT, addBag, agi, attack, bestBoss, bestZone, cdOf, curB, durOf, fieldPay, fmt, gear, info, intel, interval, isOpen, itemLevel, lockText, lootText, lvOf, mmss, pct, pctText, skillById, swapOf } from './rules.js';
import { read } from './saves.js';

export function makeOldUI(x) {
const { save, pbody, acct, keyOf, show, each, line, pager, store, drawLevel, openHero, playHero, go, power, took, sparkle, owned, buy } = x;
let pickZ = 0;
function openZones(at) {   // every zone by area, what the hero would earn in it, and the best one for each reward
  const zone = x.zone(); pickZ = at ?? (zone ? zone.i : ZONES.findLastIndex(isOpen)); const z = ZONES[pickZ], ok = isOpen(z), a = AREAS.indexOf(z.area), dps = power().dps, max = save.lvl >= MAXLV, left = Math.max(0, z.cap - save.perm), pay = fieldPay(z, dps);
  show(`<h3>Zones</h3><div class="three">${[['gold', 'Best gold'], ['xp', 'Best EXP'], ['perm', 'Best permanent']].map(([k, t]) => { const q = bestZone(k, dps); return `<button ${q ? `data-z="${ZONES.indexOf(q)}"` : 'disabled'}>${t}<b>${q ? q.name : k === 'xp' && max ? 'Top level' : 'None yet'}</b></button>`; }).join('')}</div>
    ${pager(z.area, a, a < AREAS.length - 1)}
    <div class="grid">${ZONES.map((q, i) => q.area !== z.area ? '' : `<button data-z="${i}" aria-label="${q.name}" class="${isOpen(q) ? '' : 'off'} ${q === zone ? 'here' : ''} ${i === pickZ ? 'sel' : ''}">${i + 1}</button>`).join('')}</div>
    <h3>${z.name}</h3>${ok ? '' : line('Opens with', lockText(z))}${line('Health', fmt(z.hp))}${line('Time to kill', took(z.hp / dps))}${line('Gold a minute', fmt(pay.gold))}${z.xp && !max ? line('EXP a minute', fmt(pay.xp)) : ''}${z.perm ? line('Permanent attack left', left ? fmt(left) : 'All collected') : ''}
    <button class="goal" data-hunt ${ok && z !== zone ? '' : 'disabled'}>${z === zone ? 'You are here' : ok ? 'Go hunting' : 'Closed for now'}</button>`, at != null);
  each('[data-z]', d => openZones(+d.z)); each('[data-turn]', d => openZones(ZONES.findIndex(q => q.area === AREAS[a + +d.turn]))); each('[data-hunt]', () => go(pickZ));
}
function openShop(keep) {
  const free = save.bag.filter(x => !x).length;
  const rows = SHOP.map((d, i) => `<div class="row"><span>${d.name} <em>${d.aspd ? `+${d.aspd(0)}% attack speed${owned(i) ? ' · owned' : ''}` : `+${d.atk} attack`}</em></span><button data-buy="${i}" ${!free || save.gold < d.price || d.one && owned(i) ? 'disabled' : ''}>${fmt(d.price)} gold</button></div>`).join('');
  show(`<h3>Shop</h3>${rows}<p>Gold ${fmt(save.gold)} · bag ${BAG - free} / ${BAG}. Bought items go to your bag; equip them from Hero, Gear.</p>`, keep);
  each('[data-buy]', d => buy(+d.buy));
}

// --- gear: 15 equipped slots like the map (6 normal, 2 talismans, an insignia, 3 special, 3 avatars) and an 88-cell bag.
// Tap an item to pick it up, tap a cell or slot to put it there (swapping with what's there). Two identical talismans combine.
const ICON = {
  Blade: '<path class="ln" d="M14.5 4H20v5.5L10 19.5 4.5 14zM7 16.5l-3 3M5 13l6 6"/>',
  Crown: '<path class="ln" d="M4 18h16M5 18L4 8l5 4 3-6 3 6 5-4-1 10"/>',
  Ring: '<circle class="ln" cx="12" cy="14.5" r="5.5"/><path class="ln" d="M9.5 5.5L12 3l2.5 2.5L12 8z"/>',
  Orb: '<circle class="ln" cx="12" cy="12" r="7"/><path class="ln" d="M9 9.5a3.5 3.5 0 0 1 3.5-2"/>',
  Gauntlet: '<path class="ln" d="M7 21v-6l-2-4V6a1.5 1.5 0 0 1 3 0v4V4.5a1.5 1.5 0 0 1 3 0V10V5a1.5 1.5 0 0 1 3 0v5V7a1.5 1.5 0 0 1 3 0v8l-2 6z"/>',
  tal: '<path class="ln" d="M7 3h10v18l-5-3-5 3z"/><path class="ln" d="M10 8h4M10 12h4"/>',
  ins: '<circle class="ln" cx="12" cy="9.5" r="6"/><path class="ln" d="M9 15l-2 6 5-2 5 2-2-6"/>',
  treasure: '<path class="ln" d="M7 4h10l4 6-9 11L3 10z"/><path class="ln" d="M3 10h18M9 10l3 11 3-11-3-6z"/>',
  lock: '<rect class="ln" x="6" y="11" width="12" height="9" rx="2"/><path class="ln" d="M9 11V8a3 3 0 0 1 6 0v3"/>',
};
let pick = null, gearMsg = '', delArm = false;
const worldOf = n => `bosses ${n * WORLD + 1} to ${(n + 1) * WORLD}`, isTreasure = it => it?.k[0] === 't', isGem = i => /^t\d/.test(EQ[i]);
const fits = (it, w, i) => w === 'bag' || info(it).slot === EQ[i] && !info(it).only;
function cell(w, i, mode) {
  const it = save[w][i], f = it && info(it), on = mode === 'forge' ? forgeSel && forgeSel.w === w && forgeSel.i === i : pick && pick.w === w && pick.i === i;
  const dim = mode === 'forge' && (!f || !f.cost);
  return `<button class="cell ${f ? f.kind : ''} ${on ? 'on' : ''} ${dim ? 'dim' : ''}" data-w="${w}" data-i="${i}" title="${f ? f.name : isGem(i) && w === 'eq' ? 'Treasure of ' + worldOf(i - 12) : ''}">${f ? `<svg viewBox="0 0 24 24">${ICON[f.icon]}</svg>${f.boss ? `<i>${f.boss}</i>` : ''}${it.p ? `<small>+${it.p}</small>` : ''}${it.l ? `<b class="lk"><svg viewBox="0 0 24 24">${ICON.lock}</svg></b>` : ''}`
    : w === 'eq' && EQ[i] !== 'n' ? `<span class="sl">${isGem(i) ? `Boss ${(i - 12) * WORLD + 1}-${(i - 11) * WORLD}` : EQNAME[EQ[i]]}</span>` : ''}</button>`;
}
const statLines = st => Object.entries(st).filter(([, v]) => v).map(([k, v]) => `<div class="ln2"><span>${STAT[k][0]}</span><b>${STAT[k][1](v)}</b></div>`).join('');
function gearHtml(mode) {
  const eq = (a, b) => [...Array(b - a)].map((_, j) => cell('eq', a + j, mode)).join('');
  let det = '';
  if (mode !== 'forge') {
    const it = pick && save[pick.w][pick.i], f = it && info(it);
    det = f && f.kind === 'treasure' ? `<div class="detail"><b>${f.name}</b> <em>treasure of ${worldOf(+it.k.slice(1))} · always equipped</em>${statLines(f.st)}<div class="btns"><span></span><button data-a="cancel">Close</button></div></div>`
      : f ? `<div class="detail"><b>${f.name}</b>${f.only ? ` <em>only ${f.only} can use it</em>` : ''}${statLines(f.st)}
      <div class="btns">${pick.w === 'bag' ? `<button data-a="equip">Equip</button><button data-a="del" class="${delArm ? 'warn' : ''}" ${it.l ? 'disabled' : ''}>${delArm ? 'Tap again to delete' : 'Delete'}</button>` : `<button data-a="off">Unequip</button>`}<button data-a="lock">${it.l ? 'Unlock' : 'Lock'}</button><button data-a="cancel">Put back</button></div></div>`
      : `<div class="detail"><b>Equipped total</b>${statLines(gear()) || '<div class="ln2"><span>Nothing equipped</span></div>'}<p>Tap an item to pick it up, then tap a slot or a bag cell to put it there.${gearMsg ? '<br>' + gearMsg : ''}</p></div>`;
  }
  return `<h4>Equipped</h4><div class="gearrow">${eq(0, 6)}</div><div class="gearrow">${eq(6, 12)}</div><div class="gearrow">${eq(12 + TREASURES.length, EQ.length)}</div>
    ${save.eq.some(isTreasure) ? `<h4>Treasures</h4><div class="gearrow">${eq(12, 12 + TREASURES.length)}</div>` : ''}${det}
    <h4>Bag · ${save.bag.filter(Boolean).length} / ${BAG}</h4><div class="bag">${save.bag.map((_, i) => cell('bag', i, mode)).join('')}</div>`;
}
function wireGear(mode) {
  pbody.querySelectorAll('.cell[data-w]').forEach(c => c.onclick = () => tapCell(c.dataset.w, +c.dataset.i, mode));
  pbody.querySelectorAll('[data-a]').forEach(b => b.onclick = () => gearAct(b.dataset.a));
}
function changed() { store(); drawLevel(); }
function tapCell(w, i, mode) {
  const it = save[w][i];
  if (mode === 'forge') { if (it && info(it).cost) { forgeSel = { w, i }; forgeMsg = ''; } return openForge(true); }
  gearMsg = ''; delArm = false;
  if (isTreasure(it) || pick && isTreasure(save[pick.w][pick.i])) pick = pick && pick.w === w && pick.i === i ? { w, i } : null;   // a treasure never moves: tapping it only shows it
  if (!pick) { if (it) pick = { w, i }; return openHero('gear', true); }
  if (pick.w === w && pick.i === i) { pick = null; return openHero('gear', true); }
  const a = save[pick.w][pick.i];
  if (it && a.k[0] === 'c' && it.k === a.k && it.p === a.p && it.p < 6) {   // combine two identical talismans
    save[w][i] = Object.assign({ k: it.k, p: it.p + 1 }, it.l || a.l ? { l: 1 } : {}); save[pick.w][pick.i] = null; pick = null; gearMsg = `Combined into ${info(save[w][i]).name}.`; changed(); return openHero('gear', true);
  }
  if (!fits(a, w, i) || (it && !fits(it, pick.w, pick.i))) { gearMsg = info(a).only && w === 'eq' ? `Only ${info(a).only} can use ${info(a).name}.` : `${info(a).name} doesn't go in that slot.`; return openHero('gear', true); }
  save[w][i] = a; save[pick.w][pick.i] = it || null; pick = null; changed(); openHero('gear', true);
}
function gearAct(a) {
  const it = save[pick.w][pick.i], f = info(it);
  if (a === 'cancel') pick = null;
  if (a === 'equip' && f.only) gearMsg = `Only ${f.only} can use ${f.name}.`;
  else if (a === 'equip') { const j = save.eq.findIndex((x, n) => !x && EQ[n] === f.slot); if (j < 0) gearMsg = 'All those slots are full: tap one to swap.'; else { save.eq[j] = it; save.bag[pick.i] = null; pick = null; changed(); } }
  if (a === 'off') { if (addBag(it)) { save.eq[pick.i] = null; pick = null; changed(); } else gearMsg = 'Your bag is full.'; }
  if (a === 'lock') { if (it.l) delete it.l; else it.l = 1; changed(); }   // a locked item can't be deleted (the map's bag Lock)
  if (a === 'del' && !it.l) { if (!delArm) delArm = true; else { save.bag[pick.i] = null; pick = null; delArm = false; changed(); } }
  if (a !== 'del') delArm = false;
  openHero('gear', true);
}
let forgeSel = null, forgeMsg = '';
function openForge(keep) {
  const it = forgeSel && save[forgeSel.w][forgeSel.i], f = it && info(it);
  if (!f || !f.cost) forgeSel = null;
  const o = [0, 3, 7, 10, 15].map(p => pctText(ODDS(p, f?.odds)));
  const odds = `<table class="odds"><tr><td>+0 to +2</td><td>${o[0]}</td></tr><tr><td>+3 to +6</td><td>${o[1]}</td></tr><tr><td>+7 to +9</td><td>${o[2]}</td></tr><tr><td>+10 to +14</td><td>${o[3]}</td></tr><tr><td>+15 to +19</td><td>${o[4]}</td></tr></table>`;
  let body = `<h3>Forge</h3><p>Shop swords and boss gear can be enhanced up to +20, equipped or in the bag. A failed attempt never lowers the item; it only costs the gold.</p>`;
  if (!forgeSel) body += `<div class="detail"><b>Tap a sword or boss item below</b></div>`;
  else {
    const max = it.p >= 20;
    body += `<div class="detail"><b>${f.name}</b> <em>${f.kind}${max ? '' : ` · next: ${Math.round(ODDS(it.p, f.odds) * 1000) / 10}% · ${fmt(f.cost)} gold each`}</em>${statLines(f.st)}
      <div class="btns"><span>Gold ${fmt(save.gold)}</span>${[1, 10, 30].map(n => `<button data-try="${n}" ${max || save.gold < f.cost ? 'disabled' : ''}>×${n}</button>`).join('')}</div>${forgeMsg ? `<p>${forgeMsg}</p>` : ''}</div>`;
  }
  show(body + odds + gearHtml('forge'), keep);
  wireGear('forge');
  pbody.querySelectorAll('[data-try]').forEach(b => b.onclick = () => enhance(+b.dataset.try));
}
function enhance(n) {   // the original's walk-on pads: 1, 10 or 30 attempts in a row at a flat cost
  const it = save[forgeSel.w][forgeSel.i], f = info(it), from = it.p; let tries = 0, wins = 0;
  while (tries < n && it.p < 20 && save.gold >= f.cost) { save.gold -= f.cost; tries++; if (Math.random() < ODDS(it.p, f.odds)) { it.p++; wins++; } }
  forgeMsg = wins ? `${tries} ${tries > 1 ? 'tries' : 'try'}: +${from} → <b>+${it.p}</b>` : `${tries} ${tries > 1 ? 'tries' : 'try'}, no luck. Still +${it.p}.`;
  if (wins) sparkle(wins, it.p);
  store(); drawLevel(); openForge(true);
}

const BPAGE = 15; let pickB = null, special = false;
function openArena(at) {   // at: the boss picked. Summoning takes the hero straight to the platform, from anywhere
  const list = special ? SPECIAL : BOSSES, top = special ? SPECIAL.filter(S => S.need <= save.beat).length - 1 : bestBoss();
  pickB = Math.max(0, Math.min(list.length - 1, at ?? (special ? top : Math.min(save.beat, top)))); const B = list[pickB], pg = Math.floor(pickB / BPAGE), rest = special ? save.spT[pickB] : 0, ok = pickB <= top && !(rest > 0), tk = B.ticket && skillById(B.ticket), last = save.btimes[B.id]?.at(-1);
  show(`<h3>Bosses</h3><div class="tabs"><button data-kind="" class="${special ? '' : 'on'}">Bosses</button><button data-kind="1" class="${special ? 'on' : ''}">Special bosses</button></div>
    ${pager(`${pg * BPAGE + 1} to ${Math.min(list.length, (pg + 1) * BPAGE)}`, pg, (pg + 1) * BPAGE < list.length)}
    <div class="grid">${list.slice(pg * BPAGE, (pg + 1) * BPAGE).map((q, i) => { i += pg * BPAGE; return `<button data-b="${i}" aria-label="${q.name}" class="${i > top ? 'off' : ''} ${x.where() === 'boss' && q === curB() ? 'here' : ''} ${i === pickB ? 'sel' : ''}">${i + 1}</button>`; }).join('')}</div>
    <h3>${B.name}</h3>${pickB > top ? line('Opens', special ? `after boss ${B.need}` : `at item level ${fmt(B.need)}, yours is ${fmt(itemLevel())}`) : ''}${line('Health', fmt(B.hp))}${line('Time to kill', took(B.hp / power().dps))}${last ? line('Your last kill', last.toFixed(1) + ' s') : ''}${line('Gear', pctText(B.drop))}${tk ? line(tk.name + ' ticket', B.tk ? pctText(B.tk) : 'with the gear') : ''}${B.charm ? line(CHARMS[B.charm[0]].name, pctText(B.charm[1])) : ''}${save.streak[B.id] ? line('Kills since a drop', save.streak[B.id]) : ''}${B.cd ? line('Rests after a kill', Math.round(B.cd / 60) + ' min') : ''}
    <div class="row"><span>Gear drops<br><em>Off: only skill tickets and talismans</em></span><button data-nogear>${save.noGear ? 'Off' : 'On'}</button></div>
    <button class="goal" data-boss="${B.id}" ${ok ? '' : 'disabled'}>${ok ? 'Summon' : pickB > top ? 'Closed for now' : `Resting, back in ${mmss(rest)}`}</button>`, at != null);
  each('[data-kind]', d => { special = !!d.kind; openArena(); }); each('[data-b]', d => openArena(+d.b)); each('[data-turn]', d => openArena((pg + +d.turn) * BPAGE)); each('[data-boss]', d => go({ boss: +d.boss }));
  each('[data-nogear]', () => { save.noGear = !save.noGear; store(); openArena(pickB); });
}

function heroHtml(t, keep) {   // the hero window's page t; the skills page is index.html's, the same in both games
  if (!keep) delArm = false;
  return t === 'gear' ? gearHtml()
    : t === 'heroes' ? `<p>Each hero keeps its own level, skills, gear, bag and gold. Only the hero you're playing hunts while you're away.</p>` + acct.heroes.map(h => {
      const lv = h.id === acct.active ? save.lvl : read(localStorage, keyOf(h.id))?.lvl || 1;
      return `<div class="row"><span>${CLASSES[h.cls].name} <em>level ${fmt(lv)}</em></span>${h.id === acct.active ? '<b>Playing</b>' : `<button data-play="${h.id}">Play</button>`}</div>`;
    }).join('') + `<p>Create a hero</p>` + Object.entries(CLASSES).map(([c, C]) => `<div class="row"><span>${C.name} <em>${C.about}</em></span><button data-new="${c}">Create</button></div>`).join('')
    : `<div class="row"><span>Attack <em>(base + gear + 1) × (1 + attack %) − 1</em></span><b>${fmt(attack())}</b></div>
      <div class="row"><span>Intelligence <em>+1 attack each</em></span><b>${fmt(intel())}</b></div>
      <div class="row"><span>Permanent attack <em>flat, added to base attack · 2.5% chance a kill from zone 11</em></span><b>${fmt(save.perm)}</b></div>
      <div class="row"><span>Agility <em>+0.1% attack speed each</em></span><b>${fmt(agi())}</b></div>
      <div class="row"><span>Attack speed</span><b>${(1 / interval()).toFixed(2)} hits/s</b></div>
      <div class="row"><span>Gold</span><b>${fmt(save.gold)}</b></div>`;
}
function wireHero(t) {   // after every page of the hero window, the skills page too
  if (t !== 'gear') pick = null;
  each('[data-play]', d => playHero(d.play));
  each('[data-new]', d => { const id = 'h' + acct.next++; acct.heroes.push({ id, cls: d.new }); playHero(id); });
  if (t === 'gear') wireGear();
}
function skillText(s) {   // when a skill fires and what it does, for the skills tab and tooltips
  const lv = lvOf(s, gear()) || 1, cd = s.cd && cdOf(s, lv), times = n => fmt(n) + '×', area = a => a.area || a.areaL || a.line ? ', area' : '', by = swapOf(s.id);
  const when = by && save.skills[by] ? `replaced by ${skillById(by).name}` : !s.chance ? (s.perm ? 'always on' : '') : s.every ? 'every hit' : s.nth ? `every ${s.nth}th hit` : s.chance < 1 ? `${+(s.chance * 100).toFixed(2)}% a hit${cd ? `, once per ${cd} s` : ''}` : `cast every ${cd} s${s.next ? ', lands with the next hit' : ''}`;
  const j = s.roll && s.roll[0], over = s.over && (s.over > 1e6 ? '' : ` for ${durOf(s.over, lv)}s`);
  const what = j ? `jackpot ${times(j.coef)} (10%) / success ${times(s.roll[1].coef)} (50%) / failure ${times(s.roll[2].coef)} (30%), area`
      + (j.then ? `; a jackpot also adds ${times(j.then.coef || j.then.all)} to every ${j.then.all ? 'skill hit' : 'basic hit, area,'} for ${j.then.over}s` : j.reset ? '; a jackpot ends every cooldown but M' : '')
    : s.dot ? `${times(s.coef)} at once and with every tick for ${s.dot}s${s.stack ? `, up to ${s.stack} stacks` : ''}` : s.hits ? `${times(s.coef)} more on each of the next ${s.hits} hits`
    : s.pick ? s.pick.map(a => `${a.name} ${times(a.coef)}${area(a)}`).join(' / ')
    : s.coef ? `${times(s.coef)} attack${s.over ? (s.per || s.summon ? '' : ' each hit') + over : ''}${s.others ? `, ${times(s.others.coef)} to the crowd around you` : ''}${s.multi ? ` over ${s.multi[0]} hits` : ''}${s.ph ? `, ×${s.ph[0]} with the phantom out` : ''}${area(s)}` : '';
  return [when, what, s.haste && s.haste[3] ? `attack speed +34% for ${s.haste[2]}s` : '', s.note].filter(Boolean).join(' · ');
}
function drawItems() {
  document.getElementById('items').innerHTML = save.eq.slice(0, 6).map(it => { const f = it && info(it); return `<button class="item ${f && f.kind === 'boss' ? 'boss' : ''}" title="${f ? f.name : 'Empty'}">${f ? `<svg viewBox="0 0 24 24">${ICON[f.icon]}</svg>` : ''}${it && it.p ? `<small>+${it.p}</small>` : ''}</button>`; }).join('');
}
const logRates = g => line('Critical hit', g.crit > 0 ? `${+(g.critp * 100).toFixed(1)}% · ×${g.crit < 100 ? +g.crit.toFixed(2) : fmt(g.crit)}` : 'none') + line('Extra skill hit', g.proc > 0 ? `${+(g.procp * 100).toFixed(1)}% · ${g.proc < 100 ? +g.proc.toFixed(2) : fmt(g.proc)}× attack` : 'none') + line('Damage bonuses', `basic ${pct(g.basic)} · skill ${pct(g.skill)} · all ${pct(g.all)}${g.allx ? ' · all again ' + pct(g.allx) : ''}${g.skillx ? ' · skill again ' + pct(g.skillx) : ''}${g.basicx ? ' · basic again ' + pct(g.basicx) : ''}`);

return { openZones, openArena, openShop, openForge, heroTabs: ['hero', 'gear', 'skills', 'heroes'], heroHtml, wireHero, skillText, lootText: B => lootText(B) + (save.noGear ? ' · equipment drops off' : ''), logRates, drawItems };
}
