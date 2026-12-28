"""Writes field3d/map.js: every zone, boss, special boss, talisman and upgrade number, read from the reference map's own script.
Run: python -I tools/map-tables.py   (needs reference-map/v302, which is not in git). No names are copied."""
import os, re, sys, json
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(os.path.join(root, 'reference-map', 'v302')); sys.path.insert(0, '../tools')
from tables302 import *

num = lambda s: fmt(s) if fmt(s) is not None else float(s or 0)
def js(x):   # shortest exact-enough text: 9 significant digits
    if isinstance(x, (list, tuple)): return '[' + ','.join(map(js, x)) + ']'
    x = float('%.9g' % x); s = repr(int(x)) if x == int(x) and abs(x) < 1e9 else '%.9g' % x
    s = re.sub(r'e\+?(-?)0*(\d)', r'e\1\2', s); return re.sub(r'^0\.', '.', s)
hp = lambda b: float(B[b]['oqUQBAIS']) * 10 ** int(B[b]['qVMuzxzzw'])
g = lambda i, s: [v or 0 for v in G[i.strip("'")][s]]
def one(P, s):   # the one piece of a set that carries this stat: the order of the pieces differs between bosses
    w = [p for p in P if s in G[p]]; assert len(w) == 1, (P, s, w); return g(w[0], s)
col = lambda k, i: num(T[k].get(i, '0'))
def fields_of(name):   # a plain per-field lookup function
    f = re.search(r'^function %s takes.*?^endfunction' % name, t, re.S | re.M)[0]; return f
K = ['C5kAAhYB9Ak', 'i0btBpAOyn', 'IpEaIkzsMyHv', 'FK52qDyQMWw', 'MaWNTp0TDls']
CH = ['I08I I089 I08A I08B I08R I08S I08T', 'I08J I08U I08V I08W I08X I08Y I08Z', 'I08K I090 I091 I092 I093 I094 I095', 'I08L I096 I097 I098 I099 I09A I09B',
      'I0FE I0FF I0FG I0FH I0FI I0FJ I0FK', 'I0F0 I0F1 I0F2 I0F3 I0F4 I0F5 I0F6', 'K050 K051 K052 K053 K054 K055 K056', 'I0E0 I0E1 I0E2 I0E3 I0E4 I0E5 I0E6',
      'I0F7 I0F8 I0F9 I0FA I0FB I0FC I0FD', 'K110 K111 K112 K113 K114 K115 K116']
CH = [c.split() for c in CH]; charm_of = {c[0]: n for n, c in enumerate(CH)}
TK = {"'I033'": 'Q', "'I034'": 'W', "'I035'": 'E', "'I036'": 'R', "'I037'": 'T', "'I038'": 'F', "'I03A'": 'D', "'I03B'": 'SQ', "'I03C'": 'SW', "'I03D'": 'M'}

FIELDS = [[int(T['S3FieldGate'][i]), num(T['S3FieldMant'][i]) * 10 ** int(T['S3FieldExp'][i]), col('S3FieldGold', i), int(T['S3FieldXP'][i]), col('S3FieldGain', i), col('S3FieldCap', i), col('S3FieldAP', i)] for i in range(1, 110)]
odds = lambda b: [float(T['S3Chance'][b * 20 + p]) / 100 for p in (0, 3, 7, 10, 15)]
for b in range(1, 196):   # the odds really do change only at +3, +7, +10 and +15
    assert [float(T['S3Chance'][b * 20 + p]) / 100 for p in range(20)] == [odds(b)[0 if p < 3 else 1 if p < 7 else 2 if p < 10 else 3 if p < 15 else 4] for p in range(20)]
lim = lambda b: int((re.search(r'^set S7Limit\[%d\]=(\d+)' % b, t, re.M) or [0, 0])[1])
LADDER, GEAR = [], []
for b in range(1, 196):
    r = B[b]; x = r['m6kT1c1nZ'].strip("'"); P = [r[k].strip("'") for k in K]
    assert all(g(p, 1) == g(P[0], 1) and tier[p] == b + 5 for p in P)
    LADDER.append([hp(b), int(T['S3Need'][b]), float(r['UXBToCyhyH']) / 100, lim(b), float(T['S3Cost'][b]), charm_of.get(x, -1), float(r['B843LYalj']) / 100 if x != '0' else 0])
    GEAR.append([one(P, s) if s > 1 else g(P[0], 1) for s in (1, 2, 3, 4, 5, 6, 7, 8, 9)])
SPECIALS = []
for i in range(201, 239):
    r = B[i]; P = [r[k].strip("'") for k in K[:3]]; av = any(12 in G[p] for p in P); need = int(T['S3Unlock'][i])
    stats = [one(P, s) for s in ((12, 13, 14, 15) if av else (11, 10))]
    assert int(re.search(r"^call SaveInteger\(QAerbBH5MK,'%s',9300,(\d+)\)" % P[0], t, re.M)[1]) == need   # its upgrades cost and roll like that boss's gear
    SPECIALS.append([hp(i), need, float(r['UXBToCyhyH']) / 100, int(float(r['pMSSpkqQn'])), float(r['B843LYalj']) / 100 if r.get('REDzQF4ll', '0') != '0' else 0, g(P[0], 1), stats])
tickets = [TK.get(B[b].get('REDzQF4ll', '0')) for b in range(1, 196)]; stick = [TK.get(B[b].get('REDzQF4ll', '0')) for b in range(201, 239)]
def cst(i): v = G[i]; f = lambda s: (v.get(s) or [0])[0]; return [f(1), f(3), f(26), int(f(24)), int(f(28)), int(f(25)), int(f(29)), int(f(27))]
rows = lambda a: '[\n' + ',\n'.join('  ' + js(r) for r in a) + ',\n]'
out = f"""// Made by tools/map-tables.py from the reference map (season 3.02). Don't edit by hand.
// Zone: [boss that must be beaten first, monster health, gold roll, EXP, permanent attack a win, its cap, attack needed]
export const FIELDS = {rows(FIELDS)};
// Boss at x1: [health, item level needed, drop chance, a sure drop after this many kills without one (0: never), gold an upgrade try, talisman kind (-1: none), its chance]
export const LADDER = {rows(LADDER)};
// Its gear, each [base, step to +20, extra step past +10]: attack, skill damage, all damage, attack %, extra-hit chance, extra-hit size, critical chance, critical size, basic damage
export const GEAR = {rows(GEAR)};
// Upgrade odds from +0, +3, +7, +10 and +15, for each boss's gear
export const TRY = {rows([odds(b) for b in range(1, 196)])};
// Special boss: [health, boss that must be beaten first, drop chance, seconds to rest, skill ticket chance, attack, stats: 4 rows for avatars, 2 for ring and pendant]
export const SPECIALS = {rows(SPECIALS)};
export const TICKETS = {json.dumps([x for x in tickets if x])}, SPECIAL_TICKETS = {json.dumps(stick)};
// Talismans by +: [attack, all damage, all damage again, R T SQ levels, Q W E levels, F D SW levels, M levels, levels for every skill]
export const TALISMANS = {rows([[cst(i) for i in c] for c in CH])};
"""
assert tickets[:18].count(None) == 0 and not any(tickets[18:])
open(os.path.join(root, 'field3d', 'map.js'), 'w', encoding='utf-8', newline='\n').write(out); print('field3d/map.js', len(out) // 1024, 'KB')
