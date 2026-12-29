// Zones, bosses and shop as in the approved mockup (tools/ui-mock-gear): a big picture on the left, the window's content on the right.
import { fmt, info, gear, itemLevel, bestBoss, curB, skillById, pctText, MAXLV, isOpen, lockText, permGain } from './rules.js';
import { AREAS, BOSSES, SPECIAL, SP, CHARMS, MOBNAME, SHOP, ZONES } from './data.js';
import * as N from './gear13.js';

const P = '#panel.pl';
const CSS = `
${P}{place-items:center;padding:0}
${P} .box{width:min(920px,calc(100vw - 32px));height:min(600px,calc(100vh - var(--barH) - 32px));max-height:calc(100vh - var(--barH) - 32px);display:flex;flex-direction:column;padding:0;overflow:hidden;border-radius:14px}
${P} #pbody{flex:1;height:100%;min-height:0;overflow:hidden;display:grid;grid-template-columns:380px minmax(0,1fr);grid-template-rows:minmax(0,1fr)}
${P} .pic{position:relative;overflow:hidden;background:radial-gradient(ellipse at 50% 90%,#cfe6ff 0,#6f9fe0 34%,#2c4a86 72%,#1d2c50)}
${P} .pic img{position:absolute;inset:20px 16px;width:calc(100% - 32px);height:calc(100% - 40px);object-fit:contain;object-position:bottom;filter:drop-shadow(0 8px 10px #0d1a3a70);animation:pl-come .3s ease-out}
${P} .pic.slim{background:radial-gradient(ellipse at 50% 90%,#e6f7cf 0,#8ccf7a 32%,#3b7f6c 70%,#1f4450)}
${P} .pic.slim img{inset:20px 24px;width:calc(100% - 48px);object-position:50% 62%}
${P} .pic.tall img{inset:16px 2px;width:calc(100% - 4px);height:calc(100% - 32px)}
${P} .pic.tall .pair img{width:86%;inset:16px auto 16px -19%}${P} .pic.tall .pair img+img{inset:16px -19% 16px auto}
${P} .pic.still img{animation:none}
${P} .pic.none{display:grid;place-items:center;background:repeating-conic-gradient(#e83fd0 0 25%,#141018 0 50%) 0 0/64px 64px}
${P} .pic.none b{width:96px;height:96px;display:grid;place-items:center;border-radius:50%;background:#0f1217;font:var(--head);font-size:52px}
@keyframes pl-come{from{transform:translateY(10px)}}
@media (prefers-reduced-motion:reduce){${P} .pic img{animation:none!important}}
${P} #pclose{z-index:2}
${P} .body{display:grid;grid-template-rows:auto minmax(0,1fr) auto;min-height:0;min-width:0}
${P} .who{display:flex;align-items:center;gap:12px;min-height:68px;padding:10px 56px 10px 16px;border-bottom:1px solid var(--line)}
${P} .who h2{margin:0;font:var(--head);font-size:20px}${P} .who h2 small{display:block;font-family:inherit;font-weight:400;font-size:13px;color:var(--dim)}
${P} .bust{width:64px;height:64px;flex:none;border-radius:50%;border:2px solid var(--line2);background:#3a5a94 no-repeat}
${P} .scroll{overflow:auto;min-height:0;padding:14px 16px;scrollbar-width:thin;scrollbar-color:var(--line2) transparent;touch-action:pan-y}
${P} .scroll h3{scroll-margin-bottom:130px;margin:0 0 4px;font:var(--head);font-size:22px}
${P} .pager{margin:0 0 10px}
${P} .three{margin-bottom:10px}${P} .three button{min-width:0;min-height:44px;padding:4px;font-size:12px;font-weight:400;color:var(--dim)}${P} .three b{display:block;font-size:13px;color:var(--ink)}
${P} .tabs{display:flex;gap:6px;margin:0 0 10px;padding:0;border:0}${P} .tabs button{flex:1;min-width:0;min-height:40px;padding:0 4px}
${P} .tabs .on,${P} .nums .sel{border-color:var(--acc);background:#3a3222;color:var(--acc)}
${P} .nums{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin:0 0 16px}${P} .nums button{height:44px;padding:0}
${P} .nums .off{opacity:.45}${P} .nums .here{background:var(--acc);border-color:var(--acc);color:#1b1508}${P} .nums .here.sel{outline:2px solid var(--ink);outline-offset:-3px}
${P} .row{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0;padding:9px 2px;border-bottom:1px solid var(--line)}
${P} .row span{color:var(--dim)}${P} .row em{font-size:12px}${P} .row b{font-variant-numeric:tabular-nums;text-align:right}${P} .row button{flex:none;min-width:56px;height:40px}
${P} .set{display:grid;grid-template-columns:repeat(8,1fr);gap:6px;margin:10px 0}
${P} .set button{position:relative;width:100%;min-width:0;min-height:40px;aspect-ratio:1;padding:0;display:grid;place-items:center;overflow:hidden;border-color:#7a6230;opacity:1;cursor:default}
${P} .set img{width:78%;height:78%;object-fit:contain}
${P} .set i{position:absolute;left:2px;top:2px;font-size:11px;font-style:normal;line-height:14px;padding:0 3px;border-radius:4px;background:#0c1016d9;color:var(--dim)}
${P} .set .dim{opacity:.4;border-color:var(--line2)}${P} .set .dim:enabled{opacity:1;border-color:var(--acc);cursor:pointer}
${P} .ware{display:grid;grid-template-columns:1fr auto;gap:12px;align-items:center;padding:10px 0;border-bottom:1px solid var(--line)}
${P} .ware small{display:block;color:var(--dim)}${P} .ware button{height:44px;padding:0 14px;min-width:118px}
${P} .do{padding:12px 16px;border-top:1px solid var(--line)}
${P} .do .goal{position:static;display:block;width:100%;height:50px;margin:0;box-shadow:none;background:var(--acc);border-color:var(--acc);color:#1b1508}
${P} .do .goal:disabled{opacity:1;background:var(--bg2);border-color:var(--line2);color:var(--ink)}
@media (max-width:760px){
${P}{place-items:end stretch}
${P} .box{width:100%;height:92dvh;max-height:92dvh;border-radius:14px 14px 0 0;padding:0}
${P} #pbody{grid-template-columns:minmax(0,1fr);grid-template-rows:290px minmax(0,1fr)}
${P}[data-page=shop] #pbody{grid-template-rows:400px minmax(0,1fr)}
${P} #pclose{background:#0f1217b3;border-radius:50%;color:var(--ink)}
${P} .pic img,${P} .pic.slim img,${P} .pic.tall img{inset:10px;width:calc(100% - 20px);height:calc(100% - 20px);object-position:50% 100%}
${P} .pic.tall img{object-position:65% 100%}
${P} .pic.tall .pair img{inset:10px auto 10px 10px;width:calc(50% - 10px);object-position:50% 100%}${P} .pic.tall .pair img+img{inset:10px 10px 10px auto}
${P} .body{grid-template-rows:minmax(0,1fr) auto}
${P} .who{position:absolute;top:0;left:0;right:0;pointer-events:none;align-items:flex-start;border:0;padding:10px 56px 28px 12px;background:linear-gradient(#0a1020b3,#0a102000);text-shadow:0 1px 3px #000}
${P} .who h2 small{color:var(--ink)}${P} .bust{display:none}
${P} .do{padding-bottom:calc(12px + var(--sb))}
${P} .set{gap:3px}${P} .set i{font-size:10px;line-height:13px}${P} .ware button{min-width:104px}
}
@media (max-width:760px) and (max-height:699px){${P} #pbody{grid-template-rows:34dvh minmax(0,1fr)}${P}[data-page=shop] #pbody{grid-template-rows:34dvh minmax(0,1fr)}}`;
// on a phone the whole body shows: every picture is contained, and the title lies over it instead of taking a row (pointer-events: the close button is under it)

const PIC = { slimePlain: 'plain', slimeSprout: 'sprout', slimeBucket: 'bucket', slimeGuard: 'potguard', courtJester: 'jester', courtGuard: 'royalguard', courtAdvisor: 'advisor', courtQueen: 'queen', courtKing: 'king' };
const SLIMES = Object.values(PIC);   // green stage; people get the blue one
Object.assign(PIC, { noble: 'noble', mage: 'lightning', acolyte: ['acolyte-f', 'acolyte-m'] });
const BUST = { guide: ['190px', '-46px -4px'], summoner: ['330px', '-140px -14px'] };
const src = n => `assets/portraits/${n}.webp`;
const pic = (n, still) => {
  const cls = still ? ' still' : '';
  if (Array.isArray(n)) return `<div class="pic tall${cls}"><div class="pair">${n.map(m => `<img src="${src(m)}" alt="">`).join('')}</div></div>`;
  return n ? `<div class="pic ${SLIMES.includes(n) ? 'slim' : 'tall'}${cls}"><img src="${src(n)}" alt=""></div>` : '<div class="pic none"><b>?</b></div>';
};
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function makePlaces(x) {
  const { save } = x;
  document.head.insertAdjacentHTML('beforeend', `<style>${CSS}</style>`);
  // face: the townsperson in the header, or none while their big picture is up (and in the shop)
  const screen = ({ page, art, face, title, who, main, go = '', keep, still }) => x.show(`${pic(art, still)}<div class="body"><div class="who">${face ? `<span class="bust" style="background-image:url(${src(face)});background-size:${BUST[face][0]};background-position:${BUST[face][1]}"></span>` : ''}<h2>${title}<small>${who}</small></h2></div><div class="scroll" data-keep>${main}</div>${go ? `<div class="do">${go}</div>` : ''}</div>`, keep, 'pl', page) || keep && page !== 'shop' && x.pbody.querySelector('.scroll h3')?.scrollIntoView({ block: 'nearest' });   // after a pick its name and first lines are in view
  const nums = (from, list, attr, cls) => `<div class="nums">${list.map((q, i) => `<button data-${attr}="${from + i}" aria-label="${q.name}" class="${cls(q, from + i)}">${from + i + 1}</button>`).join('')}</div>`;

  // --- zones: every zone by area, what the hero would earn in it, and the best one for each reward
  function openZones(at, greet) {
    const zone = x.zone(), pz = at ?? (zone ? ZONES.indexOf(zone) : ZONES.findLastIndex(isOpen)), z = ZONES[pz], ok = isOpen(z), a = AREAS.indexOf(z.area);
    const g = gear(), dps = x.power().dps * (1 + g.mobd) / (1 + g.bossd), max = save.lvl >= MAXLV, left = Math.max(0, z.cap - save.perm);
    const kills = z => 60 / (z.hp / dps + 0.7), PAY = { gold: z => (z.sure + z.roll * (0.2 + z.bag * z.bagX)) * kills(z) * (1 + g.goldx), xp: z => max ? 0 : z.xp * kills(z), perm: z => permGain(z, 1) * 0.025 * kills(z) };
    const best = k => ZONES.filter(isOpen).reduce((b, z) => PAY[k](z) > (b ? PAY[k](b) : 0) ? z : b, null);
    const short = [['gold', 'Best gold'], ['xp', 'Best EXP'], ['perm', 'Best permanent']].map(([k, t]) => { const q = best(k); return `<button ${q ? `data-z="${ZONES.indexOf(q)}"` : 'disabled'}>${t}<b>${q ? q.name : k === 'xp' && max ? 'Top level' : 'None yet'}</b></button>`; }).join('');
    const area = ZONES.filter(q => q.area === z.area), mob = MOBNAME[z.mob];
    screen({ page: 'zones', art: greet ? 'guide' : PIC[z.mob], face: greet ? null : 'guide', title: 'Zones', who: 'Zone guide', keep: at != null,
      main: `<div class="three">${short}</div>${x.pager(z.area, a, a < AREAS.length - 1)}
        ${nums(ZONES.indexOf(area[0]), area, 'z', (q, i) => `${isOpen(q) ? '' : 'off'} ${q === zone ? 'here' : ''} ${i === pz ? 'sel' : ''}`)}
        <h3>${z.name}</h3>${ok ? '' : z.req.under ? x.line('Only for', `Heroes ${lockText(z)}`) : x.line('Opens at', lockText(z).replace(/^./, c => c.toUpperCase()))}${mob && mob !== 'Monster' ? x.line('Monster', mob) : ''}${x.line('Health', fmt(z.hp))}${x.line('Time to kill', x.took(z.hp / dps))}${x.line('Gold a minute', fmt(PAY.gold(z)))}${z.xp && !max ? x.line('EXP a minute', fmt(PAY.xp(z))) : ''}${z.perm ? x.line('Permanent attack left', left ? fmt(left) : 'All collected') : ''}`,
      go: `<button class="goal" data-hunt ${ok && z !== zone ? '' : 'disabled'}>${z === zone ? 'You are here' : ok ? 'Go hunting' : z.req.under ? 'Your level is too high' : 'Not open yet'}</button>` });
    x.each('[data-z]', d => openZones(+d.z)); x.each('[data-turn]', d => openZones(ZONES.findIndex(q => q.area === AREAS[a + +d.turn]))); x.each('[data-hunt]', () => x.go(pz));
  }

  // --- bosses
  const BPAGE = 18, TABS = [['boss', 'Bosses'], ['special', 'Special bosses'], ['extreme', 'Extreme bosses']];
  let tab = 'boss';
  function openArena(at, greet) {
    const normal = tab === 'boss', list = normal ? BOSSES : SPECIAL.filter(B => !!B.aura13 === (tab === 'extreme'));
    const open = (B, i) => normal ? i <= bestBoss() : B.need <= (save.beat || 0);
    const p = Math.max(0, Math.min(list.length - 1, at ?? (normal ? Math.min(save.beat || 0, bestBoss()) : list.findLastIndex(open))));
    const B = list[p], pg = Math.floor(p / BPAGE), s = B.id - SP, rest = B.cd ? save.spT[s] : 0, isUp = open(B, p), ok = isUp && !(rest > 0), last = save.btimes[B.id]?.at(-1), tk = B.ticket && skillById(B.ticket);
    const luck = 1 + gear().luck, chance = c => pctText(Math.min(1, c * luck)), keys = N.keysOf(B);
    const has = k => save.eq.some(it => it?.k === k) ? 'worn' : save.bag.some(it => it?.k === k) ? 'in your bag' : '', can = normal && N.canTrade(save, B), lack = N.missing(save, B);
    const tile = k => { const f = info({ k, p: 0 }), h = has(k); return `<button class="${h ? '' : 'dim'}" data-gtrade="${k}" ${can && !h ? '' : 'disabled'} aria-label="${f.name}, ${h || 'not found'}"><img src="assets/icons/slime-king-${N.SLOTS.find(q => q.id === f.slot).icon}.png" alt=""><i>${f.tier}</i></button>`; };
    const drops = (normal ? x.line(`Tier ${B.id + 1} gear <em>any one of these</em>`, chance(B.drop)) + `<div class="set">${keys.map(tile).join('')}</div>`
      : keys.map(k => x.line(`${info({ k, p: 0 }).name} <em>${has(k) || (k[0] === 'a' && +(save.eq[12]?.k.slice(1) || 0) > +k.slice(1) ? 'you wear a stronger one' : 'not yet found')}</em>`, chance(B.drop))).join(''))
      + (tk ? x.line(`${tk.name} ticket`, chance(B.tk)) : '') + (B.charm ? x.line(CHARMS[B.charm[0]].name, chance(B.charm[1])) : '');
    const dup = !lack.length || !normal || !(save.dup[B.id] > 0) ? '' : x.line(`Duplicates <em>${can ? 'tap a missing piece above to trade 3 for it' : '3 buy a missing piece'}</em>`, can ? save.dup[B.id] : `${save.dup[B.id]} of ${N.TRADE}`);
    const back = save.farm[s] ?? 1;
    const rests = B.cd ? x.line('Rests after a kill', Math.round(B.cd / 60) + ' min') + `<div class="row"><span>Go back by itself when rested</span><button data-gfarm aria-pressed="${!!back}" aria-label="Go back by itself when rested">${back ? 'On' : 'Off'}</button></div>` : '';
    screen({ page: 'bosses', art: greet ? 'summoner' : PIC[B.mob], face: greet ? null : 'summoner', title: 'Bosses', who: 'Boss summoner', keep: at != null,
      main: `<div class="tabs">${TABS.map(([k, t]) => `<button data-gkind="${k}" class="${k === tab ? 'on' : ''}">${t}</button>`).join('')}</div>
        ${x.pager(`${pg * BPAGE + 1} to ${Math.min(list.length, (pg + 1) * BPAGE)}`, pg, (pg + 1) * BPAGE < list.length)}
        ${nums(pg * BPAGE, list.slice(pg * BPAGE, (pg + 1) * BPAGE), 'gb', (q, i) => `${open(q, i) ? '' : 'off'} ${x.where() === 'boss' && q === curB() ? 'here' : ''} ${i === p ? 'sel' : ''}`)}
        <h3>${B.name}</h3>${isUp || !normal ? '' : x.line('Opens', `Item level ${fmt(itemLevel())} of ${fmt(B.need)}`)}
        ${x.line('Health', fmt(B.hp))}${x.line('Time to kill', x.took(B.hp / x.power().dps))}${last ? x.line('Your last kill', last.toFixed(1) + ' s') : ''}
        <h4>Drops</h4>${drops}${dup}${rests}`,
      go: `<button class="goal" data-gboss="${B.id}" ${ok ? '' : 'disabled'}>${ok ? 'Summon' : isUp ? `Resting, back in ${mmss(rest)}` : normal ? `Opens at item level ${fmt(B.need)}` : `Opens after boss ${B.need}`}</button>` });
    x.each('[data-gkind]', d => { tab = d.gkind; openArena(); }); x.each('[data-gb]', d => openArena(+d.gb)); x.each('[data-turn]', d => openArena((pg + +d.turn) * BPAGE)); x.each('[data-gboss]', d => x.go({ boss: +d.gboss }));
    x.each('[data-gfarm]', () => { save.farm[s] = back ? 0 : 1; x.store(); openArena(p, greet); });
    x.each('[data-gtrade]', d => { const got = N.trade(save, B, d.gtrade); x.say(got ? `${got[0]}: ${got[1]}` : 'Your bag is full.'); x.store(); x.drawLevel(); openArena(p); });
  }

  // --- shop
  function openShop(keep) {
    const used = save.bag.filter(Boolean).length, full = used === save.bag.length;
    const rows = SHOP.map((d, i) => `<div class="ware"><span>${d.name}<small>${d.aspd ? `+${d.aspd(0)}% attack speed${x.owned(i) ? ' · owned' : ''}` : `+${d.atk} attack`}</small></span><button data-buy="${i}" aria-label="Buy ${d.name} for ${fmt(d.price)} gold" ${full || save.gold < d.price || d.one && x.owned(i) ? 'disabled' : ''}>${fmt(d.price)} gold</button></div>`).join('');
    screen({ page: 'shop', art: 'shop', title: 'Shop', who: 'Shopkeeper', keep, still: keep,
      main: `<p>Gold ${fmt(save.gold)} · Bag ${used} of ${save.bag.length}</p>${rows}<p>Bought items go to your bag. Wear them from Gear.</p>` });
    x.each('[data-buy]', d => x.buy(+d.buy));
  }

  return { openZones, openArena, openShop };
}
