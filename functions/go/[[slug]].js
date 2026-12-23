// /go/<slug>?src=<place> – affiliate redirect. The only dynamic part of the site (see public/_routes.json).
// Offers live in src/data/go.json; when Functions are unavailable, public/_redirects sends people to the same offers without the sub-id.
import offers from '../../src/data/go.json';
import { target } from '../../src/lib/go.js';
export function onRequest({ request, params }) {
	const url = new URL(request.url), slug = [params.slug ?? ''].flat()[0].toLowerCase();
	return new Response(null, { status: 302, headers: { Location: target(offers[slug], url.searchParams.get('src')), 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store' } });
}
