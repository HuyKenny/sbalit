#!/usr/bin/env python3
"""One-off: WordPress redirects (plugin option, old slugs, Rank Math) from the backup -> src/data/redirects.json."""
import json, re
B = '/home/kenny/ai/backups/sbalit-wp-2026-12-23/'; H = 'https://sbalit.cz'; out = {}
rows = lambda f: [json.loads(l) for l in open(B + 'db-extract/' + f + '.ndjson')]
R = lambda t: {x['id']: x['link'].replace(H, '') for x in json.load(open(B + f'rest/{t}.json')) if x['status'] == 'publish'}
for r in rows('options'):
    if r['option_name'] == 'sbalit_redirects':
        x = re.findall(r's:\d+:"([^"]*)"', r['option_value']); out.update({a: b.replace(H, '') for a, b in zip(x[::2], x[1::2])})
links = {**R('posts'), **R('pages'), **R('organization')}
for m in rows('postmeta'):
    if m['meta_key'] == '_wp_old_slug' and m['meta_value']:
        t = links.get(int(m['id']))
        if t: out[('/seznamka/' if t.startswith('/seznamka/') else '/') + m['meta_value'] + '/'] = t
        else: print('unpublished target, skipped:', m)
out.update({'/seznamka/': '/seznamka-bez-registrace/', '/sitemaps.xml': '/sitemap_index.xml', '/sitemap.xml': '/sitemap_index.xml', '/favicon.ico': '/wp-content/uploads/2026/06/sbalit-icon-32x32.png', '/wp-login.php': '/', '/ads.txt': '/'})
for p in dict.fromkeys(re.findall(r'"pattern";s:\d+:"([^"]*)"', rows('rankmath_redirections')[0]['sources'])):
    if not re.search(r'\.php|\.env|^-|wp-content|modules/', p): out.setdefault('/' + p + ('' if '.' in p else '/'), '/')
json.dump(out, open('src/data/redirects.json', 'w'), indent=1, ensure_ascii=False); print(json.dumps(out, indent=0, ensure_ascii=False))
