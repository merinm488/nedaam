# Nedaam — initial product and implementation plan

Status: first working version implemented and deployed. See `docs/DEPLOYMENT.md` for verified results and remaining activation steps.

## Purpose

Help Kerala residents discover state-specific government benefits, understand why they may qualify, and follow verified application instructions. Nedaam is an independent information service, not a government portal or a guarantee of eligibility or approval.

## Confirmed requirements

- App name: **Nedaam**.
- Deploy the citizen-facing app on Holm.
- Organize discovery around life situations, with department/category filters as an additional navigation route.
- Guided questions and an alternative everyday-language description of the household's situation.
- Ask relevant follow-up questions rather than demanding a complete profile up front.
- Relevant benefits dashboard with match explanations, missing information and verified deadlines.
- Whole-family discovery: evaluate each person separately using explicitly identified shared household facts.
- Scheme details: benefits, conditions, documents, official application routes, next steps and verified rejection/appeal guidance where available.
- Search by scheme name, aliases and topic; show clearly labelled related results when there is no exact result.
- English is the default; Malayalam UI/content switching is included. Automatic translation/model access is now deferred at the owner's request, along with voice, read-aloud and AI interpretation of personal situations.
- Public access to information. Authentication is for private bookmarks and notes, not a prerequisite to browse.
- Bookmarks and notes must be isolated between visitors on the server, not merely hidden in the interface.
- Automated discovery of new/changed official information, with visible freshness indicators.
- Scripts belong in the repository, outside public web assets.

## Holm findings

Reference reviewed: https://holmhq.com/llms-full.txt — app model, runtime, storage, sign-in, deployment and scheduling sections.

Read-only environment inspection found:

- Local CLI: 0.321.0; configured remote node: 0.322.0.
- Existing healthy peer: `zyt-space`.
- Existing Space has publishing rights for `mer-*.fazt.sh`.
- Proposed hostname: `mer-nedaam.fazt.sh`; not reserved or confirmed available.
- Current Space storage allowance is 100 MB shared across its apps. Keep large crawl/PDF archives outside the app's storage and apply retention limits.

App Spec v1 serves public assets from `web/` and private server modules from `api/`. Build any frontend dependencies locally. Validate and deploy with `--spec-v1`; use an explicit peer, and never force-replace an unrelated app.

Holm has short-lived JavaScript handlers and policy-gated schedules, not a general Node.js process or Chromium environment. Schedule declarations alone do not enable jobs/cron, and the documented execution budgets are unsuitable for a whole-site browser crawl. Run the crawler on an approved external runner. The application and its persistent public catalogue/private user data remain on Holm.

Use Holm-provided sign-in links and server identity. In named operations, ordinary signed-in citizens use `auth: "user"`; `auth: "member"` would incorrectly require Space membership. Use `env.holm.app.member.*` for their private storage after checking sign-in.

## Proposed first usable release (subject to confirmation)

A mobile-first, accessible web app with:

1. Welcome screen: "Answer a few simple questions. We'll look for benefits, schemes and opportunities that may be relevant to you."
2. Guided finder and free-text situation input, with a confirmation step for extracted facts.
3. Family-aware results, transparent rule-by-rule explanations and relevant follow-up questions.
4. Search, category filters and related results labelled separately from exact matches.
5. Scheme detail pages and verified application checklists linking to official services.
6. Private bookmarks and plain-text notes after sign-in.
7. English/Malayalam architecture; precise launch languages and voice scope to be confirmed.
8. A scheduled ingestion pipeline with automatic evidence checks. Incomplete extraction or unsafe translation is retained in the run's pending report instead of becoming a verified eligibility claim.

Start with a manageable, verified set spanning priority life situations rather than claiming comprehensive coverage immediately. The actual initial record count depends on accessible official evidence and review capacity. No invented catalogue counts, benefit amounts or verified dates.

## Initial official source registry

| Source | Starting URL |
| --- | --- |
| Kerala government | https://kerala.gov.in/ |
| Kerala e-services dashboard | https://dashboard.kerala.gov.in/e-services/ |
| e-Grantz | https://egrantz.kerala.gov.in |
| Suneethi / Social Justice | https://suneethi.sjd.kerala.gov.in |
| Welfare pensions | https://welfarepension.lsgkerala.gov.in |
| Women and Child Development | https://wcd.kerala.gov.in/schemes.php |
| Local Self Government | https://lsgkerala.gov.in/en/schemes |

These are user-supplied starting points, not yet audited crawler integrations. Not every service is a welfare scheme; certificates and other supporting services should be linked as application help rather than misclassified as benefits. Dedicated agriculture/fisheries and other department sources must be discovered and approved to expand coverage.

Treat the Priyadarshini example as an unverified lead. Do not publish the example's name, travel entitlement or eligibility claim as established fact without supporting official evidence.

## Ingestion and update pipeline

```text
Approved public source registry
  -> bounded HTTP fetch, browser rendering only where needed
  -> raw snapshots, metadata and content hashes
  -> HTML/PDF text extraction; OCR for scanned documents where supported
  -> candidate scheme records and evidence-backed field changes
  -> optional translation and multi-label category suggestions
  -> schema validation, deduplication, conflict/rule checks
  -> automatic evidence/hash checks; retain uncertain items as pending
  -> authenticated, idempotent import/publish into Holm storage
  -> public catalogue, search and matching
```

Operational requirements:

- Respect robots.txt, site terms, per-host crawl limits and crawl delays. Never bypass logins, CAPTCHAs or access controls.
- Prefer ordinary HTTP for static pages; use Playwright for sources that require JavaScript. A browser is not necessary for every source.
- Follow only approved URLs/hosts; bound redirects, document sizes, depth and link counts. Deny private/local destinations. Revalidate redirect destinations and browser requests.
- Identify the crawler, use conditional requests where supported, retry with backoff and retain clear per-source failure statuses.
- Treat fetched text as untrusted data, including when sent to an extraction model; it cannot supply tool instructions or alter publishing policy.
- Strip navigation noise before change detection. Preserve source snapshots/hashes and evidence for changed fields.
- Store local run artifacts as JSON for development; production runner artifacts must persist outside ephemeral job disks with an explicit retention policy. Do not commit raw crawl archives into the app repository.
- Preserve stable scheme IDs and aliases across revisions and source URL changes. Deduplicate multiple official descriptions of the same scheme.
- Keep original Malayalam text alongside translations. Label machine translations; translation must never independently establish monetary amounts or eligibility rules.
- Automatically collect and publish source-backed bilingual records. Changes that cannot be extracted reliably lose their structured rules or are retained as pending; do not invent a verified change or require a routine human publishing step.
- A missing page or failed crawl is not evidence that a scheme has ended. Keep the previous version with an appropriate stale/review warning.
- If a material change is detected, mark affected advice as pending review rather than silently presenting it as freshly verified.
- Distinguish `lastAttemptedAt`, `lastCheckedAt` (successful check), `sourceUpdatedAt` (only if evidenced), `lastVerifiedAt` and `publishedAt`. No refresh animation or timer should pretend a crawl happened.
- Public freshness labels should be computed from real stored timestamps, per scheme/source as appropriate.
- The automated import route must have narrowly scoped, revocable authorization, size limits, strict schema validation and replay protection. Never embed a deployment PAT in frontend code or give a crawler permission to write user notes.

## Scheme data model

A versioned record should include:

- Stable ID, canonical name, aliases and localized titles/descriptions.
- Department, administering body and state/central scope.
- State/district coverage, beneficiary groups, life-situation tags and department tags.
- Benefits and amounts with currency, period and supporting evidence; unknown values remain unknown.
- Eligibility text plus structured, versioned rule groups with source evidence.
- Required documents and verified routes to obtain missing documents.
- Application method, official application URL and ordered application steps.
- Verified rejection/appeal guidance, if any; otherwise direct users to official help without inventing a procedure.
- Scheme lifecycle status separately from application-window status.
- Deadline, timezone and interpretation, if evidenced; no inferred deadline.
- Official source references, relevant excerpts/page references and content hashes.
- Original language, translations, translation method and review status.
- Crawl, verification and publication timestamps, reviewer and revision history.

Source records, crawl runs, draft revisions and published scheme records should be separate from private bookmarks/notes.

## Matching contract

Eligibility uses deterministic rules, not an LLM verdict:

- **Likely match:** all mandatory rule groups are known and satisfied, with sufficiently complete/current verified rules.
- **Needs verification:** no mandatory group is known to fail, but facts, current evidence or rule coverage are incomplete.
- **Not matched:** a known mandatory rule group fails. Explain the specific reason; this is not an official rejection.

Support nested ALL/ANY conditions, explicit exclusions, thresholds, residency, household versus individual scope and benefit conflicts. Do not flatten an OR condition into multiple mandatory requirements. Distinguish unknown, false, zero and not-applicable. Incomplete or unverified extraction must never default to a likely match.

Examples of unknowns: "no regular income" is not proof of a specific annual household income; "my daughter is studying" does not establish her age, institution, course or eligibility category.

For each result return evaluated conditions, evidence, missing fields and relevant next questions. Apply only source-backed, reviewed rules. Keep AI-extracted user facts provisional until confirmed. Do not infer sensitive demographic facts from names, language or location.

Keep discovery relevance separate from eligibility and application availability. Related search results must not appear as eligibility matches merely because they share keywords. Rank relevant results using match status, verified application availability and real deadlines; closed schemes must be clearly labelled.

## Privacy and access

Proposed interpretation of public "read-only": visitors may browse, search and run a temporary finder, but cannot persist personal records. Matching answers remain in current-page memory by default; do not save family profiles or conversation transcripts automatically.

- Sign-in is required for every bookmark/note read or write endpoint.
- User data is obtained from the authenticated member partition, never from a caller-supplied owner ID.
- Other visitors cannot read or edit another person's notes or bookmarks. Test this with two separate accounts and signed-out requests.
- Private responses use `Cache-Control: no-store`. Do not put private data in static JSON, public search or shared response caches.
- Plain-text notes must be rendered safely. Use same-origin mutation checks, input limits and appropriate CSP.
- Do not request Aadhaar, bank details, exact addresses, uploaded certificates or audio retention for discovery.
- Sensitive facts such as disability or social category are optional, purpose-explained and collected only when relevant. Skipping them produces "Needs verification", not rejection.
- Explain and obtain consent before sending personal situations or audio to any external AI/speech provider. Never claim browser speech recognition is necessarily on-device.
- Node operators may access stored application data: member-private storage isolates visitors, not the infrastructure operator. Do not promise end-to-end encryption.
- Offer deletion of private bookmarks/notes; document infrastructure backup retention accurately.

## Proposed repository shape

```text
nedaam/
  docs/PLAN.md                 this preliminary plan
  holm.json                    app identity and serving configuration
  web/                         built public UI assets only
  api/                         Holm handlers, schema and matching code
  scripts/crawler/             source adapters and fetch/browser pipeline
  scripts/process/             extraction, validation, translation and diffing
  scripts/publish/             authenticated import tooling
  config/                      source registry and crawler limits
  tests/                       rule, ingestion, access and UI tests
  .github/workflows/           optional scheduled crawler (if approved)
```

The application, crawler, signed importer, local development server and tests are now implemented. Deploy from the explicit `artifacts/deploy/` build output, never from the repository root: local environments and private signing material must not enter a deployment.

## Verification gates before release

- Unit tests for numeric boundaries, unknown values, nested ALL/ANY logic, conflicts and per-person household scope.
- No production seed records represented as verified without evidence.
- Source adapter fixtures for Malayalam text, PDF changes, duplicate schemes, offline pages and blocked sites.
- Failed/partial crawl or rejected import cannot erase a working catalogue or advance successful-check timestamps.
- Retry-safe publishing, stable IDs and rollback to the previous verified revision.
- Test anonymous access, login/logout, two-user bookmark/note isolation and review/publish authorization.
- Mobile, keyboard, screen-reader, Malayalam font and slow-network checks.
- Voice language support detected honestly; usable text controls when unavailable or permission is denied.
- Holm validation followed by actual deployed route, private-storage and sign-in tests. Validation alone is insufficient.

## Confirmed owner decisions

1. Deploy to existing `zyt-space`, at `mer-nedaam.fazt.sh`.
2. English (default) and Malayalam now; voice input/read-aloud later.
3. Automatic collection and source-based verification, not a manual review gate.
4. Use https://github.com/merinm488/nedaam for GitHub Actions. Existing repository has an initial LICENSE commit, preserved locally.
5. No paid AI or natural-language profile interpretation. The owner subsequently deferred automatic translation/model access. Run daily source checks with `--no-translate`; retain existing bilingual entries and hold untranslated changes pending. No `HF_TOKEN` is required.
6. Use Holm sign-in; no phone OTP.
7. Anonymous temporary finding; persist only signed-in bookmarks and notes.

## Activation and coverage limitations

- Current Git credentials return HTTP 403 on push. Local work has not been pushed and the Actions schedule is not active.
- The upload-only signing key must be added to the repository Actions secrets before the crawler can publish. Translation credentials are not a prerequisite. For local code publishing, use a fine-grained GitHub token restricted to `merinm488/nedaam`, not broad browser OAuth scopes.
- Initial published coverage is the source-linked Suneethi catalogue, with deliberately partial rules. It is not comprehensive state coverage.
- WCD automated access is blocked, and the e-services dashboard failed certificate validation from this environment. TLS and access controls are not bypassed.
- Complete eligibility/document/appeal checklists, OCR for scanned PDFs and voice are not claimed as implemented.
- Live public routes and the signed importer are tested. Two-user isolation is tested with local mock sessions; real signed-in browser sessions still require human sign-in.
