// Checks the game's numbers against values read from the map (reference-map/deob.j). Run: node tools/check-rules.mjs
import assert from 'node:assert/strict';
import { ZONES, AREAS, BOSSES, SPECIAL, SKILLS } from '../field3d/data.js';
import { useSave, attack, grow, info, itemLevel, bossNeed, need, ODDS, ticketName, lootText } from '../field3d/rules.js';

const eq = (...items) => [...items, ...Array(12 - items.length).fill(null)];
useSave({ lvl: 1, perm: 0, skills: { Q: 1 }, eq: eq(...Array(6).fill({ k: 's0', p: 0 })) });
assert.equal(attack(), 16);   // (10 + 0 + 6 x 1 + 1) x 1 - 1
useSave({ lvl: 96, perm: 5, skills: { Q: 1 }, eq: eq({ k: 'b1.3', p: 16 }, { k: 'b1.3', p: 0 }, { k: 's2', p: 0 }) });
assert.equal(attack(), 10 + 95 + 5 + (450 + 136 * 10 + 21 * 80) + 450 + 100, 'attack: base + level + flat perm + gear');   // Blade = crit piece, no attack %
useSave({ lvl: 1, perm: 0, skills: {}, eq: eq({ k: 'b1.1', p: 0 }, { k: 'b1.1', p: 0 }) });
assert.equal(+attack().toFixed(6), +((10 + 900 + 1) * 1.1 * 1.1 - 1).toFixed(6), 'attack %: multiplies item by item');
useSave({ lvl: 1, perm: 0, skills: {}, eq: eq({ k: 'b1.3', p: 16 }, { k: 'b1.3', p: 0 }) });
assert.equal(itemLevel(), 17 + 1);   // (tier 6 - 6) x 30 + 1 + p, per boss piece
assert.equal(grow([450, 10, 80], 20), 450 + 210 * 10 + 55 * 80);
assert.equal(bossNeed(0), 0); assert.equal(bossNeed(2), 330);
assert.equal(need(1), 200); assert.equal(need(2), 450);
assert.deepEqual([0, 3, 7, 10, 15].map(p => ODDS(p, 6)), [1, 0.3, 0.12, 0.018, 0.0045]);
assert.equal(ODDS(15, 13), 0.003);
assert.equal(info({ k: 's1', p: 12 }).st.atk, 30 + 78 * 3 + 3 * 8 * 3);
// fields
assert.equal(ZONES.length, 23);
assert.deepEqual(ZONES.map(z => z.slots.length), [28, 28, 28, 28, 28, 28, 32, 32, 32, 40, ...Array(13).fill(36)]);
assert.equal(ZONES[13].perm, 50); assert.equal(ZONES[13].cap, 1.2e5); assert.equal(ZONES[9].perm, 0);
assert.equal(ZONES[17].fbGold, ZONES[17].roll * 20); assert.equal(ZONES[18].fbGold, ZONES[18].roll * 10);
assert.deepEqual(ZONES.slice(10, 14).map(z => z.inArea), [0, 1, 2, 3]);
// areas and gates as the map's travel items group them (2.70)
assert.deepEqual(AREAS.map(a => ZONES.filter(z => z.area === a).length), [3, 3, 3, 1, 4, 4, 3, 2]);
assert.deepEqual(ZONES.map(z => z.step).join(), '1x,5x,20x,1x,5x,20x,1x,5x,20x,,1x,5x,20x,50x,1x,5x,20x,100x,1x,5x,10x,,');
assert.deepEqual(ZONES.slice(14).map(z => z.req.atk), [9e4, 9e4, 9e4, 1.8e5, 5e5, 5e5, 6.5e5, 8e5, 1.2e6]);
assert.equal(ZONES[19].hp, 1.5e14);
assert.equal(new Set(ZONES.map(z => z.name)).size, 23);
// bosses and tickets
assert.deepEqual(BOSSES.map(B => B.ticket), ['Q', 'W', 'E', 'R', 'T', 'F', 'D', 'D', 'D', ...Array(11).fill(null)]);
assert.equal(ticketName(SKILLS.find(s => s.id === 'D')), 'Eclipse Panther');
assert.equal(ticketName(SKILLS.find(s => s.id === 'SQ')), SPECIAL[0].name);
assert.equal(ticketName(SKILLS.find(s => s.id === 'M')), 'a special boss');
assert.equal(SKILLS.filter(s => s.group === 'rts').map(s => s.id).join(), 'R,T,SQ');
assert.match(lootText(BOSSES[7]), /Talisman 0\.15%/);
console.log('rules check: all pass');
