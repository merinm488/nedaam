import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleCatalogue,bilingualCatalogue,criteriaHTML,PENSION_ORIGIN } from './pension-fixtures.js';
import { parsePensionPage } from '../api/pension-parser.js';
import { validateCatalogue } from '../api/schema.js';
import { withEnglishTranslations,englishTranslations,schemeTranslationKey } from '../scripts/process/translations.mjs';
import { searchSchemes } from '../web/lib/search.js';
import { sourceBlocks } from '../web/lib/source-content.js';
const ml=/[\u0d00-\u0d7f]/;
function source(){
 const data=sampleCatalogue(Date.parse('2026-01-01T00:00:00Z'));
 const excerpt=parsePensionPage(criteriaHTML,PENSION_ORIGIN+'/FAQs.aspx?pentypeid=1').excerpt;
 for(const s of data.schemes){s.criteriaExcerpt=excerpt;s.criteriaSourceUrl=s.criteriaUrl;}
 return data;
}
test('the five exact source records gain labelled English text without changing Malayalam, dates or rules',()=>{
 const input=source(),original=structuredClone(input),output=withEnglishTranslations(input);
 assert.deepEqual(input,original);assert.equal(validateCatalogue(output),null);
 assert.equal(output.runId,input.runId);assert.equal(output.generatedAt,input.generatedAt);assert.deepEqual(output.refresh,input.refresh);
 for(const s of output.schemes){
  const before=input.schemes.find(item=>item.id===s.id);
  for(const field of ['title','summary','sourceText']){assert.ok(s[field].en);assert.ok(!ml.test(s[field].en));assert.equal(s[field].ml,before[field].ml);}
  for(const field of ['sourceHash','lastCheckedAt','lastVerifiedAt','originalLanguage','rules','rulesComplete','documents','steps','verification','aliases'])assert.deepEqual(s[field],before[field],field);
  assert.equal(s.translation.en,'machine');assert.equal(s.translation.ml,'original');
  assert.deepEqual(sourceBlocks(s.sourceText.en,s.sourceStructure.en).filter(b=>b.kind==='heading').map(b=>b.text),['Procedure.']);
  assert.deepEqual(s.sourceStructure.ml,before.sourceStructure.ml);
  assert.equal(s.translationMeta.en.sourceHash,schemeTranslationKey(before));
  assert.equal(s.sourceUrls.en,before.sourceUrl,'a translation must link to its real Malayalam source, not a nonexistent English page');
  assert.equal(s.sourceCheckedAt.en,before.lastCheckedAt);
  assert.ok(searchSchemes(output.schemes,s.title.en).exact.some(item=>item.id===s.id));
 }
 assert.deepEqual(withEnglishTranslations(output),output,'publication enrichment is idempotent');
});
test('legacy criteria are preserved and a translated table is not claimed to be native English or verified rules',()=>{
 const input=source(),output=withEnglishTranslations(input);
 for(const s of output.schemes){
  assert.equal(s.criteriaText.ml,input.schemes[0].criteriaExcerpt);assert.equal(s.criteriaExcerpt,input.schemes[0].criteriaExcerpt);
  assert.ok(!ml.test(s.criteriaText.en));assert.equal(s.criteriaTranslation.en,'machine');
  assert.equal((s.criteriaText.en.match(/2000/g)||[]).length,7);assert.match(s.criteriaText.en,/75/);assert.match(s.criteriaText.en,/80%/);assert.match(s.criteriaText.en,/50/);
  assert.equal(s.rulesComplete,false);assert.equal(s.criteriaUrls.en,s.criteriaSourceUrl);
 }
});
test('official English content always wins over a cached translation',()=>{
 const original=bilingualCatalogue(),output=withEnglishTranslations(original);
 for(let i=0;i<output.schemes.length;i++){
  const s=output.schemes[i],before=original.schemes[i];
  for(const field of ['title','summary','sourceText','sourceUrls','criteriaText','criteriaUrls'])assert.deepEqual(s[field],before[field]);
  assert.equal(s.translation.en,'original');assert.equal(s.criteriaTranslation.en,'original');assert.equal(s.translationMeta,undefined);
 }
 const legacy=source();legacy.schemes[0].criteriaExcerpt='Original English source table';
 const s=withEnglishTranslations(legacy).schemes[0];assert.equal(s.criteriaText.en,'Original English source table');assert.equal(s.criteriaTranslation.en,'original');
});
test('unknown or changed sources cannot reuse a translation by scheme ID alone',()=>{
 for(const field of ['title','sourceText','sourceUrl']){
  const input=source();if(field==='sourceUrl'){input.schemes[0][field]=PENSION_ORIGIN+'/Other.aspx';input.schemes[0].sourceUrls.ml=input.schemes[0][field];}else input.schemes[0][field].ml+=' മാറ്റം';
  const s=withEnglishTranslations(input).schemes[0];assert.equal(s.title.en,'');assert.equal(s.translation.en,'unavailable');
 }
 const input=source();input.schemes[0].id='pension-20';assert.equal(withEnglishTranslations(input).schemes[0].title.en,'');
});
test('previously generated text is removed when its source changes, including criteria translations',()=>{
 const previous=withEnglishTranslations(source());previous.schemes[0].sourceText.ml+=' പുതിയ നിബന്ധന';previous.schemes[0].criteriaText.ml+=' പുതിയ മാനദണ്ഡം';
 delete previous.schemes[0].sourceStructure.ml; // A fresh source parse supplies fresh formatting.
 const s=withEnglishTranslations(previous).schemes[0];
 for(const field of ['title','summary','sourceText'])assert.equal(s[field].en,'');
 assert.equal(s.translation.en,'unavailable');assert.equal(s.translationMeta.en,undefined);assert.equal(s.sourceUrls.en,'');assert.equal(s.sourceCheckedAt.en,null);
 assert.equal(s.criteriaText.en,'');assert.equal(s.criteriaTranslation.en,'unavailable');assert.equal(s.criteriaTranslationMeta.en,undefined);
 assert.ok(s.sourceText.ml.includes('പുതിയ നിബന്ധന'));assert.equal(validateCatalogue(withEnglishTranslations(previous)),null);
});
test('malformed cached text and changed numeric source terms fail publication preparation',()=>{
 const cache=structuredClone(englishTranslations);cache.schemes['pension-1'].text=cache.schemes['pension-1'].text.replace('45 days','46 days');
 assert.throws(()=>withEnglishTranslations(source(),cache),/numeric source terms/);
 cache.schemes['pension-1'].text='മലയാളം';assert.throws(()=>withEnglishTranslations(source(),cache),/Invalid cached English/);
 const data=withEnglishTranslations(source());data.schemes[0].translationMeta.en.sourceHash='not-a-hash';assert.match(validateCatalogue(data),/translation provenance/);
});
