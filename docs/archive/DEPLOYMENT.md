# Deployment and verification record

## Live deployment

- URL: https://mer-nedaam.fazt.sh
- App ID: `holm_app_1QwYiYLKg0g9`
- Peer: `zyt-space`
- Latest deployed generation in this session: **3**
- Format: Holm App Spec v1; explicit staged `artifacts/deploy/` directory.
- Remote node reported 0.323.0 during deployment. Local CLI 0.321.0 successfully validated and deployed the used v1 surfaces; no binary/node upgrade was performed.
- Initial catalogue: **31 source-linked Suneethi entries**, English/Malayalam, partial eligibility rules.

The app is independent of the government. These entries include support services as well as financial benefits. A source check establishes observed source content, not comprehensive/current statutory eligibility or approval.

## Verified

- 17 JavaScript tests pass: matching boundaries, nested ALL/ANY, unknown/false/zero, partial/stale-rule safeguards, search separation, private API partitioning, concurrency, schema and signed-import checks.
- 10 Python tests pass: source extraction, ASP.NET form retention, directory handling, stable IDs, terminology/numeric guards, unapproved URL rejection, no-model operation, unchanged bilingual refresh, safe deferral of untranslated changes and no-translation workflow configuration.
- Local browser flows pass at desktop, 390px and 360px widths in English and Malayalam: finder, family members, related search, scheme details and no horizontal overflow.
- Local two-user **mock-session** browser checks pass: one account's note cannot be read by another; note HTML is rendered as text.
- Holm confined-ingestion validation passes with zero warnings.
- Live public browser checks pass for discovery, finder, bilingual switching, source/detail pages and signed-out saving restrictions.
- Live `/api/saved` without a session returns 401; unknown API/page paths return 404.
- Live sign-in page is available, branded Nedaam, and offers the node's Google/Telegram/email options. No live sign-in was completed on the user's behalf.
- Live signed catalogue upload succeeds; an identical retry returns `duplicate: true`. Unsigned upload returns 401.
- Live public page includes the authored CSP, no-sniff, referrer policy and disabled camera/microphone/geolocation permissions.
- Private key, environments, raw artifacts and node_modules are Git-ignored and excluded from the deployment allowlist.

## Not verified / not active

- **GitHub push:** current credentials receive 403. Changes remain local, uncommitted/unpushed. No force push attempted.
- **Daily crawler:** workflow is prepared but not installed/active on GitHub. It now runs in `--no-translate` mode and requires repository-scoped publishing access plus the single `NEDAAM_IMPORT_PRIVATE_KEY` Actions secret.
- **Automatic translation:** deferred by the owner. The workflow no longer requires models, `HF_TOKEN` or the model quality test. New/changed material without bilingual text stays pending. The optional IndicTrans2 adapter remains unverified until future authenticated testing.
- **Real two-account OAuth acceptance:** requires actual human login in two browser profiles. Do not mistake local mock-session tests for this.
- Full agriculture/fisheries/education/housing/pension coverage and complete eligibility/document/appeal rules are not implemented.
- Scanned-PDF OCR, voice, read-aloud and AI situation interpretation are not included.

## Source checks observed

- Kerala government, e-Grantz, Suneethi, pension portal and LSG scheme index were reachable during the initial collection.
- WCD refused automated access; robots/access restrictions were respected.
- The e-services dashboard failed TLS verification from this environment; verification was not disabled.
- Entries requiring unverified extraction/translation are not promoted to the published catalogue. The initial run recorded 23 such items.

See `GITHUB_SETUP.md` and `TRANSLATION.md` for activation steps. No private key or access token should be pasted into chat.
