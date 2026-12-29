// Checks the player's camera without a browser: node tools/check-view.mjs
import assert from 'node:assert/strict';
const saved = {}; globalThis.localStorage = { getItem: k => saved[k] ?? null, setItem: (k, v) => { saved[k] = v; } };
const { makeView, tidy } = await import('../field3d/view.js');
const HOME = tidy(), on = {}, el = { addEventListener: (t, f) => { on[t] = f; }, setPointerCapture() {} };
let taps = 0, free = true; saved['omm3d-view'] = '{broken';
const view = makeView(el, { tap: () => taps++, press: () => free });
const send = (type, pointerId, clientX, clientY, more) => on[type]({ type, pointerId, clientX, clientY, pointerType: 'mouse', preventDefault() {}, ...more });
const settle = () => { for (let i = 0; i < 300; i++) view.step(1 / 60); return tidy(view); };
const near = (a, b) => Math.abs(a - b) < 1e-3;

assert(near(settle().pitch, HOME.pitch), 'a damaged save gives the usual view');
assert.deepEqual(tidy({ yaw: NaN, pitch: 99, dist: -3 }), { yaw: 0, pitch: 1.5, dist: 0.25 });
send('pointerdown', 1, 0, 0); send('pointermove', 1, 3, 3); assert.equal(taps, 0, 'a press waits until it is let go'); send('pointerup', 1, 3, 3);
assert.equal(taps, 1, 'a small wobble is still a tap'); assert.equal(settle().yaw, 0);
send('pointerdown', 1, 0, 0); send('pointermove', 1, 50, 0); send('pointermove', 1, 150, 0); send('pointerup', 1, 150, 0);
assert.equal(taps, 1, 'a drag is not a tap'); assert(near(settle().yaw, -0.6)); assert(near(JSON.parse(saved['omm3d-view']).yaw, -0.6), 'the view is saved');
send('pointerdown', 1, 0, 0); send('pointerdown', 2, 100, 0); send('pointermove', 2, 200, 0); send('pointerup', 1, 0, 0); send('pointerup', 2, 200, 0);
assert.equal(taps, 1, 'two fingers are not a tap'); assert(near(settle().dist, 0.5), 'fingers twice as far apart: half the distance');
free = false; send('pointerdown', 1, 0, 0); send('pointerup', 1, 0, 0); assert.equal(taps, 1, 'a press used by a panel is not a tap'); free = true;
send('pointerdown', 1, 0, 0); send('pointercancel', 1, 0, 0); assert.equal(taps, 1, 'a cancelled press is not a tap');
for (let i = 0; i < 99; i++) send('wheel', 0, 0, 0, { deltaY: 999, deltaMode: 0 }); assert(near(settle().dist, 1.8), 'zooming out stops');
view.home(); const back = settle(); assert(near(back.yaw, 0) && near(back.pitch, HOME.pitch) && near(back.dist, 1), 'back to the usual view');
view.use('town'); assert(near(settle().pitch, 0.27), 'the town is seen from lower down'); send('pointerdown', 1, 0, 0); send('pointermove', 1, 50, 0); send('pointermove', 1, 900, 0); send('pointerup', 1, 900, 0);
assert(near(settle().yaw, -0.95), 'the town does not turn to its empty side'); view.use('zone'); assert(near(settle().yaw, 0), 'the fields keep their own view'); view.use('town'); assert(near(settle().yaw, -0.95), 'and the town its own');
console.log('view OK');
