import { SITE } from '../lib/data';
import { lastmod, maps, xml } from '../lib/sitemaps';
export const GET = () => xml(`<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Object.entries(maps).map(([n, l]) => `	<sitemap>\n		<loc>${SITE}/${n}-sitemap.xml</loc>\n		<lastmod>${lastmod(l)}</lastmod>\n	</sitemap>`).join('\n')}
</sitemapindex>`);
