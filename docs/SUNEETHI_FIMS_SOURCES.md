# Suneethi and FIMS public scheme sources

**Generation 44 correction:** all 31 Suneethi panels now have complete English translations. FIMS summaries use the actual Description field; detail views omit only provably redundant/clipped listing teasers and empty fields, retaining original evidence. All 47 portal records were audited against the raw DOM. The collection/first-publication history below remains unchanged; see [current corrections and verification](CONTENT_CORRECTIONS.md).

Published as **generation 41**, verified **2026-11-30T12:45:32.098Z**, at https://mer-nedaam.fazt.sh. Snapshot: `browser-03c2dba2-4937-44bb-9d9e-0f1b2d53adcc`. All 140 unit tests, the full local browser suite, independent raw-DOM content audit, and every local/live dialog in both languages on desktop/mobile pass. See [publication evidence](DEPLOYMENT.md).

## Coverage

The owner-operated local browser crawler now includes:

- **Suneethi / Social Justice Department:** https://suneethi.sjd.kerala.gov.in/Citizen_Platform/suneethi/index.php and its linked `criteria.php` page. The first collection reads **31 service descriptions and 31 corresponding criteria panels**, producing **31 records**, not 62. All panels are present in the public HTML, including collapsed panels; no citizen login is needed.
- **FIMS / Department of Fisheries:** https://fims.kerala.gov.in/portalassets/schemes.php?gtoken=. The first collection reads **16 public cards and all 16 detail states**, producing **16 records**. The official list includes registration services as well as financial-support schemes. They are kept as listed, not represented as universally available cash benefits.

The combined catalogue has **72 schemes/services across five sources**, including the unchanged 25 existing records. IDs, original collection dates, application reviews, genuine pension FAQ criteria, document lists and history tables for those records are unchanged. Private bookmarks/notes do not need migration.

### Source limitations

Suneethi provides Malayalam scheme text and FIMS provides English scheme text. No translations were invented; the existing UI explicitly labels original-language fallback. An indexed service is not proof that applications are currently open. New records have unknown application windows and incomplete/unverified matching rules. State/central classifications are not inferred from the department name.

Suneethi also links **24 distinct PDF forms/certificates**. All were downloaded as local supporting evidence. Twenty yielded machine-extractable text; **four require OCR** (Niramaya claim, Niramaya renewal, legal guardianship application and transgender scholarship format). No OCR result or inferred document requirement is fabricated. PDF extraction and raw forms remain local supporting evidence, not a replacement for the complete HTML description; their official link labels remain in the scheme text and their source criteria pages remain accessible from each dialog.

## Content rules

- Cards remain summaries; details display **every collected HTML scheme-body block**, including later paragraphs, lists, table-cell values, contact information and linked-document labels.
- Introductions and detail bodies are kept in source order. Repeated source text is not silently deduplicated. FIMS's explicit table field labels become headings, including empty official fields; an empty `Service Eligibility` field never supplies criteria.
- Official HTML and standalone-bold headings are preserved, including the existing Kerala article headings **“Key Approaches of the Initiative”** and **“Key Services for Survivors.”**
- Unheaded information stays under **What this scheme offers**. A page named `criteria.php`, a beneficiary mention or an income/age sentence does not automatically create eligibility metadata.
- Only explicitly headed eligibility/document content populates those derived fields. It renders once in its source position, not again under a generic UI heading. Separately collected pension FAQ controls still render their genuine criteria/document sections.
- Source HTML is never injected into the UI. Complete text is escaped; invalid formatting falls back to full text rather than a summary.
- A missing/oversized detail response cannot overwrite a previously collected full record with a fresh card. Missing records retain their old text/dates with a changed flag. Separately dated introductions can also be retained when their exact-source identity mapping needs review.

## Safe crawling and identities

`config/sources.json`, `api/source-config.js`, `scripts/crawler/suneethi.mjs` and `scripts/crawler/fims.mjs` define the sources. `scripts/process/portals.mjs` re-extracts only hash-checked local evidence.

**Suneethi:** only the two public information pages and directly discovered PDFs under `/smartoffice/suneethi_downloads/` are followed. Home-entry to criteria-panel joins use reviewed exact-text hashes in `config/suneethi-scheme-links.json`, not list position or fuzzy matching. This keeps similarly named services such as Parinayam I/II distinct. Changed home text is reported for review, never assigned speculatively. Scheme IDs derive from exact normalized official detail titles, with optional owner-reviewed title aliases that preserve an existing ID after a rename. If a prior identity is missing while an unreviewed title appears, processing defers that new identity with `SUNEETHI_SCHEME_IDENTITY_REVIEW_REQUIRED` rather than publishing it alongside a retained copy. Existing titles can reorder freely; panel anchors are not identity keys.

Suneethi's `/robots.txt` returns a 302 to its public homepage rather than a robots policy. The adapter follows only that exact same-host redirect and accepts a soft-missing policy only when the public services/criteria-link layout is present, with no refusal or robots directives. Both responses and hashes are saved. Other HTML/error/refusal responses still fail closed; existing sources' robots handling is unchanged.

**FIMS:** only the public scheme listing and `scheme_details.php` are in scope. Its HTML places repeated hidden `scheme_code` fields in a single form: clicking a card naïvely sends every code and can return the last scheme. The adapter submits **one discovered numeric code** via a narrowly allowlisted, read-only POST. Extra fields, nonempty tokens, arbitrary POSTs/XHR, logins, searches and citizen records are blocked. The returned service name must equal the hash-checked listing title before the response is assigned to that code. Request fields and response hashes are retained as provenance. Official links point to the usable public listing, not a POST-only URL without its request body.

Limits: Suneethi 5 HTML states / 30 PDFs / depth 2; FIMS 40 HTML states / no PDFs / depth 2. Existing per-source 15-minute, pacing, public-DNS, response-size and refusal checks remain. The bounded catalogue limits are now 200 records / 2 MB to accommodate the expanded full-text snapshot (about 1.2 MB), not to truncate content.

## Reviewing a renamed Suneethi scheme

Inspect the old and new hash-checked evidence first. A different title or reused panel anchor does not by itself prove that two records are the same scheme. Once that identity has been confirmed, add an entry to `titleAliases` in `config/suneethi-scheme-links.json`:

```json
{
  "titleHash": "<full SHA-256 of the new normalized detail title>",
  "id": "suneethi-<existing 24-hex identity suffix>"
}
```

These are placeholders: use the exact title emitted by `extractPage` and its existing `hash(title)` algorithm, and the actual ID from the previous catalogue. Do not assign a new ID to a rename. Aliases are exact title-hash matches; malformed or repeated title hashes are rejected. Introduction joins resolve through the same alias mapping. Changed introduction text still needs its own exact `introHash` review.

If the candidate is genuinely new but old identities are absent, an explicit alias to its own normal title-derived ID records that reviewed decision. Never approve all unknown titles just to bypass a pending report. Reprocess, inspect the resulting IDs and complete text, prepare any changed translations, then publish separately. If no fresh scheme can be accepted, retained records alone cannot satisfy publication's fresh extraction-evidence check.

## Refresh and verification

```sh
npm run crawl -- --source suneethi
npm run process -- --source suneethi
npm run crawl -- --source fims
npm run process -- --source fims
npm test
npm run validate
node scripts/audit-portals.mjs > artifacts/source-probes/content-audit.json
# With the real-snapshot local development server running:
NEDAAM_TEST_URL=http://127.0.0.1:4185 node tests/content-snapshot-browser.mjs
npm run publish
```

Default crawl/process/refresh commands include all five sources. Selective refreshes leave other records untouched. Nothing crawls from the deployed API or a visitor's browser.

`tests/portals-crawler.test.js` covers safe URL/POST boundaries, robots handling, complete extraction, exact identities, headings versus inferred criteria, explicit checklists, hash tampering, partial retention, old-introduction dates, oversized content and expanded catalogue limits. `scripts/audit-portals.mjs` independently compares every new scheme's stored introduction/detail ranges against raw DOM text, and compares all existing records with the previous published snapshot. `tests/content-snapshot-browser.mjs` checks every dialog's full text, headings, original-language fallback and pension FAQ sections in English/Malayalam on desktop/mobile.
