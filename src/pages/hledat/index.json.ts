import { pages, posts, reviews } from '../../lib/data';
import { content, postCard, strip } from '../../lib/render';
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** One entry per page: [folded title, folded unique words, result card]. */
export const GET = () => new Response(JSON.stringify([...posts, ...reviews, ...pages.filter((p) => p.path !== '/blog/' && !p.seo.robots)].map((e) => {
	const text = strip(content(e.html, { src: 'x' }).replace(/</g, ' <')).replace(/&[#a-z0-9]+;/gi, ' '), words = text.split(/\s+/).filter(Boolean).length;
	const card = postCard({ ...e, cats: 'min' in e && e.min ? e.cats : [], min: e.min ?? Math.max(1, Math.round(words / 200)) } as any);
	return [fold(e.title), [...new Set(fold(`${e.excerpt} ${text}`).match(/[a-z0-9]{2,}/g) ?? [])].join(' '), card];
})));
