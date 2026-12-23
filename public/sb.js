/* Sbalit.cz v2 – menu, sticky CTA on reviews. No dependencies. */
(function () {
	var burger = document.querySelector('.sb-burger');
	var nav = document.getElementById('sb-nav');
	if (burger && nav) {
		burger.addEventListener('click', function () {
			var open = nav.classList.toggle('is-open');
			burger.setAttribute('aria-expanded', open ? 'true' : 'false');
		});
		document.addEventListener('keydown', function (e) {
			if (e.key === 'Escape' && nav.classList.contains('is-open')) {
				nav.classList.remove('is-open');
				burger.setAttribute('aria-expanded', 'false');
				burger.focus();
			}
		});
	}

	var sticky = document.querySelector('[data-sb-sticky]');
	var anchor = document.getElementById('sb-hero-cta');
	if (sticky && anchor && 'IntersectionObserver' in window) {
		sticky.hidden = false;
		new IntersectionObserver(function (entries) {
			var e = entries[0];
			sticky.classList.toggle('is-on', !e.isIntersecting && e.boundingClientRect.top < 0);
		}).observe(anchor);
	}

	// Safety net for mobile card tables: copy column headers into data-label where the server did not.
	Array.prototype.forEach.call(document.querySelectorAll('.sb-prose table, .sbalit-tabulka'), function (t) {
		if (t.classList.contains('sb-matrix')) return; // matrix grids stay real tables
		t.classList.add('sbalit-tabulka');
		var head = t.querySelector('thead tr') || t.querySelector('tr');
		if (!head) return;
		var labels = Array.prototype.map.call(head.children, function (c) { return c.textContent.trim(); });
		Array.prototype.forEach.call(t.querySelectorAll('tbody tr'), function (tr) {
			Array.prototype.forEach.call(tr.children, function (c, i) {
				if (c.tagName === 'TD' && !c.hasAttribute('data-label') && labels[i]) c.setAttribute('data-label', labels[i]);
			});
		});
	});
})();
