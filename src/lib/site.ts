/** Contact details of the cookie policy live outside the public repo (env SBALIT_CONTACT, JSON). */
export function contact(html: string) {
	if (!html.includes('%%')) return html;
	const c = JSON.parse(process.env.SBALIT_CONTACT || '{}');
	return html.replace(/%%([A-Z]+)%%/g, (_, k: string) => { if (!c[k]) throw new Error(`SBALIT_CONTACT is missing "${k}"`); return c[k]; });
}
