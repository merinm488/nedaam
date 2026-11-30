# Department website expansion

## Sources and commands

The owner-operated local crawler now configures these seven additional sources:

| ID | Official website |
| --- | --- |
| `agriculture` | https://keralaagriculture.gov.in/ |
| `stdd` | https://stdd.kerala.gov.in/ |
| `kboc` | https://kbocwwboard.kerala.gov.in/kboc/ |
| `hpwc` | https://hpwc.kerala.gov.in/ |
| `lc` | https://lc.kerala.gov.in/ |
| `sha` | https://sha.kerala.gov.in/ |
| `health` | https://health.kerala.gov.in/ |

```sh
npm run crawl -- --source departments   # All seven, local collection only
npm run process -- --source departments # Reviewed imports + existing records
npm run build
npm run publish                         # Publish to the existing owned portal
```

Use an individual ID instead of `departments` for selective collection/processing. The default crawl/refresh includes all twelve configured sources. A failed source cannot erase previously collected records. An all-source failure cannot replace the last good snapshot.

## Coverage is explicitly partial

Each new source has a 300-page/state, 80-PDF, depth-six and 15-minute ceiling, with a minimum two-second per-site delay. Public same-host links are followed, including links in navigation and official language counterparts. All raw pages and downloaded files stay local. External domains, logins, private/citizen records, arbitrary queries, forms, scripts and write requests are excluded. This is not a claim to have read every page on all seven websites.

- **HPWC:** `robots.txt` returned HTTP 403. Collection fails closed; no schemes from that host are invented or imported from the initial homepage probe.
- **Health Department:** the robots request and homepage returned an HTML “Request Rejected” response. Collection fails closed; no WAF bypass, alternate host or speculative import.
- **Agriculture:** English/Malayalam scheme-directory pages and linked descriptions were collected. An unrelated malformed employee-notice URL eventually returned 403; the crawler stopped that source, including pending PDFs. Budget-only lists and “will update soon”/resource-only pages are recorded as review gaps rather than fabricated descriptions. Historical plan allocations do not establish current application windows.
- **STDD:** bilingual scheme pages, their named sub-schemes and supporting PDFs were collected. PDF limits, unreadable/scanned documents and unreviewed PDF-only material remain explicit gaps.
- **Construction workers board:** the full Welfare Schemes list is split at its 21 explicitly named benefit items. Snehasadanam is a separate support programme. Membership-only pages without readable content remain gaps. These pensions and marriage benefits are not confused with similarly named fisheries or Sevana benefits.
- **Labour Commissionerate:** the official Welfare list is historical and contains outdated amounts. Every imported description carries a warning that rates/application availability have not been verified. A later 403 stopped further collection and PDF downloads.
- **SHA:** normal detail routes often end before the article body. Their official `rel="alternate" type="application/json"` links expose public WordPress page representations. The crawler reads these exact public GET endpoints, checks published status, non-protected content, ID and same-host links, and retains the complete returned HTML. Public page enumeration requests only ID/title/link/status/protection metadata to stay within response bounds; it does not request users, private records or edit contexts. Empty PM-RAHAT and older empty Arogyakiranam pages are not fabricated into schemes.

Raw evidence, rejected/interrupted diagnostic runs and final run reports are in `artifacts/<source>/runs/`. The publication includes reviewed scheme text, provenance and bounded crawl metadata—not raw downloads, local review scripts or browser state.

## Identity and deduplication

`config/department-scheme-reviews.json` is the import authority. Each scheme has a stable ID, exact official page/section boundaries and a SHA-256 digest of its complete extracted text. Reviewed URLs are seeded on subsequent crawls. A content/layout change requires renewed review, rather than silently importing a guessed identity or replacing complete old text with a shortened description.

- Agriculture aliases, obsolete slugs, redirects and bilingual pages join one reviewed identity. Exact duplicate text is not appended twice.
- STDD sub-schemes use explicit source headings, not paragraph keywords. Whole-programme pages retain their component headings and full text.
- STDD’s LIFE Mission description is attached to **`lsg-life`**.
- LC’s agricultural-worker pension description is attached to **`pension-1`**, without changing Sevana FAQ criteria, documents or amount-history tables.
- LC’s historical RSBY/CHIS description is retained as clearly labelled predecessor context under **KASP**, not as another current insurance card. SHA explicitly describes their convergence into KASP.
- Generic names such as “Pension”, “Marriage Assistance” and “Housing” never trigger a fuzzy cross-board merge.

`additionalSources` retains complete supplementary records with separate official URLs, collection dates, hashes, language versions and review notes. The canonical ID remains bookmarkable; duplicate reference IDs are not separate catalogue cards. Selective source refreshes reconstruct these records for failure retention and replace only that source’s supplementary evidence.

## Full-text presentation

Cards may be summaries. Detail dialogs render every collected paragraph/list item/table-cell text from each reviewed part, in source order, with original headings. Neither processing nor presentation replaces the source body with a summary.

Unheaded prose stays under **What this scheme offers**. Eligibility is derived only from explicit source headings, never from a beneficiary keyword or page title. “Key Approaches of the Initiative” and “Key Services for Survivors” remain intact in the existing Kerala records. Separately collected pension FAQ criteria and genuine document lists continue to render separately. All previous primary records, IDs, rules, source dates and application reviews are preserved.

Only collected official language versions are asserted. Some English-labelled routes actually contain Malayalam. No new translations are invented; the interface uses its explicit original-language fallback. Different official language versions can have different levels of detail. Historical source text is not a verified current eligibility decision; rules stay incomplete and application windows unknown.

The catalogue publication limit is now 8 MB (up from the five-source 2 MB bound). Department records allow up to 100,000 characters per language so several complete descriptions/FAQs can be joined without shortening them. The existing adapters retain their 20,000-character collection bounds. Structured readings remain bounded to 2,000 blocks. Oversized imports are rejected, never silently truncated.

## Published result — generation 43

The live portal has **169 scheme/service records**, up from 72: **33 Agriculture, 32 STDD, 22 Construction Workers Board, 6 Labour and 4 SHA additions**. Three further official references are supplementary readings under canonical records. All 100 reviewed records passed the independent raw-evidence audit; all 72 previous primary records, including their published English translations, are unchanged.

| Source | Readable / attempted page states | Downloaded / attempted PDFs | New cards |
| --- | ---: | ---: | ---: |
| Agriculture | 172 / 189 | 0 / 0 (stopped after refusal) | 33 |
| STDD | 130 / 133 | 65 / 80 | 32 |
| Construction board | 12 / 15 | 0 / 0 | 22 |
| Labour | 32 / 37 | 0 / 0 (stopped after refusal) | 6 |
| SHA | 120 / 263 | 79 / 80 | 4 |
| HPWC / Health | blocked before traversal | not attempted | 0 |

STDD has nine downloaded PDFs needing OCR, twelve oversized PDFs and three document HTTP failures. SHA has one PDF timeout. Supporting PDFs remain local evidence; unreviewed PDF-only descriptions are not claimed as published scheme content.

The initial generation-42 transfer timeouts led to a generation-43 delivery fix: discovery omits verbose crawl diagnostics while retaining **every complete scheme record**. Its payload is 34.8% smaller; the full report remains available at `/api/refresh`. All 147 unit tests, the full local regression suite and every one of the 169 local/live dialogs pass in both languages on desktop/mobile. Live scheme records, reading assets and full audit data match the prepared release. See [publication evidence](DEPLOYMENT.md).

## Verification

- `npm test`: deterministic scope, robots, public JSON identity, full-text/headings, evidence tampering, review drift, deduplication and pension regression tests.
- `node scripts/audit-departments.mjs`: independently reads raw DOM/JSON evidence, verifies every reviewed part against the published-language text, confirms canonical identities and deep-compares all previous primary records.
- `NEDAAM_EXPECTED_SCHEMES=<count> node tests/content-snapshot-browser.mjs`: every real detail dialog in both languages at desktop/mobile widths, including supplementary full text, original headings and pension FAQ/document sections.
- `node tests/browser.mjs`: existing fixture-based UI/private-data regression suite.
- `npm run publish`: validates/deploys the existing owned host and deep-compares every live record with the prepared snapshot.

Final counts, source-run coverage and publication receipts are recorded in `artifacts/department-content-audit.json`, `artifacts/pension/published.json` and the release backup directory.
