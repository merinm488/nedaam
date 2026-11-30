# Owner-run local browser refresh

## The agreed workflow

1. The owner runs `npm run crawl` on their computer.
2. Playwright launches headless Chromium with a fresh, unauthenticated context. Both browser navigation and API requests use the installed Chromium's actual native User-Agent (including HeadlessChrome), recorded in `crawl.json` along with the crawler identity. It checks robots.txt, visits scoped public pages on each of the five configured portals, executes permitted source scripts and records rendered evidence.
3. Relevant text, sections, tables, links and source metadata are saved locally in `crawl.json`, alongside raw HTML/PDF files.
4. `npm run process` runs offline. It checks evidence hashes, extracts/deduplicates scheme records, associates criteria and public detail controls, extracts PDF text, records gaps and validates the catalogue.
5. `npm run publish` builds the clean snapshot with exact-source-matching cached English translations, deploys it plus the app to the existing Holm app/host, and verifies every complete live scheme record, including translations. Original source dates and evidence are unchanged; there is no runtime translator. See [translation handling](TRANSLATION.md).

`npm run refresh` performs these three stages in order. There is no schedule. The computer needs to stay on for collection/publication, but not for the website to keep serving its latest snapshot.

## Why no Holm network permission is needed

All government requests originate from the local crawler. Publishing uses your existing authorized deployment connection to `zyt-space`. Holm reads the deployed private `api/catalogue.json` through `env.holm.private.readJSON` and returns it from `GET /api/catalogue`.

This deliberately uses deployment rather than reopening an importer: there is no new public write endpoint, upload secret or admin token. Source networking is absent from the deployed API bundle, and `holm.json` no longer declares `net.hosts`.

- `GET /api/refresh` now reports the published collection's provenance/status.
- Writes to `/api/refresh` return **410 OWNER_LOCAL_REFRESH_ONLY**.
- `/api/import` remains retired with **410 EXTERNAL_IMPORT_DISABLED**.
- Visitors see the catalogue date, not a crawl button; detailed collection evidence stays in catalogue metadata and local audit files.
- Ordinary browser reload reads the latest published snapshot; it does not collect source data.

## Suneethi and FIMS sources

Use `--source suneethi` or `--source fims` with crawl/process to refresh the public services independently. The first collection adds 31 Suneethi and 16 FIMS records, for 72 total. Complete scheme-page text is displayed without inferred eligibility; original-language fallback and PDF/OCR gaps remain explicit. FIMS uses a narrowly allowlisted read-only scheme-detail POST, not a login or application submission. See [coverage, identity mappings, the Suneethi robots soft-missing response and verification](SUNEETHI_FIMS_SOURCES.md).

## Kerala Government portal source

The third source is **https://kerala.gov.in/**. Use `--source kerala` with crawl/process for a selective update, or omit it to refresh all configured sources. The adapter reads bounded public Initiatives/News listings and bilingual article pages. Only current schemes with exact-source-bound reviews in `config/kerala-scheme-reviews.json` are admitted; general news, expired campaigns and unreviewed announcements are not automatically imported.

The initial import adds 11 records, for 25 across three sources. Official English/Malayalam text, pilot limitations and collected criteria are preserved. Ongoing scheme status is separate from open applications; only the Folklore Academy stipend notice supports an open window, ending 10 December 2026. See [the complete scope, scheme list and review procedure](KERALA_SOURCE.md).

## LSG Kerala source and selective refresh

The second source is **https://lsgkerala.gov.in/en/schemes**, with `/ml/schemes` also seeded. `npm run crawl` visits all configured sources in separate unauthenticated browser contexts and evidence directories. `npm run process` combines successful results by source ID, preserving existing scheme IDs, notes/bookmark references and the other source’s collection dates. No frontend files or runtime networking were changed.

To collect just the new source without recrawling pensions:

```sh
npm run crawl -- --source lsg
npm run process -- --source lsg
npm run build
# npm run publish  # Separate, explicit publication
```

Use `--source pension` for the original portal. A source failure is recorded independently; if another source succeeded, processing retains the failed source’s old records/dates with an error status and changed verification flags. If no selected source can be processed, or evidence is invalid/tampered, the last good combined snapshot is not replaced.

The LSG adapter only follows `/en/schemes`, `/ml/schemes` and their single-segment detail slugs, plus directly linked PDFs under `/system/files/`, `/public_files/` and `/sites/default/files/` on **lsgkerala.gov.in**. It does not crawl linked external scheme portals. All forms, XHR, login/search and citizen records are excluded. Robots rules, two-second minimum pacing, public DNS checks, TLS verification and bounded browser requests apply separately to each host. LSG limits are 40 HTML attempts, 20 PDFs, depth 3 and 15 minutes.

Extraction reads only the Drupal article body, not navigation/footer links. English/Malayalam records join by the URL slug rather than their translated titles. Content language is determined from the actual text: an English URL containing Malayalam is not treated as an English translation. At build/publication time, exact-source-bound prepared translations fill missing English descriptions while preserving collected English titles and Malayalam originals; see [translation handling](TRANSLATION.md). Only explicitly headed eligibility/checklist sections populate those fields. Unlinked listing entries, missing languages and missing criteria are reported for review, never filled with guessed requirements. Application status and machine-verifiable eligibility remain unknown/unverified; historical descriptions are not evidence of a currently open scheme.

The first LSG run (`browser-e5a2f9f5-0e71-454f-b340-f3acc47ee7f6`) collected 20 pages and 9 scheme records. The combined snapshot contains 14 records and was deployed as generation 28, verified on 2026-11-30 at 06:00:08 UTC. Existing pension records were preserved exactly.

## Pension source scope (unchanged)

Start URL: https://welfarepension.lsgkerala.gov.in/index.aspx

Both language homepages and scheme overviews are explicit seeds in `config/sources.json`, so an absent or script-only language switch cannot hide the English scheme page. Known English/Malayalam FAQ counterparts retain the same `pentypeid`. The observed English home is `/index_en.aspx`, not `/indexEng.aspx`. These requests still obey robots.txt, pacing, scope and page limits.

The explicit public-page families are in `scripts/crawler/policy.mjs`; numeric bounds are in `config/sources.json`. Scheme/criteria pages, forms, government orders, public news, policy and contact/about pages may be followed when discovered. PDFs on the same host may be downloaded when linked. Other hosts are not crawled.

The browser blocks arbitrary POST, XHR, subframes, popups, WebSockets and service workers. Its only POST exception (including UpdatePanel XHR) is a discovered, exact public FAQ GridView amount/criteria/attachment control: the URL, control ID, event target and empty event argument must match the read-only adapter. Login, citizen searches and transactional/report pages are excluded. No user profile, saved note, account cookie or credential is forwarded to the government portal.

HTML navigation/PDF requests are spaced by at least two seconds, or the longer robots crawl-delay. Both NedaamBot-specific and HeadlessChrome-specific robots rules are respected. The native browser identity is used as-is: no UA version spoofing, stealth plugin, logged-in browser profile or TLS exception. Robots refusal, maintenance, CAPTCHA/access refusal and TLS failures are not bypassed. Main-document redirects are checked again by the browser request policy; API-request redirects (robots/PDF) are not followed automatically.

The run has a 15-minute lifetime, up to 60 HTML/page-state attempts, 40 PDFs, depth 5, bounded response sizes and bounded extracted text. The report lists exclusions, limits and unsupported navigation. **These bounds and adapters mean that a run is not a guarantee that every relevant page or detail has been read.** Increase coverage only after inspecting the reported omissions and extending/tests of the source adapter.

PDF text extraction uses pinned pypdf 6.1.3 locally. A scanned, encrypted, oversized or unparseable PDF remains a reported gap. OCR and full legal/eligibility interpretation are not implemented. Known English translations are prepared ahead of publication. Provenance remains in catalogue metadata, while cards and summaries have no AI labels. No runtime translation backend is enabled; new/changed text without a matching translation is explicitly left in its original language.

## Data preservation

Every source attempt gets a separate run directory. An all-source failure never overwrites `artifacts/pension/catalogue.json`; a partially successful multi-source update retains the failed source’s old data and reports its error. Offline processing refuses missing/tampered evidence and zero extracted schemes. It retains previously known missing schemes with their old timestamps and a changed flag. For schemes that are present, it merges the two languages by pension ID, preserves previously collected language text/details when a partial crawl misses them, and keeps their original evidence dates. Missing/retained scheme and criteria languages are reported as coverage gaps, not silently marked complete. Invalid processing does not replace the last good snapshot.

Publication refuses empty/uncollected data, older snapshots and dropping existing live scheme IDs. No deployment happens after these failures. If deployment itself fails, Holm's prior revision remains serving. If verification fails after deployment, the command reports failure rather than claiming success; inspect the actual live run ID before retrying.

Partial collection may be published if it contains valid scheme evidence; omissions are visible. This is not a claim of complete extraction. The source timestamp is the collection time, while `published.json` records when publication was verified.

Private member bookmarks/notes and legacy shared data are never cleared by the crawl or deployment. Existing bookmarked records still resolve from the new file catalogue or the previous shared collections.

## Files and rollback

```text
artifacts/<source-id>/runs/<run-id>/   # source-id: pension, lsg, kerala, suneethi or fims
  raw/*.html, raw/*.pdf
  crawl.json
  processed.json
  catalogue.json                      # This source only
artifacts/<source-id>/latest-crawl.json
artifacts/pension/catalogue.json       # Combined snapshot; existing path retained
artifacts/pension/previous-catalogue.json
artifacts/pension/published.json
artifacts/releases/<release>/
  previous-live-catalogue.json
  deploy/
```

These are ignored by Git and excluded from the website except for the clean publication JSON. Back them up locally; there is no automatic raw-evidence deletion policy yet.

For an intentional data rollback, inspect an earlier processed catalogue, then run:

```sh
NEDAAM_CATALOGUE=/absolute/path/to/earlier/catalogue.json npm run publish -- --allow-older
```

Only validated owner-local snapshots qualify. This uses the current application code; an archived `deploy/` directory also preserves the complete built release for an explicitly reviewed full rollback.

## Current live acceptance status

Generation **41**, verified **2026-11-30T12:45:32.098Z**, serves **72 schemes/services across five sources** with snapshot `browser-03c2dba2-4937-44bb-9d9e-0f1b2d53adcc`. All 25 previous records are unchanged. All 140 unit tests, the full local browser suite and full-text local/live desktop/mobile checks pass. The independent raw-DOM audit verifies all 47 new records and retained old records; publication deep-compared every live scheme. See [source limitations](SUNEETHI_FIMS_SOURCES.md) and [live verification evidence](DEPLOYMENT.md).

### Previous full-text acceptance

Generation **40**, verified **2026-11-30T12:22:59.634Z**, serves **25 schemes from three sources** with snapshot `browser-4caf623c-c336-4390-b2c2-484f5e0894c0`. Details display complete collected text and source headings, without inferred or duplicated eligibility sections. Cards and dialogs display only the short Kerala State/Central labels for known types; unknown types and classification explanations are hidden. Source text, dates, rules, IDs and windows are unchanged; no new crawl was run. The seven application sections, genuine pension FAQ criteria/documents and private actions remain. All 127 unit tests, the full local browser suite and live full-text checks of all 25 dialogs in both languages on desktop/mobile pass. Deployment validation has zero warnings; the existing preview-size advisory remains. The previous generation’s separate broad live suite exceeded its four-minute execution budget. See [content audit](SCHEME_CONTENT_AUDIT.md), [application-review maintenance](APPLICATION_GUIDANCE.md) and [publication evidence](DEPLOYMENT.md).

### Previous presentation acceptance

Generation **35**, verified **2026-11-30T07:39:12.524Z**, publishes combined snapshot `browser-cf31e552-9889-49a6-a97b-93699dd08cb8`: 14 schemes, 5 pension records and 9 LSG records. Source evidence dates are preserved. All live records match the prepared snapshot, validation has zero warnings, and read-only live checks confirm both sources, all 14 cards, LSG detail links and unchanged CSS in English/Malayalam on desktop/mobile. Scheme dialogs hide unavailable information sections and their headings, without changing collection evidence or official links. All nine LSG schemes have English descriptions, using eight exact-source-bound prepared translations and the existing native English record. All 103 automated tests and the full local browser suite pass. The supplied landing illustration, custom sharing preview and Nedaam install icons are now deployed; live branding/pixel-preservation checks pass alongside the language-switch/reload checks. Source evidence and scheme records are unchanged.

### Previous pension acceptance details

Generation **27**, verified **2026-11-28T02:30:26.882Z**, retains native-browser run `browser-d0e24f24-c04e-44ce-b056-60ceb536bdc3` (finished **2026-11-27T20:09:22.386Z**). It replaces the original recovered HTTPS diagnostic with real rendered evidence, not fixtures.

- 42/43 page states succeeded. The English scheme overview redirects to the source’s error page; English scheme summaries therefore retain source-bound translations.
- All five scheme FAQ criteria were collected in official English and Malayalam. Their numbered lists are read from `BulletedList1`, outside the overview container.
- All public Malayalam attachment controls succeeded through allowlisted ASP.NET UpdatePanel XHR. Only `BulletedList2` supplies document text; the shared overview is not a checklist. English document translations are prepared offline and bound to exact evidence.
- 14/15 PDFs were downloaded; one exceeds the size limit. Unsupported controls, document extraction gaps and missing English overview text remain explicit. Coverage stays partial.
- 84 automated tests, the local browser suite and live bilingual desktop/mobile checks pass. Real OAuth sign-in is not automated; private isolation tests use local identities.
- Pension history now retains optional `table: {headers, rows}` alongside its original text. Column order/count come from the source; future added columns need no UI changes (publication limits: 30 columns and 300 body rows). Generation 27 reprocessed the existing evidence offline; source values and check times are unchanged. The footer label is now Last updated.
- Scheme dialogs dismiss on an outside click/tap, with the same unsaved-note guard as the close button. Clicks inside and drags starting inside do not dismiss.
- Scheme-detail audit/excerpt panels are removed. Notes open on demand using an icon beside the bookmark, including from Saved previews. The unknown application-window notice is removed and the two official-link buttons match. Stored notes, private API isolation and source data are unchanged. Reading criteria does not set `rulesComplete` or `lastVerifiedAt`.

Earlier failed/owner-interrupted runs and diagnostic comparisons remain in `artifacts/pension/`; they were not promoted. See [deployment evidence](DEPLOYMENT.md) for the published receipt and [translation handling](TRANSLATION.md) before updating cached reading text.
