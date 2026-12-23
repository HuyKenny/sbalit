# sbalit.cz

Static site (Astro 7) on Cloudflare Pages. Comparison and reviews of Czech dating sites, blog about dating and relationships. Moved 1:1 from WordPress in December 2026.

| What | Where |
|---|---|
| Articles, pages, reviews | `src/data/{posts,pages,reviews}/<slug>.json` (HTML + SEO fields + dates) |
| Categories, focus pages, authors, images | `src/data/*.json` |
| Affiliate offers behind `/go/<slug>` | `src/data/go.json` (function `functions/go`, fallback in `_redirects`) |
| Redirects | `src/data/redirects.json` |
| Templates | `src/components`, `src/layouts/Base.astro`, render helpers `src/lib/render.ts` |
| Styles, scripts | `src/styles/sb.css`, `public/{sb,consent,hledat}.js` |

- Toplists, review counts, related articles, paging, sitemaps and RSS are computed at build time.
- Placeholders inside the article HTML: `[toplist cats="14,15" n="5" title="…"]`, `[pocet]`, `[kalkulacka]`.
- An article with a future `date` stays out of the build; the daily workflow publishes it when it is due.
- `modified` feeds the visible date, JSON-LD and sitemap `lastmod`. Change it only when the content really changed.
- Contact details of the cookie policy come from the secret `SBALIT_CONTACT` (JSON), never from the repo.

## Commands

```
npm run build                        # needs SBALIT_CONTACT in the environment
node scripts/serve.mjs 8765          # dist/ with redirects and /go/
node scripts/test-browser.cjs        # consent, GA4, menu, search, calculator, /go/
python3 scripts/check-parity.py      # against the WordPress snapshot (local backup only)
gh workflow run build.yml -f mode=quick   # fast deploy of a small fix
```

## Publishing texts

`python3 scripts/publish.py <batch.json>` writes articles, pages and reviews into `src/data/` (`--dry` only reports,
`--only <slug>` limits the batch, `--touch` updates the modified date). Items with `publish_at` in the future are left out
of the build until the daily run picks them up. Then commit and push; the push deploys.

## Removing a page

Delete the JSON in `src/data`, then either add a 301 to `src/data/redirects.json` (only to a page with the same topic) or add the path to `src/data/gone.json` (answers 410), and update `seed/live-urls.json`. Do not rely on a plain 404: Pages keeps deleted files in its cache for up to 7 days.

## Data o seznamkách (`src/data/providers.json`)

Ceny, podmínky a známky seznamek mají jediný zdroj: `providers.json` (URL zdroje + datum kontroly u každé služby).
Známky počítá `src/lib/facts.ts` podle bodů zveřejněných na `/jak-testujeme-seznamky/`; provize do výpočtu nevstupuje.
V textech se čísla nepíšou ručně, ale kódy z `src/lib/shortcodes.ts`:
`[znamka slug]`, `[cena slug]`, `[dilci slug]`, `[verdikt slug|pro koho]`, `[cenik slug]`, `[srovnani a,b,c]`, `[zdroje slug]`,
`[tabulka-vse]`, `[naklady]`, `[virtualni]`, `[obnova]`, `[zdroje_vse]`. Neznámý slug shodí build, nesoulad hlídá `check-dist.mjs`.
Kontrola cen jednou za čtvrt roku: oprav `providers.json`, `checked` a věty s částkou v recenzi. Neveřejný údaj nech prázdný, neodhaduj.

`/seznamky/` je od 23. 12. 2026 sloučená do úvodní stránky (301), žebříček je na `/#zebricek`.
Náhledové obrázky: `python3 scripts/og-images.py` (bez známek a cen, aby nezastaraly).
