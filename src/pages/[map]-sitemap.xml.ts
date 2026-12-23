import { SITE } from '../lib/data';
import { maps, xml } from '../lib/sitemaps';
export const getStaticPaths = () => Object.keys(maps).map((map) => ({ params: { map } }));
export const GET = ({ params }: { params: { map: string } }) => xml(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${maps[params.map].map((i) => `	<url>\n		<loc>${SITE}${i.path}</loc>\n		<lastmod>${i.mod}</lastmod>${(i.img ?? []).map((u) => `\n		<image:image>\n			<image:loc>${u}</image:loc>\n		</image:image>`).join('')}\n	</url>`).join('\n')}
</urlset>`);
