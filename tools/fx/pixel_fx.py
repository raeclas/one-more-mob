"""Omniblade's ten skills reworked as pixel effects, as a clip: concepts/fx-rework.mp4. Each has its own colour, shape, ground mark and aftermath.
Shapes are number fields (0..1) painted with a five-step colour ramp at sprite size, so they look drawn, then a soft glow is added on top.
Run: python tools/fx/pixel_fx.py            (still frames only: add  still 1.2 3.4 ...)"""
import math, subprocess, sys
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd
Z, W, H, C, FPS = 3, 480, 300, 208, 30; R = 'field3d/assets/'; Y, X = np.mgrid[:H, :W].astype(np.float32); rng = np.random.default_rng(4)
N = nd.gaussian_filter(rng.random((256, 256)), 3, mode='wrap'); N = np.argsort(np.argsort(N.ravel())).reshape(256, 256).astype(np.float32) / 65535; F = nd.gaussian_filter(rng.random((256, 256)), 1.2, mode='wrap'); F = np.argsort(np.argsort(F.ravel())).reshape(256, 256).astype(np.float32) / 65535
noise = lambda u, v, t=N: t[np.floor(v).astype(int) % 256, np.floor(u).astype(int) % 256]
ramp = lambda *c: np.array([[int(h[i:i + 2], 16) for i in (0, 2, 4)] for h in c], np.float32)
ROSE = ramp('4a0a3a', 'b0164f', 'ff3d6e', 'ffa3b8', 'ffffff'); MOON = ramp('18205c', '2b55cc', '4fb0ff', 'baf0ff', 'ffffff'); FIRE = ramp('5a1020', 'c22c18', 'ff701c', 'ffc940', 'fffbe0'); VOLT = ramp('2a1470', '6a35e8', '35c8ff', 'b4fff2', 'ffffff'); GOLD = ramp('4a1450', 'b03a5a', 'ff9a24', 'ffdc60', 'fffdea'); JADE = ramp('0a4048', '0f8a78', '38dca0', 'b4ffd4', 'ffffff'); AMBER = ramp('54201c', 'c05a18', 'ffab2e', 'ffe68a', 'ffffff'); NIGHT = ramp('24104e', '6428c8', 'b06aff', 'ffd890', 'fffbec'); BLOOD = ramp('200810', '8c0c22', 'f02440', 'ffe4e4', 'ffffff'); BONE = ramp('50505a', '8c8c96', 'c8c8d0', 'f0f0f4', 'ffffff'); SMOKE = ramp('3a2a34', '5c444c', '86706c', 'b0a092', 'd8cdb8')
cl = lambda v, a=0, b=1: np.minimum(b, np.maximum(a, v)); out = lambda p: 1 - (1 - min(1, max(0, p))) ** 3; seg = lambda t, a, b: min(1, max(0, (t - a) / (b - a)))
class Layer:
    def __init__(s): s.c = np.zeros((H, W, 3), np.float32); s.a = np.zeros((H, W), np.float32); s.g = np.zeros((H, W, 3), np.float32)
    def paint(s, I, r, a=1.0, glow=1.0):
        b = np.digitize(I, (.14, .32, .52, .72, .9)); m = b > 0; col = r[np.maximum(b, 1) - 1]
        s.c[m] = col[m] if a >= 1 else s.c[m] * (1 - a) + col[m] * a; s.a[m] = np.maximum(s.a[m], a); s.g[m] += col[m] * (glow * a * (b[m, None] / 5) ** 2)
def disc(x, y, rx, ry=None): return np.hypot((X - x) / rx, (Y - y) / (ry or rx))
def ring(x, y, r, w, flat=.42): d = np.abs(np.hypot(X - x, (Y - y) / flat) - r); return cl(1 - d / max(w, .5))
def stroke(x0, y0, x1, y1, w, head=1, gone=0, bend=0, belly=.5):   # a tapered cut: drawn on by head, torn off along its hairs by gone
    L = math.hypot(x1 - x0, y1 - y0); ux, uy = (x1 - x0) / L, (y1 - y0) / L; u = ((X - x0) * ux + (Y - y0) * uy) / L; v = (Y - y0) * ux - (X - x0) * uy - bend * L * 4 * u * (1 - u)
    k = np.where(u < belly, u / belly, (1 - u) / (1 - belly)); k = np.sqrt(cl(k)); wd = w * k; hair = noise(u * 40, v * 3.1 + 40); I = cl(1.25 - np.abs(v) / np.maximum(wd, .01) + (hair - .5) * .5); I[(u < 0) | (u > head) | (wd < .4)] = 0
    return I * (hair * .55 + .45 * u + .02 > gone * 1.05) if gone > 0 else I
def crescent(x, y, rx, ry, rot, a0, a1, w, head=1, gone=0):   # a wide sweep; bright outside, hairs inside
    c, s = math.cos(rot), math.sin(rot); px, py = (X - x) * c + (Y - y) * s, (Y - y) * c - (X - x) * s; q = np.hypot(px / rx, py / ry); sg = 1 if a1 > a0 else -1; an = np.mod((np.arctan2(py / ry, px / rx) - a0) * sg, 2 * math.pi) / abs(a1 - a0)
    k = np.sin(np.pi * cl(an) ** .8); wd = w * k + .001; d = (1 - q) / wd; hair = noise(an * 26, q * 230, F); I = np.where((d > -.06) & (d < 1), cl(1.12 - d * .95 + (hair - .5) * 1.0 * cl(d * 2)), 0); I[(an > head) | (k < .04)] = 0
    return I * (hair * .5 + .5 * an + .02 > gone * 1.05) if gone > 0 else I
def bits(l, seed, n, x, y, t, life, speed, r, size=2, grav=0, ang=(0, 2 * math.pi), flat=1, streak=0, drag=2.2):
    g = np.random.default_rng(seed); a = g.uniform(*ang, n); v = speed * g.uniform(.25, 1, n); lf = life * g.uniform(.5, 1, n); sz = size * g.uniform(.5, 1.3, n)
    for i in range(n):
        p = t / lf[i]
        if not 0 <= p < 1: continue
        d = v[i] * (1 - math.exp(-drag * t)) / drag; px, py = x + math.cos(a[i]) * d, y + math.sin(a[i]) * d * flat + grav * t * t; s = max(1, round(sz[i] * (1 - p) + .4)); col = r[min(4, int((1 - p) * 5))]
        for j in range(1 + int(streak * (1 - p))):
            qx, qy = int(px - math.cos(a[i]) * j * s), int(py - math.sin(a[i]) * j * s * flat)
            if 0 <= qx < W - s and 0 <= qy < H - s: l.c[qy:qy + s, qx:qx + s] = col; l.a[qy:qy + s, qx:qx + s] = 1; l.g[qy:qy + s, qx:qx + s] += col * .5
def star(l, x, y, r, col, k):   # four-pointed hit star
    if k > 0: dx, dy = np.abs(X - x) / (r * k), np.abs(Y - y) / (r * k); e = dx ** .4 + dy ** .4; d = np.maximum(dx, dy) * 0 + np.abs((X - x) + (Y - y)) / (r * k * .62); q = np.abs((X - x) - (Y - y)) / (r * k * .62); l.paint(np.maximum(cl(1 - (e - .92) * 3.2) * (e < 1.2), cl(1 - (d ** .4 + q ** .4 - .86) * 3.4) * (d ** .4 + q ** .4 < 1.1)), col, 1, 1.8)
def glyph(l, x, y, r, t, col, k):   # the mark on the floor while he gathers strength
    if k <= 0: return
    dx, dy = X - x, (Y - y) / .42; d = np.hypot(dx, dy); a = np.arctan2(dy, dx) + t * 2.5; e = r * out(k); I = cl(1 - np.abs(d - e) / 2.2) * .8 + cl(1 - np.abs(d - e * .72) / 1.8) * .6 * (np.mod(a * 12 / math.pi, 2) < 1.3); I += cl(1 - np.abs(np.abs(np.mod(a, math.pi / 3) - math.pi / 6) * d - e * .12) / 2) * (d < e * .72) * (d > e * .3) * .6; l.paint(cl(I), col, .85, .5)
KX, KY, HX, HY = 205, 205, 309, 150; TX, TY, HIT = 207, 143, .34   # king's foot, hero's foot, the target's middle, seconds to the blow
def rose(b, f, t, S):   # X Slash
    glyph(b, HX, HY, 34, t, ROSE, seg(t, 0, .16) * (t < .5)); v = t - HIT; g = seg(v, .22, .62)
    if v > -.06: f.paint(stroke(300, 78, 96, 214, 17, seg(v, -.06, .02), g, .05), ROSE)
    if v > .05: f.paint(stroke(112, 80, 306, 212, 17, seg(v, .05, .12), seg(v, .3, .7), -.05), ROSE); star(f, TX, TY, 95, ROSE, 1 - seg(v, .12, .36))
    if v > .1: b.paint(ring(TX, 194, 40 + 95 * out((v - .1) / .4), 7 * (1 - seg(v, .1, .5))), ROSE, 1, .7); bits(f, 1, 46, TX, TY, v - .1, .75, 420, ROSE, 4, 40, streak=3); bits(f, 2, 26, TX, TY - 20, v - .1, 1.3, 170, ROSE[1:4].repeat(2, 0)[:5], 4, 60)
    S['lit'] = .8 * (0 <= v < .05 or .12 <= v < .2); S['shake'] = 3 * (1 - seg(v, .1, .3)) * (v > .1)
def moon(b, f, t, S):   # Crescent Slash: a moon rises behind the target and he cuts it in two
    v = t - HIT - .22; up = out(t / .4); mx, my, r = TX + 4, 150 - 62 * up, 72; S['veil'] = (.42 * seg(t, 0, .25) * (1 - seg(v, .6, 1)), (22, 30, 92)); gone = seg(v, .3, .95); sl = 20 * out((v - .06) / .7) if v > .06 else 0
    for side in (-1, 1):
        x, y = mx + side * sl * .5, my + side * sl * .9; d = disc(x, y, r); cut = ((Y - y) - (X - x) * -.35) * side > (0 if v > .06 else -99 if side > 0 else 0); I = np.where(d < 1, .95 - .2 * (noise((X - x) * .9 + 90, (Y - y) * .9 + 90) > .74) - .2 * (disc(x - 13, y - 10, r * 1.02) > 1) - .24 * (disc(x - 20, y - 16, r * 1.12) > 1), 0) * cut
        if v <= .06 and side < 0: continue
        if gone > 0: I = I * (noise(X * 1.5, Y * 1.5 + 30 * gone, F) > gone)
        b.paint(I, MOON, 1, .34)
    glyph(b, HX, HY, 38, t, MOON, seg(t, 0, .16) * (v < .1))
    if v > -.08: f.paint(crescent(TX, 108, 176, 104, -.12, -.25, math.pi + .3, .5, seg(v, -.08, .06), seg(v, .24, .72)), MOON)
    if v > -.02: f.paint(crescent(TX, 104, 194, 120, -.12, -.1, math.pi + .1, .07, seg(v, -.02, .12), seg(v, .16, .5)), MOON)
    if v > .02: star(f, 232, 196, 80, MOON, 1 - seg(v, .02, .28)); b.paint(ring(TX, 200, 60 + 120 * out(v / .5), 9 * (1 - seg(v, 0, .5))), MOON, 1, .7); bits(f, 5, 60, TX, 190, v, 1.0, 430, MOON, 4, 30, (math.pi, 2 * math.pi), streak=3); bits(f, 6, 40, mx, my + 20, v - .3, 1.2, 120, MOON, 3, 45)
    S['lit'] = .85 * (0 <= v < .1); S['shake'] = 5 * (1 - seg(v, 0, .3)) * (v > 0); S['hit'] = HIT + .22
def fire(b, f, t, S):   # Meteoric Cut
    v = t - HIT - .16; gx, gy = 196, 196; S['hit'] = HIT + .16; glyph(b, gx, gy, 66, -t, FIRE, seg(t, 0, .22) * (v < .05)); p = seg(v, -.24, 0) ** 1.4
    if v < .02 and p > 0:
        hx, hy = 470 + (gx - 470) * p, -190 + (gy - 20 + 190) * p; ux, uy = .583, -.812; u = (X - hx) * ux + (Y - hy) * uy; w = np.abs((X - hx) * -uy + (Y - hy) * ux); n = noise(u * .8 - t * 700, w * 2.2, N); wd = np.where(u < 0, 26 * np.sqrt(cl(1 + u / 26)), 27 * cl(1 - u / 250) ** .7); f.paint(cl(1.35 - w / np.maximum(wd, .1) * .95 - cl(u / 330) - (n - .35) * .9 * cl(u / 40)) * (wd > .5), FIRE, 1, 1.2)
    if v >= 0:
        q = out(v / .32); fade = seg(v, .16, .66); d = np.hypot((X - gx) / (62 + 96 * q), (Y - gy + 6) / (36 + 104 * q)); n = noise(X * .42, Y * .42 + v * 60) * .65 + noise(X * .95 + 50, Y * .95 + v * 120) * .35; dome = cl(1.62 - d * 1.0 - n * .95 - fade * 1.3) * (Y < gy + 26 * np.sqrt(cl(1 - ((X - gx) / (62 + 96 * q)) ** 2))) * (d < 1.05); f.paint(dome, FIRE, 1, 1.0)
        c = np.arctan2((Y - gy) / .42, X - gx); rr = np.hypot(X - gx, (Y - gy) / .42); ray = noise(c * 7 + 60, rr * .12 + 9, F); crack = cl(1.2 - np.abs(np.mod(c * 9 / (2 * math.pi) + (noise(rr * .5, c * 3 + 30) - .5) * .5, 1) - .5) * rr / 4.2) * (rr < 128 * out(v / .15) * (.6 + .5 * ray)); b.paint((rr < 78 * q) * .2 * (v < 1.25), SMOKE, .55, 0); b.paint(crack * (1 - seg(v, .5, 1.35)), FIRE, 1, .9); b.paint(ring(gx, gy, 50 + 165 * out(v / .5), 12 * (1 - seg(v, 0, .5))), FIRE, 1, .8)
        bits(f, 9, 70, gx, gy - 10, v, 1.1, 560, FIRE, 5, 190, (math.pi * 1.08, math.pi * 1.92), streak=3); bits(f, 10, 44, gx, gy - 30, v - .2, 1.3, 150, FIRE, 3, -34)
    S['lit'] = .9 * (0 <= v < .12); S['flash'] = .8 * (0 <= v < .05); S['shake'] = 9 * (1 - seg(v, 0, .45)) * (v > 0)
def volt(b, f, t, S):   # Light Speed Slash: he is in eight places at once
    v = t - HIT - .72; S['hit'] = HIT + .72; S['veil'] = (.5 * seg(t, .1, .3) * (1 - seg(v, .1, .5)), (24, 12, 74)); glyph(b, TX, 190, 104, t, VOLT, seg(t, .05, .3) * (v < .05))
    for i in range(8):
        s = t - .3 - i * .085; a = (i * 3 % 8) * math.pi / 4 + .35; x, y = TX + 132 * math.cos(a), 186 + 60 * math.sin(a); x2, y2 = 2 * TX - x, 2 * 186 - y
        if s >= 0 and v < .03: S['ghosts'].append((round(math.atan2(-math.cos(a), -math.sin(a)) / (math.pi / 4)) % 8, 1 + i % 8, x, y, max(0, .95 - s * 1.5)))
        if s >= .03: f.paint(stroke(x * 1.25 - TX * .25, y - 44, x2 * 1.25 - TX * .25, y2 - 44, 7 + 8 * (v > -.02) * (v < .12), seg(s, .03, .08), seg(v, .08, .45), .02 * (-1) ** i), VOLT, 1, .8)
    if v > -.03: star(f, TX, TY, 165, VOLT, 1 - seg(v, .02, .4)); b.paint(ring(TX, 194, 50 + 180 * out(v / .5), 12 * (1 - seg(v, 0, .55))), VOLT, 1, .8); bits(f, 14, 90, TX, TY, v, 1.0, 620, VOLT, 4, 20, streak=5); bits(f, 15, 36, TX, TY, v - .1, 1.2, 200, VOLT, 3, -20)
    S['lit'] = .9 * (0 <= v < .12); S['flash'] = .55 * (0 <= v < .04); S['shake'] = 7 * (1 - seg(v, 0, .35)) * (v > 0); S['hide'] = .3 < t < HIT + .62
def eclipse(b, f, t, S):   # Eclipse Finisher
    v = t - 1.35; S['hit'] = 1.35; ex, ey, r = TX, 74, 50 * out(seg(t, .1, .6)); S['veil'] = (.86 * seg(t, 0, .35) * (1 - seg(v, .5, 1.2)), (26, 8, 44)); an = np.arctan2(Y - ey, X - ex); d = np.hypot(X - ex, Y - ey); live = seg(t, .3, .8) * (1 - seg(v, .1, .5))
    if r > 1:
        reach = (30 + 42 * noise(an * 13 + 100, d * .25 - t * 55 + 20) + 26 * (noise(an * 30 + 9, t * 9 + 0 * d, F) > .82)) * live + .1; b.paint(cl(1.15 - (d - r) / reach) * (d > r - 2) * (live > 0), GOLD, 1, 1.0)
        m = (d < r - 1) & (v < .3); b.c[m] = (16, 6, 26); b.a[m] = 1; b.g[m] = 0
    glyph(b, TX, 192, 132, t * .6, GOLD, seg(t, .35, .8) * (v < .1)); bits(f, 20, 40, TX, 226, t - .3, 1.5, 260, GOLD, 3, -46, (math.pi, 2 * math.pi), .1)
    if -.32 < v < 0: f.paint(stroke(TX + 1, -60, TX, 214, 2.2, seg(v, -.32, -.2)), GOLD, 1, 1.5)
    if v >= -.02:
        k = 1 - seg(v, .22, .7); n = noise(X * 3 + 20, Y * .5 - v * 900, F); wx = np.abs(X - TX) / (46 * out((v + .04) / .1) * k + .01); f.paint(cl(1.4 - wx - n * .55 * cl(wx * 1.6)) * (Y < 200 + 10 * np.sqrt(cl(1 - wx * wx))) * (k > .02), GOLD, 1, 1.0)
        for j, sp in enumerate((250, 190, 120)): b.paint(ring(TX, 196, 40 + sp * out((v - j * .09) / .6), 15 * (1 - seg(v, j * .09, .7 + j * .09))) * (v > j * .09), GOLD, 1, .8)
        for sd in (-1, 1): f.paint(crescent(TX, 196, 150 * out(v / .25) + 1, 128 * out(v / .25) + 1, 0, -math.pi / 2, -math.pi / 2 + sd * 1.75, .3, 1, seg(v, .2, .75)), GOLD, 1, .8)
        bits(f, 22, 120, TX, 180, v, 1.4, 760, GOLD, 5, 120, (math.pi, 2 * math.pi), streak=5); bits(f, 23, 60, TX, 200, v - .2, 1.6, 420, GOLD, 3, -40, flat=.4)
    S['lit'] = 1.0 * (0 <= v < .16); S['flash'] = .92 * (0 <= v < .07); S['shake'] = 13 * (1 - seg(v, 0, .6)) * (v > 0)
def trail(b, f, t, S):   # Trailing Light, the every-hit cut: tiny and over at once, ten a second must not pile up
    for i in range(6):
        v = t - .2 - i * .17
        if 0 <= v < .24: m = (-1) ** i; dy = (i * 37 % 40) - 20; f.paint(stroke(TX + m * 82, 118 + dy, TX - m * 78, 164 + dy * .6, 7, seg(v, 0, .05), seg(v, .07, .23), .07 * m), JADE, 1, .7); S['lit'] = max(S['lit'], .3 * (v < .04)); bits(f, 40 + i, 7, TX - m * 40, 150 + dy * .6, v, .3, 260, JADE, 2, 30, streak=2)
    S['hit'] = .2
def triple(b, f, t, S):   # Triple Slash: three gusts, one after the other
    v = t - HIT; glyph(b, HX, HY, 34, t, JADE, seg(t, 0, .16) * (t < .5))
    for i in range(3):
        s = v - i * .1; y = 100 + i * 34
        if s > -.05: f.paint(crescent(TX + 6, y - 34, 128 - i * 6, 58, -.22, .1, math.pi - .1, .42, seg(s, -.05, .04), seg(s, .24, .6)), JADE)
        if 0 <= s < .05: S['lit'] = .7
        if s > 0: bits(f, 50 + i, 22, TX - 70, y + 14, s, .8, 380, JADE, 3, 10, (math.pi * .75, math.pi * 1.35), streak=4)
    if v > .2:
        star(f, TX - 30, 150, 74, JADE, 1 - seg(v, .22, .42)); w = v - .2
        for k in range(3): b.paint(crescent(TX, 196 - k * 5, (70 + k * 26) + 60 * out(w / .5), (26 + k * 9) + 24 * out(w / .5), 0, w * 9 + k * 2.1, w * 9 + k * 2.1 + 2.6, .16, 1, seg(w, .2, .7)), JADE, 1, .6)
    S['shake'] = 3 * (1 - seg(v, .2, .4)) * (v > .2)
def wheel(b, f, t, S):   # Wheel Slash: a ring of blade light around them both; the far half passes behind the target
    v = t - HIT; S['hit'] = HIT + .16; glyph(b, TX, 190, 118, t, AMBER, seg(t, 0, .22) * (v < .3))
    if v > -.05:
        for k, (rx, w, dl) in enumerate(((172, .34, 0), (194, .08, .06))):
            I = crescent(TX, 176, rx, rx * .46, -.06, .9, .9 + 2 * math.pi * .96, w, seg(v - dl, -.05, .3), seg(v - dl, .34, .85)); near = Y > 176 + (X - TX) * -.06; b.paint(I * ~near, AMBER); f.paint(I * near, AMBER)
        w = v - .16
        if w > 0: star(f, TX - 6, 150, 100, AMBER, 1 - seg(w, .02, .3)); b.paint(ring(TX, 190, 60 + 160 * out(w / .5), 10 * (1 - seg(w, 0, .55))), AMBER, 1, .7); bits(f, 60, 80, TX, 188, w, .9, 520, AMBER, 4, 20, flat=.5, streak=4)
        S['lit'] = .85 * (0 <= w < .1); S['shake'] = 5 * (1 - seg(w, 0, .3)) * (w > 0)
def night(b, f, t, S):   # Nightfall Cut: night falls with its stars, then a violet and gold crescent wider than the picture
    v = t - .95; S['hit'] = .95; S['veil'] = (.84 * seg(t, 0, .3) * (1 - seg(v, .6, 1.2)), (14, 12, 52)); live = seg(t, .15, .4) * (1 - seg(v, .4, .9)); g = np.random.default_rng(8)
    for i in range(70):
        x, y, p = int(g.uniform(2, W - 4)), int(g.uniform(2, H - 4)), g.random(); tw = live * (.5 + .5 * math.sin(t * 9 + p * 40))
        if tw > .3: s = 2 if p > .7 else 1; b.c[y:y + s, x:x + s] = NIGHT[4] if p > .4 else NIGHT[3]; b.a[y:y + s, x:x + s] = 1; b.g[y:y + s, x:x + s] += NIGHT[3] * tw
        if p > .9 and tw > .6: b.c[y, max(0, x - 3):x + 5] = NIGHT[3]; b.c[max(0, y - 3):y + 5, x] = NIGHT[3]; b.a[y, max(0, x - 3):x + 5] = 1; b.a[max(0, y - 3):y + 5, x] = 1
    glyph(b, HX, HY, 46, t, NIGHT, seg(t, .2, .5) * (v < .05)); star(f, HX - 26, HY - 34, 52, NIGHT, seg(t, .55, .7) * (1 - seg(t, .78, .9)))
    if v > -.07: f.paint(crescent(TX, 66, 262, 178, -.1, -.3, math.pi + .35, .48, seg(v, -.07, .08), seg(v, .34, .95)), NIGHT, 1, 1.2)
    if v > 0: f.paint(crescent(TX, 60, 284, 196, -.1, -.1, math.pi + .1, .05, seg(v, 0, .14), seg(v, .25, .7)), GOLD, 1, 1.2); star(f, TX, 160, 150, NIGHT, 1 - seg(v, .04, .4)); b.paint(ring(TX, 196, 60 + 210 * out(v / .6), 13 * (1 - seg(v, 0, .65))), NIGHT, 1, .9); bits(f, 70, 100, TX, 170, v, 1.3, 640, NIGHT, 4, 30, streak=5); bits(f, 71, 50, TX, 120, v - .1, 1.6, 300, GOLD, 3, 60)
    S['lit'] = .95 * (0 <= v < .13); S['flash'] = .6 * (0 <= v < .05); S['shake'] = 9 * (1 - seg(v, 0, .45)) * (v > 0)
def throat(b, f, t, S):   # Throat Slash: a held breath, then one line across everything in black, white and red
    v = t - .85; S['hit'] = .85; S['veil'] = (.7 * seg(t, .1, .45) * (v < 0), (10, 8, 16)); S['mono'] = 1 - seg(v, .42, .75) if v >= 0 else 0; glyph(b, HX, HY, 40, t, BLOOD, seg(t, .05, .3) * (v < 0))
    if -.2 < v < 0: f.paint(stroke(-60, 205, 540, 82, 2, seg(v, -.2, -.06)), BLOOD, 1, 1.4)
    if v >= 0:
        an = np.arctan2(Y - 143, X - TX); d = np.hypot(X - TX, Y - 143); q = noise(an * 34 + 110, np.full_like(X, math.floor(t * 15) * 17.), F); b.paint(cl((q - .7) * 4) * cl((d - 120) / 60) * (v < .42), BONE, 1, .2)
        f.paint(stroke(-150, 216, 620, 76, 30, seg(v, 0, .04), seg(v, .36, .85)), BLOOD, 1, 1.1)
        for o_, w_ in ((-30, 4), (32, 5)): f.paint(stroke(-120, 216 + o_, 600, 76 + o_, w_, seg(v, .03, .08), seg(v, .2, .5)), BLOOD, 1, .8)
        bits(f, 80, 110, TX, 146, v - .03, 1.1, 760, BLOOD, 4, 60, (-.55, .3), streak=6); bits(f, 81, 60, TX, 146, v - .03, 1.0, 560, BLOOD, 4, 60, (math.pi - .5, math.pi + .3), streak=6)
    S['lit'] = .9 * (0 <= v < .1); S['shake'] = 10 * (1 - seg(v, 0, .4)) * (v > 0)
ALL = [('Trailing Light, every hit', trail, 1.5, 9, '1,204', .8), ('X Slash', rose, 1.55, 9, '12,039', 1), ('Triple Slash', triple, 1.7, 9, '38,150', 1.1), ('Crescent Slash', moon, 2.0, 10, '64,283', 1.2), ('Wheel Slash', wheel, 1.8, 10, '98,720', 1.25), ('Meteoric Cut', fire, 2.15, 11, '157,400', 1.35), ('Light Speed Slash', volt, 2.35, 9, '642,814', 1.5), ('Nightfall Cut', night, 2.6, 10, '2,418,300', 1.7), ('Throat Slash', throat, 2.3, 9, '3,870,025', 1.8), ('Eclipse Finisher', eclipse, 3.1, 10, '9,641,314', 2)]
SHOW = ALL
sheet = Image.open('concepts/sprite8/omniblade.png').convert('RGBA'); hero = lambda c, r: sheet.crop((c * C, r * C, c * C + C, r * C + C)); ks = Image.open(R + 'sprites/slime-king.png').convert('RGBA'); KW, KH = 272, 152
g_ = Image.open(R + 'hub/grass.webp').convert('RGB').resize((213, 133)); G = Image.new('RGB', (W, H)); [G.paste(g_, (x, y)) for y in range(0, H, 133) for x in range(0, W, 213)]; G = np.asarray(G).astype(np.float32); G = G * .5 + G.mean((0, 1)) * .5; big = ImageFont.truetype('arialbd.ttf', 22); small = ImageFont.truetype('segoeuib.ttf', 42)
def over(a, rgb, al): a[:] = a * (1 - al[..., None]) + rgb * al[..., None]
def stamp(a, im, x, y, k=1, tint=None, w=0):
    i = np.asarray(im).astype(np.float32); x, y = round(x), round(y); x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + i.shape[1]), min(H, y + i.shape[0]); i = i[y0 - y:y1 - y, x0 - x:x1 - x]; c = i[..., :3]; c = c * .25 + np.array(tint) * .75 if tint is not None else c; c = c + (255 - c) * w; over(a[y0:y1, x0:x1], c, i[..., 3] / 255 * k)
def frame(T):
    i = 0
    while i < len(SHOW) - 1 and T >= SHOW[i][2]: T -= SHOW[i][2]; i += 1
    name, fn, dur, row, dmg, size = SHOW[i]; t = math.floor(T * 20 + 1e-6) / 20 if T > .2 else T; S = dict(lit=0, flash=0, shake=0, veil=(0, (0, 0, 0)), ghosts=[], hide=False, hit=HIT); b, f = Layer(), Layer(); fn(b, f, T, S); hit = S['hit']; a = G.copy()
    a = a * (1 - S['veil'][0]) + np.array(S['veil'][1], np.float32) * S['veil'][0]; dark = 1 - S['veil'][0] * .45
    for x, y, w in ((KX - 2, KY - 20, 66), (HX, HY, 20)): over(a, np.array((16, 22, 20), np.float32), (disc(x, y, w, w * .38) < 1) * .36)
    over(a, b.c, b.a); s = T - hit + .2; col, r = (7, 0) if s < 0 or s > 1.05 else (min(7, 1 + int(s / .05)), row)
    for c_, r_, x, y, k in S['ghosts']: stamp(a, hero(c_, r_), x - 104, y - 151, k, (90, 215, 255))
    if not S['hide']: stamp(a, hero(col, r), HX - 104, HY - 151)
    stamp(a, ks.crop(((n := int(T * 10) % 12) * KW, 0, n * KW + KW, KH)), KX - KW / 2, KY - KH + 8, 1, None, S['lit']); over(a, f.c, f.a); a = a * (1 - S['flash']) + 255 * S['flash']
    if S.get('mono'):   # the world loses its colour, the cut keeps it
        y = np.where(a.mean(2) > 105, 235., 24.); m = (1 - f.a) * S['mono']; over(a, np.repeat(y[..., None], 3, 2), m)
    v = T - hit
    if 0 <= v < 1.1:
        k = 1 if v < .8 else 1 - (v - .8) / .3; m = Image.new('L', (240, 40)); ImageDraw.Draw(m).text((120, 20), dmg, font=big, fill=255, anchor='mm'); pop = size * (1.5 - .5 * out(v / .12)); m = m.resize((round(240 * pop), round(40 * pop)), 2); q = np.asarray(m) > 110; e = nd.binary_dilation(q, iterations=2); o = np.zeros((*q.shape, 4), np.uint8); o[e] = (60, 16, 20, 255); o[q] = (255, 226, 70, 255); h = np.linspace(0, 1, q.shape[0])[:, None]; o[..., 1] = np.where(q, 250 - 90 * h, o[..., 1]); stamp(a, Image.fromarray(o), KX - q.shape[1] / 2, 52 - 22 * out(v / .5) - q.shape[0] / 2 + 12, k)
    im = np.asarray(Image.fromarray(a.clip(0, 255).astype('uint8')).resize((W * Z, H * Z), 0)).astype(np.float32); gl = np.clip(b.g + f.g, 0, 700); gl = nd.gaussian_filter(gl, (5, 5, 0)) * .5 + nd.gaussian_filter(gl, (16, 16, 0)) * .55; gl = np.asarray(Image.fromarray(np.clip(gl * .5, 0, 255).astype('uint8')).resize((W * Z, H * Z), 2)).astype(np.float32); im = 255 - (255 - im) * (1 - gl / 255 * .8)
    if S['shake'] > .3: q = np.random.default_rng(int(T * 30)); im = np.roll(im, (int(q.integers(-1, 2) * S['shake']), int(q.integers(-1, 2) * S['shake'])), (0, 1))
    im = Image.fromarray(im.clip(0, 255).astype('uint8')); d = ImageDraw.Draw(im); d.text((30, H * Z - 72), name, font=small, fill='white', stroke_width=4, stroke_fill=(24, 20, 40)); return im
if __name__ == '__main__':
    end = sum(q[2] for q in SHOW)
    if sys.argv[1:2] == ['still']:
        ts = list(map(float, sys.argv[3:])); pics = Pool(8).map(frame, ts); w, h = 640, 400; b = Image.new('RGB', (w * 3, h * -(-len(ts) // 3))); [b.paste(p.resize((w, h), 1), (i % 3 * w, i // 3 * h)) for i, p in enumerate(pics)]; b.save(sys.argv[2])
    else:
        o = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W * Z}x{H * Z}', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', 'concepts/fx-rework.mp4'], stdin=subprocess.PIPE)
        with Pool(8) as p:
            for im in p.imap(frame, [n / FPS for n in range(int(end * FPS))], 4): o.stdin.write(im.tobytes())
        o.stdin.close(); sys.exit(o.wait())
