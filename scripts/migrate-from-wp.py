#!/usr/bin/env python3
"""One-off migration: WordPress snapshot (HTML rendered without WP Rocket + REST export) -> src/data.
Final article HTML is taken from the rendered page, toplists / counters / calculator go back to placeholders."""
import gzip, html, json, re, urllib.parse
from pathlib import Path
B = Path('/home/kenny/ai/backups/sbalit-wp-2026-12-23'); D = Path(__file__).resolve().parents[1] / 'src/data'
R = lambda t: json.loads((B / f'rest/{t}.json').read_text())
HOST = 'https://sbalit.cz'
def cfmail(m):
    b = bytes.fromhex(m); return bytes(c ^ b[0] for c in b[1:]).decode()
def snap(path):
    f = B / 'html' / (urllib.parse.quote(path, safe='')[:200] + '.html.gz')
    if not f.exists(): return None
    h = gzip.decompress(f.read_bytes()).decode().replace('?nowprocket=1&#038;', '?').replace('?nowprocket=1', '')
    h = re.sub(r'<a href="/cdn-cgi/l/email-protection"([^>]*?) data-cfemail="([0-9a-f]+)">.*?</a>', lambda m: cfmail(m[2]), h, flags=re.S)
    h = re.sub(r'<span class="__cf_email__" data-cfemail="([0-9a-f]+)">.*?</span>', lambda m: cfmail(m[1]), h, flags=re.S)
    h = re.sub(r'/cdn-cgi/l/email-protection#([0-9a-f]+)', lambda m: 'mailto:' + cfmail(m[1]), h)
    return h
def block(h, start):
    """inner HTML of the element (div) that opens at `start`"""
    a = h.index('>', start) + 1; d = 1
    for m in re.finditer(r'<div\b|</div>', h[a:]):
        d += 1 if m[0] != '</div>' else -1
        if d == 0: return h[a:a + m.start()]
    raise ValueError('unbalanced')
rel = lambda s: s.replace('href="' + HOST + '/', 'href="/').replace('href="' + HOST + '"', 'href="/"').replace(HOST + '/wp-content/', '/wp-content/').replace("href='" + HOST + '/', "href='/")
def shortcodes(body, raw, slug):
    codes = re.findall(r'\[aces-casinos-\d+([^\]]*)\]', raw)
    it = iter(codes)
    def top(_):
        a = dict(re.findall(r'(\w+)="([^"]*)"', next(it)))
        return '[toplist' + ''.join(f' {n}="{a[k]}"' for n, k in (('cats', 'category'), ('n', 'items_number'), ('title', 'title')) if a.get(k)) + ']'
    body = re.sub(r'(?:<p class="sb-top__title">[^<]*</p>)?<ol class="sb-top.*?</ol>', top, body, flags=re.S)
    if next(it, None) is not None: print('! unused shortcode', slug)
    if '[sb_znameni_kalkulacka]' in raw:
        i = body.index('<div class="sb-zk"'); j = body.index('</script>', body.index('<script>', i)) + 9; body = body[:i] + '[kalkulacka]' + body[j:]
    return body
def pocet(txt, raw, slug):
    """[sb_pocet] printed a number: put the placeholder back using the raw words before it"""
    for m in re.finditer(r'(\S{0,12}\s?)\[sb_pocet\]', raw):
        pre = re.escape(re.sub(r'<[^>]*$', '', m[1])).replace(r'\ ', r'[\s ]')
        txt = re.sub('(' + pre + r')(\d{2})(?!\d)', r'\1[pocet]', txt)
    return txt
cats = {c['id']: c for c in R('categories')}; zam = {c['id']: c for c in R('casino-category')}
media = {m['id']: m for m in R('media')}; used = set()
pm = {}
for l in open(B / 'db-extract/postmeta.ndjson'):
    r = json.loads(l); pm.setdefault(int(r['id']), {})[r['meta_key']] = r['meta_value']
iso = lambda r, k: r[k]  # local time; the offset is added in src/lib
miss = []; stat = {}
def hero(h):
    s = h[h.index('<section class="sb-hero'):h.index('</section>', h.index('<section class="sb-hero'))]
    li = re.search(r'<ul class="sb-badges">(.*?)</ul>', s, re.S)
    ld = re.search(r'<p class="sb-hero__lead">(.*?)</p>', s, re.S)
    return dict(h1=re.search(r'<h1>(.*?)</h1>', s, re.S)[1], lead=rel(ld[1]) if ld else '', badges=[html.unescape(re.sub(r'<svg.*?</svg>|<[^>]+>', '', x, flags=re.S)) for x in re.findall(r'<li>(.*?)</li>', li[1], re.S)] if li else [])
AUTHORS = {}
for t, sub in (('posts', 'posts'), ('pages', 'pages'), ('organization', 'reviews')):
    (D / sub).mkdir(parents=True, exist_ok=True)
    for old in (D / sub).glob('*.json'): old.unlink()
    for r in R(t):
        if r['status'] != 'publish': continue
        path = r['link'][len(HOST):]; h = snap(path)
        if h is None: miss.append(path); continue
        meta = pm.get(r['id'], {}); raw = r['content']['raw']; o = dict(id=r['id'], path=path, slug=r['slug'], title=html.unescape(r['title']['rendered']), date=r['date'], modified=r['modified'])
        ex = re.sub(r'<[^>]+>', '', html.unescape(r['excerpt']['rendered'])).strip()
        o['excerpt'] = ex; o['excerptAuto'] = not r['excerpt']['raw'].strip()
        o['seo'] = {k: meta[f'rank_math_{m}'] for k, m in (('title', 'title'), ('desc', 'description'), ('kw', 'focus_keyword')) if meta.get(f'rank_math_{m}')}
        m = re.search(r'<meta name="robots" content="([^"]*noindex[^"]*)"', h)
        if m: o['seo']['robots'] = m[1]
        m = re.search(r'<meta name="description" content="([^"]*)"', h)
        if m and not o['seo'].get('desc') and o['excerptAuto']: o['seo']['desc'] = html.unescape(m[1])
        if r['featured_media']: o['media'] = r['featured_media']; used.add(r['featured_media'])
        if path == '/blog/': o['html'] = ''
        else:
            i = h.index('<div class="sb-prose'); o['html'] = shortcodes(rel(block(h, i)), raw, path)
        if t == 'pages' and path != '/blog/':
            if path == '/':
                s = h[h.index('<section class="sb-hero'):]; o['hero'] = dict(h1=re.search(r'<h1>(.*?)</h1>', s, re.S)[1], lead=rel(re.search(r'sb-hero__lead">(.*?)</p>', s, re.S)[1]), badges=[])
            else: o['hero'] = hero(h)
            if '[sb_pocet]' in raw: 
                o['html'] = pocet(o['html'], raw, path); o['hero'] = {k: pocet(v, raw, path) if isinstance(v, str) else [pocet(x, raw, path) for x in v] for k, v in o['hero'].items()}; print(path, 'pocet', raw.count('[sb_pocet]'), json.dumps(o, ensure_ascii=False).count('[pocet]'))
        if t == 'posts':
            slugs = [cats[c]['slug'] for c in r['categories']]
            m = re.search(r'<a class="sb-chip" href="' + HOST + r'/category/([^/]+)/', h)
            if m and m[1] in slugs: slugs.sort(key=lambda s: s != m[1])
            o['cats'] = slugs
            au = re.search(r'https://sbalit.cz/author/([a-z]+)/', h)[1]; box = block(h, h.index('<aside class="sb-author"'))
            per = [x for x in json.loads(re.search(r'rank-math-schema">(.*?)</script>', h, re.S)[1])['@graph'] if x['@type'] == 'Person'][0]
            AUTHORS[au] = dict(name=per['name'], avatar=per['image']['url'].replace(HOST, ''), bio=re.search(r'sb-author__bio">(.*?)</p>', box, re.S)[1], **({'sameAs': per['sameAs']} if 'sameAs' in per else {}))
            if au != 'admin': o['author'] = au
            if len(slugs) > 1:  # Rank Math printed its own order for articles in more categories
                o['seo']['section'] = html.unescape(re.search(r'article:section" content="([^"]*)"', h)[1]); o['seo']['articleSection'] = [x['articleSection'] for x in json.loads(re.search(r'rank-math-schema">(.*?)</script>', h, re.S)[1])['@graph'] if x.get('articleSection')][0]
        m = re.search(r'</svg>(\d+) min čtení</span>', h); o.update({'min': int(m[1])} if m and t == 'posts' else {})
        m = re.search(r'content="Doba čtení" />\s*<meta name="twitter:data\d" content="(\d+) minut', h); o.update({'minSeo': int(m[1])} if m else {'minSeo': 0} if 'Méně než minuta' in h[:h.find('<body')] else {})
        if t == 'organization':
            M = r['meta']; ch = re.search(r'<p class="sb-chips">(.*?)</p>', h, re.S)
            o['cats'] = re.findall(r'/zamereni/([^/]+)/', ch[1]) if ch else []
            li = lambda s: [y for y in (html.unescape(re.sub(r'<[^>]+>', '', x)).strip() for x in re.findall(r'<li[^>]*>(.*?)</li>', s, re.S)) if y]
            terms = [y for y in (html.unescape(re.sub(r'<[^>]+>', '', x)).strip() for x in re.split(r'<br\s*/?>', M['casino_terms_desc'])) if y]
            o.update(rating=M['casino_overall_rating'], ratings=[float(M[f'casino_rating_{k}'] or 0) for k in ('trust', 'games', 'bonus', 'customer')],
                desc=re.sub(r'<[^>]+>', '', M['casino_short_desc']), price=terms[0] if terms else '', facts=terms[1:], pros=li(M['casino_pros_desc']), cons=li(M['casino_cons_desc']),
                button=M['casino_button_title'] or 'Vyzkoušet zdarma', offList=M['sbalit_mimo_zebricek'] == '1')
            o['goHref'] = M['casino_external_link'] if '/go/' in M['casino_external_link'] else '/go/' + r['slug']
            o['goHref'] = o['goHref'].replace(HOST, '')
        (D / sub / (path.strip('/').split('/')[-1] or 'home')).with_suffix('.json').write_text(json.dumps(o, ensure_ascii=False, indent=1) + '\n'); stat[sub] = stat.get(sub, 0) + 1
def rw(n, o): (D / n).write_text(json.dumps(o, ensure_ascii=False, indent=1) + '\n')
seo = lambda m: {k: m[f'rank_math_{n}'] for k, n in (('title', 'title'), ('desc', 'description')) if m.get(f'rank_math_{n}')}
rw('categories.json', [dict(id=c['id'], slug=c['slug'], name=html.unescape(c['name']), desc=c['description'], seo=seo(c['meta'])) for c in sorted(cats.values(), key=lambda c: snap('/blog/').find('/category/' + c['slug'] + '/"'))])
Z = []
for c in zam.values():
    h = snap(f"/zamereni/{c['slug']}/")
    if not h: miss.append(c['slug']); continue
    p = block(h, h.index('<div class="sb-prose')); p = p[p.index('</ol>') + 5:]
    Z.append(dict(id=c['id'], slug=c['slug'], name=html.unescape(c['name']), desc=c['description'], h1=re.search(r'<h1>(.*?)</h1>', h, re.S)[1], lead=rel(re.search(r'sb-hero__lead">(.*?)</p>', h, re.S)[1]), seo=seo(c['meta']), html=shortcodes(rel(p), c['meta']['sbalit_body'], c['slug'])))
rw('zamereni.json', Z); rw('authors.json', AUTHORS)
M = {}
for i in sorted(used):
    m = media[i]; d = m['media_details']; u = m['source_url'].replace(HOST, ''); b = u.rsplit('/', 1)[0] + '/'
    sz = [[k, b + s['file'], int(s['width']), int(s['height'])] for k, s in d['sizes'].items() if k != 'full' and s.get('file')]
    M[i] = dict(url=u, w=int(d['width']), h=int(d['height']), alt=m['alt_text'], type=m['mime_type'], sizes=sz)
rw('media.json', M)
# affiliate targets: review slug (and its old slugs) -> URL, plus offers without a review
order = lambda path: re.findall(r'sb-card__name"><a href="https://sbalit.cz/seznamka/([^/]+)/', snap(path))
rank = list(dict.fromkeys(order('/') + order('/seznamky/')))  # same rating: the home page order wins
for i, x in enumerate(rank):
    f = D / f'reviews/{x}.json'; o = json.loads(f.read_text()); o['order'] = i + 1; f.write_text(json.dumps(o, ensure_ascii=False, indent=1) + '\n')
print('ranked', len(rank))
f = D / 'pages/zasady-cookies.json'; o = json.loads(f.read_text())
for k in ('organisation', 'address', 'telephone'): o['html'], n = re.subn(r'(cmplz-contact-' + k + r'">)[^<]*', lambda m: m[1] + f'%%{k.upper()}%%', o['html']); assert n == 1, k
f.write_text(json.dumps(o, ensure_ascii=False, indent=1) + '\n')
go = {}
for r in R('organization'):
    if r['status'] != 'publish': continue
    u = r['meta']['sbalit_affiliate_url'] or r['meta']['casino_external_link']
    if u.startswith('http') and '/go/' not in u:
        go[r['slug']] = u
        if '_wp_old_slug' in pm.get(r['id'], {}): go[pm[r['id']]['_wp_old_slug']] = u
php = Path('/home/kenny/ai/weby/sbalit/plugin/sbalit-customizace/sbalit-customizace.php').read_text()
for k, v in re.findall(r"'([a-z-]+)'\s*=> sprintf\( \$t, '([^']+)' \)", php): go[k] = f'https://t.vlmai-5.com/393916/{v}?aff_sub5=SF_006OG000004lmDN'
rw('go.json', go)
print(stat, 'missing', len(miss), miss[:5], 'media', len(M), 'go', len(go))
