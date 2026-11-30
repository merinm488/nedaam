# Nedaam · നേടാം

**Live website:** https://mer-nedaam.fazt.sh  
**Existing Holm app:** `holm_app_1QwYiYLKg0g9`

## Current architecture: owner-operated local collection

`Local headless Chromium → local evidence/JSON → offline postprocessing → deploy clean snapshot → Holm website`

The owner runs refresh from this computer. There is **no crawler in Holm**, no visitor-triggered crawl, no cron and no external worker. Holm serves the published catalogue and keeps member-private bookmarks/notes. No pension-host outbound permission or import signing key is required; publication uses the existing scoped `zyt-space` deployment connection.

### Run a manual refresh

From this directory:

```sh
npm run refresh
```

This runs collection, postprocessing and publication in order, stopping on failure. It verifies the live website's run ID, timestamp, record count and record hashes after deployment.

To inspect or postprocess the JSON before publishing:

```sh
npm run crawl       # Headless browser; local files only
npm run process     # Offline extraction/cleaning/deduplication; local files only
npm run publish     # Validate, deploy and verify mer-nedaam.fazt.sh
```

### Second source: LSG Kerala schemes

`config/sources.json` now includes https://lsgkerala.gov.in/en/schemes and its official Malayalam counterpart, alongside Sevana Pension. The existing frontend design is unchanged. The default crawl/process/refresh commands handle all configured sources; a selective local update is also supported:

```sh
npm run crawl -- --source lsg
npm run process -- --source lsg
npm run build       # Inspect/validate the combined snapshot without publishing
# npm run publish   # Explicitly update the live website when ready
```

The first LSG collection read 20 pages (two indexes plus nine bilingual detail pairs), adding **9 schemes** to the local snapshot for **14 total**. This snapshot was deployed as **generation 28** and verified live on **30 November 2026 at 06:00:08 UTC**. Name-only index entries are recorded as missing-detail gaps rather than invented schemes. Most English-route descriptions are actually Malayalam; their originals are retained and eight exact-source-bound English translations now fill the missing descriptions. The remaining scheme already has native English text. Historical descriptions do not imply that applications are currently open. Rules stay unverified and eligibility/document gaps remain explicit.

Each source has a separate evidence directory. Selective refreshes preserve the other source’s records and timestamps. Multi-source refreshes can retain a failed source’s prior records with a visible source error; invalid evidence and all-source failures cannot replace the last good snapshot.

### Third source: Kerala Government portal

Nedaam now collects **https://kerala.gov.in/** alongside Sevana Pension and LSG Kerala. The new adapter reads bounded public Initiatives/News listings and bilingual article pages, then imports only exact-source-reviewed current schemes—not every news article. The first import adds **11 schemes/support programmes**, for **25 total across three sources**. All new records have official English and Malayalam text. Ten are source-reported ongoing with unconfirmed application windows; the Folklore Academy training stipend has an explicit **10 December 2026** deadline. Existing pension/LSG records and saved references are preserved.

```sh
npm run crawl -- --source kerala
npm run process -- --source kerala
npm run build
# npm run publish
```

See [Kerala source scope, scheme list and review maintenance](docs/KERALA_SOURCE.md). Changed or expired activity reviews do not silently renew active status. This is bounded coverage, not an exhaustive list of every active Kerala scheme.

### Fourth and fifth sources: Suneethi and FIMS

The crawler now includes the [Suneethi public services/criteria pages](https://suneethi.sjd.kerala.gov.in/Citizen_Platform/suneethi/index.php) and [FIMS schemes/services](https://fims.kerala.gov.in/portalassets/schemes.php?gtoken=). These add **31 Suneethi** and **16 FIMS** records. Use `--source suneethi` or `--source fims` with `npm run crawl` and `npm run process` for selective updates. These five remain enabled alongside the seven department sources below. See [coverage, exact identities, safe read-only POSTs, language/PDF limitations and verification](docs/SUNEETHI_FIMS_SOURCES.md).

### Seven additional department websites

The crawler now configures Agriculture, Scheduled Tribes Development, the Construction Workers Welfare Board, HPWC, the Labour Commissionerate, State Health Agency and the Health Department. Use `npm run crawl -- --source departments` and `npm run process -- --source departments` for this group, or select an individual source ID. Public page traversal is bounded and imports require exact-text scheme reviews. HPWC and Health currently refuse collection; their schemes are not invented.

Full source text and headings are retained, and duplicate references are consolidated under stable canonical IDs with complete supplementary official text. Existing pension FAQ criteria/document lists remain unchanged. See [coverage, identity reviews, safety limits and verification](docs/DEPARTMENT_SOURCES.md).

### Local data

- `artifacts/<source-id>/runs/<run-id>/raw/`: rendered HTML and downloaded PDF evidence.
- `artifacts/<source-id>/runs/<run-id>/crawl.json`: clean page text, sections, tables, discovered links, source responses and omissions.
- `artifacts/<source-id>/runs/<run-id>/processed.json`: extracted schemes, supporting page/PDF text and unresolved items.
- `artifacts/pension/catalogue.json`: combined website snapshot (the existing publication path is retained for compatibility). Source IDs are `pension`, `lsg`, `kerala`, `suneethi`, `fims`, `agriculture`, `stdd`, `kboc`, `hpwc`, `lc`, `sha` and `health`.
- `artifacts/pension/previous-catalogue.json`: prior local snapshot after the next successful processing run.
- `artifacts/pension/published.json`: verified live publication receipt.
- `artifacts/releases/`: built releases and pre-publication live data backups.

Raw files, crawler scripts, browser state, tests and keys are excluded from deployment. Only web assets, the bundled API, `api/catalogue.json` and `holm.json` are staged.

## Current live data

**Generation 44** serves **169 schemes/services**, with full English reading available for every record and supplementary reference. Added **34 source-bound English translations**, corrected FIMS summaries to use the official Description field, and removed duplicate/clipped FIMS teasers from detail reading without deleting original evidence. All **31 Suneethi accordion schemes** are independently verified in full and remain separate, including Safalam at `#collapseSixteen`. Native closed details and hidden tab content retain their text and boundaries.

Snapshot: `browser-bb2c6f7e-5c11-4310-8c1d-e98b6b00321b`; publication verified **2026-11-30T14:13:14.370Z**. All **156 unit tests**, the full local UI regression suite, and every local/live dialog in both languages on desktop/mobile pass. Normal publication now blocks missing English reading rather than silently reintroducing Malayalam fallback. See [content corrections, the Aquaculture/Punargaeham source-site issue, and verification](docs/CONTENT_CORRECTIONS.md).

## Previous department expansion

**Generation 43** serves **169 scheme/service records across 10 contributing sources**, adding **97 distinct records** from Agriculture (33), STDD (32), the Construction Workers Welfare Board (22), Labour Commissionerate (6) and State Health Agency (4). All seven requested sites are configured, but HPWC and Health currently refuse collection; overall coverage remains partial. Snapshot: `browser-54399cf2-ad9b-4403-9cea-3124266421cd`; publication verified **2026-11-30T13:44:06.756Z**.

An independent raw-evidence audit verifies **100 reviewed records**, including **three supplementary references consolidated under canonical IDs** rather than duplicate cards. All **72 previous primary records are unchanged**, including translations, headings, pension FAQ criteria, document lists and source dates. Details display complete reviewed text, with unheaded prose under **What this scheme offers** and explicit original-language fallback.

All **147 unit tests**, the local UI regression suite and all **169 local/live full-text dialogs** in both languages on desktop/mobile pass. Discovery responses are **34.8% smaller** by moving crawl diagnostics to the existing `/api/refresh` endpoint, without removing any scheme text. Live records, reading assets and the full audit report match the prepared release. See [coverage and limitations](docs/DEPARTMENT_SOURCES.md) and [deployment evidence](docs/DEPLOYMENT.md).

## Previous five-source publication

**Generation 41** serves **72 schemes/services across five sources**: 5 pensions, 9 LSG Kerala, 11 Kerala Government, **31 Suneethi** and **16 FIMS**. Snapshot: `browser-03c2dba2-4937-44bb-9d9e-0f1b2d53adcc`; publication verified **2026-11-30T12:45:32.098Z**. All 25 previous records are unchanged, including original headings, pension FAQ criteria, document lists, history tables, IDs, source dates and application reviews.

New details display complete collected HTML text, not card summaries. Unheaded prose remains under **What this scheme offers**, without inferred eligibility. Official headings render in source order. Suneethi originals are Malayalam; FIMS originals are English, with explicit fallback when the selected language is unavailable. All 24 linked Suneethi PDFs were collected as supporting evidence; four require OCR. Application windows and unreviewed state/central classifications remain unknown. No runtime crawling, application submission or private-data migration was added.

All **140 unit tests**, the full local browser suite and local/live full-text checks of every dialog in both languages on desktop/mobile pass. An independent raw-DOM audit verifies all 47 new records in full and confirms all 25 previous published records are unchanged. Publication deep-compared every live record; validation has zero warnings. See [source coverage and limitations](docs/SUNEETHI_FIMS_SOURCES.md) and [deployment evidence](docs/DEPLOYMENT.md).

### Previous full-text presentation release

**Generation 40** served **25 schemes across three sources**: 5 pensions, 9 LSG Kerala schemes and 11 Kerala Government schemes/support programmes. Snapshot: `browser-4caf623c-c336-4390-b2c2-484f5e0894c0`; publication verified **2026-11-30T12:22:59.634Z**. Scheme details now display complete collected text with original headings and paragraph order; cards remain summaries. The audit found 21 records with omitted original-language text and 3 more with shortened English-only descriptions. Six inferred/duplicated eligibility sections have been removed without deleting their information from the source narrative. Genuine pension FAQ criteria, documents and history tables remain. Cards and detail dialogs show only **Kerala State** or **Central** when the classification is known. Unknown/missing types show nothing; all classification explanations are removed in both languages.

Source text, collection dates, IDs, rules and application windows are preserved. “Your next steps” remains limited to seven source-confirmed application-based schemes; eighteen records omit it. Only the Folklore Academy stipend has a confirmed application notice (deadline: **10 December 2026**); the other windows remain unknown. All **127 unit tests**, the full local browser suite and live full-text checks of all 25 dialogs in English/Malayalam on desktop/mobile pass. Publication verified every complete scheme record, and live application, translation, reading-module and CSS assets match the prepared files. Validation has zero warnings; the pre-existing large-preview-image advisory remains. The previous generation’s separate broad live regression run exceeded its four-minute execution budget; it is not claimed as passed. No new crawl, runtime source networking or private-data migration occurred. See [the scheme-by-scheme content audit](docs/SCHEME_CONTENT_AUDIT.md), [application guidance rules](docs/APPLICATION_GUIDANCE.md), [Kerala coverage](docs/KERALA_SOURCE.md) and [deployment evidence](docs/DEPLOYMENT.md).

### Previous presentation release

**Generation 35** served **14 schemes from two sources**: the 5 existing pensions and 9 additional LSG Kerala schemes. Published snapshot: `browser-cf31e552-9889-49a6-a97b-93699dd08cb8`; verified **2026-11-30T07:39:12.524Z**. The transparent hero now protects dark coloured artwork, restoring the lady’s and boy’s brown hair in light mode. The link-preview description is now shortened to omit the language and private-bookmark phrases. The supplied landing illustration now has a transparent background with no border/frame and its mirrored tick corrected, the supplied Nedaam link preview replaces Holm’s default, and installed apps use Nedaam logo icons. The hero uses lossless RGBA WebP; its opaque artwork outside the tick is unchanged. See [branding assets](docs/BRANDING.md). Scheme dialogs now hide unavailable criteria, document and benefit sections instead of displaying empty headings or “not collected” placeholders; available information and official links remain. All nine LSG schemes now show English descriptions when English is selected; generation 29 fixes the pension-only translation filter and the English-title/missing-description case. Malayalam originals, native English titles and source dates are preserved. All 103 automated tests, the full local browser suite and live desktop/mobile branding and language-setting checks pass. Complete live records match the prepared snapshot. Live desktop/mobile checks pass in English/Malayalam, and deployed CSS matches the prepared frontend. The added source does not redesign the interface. See [deployment evidence](docs/DEPLOYMENT.md).

### Pension collection and previous release

Generation **27** was published and verified on 28 November 2026 at **02:30:26 UTC**. Scheme dialogs now close when the backdrop is clicked/tapped, while preserving unsaved-note confirmation. Pension amount history renders as an accessible, horizontally scrollable table whose columns come from the source data, including new columns on future refreshes. The footer says **Last updated**. Note icons and matching official-link buttons remain in place. The source snapshot is now the actual native-Chromium run `browser-d0e24f24-c04e-44ce-b056-60ceb536bdc3`, collected at **20:09:22 UTC**, replacing the earlier recovered HTTPS diagnostic.

All five pensions have scheme-specific **official English and Malayalam eligibility criteria** (19/17/16/18/20 items) and **document checklists** (9/8/9/9/10 items). The Malayalam-only document lists have exact-source-bound English translations; originals and translation provenance remain in the catalogue. The extractor now reads FAQ detail controls outside `#content-page`, and the restricted postback adapter handles ASP.NET UpdatePanel XHR instead of waiting for a document navigation. Shared pension-overview tables are never used as a scheme’s criteria.

Scheme details show criteria and documents directly. The in-scheme finder button and source-audit/excerpt block are removed. A note icon beside the bookmark opens a compact editor below the scheme’s top action row; it is hidden by default rather than placed at the bottom. Notes can be added/edited from Discover, Saved or the scheme dialog, and previous notes are preserved. Unsaved drafts are protected, and guests see a sign-in prompt. Discover says **Source fetched**, with an explanation that fetching is not an eligibility decision. **Needs verification** only appears when there is a personal matching result, never just because someone opens a scheme. Reading criteria is still separate from machine-verifying eligibility: `rulesComplete` remains false.

The existing hash-checked run was reprocessed offline to retain ten bilingual history tables as structured headers/rows. Their source text, values and collection dates are unchanged; no new crawl was run. Legacy text-only history snapshots remain supported.

The run read 42 of 43 page states and downloaded 14 of 15 PDFs. Coverage is **partial**, not a claim to have processed the entire portal: the English scheme overview still redirects to an error page, an oversized PDF is excluded, and unsupported controls/other gaps remain recorded. All five scheme FAQs and document controls succeeded. Raw evidence, processing reports and prior snapshots remain local under `artifacts/pension/`.

All **84 automated tests**, the full local browser suite, real-snapshot bilingual desktop/mobile detail checks and the full live browser suite pass. Deployment validation reports zero warnings. No visitor-triggered crawl, new runtime network permission or private-data migration was added.

## Scheme languages

The local crawler now explicitly starts from both language homepages and both scheme overviews (`/index.aspx`, `/index_en.aspx`, `/Schemes.aspx`, `/SchemesEng.aspx`), and follows both FAQ/criteria counterparts. Processing joins them by pension ID, retaining separate source text, URLs and check times. The selected language applies to scheme titles, descriptions, criteria, collected details and official links—not only interface labels. When official English is absent, the five known schemes have source-bound, pre-prepared AI-assisted English translations. Cards and summaries have no AI labels. Scheme details show the selected language directly, without translated-excerpt/audit panels. Malayalam originals and provenance remain in catalogue metadata.

A partial refresh retains previously collected language versions with their old source dates and reports the gaps. If a version has never been collected, the UI explicitly labels its original-language fallback.

The browser's address-bar translation icon was the English view being requested—not an official English scheme page. `/SchemesEng.aspx` currently redirects to the source's error page, but Nedaam need not depend on it for translated reading. `npm run build` / `npm run publish` now apply the exact-matching English cache to the real collected snapshot, preserving Malayalam originals and source dates. Native English, when collected, takes precedence. Changed or unknown source text is not silently given a stale translation. See [translation provenance and maintenance](docs/TRANSLATION.md).

## Coverage and honesty

The first source remains `https://welfarepension.lsgkerala.gov.in/index.aspx`. The second is `https://lsgkerala.gov.in/en/schemes`: only its English/Malayalam schemes subtree and directly linked same-host public-file PDFs are in scope. The third is `https://kerala.gov.in/`: its bounded Initiatives/News listings and public article pages are reviewed before import. The fourth is Suneethi: its public services/criteria pages and directly linked same-host forms. The fifth is FIMS: its public scheme listing and code-specific read-only detail requests. The seven department portals described above are also configured. Login/search pages and external domains remain outside crawl scope.

For the pension source, the crawler follows discovered public scheme, criteria, application-form, order, news and data-policy pages on that hostname. It renders HTML in Chromium and supports specifically allowlisted public FAQ amount/criteria/document postbacks. Linked PDFs are saved locally; pypdf extracts their text during postprocessing. Other scripts cannot submit arbitrary forms, access citizen records, open unrestricted popups or contact other hosts.

Per-source limits: pension — 60 HTML/page-state attempts, 40 PDFs, depth 5; LSG — 40 HTML attempts, 20 PDFs, depth 3; Kerala portal — 100 HTML attempts, no PDFs, depth 3; Suneethi — 5 HTML attempts, 30 PDFs, depth 2; FIMS — 40 HTML attempts, no PDFs, depth 2. The seven new department sources each allow 300 page states, 80 PDFs and depth 6. Each source has a 15-minute time limit. It records omissions instead of claiming to have read every page. Login, citizen searches and personal records are excluded. Scanned PDFs need OCR/review; OCR is not currently implemented. Unsupported navigation is reported.

Original-language evidence is retained. AI-assisted English translations are prepared in advance with stored provenance; there is no live translation service and no translation of visitor data. Extracted paragraphs are **not** automatically complete/verified eligibility rules; matching stays conservative. Failures cannot erase the last good catalogue, and missing previous schemes are retained with a changed flag.

## Setup and development

```sh
npm ci
npx playwright install chromium
python3 -m venv .venv                 # Only if not already present
.venv/bin/pip install -r scripts/process/requirements.txt
npm test
npm run dev                           # Reads local processed catalogue; no source crawl
```

Deterministic UI tests use labelled historical/synthetic bilingual fixtures and fake identities, never live fallback data:

```sh
PORT=4174 NEDAAM_TEST_AUTH=1 npm run dev
# Another terminal:
npm run test:ui
# Read-only live UI/data checks (also checks the retired refresh endpoint returns 410):
NEDAAM_TEST_URL=https://mer-nedaam.fazt.sh npm run test:ui
```

See [the owner refresh guide](docs/MANUAL_REFRESH.md) and [deployment evidence](docs/DEPLOYMENT.md). The earlier [crawl audit](docs/CRAWL_AUDIT.md) describes the now-replaced architecture. Archived GitHub/signed-import instructions are not current.
