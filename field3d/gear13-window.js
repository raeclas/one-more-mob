// The Gear window: two tabs, Gear and Enhance, as in tools/ui-mock-gear. index.html uses this only for the 13-slot gear.
import { fmt, info, ODDS, STAT, pctText, attack, itemLevel, bestBoss, addBag } from './rules.js';
import { BOSSES, SPECIAL, EQ, EQNAME } from './data.js';
import * as N from './gear13.js';
import { statName } from './gear13-ui.js';

const W = '#panel.gw', CSS = `
${W}{--up:#7fdc8a;--down:#ff9a8a;place-items:center;padding:0}
${W} .box{width:min(960px,calc(100vw - 32px));height:min(700px,calc(100vh - var(--barH,0px) - 32px));max-height:none;padding:0;overflow:hidden;border-radius:14px;box-shadow:0 18px 50px #0b142880}
${W} #pbody{display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto minmax(0,1fr);height:100%;min-height:0;overflow:hidden;font-size:14px;line-height:1.4}
${W} button{font:600 14px system-ui,"Segoe UI",sans-serif;padding:0;border-radius:8px}
${W} header{display:flex;align-items:center;gap:10px;padding:10px 58px 0 16px}
${W} nav{display:flex;gap:4px;flex:1}
${W} nav button{height:46px;padding:0 20px;background:none;border:0;border-radius:0;border-bottom:3px solid transparent;font:var(--head);font-size:18px;color:var(--dim)}
${W} nav button.on{color:var(--ink);border-color:var(--acc)}
${W} .gold{display:flex;align-items:center;gap:6px;font:var(--head);font-size:16px;color:var(--acc);white-space:nowrap}
${W} .gold::before{content:"";width:14px;height:14px;border-radius:50%;background:var(--acc);box-shadow:inset 0 0 0 2px var(--bg),0 0 0 1.5px var(--acc)}
${W} .lvl{display:flex;align-items:center;gap:12px;padding:10px 16px;border-top:1px solid var(--line);border-bottom:1px solid var(--line);font-size:13px;color:var(--dim);margin-top:-1px}
${W} .lvl b{font:var(--head);font-size:16px;color:var(--ink)}
${W} .lvl .bar{flex:1;min-width:30px;height:8px;border-radius:4px;background:#0c1016;overflow:hidden}${W} .lvl .bar i{display:block;height:100%;background:var(--acc);transition:width .35s}
${W} main{display:grid;grid-template-columns:minmax(300px,420px) minmax(0,1fr);grid-template-rows:minmax(0,1fr);min-height:0}
${W} .left,${W} .right{min-height:0;overflow:auto;padding:14px 16px;scrollbar-width:thin;scrollbar-color:var(--line2) transparent;touch-action:pan-y}
${W} .left{border-right:1px solid var(--line)}
${W} .it{position:relative;width:100%;aspect-ratio:1;padding:0;display:grid;place-items:center;border:1px solid #7a6230;border-radius:8px;background:var(--bg2);overflow:hidden}
${W} .it img{width:78%;height:78%;object-fit:contain}${W} .it svg.ic{width:60%;height:60%}
${W} .it i,${W} .it b{position:absolute;font-style:normal;font-size:12px;line-height:16px;padding:0 4px;border-radius:4px;background:#0c1016d9}
${W} .it i{left:2px;top:2px;color:var(--dim)}${W} .it b{right:2px;bottom:2px;color:var(--acc)}
${W} .it.sp{border-color:#2f6a80}${W} .it.none{border-style:dashed;border-color:var(--line2);background:none}${W} .it.none img{filter:brightness(0) invert(1);opacity:.14}${W} .it.none svg.ic{opacity:.25}
${W} .it.on{outline:2px solid var(--acc);outline-offset:-2px;background:#3a3222}
${W} .it .new{position:absolute;right:3px;top:3px;width:0;height:0;border:6px solid transparent;border-bottom:9px solid var(--up);border-top:0}
${W} .it .lk{position:absolute;left:3px;bottom:3px;width:16px;height:16px;fill:var(--ink)}
${W} .doll{display:grid;grid-template-columns:62px 1fr 62px;gap:10px}
${W} .col{display:grid;gap:6px;align-content:start}${W} .sl{display:grid;text-align:center;font-size:11px;color:var(--dim);line-height:1.15}
${W} .fig{position:relative;min-height:0;border-radius:12px;overflow:hidden;background:radial-gradient(ellipse at 50% 96%,#cfe6ff 0,#6f9fe0 34%,#2c4a86 72%,#1d2c50)}
${W} .fig img.h{position:absolute;inset:14px 4px 92px;width:calc(100% - 8px);height:calc(100% - 106px);object-fit:contain;object-position:bottom}
${W} .low{position:absolute;left:4px;right:4px;bottom:8px;display:flex;justify-content:center;gap:8px}${W} .low .sl{width:56px;color:#13264a;font-weight:600}${W} .low .it{background:#141922d9}${W} .low .it.on{background:#3a3222}
${W} .tot{display:flex;justify-content:space-between;align-items:baseline;margin-top:6px;color:var(--dim)}${W} .tot b{font:var(--head);font-size:20px;color:var(--ink)}
${W} .cmp{display:grid;grid-template-columns:1fr 1fr;gap:8px}
${W} .card{display:grid;grid-template-columns:56px 1fr;gap:2px 12px;align-items:center;min-width:0;padding:10px;background:var(--bg2);border:1px solid var(--line);border-radius:10px;text-align:left}
${W} .card .it{grid-row:span 2}${W} .card em{font-style:normal;font-weight:400;font-size:12px;color:var(--dim);align-self:end}${W} .card strong{font:var(--head);font-size:15px;align-self:start}
${W} button.card.on{border-color:var(--acc)}
${W} .card.empty{display:flex;color:var(--dim);font-size:13px}
${W} .st{display:flex;justify-content:space-between;gap:10px;padding:9px 2px;font-size:14px;border-bottom:1px solid var(--line)}${W} .st span{color:var(--dim)}${W} .st small{display:block;margin-top:2px;font-size:12px;line-height:1.35}${W} .st b{flex:none;font:700 14px system-ui,"Segoe UI",sans-serif;text-align:right}
${W} .st s{text-decoration:none;color:var(--dim);font-weight:400}${W} .st b .up{color:var(--up)}${W} .st b .down{color:var(--down)}
${W} .acts{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 16px}${W} .acts button{flex:1;min-width:80px;height:46px;padding:0 6px}
${W} .acts button.warn{border-color:var(--down);color:var(--down)}
${W} .go{background:var(--acc);border-color:var(--acc);color:#1b1508}
${W} .hd{display:flex;align-items:center;gap:8px;margin-bottom:8px;min-height:40px}${W} .hd h2{flex:1;margin:0;font:var(--head);font-size:16px}${W} .hd button{height:40px;padding:0 14px;font-size:13px}
${W} .bag{display:grid;grid-template-columns:repeat(auto-fill,minmax(56px,1fr));gap:6px;margin:0}${W} .bag .hole{aspect-ratio:1;border:1px solid var(--line);border-radius:8px}
${W} .note{color:var(--dim);font-size:13px;margin:8px 0}
${W} .left.forge{display:flex;flex-direction:column;gap:10px;overflow:hidden}
${W} .pic{position:relative;flex:1 1 0;min-height:180px;border-radius:12px;overflow:hidden;background:radial-gradient(ellipse at 50% 90%,#cfe6ff 0,#6f9fe0 34%,#2c4a86 72%,#1d2c50)}
${W} .pic img{position:absolute;inset:10px 6px 4px;width:calc(100% - 12px);height:calc(100% - 14px);object-fit:contain;object-position:50% 100%}
${W} .tiles{flex:0 1 auto;min-height:56px;overflow:auto;display:grid;grid-template-columns:repeat(6,1fr);gap:6px;align-content:start;scrollbar-width:thin;scrollbar-color:var(--line2) transparent;touch-action:pan-y}
${W} .stage{display:grid;grid-template-columns:132px minmax(0,1fr);gap:18px;align-items:center;padding:18px;border-radius:12px;background:radial-gradient(circle at 84px 50%,#4b6fae 0,#26375c 46%,#161b22 100%)}
${W} .stage .big{width:132px;height:132px;display:grid;place-items:center}${W} .stage .big img{width:124px;height:124px;object-fit:contain;filter:drop-shadow(0 6px 10px #0008)}
${W} .stage h2{margin:0;font:var(--head);font-size:20px}${W} .stage .plus{font:var(--head);font-size:28px;margin-top:4px}${W} .stage .plus s{text-decoration:none;color:#c3cde0}${W} .stage .plus em{font-style:normal;color:var(--acc)}
${W} .pips{display:grid;grid-template-columns:repeat(20,1fr);gap:3px;margin:14px 0 6px}${W} .pips i{height:8px;border-radius:2px;background:#0c1016;box-shadow:inset 0 0 0 1px var(--line2)}${W} .pips i.f{background:var(--acc);box-shadow:none}${W} .pips i.n{box-shadow:inset 0 0 0 1.5px var(--acc)}
${W} .odds{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:12px 0}${W} .odds div{padding:8px 10px;background:var(--bg2);border-radius:8px;font-size:12px;color:var(--dim)}${W} .odds b{display:block;font:var(--head);font-size:18px;color:var(--ink)}
${W} .say{min-height:24px;margin:2px 0;font-size:14px;font-weight:600;color:var(--ink)}
${W} .foot{margin-top:14px;padding-top:14px;border-top:1px solid var(--line)}${W} .foot button{width:100%;min-height:54px;padding:6px}${W} .foot small{display:block;font-weight:400;font-size:12px;color:var(--dim)}
${W} .big.win img{animation:gw-win .5s}${W} .big.lose img{animation:gw-lose .25s}@keyframes gw-win{30%{transform:scale(1.18);filter:brightness(2) drop-shadow(0 0 18px #ffd670)}}@keyframes gw-lose{25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
@media (prefers-reduced-motion:reduce){${W} *{animation:none!important;transition:none!important}}
@media (max-width:760px){
  ${W}{place-items:end stretch}
  ${W} .box{width:100%;height:min(92dvh,calc(100dvh - var(--barH,0px)));border-radius:14px 14px 0 0;border-width:1px 0 0}
  ${W} header{padding:6px 56px 0 8px;gap:4px}${W} nav button{padding:0 13px;font-size:17px}${W} .lvl{padding:8px 14px;gap:10px}
  ${W} main{display:block;overflow:auto;padding-bottom:var(--sb);touch-action:pan-y}
  ${W} .left,${W} .right{overflow:visible;padding:12px 14px}${W} .left{border:0}${W} .right{padding-top:0}
  ${W} .left.forge{flex-direction:row;gap:8px;overflow:visible}${W} .pic{flex:0 0 116px;min-height:200px}${W} .tiles{flex:1;min-width:0;overflow:visible;grid-template-columns:repeat(4,1fr);gap:4px}
  ${W} .doll{grid-template-columns:54px 1fr 54px;gap:8px}${W} .col{gap:4px}${W} .sl{font-size:10px}${W} .low .sl{width:48px}
  ${W} .card{grid-template-columns:44px 1fr;gap:0 8px;padding:8px}${W} .card strong{font-size:13px}
  ${W} .stage{grid-template-columns:84px minmax(0,1fr);gap:12px;padding:12px;background:radial-gradient(circle at 54px 50%,#4b6fae 0,#26375c 46%,#161b22 100%)}${W} .stage .big,${W} .stage .big img{width:84px;height:84px}${W} .stage h2{font-size:17px}${W} .stage .plus{font-size:24px}
}`;

const LEFT = ['head', 'shoulder', 'top', 'belt', 'bottom', 'shoes'], RIGHT = ['weapon', 'sub', 'earrings', 'necklace', 'bracelet', 'ring'];
const SVG = { tal: '<path class="ln" d="M7 3h10v18l-5-3-5 3z"/><path class="ln" d="M10 8h4M10 12h4"/>', ins: '<circle class="ln" cx="12" cy="9.5" r="6"/><path class="ln" d="M9 15l-2 6 5-2 5 2-2-6"/>' };
const slotName = i => N.SLOTS[i]?.name || EQNAME[EQ[i]];
const slotOf = it => EQ.indexOf(info(it).slot);
const pic = i => N.SLOTS[i] ? `<img src="assets/icons/slime-king-${N.SLOTS[i].icon}.png" alt="">` : `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${SVG[EQ[i]]}</svg>`;
const SMITH = '<div class="pic"><img src="assets/portraits/smith.webp" alt="The smith"></div>';
// spans inside: a tile also sits inside the card buttons
const tile = (it, i, attr = '', cls = '', tag = 'button', label = '') => { const f = it && info(it); return `<${tag} class="it ${it ? '' : 'none'} ${N.SLOTS[i]?.extra ? 'sp' : ''} ${cls}" ${attr} ${tag === 'button' ? `aria-label="${label || (f ? f.name + (it.l ? ', locked' : '') + (cls.includes('hint') ? ', upgrade' : '') : slotName(i) + ', empty')}"` : ''}>${pic(i)}${f ? `${f.tier ? `<i>${f.tier}</i>` : ''}${it.p ? `<b>+${it.p}</b>` : ''}` : ''}${it?.l ? '<svg class="lk" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3h1v9H6v-9zm2 0h6V8a3 3 0 0 0-6 0z"/></svg>' : ''}${cls.includes('hint') ? '<span class="new"></span>' : ''}</${tag}>`; };
const val = (k, v) => STAT[k][1](v || 0);
const stats = (st, old) => Object.keys({ ...old, ...st }).filter(k => st[k] || old?.[k]).map(k => { const a = old?.[k] || 0, b = st[k] || 0; return `<div class="st"><span>${statName(k)}</span><b>${old ? `<s>${val(k, a)} → </s><span class="${b > a ? 'up' : b < a ? 'down' : ''}">${val(k, b)}</span>` : val(k, b)}</b></div>`; }).join('');
const lvRow = (it, was) => { const a = was ? N.level(was) : 0, b = N.level(it || was); return `<div class="st"><span>Item level</span><b>${it ? `<s>${a} → </s><span class="${b > a ? 'up' : b < a ? 'down' : ''}">${b}</span>` : b}</b></div>`; };
const source = i => {   // where an empty slot's piece comes from; talismans have no one place
  if (!N.SLOTS[i]) return '';
  const list = N.SLOTS[i].extra ? SPECIAL.filter(B => !B.aura13) : BOSSES;
  return list.find(B => N.keysOf(B).some(k => k.endsWith('.' + i)))?.name;
};

export function makeGear(x) {
  const { save } = x;
  document.head.insertAdjacentHTML('beforeend', `<style>${CSS}</style>`);
  // look: the bag piece being compared (held by reference, so it stays right when things move); own: the buttons act on the worn one instead
  let tab = 'gear', slot = 0, look, own = false, sel = null, said = '', mood = '', msg = '', armed = null;
  let bagList = [], forgeList = [];   // what the last draw showed, so a tap means the piece that was on screen

  // never lowers the item level
  const better = it => { const was = save.eq[slotOf(it)]; return !was || (info(it).st.atk || 0) > (info(was).st.atk || 0) && N.level(it) >= N.level(was); };
  const spare = i => save.bag.filter(it => it && slotOf(it) === i).sort((a, b) => (info(b).st.atk || 0) - (info(a).st.atk || 0));
  const upgrade = () => save.bag.some(it => it && better(it));
  const worth = it => !!it && !!info(it).cost;   // can be enhanced
  const held = it => save.eq.includes(it) || save.bag.includes(it);
  const lowest = () => save.eq.filter(worth).sort((a, b) => a.p - b.p)[0];
  const twin = it => it.k[0] === 'c' && it.p < 6 && [...save.eq, ...save.bag].find(o => o && o !== it && o.k === it.k && o.p === it.p);
  // the chosen piece: the bag one, unless the worn card was tapped
  const chosen = () => look && !own ? look : save.eq[slot];

  function card(it, title, side) {
    if (!it) { const from = source(slot); return `<div class="card empty">${N.SLOTS[slot]?.id === 'aura' ? 'Extreme bosses drop Auras.' : `Nothing worn here yet.${from ? ` Comes from ${from}.` : ''}`}</div>`; }
    const both = look && save.eq[slot], tag = both ? 'button' : 'div', on = (side === 'worn') === own;   // two pieces on show: tap one to act on it
    return `<${tag} class="card ${both && on ? 'on' : ''}" ${both ? `data-gw="card" data-v="${side}" aria-pressed="${on}"` : ''}>${tile(it, slot, '', '', 'span')}<em>${title}</em><strong>${info(it).name}</strong></${tag}>`;
  }
  function gearTab() {
    const sl = id => { const i = EQ.indexOf(id); return `<div class="sl">${tile(save.eq[i], i, `data-gw="slot" data-v="${i}"`, (slot === i ? 'on ' : '') + (spare(i).some(better) ? 'hint' : ''))}${slotName(i)}</div>`; };
    const worn = save.eq[slot], list = spare(slot), c = chosen(), note = msg; msg = '';
    bagList = [...list, ...save.bag.filter(it => it && !list.includes(it))];
    const btn = (a, t, cls = '', off = false) => `<button data-gw="${a}" class="${cls}" ${off ? 'disabled' : ''}>${t}</button>`;
    const acts = !c || info(c).kind === 'aura' ? '' : (c === worn ? btn('off', 'Take off') : btn('wear', 'Wear', 'go'))
      + (worth(c) ? btn('enh', 'Enhance') : '') + btn('lock', c.l ? 'Unlock' : 'Lock')
      + (c === worn ? '' : btn('del', armed === c ? 'Tap again to delete' : 'Delete', armed === c ? 'warn' : '', !!c.l)) + (twin(c) ? btn('join', 'Combine') : '');
    return `<section class="left" data-keep><div class="doll"><div class="col">${LEFT.map(sl).join('')}</div>
      <div class="fig"><img class="h" src="assets/heroes/omniblade-full.png" alt="Your hero"><div class="low">${['aura', 'tal', 'ins'].map(sl).join('')}</div></div>
      <div class="col">${RIGHT.map(sl).join('')}</div></div>
      <div class="tot"><span>Attack</span><b>${fmt(attack())}</b></div></section>
    <section class="right" data-keep><div class="hd"><h2>${slotName(slot)}</h2><button data-gw="best" ${upgrade() ? '' : 'disabled'}>Wear all upgrades</button></div>
      <div class="cmp">${card(worn, 'Worn', 'worn')}${look ? card(look, 'In your bag', 'bag') : `<div class="card empty">${list.length ? 'Tap a piece below to compare it.' : 'No spare piece in your bag.'}</div>`}</div>
      ${look ? stats(info(look).st, worn ? info(worn).st : {}) : worn ? stats(info(worn).st) : ''}${slot < 8 && (look || worn) ? lvRow(look, worn) : ''}
      ${look && worn && worn.p > look.p && worth(look) ? `<p class="note">At +${worn.p}, like the one you wear: ${val('atk', info({ ...look, p: worn.p }).st.atk)} Attack.</p>` : ''}
      <div class="acts">${acts}</div>${note ? `<p class="note" role="status">${note}</p>` : ''}
      <div class="hd"><h2>Bag</h2><span class="note">${save.bag.filter(Boolean).length} of ${save.bag.length}</span></div>
      <div class="bag">${bagList.map((it, n) => tile(it, slotOf(it), `data-gw="bag" data-v="${n}"`, (it === look ? 'on ' : '') + (better(it) ? 'hint' : ''))).join('')}${'<div class="hole"></div>'.repeat(Math.max(0, Math.min(5, save.bag.length - bagList.length)))}</div></section>`;
  }

  function enhTab() {
    if (!worth(sel) || !held(sel)) sel = save.eq.find(worth) || save.bag.find(worth) || null;
    if (!sel) return `<section class="left forge">${SMITH}<div class="tiles" data-keep></div></section><section class="right" data-keep><p class="note">Nothing to enhance yet.</p></section>`;
    forgeList = [...save.eq.filter(worth), ...(save.bag.includes(sel) ? [sel] : [])];
    const f = info(sel), i = slotOf(sel), max = sel.p >= 20, poor = save.gold < f.cost, off = max || poor ? 'disabled' : '', lo = lowest();
    const tiles = forgeList.map((it, n) => tile(it, slotOf(it), `data-gw="sel" data-v="${n}" aria-pressed="${it === sel}"`, it === sel ? 'on' : '', 'button', info(it).name + (save.bag.includes(it) ? ', in your bag' : ''))).join('');
    const even = !lo ? '' : lo.p >= 20 ? '<button disabled>Everything you wear is at +20</button>'
      : `<button data-gw="even" ${save.gold >= info(lo).cost ? '' : 'disabled'}>Raise your lowest: ${slotName(slotOf(lo))} to +${lo.p + 1}<small>${fmt(info(lo).cost)} gold a try, until it works</small></button>`;
    return `<section class="left forge">${SMITH}<div class="tiles" data-keep>${tiles}</div></section>
    <section class="right" data-keep><div class="stage"><div class="big ${mood}">${pic(i)}</div><div><h2>${f.tier ? `Tier ${f.tier} ${slotName(i)}` : f.name.replace(/ \+\d+$/, '')}</h2><small>${save.bag.includes(sel) ? 'In your bag' : 'Worn'}</small><div class="plus">${max ? '<em>+20</em>' : `<s>+${sel.p} to</s> <em>+${sel.p + 1}</em>`}</div></div></div>
      <div class="pips" aria-hidden="true">${Array.from({ length: 20 }, (_, n) => `<i class="${n < sel.p ? 'f' : n === sel.p ? 'n' : ''}"></i>`).join('')}</div>
      ${max ? stats(f.st) : stats(info({ ...sel, p: sel.p + 1 }).st, f.st)}
      <div class="odds"><div>Chance<b>${max ? 'Done' : pctText(ODDS(sel.p, f.odds))}</b></div><div>Gold a try<b>${fmt(f.cost)}</b></div><div>Enough gold for<b>${fmt(Math.floor(save.gold / f.cost))} tries</b></div></div>
      <p class="say" role="status">${said || (poor && !max ? 'Not enough gold.' : '')}</p>
      <div class="acts"><button data-gw="try" data-v="1" ${off}>Try once</button><button data-gw="try" data-v="10" ${off}>Try 10</button><button class="go" data-gw="try" data-v="0" ${off}>Until it works</button></div>
      ${even ? `<div class="foot">${even}</div>` : ''}<p class="note">A failed try only costs gold.</p></section>`;
  }

  function draw(keep) {
    if (look === undefined) look = spare(slot)[0] || null;
    if (look && !save.bag.includes(look)) look = null;
    if (!look) own = false;
    const lv = itemLevel(), next = BOSSES[bestBoss() + 1], from = next?.id ? BOSSES[next.id - 1].need : 0;
    const main = tab === 'gear' ? gearTab() : enhTab();
    x.show(`<header><nav role="tablist">${[['gear', 'Gear'], ['enhance', 'Enhance']].map(([k, t]) => `<button role="tab" aria-selected="${k === tab}" class="${k === tab ? 'on' : ''}" data-gw="tab" data-v="${k}">${t}</button>`).join('')}</nav><div class="gold" aria-label="Gold">${fmt(save.gold)}</div></header>
      <div class="lvl"><span>Item level <b>${fmt(lv)}</b></span>${next ? `<div class="bar"><i style="width:${Math.max(0, Math.min(100, (lv - from) / (next.need - from || 1) * 100))}%"></i></div><span>${next.name} opens at <b>${fmt(next.need)}</b></span>` : ''}</div>
      <main data-keep>${main}</main>`, keep, 'gw', 'gear');
    mood = '';
    if (tab === 'enhance' && (!keep || innerWidth > 760)) x.pbody.querySelector('.tiles .on')?.scrollIntoView({ block: 'nearest' });
  }
  function open(t, keep) { if (t) tab = t; if (!keep) { said = msg = ''; armed = null; } draw(keep); }
  function openItem(it) { sel = it; open('enhance'); }

  function wear(it) { const i = slotOf(it), j = save.bag.indexOf(it); if (j < 0) return; save.bag[j] = save.eq[i] || null; save.eq[i] = it; }
  function forge(it, n) {   // n 0: until one + is gained or the gold runs out
    const f = info(it); let t = 0, w = 0;
    while (t < (n || 2e5) && it.p < 20 && save.gold >= f.cost && (n || !w)) { save.gold -= f.cost; t++; if (Math.random() < ODDS(it.p, f.odds)) { it.p++; w++; } }
    mood = w ? 'win' : 'lose'; if (w) x.sparkle(w, it.p);
    const c = `${fmt(t)} ${t === 1 ? 'try' : 'tries'}`; return w ? `Now +${it.p}, after ${c}.` : `No luck in ${c}.`;
  }
  function join(it) {   // two identical talismans make the next +; the result stays where the worn one was
    const o = twin(it); if (!o) return;
    const keep = save.eq.includes(o) ? o : it, gone = keep === o ? it : o, made = Object.assign({ k: it.k, p: it.p + 1 }, it.l || o.l ? { l: 1 } : {});
    for (const list of [save.eq, save.bag]) for (let n = 0; n < list.length; n++) { if (list[n] === keep) list[n] = made; else if (list[n] === gone) list[n] = null; }
    slot = slotOf(made); own = save.eq[slot] === made; look = own ? null : made; msg = `Combined into ${info(made).name}.`;
  }

  // one listener for good: the buttons are marked data-gw, and it only acts while the panel is this window
  x.pbody.addEventListener('click', e => {
    const b = e.target.closest('button'), a = b?.dataset.gw, v = b?.dataset.v;
    if (!a || b.disabled || !x.pbody.closest('#panel').classList.contains('gw')) return;
    if (look && !save.bag.includes(look)) look = null;   // it may have moved since the draw
    const c = chosen();
    if (a !== 'del') armed = null;
    if (a === 'tab') { said = ''; return open(v); }
    if (a === 'enh') { said = ''; return openItem(c); }
    if (a === 'slot') { slot = +v; look = spare(slot)[0] || null; own = false; }
    else if (a === 'bag') { const it = bagList[+v]; if (save.bag.includes(it)) { look = it; slot = slotOf(it); own = false; } }
    else if (a === 'card') own = v === 'worn';
    else if (a === 'sel') { sel = forgeList[+v]; said = ''; }
    else {
      if (a === 'wear' && look) { wear(look); look = null; }
      else if (a === 'off' && c && c === save.eq[slot]) { if (addBag(c)) { save.eq[slot] = null; look = c; own = false; } else msg = 'Your bag is full.'; }
      else if (a === 'lock' && c) { if (c.l) delete c.l; else c.l = 1; }
      else if (a === 'del' && c && !c.l && save.bag.includes(c)) { if (armed !== c) armed = c; else { save.bag[save.bag.indexOf(c)] = null; armed = look = null; } }   // a second tap confirms
      else if (a === 'join' && c) join(c);
      else if (a === 'best') { for (const it of [...save.bag]) if (it && better(it)) wear(it); look = null; }
      else if (a === 'try' && worth(sel) && held(sel)) said = forge(sel, +v);
      else if (a === 'even' && lowest()) { sel = lowest(); said = `${slotName(slotOf(sel))}: ${forge(sel, 0)}`; }
      x.store(); x.drawLevel();
    }
    draw(true);
    if (a === 'sel') x.pbody.querySelector('.stage')?.scrollIntoView({ block: 'nearest' });
    if ((a === 'slot' || a === 'bag') && innerWidth <= 760) {   // on a phone the comparison sits under the hero: bring it up if it is out of view
      const m = x.pbody.querySelector('main'), h = x.pbody.querySelector('.right .hd'), cmp = x.pbody.querySelector('.right .cmp');
      if (m && h && cmp) { const M = m.getBoundingClientRect(), top = h.getBoundingClientRect().top; if (top < M.top || cmp.getBoundingClientRect().bottom > M.bottom) m.scrollBy({ top: top - M.top, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
    }
  });
  return { open, openItem, upgrade };
}
