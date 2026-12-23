// Every known URL against a running host.  node scripts/check-live.mjs https://sbalit.pages.dev
import { readFileSync } from 'node:fs';
import { target } from '../src/lib/go.js';
const base = process.argv[2] || 'https://sbalit.cz', J = (f) => JSON.parse(readFileSync(f, 'utf8')), known = J('seed/live-urls.json'), offers = J('src/data/go.json');
const UA = { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' }, bad = [];
const jobs = Object.entries(known).map(([p, v]) => async () => {
	const r = await fetch(base + p, { redirect: 'manual', headers: UA }), to = (r.headers.get('location') || '').replace(base, ''), body = r.status === 200 ? await r.text() : '';
	if (p.startsWith('/go/')) { const s = p.slice(4).replace(/\/$/, ''); if (r.status !== 302 || to !== target(offers[s], '') || !/noindex/.test(r.headers.get('x-robots-tag') || '')) bad.push(`${p} ${r.status} ${to}`); return; }
	if (r.status !== v[0] && !(v[0] === 301 && r.status === 308)) return bad.push(`${p} want ${v[0]} got ${r.status}`);
	if (v[1] && to !== v[1].replace('https://sbalit.cz', '')) bad.push(`${p} want ${v[1]} got ${to}`);
	if (body.includes('<html') && !/name="robots" content="[^"]*noindex/.test(body)) { const c = /rel="canonical" href="([^"]+)"/.exec(body)?.[1]; if (c !== 'https://sbalit.cz' + p) bad.push(`${p} canonical ${c}`); if (base === 'https://sbalit.cz' && r.headers.get('x-robots-tag')) bad.push(`${p} x-robots-tag ${r.headers.get('x-robots-tag')}`); }
});
const q = [...jobs]; await Promise.all(Array.from({ length: 8 }, async () => { for (let j; (j = q.shift());) await j().catch((e) => bad.push(String(e))); }));
const h = async (p) => { const r = await fetch(base + p, { headers: UA }); return [p, r.status, r.headers.get('content-type'), r.headers.get('cache-control'), r.headers.get('x-robots-tag')].join(' · '); };
for (const p of ['/', '/robots.txt', '/sitemap_index.xml', '/feed/', '/hledat/', '/sb.js', '/wp-content/uploads/2026/06/sbalit-icon-32x32.png']) console.log(await h(p));
console.log(`${jobs.length} URLs, ${bad.length} errors`); bad.slice(0, 20).forEach((x) => console.log(' ', x)); process.exit(bad.length ? 1 : 0);
