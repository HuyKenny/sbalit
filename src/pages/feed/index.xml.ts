import { SITE, YEAR, author, category, iso, posts } from '../../lib/data';
import { content, esc } from '../../lib/render';
const rfc = (local: string) => new Date(iso(local)).toUTCString().replace('GMT', '+0000');
const cd = (s: string) => `<![CDATA[${s.replaceAll(']]>', ']]]]><![CDATA[>')}]]>`;
const abs = (h: string) => h.replace(/(href|src)="\/(?!\/)/g, `$1="${SITE}/`).replace(/srcset="([^"]+)"/g, (_, s: string) => `srcset="${s.replace(/(^|, )\//g, `$1${SITE}/`)}"`);
export const GET = () => {
	const list = posts.slice(0, 10), last = list.map((p) => p.modified).sort().at(-1)!;
	return new Response(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:sy="http://purl.org/rss/1.0/modules/syndication/">
<channel>
	<title>Sbalit.cz</title>
	<atom:link href="${SITE}/feed/" rel="self" type="application/rss+xml" />
	<link>${SITE}</link>
	<description>Srovnání nejlepších seznamek ${YEAR}</description>
	<lastBuildDate>${rfc(last)}</lastBuildDate>
	<language>cs</language>
	<sy:updatePeriod>hourly</sy:updatePeriod>
	<sy:updateFrequency>1</sy:updateFrequency>
	<image><url>${SITE}/wp-content/uploads/2026/06/sbalit-icon-32x32.png</url><title>Sbalit.cz</title><link>${SITE}</link><width>32</width><height>32</height></image>
${list.map((p) => `	<item>
		<title>${esc(p.title)}</title>
		<link>${SITE}${p.path}</link>
		<dc:creator>${cd(author(p.author).name)}</dc:creator>
		<pubDate>${rfc(p.date)}</pubDate>
${p.cats.map((c) => `		<category>${cd(category(c).name)}</category>`).join('\n')}
		<guid isPermaLink="false">${SITE}${p.path}</guid>
		<description>${cd(p.excerpt)}</description>
		<content:encoded>${cd(abs(content(p.html, { src: 'rss' })))}</content:encoded>
	</item>`).join('\n')}
</channel>
</rss>
`, { headers: { 'Content-Type': 'application/rss+xml; charset=UTF-8' } });
};
