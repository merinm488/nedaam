# English scheme content

The translation icon in a browser's address bar translates the displayed Malayalam page. It is not a separate English publication from the government. Nedaam's language button cannot depend on that browser feature.

## Current implementation

Generation 44 adds `config/extended-english-translations.json` with **34 full translations**: all 31 Suneethi schemes, two Agriculture pages and SHA Sruthitharangam. Every original block and its numeric terms are retained. All 169 current records and their supplementary references have complete English reading. See [the correction and audit](CONTENT_CORRECTIONS.md).

- `config/english-translations.json` contains AI-assisted English titles, concise summaries and full translated excerpts for the five existing pension records and eight Malayalam-only LSG scheme descriptions, plus the legacy criteria-table excerpt and source-bound document-checklist translations. Ayyankali’s collected native English description remains unchanged. Current scheme criteria come from official English/Malayalam FAQ lists, not that legacy overview table.
- These are **translations, not government-authored English and not human-verified eligibility guidance**. At the owner’s request, cards and summary sections have no AI labels. The scheme-detail excerpt/audit panels are now removed. English/Malayalam reading text is shown directly; original Malayalam and machine-translation provenance remain intact in catalogue metadata.
- Translations are prepared ahead of publication. No translation API, model download, browser-translation widget, paid inference integration or runtime translator is introduced. No visitor answers, private notes or account information enter translation processing.
- `scripts/process/translations.mjs` applies both caches across configured sources, including supplementary references, during building/publication and normal local development. Missing English fields are filled independently: an existing English title does not block translation of a missing summary or description. Official English text, when actually collected, wins over the cache.

The [full-content correction](SCHEME_CONTENT_AUDIT.md) displays the complete cached translation in details rather than its short card summary. Paragraph boundaries are retained. Optional cache `structure` contains validated offsets into the exact translated text for source-bound headings (currently the five pension “Procedure.” headings); it never creates new eligibility headings from unheaded prose. Changed/removed translations also discard their generated formatting. The translated wording and original evidence are unchanged.

## Source binding and provenance

Each scheme translation is bound to SHA-256 of the JSON object `{sourceUrl, title, text}`, where the URL, title and full text are the collected Malayalam version. A matching scheme ID alone is insufficient. Criteria translations are bound to the exact Malayalam excerpt hash. Document translations use `detailTranslationKey(detail)`: SHA-256 of `{kind, sourceUrl, label, text}`. They are added as English `collectedDetails` with `translation: "machine"` and validated `translationMeta`, while the original detail and its evidence hash/date stay unchanged. Managed detail translations are rebuilt from current originals; native English wins, and a changed source cannot retain stale generated text.

Generated fields have `translation.en = "machine"` (or `criteriaTranslation.en`), with method, source hash, output hash and version metadata. Partial translations additionally record `translationMeta.en.fields` (for example, `["summary", "sourceText"]`). Stale-source invalidation clears only those generated fields, preserving an independently collected English title or body and its provenance. Legacy metadata without `fields` still represents all three scheme-reading fields. Their source links point to the actual original page—not to an invented English URL. Generated English does not create an English source-page fetch in the crawl report.

Building clones the collected catalogue. It does not modify the canonical source JSON, original Malayalam, source hashes, collection timestamps, eligibility rules, verification status, original document lists or application steps. Only separate generated reading fields are added. Publication now verifies the complete scheme records, including English fields and translation provenance, rather than only the source hashes.

If source text changes, an old managed translation is removed unless an exact matching cached version exists. Unknown content retains its original-language fallback and notice during offline review; complete original text takes precedence over a short translated card summary. **Normal publication now refuses records or supplementary references without complete English titles, summaries and reading text**, including English fields containing Malayalam. The explicit `--allow-older` rollback option bypasses this publication guard. This is **not an automatic translator for every future scheme**. A new or changed source needs a new prepared translation and review before publication.

## Adding or updating translations

1. Inspect the actual collected original and source URL—not a test fixture or the browser's translated DOM.
2. Compute the binding with `schemeTranslationKey(record)` from `scripts/process/translations.mjs`. Keep originals unchanged.
3. Prepare faithful English. Preserve numbers, dates, qualifying words, exceptions and source inconsistencies; do not silently correct policy. Summaries may be shorter, but must not add eligibility assertions.
4. Update the relevant cache entry. The full translated scheme excerpt is checked for changes to numeric source terms; empty or Malayalam-containing English cache entries are rejected. These checks and tests are regression guards, **not proof of semantic accuracy**.
5. Run `npm test`, the local browser tests, and `npm run validate`. Inspect the staged English and Malayalam alongside each other.
6. Run `npm run publish` only for the intended real source snapshot. Translation publication does not imply a new government-page collection.

The older gated-model/IndicTrans2 experiments in `docs/archive/TRANSLATION.md` remain archived and disabled. This implementation does not activate them.
