(function () {
	function run() {
		var root = document.getElementById('sb-zk'), D = JSON.parse(document.getElementById('sb-zk-data').textContent);
		if (!root || root.dataset.ready) return; root.dataset.ready = 1;
		var order = D.z.map(function (z) { return z.slug; }), by = {};
		D.z.forEach(function (z) { by[z.slug] = z; });
		// sign from a date: compare day-of-year against each sign's start ("21. 3.")
		function fromDate(v) {
			var m = /^\d{4}-(\d{2})-(\d{2})$/.exec(v || ''); if (!m) return '';
			var md = +m[1] * 100 + +m[2], hit = '';
			D.z.forEach(function (z) {
				var o = /(\d+)\.\s*(\d+)/.exec(z.od), s = +o[2] * 100 + +o[1];
				var t = /(\d+)\.\s*(\d+)/.exec(z.do), e = +t[2] * 100 + +t[1];
				if (s <= e ? (md >= s && md <= e) : (md >= s || md <= e)) hit = z.slug;
			});
			return hit;
		}
		function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
		function show() {
			var a = root.querySelector('[name=a]').value, b = root.querySelector('[name=b]').value, out = root.querySelector('.sb-zk__out');
			if (!a || !b) { out.innerHTML = ''; return; }
			var k = order.indexOf(a) <= order.indexOf(b) ? a + '|' + b : b + '|' + a, p = D.p[k];
			if (!p) { out.innerHTML = ''; return; }
			out.innerHTML = '<div class="sb-zk__res"><p class="sb-zk__score"><strong>' + p.skore + '</strong>/10</p>' +
				'<div class="sb-zk__bar"><i style="width:' + (p.skore * 10) + '%"></i></div>' +
				'<p class="sb-zk__t">' + esc(by[a].nazev) + ' a ' + esc(by[b].nazev) + ': ' + esc(p.titulek) + '</p>' +
				'<p>' + esc(p.text) + '</p><ul class="sb-zk__pm"><li><strong>Co funguje:</strong> ' + esc(p.plus) + '</li>' +
				'<li><strong>Na co pozor:</strong> ' + esc(p.pozor) + '</li></ul>' +
				'<p class="sb-zk__more">Více: <a href="' + D.url + a + '/">' + esc(by[a].nazev) + ' v lásce</a> · <a href="' + D.url + b + '/">' + esc(by[b].nazev) + ' v lásce</a></p></div>';
		}
		['a', 'b'].forEach(function (n) {
			root.querySelector('[name=' + n + ']').addEventListener('change', show);
			root.querySelector('[name=d' + n + ']').addEventListener('change', function () {
				var s = fromDate(this.value); if (s) { root.querySelector('[name=' + n + ']').value = s; show(); }
			});
		});
	}
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})();
