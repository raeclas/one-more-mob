// Reading and moving saves. No page needed: box is localStorage, or a stand-in in tools/check-saves.mjs.
// The old game (?old) keeps its own keys, and nothing here changes them.
import { bring, further } from './gear13.js';
import { upgradeSave } from './rules.js';

export const OLD_ACCT = 'omm3d-acct', oldKey = id => id === 'h1' ? 'omm3d2' : 'omm3d2:' + id;
export const NEW_ACCT = 'omm3d-gear-acct', newKey = id => 'omm3d-gear:' + id;

export function read(box, key) {   // null when there is none or it is damaged. A damaged one is put aside, as the game soon writes over it
  const raw = box.getItem(key); if (raw == null) return null;
  try { return JSON.parse(raw); } catch { try { box.setItem(key + ':damaged', raw); } catch {} return null; }
}
export function tidy(s) {   // any old save in today's shape: the first ones had one weapon per boss, which became the set's Blade
  if (s.slots) { s.eq = [...s.slots.map(o => ({ k: o.i < 3 ? 's' + o.i : `b${o.i - 2}.3`, p: o.p })), null, null, null]; delete s.slots; }
  s.bag ||= []; return upgradeSave(s);
}
export function oldHeroes(box) {   // every hero of the old game that can be read: [{ cls, save }]
  const list = read(box, OLD_ACCT)?.heroes, ids = Array.isArray(list) ? list.filter(Boolean) : Array.from({ length: 20 }, (_, i) => ({ id: 'h' + (i + 1) }));   // no list, or a damaged one: look under the first 20 names
  return ids.flatMap(h => {
    const s = read(box, oldKey(h.id)); if (!s || !s.eq && !s.slots) return [];
    try { return [{ cls: s.cls || h.cls || 'omni', save: tidy(s) }]; } catch { return []; }
  });
}
export function moveOld(box, fresh) {   // once: the furthest old Omniblade carries on in the new game, unless the hero already there is further. fresh: the player asked for a new hero
  if (box.getItem('omm3d-moved')) return;
  const best = !fresh && oldHeroes(box).filter(h => h.cls === 'omni').map(h => h.save).sort(further).at(-1), had = read(box, newKey('h1'));
  if (best && (!had || further(best, had) > 0)) {
    let moved; try { moved = bring(best); } catch { return; }   // something in it that this game can't read: not marked as moved, so a later version can still bring it
    if (had) box.setItem('omm3d-gear-before', JSON.stringify(had)); box.setItem(newKey('h1'), JSON.stringify(moved));
  }
  box.setItem('omm3d-moved', '1');
}
