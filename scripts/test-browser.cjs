// Behaviour test in a real browser. node scripts/test-browser.cjs [base]   (default: starts scripts/serve.mjs on :8771)
const { spawn } = require('child_process'), puppeteer = require('/home/kenny/ai/node_modules/puppeteer-core');
const base = process.argv[2] || 'http://localhost:8771', srv = process.argv[2] ? null : spawn('node', ['scripts/serve.mjs', '8771'], { stdio: 'ignore' });
let bad = 0; const T = (n, ok, x = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', n, ok ? '' : x); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
	await wait(srv ? 1200 : 0);
	const b = await puppeteer.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox', '--hide-scrollbars'] }), errs = [];
	const fresh = async (path, w = 390) => { const c = await b.createBrowserContext(), t = await c.newPage(); t.ga = []; await t.setViewport({ width: w, height: 900 }); t.on('pageerror', (e) => errs.push(path + ' ' + e.message)); await t.setRequestInterception(true); t.on('request', (q) => { if (/googletagmanager|google-analytics/.test(q.url())) { t.ga.push(q.url()); return q.abort(); } q.continue(); }); await t.goto(base + path, { waitUntil: 'load' }); await wait(300); return t; };
	const seen = (t, s) => t.$eval(s, (e) => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.display !== 'none' && c.visibility !== 'hidden' && +c.opacity > 0; });
	const ck = async (t) => Object.fromEntries((await t.cookies()).filter((c) => c.name.startsWith('cmplz_')).map((c) => [c.name.slice(6), c.value]));
	// consent
	let t = await fresh('/'); T('banner shown on first visit', await seen(t, '.cmplz-cookiebanner')); T('no GA before consent', !t.ga.length);
	await t.click('.cmplz-cookiebanner .cmplz-accept'); await wait(900); let c = await ck(t);
	T('accept: cookies', c.statistics === 'allow' && c.marketing === 'allow' && c['banner-status'] === 'dismissed' && c.policy_id === '16', JSON.stringify(c)); T('accept: GA loads once', t.ga.length === 1 && t.ga[0].includes('G-QL9ELN5PHX'), t.ga.join()); T('accept: banner hidden', !(await seen(t, '.cmplz-cookiebanner')));
	await t.goto(base + '/blog/', { waitUntil: 'load' }); await wait(500); T('next page: no banner, GA runs', !(await seen(t, '.cmplz-cookiebanner')) && t.ga.length === 2, t.ga.length);
	await t.goto(base + '/zasady-cookies/', { waitUntil: 'load' }); await wait(300); await t.evaluate(() => document.querySelector('.cmplz-manage-consent-container input.cmplz-statistics').click()); await wait(200); c = await ck(t); T('policy page: consent withdrawn', c.statistics === 'deny' && c.marketing === 'allow', JSON.stringify(c));
	const n = t.ga.length; await t.goto(base + '/', { waitUntil: 'load' }); await wait(400); T('after withdrawal: no GA', t.ga.length === n);
	t = await fresh('/'); await t.click('.cmplz-cookiebanner .cmplz-deny'); await wait(800); c = await ck(t); T('deny', c.statistics === 'deny' && c.marketing === 'deny' && !t.ga.length && !(await seen(t, '.cmplz-cookiebanner')), JSON.stringify(c));
	T('manage button visible after choice', await t.$eval('.cmplz-manage-consent', (e) => e.classList.contains('cmplz-show')));
	await t.evaluate(() => document.querySelector('.cmplz-manage-consent').click()); await wait(700); T('manage button reopens banner', await seen(t, '.cmplz-cookiebanner'));
	await t.click('.cmplz-view-preferences'); await wait(700); T('preferences open', await seen(t, '.cmplz-cookiebanner .cmplz-categories') && await seen(t, '.cmplz-save-preferences') && !(await seen(t, '.cmplz-view-preferences')));
	await t.evaluate(() => document.querySelector('.cmplz-cookiebanner input.cmplz-statistics').click()); await t.click('.cmplz-save-preferences'); await wait(700); c = await ck(t); T('save preferences', c.statistics === 'allow' && c.marketing === 'deny' && t.ga.length === 1, JSON.stringify(c));
	// menu
	t = await fresh('/seznamka/elitedate/'); T('mobile menu closed', !(await t.$eval('#sb-nav', (e) => e.classList.contains('is-open')))); await t.evaluate(() => document.querySelector('.cmplz-deny').click()); await wait(700); await t.click('.sb-burger'); T('mobile menu opens', await t.$eval('#sb-nav', (e) => e.classList.contains('is-open')) && await seen(t, '#sb-nav')); await t.keyboard.press('Escape'); T('Escape closes menu', !(await t.$eval('#sb-nav', (e) => e.classList.contains('is-open'))));
	await t.evaluate(() => window.scrollTo(0, 2500)); await wait(500); T('sticky CTA on review', await t.$eval('.sb-sticky', (e) => e.classList.contains('is-on')));
	// search
	t = await fresh('/blog/', 1440); await t.type('#sb-s', 'žárlivost'); await Promise.all([t.waitForNavigation(), t.keyboard.press('Enter')]); await t.waitForSelector('.sb-grid .sb-post', { timeout: 8000 }); T('search submits to /hledat/', /\/hledat\/\?s=/.test(t.url()), t.url()); T('search h1', (await t.$eval('h1', (e) => e.textContent)) === 'Hledání: žárlivost'); T('search ignores diacritics', await t.evaluate(async () => { const r = (s) => new Promise((ok) => { const f = document.createElement('iframe'); f.src = '/hledat/?s=' + s; f.onload = () => setTimeout(() => ok([...f.contentDocument.querySelectorAll('.sb-post__title a')].map((a) => a.pathname).join()), 1500); document.body.append(f); }); const [x, y] = [await r('zarlivost'), await r('%C5%BE%C3%A1rlivost')]; return x && x === y; }));
	t = await fresh('/hledat/?s=rande&strana=2'); await t.waitForSelector('.page-numbers.current'); T('search paging', (await t.$eval('.page-numbers.current', (e) => e.textContent)) === '2'); t = await fresh('/hledat/?s=xqzzz'); await wait(1200); T('search empty state', await seen(t, '.sb-empty')); t = await fresh('/hledat/?s=' + encodeURIComponent('<img src=x onerror=window.x=1>')); await wait(1200); T('search escapes input', !(await t.evaluate(() => window.x)));
	// calculator
	t = await fresh('/kompatibilita-znameni/'); await t.evaluate(() => { for (const [n, v] of [['a', 1], ['b', 5]]) { const s = document.querySelector(`#sb-zk select[name=${n}]`); s.selectedIndex = v; s.dispatchEvent(new Event('change', { bubbles: true })); } }); await wait(400); T('calculator', (await t.$eval('.sb-zk__out', (e) => e.textContent.trim().length)) > 40);
	// affiliate links
	const go = async (u) => { const r = await fetch(base + u, { redirect: 'manual' }); return [r.status, r.headers.get('location'), r.headers.get('x-robots-tag')]; }, offers = require('../src/data/go.json');
	let g = 0; for (const s of Object.keys(offers)) for (const q of ['', '?src=home-1']) { const [st, to, rb] = await go(`/go/${s}${q}`), id = q ? 'sb-home-1' : 'sb-direct', want = offers[s] + (/vlmai-5\.com/.test(offers[s]) ? '&aff_sub=' + id : /go2cloud\.org/.test(offers[s]) ? '&source=' + id : ''); if (st !== 302 || to !== want || !/noindex/.test(rb || '')) { g++; console.log('  ', s, q, st, to); } }
	T(`/go/ ${Object.keys(offers).length} offers with and without src`, !g); T('/go/ unknown', (await go('/go/neexistuje'))[1] === '/'); T('404 status', (await fetch(base + '/neexistuje-xyz/')).status === 404);
	T('no JS errors', !errs.length, errs.join(' | ')); await b.close(); srv?.kill(); console.log(bad ? `${bad} FAILED` : 'ALL OK'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); srv?.kill(); process.exit(1); });
