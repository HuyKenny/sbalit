// 410 for the pages listed in src/data/gone.json (the only paths public/_routes.json sends here besides /go/*).
import gone from '../src/data/gone.json';
export async function onRequest({ request, env, next }) {
	const url = new URL(request.url), path = url.pathname.replace(/\/?$/, '/');
	if (!gone.includes(path)) return next();
	const page = await env.ASSETS.fetch(new URL('/odstranena-stranka-410/', url));
	return new Response(page.body, { status: 410, headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex', 'Cache-Control': 'no-store' } });
}
