// The camera the player moves: drag to turn and tilt, wheel or pinch to zoom. A press that stays put is a tap, and it counts when it is let go.
const KEY = 'omm3d-view', HOME = { yaw: 0, pitch: Math.atan2(12.5, 10), dist: 1 };
const LOW = 0.2, HIGH = 1.5, NEAR = 0.25, FAR = 1.8;   // tilt in radians above the ground; distance as a share of the usual one
const TURN = 0.006, TILT = 0.005;                      // radians for each pixel dragged
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function tidy(v) {   // a saved view can be missing or damaged
  const n = k => Number.isFinite(v?.[k]) ? v[k] : HOME[k];
  return { yaw: Math.atan2(Math.sin(n('yaw')), Math.cos(n('yaw'))), pitch: clamp(n('pitch'), LOW, HIGH), dist: clamp(n('dist'), NEAR, FAR) };
}

// press: runs when a press starts, and returns false if that press was used for something else. tap: a press that didn't move
export function makeView(el, { press, tap }) {
  let want; try { want = tidy(JSON.parse(localStorage.getItem(KEY))); } catch { want = tidy(); }
  const view = { ...want }, down = new Map(); let mode = null;   // mode: null, 'tap' (may still become a drag) or 'move'
  const keep = () => localStorage.setItem(KEY, JSON.stringify(tidy(want)));
  const gap = () => { const [a, b] = [...down.values()]; return Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)); };
  const zoom = k => { want.dist = clamp(want.dist * k, NEAR, FAR); };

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
    if (was) zoom(was / gap()); else { want.yaw -= dx * TURN; want.pitch = clamp(want.pitch + dy * TILT, LOW, HIGH); }
  });
  const up = e => { if (!down.delete(e.pointerId) || down.size) return; if (mode === 'move') keep(); else if (e.type === 'pointerup') tap(e); mode = null; };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(clamp(e.deltaY * (e.deltaMode ? 33 : 1), -120, 120) * 0.0013)); keep(); }, { passive: false });

  view.step = dt => { const k = 1 - Math.exp(-18 * dt); for (const n in want) view[n] += (want[n] - view[n]) * k; };
  view.home = () => { view.yaw = tidy(view).yaw; want = { ...HOME }; keep(); };   // back by the short way round
  return view;
}
