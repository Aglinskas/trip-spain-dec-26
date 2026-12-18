#!/usr/bin/env python3
"""Fetch a photo from Wikimedia Commons into img/ and record its credit.

  python3 tools/photo.py --search "Faro de Mesa Roldán"        # list candidate files
  python3 tools/photo.py <name> "File:Some title.jpg"          # save img/<name>.jpg
  python3 tools/photo.py <name> "File:Some title.jpg" --force  # replace an existing one

The credit goes to tools/photos/<name>.json; tools/build.py folds it into data.js.
"""
import sys, json, re, html, io, time, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
API = 'https://commons.wikimedia.org/w/api.php'
UA = {'User-Agent': 'trip-site-builder/1.0 (static personal site; python-urllib)'}
MAXW = 1280

def get(url, raw=False):
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
                b = r.read()
                return b if raw else json.loads(b)
        except Exception as e:
            if i == 3: raise
            time.sleep(2 + 3 * i)

def info(titles):
    q = urllib.parse.urlencode({'action': 'query', 'titles': '|'.join(titles), 'prop': 'imageinfo',
        'iiprop': 'url|extmetadata|size|mime', 'iiurlwidth': MAXW, 'format': 'json', 'redirects': 1})
    return [p for p in get(API + '?' + q)['query']['pages'].values() if 'imageinfo' in p]

def clean(s):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', s or ''))).strip()

def search(q, n=12):
    u = API + '?' + urllib.parse.urlencode({'action': 'query', 'list': 'search', 'srsearch': q + ' filetype:bitmap',
        'srnamespace': 6, 'srlimit': n, 'format': 'json'})
    for i in range(6):
        d = get(u)
        if 'query' in d: break
        time.sleep(4 + 4 * i)   # Commons search is often "too busy": wait and retry
    else: sys.exit('Commons search is busy; try again in a minute: ' + str(d.get('error', {}).get('info')))
    titles = [r['title'] for r in d['query']['search']]
    if not titles: print('no results'); return
    by = {p['title']: p for p in info(titles)}
    for t in titles:
        p = by.get(t)
        if not p: continue
        ii = p['imageinfo'][0]; m = ii.get('extmetadata', {})
        print(f"{t} | {ii['width']}x{ii['height']} | {clean(m.get('LicenseShortName', {}).get('value'))} | {clean(m.get('ImageDescription', {}).get('value'))[:90]}")

def save(name, title, force):
    from PIL import Image
    if not re.fullmatch(r'[a-z0-9][a-z0-9-]*', name): sys.exit('name must be lowercase letters, digits and dashes')
    out = ROOT / 'img' / f'{name}.jpg'
    if out.exists() and not force: sys.exit(f'{out} exists already; pick another name or pass --force')
    if 'commons.wikimedia.org' in title: title = urllib.parse.unquote(title.split('/wiki/')[-1].split('?')[0])
    if not title.startswith('File:'): title = 'File:' + title
    pages = info([title.replace('_', ' ')])
    if not pages: sys.exit('not found on Commons: ' + title)
    p = pages[0]; ii = p['imageinfo'][0]; m = ii.get('extmetadata', {})
    if ii['width'] < 800: print(f"warning: only {ii['width']} px wide")
    im = Image.open(io.BytesIO(get(ii.get('thumburl') or ii['url'], raw=True))).convert('RGB')
    if im.width > MAXW: im = im.resize((MAXW, round(im.height * MAXW / im.width)), Image.LANCZOS)
    im.save(out, 'JPEG', quality=80, optimize=True, progressive=True)
    artist = clean(m.get('Artist', {}).get('value')) or 'Wikimedia Commons'
    if len(artist) > 44: artist = artist[:42].rstrip() + '…'
    lic = clean(m.get('LicenseShortName', {}).get('value')) or 'see page'
    page = 'https://commons.wikimedia.org/wiki/' + urllib.parse.quote(p['title'].replace(' ', '_'), safe=':/(),')
    rec = {'w': im.width, 'h': im.height, 'page': page, 'credit': f'{artist} · {lic}'}
    (ROOT / 'tools' / 'photos' / f'{name}.json').write_text(json.dumps(rec, ensure_ascii=False))
    print(f'saved img/{name}.jpg {im.width}x{im.height} {out.stat().st_size // 1024} KB · {rec["credit"]}')

if __name__ == '__main__':
    a = sys.argv[1:]
    if len(a) >= 2 and a[0] == '--search': search(a[1], int(a[2]) if len(a) > 2 else 12)
    elif len(a) >= 2: save(a[0], a[1], '--force' in a)
    else: sys.exit(__doc__)
