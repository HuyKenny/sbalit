/* Sbalit.cz – cookie consent (replaces the Complianz plugin, keeps its cookies, so earlier choices stay valid). GA4 loads only after consent. */
(function () {
	var GA = 'G-QL9ELN5PHX', POLICY = '16', CATS = ['functional', 'preferences', 'statistics', 'marketing'];
	var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
	function get(n) { var m = document.cookie.match('(?:^|; )cmplz_' + n + '=([^;]*)'); return m ? m[1] : ''; }
	function set(n, v) { document.cookie = 'cmplz_' + n + '=' + v + ';path=/;max-age=31536000;SameSite=Lax' + (location.protocol === 'https:' ? ';secure' : ''); }
	if (get('policy_id') && +get('policy_id') < +POLICY) { CATS.forEach(function (c) { set(c, 'deny'); }); set('banner-status', 'show'); }
	var banner = $('.cmplz-cookiebanner'), manage = $('.cmplz-manage-consent'), page = $('.cmplz-manage-consent-container'), body = document.body, loaded = false;
	window.dataLayer = window.dataLayer || []; window.gtag = function () { window.dataLayer.push(arguments); };
	function ga() {
		if (loaded || get('statistics') !== 'allow') return; loaded = true;
		window.gtag('js', new Date()); window.gtag('config', GA, {});
		var s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA; document.head.appendChild(s);
	}
	function dropGa() {
		window['ga-disable-' + GA] = get('statistics') !== 'allow';
		if (get('statistics') === 'allow') return;
		document.cookie.split('; ').forEach(function (c) { var n = c.split('=')[0]; if (/^_ga/.test(n)) ['', ';domain=.' + location.hostname.replace(/^www\./, '')].forEach(function (d) { document.cookie = n + '=;path=/;max-age=0' + d; }); });
	}
	function sync() {
		CATS.forEach(function (c) { var on = c === 'functional' || get(c) === 'allow'; $$('input.cmplz-' + c).forEach(function (i) { i.checked = on; if (c === 'functional') i.disabled = true; }); body.classList.toggle('cmplz-' + c, on); });
	}
	/* embeds (YouTube) stay blocked behind a placeholder until marketing consent */
	function embeds() {
		var on = get('marketing') === 'allow';
		$$('iframe[data-src-cmplz]').forEach(function (f) {
			var box = f.parentElement, note = $('.cmplz-blocked-content-notice', box);
			if (on) { if (f.getAttribute('src') !== f.dataset.srcCmplz) f.src = f.dataset.srcCmplz; box.classList.remove('cmplz-blocked-content-container'); box.style.backgroundImage = ''; if (note) note.remove(); return; }
			if (f.getAttribute('src') !== 'about:blank') f.src = 'about:blank';
			box.classList.add('cmplz-blocked-content-container'); box.style.backgroundImage = 'url(' + f.dataset.placeholderImage + ')';
			if (note) return;
			note = document.createElement('button'); note.type = 'button'; note.className = 'cmplz-blocked-content-notice'; note.textContent = 'Klepnutím přijměte marketingové soubory cookie a povolte tento obsah';
			note.addEventListener('click', function () { save(function (c) { return c === 'marketing' || get(c) === 'allow'; }); show(false); }); box.appendChild(note);
		});
	}
	function show(open) {
		if (!banner) return;
		banner.classList.remove('cmplz-hidden'); banner.classList.toggle('cmplz-show', open); banner.classList.toggle('cmplz-dismissed', !open);
		if (manage) { manage.classList.remove('cmplz-hidden'); manage.classList.toggle('cmplz-show', !open); manage.classList.toggle('cmplz-dismissed', open); }
	}
	function save(want) {
		CATS.forEach(function (c) { set(c, c === 'functional' || want(c) ? 'allow' : 'deny'); });
		set('policy_id', POLICY); set('banner-status', 'dismissed'); sync(); dropGa(); ga(); embeds();
	}
	function prefs(open) {
		if (!banner) return;
		banner.classList.toggle('cmplz-categories-visible', open); $('.cmplz-categories', banner).classList.toggle('cmplz-fade-in', open);
		$('.cmplz-view-preferences', banner).style.display = open ? 'none' : 'block'; $('.cmplz-save-preferences', banner).style.display = open ? 'block' : 'none';
	}
	document.addEventListener('click', function (e) {
		var t = e.target.closest ? e.target : e.target.parentNode, tg = t.closest('.cmplz-category-toggle');
		if (tg) { var o = tg.getAttribute('aria-expanded') !== 'true'; tg.setAttribute('aria-expanded', String(o)); $('.cmplz-description', tg.closest('.cmplz-category')).hidden = !o; return; }
		if (t.closest('.cmplz-manage-consent')) { show(true); return; }
		if (!banner || !banner.contains(t)) return;
		if (t.closest('.cmplz-accept')) { save(function () { return true; }); show(false); }
		else if (t.closest('.cmplz-deny') || t.closest('.cmplz-close')) { save(function () { return false; }); show(false); }
		else if (t.closest('.cmplz-view-preferences')) prefs(true);
		else if (t.closest('.cmplz-save-preferences')) { save(function (c) { return $('input.cmplz-' + c, banner).checked; }); prefs(false); show(false); }
	});
	document.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('cmplz-close')) { e.preventDefault(); e.target.click(); } });
	if (page) page.addEventListener('change', function () { save(function (c) { return $('input.cmplz-' + c, page).checked; }); });
	// cookie policy page: undo the e-mail obfuscation
	$$('.cmplz-obfuscate').forEach(function (o) { $$('span', o).forEach(function (s) { s.remove(); }); });
	if (page) { page.style.display = 'block'; var nojs = document.getElementById('cmplz-manage-consent-container-nojavascript'); if (nojs) nojs.style.display = 'none'; }
	body.classList.add('cmplz-eu', 'cmplz-optin'); sync(); ga(); embeds(); show(get('banner-status') !== 'dismissed');
})();
