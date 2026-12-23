// 1:1 port of the WordPress plugin's render helpers (sb2_*). Strings, because toplists also live inside article HTML.
import photos from '../data/photos.json';
import slots from '../data/photo-slots.json';
import partner from '../data/partner.json';
import signs from '../data/znameni.json';
import calcScript from './kalkulacka.js?raw';
import { SITE, YEAR, author, categories, category, media, posts, toplist, zamSlug, zamereni, type Author, type Post, type Review } from './data';
import { facts } from './shortcodes';
import { providers } from './facts';

export const ASSETS = '/wp-content/plugins/sbalit-customizace/assets/';
export const esc = (s: unknown) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
export const strip = (s: string) => s.replace(/<(script|style)[^>]*?>.*?<\/\1>/gs, '').replace(/<[^>]+>/g, '').trim();
export const num = (n: number | string) => Number(n).toFixed(1).replace('.', ',');
export const datum = (local: string) => { const [y, m, d] = local.slice(0, 10).split('-').map(Number); return `${d}. ${m}. ${y}`; };
export const plural = (n: number, one: string, few: string, many: string) => `${n} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`;
export function trimWords(s: string, n: number) {
	const w = strip(s).split(/[\n\r\t \u00a0]+/).filter(Boolean);
	return w.length > n ? w.slice(0, n).join(' ') + '…' : w.join(' ');
}
export const jsonld = (o: unknown) => `<script type="application/ld+json">${JSON.stringify(o).replace(/<\/(script)/gi, '<\\/$1')}</script>\n`;

const ICONS: Record<string, string> = {
	heart: '<path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 2.9 4.5 6.6 4.5c2.1 0 3.6 1.1 4.4 2.6.8-1.5 2.3-2.6 4.4-2.6 3.7 0 5.7 3.9 4.2 7.3C19.5 16.4 12 21 12 21z"/>',
	check: '<path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
	x: '<path d="M7 7l10 10M17 7L7 17" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
	arrow: '<path d="M5 12h13m-5-6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
	search: '<circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M16 16l4.5 4.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
	menu: '<path d="M4 7h16M4 12h16M4 17h10" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
	star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8z"/>',
	shield: '<path d="M12 3l7 3v5.5c0 4.6-3 8.2-7 9.5-4-1.3-7-4.9-7-9.5V6z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M8.8 12.2l2.2 2.2 4.2-4.4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
	clock: '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 7.5V12l3 2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
};
export const icon = (n: string) => `<svg class="sb-i sb-i--${n}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[n] ?? ''}</svg>`;

/* ---------- photos ---------- */
const P = photos as unknown as Record<string, [number, number]>;
export const photoSlot = (slug: string) => (slots as Record<string, string>)[slug] ?? '';
export const hasPhoto = (n: string) => n in P;
export const photoSrcset = (slot: string) => ['-sm', '-xs', ''].filter((s) => P[slot + s]).map((s) => [P[slot + s][0], `${ASSETS}img/${slot}${s}.webp ${P[slot + s][0]}w`] as const)
	.sort((a, b) => a[0] - b[0]).map((x) => x[1]).join(', ');
export function photo(slot: string, alt: string, cls = '', eager = false, sizes = '(max-width: 760px) 100vw, 560px') {
	if (!slot || !P[slot]) return '';
	return `<img class="${(cls + (eager ? ' skip-lazy' : '')).trim()}" src="${ASSETS}img/${slot}.webp" srcset="${photoSrcset(slot)}" sizes="${sizes}" width="${P[slot][0]}" height="${P[slot][1]}" alt="${esc(alt)}" ${eager ? 'fetchpriority="high" data-no-lazy="1" loading="eager"' : 'loading="lazy" decoding="async"'}>`;
}
export function sticker(name: string, alt = '', cls = 'sb-sticker') {
	const s = P['st-' + name];
	return s ? `<img class="${cls} skip-lazy" data-no-lazy="1" src="${ASSETS}img/st-${name}.webp" width="${s[0]}" height="${s[1]}" alt="${esc(alt)}" decoding="async">` : '';
}

/** Featured image in a WordPress size with the same srcset WordPress printed. */
export function thumb(id: number | undefined, size: string, a: { cls: string; loading: 'eager' | 'lazy'; sizes: string; high?: boolean; extra?: string }) {
	const m = id ? media[id] : undefined; if (!m) return '';
	const hit = m.sizes.find((s) => s[0] === size); const [src, w, h] = hit ? [hit[1], hit[2], hit[3]] : [m.url, m.w, m.h];
	const all: [string, number, number][] = [...m.sizes.map((s) => [s[1], s[2], s[3]] as [string, number, number]), [m.url, m.w, m.h]];
	const same = all.filter(([, sw, sh]) => (sw <= 2048) && matches(w, h, sw, sh)); const seen = new Map<number, string>();
	for (const [u, sw] of [...same.filter((x) => x[0] === src), ...same.filter((x) => x[0] !== src)]) if (!seen.has(sw)) seen.set(sw, `${u} ${sw}w`);
	const set = seen.size > 1 ? ` srcset="${[...seen.values()].join(', ')}"` : '';
	return `<img width="${w}" height="${h}" src="${src}" class="${a.cls} wp-post-image" alt="${esc(m.alt)}" loading="${a.loading}"${a.extra ?? ''} sizes="${set && a.loading === 'lazy' ? 'auto, ' : ''}${a.sizes}" decoding="async"${a.high ? ' fetchpriority="high"' : ''}${set} />`;
}
/** wp_image_matches_ratio(): same aspect ratio within one pixel. */
function matches(w: number, h: number, sw: number, sh: number) {
	const fit = (aw: number, ah: number, max: number) => { const r = max / aw; return [Math.max(1, Math.round(aw * r)), Math.max(1, Math.round(ah * r))]; };
	const [ew, eh] = w > sw ? fit(w, h, sw) : fit(sw, sh, w); const [tw, th] = w > sw ? [sw, sh] : [w, h];
	return Math.abs(ew - tw) <= 1 && Math.abs(eh - th) <= 1;
}
const logoUrl = (r: Review) => { const m = r.media ? media[r.media] : undefined; return m ? (m.sizes.find((s) => s[0] === 'medium')?.[1] ?? m.url) : ''; };
export { logoUrl };

/* ---------- small parts ---------- */
export const FOCUS: [string, string, string][] = [
	['Vážný vztah', '/zamereni/vazny-vztah/', 'vazny-vztah'], ['Flirt a nezávazně', '/zamereni/flirt-a-nezavazne/', 'flirt'],
	['Diskrétní seznámení', '/zamereni/diskretni-seznameni/', 'diskretni'], ['Luxusní seznámení', '/zamereni/luxusni-seznameni/', 'luxusni'],
	['Seznamky 30+', '/zamereni/seznamky-30/', 'seznamky-30'], ['Seznamky 50+', '/zamereni/seznamky-50/', 'seznamky-50'],
	['Seznamovací aplikace', '/seznamovaci-aplikace/', 'aplikace'],
];
export const logo = () => `<a class="sb-logo" href="/" aria-label="Sbalit.cz – úvodní stránka"><span class="sb-logo__mark">${icon('heart')}</span><span class="sb-logo__word">Sbalit<span>.cz</span></span></a>`;
export const ring = (rating: string, size = 'md') => !rating ? `<div class="sb-ring sb-ring--${size} sb-ring--none" style="--p:0" role="img" aria-label="Bez známky"><b>–</b><small>bez známky</small></div>` : `<div class="sb-ring sb-ring--${size}" style="--p:${Math.round(+rating * 100) / 10}" role="img" aria-label="Hodnocení ${num(rating)} z 10"><b>${num(rating)}</b><small>/10</small></div>`;
export const cta = (r: Review, place: string, label = '', cls = 'sb-btn') => `<a class="${cls}" href="${esc(r.goHref)}?src=${place}" target="_blank" rel="sponsored nofollow noopener">${esc(label || r.button)}${icon('arrow')}</a>`;
export const focusFilter = (current = '', cls = 'sb-filter') => `<ul class="${cls}">${FOCUS.map((f) => `<li><a href="${f[1]}"${f[1] === current ? ' aria-current="page"' : ''}>${sticker(f[2], '', 'sb-filter__st')}${esc(f[0])}</a></li>`).join('')}</ul>`;

export interface Ctx { src: string; list?: Review[] }
export function top(rs: Review[], o: { src: string; compact?: boolean }, ctx?: Ctx) {
	if (!rs.length) return '';
	if (ctx && !ctx.list?.length) ctx.list = rs;
	return `<ol class="sb-top${o.compact ? ' sb-top--compact' : ''}" start="1">` + rs.map((r, i) => {
		const rank = i + 1, win = rank === 1 && !o.compact, l = logoUrl(r), n = esc(r.title);
		return `<li class="sb-card${win ? ' is-winner' : ''}">${win ? `<span class="sb-card__ribbon">${sticker('vitez', '', 'sb-card__trophy')}Vítěz ${YEAR}</span>` : ''}<span class="sb-card__rank" aria-hidden="true">${rank}</span>`
			+ `<a class="sb-card__logo" href="${r.path}" tabindex="-1">${l ? `<img src="${l}" alt="${n} logo" width="160" height="160" loading="lazy" decoding="async">` : `<span>${esc([...r.title][0])}</span>`}</a>`
			+ `<div class="sb-card__main"><p class="sb-card__name"><a href="${r.path}">${n}</a></p>`
			+ (r.cats.length ? `<p class="sb-chips">${r.cats.slice(0, 2).map((c) => `<span class="sb-chip">${esc(zamereni.find((z) => z.slug === c)!.name)}</span>`).join('')}${providers[r.slug]?.terms === 'virtual' ? '<span class="sb-chip sb-chip--warn">Podmínky dovolují virtuální profily</span>' : ''}</p>` : '')
			+ `<p class="sb-card__desc">${esc(trimWords(r.desc, 22))}</p>`
			+ (r.pros.length && !o.compact ? `<ul class="sb-card__pros">${r.pros.slice(0, 3).map((p) => `<li>${icon('check')}${esc(p)}</li>`).join('')}</ul>` : '')
			+ `</div><div class="sb-card__side">${ring(r.rating, 'sm')}${r.price ? `<p class="sb-card__price">${esc(r.price)}</p>` : ''}${r.facts.length ? `<p class="sb-card__facts">${esc(r.facts[0])}</p>` : ''}`
			+ cta(r, `${o.src}-${rank}`) + `<a class="sb-card__more" href="${r.path}">Recenze ${n}</a></div></li>`;
	}).join('') + '</ol>';
}
export const reading = (min: number) => `${icon('clock')}${min} min čtení`;
export function postCard(p: Post, eager = false, first = false) {
	const c = category(p.cats[0]);
	const img = thumb(p.media, 'medium_large', { cls: 'sb-post__img', loading: eager ? 'eager' : 'lazy', sizes: '(max-width: 700px) 100vw, 360px', high: first });
	return `<article class="sb-post"><a class="sb-post__media" href="${p.path}" tabindex="-1" aria-hidden="true">${img || photo('blog', '', 'sb-post__img')}</a><div class="sb-post__body">`
		+ (c ? `<a class="sb-chip sb-chip--soft" href="/category/${c.slug}/">${esc(c.name)}</a>` : '')
		+ `<h3 class="sb-post__title"><a href="${p.path}">${esc(p.title)}</a></h3><p class="sb-post__excerpt">${esc(trimWords(p.excerpt, 20))}</p><p class="sb-post__meta">${reading(p.min)}</p></div></article>`;
}
export const avatar = (a: Author, size: number, alt: string, cls: string) => `<img alt="${alt}" src="${a.avatar}" srcset="${a.avatar} 2x" class="avatar avatar-${size} photo ${cls}" height="${size}" width="${size}" decoding="async"/>`;
export const authorBox = (a: Author = author()) => `<aside class="sb-author">${avatar(a, 72, a.name, 'sb-author__img')}<div><p class="sb-author__name">${a.name}</p><p class="sb-author__bio">${a.bio}</p><p class="sb-author__links"><a href="/jak-testujeme-seznamky/">Jak hodnotíme seznamky</a> · <a href="/o-nas/">O nás</a></p></div></aside>`;
export function ctaBand(src: string) {
	const r = toplist([], 1)[0]; if (!r) return '';
	return `<section class="sb-band"><div class="sb-wrap sb-band__in">${sticker('testujeme', '', 'sb-band__st')}<div><p class="sb-band__kicker">Nevíte, kde začít?</p><p class="sb-band__title">Naše jednička pro rok ${YEAR}: <span>${esc(r.title)}</span></p><p class="sb-band__text">${esc(trimWords(r.desc, 18))}</p></div><div class="sb-band__cta">${cta(r, src + '-band', '', 'sb-btn sb-btn--light')}<a class="sb-band__all" href="/#zebricek">Celý žebříček</a></div></div></section>`;
}
/** Links to the sister magazine eroka.cz; higher waves stay off. */
const PARTNER_WAVE = 1, PARTNER_REL = 'nofollow noopener';
export function partnerBox(slug: string) {
	const m = (partner as Record<string, { vlna: number; cile: { url: string; titulek: string; popis: string }[] }>)[slug];
	if (!m || m.vlna > PARTNER_WAVE) return '';
	return `<aside class="sb-partner" aria-label="Z magazínu Eroka.cz" data-partner="eroka"><p class="sb-partner__k"><span>Partnerský web · 18+</span></p><p class="sb-partner__h">Z magazínu Eroka.cz</p><ul class="sb-partner__l">${m.cile.map((c) => `<li><a class="sb-partner__a" href="${esc(c.url)}" target="_blank" rel="${PARTNER_REL}" data-partner-link="eroka"><span class="sb-partner__t">${esc(c.titulek)}</span><span class="sb-partner__d">${esc(c.popis)}</span><span class="sb-partner__go">Číst na Eroka.cz →</span></a></li>`).join('')}</ul></aside>`;
}
export function toc(html: string, min = 3) {
	const m = [...html.matchAll(/<h2[^>]*id="([^"]+)"[^>]*>(.*?)<\/h2>/gs)]; if (m.length < min) return '';
	return `<nav class="sb-toc" aria-label="Obsah"><p class="sb-toc__title">Obsah</p><ol>${m.map((h) => `<li><a href="#${h[1]}">${strip(h[2])}</a></li>`).join('')}</ol></nav>`;
}
export type Crumb = [string, string];
export function crumbs(c: Crumb[], root = 'Sbalit.cz') {
	const all: Crumb[] = [[root, '/'], ...c];
	return `<nav class="sb-crumbs" aria-label="Drobečková navigace"><ol>${all.map(([n, u]) => `<li>${u ? `<a href="${u}">${esc(n)}</a>` : `<span aria-current="page">${esc(n)}</span>`}</li>`).join('')}</ol></nav>`
		+ jsonld({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: all.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, ...(u ? { item: SITE + u } : {}) })) });
}
export function hero(a: { h1: string; lead?: string; badges?: string[]; photo?: string; kicker?: string; sticker?: string; crumbs: Crumb[]; root?: string }) {
	return `<section class="sb-hero${a.photo ? ' sb-hero--photo' : ''}"><div class="sb-wrap sb-hero__in"><div class="sb-hero__text">${crumbs(a.crumbs, a.root)}${a.kicker ? `<p class="sb-kicker">${a.kicker}</p>` : ''}<h1>${a.h1}</h1>${a.lead ? `<p class="sb-hero__lead">${a.lead}</p>` : ''}`
		+ (a.badges?.length ? `<ul class="sb-badges">${a.badges.map((b) => `<li>${icon('check')}${esc(b)}</li>`).join('')}</ul>` : '') + '</div>'
		+ (a.photo ? `<div class="sb-hero__media"><div class="sb-hero__blob">${a.photo}</div>${a.sticker ? sticker(a.sticker, '', 'sb-hero__sticker') : ''}</div>` : '') + '</div></section>';
}

/* ---------- article HTML: placeholders -> components ---------- */
export const fillCount = (s: string) => facts(s.replaceAll('[pocet]', String(toplist().length)));
export function content(html: string, ctx: Ctx) {
	return fillCount(html).replace(/\[toplist([^\]]*)\]/g, (_, a: string) => {
		const at = Object.fromEntries([...a.matchAll(/(\w+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
		return (at.title ? `<p class="sb-top__title"${at.id ? ` id="${esc(at.id)}"` : ''}>${esc(at.title)}</p>` : '') + top(toplist((at.cats ?? '').split(',').filter(Boolean).map(zamSlug), +(at.n ?? 50)), { src: ctx.src }, ctx);
	}).replace('[kalkulacka]', calculator);
}
function calculator() {
	const d = signs as { znameni: { slug: string; nazev: string; od: string; do: string }[]; pary: unknown };
	const opts = d.znameni.map((z) => `<option value="${z.slug}">${esc(`${z.nazev} (${z.od}–${z.do})`)}</option>`).join('');
	const f = (l: string, n: string, al: string) => `<label class="sb-zk__f"><span>${l}</span>\n<select name="${n}"><option value="">Vyberte znamení</option>${opts}</select>\n<input type="date" name="d${n}" aria-label="${al}" min="1920-01-01" max="2030-12-31">\n</label>`;
	return `<div class="sb-zk" id="sb-zk">\n<div class="sb-zk__row">\n${f('Vaše znamení', 'a', 'Nebo zadejte datum narození')}\n<span class="sb-zk__amp" aria-hidden="true">+</span>\n${f('Znamení partnera', 'b', 'Nebo zadejte datum narození partnera')}\n</div>\n<p class="sb-zk__hint">Neznáte znamení? Zadejte datum narození a vybereme ho za vás.</p>\n<div class="sb-zk__out" aria-live="polite"></div>\n<noscript><p>Kalkulačka potřebuje JavaScript. Kompatibilitu najdete i v tabulkách na stránkách jednotlivých znamení.</p></noscript>\n</div>\n<script type="application/json" id="sb-zk-data">${JSON.stringify({ z: d.znameni, p: d.pary, url: '/znameni/' }).replace(/</g, '\\u003C')}</script>\n<script>\n${calcScript}</script>`;
}
export { categories, posts };
