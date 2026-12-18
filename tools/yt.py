#!/usr/bin/env python3
"""Check that YouTube videos exist and can be embedded; print the id, title and channel.

  python3 tools/yt.py https://www.youtube.com/watch?v=XXXXXXXXXXX  YYYYYYYYYYY ...
"""
import sys, json, re, urllib.request, urllib.parse
for a in sys.argv[1:]:
    m = re.search(r'(?:v=|youtu\.be/|shorts/|embed/)([\w-]{11})', a) or re.fullmatch(r'([\w-]{11})', a)
    if not m: print(f'BAD   {a}  (no video id)'); continue
    vid = m.group(1)
    try:
        u = 'https://www.youtube.com/oembed?format=json&url=' + urllib.parse.quote(f'https://www.youtube.com/watch?v={vid}', safe='')
        with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=30) as r:
            d = json.loads(r.read())
        print(f"OK    ['{vid}', {json.dumps(d['title'], ensure_ascii=False)}, {json.dumps(d['author_name'], ensure_ascii=False)}]")
    except Exception as e:
        print(f'BAD   {vid}  ({e})')
