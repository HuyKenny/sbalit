/** Adds the click position as a sub-id for the networks that support it. Unknown offer -> home page. */
export function target(offer, src) {
	if (!offer) return '/';
	const id = 'sb-' + ((src || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40) || 'direct'), u = new URL(offer);
	const key = u.hostname.endsWith('vlmai-5.com') ? 'aff_sub' : u.hostname.endsWith('go2cloud.org') ? 'source' : '';
	return key ? `${offer}${offer.includes('?') ? '&' : '?'}${key}=${id}` : offer;
}
