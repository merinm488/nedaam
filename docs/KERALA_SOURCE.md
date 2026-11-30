# Kerala Government portal source

## Refresh

```sh
npm run crawl -- --source kerala
# Review candidates before importing new/changed schemes (see below).
npm run process -- --source kerala
npm run build
npm test
# npm run publish  # Updates the existing Nedaam website after validation
```

The default crawl/process/refresh commands include all three configured sources. Selective Kerala updates preserve pension and LSG records, IDs, language versions and collection dates. The website still uses a deployed snapshot; visitors do not crawl government sites. Bookmarks and private notes are not migrated or cleared.

## Scope and evidence

- Source: **https://kerala.gov.in/** (`kerala`).
- Read-only, same-origin public GETs: home, the first **three** Initiatives listing pages, the first News and Announcements page, and their linked `articledetail/<id>/0|1` and `whatsnewdetailwise/<id>` pages.
- Already reviewed scheme URLs are also seeded in both languages, so rolling indexes do not hide them on later refreshes. This includes expired reviews to collect fresh evidence for reassessment; fetching them does not renew their status. The same 100-page cap applies.
- Both official language links are collected: `?lan=en` and `?lan=mal`. Actual text language, not the query parameter, determines its language in Nedaam.
- Listing fragments use the same `X-Requested-With: XMLHttpRequest` header as the portal's public Load more button. They are navigated/rendered by Chromium and saved as HTML evidence. There is no unrestricted XHR or script execution for this adapter.
- Maximum 100 page attempts, depth 3, no PDFs, 15 minutes, two-second minimum pacing, TLS verification and public DNS checks. Other hosts (including linked department portals), applications, logins, citizen data and forms are outside scope.
- The portal returns a real **HTTP 404 with an HTML body** for `robots.txt`. This means no robots policy. The shared crawler now correctly accepts 404/410 bodies; HTML served as HTTP 200, access refusals and server errors still fail closed. NedaamBot and HeadlessChrome rules apply when a policy exists.
- Only the article title/body and source last-updated date are extracted. Menus, related-article sidebars, share controls, article numbers and website-wide footer dates are not scheme evidence.
- Raw evidence and hashes live in `artifacts/kerala/runs/<run-id>/`; offline processing reparses and hash-checks each successful page. Existing publication paths under `artifacts/pension/` remain unchanged.

## What “current” means

A recent article is **not automatically an active scheme**. `config/kerala-scheme-reviews.json` is an AI-assisted source-text review manifest, not a government eligibility decision. Each admitted record has:

1. A reviewed official article describing a scheme/support programme as launched, operating or being implemented (or explicitly inviting applications).
2. An exact quoted statement supporting that conclusion, exact title/body hashes for the English and Malayalam evidence, and a source update within 90 days of processing.
3. A review timestamp and expiry (30 days for the initial ongoing-scheme reviews; never more than 90 days). Changing source text invalidates its review; a page fetch does not silently renew activity evidence.
4. Verbatim short summaries for cards, with complete collected article text and source headings for details. Only explicitly headed source sections populate eligibility/checklist fields; an unheaded beneficiary description is general scheme information. Missing requirements/documents are not invented. `rulesComplete` remains false and `lastVerifiedAt` remains null. See the [content audit and correction](SCHEME_CONTENT_AUDIT.md).

`activity.status: reported_active` means **reported ongoing in the reviewed source**, not independently verified service availability, statewide rollout, or an open application window. Pilot/location restrictions remain in the reading text. Ten initial programmes have `applicationStatus: unknown`. Only the Folklore Academy stipend has an explicit reviewed current application notice and deadline, so it is marked open as of collection.

The stipend notice specifies **10 December 2026**, without a cutoff time. Its stored deadline uses the end of that Kerala calendar day for sorting, with `deadlinePrecision: day`; this is not a source-confirmed time. Confirm submission arrangements with the Academy. Processing after the deadline will not import it as active; an existing record is retained as closed to preserve saved references.

Expired reviews, changed evidence and missing pages cannot create new active records. Previously imported records are retained with their original dates and `verification: changed`, `activity.status: unverified`; they are not silently deleted or renewed. A failed source refresh also withdraws its activity/open-window assertions. All-source failure or tampered evidence cannot replace the last good snapshot.

Normal discovery omits duplicated crawl-report excerpts to keep the three-source catalogue responsive; complete scheme records are unchanged. Full audit text remains in the local/published snapshot and read-only `GET /api/refresh`. The client allows up to 30 seconds for catalogue delivery on slower connections.

The catalogue is owner-refreshed, not a live application-status monitor. Review validity is explicit metadata, not a promise that a department will accept an application until the next crawl.

## Initial additions — reviewed 30 November 2026

| Scheme/support programme | Source-reported support |
| --- | --- |
| Kerala Folklore Academy traditional-arts training stipend | One-year stipend for students aged 10–17; application deadline extended to 10 December 2026 |
| SPEAK UP TO STAND UP | Survivor rehabilitation, counselling, legal aid, education and livelihood support; selected-district pilot |
| Students’ Savings Scheme | Savings for Classes 1–12 in government/aided schools, with Treasury-rate interest |
| Kudumbashree @ Campus | Skills, enterprise development and financial self-reliance for female college students |
| NORKA Private Industrial Estate Scheme | Up to ₹3 crore in infrastructure assistance, subject to the source's land/project conditions |
| KSRTC Vijnana Darshini | Affordable educational excursions for schools/colleges; initial Thiruvananthapuram packages |
| Anuyathra Rhythm | Performance platforms and income opportunities for artists with disabilities |
| Panchami Gramam | Infrastructure development for eligible Scheduled Caste settlements; up to ₹40 lakh per selected village, not a household cash grant |
| Elderly Neighbourhood Support Network | Home-based assistance for people above 60, particularly those alone, bedridden or with disabilities |
| Honor a Home | Partnerships between care homes, educational institutions and community groups to support older people |
| WOMN | Menstrual-hygiene vending/disposal facilities; pilot in 14 KSRTC centres, three napkins for ₹10 |

All eleven have official English and Malayalam content. Their official article links remain the source/application-information links; linked third-party application sites are not presented as crawled or verified.

The accepted run is `browser-53628886-accf-4d5a-9ebb-221e2a069338`: **97 successful rendered pages**, comprising nine indexes and 44 bilingual detail pairs. Processing adds **11 records**, giving **25 total across three sources**. The other 33 detail pairs are not admitted as current schemes: they include general news, services, competitions, an expired October campaign and announcements without sufficient reviewed scheme evidence. Missing eligibility information, unreviewed candidates and bounded older-listing coverage remain explicit processing gaps. This is **not an exhaustive list of every currently active Kerala scheme**, and it does not reclassify the existing 14 pension/LSG records as currently open.

## Maintaining the review manifest

1. Read the successful run's full article evidence and `processed.json` candidates. Do not infer activity from a title, search snippet or footer date.
2. Check launch/implementation/application statements, pilot restrictions and any closing date. Exclude expired notices and planned-only projects. Check against existing pension, LSG and Kerala scheme IDs to avoid adding another article about the same benefit as a new scheme.
3. Retain an existing scheme ID when reviewing an updated article about that scheme. Use a new stable `kerala-...` ID only for a genuinely new scheme.
4. Compute `reviewHash(page)` from `scripts/process/kerala.mjs` using the freshly extracted title and body. Review each language; don't transplant an old hash onto changed text.
5. Store verbatim `evidence` and `summary.en/ml`. Keep the full article and its source headings; summaries are only for cards. Do not select arbitrary prose as eligibility or documents: extraction requires an explicit source heading. Legacy optional review quotations are checked against the text but cannot create such sections. Record a genuine review timestamp and bounded expiry. An explicit `applicationWindow` must contain a reviewed date and source quote; it is not inferred from “can apply”.
6. Reprocess, inspect pending items, run tests/build and publish separately. The manifest never substitutes for a successful, hash-checked local crawl.
