// Checks the slime kingdom's lists without a browser: node tools/check-slimes.mjs
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import * as D from '../field3d/data.js';
import { SLIME_ART, crown } from '../field3d/slimes.js';
const LOOK = new Set(['name', 'area', 'mob', 'tint', 'set', 'h', 'r', 'ver', 'bubbles', 'item']), rules = o => JSON.stringify(Object.entries(o).filter(([k]) => !LOOK.has(k)));
const was = D.ZONES.slice(0, 12).map(rules), bosses = D.BOSSES.slice(0, 5).map(rules);
crown(D);
assert.equal(D.ZONES.length, 109); assert.equal(D.BOSSES.length, 195); assert.deepEqual([...new Set(D.ZONES.map(z => z.area))], D.AREAS); assert.equal(D.AREAS[0], 'Slime Kingdom');
for (const z of D.ZONES.slice(0, 12)) assert(D.MOBNAME[z.mob] && SLIME_ART[z.mob]);
assert.deepEqual(D.ZONES.slice(0, 12).map(rules), was, 'zones keep every number'); assert.deepEqual(D.BOSSES.slice(0, 5).map(rules), bosses, 'so do the bosses');
assert.equal(new Set(D.BOSSES.slice(0, 5).map(b => b.mob)).size, 5); assert.equal(D.BOSSES[4].name, 'King Slime'); assert(D.BOSSES[4].bubbles);
for (const S of Object.values(SLIME_ART)) assert(existsSync(new URL(`../field3d/assets/sprites/${S.file}.png`, import.meta.url)), S.file);
console.log('slimes OK');
