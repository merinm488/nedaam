# Full scheme-content audit and correction

## Status

Published as **generation 39** on **30 November 2026**, verified **2026-11-30T12:12:16.365Z**, at https://mer-nedaam.fazt.sh. Snapshot: `browser-4caf623c-c336-4390-b2c2-484f5e0894c0`. Publication verified every complete live record. All 127 unit tests, the full local browser suite and live full-text checks of all 25 dialogs in both languages on desktop/mobile pass. Live frontend assets match the prepared files. The separate broad live regression run exceeded its four-minute execution budget; it is not counted as passed. This is an offline correction using the existing hash-checked official HTML evidence, not a new crawl or a claim to have read all linked documents/department portals.

## Findings

The detail dialog used `summary`, even though `sourceText` already held the complete collected article. Source headings/paragraph boundaries were not passed into the reading view. Kerala review selections also promoted unheaded descriptive passages to `criteriaText`, sometimes repeating the summary word for word.

Compared with the generation-38 published catalogue:

- **21 records** omitted some collected original-language body text from the detail view.
- **3 additional records** had complete Malayalam descriptions but shortened English summaries instead of their available full translations.
- **24 of 25 records** therefore did not display their full available text in at least one language.
- **6 records** repeated unheaded prose as eligibility. The Folklore Academy notice had no omitted article text; its problem was duplication under an inferred eligibility heading.

“Missing” means a source body block was not fully represented in the previous summary/criteria/document display. A partially quoted or condensed paragraph counts as incomplete; this is a text-completeness audit, not a claim that every sentence contained a different benefit.

### Kerala Government articles

| Scheme | Examples of previously undisplayed/incomplete content |
| --- | --- |
| [SPEAK UP TO STAND UP](https://kerala.gov.in/articledetail/MTEyOTk3NDU5MS4yNA==/0?lan=en) | Individual survivor plans and consent; coordinated services; the detailed service paragraphs. Original “Key Approaches of the Initiative”, “Key Services for Survivors” and other headings were lost. |
| [Honor a Home](https://kerala.gov.in/articledetail/MTEwODk2MTU4MS42NA==/0?lan=en) | Institutional coordination; “One Student, One Elderly Friend”; “Empowerment through Digital Literacy”; additional activities and concluding explanation. |
| [Students’ Savings Scheme](https://kerala.gov.in/articledetail/MTEyNzM0Nzk2NS4wNA==/0?lan=en) | Implementing departments, Treasury/passbook process, portal services, school/teacher login arrangements. |
| [Kudumbashree @ Campus](https://kerala.gov.in/articledetail/MTEyNjgyMjYzOS44/0?lan=en) | Training sectors, practical professional experience, digital/enterprise participation and later explanatory paragraphs. |
| [NORKA Private Industrial Estate](https://kerala.gov.in/articledetail/MTExODk0Mjc2MS4y/0?lan=en) | Reimbursement mechanism, single-window clearances/building relaxations, implementation/contact guidance and concluding explanation. |
| [KSRTC Vijnana Darshini](https://kerala.gov.in/articledetail/MTExNjg0MTQ2MC4yNA==/0?lan=en) | Destinations, bus capacity, learning objectives and district booking/contact numbers. |
| [Anuyathra Rhythm](https://kerala.gov.in/articledetail/MTExNjMxNjEzNQ==/0?lan=en) | District troupe formation, training/ongoing guidance and later explanation of the initiative. |
| [Panchami Gramam](https://kerala.gov.in/articledetail/MTExNTI2NTQ4NC41Mg==/0?lan=en) | Detailed infrastructure components, later paragraphs and original selection/infrastructure headings. |
| [Elderly Neighbourhood Support Network](https://kerala.gov.in/articledetail/MTEwOTQ4NjkwNi44OA==/0?lan=en) | Three-tier committees, volunteer arrangements, home-visit services and dashboard monitoring. |
| [WOMN](https://kerala.gov.in/articledetail/MTEwNzkxMDkzMS4xNg==/0?lan=en) | Scientific disposal/incinerators, women-friendly public spaces and further explanations under the official headings. |

All ten have incomplete native text in the previous view. The remaining Kerala article, the **Folklore Academy traditional-arts training stipend**, is already a short one-paragraph notice. It now appears once, not again as eligibility.

### Other sources

Original-language omissions also affected:

- **LIFE**, **Indira Awas Yojana**, **PMAY (Urban)**, **PMAY (Gramin)**, **Rajiv Awas Yojana**, and **Ayyankali Urban Employment Guarantee Scheme**. Later housing phases/statistics, funding/implementation details, scheme changes or later employment paragraphs were shortened or absent. English-route Ayyankali has less information than its Malayalam counterpart; each official version is retained as written, not silently combined or retranslated.
- All five **Sevana pensions**: Agricultural Labour; National Old Age; National Disability; Unmarried Women over 50; National Widow. The 900-character summary cutoff hid later procedure/appeal passages. Their separately collected, explicitly labelled FAQ criteria, documents and amount tables remain intact.

The **EMS Housing Scheme**, **Basic Service for the Urban Poor (BSUP)** and **Integrated Housing and Slum Development Programme (IHSDP)** already displayed their complete Malayalam body, but showed shorter English summaries despite having full cached English translations.

### Inferred eligibility removed

Students’ Savings Scheme; Kudumbashree @ Campus; NORKA Private Industrial Estate; Panchami Gramam; Elderly Neighbourhood Support Network; Folklore Academy training stipend.

Their beneficiary, age, land-area and other conditions are **not deleted**. They remain in the complete source narrative, under its original headings where present. They are simply no longer relabelled as a separate eligibility section without an explicit source heading.

## Reading/extraction rules

1. Cards continue to use short summaries. Detail dialogs use complete `sourceText` in the selected language.
2. Unheaded introductory/general prose appears under **What this scheme offers**. Each explicit source heading gets its own section, in source order, with its original wording. Native English and Malayalam can legitimately have different headings and paragraph counts.
3. Recognise HTML `h1`–`h6` and standalone bold paragraph headings, including the Kerala portal’s `<p><strong>…</strong></p>`. Inline emphasis and bold multi-line contact lists are not headings. Do not classify prose by topic/keywords alone.
4. Preserve paragraph/list order, repeated source items and `<br>` boundaries. Do not duplicate nested parent/child text. Offset-based `sourceStructure` refers to exact `sourceText`; validation rejects omitted non-whitespace text, overlapping/out-of-bounds ranges and unsupported block kinds. Stale/legacy formatting falls back to the full text, never a shorter summary.
5. For Kerala/LSG, only explicitly headed eligibility/document sections populate extraction fields. Render these in their source positions, not again under generic UI headings. Successfully read unheaded LSG content withdraws earlier criteria/checklists. Separately collected pension FAQ controls retain their genuine headings.
6. Cached translations remain bound to exact originals. Full translation paragraphs are displayed; the five existing pension translations have source-bound formatting for “Procedure.” without changing any translated wording. Native text always wins. Unknown/changed source text never inherits a stale translation.
7. Oversized/unsupported LSG and Kerala article bodies are reported and retained/reviewed rather than published as silently truncated new descriptions. This does not remove pre-existing crawler/network/document coverage limits.
8. Source HTML is never injected into the dialog. All heading/body strings are escaped. Official links and private bookmark/note controls remain available.

Raw source text, source dates, IDs, rules and application windows are unchanged. Removing six inferred criteria fields changes their derived record hashes. The NORKA and Folklore application-review hashes were rebound only after exact comparison of their unchanged full source text, titles, dates and application quotations. Application requirements remain **seven required**, **one direct-access service (WOMN)** and **seventeen unknown**. This is not a new activity review or renewal of application windows.

## Scope labels

`scope` is the catalogue’s **state/central scheme classification**, not geographic rollout or personal eligibility:

- **Kerala State**: classified as a state programme; pilot districts, institutional limits and other restrictions still apply.
- **Central**: classified as a central programme; Kerala-specific administration/conditions can apply.
- **Unknown or missing type**: no label, placeholder or explanation is displayed. The nine LSG classifications remain unknown in the data; no state/central assignment was guessed from the portal’s ownership.

At the owner’s request, **generation 40** (verified **2026-11-30T12:22:59.634Z**) replaces generation 39’s explanatory paragraphs and unknown-type label with this minimal presentation on cards and in dialogs, in both languages. All scheme records and their source restrictions are unchanged. All 127 unit tests, the full local browser suite and live checks of all 25 records in both languages on desktop/mobile pass.

## Verification and reproduction

```sh
npm test
npm run process     # Reparse existing local raw evidence; no network crawl
npm run build
holm app validate artifacts/deploy --spec-v1
node scripts/audit-content.mjs \
  artifacts/before-full-content-published-catalogue.json \
  artifacts/deploy/api/catalogue.json > artifacts/full-content-audit.json
# Start real-snapshot development server on 4183, then:
node tests/content-snapshot-browser.mjs
```

The audit script verifies unchanged full text and complete new rendering inputs for all 25 schemes in both languages. `artifacts/full-content-audit.json` records per-scheme counts, source URLs, headings and sample missing blocks. Baselines and reports stay local and are excluded from deployment.

Tests cover explicit vs inferred headings, all later paragraphs, nested/repeated content, long descriptions, contacts, safe HTML escaping, invalid formatting, legacy fallbacks, bilingual reading, stale LSG criteria, size limits, source-bound translation formatting, preserved application guidance and pension FAQ details. Browser checks cover desktop/mobile and both languages. Publication remains a separate `npm run publish` action.
