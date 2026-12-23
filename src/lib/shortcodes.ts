// Placeholders in article HTML that print prices, terms and scores from providers.json, so a text can never disagree with the data.
import { providers, score, type Provider } from './facts';
import { reviews, toplist, type Review } from './data';
import { esc, icon, num } from './render';

const kc = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + '\u00a0Kč';
const day = (d: string) => d.split('-').reverse().map(Number).join('.\u00a0');
const rev = (s: string) => { const r = reviews.find((x) => x.slug === s); if (!r || !providers[s]) throw new Error(`shortcode: unknown service "${s}"`); return r; };
const link = (r: Review) => `<strong><a href="${r.path}">${esc(r.title)}</a></strong>`;
const mark = (r: Review) => r.rating ? `${num(r.rating)}/10` : 'bez známky';
const badge = (r: Review) => `<span class="sb-rate">${r.rating ? icon('star') + num(r.rating) : 'bez známky'}</span>`;
const MSG = { free: 'Ano', match: 'Po shodě', limit: 'Omezeně', part: 'Zčásti', no: 'Ne', unknown: 'Neuvádí' };
const msg = (p: Provider) => `${MSG[p.msg]}${p.msgText ? `<br><small>${esc(p.msgText)}</small>` : ''}`;
const RENEW = { no: 'Ne', self: 'Ano', written: 'Ano, výpověď písemně', unknown: 'Neověřeno' };

export function table(head: string[], rows: string[][], cls = '') {
	return `<div class="sbalit-tabulka-wrap${cls ? ' sbalit-tabulka-wrap--wide" tabindex="0" role="region" aria-label="Tabulka: ' + head[0] + ', ' + head[1].toLowerCase() + ' a další údaje' : ''}"><table class="sbalit-tabulka${cls}"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td data-label="${head[i]}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
const sources = (p: Provider) => p.src.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="nofollow noopener">${esc(n)}</a>`).join(', ');
const ranked = () => toplist();
const span = (p: Provider) => {
	const m = p.plans.filter((x) => x[2] >= 1); if (!m.length) return p.plans.length ? `od ${kc(Math.min(...p.plans.map((x) => x[1])))}` : p.msg === 'free' && !p.publicPrice ? 'VIP až po přihlášení' : p.publicPrice ? 'zdarma' : 'až po registraci';
	const f = (x: [string, number, number]) => `${kc(x[1])} / ${x[2]}\u00a0měs.`, a = m[0], b = m[m.length - 1];
	return a === b ? f(a) : `${f(a)}<br>${f(b)}`;
};

const CODES: Record<string, (arg: string) => string> = {
	znamka: (s) => mark(rev(s)),
	cena: (s) => esc(rev(s).price),
	dilci: (s) => { const [a, b, c, d] = score(providers[s]).map(num); return `důvěryhodnost ${a}, funkce ${b}, cena ${c} a férovost podmínek ${d}`; },
	verdikt: (a) => { const [s, who] = a.split('|'), r = rev(s), p = providers[s]; return `<div class="sbalit-verdikt">${[['Hodnocení', badge(r)], ['Cena', esc(r.price)], ['Pro koho', esc(who)], ['Psaní zdarma', MSG[p.msg]]].map(([k, v]) => `<div class="sbalit-verdikt-item"><strong>${k}</strong><span>${v}</span></div>`).join('')}</div>`; },
	cenik: (s) => {
		const p = providers[s], rows = p.plans.map(([n, c, m]) => [esc(n), kc(c), m > 1 ? `${kc(Math.round(c / m))} měsíčně` : '']), per = rows.some((r) => r[2]);
		return (rows.length ? table(per ? ['Varianta', 'Cena', 'V přepočtu'] : ['Varianta', 'Cena'], rows.map((r) => per ? [r[0], r[1], r[2] || '–'] : r.slice(0, 2))) : '')
			+ `<p>${esc(p.note)}</p><p><strong>Obnovuje se platba sama?</strong> ${esc(p.renewText[0].toUpperCase() + p.renewText.slice(1))}. ${esc(p.cancel)}</p>` + CODES.zdroje(s);
	},
	zdroje: (s) => { const p = providers[s]; return `<p class="sb-src"><small>Údaje jsme zkontrolovali ${day(p.checked)}.${p.src.length ? ` Zdroje: ${sources(p)}.` : ''}</small></p>`; },
	srovnani: (a) => table(['Seznamka', 'Hodnocení', 'Cena', 'Psaní zdarma', 'Obnovuje se sama'], a.split(',').map((s) => { const r = rev(s.trim()), p = providers[r.slug]; return [link(r), badge(r), esc(r.price), msg(p), RENEW[p.renew]]; })),
	'tabulka-vse': () => table(['Seznamka', 'Hodnocení', 'Cena od – do', 'Psaní zdarma', 'Obnovuje se sama', 'Ověření profilů', 'Kontrola'], ranked().map((r) => { const p = providers[r.slug]; return [link(r), badge(r), span(p), msg(p), RENEW[p.renew], esc(p.verifyText), day(p.checked)]; }), ' sbalit-tabulka--wide'),
	naklady: () => table(['Seznamka', 'Za 3 měsíce', 'Za rok', 'Co platíte'], ranked().filter((r) => { const p = providers[r.slug]; return p.cost12 !== null && p.cost12 > 0; }).sort((a, b) => providers[a.slug].cost12! - providers[b.slug].cost12! || providers[a.slug].cost3! - providers[b.slug].cost3!).map((r) => { const p = providers[r.slug]; return [link(r), kc(p.cost3!), kc(p.cost12!), PAY[r.slug] ?? 'plná verze']; }), ' sbalit-tabulka--wide sbalit-tabulka--cost'),
	virtualni: () => `<ul>${ranked().filter((r) => providers[r.slug].terms === 'virtual').map((r) => `<li>${link(r)}: ${esc(providers[r.slug].clause!)}</li>`).join('')}</ul>`,
	obnova: () => `<ul>${ranked().filter((r) => ['self', 'written'].includes(providers[r.slug].renew) && !/^Předplatné vypnete v nastavení předplatných/.test(providers[r.slug].cancel)).map((r) => `<li>${link(r)}: ${esc(providers[r.slug].cancel)}</li>`).join('')}</ul>`,
	zdroje_vse: () => `<ul class="sb-srcs">${ranked().filter((r) => providers[r.slug].src.length).map((r) => `<li><strong>${esc(r.title)}</strong> (${day(providers[r.slug].checked)}): ${sources(providers[r.slug])}</li>`).join('')}</ul>`,
};
const PAY: Record<string, string> = {
	'seznamka-stesti': 'NAPLNO na 6 měsíců, resp. na rok', yellobar: 'jednorázový poplatek', boo: 'Infinity na 3 a 12 měsíců', jiskreni: 'VIP na 3 a 12 měsíců', elitedate: 'prémium na 3 a 12 měsíců',
	feeld: 'Majestic na 90 dní a na rok', flirtkontakt: 'předplatné kartou na 3 a 12 měsíců', badoo: 'měsíční Premium opakovaně', be2: 'Premium na 3 měsíce, rok jako 2× 6 měsíců', bumble: 'měsíční Premium opakovaně',
};
export const facts = (html: string) => html.replace(/(?:<p>)?\[(verdikt|cenik|srovnani|tabulka-vse|naklady|virtualni|obnova|zdroje_vse|zdroje)(?: ([^\]]+))?\](?:<\/p>)?/g, (_, c: string, a = '') => CODES[c](a)).replace(/\[(znamka|cena|dilci) ([^\]]+)\]/g, (_, c: string, a: string) => CODES[c](a));
