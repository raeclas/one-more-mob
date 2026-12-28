// How our own hero moves: hand-made clips for the body with their coat, braid and sash already worked out in Blender, and feet that step from one move into the next.
// When the move changes, the cloth keeps the shape and the speed it had and swings over into the new move ("inertialization"); inside a move it is exactly the baked one.
// Pure maths, no three.js and no page: tools/check-motion.mjs tests it alone.
// Everything in here is in metres at the hero's own size, height is z and he faces -y at turn 0. A turn (quaternion) is [x, y, z, w].

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.sqrt(dot(a, a));
const unit = a => { const l = len(a); return l > 1e-9 ? mul(a, 1 / l) : [0, 0, 0]; }, mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
const Q0 = [0, 0, 0, 1], inv = q => [-q[0], -q[1], -q[2], q[3]], qdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const rot = (q, v) => { const x = q[0], y = q[1], z = q[2], w = q[3], a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a]; };
const qunit = q => { const l = Math.sqrt(qdot(q, q)) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
const about = (ax, an) => { const s = Math.sin(an / 2); return [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(an / 2)]; }, yawQ = a => [0, 0, Math.sin(a / 2), Math.cos(a / 2)];
function slerp(a, b, k) {   // the short way round
  let d = qdot(a, b), s = 1; if (d < 0) { d = -d; s = -1; }
  let p = 1 - k, q = k; if (d < 0.9999) { const o = Math.acos(d), n = Math.sin(o); p = Math.sin(p * o) / n; q = Math.sin(q * o) / n; }
  q *= s; return qunit([a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q, a[3] * p + b[3] * q]);
}
function between(a, b) {   // the smallest turn from one direction to another
  const d = dot(a, b), c = cross(a, b); if (d < -0.999999) return about(unit(Math.abs(a[0]) < 0.9 ? cross(a, [1, 0, 0]) : cross(a, [0, 1, 0])), Math.PI); return qunit([c[0], c[1], c[2], 1 + d]);
}
const turnOf = q => { const s = q[3] < 0 ? -1 : 1, v = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2]), k = v > 1e-7 ? s * 2 * Math.atan2(v, q[3] * s) / v : 2 * s; return [q[0] * k, q[1] * k, q[2] * k]; };   // a turn as axis times angle, the short way round
const toTurn = v => { const a = len(v); return a > 1e-7 ? about(mul(v, 1 / a), a) : Q0; };

const FWD = [0, -1, 0], STEP = 1 / 60, SIDES = ['L', 'R'], TAU = Math.PI * 2;
// the loose pieces, first joint to last: swings a second, how soon it settles (1 = no swinging)
const LOOSE = { Tail: [2.9, 1.5, 0.45], Coat: [4.0, 2.4, 0.55], Strip: [4, 4, 0.6] }, SPIN = 0.3, MOSTLAG = 1.2, FAST = 6, QUICK = 0.9, SOFT = 0.3, ROOM = 0.025;
// SPIN: share of a quick turn that the cloth is late for. MOSTLAG: the furthest it may be from its place (radians). FAST: the most speed it keeps (radians a second).
// QUICK, SOFT: share of a push it follows in each step, when the push grows and when it fades. ROOM: how close it may come to a leg (m), less than in any clip.

export class HeroMotion {
  constructor(data, ground, swing) {   // ground: metres a second he runs; swing: seconds a cut
    this.ground = ground; this.names = data.bones.map(b => b[0]); this.par = data.bones.map(b => b[1]); this.rest = data.bones.map(b => b.slice(2)); this.n = this.names.length; this.height = data.height;
    const ix = this.ix = Object.fromEntries(this.names.map((n, i) => [n, i])); this.off = this.rest.map((r, i) => this.par[i] < 0 ? r : sub(r, this.rest[this.par[i]]));
    this.clips = {};
    for (const [k, c] of Object.entries(data.clips)) this.clips[k] = { T: c.T, n: c.n, hips: c.hips, bones: Object.entries(c.turns).map(([b, v]) => [ix[b], v]), rate: k === 'cuts' ? c.T / (2 * swing) : 1, moves: k === 'run', once: k.startsWith('rise') };
    this.leg = {}; for (const s of SIDES) this.leg[s] = { h: ix['UpperLeg' + s], k: ix['LowerLeg' + s], f: ix['Foot' + s], t: ix['Toe' + s] };
    // which point of the running stride his feet fit best is looked up here, not worked out each time
    this.stride = Array.from({ length: 44 }, (_, i) => { const t = i / 44 * this.clips.run.T, [L, h] = this.clip('run', t), F = this.spots(L, h); return { t, F, low: { L: this.sole(F.L) < 0.02, R: this.sole(F.R) < 0.02 } }; });
    this.half = this.names.flatMap((n, i) => n.includes('Half') ? [[i, this.par[i], ix[n.replace('ArmHalf', 'UpperArm').replace('LegHalf', 'UpperLeg')]]] : []);   // shoulder and hip skin: half the joint's turn
    this.chains = Object.entries(data.chains).map(([name, k]) => { const [f0, f1, z] = LOOSE[Object.keys(LOOSE).find(x => name.startsWith(x)) || 'Coat']; return Array.from({ length: k }, (_, i) => ({ b: ix[name + i], w: TAU * (f0 + (f1 - f0) * i / Math.max(1, k - 1)), z, off: [0, 0, 0], v: [0, 0, 0], W: null, old: null, fix: [0, 0, 0], tip: data.tail[name + i] })); });
    this.coat = data.coat.map(([p, w]) => ({ p, out: unit([p[0] * 0.8, p[1] + 0.10, 0]), w: Object.entries(w).map(([b, k]) => [ix[b], k, ...sub(p, this.rest[ix[b]])]), kk: Object.entries(w).reduce((a, [b, k]) => a + (b === 'Hips' ? 0 : k * k), 0.05) }));
    const chain = n => this.chains.find(c => c[0].b === ix[n + 0]); this.tail = chain('TailM'); this.apron = chain('ApronM'); this.cape = this.chains.filter(c => c !== this.tail && c !== this.apron && c.length === 3);
    const under = j => this.par.map((_, i) => i).filter(i => { while (i > j) i = this.par[i]; return i === j; });
    this.arm = ['UpperArmR', 'HandR'].map((n, i) => ({ j: ix[n], all: under(ix[n]), part: [0.4, 1][i] })); this.tip = sub(data.swordTip, this.rest[ix.Sword]);
    this.was = null; this.blend = null; this.turning = null;
  }
  lift(A, hip) {   // between two moves the blade may swing through the ground: shoulder and wrist lift it just over
    const s = this.ix.Sword; for (let n = 0; n < 4; n++) for (const { j, all, part } of this.arm) {
      const H = this.heads(A, hip), d = sub(add(H[s], rot(A[s], this.tip)), H[j]), low = 0.025 - H[j][2] - d[2]; if (low < 0.001) return;
      const q = between(unit(d), unit(add(d, [0, 0, low * part]))); for (const i of all) A[i] = qm(q, A[i]);
    }
  }

  // ---- a pose is [turns against the parent, where the hips are]
  clip(kind, t) {
    const c = this.clips[kind], L = new Array(this.n).fill(Q0); let u = c.once ? Math.min(t / c.T, 1 - 1 / c.n) : t / c.T % 1; if (u < 0) u += 1; u *= c.n; const i = Math.floor(u) % c.n, j = (i + 1) % c.n, f = u - Math.floor(u);
    for (const [b, v] of c.bones) { const p = i * 4, q = j * 4, s = v[p] * v[q] + v[p + 1] * v[q + 1] + v[p + 2] * v[q + 2] + v[p + 3] * v[q + 3] < 0 ? -f : f, g = 1 - f; L[b] = qunit([v[p] * g + v[q] * s, v[p + 1] * g + v[q + 1] * s, v[p + 2] * g + v[q + 2] * s, v[p + 3] * g + v[q + 3] * s]); }
    return [L, mix(c.hips.slice(i * 3, i * 3 + 3), c.hips.slice(j * 3, j * 3 + 3), f)];
  }
  world(L) { const A = new Array(this.n); for (let i = 0; i < this.n; i++) { const p = this.par[i]; A[i] = p < 0 ? L[i] : L[i] === Q0 ? A[p] : qm(A[p], L[i]); } return A; }
  heads(A, hip) { const at = new Array(this.n); for (let i = 0; i < this.n; i++) { const p = this.par[i]; at[i] = p < 0 ? hip : add(at[p], rot(A[p], this.off[i])); } return at; }
  spots(L, h) { const A = this.world(L), at = this.heads(A, h); return { L: this.footing(A, at, 'L'), R: this.footing(A, at, 'R') }; }

  // ---- legs that reach a given ankle spot, bent as little as possible from the pose they are in. A foot is { an: ankle, q: its turn, t: the toes' turn }
  footing(A, at, s) { const { f, t } = this.leg[s]; return { s, an: at[f], q: A[f], t: A[t] }; }
  sole(F) {   // the lowest of heel, ball and toe tip
    const { f, t } = this.leg[F.s], ball = add(F.an, rot(F.q, sub(this.rest[t], this.rest[f])));
    return Math.min(F.an[2] + rot(F.q, [0, 0.05, -this.rest[f][2]])[2], ball[2] - this.rest[t][2], ball[2] + rot(F.t, [0, -0.07, -this.rest[t][2]])[2]);
  }
  legs(A, hip, feet, soft) {   // soft: how gently a leg straightens near its full length, 0 to 1, so the knee doesn't pop
    let worst = 0; const R = this.rest;
    for (const s of SIDES) {
      const { h, k, f, t } = this.leg[s], F = feet[s], hp = add(hip, rot(A[0], sub(R[h], R[0]))), th = rot(A[h], sub(R[k], R[h])), sh = rot(A[k], sub(R[f], R[k])); let d = sub(F.an, hp); const dl = len(d), l1 = len(th), l2 = len(sh), full = l1 + l2, x = dl / full;
      A[f] = F.q; A[t] = F.t; worst = Math.max(worst, x); let D = Math.min(dl, full * 0.998); if (x > 0.92) D += (full * (0.92 + 0.078 * (1 - Math.exp((0.92 - x) / 0.078))) - D) * soft;
      d = unit(d); let kn = sub(th, mul(d, dot(th, d))); if (len(kn) < 0.004) { kn = rot(A[0], FWD); kn = sub(kn, mul(d, dot(kn, d))); } kn = unit(kn);
      const ca = (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), th2 = add(mul(d, l1 * ca), mul(kn, l1 * Math.sqrt(Math.max(0, 1 - ca * ca)))), sh2 = sub(mul(d, D), th2);
      A[h] = qunit(qm(between(unit(th), unit(th2)), A[h])); A[k] = qunit(qm(between(unit(sh), unit(sh2)), A[k]));
    }
    return worst;
  }

  // ---- one step of 1/60 s: what he is doing, where he stands, which way he should face. Fills this.turns, this.hips and this.yaw.
  // Works from the last step only, never from what comes next. Going into a standing move a foot steps to its spot, the one in the air first; going into a run the back foot
  // pushes off from where it stands and the other swings into the run's own steps, starting at the point of the stride that fits them best. The hips keep a little of his speed.
  step(kind, x, y, face, half = 0, dt = STEP) {   // half: which of the two cuts (0 or 1) to begin with; dt: how far the moves go on (more than a step when the game runs faster)
    const C = this.clips[kind], pos = [x, y, 0], w = this.was; let B = this.blend;
    if (!w) this.yaw = face;
    let turn = this.turning, gap = w ? Math.atan2(Math.sin(face - this.yaw), Math.cos(face - this.yaw)) : 0;
    const begin = w && (w.kind !== kind || Math.abs(gap) > (C.moves ? 0.7 : 0.35) && !turn);   // also when he turns on the spot or doubles back: the feet step round
    if (w && !turn && (Math.abs(gap) > 0.1 || begin)) turn = this.turning = { from: this.yaw, by: gap, u: 0 };
    let t = w && w.kind === kind ? w.t + dt * C.rate : kind === 'cuts' ? half * C.T / 2 : 0;
    if (begin) {
      const cur = {}; for (const s of SIDES) cur[s] = { ...w.feet[s], here: add(w.pos, rot(yawQ(this.yaw), w.feet[s].an)) };
      B = this.blend = { u: 0, moves: C.moves, changed: C.moves !== w.moves, cur, yaw: this.yaw, fade: kind === 'idle' ? 0.25 : kind === 'run' ? 0.12 : w.kind.startsWith('rise') ? 0.14 : 0.1, from: this.blend && this.blend.u < this.blend.fade ? { pose: w.pose } : { kind: w.kind, t: w.t } };   // cut short: go on from the pose he is in
      if (C.moves) {
        const spot = {}; for (const s of SIDES) spot[s] = rot(yawQ(-face), sub(cur[s].here, pos)); B.back = spot.L[1] > spot.R[1] ? 'L' : 'R'; let best = 1e9;
        for (const p of this.stride) { let c = 0; for (const s of SIDES) c += len(sub(p.F[s].an, spot[s])) * (s === B.back ? 2 : 1) + (p.low[s] !== (s === B.back) ? 0.4 : 0); if (c < best) { best = c; t = p.t; } }
      } else B.order = this.sole(cur.L) >= this.sole(cur.R) ? ['L', 'R'] : ['R', 'L'];
    }
    if (turn) { const g = Math.atan2(Math.sin(face - turn.from), Math.cos(face - turn.from)); turn.by = Math.abs(g - turn.by) > Math.PI ? g + Math.sign(turn.by) * TAU : g; }   // the direction may change during the turn; keep going round the same way
    const shown = () => turn ? turn.from + turn.by * ease((turn.u + STEP) / 0.1) : face, yaw = shown();

    let [L, h] = this.clip(kind, t); const own = L, F = this.spots(L, h), feet = {};
    if (B && B.u < B.fade) { let P, p; if (B.from.pose) [P, p] = B.from.pose; else { [P, p] = this.clip(B.from.kind, B.from.t + (B.u + STEP) * this.clips[B.from.kind].rate); } const k = ease(B.u / B.fade); L = L.map((q, i) => q === P[i] ? q : slerp(P[i], q, k)); h = mix(p, h, k); }
    const A = this.world(L);
    for (const s of SIDES) {
      const goal = F[s]; let q = goal;
      if (B) {
        const cur = B.cur[s], u = B.u, v = u + STEP;
        if (C.moves) {
          const k = 1 - ease((v - (s === B.back ? 0.06 : 0)) / 0.14);
          if (k > 0) {
            const st = rot(yawQ(-yaw), sub(cur.here, pos)); q = { ...goal, an: mix(goal.an, st, k), q: slerp(goal.q, cur.q, k), t: slerp(goal.t, cur.t, k) };
            if (k < 1) q.an[2] += Math.max(0, Math.min(0.10, Math.hypot(goal.an[0] - st[0], goal.an[1] - st[1]) * 0.4) * Math.min(1, 3 * k * (1 - k) * 1.4) - this.sole(q));
          }
        } else {
          const second = B.order[1] === s, k = ease((v - (second ? 0.07 : 0)) / (second ? 0.15 : 0.13));
          if (k < 1) {
            const st = rot(yawQ(-yaw), sub(cur.here, pos)), tw = yawQ(B.yaw - yaw), far = Math.hypot(goal.an[0] - st[0], goal.an[1] - st[1]); q = { ...goal, an: mix(st, goal.an, k), q: slerp(qm(tw, cur.q), goal.q, k), t: slerp(qm(tw, cur.t), goal.t, k) };   // a foot stays on its spot on the floor until it steps, whichever way he turns
            q.an[2] += Math.min(0.12, far * 0.22) * Math.sin(Math.PI * k) - (k <= 0 ? Math.min(3 * u, Math.max(0, this.sole(cur))) : 0);
          }
        }
        if (q !== goal) { const low = this.sole(q); if (low < 0) q.an[2] -= low; }
      }
      feet[s] = q;
    }
    h = [h[0], h[1], h[2]]; if (B && B.changed) h[1] += (C.moves ? 1 : -1) * this.ground * B.u * Math.exp(-B.u / 0.045);
    if (B) for (let i = 0; i < 12 && this.legs(A, h, feet, C.moves ? 1 - ease((B.u - 0.2) / 0.2) : 0) > 0.998; i++) h[2] -= 0.01;
    if (B) this.lift(A, h);
    for (const [i, a, b] of this.half) A[i] = slerp(A[a], A[b], 0.5);
    this.cloth(A, h, own, begin ? this.clip(kind, t + dt * C.rate)[0] : null, yawQ(yaw), w ? Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)) : 0);   // the short way: half a circle left and half a circle right are the same heading
    this.was = { kind, t, feet, pos, moves: C.moves, pose: [this.locals(A), h] };
    this.turns = this.locals(A); this.hips = h; this.yaw = yaw;
    if (B && (B.u += STEP) > 0.5) this.blend = null;
    if (turn && (turn.u += STEP) >= 0.1) this.turning = null;
  }
  locals(A) { return A.map((q, i) => this.par[i] < 0 ? q : A[this.par[i]] === q ? Q0 : qm(inv(A[this.par[i]]), q)); }

  // ---- coat, braid, apron and sash. Their place is the clip's own, hung on the body as it is now; `off` is how far each piece still is from there, and it swings out.
  cloth(A, hip, own, next, face, spun) {   // hip: where the hips are; own: the new move's pose; next: the same one step later, only when a move begins; spun: how far he turned in this step
    for (const c of this.chains) {
      let up = A[this.par[c[0].b]], soon = up;
      for (const l of c) {
        up = qm(up, own[l.b]); const T = qm(face, up);
        if (l.W) {
          if (next) {   // a new move: go on from where the cloth is, as fast as it was going
            soon = qm(soon, next[l.b]); const was = turnOf(qm(l.W, inv(l.old || l.W))), here = qm(toTurn(was), l.W);
            l.off = turnOf(qm(here, inv(T))); l.v = mul(sub(was, turnOf(qm(qm(face, soon), inv(T)))), 1 / STEP); const f = len(l.v); if (f > FAST) l.v = mul(l.v, FAST / f);
          } else if (Math.abs(spun) > 1e-4) l.off = turnOf(qm(toTurn(l.off), yawQ(-spun * SPIN)));   // he turns under it
          const n = 4, e = STEP / n; for (let i = 0; i < n; i++) { l.v = add(l.v, mul(add(mul(l.off, -l.w * l.w), mul(l.v, -2 * l.z * l.w)), e)); l.off = add(l.off, mul(l.v, e)); }
          const a = len(l.off); if (a > MOSTLAG) l.off = mul(l.off, MOSTLAG / a); if (a < 1e-4 && len(l.v) < 1e-3) { l.off = [0, 0, 0]; l.v = [0, 0, 0]; }
        }
        l.T = qm(toTurn(l.off), T); A[l.b] = qm(inv(face), l.T);
      }
    }
    let moved = this.clear(A, hip);
    for (const c of this.chains) for (const l of c) {   // the push comes and goes softly
      if (next) l.fix = [0, 0, 0]; const want = turnOf(qm(qm(face, A[l.b]), inv(l.T))); l.fix = mix(l.fix, want, len(want) > len(l.fix) ? QUICK : SOFT); if (len(l.fix) < 1e-4) l.fix = [0, 0, 0];
      if (len(l.fix)) moved = true; A[l.b] = qm(inv(face), qm(toTurn(l.fix), l.T));
    }
    if (moved) this.clear(A, hip);   // easing off may bring it back in, and then the push has to stay
    for (const c of this.chains) for (const l of c) { l.old = l.W; l.W = qm(face, A[l.b]); l.fix = turnOf(qm(l.W, inv(l.T))); }
  }
  bend(A, H, c, push) {   // moves the ends of a chain's pieces by `push`; what hangs below comes along
    const rel = c.map((l, i) => qm(inv(A[i ? c[i - 1].b : this.par[l.b]]), A[l.b])); let up = A[this.par[c[0].b]], h = H[c[0].b];
    c.forEach((l, i) => { let q = qm(up, rel[i]); const p = push[i], d = rot(q, sub(l.tip, this.rest[l.b])); if (p) q = qunit(qm(between(unit(d), unit(add(d, p))), q)); A[l.b] = q; H[l.b] = h; h = add(h, rot(q, sub(l.tip, this.rest[l.b]))); up = q; });
  }
  // Keeps the cloth out of legs, arms, trunk and floor: the coat at its surface points, the braid and the apron at the ends of their joints. True if it moved anything.
  clear(A, hip) {
    let moved = false; const H = this.heads(A, hip), ix = this.ix, P = n => H[ix[n]], legs = [], more = (v, p) => !v || len(p) > len(v) ? p : v;
    for (const s of SIDES) legs.push([P('UpperLeg' + s), P('LowerLeg' + s), 0.085, 0.115], [P('LowerLeg' + s), P('Foot' + s), 0.128, 0.06]);
    const gap = (x, [a, b, r0, r1]) => { const m = sub(b, a), t = clamp(dot(sub(x, a), m) / dot(m, m), 0, 1); return [sub(x, add(a, mul(m, t))), r0 + (r1 - r0) * t + ROOM]; };
    const out = (d, o, r) => { const a = dot(d, o), lat = dot(d, d) - a * a; return lat < r * r ? Math.max(0, Math.sqrt(r * r - lat) - a) : 0; };   // how far along o until it is clear
    for (let n = 0; n < 6; n++) {
      const push = {}; let any = false;
      for (const c of this.coat) {
        let X = 0, Y = 0, Z = 0; for (const [b, k, u, v, w] of c.w) { const [x, y, z, s] = A[b], h = H[b], a = 2 * (y * w - z * v), d = 2 * (z * u - x * w), e = 2 * (x * v - y * u); X += k * (h[0] + u + s * a + y * e - z * d); Y += k * (h[1] + v + s * d + z * a - x * e); Z += k * (h[2] + w + s * e + x * d - y * a); }   // rot(), written out: this runs for every point in every step
        const x = [X, Y, Z], o = rot(A[0], c.out); let need = 0;
        for (const l of legs) { const a = l[0], b = l[1], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], px = X - a[0], py = Y - a[1], pz = Z - a[2], t = clamp((px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz), 0, 1), d = [px - ux * t, py - uy * t, pz - uz * t], r = l[2] + (l[3] - l[2]) * t + ROOM; if (dot(d, d) < 0.09) need = Math.max(need, out(d, o, r)); }
        const low = Math.max(0, 0.025 - x[2]); if (need < 0.001 && !low) continue; any = true; const v = add(mul(o, Math.min(need, 0.2) + low * 0.6), [0, 0, low]);
        for (const [b, k] of c.w) if (b !== 0) push[b] = more(push[b], mul(v, k / c.kk));
      }
      if (!any) break; moved = true; for (const c of this.cape) this.bend(A, H, c, c.map(l => push[l.b] && mul(push[l.b], 0.8)));
    }
    const front = unit(add(rot(A[0], FWD), [0, 0, 0.6])), back = unit(add(rot(A[ix.Chest], [0, 1, 0]), [0, 0, 0.5])), body = [[P('Hips'), P('Chest'), 0.11, 0.11], [P('Chest'), P('Neck'), 0.12, 0.06]]; for (const s of SIDES) body.push([P('UpperArm' + s), P('LowerArm' + s), 0.05, 0.05], [P('LowerArm' + s), P('Hand' + s), 0.05, 0.05]);
    for (const [c, o, solid] of [[this.apron, front, [legs[0], legs[2]]], [this.tail, back, body]]) for (let n = 0; n < 4; n++) {
      let any = false; const push = c.map((l, i) => { if (c === this.tail && i < 2) return null; const x = add(H[l.b], rot(A[l.b], sub(l.tip, this.rest[l.b]))); let need = 0; for (const s of solid) { const [d, r] = gap(x, s); need = Math.max(need, out(d, o, r)); } if (need < 0.001) return null; any = true; return mul(o, Math.min(need, 0.2)); });
      if (!any) break; moved = true; this.bend(A, H, c, push);
    }
    return moved;
  }
}
