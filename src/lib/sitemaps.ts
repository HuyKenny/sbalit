// Same sitemap files, order and lastmod as Rank Math; lastmod is the content date, never the build date.
import { SITE, categories, inCategory, pages, posts, reviews, utc, zamereni } from './data';
import { existsSync } from 'node:fs';
export interface Item { path: string; mod: string; img?: string[] }
const newest = (l: { modified: string }[]) => l.map((e) => e.modified).sort().at(-1)!;
const imgs = (h: string) => [...new Set([...h.matchAll(/<img[^>]+src="(\/wp-content\/uploads\/[^"]+)"/g)].map((m) => SITE + full(m[1])))];
/** Sitemap lists the original image, not the resized copy used in the text. */
const full = (u: string) => { const m = /^(.*)-\d+x\d+(\.\w+)$/.exec(u); return m ? [`${m[1]}-scaled${m[2]}`, m[1] + m[2]].find((f) => existsSync('public' + f)) ?? u : u; };
const items = (l: { path: string; modified: string; html: string; seo: { robots?: string } }[]) => l.filter((e) => !e.seo.robots).sort((a, b) => b.modified.localeCompare(a.modified)).map((e) => ({ path: e.path, mod: utc(e.modified), img: imgs(e.html) }));
const blog = pages.find((p) => p.path === '/blog/')!, home = pages.find((p) => p.path === '/')!;
export const maps: Record<string, Item[]> = {
	post: [{ path: '/blog/', mod: utc(blog.modified) }, ...items([...posts])],
	page: [...items([home]), ...items(pages.filter((p) => p !== home && p !== blog))],
	casino: items([...reviews]),
	category: categories.map((c) => ({ path: `/category/${c.slug}/`, mod: utc(newest(inCategory(c.slug))) })),
	'casino-category': zamereni.map((z) => ({ path: `/zamereni/${z.slug}/`, mod: utc(newest(reviews.filter((r) => r.cats.includes(z.slug)))) })),
};
export const lastmod = (l: Item[]) => l.map((i) => i.mod).sort().at(-1)!;
export const xml = (s: string) => new Response(`<?xml version="1.0" encoding="UTF-8"?>\n${s}\n`, { headers: { 'Content-Type': 'application/xml; charset=UTF-8' } });
