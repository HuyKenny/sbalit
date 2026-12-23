#!/usr/bin/env python3
"""Regenerate the Open Graph images of the homepage, categories and reviews.

The cards carry no score or price on purpose: those change with providers.json and an image would go stale.
Drawing helpers and fonts live in /home/kenny/ai/weby/sbalit/tools (og-images.py). Run: python3 scripts/og-images.py
"""
import importlib.util, json, os
from PIL import Image, ImageDraw
APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('ogi', '/home/kenny/ai/weby/sbalit/tools/og-images.py'); g = importlib.util.module_from_spec(spec); spec.loader.exec_module(g)
g.PLUG = os.path.join(APP, 'public/wp-content/plugins/sbalit-customizace/assets'); g.OUT = os.path.join(g.PLUG, 'og')
load = lambda p: json.load(open(os.path.join(APP, 'src/data', p)))
have, media = set(load('og.json')), load('media.json')

def review(slug, name, logo):
    im, d = g.base_canvas('testujeme'); g.pill(d, 60, 58, 'RECENZE 2026')
    tile = Image.new('RGB', (190, 190), (255, 255, 255)); lg = Image.open(logo).convert('RGBA'); lg.thumbnail((160, 160)); tile.paste(lg, ((190 - lg.width) // 2, (190 - lg.height) // 2), lg)
    m = Image.new('L', (190, 190), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, 189, 189], 36, fill=255)
    im.paste(tile, (60, 160), m); d.rounded_rectangle([60, 160, 249, 349], 36, outline=(241, 227, 234), width=3)
    size = 76
    while size > 40 and d.textlength(name, font=g.F_DISP(size)) > 465: size -= 2
    d.text((282, 172), name, font=g.F_DISP(size), fill=g.INK); d.text((282, 178 + size + 14), 'cena, funkce a podmínky', font=g.F_MED(30), fill=(70, 58, 92))
    im.save(os.path.join(g.OUT, f'r-{slug}.jpg'), quality=86, optimize=True)

n = 0
for f in sorted(os.listdir(os.path.join(APP, 'src/data/reviews'))):
    r = load('reviews/' + f)
    if 'r-' + r['slug'] not in have: continue
    review(r['slug'], r['title'], os.path.join(APP, 'public', media[str(r['media'])]['url'].lstrip('/'))); n += 1
g.text_card('home', 'Srovnání 2026', 'Seznamky: recenze a srovnání', 'Ceny, psaní zdarma a podmínky na jednom místě', 'vazny-vztah', 'recenze')
g.text_card('p-jak-testujeme-seznamky', 'Metodika', 'Jak hodnotíme seznamky', 'Čtyři známky podle veřejných pravidel', 'testujeme')
STICK = {'flirt-a-nezavazne': 'flirt', 'diskretni-seznameni': 'diskretni', 'luxusni-seznameni': 'luxusni'}
for z in load('zamereni.json'):
    g.text_card('z-' + z['slug'], 'Srovnání 2026', z['h1'].replace(' 2026', ''), 'Cena, funkce a férovost podmínek vedle sebe', STICK.get(z['slug'], z['slug'])); n += 1
print(n + 2, 'images')
