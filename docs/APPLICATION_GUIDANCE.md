# Application-only “Your next steps”

The scheme dialog no longer assumes that every programme needs an application.

## Display rule

`web/lib/application.js::requiresApplication` shows the **Your next steps / അടുത്ത നടപടികൾ** section only when:

- `applicationRequirement` is `required`;
- the scheme is source-confirmed; and
- `applicationRequirementEvidence` matches the current source hash, official original-language text and localized source URL.

The heading, general application guidance, numbered steps and application deadline belong to this conditional section. Non-application, unknown, legacy/unclassified, changed-source and unsupported records do not receive generic instructions to apply or appeal. Custom steps do not override this gate. When custom steps exist for a confirmed application-based scheme, they are shown without the generic-guidance label.

Both official-link buttons remain available independently, including on schemes with no application section. Benefits, eligibility, documents, bookmarks and private notes are unchanged. This applies in English and Malayalam, including saved/older records.

## Current review — 30 November 2026

The collected evidence establishes applications for **seven** records:

- Agricultural Labour Pension
- Indira Gandhi National Old Age Pension
- Indira Gandhi National Disability Pension
- Pension for Unmarried Women above 50
- Indira Gandhi National Widow Pension
- NORKA Private Industrial Estate Scheme
- Kerala Folklore Academy traditional-arts training stipend

The pension sources explicitly describe submitting the prescribed application form to the local-body secretary. The NORKA article directs applicants to District Industries Centres for application procedures. The stipend announcement explicitly refers to its application form.

The section is hidden for the other **18** current records:

- **WOMN:** classified as `not_required` for the advertised direct-access vending service (three napkins for ₹10 at participating KSRTC centres), rather than an individual benefit application.
- **The other 17:** `unknown`. These sources describe services, institution-led programmes, beneficiary selection or historical scheme summaries without establishing a formal application process in the collected evidence. This includes all nine LSG records and eight Kerala portal programmes: SPEAK UP TO STAND UP, Students’ Savings Scheme, Kudumbashree @ Campus, Vijnana Darshini, Anuyathra Rhythm, Panchami Gramam, Elderly Neighbourhood Support Network and Honor a Home.

**Hidden does not mean that no enrolment, selection, booking, consent or registration is necessary.** It means Nedaam does not have sufficient evidence to show a generic benefit-application checklist. In particular, survey/list-based housing descriptions do not establish that a new application window is open. Official links remain the way to check the department's process.

Application requirement is separate from `applicationStatus` (open/closed/unknown). A scheme may require an application even when its window is unknown or closed. Merely having a portal URL, document list, deadline, existing steps or an open-window flag never triggers the section by itself.

## Maintenance

`config/application-reviews.json` holds the source-text reviews. Each decision includes a native-language quotation, source URL, scheme source hash and review date. It is publication metadata, not an eligibility decision or an assertion of an open application window.

`scripts/process/applications.mjs` applies these reviews during processing, build, publication and real-snapshot development. It rebuilds the fields on each run, without modifying the source text, source dates, hashes, eligibility rules or application windows. Missing/removed reviews, changed evidence, machine-translated quotations and source failures fall back to `unknown` instead of keeping stale application instructions. Never classify by title keywords or hardcode scheme IDs in the UI.

When new evidence establishes an application process, review the original wording and add/update its exact quote and source hash. Do not classify a scheme as not requiring an application simply because its page omits instructions.

## Verification

```sh
npm test
PORT=4174 NEDAAM_TEST_AUTH=1 npm run dev
# In another terminal:
npm run test:ui
npm run build
node tests/application-acceptance.mjs
# After publication:
NEDAAM_TEST_URL=https://mer-nedaam.fazt.sh node tests/application-acceptance.mjs
```

Unit tests cover the tri-state gate, provenance validation, stale/removed reviews, non-mutation and separation from application windows. Browser fixtures cover required, service, unknown, legacy/saved, missing-proof, source-failed and custom-step cases. Real-snapshot acceptance checks all 25 records in English/Malayalam on desktop/mobile: seven sections shown, eighteen hidden, with official links and save/note actions retained.
