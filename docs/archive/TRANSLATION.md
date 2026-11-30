# Automatic translation: deferred / optional future setup

**Current owner decision:** skip model access and automatic translation for now. The daily workflow runs with `--no-translate`; it does not need `HF_TOKEN`, model downloads or a translation smoke test. The existing English/Malayalam interface and catalogue continue working. New/changed content without bilingual text is held pending rather than mistranslated. The instructions below apply only if translation is explicitly re-enabled later.

## Original translation requirement

New Malayalam-only government content must be readable in English. Nedaam also needs Malayalam text for English-only records. Translation happens **on the external crawler runner**, not through a paid API and never using visitors' personal answers or private notes.

The initial live catalogue has authored, source-linked bilingual summaries. They do not depend on a translation service.

## Why a small ungated model was not shipped

Live smoke tests of `Helsinki-NLP/opus-mt-mul-en`, `Helsinki-NLP/opus-mt-ml-en` and `facebook/m2m100_418M` produced unacceptable Malayalam results. Examples included rendering a scheme name as “Wyoming,” dropping disability/older-person conditions, and mistranslating agricultural-worker pension. None of those experimental translations was imported into the live catalogue.

Those models are **not the scheduled production backend**. An English-looking sentence, preserved numbers or a successful model call is not sufficient evidence of a faithful translation.

## Selected integration: IndicTrans2

The prepared integration uses the Indic-language-focused, MIT-licensed distilled models:

| Direction | Model | Pinned revision |
| --- | --- | --- |
| Malayalam → English | `ai4bharat/indictrans2-indic-en-dist-200M` | `d66a2122ad6d28184f3dc3797b652bd80ae3f65f` |
| English → Malayalam | `ai4bharat/indictrans2-en-indic-dist-200M` | `2cfd0a20057756d756bf3e53528f492afc52f91a` |

Their Hugging Face repositories require a **free account and affirmative access approval**. This session did not accept those conditions on the owner's behalf and received HTTP 401 when attempting unauthenticated model documentation access. The adapter follows AI4Bharat's public Hugging Face example, using `IndicProcessor` preprocessing/postprocessing and `mal_Mlym`/`eng_Latn` language identifiers.

**Important status:** this gated-model adapter has not been run end-to-end with authenticated model access. It is prepared, not represented as quality-verified or operational. Before re-enabling translation, its smoke test must pass and a model quality gate must be added back to the workflow. A compatible model-code/dependency adjustment may be needed at that first run. Model-specific Python code is revision-pinned; only the selected model publisher's code is loaded, never code from crawled pages.

## Optional one-time setup, only when translation is re-enabled

1. Visit both model pages while signed into your own Hugging Face account:
   - https://huggingface.co/ai4bharat/indictrans2-indic-en-dist-200M
   - https://huggingface.co/ai4bharat/indictrans2-en-indic-dist-200M
2. Read the model information and access conditions. Accept/request access only if you agree.
3. Create a narrowly scoped **read** token with permission to download these gated models.
4. Add it as repository Actions secret **`HF_TOKEN`** in `merinm488/nedaam`. Do not put it in source, terminal arguments, logs or chat. `gh secret set HF_TOKEN --repo merinm488/nedaam` prompts securely, or use GitHub's Secrets UI.
5. Install the optional translation dependencies and CPU PyTorch in an isolated environment, then run `python scripts/check-translation.py` with authenticated model access. Only after that passes should model installation, the quality-test gate and `HF_TOKEN` be restored to the workflow and `--no-translate` removed.

This is not a paid inference service. It downloads model weights and runs CPU inference in GitHub Actions. GitHub runner minutes/cache/artifact usage remain subject to the repository's plan. The Hugging Face provider sees model-download requests, not the government text passed through local inference.

## Publishing safeguards

- Original public-source text remains available next to the translated summary.
- Machine translations are labelled; authored bilingual summaries are identified separately.
- Translation is cached by model ID, exact revision and input content hash.
- No silent truncation at the model token limit; oversized/truncated segments fail.
- Numerical changes and loss of several critical terms cause rejection.
- A small public-text quality smoke test must pass before future model-backed publishing is enabled. It is regression detection, **not semantic proof**. It is not part of the current no-translation workflow.
- Failed extraction/translation goes into `artifacts/pending.json`. A previous public record is retained and marked changed if necessary, rather than overwritten with unsafe text.
- Translating a condition does not create an eligibility rule. Structured rules are explicit, source-bound and separate; partial/unknown criteria remain “Needs verification.”
- Stored known scheme names are reused by stable source ID. Proper-name translation still needs special care for wholly new names; inspect quality when expanding source coverage.

Never weaken the guards simply to clear pending records. For important benefit conditions, the official original and the administering department remain authoritative.
