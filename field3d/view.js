// The camera the player moves: drag to turn and tilt, wheel or pinch to zoom. A press that stays put is a tap, and it counts when it is let go.
const KEY = 'omm3d-view', HOME = { yaw: 0, pitch: Math.atan2(12.5, 10), dist: 1 };
// The town and the boss platform are seen from lower down, and each remembers its own view. turn: how far round it goes (the town has no south side)
const PLACES = { zone: HOME, town: { yaw: 0, pitch: 0.27, dist: 1, turn: 0.95, high: 1, near: 0.4, far: 1.3 }, boss: { yaw: 0, pitch: 0.37, dist: 1, high: 1.2, near: 0.4, far: 1.4 } };
const LOW = 0.2, HIGH = 1.5, NEAR = 0.25, FAR = 1.8;   // tilt in radians above the ground; distance as a share of the usual one
const TURN = 0.006, TILT = 0.005;                      // radians for each pixel dragged
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function tidy(v, P = HOME) {   // a saved view can be missing or damaged
  const n = k => Number.isFinite(v?.[k]) ? v[k] : P[k], yaw = Math.atan2(Math.sin(n('yaw')), Math.cos(n('yaw'))), turn = P.turn ?? 4;
  return { yaw: clamp(yaw, -turn, turn), pitch: clamp(n('pitch'), LOW, P.high ?? HIGH), dist: clamp(n('dist'), P.near ?? NEAR, P.far ?? FAR) };
}

// press: runs when a press starts, and returns false if that press was used for something else. tap: a press that didn't move
export function makeView(el, { press, tap, name = KEY }) {
  let P = HOME, key = name, want; const read = () => { try { want = tidy(JSON.parse(localStorage.getItem(key)), P); } catch { want = tidy(null, P); } }; read();
  const view = { ...want }, down = new Map(); let mode = null;   // mode: null, 'tap' (may still become a drag) or 'move'
  const keep = () => localStorage.setItem(key, JSON.stringify(tidy(want, P)));
  const gap = () => { const [a, b] = [...down.values()]; return Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)); };
  const zoom = k => { want.dist = clamp(want.dist * k, P.near ?? NEAR, P.far ?? FAR); };

  el.addEventListener('pointerdown', e => {
    e.preventDefault(); if (!down.size) mode = press() === false ? null : 'tap'; else if (mode) mode = 'move';
    if (!mode || down.size > 1) return;
    down.set(e.pointerId, { x: e.clientX, y: e.clientY }); el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', e => {
    const p = down.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (mode === 'tap') { if (Math.hypot(dx, dy) < (e.pointerType === 'mouse' ? 6 : 12)) return; mode = 'move'; p.x = e.clientX; p.y = e.clientY; return; }   // start from here, so the view doesn't jump
    const was = down.size > 1 && gap(); p.x = e.clientX; p.y = e.clientY;
    if (was) zoom(was / gap()); else { want.yaw -= dx * TURN; if (P.turn) want.yaw = clamp(want.yaw, -P.turn, P.turn); want.pitch = clamp(want.pitch + dy * TILT, LOW, P.high ?? HIGH); }
  });
  const up = e => { if (!down.delete(e.pointerId) || down.size) return; if (mode === 'move') keep(); else if (e.type === 'pointerup') tap(e); mode = null; };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(clamp(e.deltaY * (e.deltaMode ? 33 : 1), -120, 120) * 0.0013)); keep(); }, { passive: false });

  view.step = dt => { const k = 1 - Math.exp(-18 * dt); for (const n in want) view[n] += (want[n] - view[n]) * k; };
  view.use = place => { P = PLACES[place]; key = place === 'zone' ? name : name + '-' + place; read(); Object.assign(view, want); };
  view.home = () => { view.yaw = tidy(view, P).yaw; want = { yaw: P.yaw, pitch: P.pitch, dist: P.dist }; keep(); };   // back by the short way round
  return view;
}
