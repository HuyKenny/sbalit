/* Search results page: every word must match, title matches first, 12 results per page. */
(function () {
	var fold = function (s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); };
	var box = document.getElementById('sb-hledat'), par = new URLSearchParams(location.search), q = (par.get('s') || '').trim(), no = Math.max(1, parseInt(par.get('strana'), 10) || 1);
	var grid = box.querySelector('.sb-grid'), pager = box.querySelector('.sb-pager'), empty = box.querySelector('.sb-empty');
	document.getElementById('sb-s').value = q; if (!q) { empty.hidden = false; return; }
	document.querySelector('h1').textContent = 'Hledání: ' + q; document.title = q + ' - Sbalit.cz';
	fetch('/hledat/index.json').then(function (r) { if (!r.ok) throw r.status; return r.json(); }).then(function (all) {
		var words = fold(q).split(/[^a-z0-9]+/).filter(Boolean), phrase = words.join(' ');
		var hits = !words.length ? [] : all.map(function (e, i) {
			var inTitle = words.filter(function (w) { return e[0].indexOf(w) >= 0; }).length;
			var ok = words.every(function (w) { return e[0].indexOf(w) >= 0 || e[1].indexOf(w) >= 0; });
			return { s: ok ? 1 + inTitle * 2 + (e[0].indexOf(phrase) >= 0 ? 5 : 0) : 0, i: i, c: e[2] };
		}).filter(function (h) { return h.s; }).sort(function (a, b) { return b.s - a.s || a.i - b.i; });
		if (!hits.length) { empty.hidden = false; return; }
		var last = Math.ceil(hits.length / 12); no = Math.min(no, last);
		grid.innerHTML = hits.slice((no - 1) * 12, no * 12).map(function (h) { return h.c; }).join('');
		if (last < 2) return;
		var a = function (n, t, c) { return '<a class="' + (c || '') + 'page-numbers" href="/hledat/?s=' + encodeURIComponent(q) + (n > 1 ? '&amp;strana=' + n : '') + '">' + t + '</a>'; }, out = no > 1 ? [a(no - 1, '←', 'prev ')] : [], dots = false;
		for (var n = 1; n <= last; n++) {
			if (n === no) { out.push('<span aria-current="page" class="page-numbers current">' + n + '</span>'); dots = true; }
			else if (n === 1 || n === last || Math.abs(n - no) <= 1) { out.push(a(n, n)); dots = true; }
			else if (dots) { out.push('<span class="page-numbers dots">…</span>'); dots = false; }
		}
		if (no < last) out.push(a(no + 1, '→', 'next ')); pager.innerHTML = out.join('\n'); pager.hidden = false;
	}).catch(function () { empty.hidden = false; });
})();
