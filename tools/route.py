#!/usr/bin/env python3
"""Driving route from home through the stops and back, via the public OSRM server.

  python3 tools/route.py <id> "38.572,-0.056" "38.599,-0.051"        # home → stops → home
  python3 tools/route.py <id> "..." "..." --detail                  # keep more points (scenic drives)

Prints each leg's distance and realistic drive time, and writes tools/routes/<id>.json
for tools/build.py. OSRM times run slow for Spain, so they are scaled by 0.83.
"""
import sys, json, time, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HOME = (37.9775, -0.6828)
SCALE = 0.83

def rdp(pts, eps):
    if len(pts) < 3: return pts
    keep = [False] * len(pts); keep[0] = keep[-1] = True; stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop(); (y1, x1), (y2, x2) = pts[a], pts[b]; dx, dy = x2 - x1, y2 - y1; n = (dx * dx + dy * dy) ** .5 or 1e-12
        best, bi = 0, None
        for i in range(a + 1, b):
            # a loop starts and ends at home, so the chord has no length: use the distance to that point
            d = abs(dy * (pts[i][1] - x1) - dx * (pts[i][0] - y1)) / n if n > 1e-9 else ((pts[i][0] - y1) ** 2 + (pts[i][1] - x1) ** 2) ** .5
            if d > best: best, bi = d, i
        if bi is not None and best > eps: keep[bi] = True; stack += [(a, bi), (bi, b)]
    return [p for p, k in zip(pts, keep) if k]

def fmt(m):
    m = round(m / 5) * 5
    return f'{m} min' if m < 60 else f'{m // 60} h' + (f' {m % 60:02d}' if m % 60 else '')

def main():
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    if len(a) < 2: sys.exit(__doc__)
    rid, stops = a[0], [tuple(float(v) for v in s.split(',')) for s in a[1:]]
    way = [HOME] + stops + [HOME]
    url = 'https://router.project-osrm.org/route/v1/driving/' + ';'.join(f'{x},{y}' for y, x in way) + '?overview=full&geometries=geojson'
    for i in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'trip-site-builder/1.0'}), timeout=60) as r:
                d = json.loads(r.read()); break
        except Exception as e:
            if i == 4: sys.exit(f'OSRM failed: {e}')
            time.sleep(3 + 4 * i)
    if d.get('code') != 'Ok': sys.exit('OSRM: ' + str(d.get('message', d.get('code'))))
    r = d['routes'][0]
    names = ['Home'] + [f'stop {i + 1}' for i in range(len(stops))] + ['Home']
    for i, leg in enumerate(r['legs']):
        print(f"{names[i]:>7} → {names[i + 1]:<7} {leg['distance'] / 1000:6.0f} km   {fmt(leg['duration'] * SCALE / 60)}")
    print(f"  total driving {r['distance'] / 1000:.0f} km   {fmt(r['duration'] * SCALE / 60)}")
    pts = [[y, x] for x, y in r['geometry']['coordinates']]
    cap, eps = (320, .0006) if '--detail' in sys.argv else (130, .002)
    s = rdp(pts, eps)
    while len(s) > cap: eps *= 1.4; s = rdp(pts, eps)
    out = {'pts': [[round(y, 4), round(x, 4)] for y, x in s], 'km': round(r['distance'] / 1000), 'min': round(r['duration'] * SCALE / 60)}
    (ROOT / 'tools' / 'routes' / f'{rid}.json').write_text(json.dumps(out))
    print(f'wrote tools/routes/{rid}.json ({len(s)} points)')

main()
