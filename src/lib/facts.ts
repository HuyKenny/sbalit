// One source of truth for prices, terms and scores of the ranked dating services: src/data/providers.json.
// Scores are computed here and nowhere else. The rules are published at /jak-testujeme-seznamky/, commissions never enter.
import raw from '../data/providers.json';

export interface Provider {
	op: string; since?: number; terms: 'clean' | 'unknown' | 'virtual'; clause?: string;
	verify: 'id' | 'photo' | 'manual' | 'mail' | 'none'; verifyText: string;
	match: 'test' | 'swipe' | 'search'; apps: 'both' | 'ios' | 'android' | 'web'; cs: boolean;
	msg: 'free' | 'match' | 'limit' | 'part' | 'no' | 'unknown'; msgText: string;
	plans: [string, number, number][]; cost3: number | null; cost12: number | null; price: string; publicPrice: boolean; note: string;
	renew: 'no' | 'self' | 'written' | 'unknown'; renewText: string; cancel: string; delete: 'self' | 'written' | 'unknown'; termsCs: boolean;
	src: [string, string][]; checked: string; unrated?: boolean;
}
export const providers = raw as unknown as Record<string, Provider>;

export function score(p: Provider): number[] {
	const trust = (p.op ? 2 : 0) + { clean: 4, unknown: 2, virtual: 0 }[p.terms] + { id: 4, photo: 3, manual: 3, mail: 1, none: 0 }[p.verify];
	const features = { test: 4, swipe: 3, search: 2 }[p.match] + { both: 3, ios: 2, android: 2, web: 1 }[p.apps] + (p.cs ? 3 : 0);
	const c = p.cost3;
	const price = { free: 5, match: 4, limit: 3, part: 2, no: 0, unknown: 0 }[p.msg] + (p.publicPrice ? 2 : 0) + (c === null ? 0 : c <= 300 ? 3 : c <= 1000 ? 2 : c <= 2000 ? 1 : 0);
	const fair = { no: 5, self: 3, written: 1, unknown: 0 }[p.renew] + { self: 3, written: 1, unknown: 0 }[p.delete] + (p.termsCs ? 2 : 0);
	return [trust, features, price, fair];
}
export const total = (s: number[]) => s.reduce((a, b) => a + b, 0) / s.length;
/** 8.75 -> "8.8"; plain toFixed() would round some halves down. */
export const round1 = (x: number) => (Math.round(x * 10 + 1e-9) / 10).toFixed(1);
