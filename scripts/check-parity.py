#!/usr/bin/env python3
"""Compare dist/ with the WordPress snapshot: SEO head, JSON-LD, visible text, links and images in <main>, header and footer.
Usage: check-parity.py [--snapshot DIR] [--show N] [path ...]"""
# Intended differences (everything else must match):
#  - search form posts to /hledat/ (static search) instead of /?s=
#  - category and focus feeds redirect to /feed/, so they are not advertised
#  - /zamereni/*/page/2/ was a WordPress artefact with the same list again: 301 to page 1, no rel=next
#  - JSON-LD keeps the same typographic quotes as the visible text
#  - reviews with an identical rating: MySQL returned them in random order, the build keeps one order (so /seznamky/ differs)
import argparse, collections, gzip, html, json, pathlib, re, sys
from html.parser import HTMLParser

A = argparse.ArgumentParser(); A.add_argument('--snapshot', default='/home/kenny/ai/backups/sbalit-wp-2026-12-23'); A.add_argument('--show', type=int, default=2); A.add_argument('paths', nargs='*'); a = A.parse_args()
ROOT = pathlib.Path(__file__).resolve().parents[1]; SNAP = pathlib.Path(a.snapshot)
HOST = 'https://sbalit.cz'
VOID = {'img', 'br', 'hr', 'input', 'source', 'meta', 'link', 'wbr'}

def url(u):
    u = html.unescape(u).replace('?nowprocket=1&', '?').replace('?nowprocket=1', '').replace('&nowprocket=1', '')
    return (u[len(HOST):] or '/') if u.startswith(HOST) else u

class Body(HTMLParser):
    """Flat token stream of header, main and footer: text, elements with class, links with rel, images with srcset."""
    def __init__(s): super().__init__(convert_charrefs=True); s.t = []; s.on = 0; s.skip = 0
    def handle_starttag(s, tag, at):
        d = {k: v or '' for k, v in at}
        if tag in ('script', 'style'): s.skip = 1; return
        if tag in ('header', 'main', 'footer') and not s.on: s.on = 1
        if not s.on: return
        x = [tag]
        for k in ('id', 'class', 'href', 'rel', 'target', 'src', 'srcset', 'sizes', 'alt', 'width', 'height', 'loading', 'fetchpriority', 'style', 'datetime', 'aria-current', 'aria-label', 'open', 'start', 'colspan', 'action'):
            if k in d:
                v = d[k]
                if k in ('href', 'src', 'action'): v = url(v)
                if k == 'action': v = '/hledat/'
                if k == 'srcset': v = ', '.join(url(p.strip()) for p in v.split(', '))
                if k == 'class': v = ' '.join(v.split())
                x.append(f'{k}={v}')
        s.t.append(' '.join(x))
    def handle_startendtag(s, tag, at): s.handle_starttag(tag, at)
    def handle_endtag(s, tag):
        if tag in ('script', 'style'): s.skip = 0
        elif s.on and tag not in VOID:
            s.t.append('/' + tag)
            if tag == 'footer': s.on = 0  # the consent banner that follows is checked in test-browser.cjs
    def handle_data(s, d):
        if s.on and not s.skip:
            d = re.sub('[“”]', '"', ' '.join(d.split()))
            if not d: return
            if s.t and s.t[-1].startswith('"'): s.t[-1] += ' ' + d
            else: s.t.append('"' + d)

def norm(o):
    if isinstance(o, dict): return {k: norm(v) for k, v in sorted(o.items())}
    if isinstance(o, list): return [norm(x) for x in o]
    return re.sub('[„“”"]', '"', ' '.join(html.unescape(o).split())).replace('’', "'").replace('<br />', '<br>') if isinstance(o, str) else o

def head(h):
    x = h[:h.find('<body')]; out = {}
    m = re.search(r'<title>(.*?)</title>', x, re.S); out['title'] = html.unescape(m[1]) if m else ''
    for t in re.findall(r'<meta [^>]*>', x):
        d = dict(re.findall(r'([a-z:-]+)=["\']([^"\']*)["\']', t)); k = d.get('name') or d.get('property')
        m = re.search(r'content="([^"]*)"', t)
        if k and k not in ('generator', 'viewport', 'msapplication-TileImage'): out[k] = html.unescape(m[1]) if m else ''
    for t in re.findall(r'<link [^>]*>', x):
        d = {k: v for k, _, v in re.findall(r'([a-z]+)=(["\'])(.*?)\2', t)}; r = d.get('rel', '')
        if r in ('canonical', 'prev', 'next', 'icon', 'apple-touch-icon', 'preload'): out[f"{r} {d.get('sizes', '')}{d.get('as', '')}{'' if r in ('canonical', 'prev', 'next') else d.get('href', '').rsplit('/', 1)[-1]}"] = url(d['href'])
        if d.get('type') == 'application/rss+xml' and 'comment' not in d['href'] and d['href'] == HOST + '/feed/': out['feed ' + d['href']] = html.unescape(d.get('title', ''))
    return out

def ld(h):
    out = []
    for m in re.findall(r'<script[^>]*application/ld\+json[^>]*>(.*?)</script>', h, re.S):
        out.append(json.dumps(norm(json.loads(m)), ensure_ascii=False))
    return sorted(out)

def decf(h):
    """Cloudflare e-mail obfuscation back to plain text; the consent categories are injected by script on WordPress."""
    dec = lambda x: ''.join(chr(int(x[i:i + 2], 16) ^ int(x[:2], 16)) for i in range(2, len(x), 2))
    h = re.sub(r'<a [^>]*__cf_email__"[^>]*data-cfemail="([0-9a-f]+)"[^>]*>.*?</a>', lambda m: dec(m[1]), h, flags=re.S)
    h = re.sub(r'<span [^>]*__cf_email__"[^>]*data-cfemail="([0-9a-f]+)"[^>]*>.*?</span>', lambda m: dec(m[1]), h, flags=re.S)
    return re.sub(r'<!-- categories start -->.*?<!-- categories end -->', '', h, flags=re.S)

def main():
    crawl = json.loads((SNAP / 'crawl.json').read_text()); bad = collections.Counter(); ok = n = 0; kinds = collections.defaultdict(list); missing = []
    for p, v in sorted(crawl.items()):
        if v['s'] != 200 or (a.paths and p not in a.paths): continue
        f = SNAP / 'html' / (p.replace('/', '%2F') + '.html.gz')
        if not f.exists(): continue
        w = gzip.open(f).read().decode()
        if '<html' not in w[:2000]: continue
        g = ROOT / 'dist' / p.strip('/') / 'index.html'
        if re.match(r'/zamereni/.*/page/', p): continue
        if not g.exists(): missing.append(p); continue
        n += 1; d = g.read_text(); errs = []
        hw, hd = head(w), head(d)
        for k in sorted(hw.keys() | hd.keys()):
            if hw.get(k) != hd.get(k) and not (k == 'next ' and p.startswith('/zamereni/')): errs.append(('head ' + k.split(' ')[0], hw.get(k), hd.get(k)))
        lw, ldd = ld(w), ld(d)
        for x in lw:
            if x not in ldd: errs.append(('ld wp-only', x, None))
        for x in ldd:
            if x not in lw: errs.append(('ld astro-only', None, x))
        bw, bd = Body(), Body(); bw.feed(decf(w)); bd.feed(decf(d))
        tw, td = [[t for t in b.t if not t.startswith('/')] for b in (bw, bd)]
        if tw != td:
            i = next((i for i, (x, y) in enumerate(zip(tw, td)) if x != y), min(len(tw), len(td)))
            errs.append(('body', ' ¦ '.join(tw[max(0, i - 1):i + 3]), ' ¦ '.join(td[max(0, i - 1):i + 3])))
        if errs:
            for e in errs: bad[e[0]] += 1; kinds[e[0]].append((p, e[1], e[2]))
        else: ok += 1
    print(f'pages {n}, identical {ok}, missing {missing}', dict(bad))
    for k, l in kinds.items():
        for p, x, y in l[:a.show]: print(f'\n[{k}] {p}\n  WP    {str(x)[:700]}\n  ASTRO {str(y)[:700]}')
    sys.exit(bool(bad or missing))
main()
