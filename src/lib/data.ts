// Content store: JSON files in src/data, sorted and filtered the way WordPress did it.
import categoriesRaw from '../data/categories.json';
import zamereniRaw from '../data/zamereni.json';
import authorsRaw from '../data/authors.json';
import mediaRaw from '../data/media.json';
import { providers, round1, score, total } from './facts';

export const SITE = 'https://sbalit.cz';
export interface Seo { title?: string; desc?: string; kw?: string; robots?: string }
interface Entry { id: number; path: string; slug: string; title: string; date: string; modified: string; excerpt: string; excerptAuto: boolean; seo: Seo; media?: number; html: string; min?: number; minSeo?: number }
export interface Post extends Entry { cats: string[]; min: number; author?: string }
export interface Hero { h1: string; lead: string; badges: string[] }
export interface Page extends Entry { hero: Hero }
export interface Review extends Entry { cats: string[]; rating: string; ratings: number[]; desc: string; price: string; facts: string[]; pros: string[]; cons: string[]; button: string; offList: boolean; goHref: string; order?: number }
export interface Term { id: number; slug: string; name: string; desc: string; seo: Seo }
export interface Zamereni extends Term { h1: string; lead: string; html: string }
export interface Media { url: string; w: number; h: number; alt: string; type: string; sizes: [string, string, number, number][] }

/** Ranked services: score and price are computed from providers.json, whatever the review file says. An empty rating means "not rated". */
function withFacts(r: Review): Review {
	const p = providers[r.slug]; if (!p) return r;
	const s = p.unrated ? [] : score(p);
	return { ...r, price: p.price, ratings: s, rating: s.length ? round1(total(s)) : '' };
}
const exact = (r: Review) => providers[r.slug] && !providers[r.slug].unrated ? total(score(providers[r.slug])) : -1;

const load = <T,>(m: Record<string, unknown>) => Object.values(m) as T[];
const byDate = (a: Entry, b: Entry) => b.date.localeCompare(a.date) || b.id - a.id;

/** Offset of Europe/Prague for a local "YYYY-MM-DDTHH:MM:SS" string. */
const fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Prague', timeZoneName: 'longOffset' });
export function iso(local: string) {
	const guess = new Date(local + '+01:00');
	return local + (fmt.formatToParts(guess).find((p) => p.type === 'timeZoneName')!.value.slice(3) || '+00:00');
}
export const utc = (local: string) => new Date(iso(local)).toISOString().slice(0, 19) + '+00:00';

/** Articles with a future date stay out until a later build (scheduled publishing). */
const now = Date.now();
export const posts = load<Post>(import.meta.glob('../data/posts/*.json', { eager: true, import: 'default' })).filter((p) => Date.parse(iso(p.date)) <= now).sort(byDate);
export const pages = load<Page>(import.meta.glob('../data/pages/*.json', { eager: true, import: 'default' })).sort(byDate);
export const reviews = load<Review>(import.meta.glob('../data/reviews/*.json', { eager: true, import: 'default' })).map(withFacts).sort(byDate);
export const zamereni = zamereniRaw as Zamereni[];
export interface Author { name: string; avatar: string; bio: string; sameAs?: string[] }
export const author = (slug = 'admin') => (authorsRaw as Record<string, Author>)[slug];
export const media = mediaRaw as unknown as Record<string, Media>;
export const page = (path: string) => pages.find((p) => p.path === path)!;

const count = (slug: string) => posts.filter((p) => p.cats.includes(slug)).length;
/** Blog categories by number of articles; ties keep the order of categories.json. */
export const categories = (categoriesRaw as Term[]).map((c) => ({ ...c, count: count(c.slug) })).filter((c) => c.count).sort((a, b) => b.count - a.count);
export const category = (slug: string) => categories.find((c) => c.slug === slug)!;
export const inCategory = (slug: string) => posts.filter((p) => p.cats.includes(slug));

/** Reviews for a toplist, best score first, equal scores by name, services without a score last. AI companions and closed sites (offList) never enter. */
export function toplist(cats: string[] = [], limit = 50, exclude = 0) {
	return reviews.filter((r) => !r.offList && r.id !== exclude && (!cats.length || r.cats.some((c) => cats.includes(c))))
		.sort((a, b) => exact(b) - exact(a) || a.title.localeCompare(b.title, 'cs')).slice(0, limit);
}
export const zamSlug = (id: string) => zamereni.find((z) => String(z.id) === id)?.slug ?? id;
export const YEAR = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Prague', year: 'numeric' }).format(new Date());
