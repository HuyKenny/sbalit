// Gate before every deploy: known URLs still answer as they did on WordPress, SEO basics, links, images, sitemaps, limits.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from './serve.mjs';
import offers from '../src/data/go.json' with { type: 'json' };
import { target } from '../src/lib/go.js';
import providers from '../src/data/providers.json' with { type: 'json' };
const err = [], E = (t, m) => err.push([t, m]);
const all = readdirSync('dist', { recursive: true, withFileTypes: true }).filter((d) => d.isFile()).map((d) => `${d.parentPath}/${d.name}`);
const html = all.filter((f) => f.endsWith('.html'));
if (all.length > 19000) E('limit', `${all.length} files (Cloudflare Pages allows 20 000)`);
// 1) URLs known from WordPress
const known = JSON.parse(readFileSync('seed/live-urls.json', 'utf8'));
for (const [p, v] of Object.entries(known)) { if (v[0] === 410) v[0] = 404; // 410 comes from the Pages Function, not from dist/
	if (p.startsWith('/go/')) { const s = p.slice(4).replace(/\/$/, ''), want = v[1]; if (v[0] === 302 && target(offers[s], 'direct') !== want) E('go', `${p} ${want} -> ${target(offers[s], 'direct')}`); continue; }
	const r = resolve(p.split('?')[0]);
	const same = r.status === v[0] || (v[0] === 301 && r.status === 308);
	if (!same) E('status', `${p} ${v[0]} -> ${r.status}`);
	else if (v[1] && r.to && new URL(r.to, 'https://sbalit.cz').href.split('?')[0] !== new URL(v[1], 'https://sbalit.cz').href.split('?')[0]) E('target', `${p} ${v[1]} -> ${r.to}`);
}
// 2) pages
const seenT = new Map(), okLink = new Map(), smap = new Set();
for (const f of all.filter((f) => /sitemap\.xml$/.test(f))) for (const m of readFileSync(f, 'utf8').matchAll(/<loc>([^<]+)</g)) smap.add(new URL(m[1]).pathname);
for (const f of html) {
	const h = readFileSync(f, 'utf8'), p = '/' + f.slice(5).replace(/index\.html$/, ''), is404 = f.endsWith('404.html');
	const t = /<title>([^<]+)<\/title>/.exec(h)?.[1], robots = /name="robots" content="([^"]+)"/.exec(h)?.[1] || '', can = /rel="canonical" href="([^"]+)"/.exec(h)?.[1];
	if (!t) E('title', p); if ((h.match(/<h1\b/g) || []).length !== 1) E('h1', p);
	const index = !/noindex/.test(robots);
	if (index && !can) E('canonical', p);
	if (index && can === 'https://sbalit.cz' + p) { if (!smap.has(p) && !/\/page\/\d+\/$/.test(p)) E('not in sitemap', p); }
	if (!index && smap.has(p)) E('noindex in sitemap', p);
	for (const m of h.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/g)) { try { JSON.parse(m[1]); } catch { E('json-ld', p); } }
	if (/%%[A-Z]+%%/.test(h)) E('contact placeholder', p);
	if (/undefined|\[object Object\]|NaN/.test(h.replace(/<script[\s\S]*?<\/script>/g, ''))) E('text', p);
	for (const m of h.matchAll(/(?:href|src)="([^"]+)"|srcset="([^"]+)"|url\((\/[^)]+)\)/g)) {
		for (let u of m[2] ? m[2].split(', ').map((x) => x.split(' ')[0]) : [m[1] || m[3]]) {
			u = u.replace(/&#38;|&#038;|&amp;/g, '&'); if (/^https?:\/\/(www\.)?sbalit\.cz/.test(u)) u = new URL(u).pathname;
			if (!u.startsWith('/') || u.startsWith('//')) continue;
			if (u.startsWith('/go/')) { if (!offers[u.slice(4).split(/[/?#]/)[0]]) E('go link', `${p} -> ${u}`); continue; }
			u = decodeURI(u.split(/[?#]/)[0]); if (!okLink.has(u)) okLink.set(u, resolve(u).status);
			const s = okLink.get(u); if (s !== 200 && s !== 307 && s !== 301) E('link ' + s, `${p} -> ${u}`);
		}
	}
}
// 2b) scores, prices and terms come from providers.json only
for (const [k, v] of Object.entries(providers)) {
	if (!/^\d{4}-\d\d-\d\d$/.test(v.checked)) E('provider without date', k);
	if (!v.unrated && !v.src.length) E('provider without source', k);
	const r = JSON.parse(readFileSync(`src/data/reviews/${k}.json`, 'utf8')), text = JSON.stringify([r.html, r.desc, r.seo, r.pros, r.cons]);
	if (/\d,\d\/10/.test(text)) E('typed score, use [znamka]', k);
	const ok = new Set([...v.plans.map((x) => x[1]), ...v.plans.map((x) => Math.round(x[1] / x[2])), v.cost3, v.cost12, ...(`${v.price} ${v.note} ${v.msgText} ${v.cancel} ${v.renewText}`.match(/\d[\d\u00a0 ]*(?=[\u00a0 ]Kč)/g) ?? []).map((x) => +x.replace(/\D/g, ''))]);
	for (const m of `${r.desc} ${r.seo.title} ${r.seo.desc} ${r.pros} ${r.cons}`.matchAll(/(\d[\d\u00a0 ]*)[\u00a0 ]Kč/g)) if (!ok.has(+m[1].replace(/\D/g, ''))) E('price not in providers.json', `${k}: ${m[0]}`);
}
for (const f of html) {
	const h = readFileSync(f, 'utf8');
	if (/\[(znamka|cena|dilci|verdikt|cenik|srovnani|zdroje|zdroje_vse|naklady|virtualni|obnova|tabulka-vse|pocet|toplist)[ \]]/.test(h)) E('unexpanded code', f);
	if (/href="(https:\/\/sbalit\.cz)?\/seznamky\/["#?]/.test(h)) E('link to merged /seznamky/', f);
}
// 3) sitemaps list only pages that answer 200
for (const p of smap) if (!p.endsWith('.xml') && resolve(p).status !== 200) E('sitemap', p);
for (const f of ['robots.txt', 'sitemap_index.xml', 'feed/index.xml', '404.html', '_headers', '_routes.json', 'hledat/index.json', 'consent.js', 'sb.js']) if (!existsSync('dist/' + f)) E('missing', f);
const by = {}; for (const [t, m] of err) (by[t] ||= []).push(m);
console.log(`check-dist: ${html.length} pages, ${all.length} files, ${smap.size} sitemap URLs, ${Object.keys(known).length} known URLs, ${err.length} errors`);
for (const [t, l] of Object.entries(by)) console.log(` ${t} (${l.length}): ${l.slice(0, 8).join(' | ')}`);
if (err.length) process.exit(1);
