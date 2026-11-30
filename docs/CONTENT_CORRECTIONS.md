# Scheme language, description and collapsed-content correction

Published as **generation 44** at https://mer-nedaam.fazt.sh. The catalogue still has **169 schemes/services**, with stable IDs and unchanged original evidence, source dates, eligibility rules and application windows. Snapshot: `browser-bb2c6f7e-5c11-4310-8c1d-e98b6b00321b`; publication verified **2026-11-30T14:13:14.370Z**.

## English content

Added 34 full, exact-source-bound English translations in `config/extended-english-translations.json`: all 31 Suneethi entries, Agriculture's base-price and small/marginal farmer pension pages, and SHA's mixed-language Sruthitharangam page. Every original block is represented, retaining its ordering, heading/list kind and numeric terms. Existing English passages in mixed-language pages are retained. Original Malayalam, including contradictory source conditions and historical figures, is not silently corrected or removed.

All 169 records and their supplementary references now have English titles, summaries and full reading text. These additions are **AI-assisted translations**, not government-authored English or verified eligibility advice. There is no visitor-data translation or runtime translation service. Translation enrichment now also covers supplementary official references. Normal publication refuses missing/mixed-Malayalam English reading fields, so a future source change needs a fresh source-bound translation before deployment. Offline collection/build and explicit `--allow-older` rollback remain available.

## Authoritative descriptions, not clipped teasers

FIMS processing takes summaries from the actual **Description** field returned for the requested service, rather than its clipped listing card. Detail reading omits the listing introduction only when it is an exact duplicate of that Description or an ellipsis-terminated prefix completed by it. Unique introductions remain. Empty FIMS table fields no longer create empty sections. All original text, including listing teasers and blank field labels, remains in `sourceText` and hash-checked local HTML for auditing.

The reader never substitutes a short translated card summary for an available complete description. Non-pension unheaded source prose is labelled **Description**, not inferred to be benefits. Genuine pension FAQ criteria, document lists and amount history remain unchanged. Cards remain visually compact previews; full detail text is not line-clamped.

### Aquaculture example

The saved, identity-checked FIMS response for **Aquaculture Land Registration (2111)** describes registration of aquaculture land. The quoted sentence about rehabilitation within **50m of the High Tide Line** is the Description for **Punargaeham (1243)**. FIMS's listing wraps repeated `scheme_code` inputs in one form, so normal card submission can select the last service. The collector continues to submit only the discovered public code and reject any returned service-name mismatch. It must not assign another service's description to Aquaculture merely to reproduce that source-site navigation error.

## Collapsed sections and distinct schemes

The saved Suneethi criteria HTML contains **31 separate accordion schemes**, not only the first open panel. An independent raw-DOM audit verifies each complete panel against its own published record and anchor, including **`#collapseSixteen` / Safalam**. Their introductions and criteria remain separately attributable. English translations make all of those records searchable/readable in English.

Extraction reads the entire isolated DOM, not visible-only `innerText`. Closed panels, hidden tab panes and native `<details>` content are retained; `<summary>` now supplies a separate heading without concatenating it with its body. Regression fixtures cover 31 panels with only the first open, hidden nested tabs and closed details. Nested sections of a scheme remain within it; distinct top-level Suneethi panels remain separate records. This does not claim universal support for new JavaScript-only remote content, inaccessible pages or scanned PDFs; existing collection gaps remain explicit.

## Verification

- **156 unit tests** pass, including description identity, clipping/deduplication, complete-language preference, supplemental translation invalidation and collapsed-panel coverage.
- Full local UI regression suite passes.
- All **169 local and live dialogs** pass at **1440px and 390px**, in **English and Malayalam**. Checks include complete reading text, English script checks, actual FIMS Description text shown once, headings, official links, preserved pension sections and no horizontal overflow.
- `npm run validate`: zero warnings. Deployment retains the pre-existing large social-preview-image advisory.
- `node scripts/audit-content-corrections.mjs` independently verifies unchanged original evidence, block-by-block numeric/structure preservation for all 34 translations, every Suneethi panel and all 16 identity-matched FIMS descriptions.
- Publication deep-compared all live scheme records. Live `app.js`, `i18n.js` and `lib/source-content.js` match the staged files.

Evidence: `artifacts/content-fix-{tests,validation,browser,snapshot-browser,publication,live-browser}.log`, `artifacts/content-fix-audit.json`, `artifacts/content-fix-live-assets.json`, and `artifacts/pension/published.json`. FIMS was reprocessed from existing hash-checked evidence; no new government-page crawl or private-data migration was performed.
