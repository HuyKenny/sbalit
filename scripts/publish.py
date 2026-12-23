#!/usr/bin/env python3
"""Editorial batches -> src/data (replaces the WordPress REST tool weby/sbalit/tools/apply-rewrite.py, same batch format).

  publish.py <batch.json> [--dry] [--only id,slug] [--touch]

Item: type (post | page | organization | term), id or slug, title, content, excerpt, categories, casino-category, photo {slot, idx, alt},
parent_slug, rank_math_title/_description/_focus_keyword, meta, term_meta, merge_into, publish_at ("next" or local time).
Existing items are updated, unknown slugs created. `modified` changes only when content or title changes (or --touch).
Then: git commit + push; the workflow builds, checks and deploys. Future articles go live with the daily run at 8:00.
"""
import datetime, html, json, re, subprocess, sys, unicodedata
from pathlib import Path
from zoneinfo import ZoneInfo
ROOT = Path(__file__).resolve().parents[1]; D = ROOT / 'src/data'; TOOLS = Path('/home/kenny/ai/weby/sbalit'); HOST = 'https://sbalit.cz'
SUB = {'post': 'posts', 'page': 'pages', 'organization': 'reviews'}
load = lambda f: json.loads(Path(f).read_text()); dump = lambda f, o: Path(f).write_text(json.dumps(o, ensure_ascii=False, indent=1) + '\n')
strip = lambda s: html.unescape(re.sub(r'<[^>]+>', '', s)).strip()
I = lambda n, p: f'<svg class="sb-i sb-i--{n}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">{p}</svg>'
S = 'fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"'
ICON = dict(star=I('star', '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8z"/>'), check=I('check', f'<path d="M5 12.5l4.2 4.2L19 7" {S} stroke-linejoin="round"/>'), x=I('x', f'<path d="M7 7l10 10M17 7L7 17" {S}/>'),
            minus=I('minus', f'<path d="M7 12h10" {S}/>'), warn=I('warn', f'<path d="M12 8v5" {S}/><circle cx="12" cy="16.8" r="1.5"/>'), arrow=I('arrow', '<path d="M5 12h13m-5-6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'))

def emoji(h):
    h = re.sub('⭐\ufe0f?\\s*(\\d+(?:[,.]\\d+)?(?:\\s*/\\s*10)?)', lambda m: f'<span class="sb-rate">{ICON["star"]}{m[1]}</span>', h)
    for e, c, i in (('✅', 'yes', 'check'), ('✔', 'yes', 'check'), ('❌', 'no', 'x'), ('➖', 'mid', 'minus'), ('⚠', 'warn', 'warn'), ('⭐', 'star', 'star')): h = h.replace(e, f'<span class="sb-mk sb-mk--{c}">{ICON[i]}</span>')
    return re.sub('[\U0001F300-\U0001FAFF\u2600-\u27BF]\ufe0f?\\s?', '', h.replace('➜', ICON['arrow'])).replace('\ufe0f', '')

def tables(h):
    def one(m):
        t = m[0]
        if re.match(r'<table[^>]*class="[^"]*sb-matrix', t): return t
        if not re.match(r'<table[^>]*class="[^"]*sbalit-tabulka', t): t = re.sub(r'^(<table[^>]*class=")', r'\1sbalit-tabulka ', t, count=1) if re.match(r'<table[^>]*class="', t) else t.replace('<table', '<table class="sbalit-tabulka"', 1)
        head = re.search(r'<thead[^>]*>.*?</thead>', t, re.S) or re.search(r'<tr[^>]*>(?:\s*<th[^>]*>.*?</th>)+\s*</tr>', t, re.S)
        if not head: return t
        lab = [strip(x) for x in re.findall(r'<th[^>]*>(.*?)</th>', head[0], re.S)]
        if len(lab) <= 2 and 'sbalit-tabulka--pairs' not in t: t = re.sub(r'^(<table[^>]*class="[^"]*sbalit-tabulka)', r'\1 sbalit-tabulka--pairs', t, count=1)
        def row(r):
            it = iter(lab); return r[1] + re.sub(r'<td(?![^>]*data-label)', lambda _: f'<td data-label="{html.escape(next(it, ""))}"', r[2]) + '</tr>'
        return re.sub(r'(<tr[^>]*>)(.*?)</tr>', row, t, flags=re.S)
    return re.sub(r'<table\b[^>]*>.*?</table>', one, h, flags=re.S | re.I)

def slugify(s): return re.sub(r'[\s-]+', '-', re.sub(r'[^a-z0-9\s-]', '', re.sub('[–—/]', '-', ''.join(c for c in unicodedata.normalize('NFD', s) if not unicodedata.combining(c)).lower()))).strip('-')
def ids(h):
    used = set(re.findall(r'<h[23][^>]* id="([^"]+)"', h))
    def one(m):
        b = i = slugify(strip(m[3]))[:60] or 'sekce'; n = 2
        while i in used: i = f'{b}-{n}'; n += 1
        used.add(i); return f'<h{m[1]}{m[2]} id="{i}">{m[3]}</h{m[1]}>'
    return re.sub(r'<h([23])((?:(?!id=)[^>])*)>(.*?)</h\1>', one, h, flags=re.S)

def external(h):
    """Rank Math on WordPress opened every external link in a new tab with rel=noopener."""
    def one(m):
        a = m[1]
        if re.match(r'https?://(www\.)?sbalit\.cz', re.search(r'href="([^"]*)"', a)[1]): return m[0]
        r = re.search(r' rel="([^"]*)"', a)
        if r and 'noopener' not in r[1]: a = a.replace(r[0], f' rel="{(r[1] + " noopener").strip()}"')
        if 'target=' not in a: a += ' target="_blank"'
        return f'<a{a}{"" if r else " rel=" + chr(34) + "noopener" + chr(34)}>'
    return re.sub(r'<a((?=[^>]*href="https?://)[^>]*)>', one, h)

def split_hero(h):
    """<div class="sbalit-hero"> at the top of a page feeds the hero section."""
    m = re.search(r'<div class="sbalit-hero">(.*?)</div>', h, re.S)
    if not m: return None, h
    x = re.search(r'<h1[^>]*>(.*?)</h1>', m[1], re.S)
    return dict(h1=x[1] if x else '', lead=' '.join(re.findall(r'<p[^>]*>(.*?)</p>', m[1], re.S)), badges=[strip(y) for y in re.findall(r'<li[^>]*>(.*?)</li>', m[1], re.S)]), h.replace(m[0], '')

def prepare(h):
    """Editor's HTML -> the HTML the templates expect (port of sb2_prepare_html + shortcodes)."""
    h = re.sub(r'<!-- /?wp:.*?-->\s?', '', h, flags=re.S).replace(f'href="{HOST}/', 'href="/').replace(f'href="{HOST}"', 'href="/"').replace(f'{HOST}/wp-content/', '/wp-content/')
    def top(m):
        a = dict(re.findall(r'(\w+)="([^"]*)"', m[1])); return '[toplist' + ''.join(f' {n}="{a[k]}"' for n, k in (('cats', 'category'), ('n', 'items_number'), ('title', 'title')) if a.get(k)) + ']'
    h = re.sub(r'\[aces-casinos-\d+([^\]]*)\]', top, h).replace('[sb_pocet]', '[pocet]').replace('[sb_znameni_kalkulacka]', '[kalkulacka]')
    h = re.sub(r'<p>\s*(\[(?:toplist[^\]]*|kalkulacka)\])\s*</p>', r'\1', h)
    return ids(tables(emoji(external(h)))).strip()
minutes = lambda h, wpm: len(re.sub(r'\[[^\]]*\]|<[^>]+>', ' ', h).split()) / wpm

def photo(slug, ph):
    """Pexels pick (weby/sbalit/tools/pexels.py) -> /wp-content/uploads/YYYY/MM/<slug>.webp + sizes, registered in media.json."""
    from PIL import Image
    M = load(D / 'media.json'); t = datetime.date.today(); base = f'/wp-content/uploads/{t:%Y/%m}/{slug}'
    for k, m in M.items():
        if m['url'].endswith(f'/{slug}.webp'): return int(k)
    subprocess.run([sys.executable, 'pexels.py', 'pick', ph['slot'], str(ph['idx']), '1400'], cwd=TOOLS / 'tools', check=True, capture_output=True)
    f = TOOLS / 'assets/img' / (ph['slot'] + '.webp'); im = Image.open(f).convert('RGB'); out = ROOT / 'public'; (out / base[1:]).parent.mkdir(parents=True, exist_ok=True)
    (out / (base[1:] + '.webp')).write_bytes(f.read_bytes()); f.unlink(); sizes = []
    for n, w in (('medium', 300), ('medium_large', 768), ('large', 1024)):
        h = round(im.height * w / im.width); u = f'{base}-{w}x{h}.webp'; im.resize((w, h), Image.LANCZOS).save(out / u[1:], 'WEBP', quality=80, method=6); sizes.append([n, u, w, h])
    i = max(map(int, M)) + 1; M[str(i)] = dict(url=base + '.webp', w=im.width, h=im.height, alt=ph.get('alt', ''), type='image/webp', sizes=sizes); dump(D / 'media.json', M); return i

def main():
    args = sys.argv[1:]; dry = '--dry' in args; touch = '--touch' in args; only = set(args[args.index('--only') + 1].split(',')) if '--only' in args else None
    tz = ZoneInfo('Europe/Prague'); now = datetime.datetime.now(tz).strftime('%Y-%m-%dT%H:%M:%S')
    store = {t: {o['id']: (f, o) for f in sorted((D / s).glob('*.json')) for o in [load(f)]} for t, s in SUB.items()}
    cats = {c['id']: c['slug'] for c in load(D / 'categories.json')}; Z = load(D / 'zamereni.json'); zam = {z['id']: z['slug'] for z in Z}; red = load(D / 'redirects.json')
    for it in load(args[0]):
        t, i, slug = it['type'], it.get('id'), it.get('slug')
        if only and not {str(i), slug} & only: continue
        seo = {k: it[f'rank_math_{n}'] for k, n in (('title', 'title'), ('desc', 'description'), ('kw', 'focus_keyword')) if it.get(f'rank_math_{n}')}
        if t == 'term':
            z = next(z for z in Z if z['id'] == i or z['slug'] == slug); m = it.get('term_meta', {})
            if 'content' in it: z['html'] = prepare(it['content'])
            if m.get('sbalit_h1'): z['h1'] = m['sbalit_h1']
            if m.get('sbalit_lead'): z['lead'] = z['desc'] = m['sbalit_lead']
            seo.pop('kw', None); z['seo'].update(seo); print('DRY' if dry else 'OK ', 'term', z['slug']); 
            if not dry: dump(D / 'zamereni.json', Z)
            continue
        S_ = store[t]; hit = S_.get(i) if i else next((x for x in S_.values() if x[1]['slug'] == slug), None)
        if i and not hit: raise SystemExit(f'{t} {i} not found')
        if it.get('merge_into'):
            target = store['post'][it['merge_into']][1]['path']; print('DRY' if dry else 'OK ', 'merge', hit[1]['path'], '-> 301', target)
            if not dry: hit[0].unlink(); red = {k: target if v == hit[1]['path'] else v for k, v in red.items()}; red[hit[1]['path']] = target; dump(D / 'redirects.json', red)
            continue
        new = not hit
        if new:
            par = it.get('parent_slug'); pp = next((o['path'] for _, o in store['page'].values() if o['slug'] == par), None) if par else '/'
            if pp is None: raise SystemExit(f'parent {par} not found')
            o = dict(id=max(k for s in store.values() for k in s) + 1, path='/seznamka/' + slug + '/' if t == 'organization' else pp + slug + '/', slug=slug, title='', date=now, modified=now, excerpt='', excerptAuto=False, seo={}, html='')
            if t == 'post': o['cats'] = ['seznamovani-a-komunikace']
            if t == 'organization': o.update(cats=[], rating='0', ratings=[0, 0, 0, 0], desc='', price='', facts=[], pros=[], cons=[], button='Vyzkoušet zdarma', offList=False, goHref='/go/' + slug)
            f = D / SUB[t] / (slug + '.json')
            if f.exists(): raise SystemExit(f'{f} already exists')
            at = it.get('publish_at')
            if at and t == 'post':
                last = max([x['date'] for _, x in store['post'].values()] + [now])[:10]
                o['date'] = o['modified'] = (datetime.date.fromisoformat(last) + datetime.timedelta(days=1)).isoformat() + 'T08:00:00' if at == 'next' else at
        else: f, o = hit
        was = (o['title'], o['html'])
        if 'title' in it: o['title'] = it['title']
        he = None
        if 'content' in it: he, body = split_hero(it['content']) if t == 'page' else (None, it['content']); o['html'] = prepare(body)
        if 'excerpt' in it: o['excerpt'], o['excerptAuto'] = strip(it['excerpt']), False
        o['seo'].update(seo)
        if 'categories' in it and t == 'post': o['cats'] = [cats[c] for c in it['categories']]; o['seo'].pop('section', 0); o['seo'].pop('articleSection', 0)
        if 'casino-category' in it: o['cats'] = [zam[c] for c in it['casino-category']]
        if 'featured_media' in it: o['media'] = it['featured_media']
        elif it.get('photo') and t == 'post' and not dry: o['media'] = photo(o['slug'], it['photo'])
        if t == 'page': h = o.setdefault('hero', dict(h1='', lead='', badges=[])); h.update({k: v for k, v in (('h1', html.escape(it.get('title', ''), quote=False)), ('lead', it.get('excerpt', ''))) if v}); h.update({k: v for k, v in (he or {}).items() if v})
        if t == 'post': o['min'] = max(1, round(minutes(o['html'], 200)))
        if 'content' in it and t != 'organization': o['minSeo'] = max(1, round(minutes(o['html'], 200)))
        m = it.get('meta', {}); li = lambda s: [x for x in map(strip, re.findall(r'<li[^>]*>(.*?)</li>', s, re.S)) if x]
        if t == 'organization' and m:
            for k, n in (('rating', 'casino_overall_rating'), ('button', 'casino_button_title')): o[k] = str(m.get(n, o[k]))
            o['desc'] = strip(m.get('casino_short_desc', o['desc'])); o['ratings'] = [float(m.get(f'casino_rating_{k}', o['ratings'][n]) or 0) for n, k in enumerate(('trust', 'games', 'bonus', 'customer'))]
            if 'casino_terms_desc' in m: x = [y for y in map(strip, re.split(r'<br\s*/?>', m['casino_terms_desc'])) if y]; o['price'], o['facts'] = (x or [''])[0], x[1:]
            if 'casino_pros_desc' in m: o['pros'] = li(m['casino_pros_desc'])
            if 'casino_cons_desc' in m: o['cons'] = li(m['casino_cons_desc'])
            if 'sbalit_mimo_zebricek' in m: o['offList'] = str(m['sbalit_mimo_zebricek']) == '1'
            aff = m.get('sbalit_affiliate_url') or (m.get('casino_external_link') if '/go/' not in m.get('casino_external_link', '/go/') else None)
            if aff and not dry: G = load(D / 'go.json'); G[o['slug']] = aff; dump(D / 'go.json', G)
        if touch or (not new and (o['title'], o['html']) != was): o['modified'] = now
        S_[o['id']] = (f, o); print('DRY' if dry else 'OK ', 'NEW' if new else 'upd', o['path'], o['date'] if new else '', '(scheduled)' if o['date'] > now else '')
        if not dry: dump(f, o)
if __name__ == '__main__': main()
