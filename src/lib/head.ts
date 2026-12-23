// SEO head + JSON-LD graph with the same values Rank Math printed on WordPress.
import og from '../data/og.json';
import { SITE, author, categories, category, iso, media, type Page, type Post, type Review } from './data';
import { ASSETS, fillCount, plural, strip } from './render';

export const ROBOTS = 'index, follow, max-snippet:-1, max-video-preview:-1, max-image-preview:large';
interface Img { url: string; w: number; h: number; alt: string; type: string }
export interface Head { title: string; desc?: string; robots?: string; canonical?: string; prev?: string; next?: string; meta: [string, string][]; ld: unknown[] }
const abs = (u: string) => (u.startsWith('http') ? u : SITE + u);
const minutes = (n: number) => !n ? 'Méně než minuta' : plural(n, 'minuta', 'minuty', 'minut');
const ogFile = (key: string, alt: string): Img | undefined => (og as string[]).includes(key) ? { url: `${ASSETS}og/${key}.jpg`, w: 1200, h: 630, alt, type: 'image/jpeg' } : undefined;

function social(title: string, desc: string | undefined, url: string, type: string, img: Img | undefined, mid: [string, string][], times: [string, string][], labels: [string, string][]): [string, string][] {
	const d: [string, string][] = desc ? [['og:description', desc]] : [];
	return [['og:locale', 'cs_CZ'], ['og:type', type], ['og:title', title], ...d, ['og:url', url], ['og:site_name', 'Sbalit'], ...mid,
		...(img ? [['og:image', abs(img.url)], ['og:image:secure_url', abs(img.url)], ['og:image:width', String(img.w)], ['og:image:height', String(img.h)], ['og:image:alt', img.alt], ['og:image:type', img.type]] as [string, string][] : []), ...times,
		['twitter:card', 'summary_large_image'], ['twitter:title', title], ...(desc ? [['twitter:description', desc] as [string, string]] : []), ...(img ? [['twitter:image', abs(img.url)] as [string, string]] : []),
		...labels.flatMap(([l, v], i) => [[`twitter:label${i + 1}`, l], [`twitter:data${i + 1}`, v]] as [string, string][])];
}

const LOGO = { '@type': 'ImageObject', '@id': `${SITE}/#logo`, url: `${SITE}/wp-content/uploads/2026/06/logo-sbalit-150x80.png`, contentUrl: `${SITE}/wp-content/uploads/2026/06/logo-sbalit-150x80.png`, caption: 'Sbalit', inLanguage: 'cs' };
const ORG = { '@type': 'Organization', '@id': `${SITE}/#person`, name: 'Sbalit', logo: LOGO, image: LOGO, founder: { '@type': 'Person', '@id': 'https://huy.cz/#kenny', name: 'Ha Duy Huy', alternateName: 'Kenny', url: 'https://huy.cz/', jobTitle: 'SEO konzultant' } };
const website = (home = false) => ({ '@type': 'WebSite', '@id': `${SITE}/#website`, url: SITE, name: 'Sbalit', publisher: { '@id': `${SITE}/#person` }, inLanguage: 'cs', ...(home ? { potentialAction: { '@type': 'SearchAction', target: `${SITE}/?s={search_term_string}`, 'query-input': 'required name=search_term_string' } } : {}) });
const person = (slug = 'admin') => { const a = author(slug), id = `${SITE}/author/${slug}/`, img = SITE + a.avatar; return { '@type': 'Person', '@id': id, name: a.name, url: id, image: { '@type': 'ImageObject', '@id': img, url: img, caption: a.name, inLanguage: 'cs' }, ...(a.sameAs ? { sameAs: a.sameAs } : {}) }; };

/** Articles and pages. */
export function entryHead(e: Post | Page, kind: 'post' | 'page'): Head {
	const url = SITE + e.path, title = fillCount(e.seo.title ?? `${e.title} - Sbalit.cz`), desc = e.seo.desc ?? (e.excerptAuto ? undefined : e.excerpt || undefined), home = e.path === '/';
	const pub = iso(e.date), mod = iso(e.modified), m = e.media ? media[e.media] : undefined; let img: Img | undefined;
	if (kind === 'page') img = ogFile(home ? 'home' : e.slug === 'seznamky' ? 'seznamky' : 'p-' + e.slug, title);
	if (!img && m) {
		const big = m.w > 2000 ? m.sizes.find((s) => s[0] === 'large') : undefined;
		img = { url: big?.[1] ?? m.url, w: big?.[2] ?? m.w, h: big?.[3] ?? m.h, alt: m.alt || e.seo.kw?.split(',')[0] || e.title, type: m.type };
	}
	const p = kind === 'post' ? (e as Post) : undefined, sec = (e.seo as { section?: string; articleSection?: string });
	const names = p?.cats.map((c) => category(c).name);
	const mid: [string, string][] = [...(p ? [['article:section', sec.section ?? names![0]] as [string, string]] : []), ...(mod !== pub ? [['og:updated_time', mod] as [string, string]] : [])];
	const times: [string, string][] = [['article:published_time', pub], ...(mod !== pub ? [['article:modified_time', mod] as [string, string]] : [])];
	const labels: [string, string][] = [...(p || home ? [['Napsal/a', author(p?.author).name] as [string, string]] : []), ...(e.minSeo !== undefined ? [['Doba čtení', minutes(e.minSeo)] as [string, string]] : [])];
	const full = m && { '@type': 'ImageObject', '@id': SITE + m.url, url: SITE + m.url, width: String(m.w), height: String(m.h), ...(m.alt ? { caption: m.alt } : {}), inLanguage: 'cs' };
	const wp = `${url}#webpage`, by = person(p?.author);
	const graph = [ORG, website(home), ...(full ? [full] : []),
		{ '@type': 'WebPage', '@id': wp, url, name: title, datePublished: pub, dateModified: mod, ...(home ? { about: { '@id': `${SITE}/#person` } } : {}), isPartOf: { '@id': `${SITE}/#website` }, ...(full ? { primaryImageOfPage: { '@id': full['@id'] } } : {}), inLanguage: 'cs' }, by,
		{ '@type': p ? 'BlogPosting' : 'Article', headline: title, ...(e.seo.kw ? { keywords: e.seo.kw } : {}), datePublished: pub, dateModified: mod, ...(p ? { articleSection: sec.articleSection ?? names!.join(', ') } : {}), author: { '@id': by['@id'], name: by.name }, publisher: { '@id': `${SITE}/#person` }, ...(desc ? { description: desc } : {}), name: title, '@id': `${url}#richSnippet`, isPartOf: { '@id': wp }, ...(full ? { image: { '@id': full['@id'] } } : {}), inLanguage: 'cs', mainEntityOfPage: { '@id': wp } }];
	return { title, desc, robots: e.seo.robots ?? ROBOTS, canonical: e.seo.robots ? undefined : url, meta: social(title, desc, url, home ? 'website' : 'article', img, mid, times, labels), ld: [{ '@context': 'https://schema.org', '@graph': graph }] };
}

/** Blog index, categories and focus pages (CollectionPage). */
export function listHead(a: { path: string; title: string; desc?: string; og?: string; type: 'website' | 'article'; count?: number; prev?: string; next?: string }): Head {
	const url = SITE + a.path;
	return { title: a.title, desc: a.desc, robots: ROBOTS, canonical: url, prev: a.prev && SITE + a.prev, next: a.next && SITE + a.next,
		meta: social(a.title, a.desc, url, a.type, a.og ? ogFile(a.og, a.title) : undefined, [], [], a.count !== undefined ? [['Příspěvky', String(a.count)]] : []),
		ld: [{ '@context': 'https://schema.org', '@graph': [{ '@type': 'Person', '@id': `${SITE}/#person`, name: 'Sbalit', image: LOGO }, website(), { '@type': 'CollectionPage', '@id': `${url}#webpage`, url, name: a.title, isPartOf: { '@id': `${SITE}/#website` }, inLanguage: 'cs' }] }] };
}

export function reviewHead(r: Review): Head {
	const url = SITE + r.path, title = r.seo.title ?? `${r.title} - Sbalit.cz`, desc = r.seo.desc ?? r.excerpt, m = r.media ? media[r.media] : undefined;
	return { title, desc, robots: ROBOTS, canonical: url,
		meta: social(title, desc, url, 'article', ogFile('r-' + r.slug, title) ?? (m && { url: m.url, w: m.w, h: m.h, alt: m.alt || r.title, type: m.type }), r.modified !== r.date ? [['og:updated_time', iso(r.modified)]] : [], [], []),
		ld: [{ '@context': 'https://schema.org', '@type': 'Product', name: r.title, description: r.desc, brand: { '@type': 'Brand', name: r.title }, review: { '@type': 'Review', reviewRating: { '@type': 'Rating', ratingValue: r.rating, bestRating: '10', worstRating: '1' }, author: { '@type': 'Person', name: 'Jan' }, datePublished: r.modified.slice(0, 10) }, ...(m ? { image: SITE + m.url } : {}) }] };
}

/* ---------- JSON-LD printed at the end of the page ---------- */
export function faqLd(html: string) {
	if (!html.includes('sbalit-faq') || html.includes('FAQPage')) return [];
	const qa = [...html.matchAll(/<details[^>]*>\s*<summary[^>]*>(.*?)<\/summary>(.*?)<\/details>/gs)].map((m) => ({ q: decode(strip(m[1])), a: keep(m[2]).trim() })).filter((x) => x.q && x.a);
	return qa.length ? [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qa.map((x) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })) }] : [];
}
const decode = (s: string) => s.replace(/&nbsp;/g, '\u00a0').replace(/&#8211;/g, '–').replace(/&#8222;/g, '„').replace(/&#8220;/g, '“').replace(/&amp;/g, '&');
/** wp_kses() with a/strong/b/em/br/p/ul/ol/li, links absolute. */
const keep = (s: string) => decode(s.replace(/<svg.*?<\/svg>/gs, '').replace(/<(\/?)([a-z0-9]+)([^>]*)>/gi, (_, c, t, a) => /^(a|strong|b|em|br|p|ul|ol|li)$/i.test(t) ? `<${c}${t}${!c && t === 'a' ? ` href="${abs((/href="([^"]*)"/.exec(a)?.[1] ?? ''))}"` : ''}${t === 'br' && /\//.test(a) ? ' /' : ''}>` : ''));
export const itemListLd = (title: string, list: Review[] | undefined) => (list?.length ?? 0) < 2 ? [] : [{ '@context': 'https://schema.org', '@type': 'ItemList', name: title, itemListOrder: 'https://schema.org/ItemListOrderDescending', numberOfItems: list!.length, itemListElement: list!.map((r, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE + r.path, name: r.title })) }];
export { categories };
