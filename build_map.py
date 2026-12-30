"""OSM (Overpass JSON) -> map.js.  Usage: python3 build_map.py roads.json nodes.json buildings.json
Map data (c) OpenStreetMap contributors, ODbL."""
import json, math, sys, heapq
from collections import Counter, defaultdict
SC = 0.75  # world is 75% of real size so a race lasts minutes, not a quarter hour
LAT0, LON0 = 47.9175, 106.9175
KX = 111320 * math.cos(math.radians(LAT0)) * SC; KY = 110950 * SC
LW = 3.6
CLS = {'trunk': 0, 'primary': 0, 'secondary': 1, 'tertiary': 2, 'residential': 3, 'unclassified': 3}
def P(g): return ((g['lon'] - LON0) * KX, (LAT0 - g['lat']) * KY)
def load(f): return json.load(open(f))['elements']
def segd(p, a, b):
    dx, dy = b[0]-a[0], b[1]-a[1]; L = dx*dx+dy*dy
    t = max(0, min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dy)/L)) if L else 0
    return math.hypot(p[0]-a[0]-t*dx, p[1]-a[1]-t*dy)
def dp(pts, eps):
    if len(pts) < 3: return pts
    i, d = max(((i, segd(pts[i], pts[0], pts[-1])) for i in range(1, len(pts)-1)), key=lambda t: t[1])
    return dp(pts[:i+1], eps)[:-1] + dp(pts[i:], eps) if d > eps else [pts[0], pts[-1]]
ways, nodes, blds = map(load, sys.argv[1:4])
key = lambda g: (g['lat'], g['lon'])
use, river = Counter(), []
roads = []
for w in ways:
    t = w['tags']; g = w['geometry']
    if 'waterway' in t: river.append([round(c, 1) for p in g for c in P(p)]); continue
    if t.get('oneway') == '-1': g = g[::-1]
    one = t.get('oneway') in ('yes', '-1') or t.get('junction') == 'roundabout'
    c = CLS[t['highway'].replace('_link', '')]
    dflt = {0: 6, 1: 4, 2: 2, 3: 2}[c]
    if one: dflt //= 2
    if t['highway'].endswith('_link'): dflt = 1 if one else 2
    try: n = int(t.get('lanes', dflt))
    except ValueError: n = dflt
    n = max(1, min(4, n)) if one else max(1, min(3, round(n / 2)))  # lanes per direction
    roads.append((g, c, n, one, int(t.get('layer', 0)) if t.get('layer', '0').lstrip('-').isdigit() else 0, t.get('name', '')))
    for i, p in enumerate(g): use[key(p)] += 2 if i in (0, len(g)-1) else 1
sig = {key(n) for n in nodes if n['tags']['highway'] == 'traffic_signals'}
idx, N, E, names = {}, [], [], []
def nid(p):
    k = key(p)
    if k not in idx: idx[k] = len(N); N.append(P(p))
    return idx[k]
for g, c, n, one, lay, name in roads:
    if name not in names: names.append(name)
    s = 0
    for i in range(1, len(g)):
        if use[key(g[i])] > 1 or key(g[i]) in sig:
            pts = dp([P(p) for p in g[s:i+1]], .6)
            E.append([nid(g[s]), nid(g[i]), c, n, int(one), lay, names.index(name), [round(v, 1) for p in pts for v in p]]); s = i
# keep only the connected network around the square
adj = defaultdict(list)
for k, e in enumerate(E): adj[e[0]].append((e[1], k)); adj[e[1]].append((e[0], k))
near = lambda x, y: min((i for i in adj), key=lambda i: math.hypot(N[i][0]-x, N[i][1]-y))
start = near(0, 0); seen = {start}; st = [start]
while st:
    for v, _ in adj[st.pop()]:
        if v not in seen: seen.add(v); st.append(v)
E = [e for e in E if e[0] in seen]
for e in E: e[5] = max(0, e[5])
# game roads are wider than real ones, so push the two halves of an avenue apart until they do not overlap
half = lambda e: e[3] * LW / 2 + .7
one = [e for e in E if e[4]]
def pushes(e):  # one vector per vertex, to the right of travel (y points south)
    p = e[7]; V = [(p[i], p[i+1]) for i in range(0, len(p), 2)]; out = []
    for i, v in enumerate(V):
        a, b = V[max(0, i-1)], V[min(len(V)-1, i+1)]; L = math.hypot(b[0]-a[0], b[1]-a[1]) or 1
        dx, dy = (b[0]-a[0])/L, (b[1]-a[1])/L; best = 0
        for f in one:
            need = half(e) + half(f) + 1; q = f[7]
            if f is e or f[5] != e[5]: continue
            for j in range(0, len(q)-2, 2):
                c, d = (q[j], q[j+1]), (q[j+2], q[j+3])
                if min(c[0], d[0])-need > v[0] or max(c[0], d[0])+need < v[0] or min(c[1], d[1])-need > v[1] or max(c[1], d[1])+need < v[1]: continue
                M = math.hypot(d[0]-c[0], d[1]-c[1]) or 1; D = segd(v, c, d)
                if D < need and ((d[0]-c[0])*dx+(d[1]-c[1])*dy)/M < -.85 and ((c[0]+d[0])/2-v[0])*-dy+((c[1]+d[1])/2-v[1])*dx < 0: best = max(best, (need-D)/2)
        out.append((-dy*best, dx*best))
    return out
move = [pushes(e) if e[4] else None for e in E]; at_node = defaultdict(list)
for e, m in zip(E, move):
    if m:
        for n, v in ((e[0], m[0]), (e[1], m[-1])):
            if v != (0, 0): at_node[n].append(v)
for n, vs in at_node.items(): N[n] = tuple(N[n][k] + sum(v[k] for v in vs)/len(vs) for k in (0, 1))
for e, m in zip(E, move):
    p = e[7]
    for i in range(1, len(p)//2-1):
        if m: p[2*i] = round(p[2*i]+m[i][0], 1); p[2*i+1] = round(p[2*i+1]+m[i][1], 1)
    p[:2] = [round(v, 1) for v in N[e[0]]]; p[-2:] = [round(v, 1) for v in N[e[1]]]
# buildings: game roads are wider than real ones, so shrink a building until it clears them, else drop it
G = defaultdict(list)
for e in E:
    p = e[7]; hw = e[3] * LW * (1 if not e[4] else .5) + 1.5
    for i in range(0, len(p)-2, 2):
        a, b = (p[i], p[i+1]), (p[i+2], p[i+3])
        for cx in range(int((min(a[0], b[0])-60)//60), int((max(a[0], b[0])+60)//60)+1):
            for cy in range(int((min(a[1], b[1])-60)//60), int((max(a[1], b[1])+60)//60)+1): G[cx, cy].append((a, b, hw))
B = []
for w in blds:
    q = dp([P(p) for p in w['geometry']], .8)[:-1]
    if len(q) < 3: continue
    A = abs(sum(q[i-1][0]*q[i][1]-q[i][0]*q[i-1][1] for i in range(len(q))))/2
    if A < 70: continue
    def clear(q):
        for i in range(len(q)):
            for f in (0, .25, .5, .75):
                p = (q[i-1][0]+(q[i][0]-q[i-1][0])*f, q[i-1][1]+(q[i][1]-q[i-1][1])*f)
                if any(segd(p, a, b) < hw for a, b, hw in G[int(p[0]//60), int(p[1]//60)]): return False
        return True
    mx, my = (sum(p[k] for p in q)/len(q) for k in (0, 1))
    q = next((z for z in ([(mx+(x-mx)*k, my+(y-my)*k) for x, y in q] for k in (1, .9, .8, .7, .6)) if clear(z)), None)
    if not q: continue
    t = w['tags']; k = t['building']
    def num(x):
        try: return float(x.split()[0])
        except (ValueError, IndexError): return 0
    lv = min(36, num(t.get('building:levels', ''))); r = (w['id'] * 7919 % 97) / 97
    if not lv:  # untagged: a plausible guess from use and footprint
        lv = 1 if k in ('house', 'garage', 'garages', 'ger', 'cabin', 'service', 'guardhouse', 'roof') else (5 if r < .5 else 9) if k == 'apartments' else 2 + int(r * 4) if A > 250 else 1 + int(r * 2)
    h = num(t.get('height', '')) or lv * 3.1 + 1
    kind = 2 if lv >= 14 and k != 'apartments' else 4 if k == 'apartments' and lv > 9 else 0 if k in ('apartments', 'dormitory', 'residential') else 3 if lv <= 2 else 1
    B.append([round(h, 1), kind, t.get('name:mn') or t.get('name', '')] + [round(v, 1) for p in q for v in p])
cross = []
for n in nodes:
    if n['tags']['highway'] == 'crossing':
        x, y = P(n)
        if all(math.hypot(x-a, y-b) > 9 for a, b in cross): cross.append((round(x, 1), round(y, 1)))
out = dict(nodes=[[round(x, 1), round(y, 1)] for x, y in N], edges=E, names=names, signals=[idx[k] for k in sig if k in idx and idx[k] in seen], cross=cross, bld=B, river=river, geo=[LAT0, LON0, KX, KY, SC])
open('map.js', 'w').write('// (c) OpenStreetMap contributors, ODbL. Made by build_map.py\nconst MAP=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
# self-check: Sukhbaatar square -> Zaisan must be drivable the legal way round
adj = defaultdict(list)
for e in E:
    p = e[7]; L = sum(math.hypot(p[i+2]-p[i], p[i+3]-p[i+1]) for i in range(0, len(p)-2, 2))
    adj[e[0]].append((e[1], L, e))
    if not e[4]: adj[e[1]].append((e[0], L, e))
gx, gy = P(dict(lat=47.8868, lon=106.9165)); goal = near(gx, gy)
D, prev, H = {start: 0}, {}, [(0, start)]
while H:
    d, u = heapq.heappop(H)
    if u == goal: break
    for v, L, e in adj[u]:
        if d+L < D.get(v, 1e9): D[v] = d+L; prev[v] = (u, e); heapq.heappush(H, (d+L, v))
assert goal in D, 'no route'
path, u = [], goal
while u != start: u, e = prev[u]; path.append(names[e[6]])
print('edges', len(E), 'bld', len(B), 'signals', len(out['signals']), 'cross', len(cross), 'route m', round(D[goal]), 'start', N[start], 'goal', N[goal], (gx, gy))
print(list(dict.fromkeys(path[::-1])))
