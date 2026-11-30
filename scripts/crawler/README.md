# Local headless government-scheme crawler

Run `npm run crawl` from the repository root. This starts local Playwright Chromium, not a Holm handler. It writes versioned evidence and clean page JSON under `artifacts/<source-id>/runs/` (the five original sources plus `agriculture`, `stdd`, `kboc`, `hpwc`, `lc`, `sha` and `health`) and does not publish anything.

Next run `npm run process` (offline extraction/validation) and `npm run publish` (authorized app deployment). `npm run refresh` chains all three and stops on failure.

- `sources.mjs`: validates all twelve configured sources and selects their adapters. `--source <id>` restricts collection/processing to one source; `--source departments` selects the seven new departments. Exact reviewed URLs are seeded on refresh.
- `lsg.mjs`: LSG Kerala English/Malayalam schemes subtree, same-host public-file PDFs, isolated Drupal article text and unlinked-entry reporting.
- `kerala.mjs`: Kerala Government bilingual public articles and bounded read-only listing fragments; source-text activity reviews gate imports. See [Kerala coverage](../../docs/KERALA_SOURCE.md).
- `suneethi.mjs`: public services and all static criteria panels, reviewed exact-source joins and linked form PDFs.
- `fims.mjs`: public cards and narrowly allowlisted read-only detail POSTs, identified by discovered scheme code and returned service name. See [coverage and limitations](../../docs/SUNEETHI_FIMS_SOURCES.md).
- `departments.mjs`: same-host public page traversal and complete article extraction for the seven department sites, including SHA’s verified public JSON representations. Imports require exact-text identity/section reviews; blocked robots policies fail closed. See [department coverage and deduplication](../../docs/DEPARTMENT_SOURCES.md).
- `portal-common.mjs`: lossless block reading and shared safe URL/seed helpers for the new sources.
- `policy.mjs`: pension source scope, both-language seeds/FAQ counterparts, and explicit read-only FAQ postback adapter.
- `network.mjs`: separate IPv4/IPv6 public-address checks (including refusal of IPv4-mapped IPv6).
- `browser.mjs`: native Chromium identity for browser/API consistency; NedaamBot and HeadlessChrome robots rules/delays.
- `extract.mjs`: clean source text, sections, tables, links and reported omissions.
- `crawl.mjs`: browser traversal, policy checks, bounds and versioned local evidence.

See [the full guide](../../docs/MANUAL_REFRESH.md). Source maintenance is not bypassed. Scanned PDFs and unsupported controls are reported, not invented. Test fixtures never provide live fallback data.
