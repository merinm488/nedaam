# Deployment verification — owner-local snapshots

Verified 30 November 2026.

- Website: https://mer-nedaam.fazt.sh
- Existing app ID: `holm_app_1QwYiYLKg0g9`
- Peer: `zyt-space`
- Generation: **44**
- Runtime mode: **owner-local-snapshot**
- Published combined snapshot: `browser-bb2c6f7e-5c11-4310-8c1d-e98b6b00321b`
- Live schemes/services: **169** (72 existing + 33 Agriculture + 32 STDD + 22 Construction Workers Board + 6 Labour + 4 SHA)
- Configured sources: **12**; contributing sources: **10**. HPWC and Health are blocked; no data is invented for them.
- Publication verification: **2026-11-30T14:13:14.370Z**
- Receipt: `artifacts/pension/published.json`
- Release/rollback files: `artifacts/releases/browser-bb2c6f7e-5c11-4310-8c1d-e98b6b00321b-1796047945891/`

## English reading, authoritative descriptions and collapsed sections (generation 44)

Added 34 full source-bound translations so every current scheme and supplementary reference has English reading. FIMS summaries use the returned Description field, and duplicate/clipped listing teasers no longer appear as benefits above it. Complete original evidence is unchanged. All 31 Suneethi panels, including collapsed sections, are verified against their separate scheme records and anchors. Native closed details retain text and heading boundaries. Normal publication blocks missing English reading; no runtime translation or source networking was added.

All 156 unit tests, the complete local UI suite and all 169 local/live dialogs in both languages at desktop/mobile sizes pass. The independent evidence audit passes for all 34 translations and 47 portal details. Publication deep-compared all live records and the three changed frontend modules match their staged files. Source dates, IDs, rules, application windows and private data remain unchanged. Validation reports zero warnings; the existing large social-preview advisory remains. See [details, limitations, evidence paths and the FIMS Aquaculture/Punargaeham issue](CONTENT_CORRECTIONS.md).

## Department expansion and larger-catalogue delivery (generations 42–43)

Configured all seven requested sites and imported **97 distinct new records** from the five readable sources. Three duplicate references (STDD LIFE, LC agricultural-worker pension and historical LC RSBY/CHIS context for KASP) remain as complete supplementary text under canonical IDs, not extra cards. The raw-DOM audit verifies 100 reviewed records and every previous primary record. All 72 previous published records remain deep-equal after excluding the newly attached supplementary evidence. No bookmark/private-note migration, runtime crawling or invented eligibility/application windows was introduced.

Final collection attempted **637 public page states**, retaining **466 readable bodies**, and downloaded **144 of 160 attempted PDFs** as local supporting evidence. Nine STDD PDFs require OCR. Both blocked sources fail closed at robots checks. Uncollected links, resource-only descriptions, historical plan years and other omissions remain explicit. See [source-by-source scope and limitations](DEPARTMENT_SOURCES.md).

Generation 42 deployed successfully and its 169 live records were verified in a read-only retry after the first verification request timed out. A live dialog run also exposed a 30-second transfer timeout. Generation 43 reduces the normal catalogue response from **3,311,174 to 2,159,152 bytes (34.8%)** by retaining only minimal page identities/counters and a skipped-item count in discovery. Complete scheme records are unchanged; the complete audit remains at `/api/refresh` and was deep-compared live. Catalogue loading/publication verification now allow 90 seconds; private/account timeouts are unchanged. Verification retries do not redeploy. Rollback backups explicitly fetch the full audit.

All **147 unit tests**, the complete local UI regression suite and **all 169 local/live detail dialogs** pass in English/Malayalam at 1440px and 390px. Tests verify full primary and supplementary text, original headings, genuine pension FAQ/document sections, official links, application guidance and no horizontal overflow. Live `app.js`, `styles.css`, `i18n.js` and `lib/source-content.js` match the prepared release. Validation reports zero warnings; the pre-existing large social-preview advisory remains. The general live fixture suite was not rerun; the exhaustive real-data live dialog checks were.

Evidence: `artifacts/department-content-audit.json`, `artifacts/department-probes/{unit-tests-delivery,regression-browser-final,content-browser-final,content-browser-live-final,publication-delivery,verification-delivery-retry}.log`, `artifacts/department-probes/{delivery-size,delivery-verification}.json`, and the release/receipt paths above. The earlier timeout logs are retained, not represented as successful checks.

## Suneethi and FIMS coverage (generation 41)

Adds both requested public portals, **31 Suneethi** schemes/services and **16 FIMS** schemes/services. The local Chromium runs read the two Suneethi pages (all 31 home entries and 31 criteria panels), all 24 linked PDF forms, and the FIMS listing plus all 16 code-specific read-only detail states. Four PDF forms require OCR and remain explicit gaps. New records retain their official languages (Malayalam for Suneethi, English for FIMS) with labelled fallback, unknown application windows and unverified matching rules. See [source scope, safeguards and limitations](SUNEETHI_FIMS_SOURCES.md).

Details preserve complete collected HTML text, original headings, paragraphs, lists and table-cell text; unheaded prose stays under What this scheme offers. All 25 previous published records are deep-equal, preserving source dates, IDs, official survivor-service headings, genuine pension FAQ criteria/document lists/history tables and application reviews. No private-data migration or runtime source networking was introduced.

All **140 unit tests**, the full local browser suite, and **all 72 full-text dialogs** on both local and live sites in English/Malayalam at 1440px and 390px pass. The independent raw-DOM audit verifies every new introduction/detail without relying on the extractor’s output, as well as every unchanged prior record. Publication deep-compared all 72 live records against the prepared snapshot. Live `app.js`, `i18n.js`, `lib/source-content.js` and `refresh.css` match the prepared assets. Validation has zero warnings; the pre-existing 1.7 MB social-preview advisory remains.

Evidence: `artifacts/source-probes/{suneethi-crawl,fims-crawl,unit-final,ui-local,full-content-local,full-content-live,publication}.log`, `artifacts/source-probes/content-audit.json`, and the release directory above. This release ran the full local general regression suite plus targeted exhaustive live dialog checks; it does not claim a new broad live regression-suite run.

## Minimal scheme-type labels (generation 40)

Cards and detail dialogs show **Kerala State** or **Central** only for known classifications, with corresponding short Malayalam labels. Unknown/missing types produce no badge, placeholder or explanation. All three explanatory paragraphs and unused unknown-type translations/styles are removed. This supersedes generation 39’s scope presentation; the complete-source-content correction is unchanged.

All 127 unit tests, the full local browser suite and live checks of all 25 records in English/Malayalam at 1440px and 390px pass. Browser fixtures cover known, unknown and absent classifications. Live `app.js`, `i18n.js` and `refresh.css` match local source. Every scheme record is deep-equal to the previous release, and publication verified all live records. No crawler, classification data, source dates or private storage changed. Validation has zero warnings; the pre-existing social-preview size advisory remains. Logs: `artifacts/scope-label-unit-tests.log`, `artifacts/scope-label-browser-tests.log`, `artifacts/scope-label-publication.log`, and `artifacts/scope-label-live-tests.log`.

## Complete scheme content and source headings (generation 39)

Detail dialogs now render complete collected text, retaining source headings, paragraph order and later information instead of using short card summaries. Unheaded prose stays under “What this scheme offers”; six inferred/duplicated eligibility sections are removed while their information remains in the narrative. Pension FAQ criteria, documents and amount tables are preserved. The old “Scope to confirm” label becomes “Scheme type unconfirmed”, with bilingual explanations distinguishing state/central classification from geographic availability. See the [25-scheme audit and reading rules](SCHEME_CONTENT_AUDIT.md).

Published through the existing scoped `zyt-space` connection, to the same app and host. All 127 unit tests and the full local browser suite pass. Publication verified every complete live scheme record against the prepared snapshot. Live full-text checks opened all 25 dialogs in English/Malayalam at 1440px and 390px, verifying complete body text, official headings, retained pension criteria/application guidance, links, private actions and no horizontal overflow. Live `app.js`, `i18n.js`, `refresh.css` and `lib/source-content.js` exactly match the prepared assets. The separate broad live regression run exceeded its four-minute execution budget without a result; it is not claimed as passed. Validation reports zero warnings; deployment retains the pre-existing 1.7 MB social-preview advisory.

Source wording, collection timestamps, scheme IDs, matching rules and application windows are unchanged. No new crawl or private-data migration was performed. Application classifications remain seven required, one direct-access service and seventeen unknown. Removal of inferred criteria changes six derived record hashes; NORKA and Folklore application reviews were rebound after exact checks of their unchanged evidence. Logs: `artifacts/full-content-publication.log`, `artifacts/full-content-deploy-unit-tests.log`, `artifacts/full-content-live-snapshot-tests.log`, and `artifacts/full-content-live-browser-tests.log`.

## Application-only next steps (generation 38)

The dialog renders “Your next steps” only for schemes with a reviewed, source-bound application requirement. The five pensions, NORKA Industrial Estate and Folklore Academy stipend retain it. The other eighteen records omit its heading, generic guidance and numbered steps. WOMN is a direct-access service; the remaining seventeen have insufficient collected evidence of a formal application process and remain unknown, not asserted application-free. Official links, scheme details, save and note controls remain available. No scheme IDs, text, dates, eligibility rules or application-window values changed; only application-requirement metadata was added.

All 118 automated tests and the full local browser suite pass. Publication verified every complete live record against the prepared snapshot. Live acceptance opened all 25 dialogs in English/Malayalam on desktop/mobile and confirmed exactly seven sections shown and eighteen hidden, with official links/actions retained and no overflow. Deployment validation reports zero warnings. See [classification evidence, fallback rules and maintenance](APPLICATION_GUIDANCE.md).

## Larger-catalogue delivery (generation 37)

Broader live regression runs exposed intermittent 15-second catalogue-transfer timeouts after expanding coverage. Normal discovery now omits duplicated page-audit excerpts/text, reducing the uncompressed API response from **840,065 to 544,267 bytes (35%)**, without removing or changing any scheme, source status, page identity/hash or extraction counter. Full audit text remains in the private published snapshot and read-only `GET /api/refresh`, verified deep-equal to the prepared report. The catalogue-only client timeout is now 30 seconds; private/account timeouts are unchanged. There is no visual redesign.

All 112 automated tests and the full local and live browser suites pass. The completed live suite verified 25 schemes with partial coverage and snapshot `browser-ed4a8835-fb06-4077-9e33-e06a809de23f`. Publication verified every complete live scheme record; targeted live checks cover all eleven additions in both languages on desktop/mobile, search and official links. Live note UI checks use browser-only member fixtures and make no real private-data writes. Multi-source browser fixtures were updated to remove single-source assumptions, and delayed-loading layout assertions wait for fonts instead of measuring font-swap shifts.

## Kerala Government portal schemes (generation 36)

Adds **https://kerala.gov.in/** as the third owner-local source. Run `browser-53628886-accf-4d5a-9ebb-221e2a069338` collected 97 public rendered pages. Exact-source, expiring reviews admit eleven current schemes/support programmes, with official English/Malayalam reading text and available eligibility passages. General news, expired campaigns and unreviewed entries are not automatically imported. Coverage remains bounded and partial. Ten application windows are unknown; the Folklore Academy traditional-arts training stipend notice explicitly extends applications to **10 December 2026**. See [scheme list and activity semantics](KERALA_SOURCE.md).

All fourteen previously live records were deep-compared before deployment and remain unchanged. Publication then verified every complete live record against the prepared 25-scheme snapshot. The compact catalogue is 840,065 bytes, within the 950,000-byte publication limit. All 111 automated tests and the full local browser suite passed, followed by targeted live checks for all eleven additions in both languages on desktop/mobile, search, official links and absence of runtime source requests. Deployment validation reports zero warnings; the pre-existing supplied-preview size advisory remains.

No frontend assets, runtime source networking or private data were changed. Source failure, expired/changed reviews and elapsed deadlines cannot renew activity/open-window claims on processing; retained IDs preserve bookmark/note references.

## Preserve brown hair in the transparent illustration (generation 35)

Corrects the brightness-only background mask that erased brown hair and other dark coloured artwork. The mask now targets only neutral-black exterior matte, retains enclosed dark details and protects foreground interiors before edge blending. Hair is restored from the original, not repainted. The corrected tick and transparent surrounding background remain. The image URL is versioned so visitors do not reuse the broken cutout.

All 103 automated tests and the full local browser suite pass. Live regression checks compare original RGB/alpha at the lady’s and boy’s previously erased hair pixels, including compositing over light and dark page backgrounds on desktop/mobile. Preview artwork, app icons and scheme data remain unchanged. Validation reports zero warnings; the existing preview-size advisory is unchanged.

## Transparent landing artwork (generation 34)

Removes the illustration’s baked-in black matte and rounded frame. The new `hero-art.webp` has transparent surroundings, smooth unmatted edges and no CSS border/background. It retains the full original dimensions, the corrected tick and all other opaque artwork pixels. The preview image, installed icons and scheme catalogue are unchanged.

All 103 automated tests and the full local browser suite pass. Live branding checks confirm transparent corners, preserved opaque art/tick, a frameless layout in English/Malayalam on desktop/mobile in both themes, and unchanged preview/icon assets. Validation has zero warnings; the existing supplied-preview size advisory remains.

## Shortened preview description (generation 33)

The page description, Open Graph description and Twitter description now read: “Discover Kerala government schemes for you and your family. Clear eligibility guidance and official sources.” The language and private-bookmark phrases are removed. All 103 tests pass, and all three descriptions were verified in the live HTML. Preview artwork, icons, frontend layout and scheme data are unchanged.

## Landing illustration, sharing preview and app icons (generations 31–32)

Replaces the landing image placeholder with the owner-supplied illustration. Only the mirrored tick inside its green badge is corrected: 742 changed pixels within a 40 × 26px region; all other decoded photo pixels are unchanged. Generation 32 uses lossless WebP rather than the initial PNG, halving its size without changing any pixels. The image retains its dimensions/aspect ratio and colours in both themes.

The supplied Nedaam preview is served unchanged with explicit Open Graph/Twitter metadata on the app’s own host, replacing the host-level Holm preview. The existing Nedaam logo now supplies Apple, standard and maskable install icons, a custom root manifest and the canonical Holm symbol. Existing installed icons and previously shared links may need their platform caches refreshed. See [asset preparation and provenance](BRANDING.md).

All 103 automated tests and the full local browser suite pass. Live browser checks verify the corrected tick/pixel preservation, exact supplied preview hash, single custom social tags, installed icon assets, and uncropped mobile/desktop images in English/Malayalam and light/dark mode. Scheme data is unchanged. Validation reports zero warnings; deployment has one advisory for retaining the supplied 1.7 MB social preview at its original size.

## Hide unavailable scheme sections (generation 30)

Scheme dialogs omit eligibility and document sections, including their headings, when no information is available. The “not collected yet” and unverified-document placeholders are no longer rendered. Empty benefit sections are also omitted, while available amount-history tables remain visible. Meaningful personal rule checks can still appear separately without inventing an eligibility-criteria section. General guidance, official links, notes and bookmarks remain available.

All 100 automated tests and the full local browser suite pass. New browser fixtures cover empty/whitespace content, collected details, legacy/language fallback, history-only content and personalized checks. Read-only live checks pass for all 14 schemes in English/Malayalam on desktop/mobile. The complete live catalogue is deep-equal to the pre-release catalogue; this is a presentation-only change. Deployment validation reports zero warnings.

## English descriptions for LSG schemes (generation 29)

Fixes the translation step’s pension-only filter and its all-or-nothing English check. An existing native English title no longer prevents filling missing English summaries/descriptions. Eight LSG records now use prepared English translations bound to their exact collected Malayalam evidence; Ayyankali’s native English remains unchanged. Partial-translation provenance identifies generated fields so stale translations can be removed without erasing official English titles. Source dates, Malayalam originals, eligibility metadata and all pension records are preserved. No frontend design changes or runtime translation service were added.

All 100 automated tests and the full local browser suite pass; deployment validation reports zero warnings. Complete live scheme records match the staged snapshot. Live browser checks cover every LSG card and detail dialog in English, switching to Malayalam and back through the language setting, and English persistence after reload on desktop and mobile. Deployed CSS still matches the prepared design.

## LSG Kerala source (generation 28)

Adds `https://lsgkerala.gov.in/en/schemes` and its Malayalam counterpart to the owner-local collector. Twenty source pages yielded nine additional schemes; name-only entries and unavailable language/eligibility details remain explicit gaps. Existing pension records and collection dates are preserved. No runtime crawler or additional host permission is deployed, and private bookmarks/notes are unchanged.

The prepared release passed 93 automated tests, the full local browser suite and real-catalogue desktop/mobile checks. Deployment validation reported zero warnings. Publication verified every complete live scheme record against the prepared snapshot. Read-only live browser checks then verified 14 cards, nine LSG records, two source cards, working LSG detail links, and overflow-free desktop/mobile layouts in English/Malayalam. Deployed CSS matches the prepared frontend; the existing design is preserved. Saved note icons include the previously requested bookmark-matching colour fill.

## Backdrop dismissal, pension history tables and Last updated

Generation 27 adds click/tap-outside dismissal for scheme dialogs through the existing close/unsaved-note guard. Bounds checks distinguish the backdrop from dialog padding/scrollbars. A pointer press must start outside, preventing accidental closure when dragging text out of the dialog; cancelled pointer gestures do not dismiss it. Close-button and Escape behavior remain.

Pension history uses semantic tables with source headings, column scopes, captions and keyboard-accessible horizontal scrolling. No column names/counts are hardcoded. Additional columns expand every row; short rows retain empty cells, zero values remain zero, and unlabelled extra columns receive localized generic headings. The crawler preserves cells as optional structured `table` metadata, validated and included in record hashes. Legacy joined-row text remains readable; non-table paragraphs stay as text. Source text is always escaped.

The existing run was reprocessed offline, producing ten bilingual history tables from the same hash-checked HTML. Live verification confirms each structured table reconstructs its exact previous text and that every scheme is otherwise unchanged after excluding the added table field and derived record hash. Run ID, source dates, criteria, checklists, translations and private data are unchanged; this is not a new crawl.

The footer label is now Last updated, with Malayalam translation. The mobile Malayalam date row reserves three lines so loading the date does not shift the footer.

All **84 automated tests**, full local/live browser suites and validation (zero warnings) pass. Browser checks cover English/Malayalam, light/dark, desktop/mobile, touch backdrop dismissal, inside clicks/text drags, note protection, added columns/rows, header-cell alignment, missing cells, escaped markup and overflow containment. All five real schemes’ table cells were checked against the published data. Logs are under `artifacts/dialog-table-*`.

## Note icon and matching official-link buttons (generation 26)

Generation 26 restores note editing behind a pencil/note icon immediately beside the bookmark on scheme cards and in details. The icon opens a compact, initially hidden editor below the detail action row; Saved note previews open that same editor. Existing notes remain editable, a note indicator distinguishes saved notes, and saving a first note also bookmarks the scheme. Guests receive a sign-in prompt; loading/error states do not expose an empty editable version of an existing note. Unsaved-close/toggle/reload protection, language-switch draft preservation, duplicate-save protection, version conflicts and escaped rendering are covered by browser tests.

The unknown application-window notice is removed; a real deadline still renders when present. Open official portal and Read official criteria now use identical primary-button styles, equal dimensions, and a responsive two-column/stacked layout.

All 79 automated tests and full local/live browser suites pass. Note checks cover English/Malayalam at desktop/mobile widths using browser-only member fixtures against live assets, never writes to real member storage. Local integration also exercises the actual private-note API and two-user isolation. Validation reports zero warnings. The complete live catalogue is deep-equal to the pre-release catalogue: no source crawl, rule change or private-data migration occurred. Logs are under `artifacts/note-icon-*`.

## Scheme-specific FAQ details and simplified scheme dialog (generation 25)

Generation 25 fixes two collection defects: the FAQ criteria/document lists are outside the overview’s `#content-page`, and public detail controls use ASP.NET UpdatePanel XHR rather than navigation. The collector now waits for the exact allowlisted POST response and completed DOM update. It still refuses arbitrary POSTs, citizen records and other hosts. Offline processing re-reads hash-checked evidence and extracts only the specific FAQ controls, never the overview as scheme criteria.

The new source run collected 42/43 page states and downloaded 14/15 PDFs. All five pensions have official English/Malayalam criteria and Malayalam document lists, with source-bound English document translations. Criteria counts are 19/17/16/18/20; document counts are 9/8/9/9/10. Original source wording (including duplicated entries/qualifiers) is preserved. Coverage remains partial because the English overview, an oversized PDF and other collection/extraction gaps remain unresolved. Neither parsed paragraphs nor translations assert complete machine eligibility rules.

The dialog shows criteria and documents immediately, with optional pension amount history. The finder button, source-host/date/verification/excerpt block and note editor are removed. Existing private notes are not deleted; Saved previews and authenticated API isolation remain. Discover’s badge now says “Source fetched” and explains its limited meaning; a personal matching status is not shown when simply browsing without a profile.

All 79 automated tests, full local/live browser suites and bilingual desktop/mobile checks of every real scheme pass. Tests cover per-scheme extraction, overview-only rejection, XHR restrictions, translation provenance/staleness/native-English precedence, numbered-list rendering, removed UI, no nested checklist scrolling and private-note preservation. Deployment validation reports zero warnings. Complete live scheme records were verified against the staged snapshot. Screenshots and logs are under `artifacts/screenshots/faq-details-*` and `artifacts/faq-fix-*`.

## Earlier releases (historical)

The entries below describe the state at those releases, not current source coverage.

## Sources footer stays at the viewport bottom

Generation 24 gives Sources a viewport-height flex layout. Short, empty and failed-loading source lists keep the footer at the bottom; longer content naturally pushes it below the viewport, without a fixed overlay. The catalogue update row remains directly above the footer. This layout is scoped to Sources, so home-page spacing and other pages are unchanged.

All 76 automated tests and the full local browser suite pass. Live Sources checks pass in English/Malayalam at 1440×1000, 768×1024, 390×844 and 360×900, plus browser-only empty, long, failed and retried source-list fixtures. The footer does not overlap content, and leaving Sources removes the scoped layout. Live app.js and styles.css match source; deployment validation reports zero warnings. Scheme data and crawler scope are unchanged.

## Privacy removed and stronger saved bookmarks

Generation 23 removes the Privacy page, its English/Malayalam copy and footer link; old #privacy links return to the home page. The footer now has only Sources at the right, without a separator. The disclaimer and catalogue date remain unchanged.

Saved bookmarks use a solid dark-green glyph, stronger border and contrasting selected background in both light and dark themes. Unsaved bookmarks remain outlined. The same styling applies to Discover cards, Saved cards and scheme-detail buttons; aria-pressed and localized labels are preserved. No bookmark or private-note storage behavior changes.

All 76 automated tests and local/live browser suites pass. Browser-only member/bookmark fixtures verify save/remove transitions, reload persistence, hover, card/detail/Saved synchronization, dark glyph luminance and at least 4.5:1 glyph-to-background contrast in both languages at desktop/mobile widths. No live member data was written by these fixtures. Live app.js, i18n.js, styles.css and theme.css match source. The full live catalogue and source history are unchanged; deployment validation reported zero warnings.

## Website-only Sources page

Generation 22 simplifies Sources to its heading and one Sevana Pension card linking to the main website. The snapshot panel, introductory/collection-scope copy, last-checked/attempted timestamps, source-status badge and per-page crawl report (including HTTP codes, failures and hashes) are no longer rendered. A later failed page does not hide a source with retained scheme data or a successful collection timestamp; never-collected sources without retained data are omitted.

This is a UI-only change. The crawler still visits its configured relevant pages; no crawler configuration or source record was modified. Live catalogue JSON, including all scheme records, source timestamps, failure history and coverage notes, is deep-equal to the pre-deployment response. The footer and catalogue update date remain unchanged.

All 76 automated tests and local/live browser suites pass. Sources checks cover English/Malayalam at 1440, 768, 390 and 360px, dark-theme readability, retained sources after 403 failures, inaccessible-only source omission, loading and retry. The live app.js matches source; deployment validation reported zero warnings.

## Footer disclaimer and grouped links

Generation 21 moves the unchanged disclaimer inside the footer, left-aligned. The footer links now read “Sources · Privacy”, grouped at the right with an accessible decorative dot and 44px touch targets. Malayalam labels are shortened too. On narrow screens the links stay together at the right below the left-aligned disclaimer.

The catalogue update date remains in its existing right-aligned row above the footer. Its text and bounding box were compared with the previous live version at 1440, 768, 390 and 360px in both languages: unchanged within subpixel rounding. Date formatting, source timestamps and scheme records are unchanged.

All 76 automated tests and local/live browser suites pass, including footer placement, navigation, responsive layouts, dark-theme readability and asynchronous date loading. Live app.js, i18n.js and styles.css match source. Deployment validation reported zero warnings.

## Your Sign-ins and Google profile avatar

Generation 20 renames the avatar dropdown's Account link to “Your Sign-ins” (with Malayalam translation), retaining its existing account-management destination. The avatar button uses the authenticated member's `picture` from `/api/me`, including Google profile photos. It retains the generic icon while loading, for missing/invalid/broken photos, and after sign-out/session expiry. Background account loading preserves menu state, keyboard focus and the 44px button size.

The image CSP additionally permits HTTPS Google user-content hosts only; scripts, connection policy and backend networking permissions are unchanged. Photo URLs reject credentials and untrusted external hosts; images send no page referrer. No identity provider, profile storage or private data is modified.

All 76 automated tests and local/live browser suites pass. Browser-only member/photo fixtures verify the avatar against deployed assets and the actual live CSP, in both languages, light/dark themes and desktop/mobile layouts; no real Google OAuth sign-in was performed. Tests cover loading, fallback, sign-out, session expiry and the unchanged Your Sign-ins destination. The existing footer-layout test now waits for fonts before measuring. Live application, translations, CSS and avatar module match source. Deployment validation reports zero warnings; catalogue records and source timestamps are unchanged.

## Signed-in Saved subtitle removed

Generation 19 removes the subtitle below “A place for your next steps.” in English and Malayalam, including loading/error headings. Saved schemes, private notes and the signed-out page are unchanged. All 72 automated tests pass; the local browser suite passes on rerun, including signed-in desktop/mobile subtitle and note-preservation checks (the initial run hit an unrelated footer-position assertion). Live `app.js` and `i18n.js` match local source. Deployment validation reported zero warnings; scheme records and source timestamps are unchanged.

## Theme divider restored

Generation 18 restores the horizontal divider above Theme in the avatar dropdown. Sign in remains last. The local browser suite passes; live CSS matches local source, and the divider was verified in light/dark themes, English/Malayalam and desktop/mobile layouts. Deployment validation reported zero warnings; scheme data is unchanged.

## Shared footer row and signed-out Saved layout

Generation 17 keeps the disclaimer left-aligned and moves the actual catalogue update date to the right on the same row above the footer, including mobile layouts. The date updates when catalogue data arrives without replacing the page or disturbing focus. The former Discover date caption is removed.

How it works is removed from the menu, footer and page routing; old `#how` links return to the home page. The footer now contains only Our sources and Your privacy. The signed-out Saved page removes its Saved schemes eyebrow, bookmark icon and account-free exploration sentence. Sign in and Explore all schemes are centered in a compact vertical action group beneath the heading and shortened description.

All 72 automated tests, local/live English/Malayalam desktop/mobile browser checks, native live search checks and private-data regression tests pass. Live `app.js`, `styles.css` and `i18n.js` match local source. Validation reported zero warnings. The same five scheme records, original source timestamp and private member storage are unchanged.

## Dropdown, finder and live Discover search

Generation 16 deploys all pending UI changes:

- Sign in is last in the avatar dropdown, after Theme; the divider above Theme is removed.
- The three requested privacy/help messages are removed from the benefits finder. Continue remains right-aligned.
- The results-page subtitle and incomplete-criteria banner are removed, with spacing preserved and long Malayalam headings wrapping on mobile.
- Discover no longer repeats the disclaimer in its sidebar; the footer disclaimer is unchanged.
- Scheme search filters immediately as the user types, without a separate Search button. The native clear cross restores the list and removes search suggestions while preserving independently selected filters. Typing, caret position and queries entered during loading remain intact.
- All 72 automated tests and local/live browser suites pass, including English/Malayalam desktop/mobile search, native clear clicks, menu order and finder cleanup. Live `app.js`, `styles.css` and `theme.css` exactly match local source.
- Deployment validation reported zero warnings; the existing app/host now serves generation 16. Five scheme records, source timestamps and member-private storage are unchanged.

## Dark theme and non-blocking loading

Generation 15 deploys all pending theme and loading improvements:

- Light / Auto / Dark icon selector inside the avatar dropdown; saved preference applies before paint, follows live system changes in Auto mode, and synchronizes across tabs.
- Dark palette covers pages, forms, dialogs, cards, source reports and the 404 page. English and Malayalam controls remain accessible on desktop/mobile.
- Home renders immediately instead of waiting for catalogue/account/saved requests. The initial HTML reserves the page layout while modules download, without an isolated loading message or premature footer.
- Data-dependent panels use content-shaped placeholders. Public and private requests load independently, time out after 15 seconds, and expose scoped retry controls. Background responses preserve drafts, keyboard focus and reading position.
- All 72 automated tests and local/live browser suites pass, including delayed/failed requests, theme persistence, keyboard interaction, mobile layout and existing translation/private-note checks. Live theme, loading and application assets match the local deployed source.
- Validation reported zero warnings; 20 allowlisted files were deployed. Existing five scheme records, source timestamps and member-private storage are unchanged. No new source crawl or permission change occurred.

## Landing-page cleanup

Generation 14 removes stacked category-section/main bottom padding and the home-page minimum-height constraint. The disclaimer now follows the support cards with only 16–18px spacing. Other pages retain their existing layout. All 66 automated tests and local/live browser checks pass, including the card-to-disclaimer gap on desktop/mobile in both languages.

Generation 13 moves “For you. For your family. For a better tomorrow.” from the bottom strip to the hero eyebrow, replacing “A LITTLE GUIDANCE. MORE POSSIBILITIES.” The Malayalam counterpart moves too. Only the disclaimer remains above the compact links-only footer. Local/live browser checks confirm a single tagline in the hero in both languages; all 66 automated tests pass.

Generation 12 removes the footer logo/name and support sentence. Only Our sources, Your privacy and How it works remain, evenly distributed in one row. The disclaimer and tagline stay above the footer. Reduced padding yields a slim footer while retaining 44px touch targets. Local/live browser checks verify the three-column layout in English and Malayalam on desktop/mobile, and all 66 automated tests pass.

Generation 11 moves the disclaimer and “For you. For your family. For a better tomorrow.” into a separate strip immediately above the footer. The brand-and-links footer is shorter, with reduced vertical padding, tighter spacing and no internal divider. Local/live browser checks confirm content order and compact desktop/mobile footers in both languages. All 66 automated tests pass; source data is unchanged.

Generation 10 restores the left-aligned, two-column hero with an empty image placeholder on the right (stacked on mobile). The description begins “Discover Kerala government schemes…”; its introductory phrase, the landing privacy caption and the three-step ribbon are removed. The steps remain on How it works. The avatar menu order is now Language, How it works, Saved schemes, Sign in (or Account, then Sign out). Local responsive checks pass at seven widths in both languages; local and live browser suites pass.

Generation 9 removes the source snapshot panel, collection-scope ribbon, hero illustration and featured Discover cards from the landing page. Snapshot details remain under Our sources. The header avatar contains Sign in (or Account/Sign out), How it works, Saved schemes and the language selector. Discover remains a separate tab. The footer now reads “For you. For your family. For a better tomorrow.” with a Malayalam counterpart.

Local and live Playwright checks pass for the simplified landing page, keyboard/outside-click menu dismissal, guest/member actions, language persistence and mobile menu bounds. All 66 automated tests pass; deployment validation reports zero warnings. Scheme records, source timestamps and collection status are unchanged.

## English scheme content

The owner clarified that the English view on the government site came from the browser's address-bar translation feature. It was not a separate government-authored English overview.

Generation 8 retains the source-hash-bound English translations added in generation 7, but removes visible AI labels from cards and summary sections at the owner’s request. Expanded source excerpts use neutral translation wording and retain Malayalam originals. Internal machine-translation provenance, original source links and all scheme content are unchanged. Four legacy criteria-table excerpts have translations; the fifth record’s already-English source excerpt remains original English.

The original source URLs, hashes, collection times, Malayalam text, eligibility rules, application steps and verification status are preserved. All five records still have `rulesComplete: false`. Translation does not constitute a new collection or verified eligibility. Source links for translated text point to the real Malayalam source, not to the broken English overview URL.

There is no live translation backend, browser translation widget or new paid API integration. Visitor answers and notes do not enter translation processing. Details and maintenance: [TRANSLATION.md](TRANSLATION.md).

## What was verified

- **66 automated tests pass**, covering source policy, extraction, source integrity, exact-match translation caching, stale-translation removal, numerical safeguards, official-English precedence, packaging and private notes.
- `npm run publish` validated the staged app with zero warnings and deployed to the same app/host. It verified run ID, source timestamp, record count and **complete scheme records**, including all English fields and translation provenance.
- Live API inspection confirms all five English scheme fields are populated and labelled `machine`, with Malayalam marked `original`.
- Local and live Playwright checks pass for language switching, translated scheme content, absence of AI labels, neutral source notes, retained Malayalam originals, persistence, source links, mobile widths of 390px/360px and no visitor-triggered crawling.
- `POST /api/refresh` remains 410; `GET /api/refresh` reports the published source snapshot.
- Anonymous private-note access remains 401; missing API/page routes remain 404.
- Local two-user tests preserve note isolation and HTML escaping. Real human sign-in acceptance remains separate.
- Only public assets, bundled API, the enriched catalogue and app configuration were staged (17 files). No raw HTML/PDFs, Python environment, browser context, fixture, translation backend or private key was deployed.
- No network permission was granted or broadened. `holm.json` still has no `net.hosts` declaration.

## Source provenance and collection limitations

The underlying five-record data is the real earlier local HTTPS diagnostic—not fixture data and not a newly completed headless-browser crawl. Its original evidence remains under `artifacts/pension/recovered/`. The canonical source catalogue still has the original Malayalam-only overview fields; building adds the matching English cache to the deployment copy.

Earlier custom NedaamBot User-Agent requests received a 403 maintenance page. Follow-up checks with the installed Chromium's native identity returned 200 for the Malayalam overview, actual English homepage (`/index_en.aspx`), English FAQs and robots.txt (`User-agent: * / Allow: /`). The crawler configuration was corrected without stealth, imported user sessions or TLS exceptions.

The English homepage's own `/SchemesEng.aspx` link still redirected to the source's error page during checks. Nedaam's translated English no longer depends on that page.

Native-browser run `browser-3a01a292-c258-48fc-ad2e-8ea5a0795f53` read 20 public pages successfully but was explicitly stopped after repeated public detail-control navigation timeouts. It is marked failed with an owner-interruption note and was not processed or published. Complete live detail-control/PDF collection still needs work. The published notice explains the historical collection and these coverage limits without claiming a portal-wide outage.

Current collection instructions: [MANUAL_REFRESH.md](MANUAL_REFRESH.md). Archived Holm-runtime/GitHub-import and gated-model instructions do not apply.
