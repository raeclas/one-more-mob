// Compares time away with real play, class by class: kills a minute from the game itself, on a virtual clock (60 steps a second, x1 game
// speed), next to rules.js catchUp for the same hero and field. Run it only in a tab on the verify port, http://localhost:8124/field3d/,
// because it overwrites that origin's save: eval this file, then await liveVsAway(['over', 'hell'], 9, 180).
// Field 'boss' measures damage a second on one arena boss that never falls (299 s: every cooldown fits a whole number of times).
window.liveVsAway = async (classes, field, sec, skills = { Q: 3, W: 1, E: 1, R: 1, T: 1, F: 1, D: 1, SQ: 1, SW: 1, M: 1 }, patch = {}, fx = false, page = 'index.html') => {
  if (location.port !== '8124') throw new Error('only on port 8124: this overwrites the save');
  const wait = ms => new Promise(r => setTimeout(r, ms)), rules = await import('/field3d/rules.js?t=' + Date.now()), out = [];
  for (const cls of classes) {
    const hero = () => ({ cls, lvl: 5000, xp: 0, gold: 0, perm: 0, skills: { ...skills }, used: ['Q'], eq: Array(12).fill(null), bag: Array(88).fill(null), streak: [], btimes: {}, boss: 0, lastBoss: 0, fbT: {}, spT: [900], ...structuredClone(patch) });
    localStorage.removeItem('omm3d-acct'); localStorage.setItem('omm3d2', JSON.stringify(hero()));
    const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;inset:0;width:320px;height:240px;z-index:99'; f.src = '/field3d/' + page + '?v=' + Date.now(); document.body.append(f);
    const w = f.contentWindow; for (let i = 0; i < 120 && !(w.hero && w.hero() && w.save); i++) await wait(250);
    await wait(500); if (w.save.cls !== cls) throw new Error('loaded ' + w.save.cls + ', wanted ' + cls);
    w.go(field); await wait(1200);
    w.addEventListener('visibilitychange', e => e.stopImmediatePropagation(), true);   // hiding the pane would pay time away into the count
    // take over the game's clock: frames and timers now run only when this loop says so
    let vt = w.performance.now(), next = null, id = 1e6; const timers = new Map();
    w.requestAnimationFrame = cb => { next = cb; return 1; }; w.performance.now = () => vt;
    w.setTimeout = (fn, ms = 0) => { timers.set(++id, [vt + ms, fn]); return id; }; w.clearTimeout = i => timers.delete(i);
    for (let i = 0; i < 40 && !next; i++) await wait(50); if (!next) throw new Error('the game is not drawing: show the Browser pane');
    [...w.document.querySelectorAll('#cmd .cb')].find(b => b.classList.contains('auto') && !b.classList.contains('on'))?.click();
    if (!fx) w.document.getElementById('aFx').click();   // effects off: quicker, same damage
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'texSubImage2D', 'bufferSubData']) w.WebGL2RenderingContext.prototype[k] = () => {};   // nothing to look at
    const B = field === 'boss' && w.mobs()[0]; if (B) B.hp = B.max = 1e16;
    const k0 = w.save.log.kills, trace = window.liveTrace = [];   // each second: where the hero is, kills so far
    for (let s = 0; s < sec * 60; s++) {
      vt += 1000 / 60;
      for (const [i, [at, fn]] of [...timers].sort((a, b) => a[1][0] - b[1][0])) if (at <= vt) { timers.delete(i); fn(); }
      const cb = next; next = null; cb(vt); if (s % 60 === 0) trace.push([w.hero().x | 0, w.hero().z | 0, w.save.log.kills - k0].join(' ')); if (s % 300 === 0) await new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });   // let the page breathe; a timer is slowed in a hidden pane
    }
    const dealt = B && (1e16 - B.hp) / sec, live = (w.save.log.kills - k0) / sec * 60; w.dispatchEvent = () => {}; f.remove();
    if (B) {
      rules.useSave(hero()); const m = { x: 0, z: 0, r: 0, hp: 1e16, back: 0, mark: 0, big: true }; rules.brawl([m], { x: 0, z: 0 }, 36000, () => {});
      const away = (1e16 - m.hp) / 36000; out.push([cls, 'boss', 'live ' + dealt.toExponential(3), 'away ' + away.toExponential(3), 'away / live ' + (away / dealt).toFixed(2)].join('  ')); continue;
    }
    const s = hero(); rules.useSave(s); const away = rules.catchUp({ z: field }, sec * 20).kills / sec / 20 * 60, first = hero(); rules.useSave(first);
    const awayShort = rules.catchUp({ z: field }, sec).kills / sec * 60;
    out.push([cls, 'field ' + (field + 1), 'live ' + live.toFixed(1), 'away ' + awayShort.toFixed(1), 'away long ' + away.toFixed(1)].join('  '));
  }
  return out;
};
'ready';
