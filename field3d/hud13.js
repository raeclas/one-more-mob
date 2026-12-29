// The bar of the 13-slot gear game: hero, skills, auto hunt and menu as four separate islands.
// It only moves the page's own nodes around, so their handlers and the ids page code writes to keep working.

const G = 'body.gear13';
const CSS = `
${G}{--up:#7fdc8a;--down:#ff9a8a}
${G} #console{left:16px;right:16px;bottom:calc(16px + var(--sb));padding:0;background:none;border:0;display:flex;align-items:stretch;gap:5px 10px;pointer-events:none}
${G} .h13isl{display:flex;align-items:center;gap:6px;min-height:76px;padding:8px;background:#0f1217ed;border:1px solid var(--line);border-radius:14px;pointer-events:auto}
${G} #inv,${G} #cmdw .lab,${G} #actsBtn{display:none}

${G} #h13hero{gap:12px;min-width:0;padding:6px 18px 6px 6px;cursor:pointer}
${G} #face{flex:none;width:62px;height:62px;border:0;border-radius:10px;background-position:50% 30%}
${G} #who{flex:0 1 210px;width:210px;min-width:0;white-space:nowrap}
${G} #who h1,${G} #who .pill{display:inline-block;margin:0}
${G} #who h1{font-size:17px}
${G} #who .pill{margin-left:8px;font-size:14px}${G} #who .pill b{font:var(--head);font-size:14px}
${G} #who .xp{margin:6px 0}
${G} #who .stats{display:flex;gap:16px}
${G} #who .st{display:flex;gap:4px;font-weight:400}
${G} #who .st svg,${G} #who .st:has(#sInt),${G} #who .st:has(#sSpd){display:none}
${G} #who .st b{font:700 12px system-ui,"Segoe UI",sans-serif}

${G} #cmdw{margin-left:auto;cursor:pointer}
${G} #cmd{display:flex;gap:6px}
${G} #cmd .cb{flex:none;width:58px;height:58px;border-radius:10px}
${G} #cmd .cb.locked,${G} #cmd .cb .hk,${G} #cmd .cb[data-h],${G} #cmd .cb::before{display:none}
${G} #cmd .cb:hover{border-color:var(--c)}
${G} #cmd .cb svg{width:28px;height:28px}
${G} #cmd .cb .pips{left:0;right:0;bottom:5px;justify-content:center;gap:3px}
${G} #cmd .cb .pips i{width:5px;height:5px}
${G} #cmd .cb.lockchip{display:block;width:auto;padding:0 12px;border-style:dashed;background:none;color:var(--dim);font-size:12px;font-weight:600;line-height:1.25}
${G} #cmd .cb.lockchip[hidden]{display:none}

${G} #console .cb.h13auto{display:flex;align-items:center;justify-content:flex-start;gap:12px;margin-right:auto;padding:8px 20px 8px 10px;text-align:left;color:var(--ink);border-color:var(--line2)}
${G} #console .cb.h13auto::before,${G} .h13auto .pips,${G} .h13auto .lbl{display:none}
${G} .h13auto .ring{flex:none;width:46px;height:46px;border-radius:50%;display:grid;place-items:center;border:2px solid var(--line2);color:var(--dim)}
${G} .h13auto svg{width:26px;height:26px}
${G} .h13auto strong{display:block;font:var(--head);font-size:15px;white-space:nowrap}
${G} .h13auto small{display:block;font-size:13px;font-weight:400;color:var(--dim)}
${G} .h13auto small::after{content:"Off"}
${G} #console .cb.h13auto.on{border-color:#4f9a5a;background:#14281aed}
${G} .h13auto.on .ring{border-color:var(--up);color:var(--up)}
${G} .h13auto.on small{color:var(--up)}${G} .h13auto.on small::after{content:"On"}
${G} .h13auto.on svg{animation:h13turn 3s linear infinite}
@keyframes h13turn{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){${G} .h13auto.on svg{animation:none}}

${G} #acts{display:flex}
${G} #acts .act{position:relative;width:64px;height:58px;gap:4px;border:0;background:none;border-radius:10px;font-size:12px}
${G} #acts .act[hidden],${G} #acts #aHeroes{display:none}
${G} #acts .act svg{width:24px;height:24px}
${G} #acts .act:hover,${G} #acts .act.on{background:var(--bg2);color:var(--ink)}
${G} #acts .act.on svg{color:var(--acc)}
${G} #acts u{position:absolute;right:12px;top:5px;width:10px;height:10px;border-radius:50%;background:var(--up);box-shadow:0 0 0 2px var(--bg)}
${G} #h13pop{position:fixed;z-index:11;width:220px;padding:6px;display:grid;background:var(--bg);border:1px solid var(--line2);border-radius:12px}
${G} #h13pop .act{height:44px;flex-direction:row;justify-content:flex-start;gap:12px;padding:0 12px;border:0;background:none;color:var(--ink);font-size:14px}
${G} #h13pop .act:hover{background:var(--bg2)}
${G} #h13pop .act svg{width:20px;height:20px;color:var(--dim)}
${G} #h13pop .act.on svg{color:var(--acc)}
${G} #h13pop #aWipe{border-top:1px solid var(--line);border-radius:0 0 8px 8px;color:var(--down)}

${G} #panel[class=""] #pbody{padding-right:10px}
${G} #pbody .row small{display:block;margin-top:2px;font-size:12px;line-height:1.35;color:var(--dim)}${G} #pbody .row b{flex:none}
${G} #tip{right:16px;bottom:calc(var(--conH,92px) + 24px)}

${G}.h13two #console{flex-wrap:wrap;justify-content:center}
${G}.h13two #console::after{content:"";order:1;flex-basis:100%}
${G}.h13two:has(#panel:not([hidden])) :is(#cmdw,.h13auto){visibility:hidden}
${G}.h13two #h13hero{order:2;margin-right:auto}
${G}.h13two #acts{order:3}
${G}.h13two #cmdw{margin-left:0}
${G}.h13two #console .h13auto{margin-right:0}

@media (max-width:760px){
  ${G} #console{left:8px;right:8px;bottom:calc(8px + var(--sb));display:grid;grid-template-columns:1fr auto;gap:8px;align-items:end}
  ${G} #h13hero,${G} #cmd .cb.lockchip,${G}.h13none #cmdw{display:none}
  ${G} .h13isl{min-height:0}
  /* the page's own phone rules for these two have id weight, so the island look is repeated */
  ${G} #cmdw{justify-self:start;margin:0;padding:6px;border-radius:14px}
  ${G} #cmd{flex-wrap:wrap;gap:5px;max-width:250px}
  ${G} #cmd .cb{width:46px;height:46px}
  ${G} #cmd .cb svg{width:23px;height:23px}
  ${G} #cmd .cb .pips{gap:2px}${G} #cmd .cb .pips i{width:3px;height:3px}
  ${G}.h13many #cmd{max-width:230px}
  ${G}.h13many #cmd .cb{width:42px;height:42px}
  ${G} #console .cb.h13auto{grid-column:2;position:relative;right:auto;bottom:auto;width:auto!important;height:auto!important;min-height:60px;margin:0;gap:8px;padding:6px 12px 6px 6px;border-radius:14px;flex-direction:row}
  ${G} .h13auto .ring{width:40px;height:40px}
  ${G} .h13auto strong{font-size:13px}
  ${G} .h13auto small{font-size:11px}
  /* five skills in a row leave no room for the words beside the ring, so they go under it */
  ${G}.h13five #console .cb.h13auto{flex-direction:column;justify-content:center;gap:2px;padding:6px 5px;text-align:center}
  ${G}.h13five .h13auto strong{font-size:11px}
  ${G} #acts{display:flex;grid-column:1/-1;position:static;padding:5px;gap:6px;justify-content:space-between;background:#0f1217ed;border-color:var(--line);border-radius:14px}
  ${G} #acts .act{flex:1;width:auto;height:54px}
  ${G} #acts u{right:calc(50% - 18px)}
  ${G} #hint{top:calc(148px + var(--st))}
  ${G} #tip{right:8px;bottom:calc(var(--conH,140px) + 16px)}
}`;
const SHIRT = '<svg viewBox="0 0 24 24"><path class="ln" d="M8 4l4 2 4-2 5 4-2 4-2-1v9H7v-9l-2 1-2-4z"/></svg>';

export function makeHud(o) {
  const { autoB, lockB, heroB } = o, $ = id => document.getElementById(id), phone = matchMedia('(max-width:760px)');
  document.head.insertAdjacentHTML('beforeend', `<style>${CSS}</style>`);
  const bar = $('console'), acts = $('acts'), cmdw = $('cmdw'), cmd = $('cmd'), face = $('face'), panel = $('panel');
  const el = (tag, id, html = '') => Object.assign(document.createElement(tag), { id, innerHTML: html });

  // hero: a tap anywhere on the island opens the sheet (the picture has the page's own handler)
  const hero = el('div', 'h13hero'); hero.append(face, $('who'));
  hero.onclick = e => { if (!face.contains(e.target)) o.openHero('hero'); };
  heroB.hidden = true;

  // auto hunt: page code still toggles `on` and writes .lbl; the words shown come from the class
  const ring = el('span', ''); ring.className = 'ring'; ring.append(autoB.querySelector('svg'));
  autoB.prepend(ring); ring.after(el('span', '', '<strong>Auto hunt</strong><small></small>'));
  autoB.classList.add('h13auto'); autoB.setAttribute('aria-label', 'Auto hunt');
  const pressed = () => autoB.setAttribute('aria-pressed', autoB.classList.contains('on'));
  new MutationObserver(pressed).observe(autoB, { attributeFilter: ['class'] }); pressed();

  // menu: Town, Zones, Bosses, Gear, More; the rest go in a popup outside the bar so it can cover the window
  const button = (id, icon, text) => { const b = el('button', id, icon + text); b.className = 'act'; b.type = 'button'; return b; };
  const gear = button('h13gear', SHIRT, 'Gear'), more = button('h13more', '<svg viewBox="0 0 24 24"><use href="#i-menu"/></svg>', 'More');
  const dot = el('u', ''); dot.title = 'Upgrade in your bag'; gear.prepend(dot);
  gear.onclick = () => o.openGear();
  const pop = el('div', 'h13pop'); pop.hidden = true;
  pop.append($('aLog'), $('aSpeed'), $('aFx'), $('aView'), ...(o.old ? [button('h13old', '<svg viewBox="0 0 24 24"><use href="#i-sword"/></svg>', 'Old heroes')] : []), $('aWipe'));
  pop.addEventListener('click', e => { if (e.target.closest('#h13old')) location.search = '?old'; });
  acts.append(gear, more); document.body.append(pop);
  const openPop = on => {
    pop.hidden = !on; more.setAttribute('aria-expanded', on);
    if (on) { const r = acts.getBoundingClientRect(); pop.style.right = innerWidth - r.right + 'px'; pop.style.bottom = innerHeight - r.top + 8 + 'px'; }
  };
  more.setAttribute('aria-expanded', false);
  more.onclick = () => openPop(pop.hidden);
  pop.addEventListener('click', e => { if (e.target.closest('#aLog,#aView')) openPop(false); });   // Speed, Effects and Wipe stay: wipe needs a second tap
  addEventListener('pointerdown', e => { if (!pop.hidden && !pop.contains(e.target) && !more.contains(e.target)) openPop(false); }, true);
  addEventListener('keydown', e => { if (e.key === 'Escape') openPop(false); });

  // the button of the page on show is lit, and pressing it again closes the window
  const pages = [[$('aZones'), 'zones'], [$('aBoss'), 'bosses'], [gear, 'gear']];
  const light = () => { for (const [b, p] of pages) b.classList.toggle('on', !panel.hidden && panel.dataset.page === p); };
  new MutationObserver(light).observe(panel, { attributeFilter: ['hidden', 'data-page'] }); light();
  acts.addEventListener('click', e => {
    const hit = pages.find(([b]) => b.contains(e.target));
    if (hit && !panel.hidden && panel.dataset.page === hit[1]) { e.stopPropagation(); panel.hidden = true; }
  }, true);

  bar.append(hero, cmdw, autoB, acts);
  for (const n of [hero, cmdw, autoB, acts]) n.classList.add('h13isl');

  // how far up the menu reaches, for the window: with two rows the skill row makes way while a window is open. Phones give the window the whole screen
  const height = () => document.documentElement.style.setProperty('--barH', (phone.matches ? 0 : Math.round(innerHeight - acts.getBoundingClientRect().top)) + 'px');
  let toLearn = 0;
  function refresh(locked = toLearn) {   // locked: how many skills are still to learn
    toLearn = locked;
    const known = cmd.querySelectorAll('.cb:not(.locked):not(.lockchip):not([data-h])').length, w = innerWidth, body = document.body.classList;
    if (locked) lockB.innerHTML = `${locked} more<br>to learn`;
    body.toggle('h13two', !phone.matches && w <= (known >= 8 ? 1400 : 1180));
    body.toggle('h13none', !known); body.toggle('h13five', known > 4); body.toggle('h13many', known >= 8);
    dot.hidden = !o.upgrade();
    height();
  }
  new ResizeObserver(height).observe(bar);
  addEventListener('resize', () => { openPop(false); refresh(); });
  refresh();
  return { refresh };
}
