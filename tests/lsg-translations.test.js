import test from 'node:test';
import assert from 'node:assert/strict';
import { withEnglishTranslations,englishTranslations,schemeTranslationKey } from '../scripts/process/translations.mjs';
import { validateCatalogue } from '../api/schema.js';
import { LSG_SOURCE } from '../api/source-config.js';
const ml=/[\u0d00-\u0d7f]/;
function fixture(){
 const url='https://lsgkerala.gov.in/ml/schemes/translation-fixture',date='2026-01-01T00:00:00Z';
 const scheme={id:'lsg-translation-fixture',sourceId:'lsg',title:{en:'Official English title',ml:'പരിശോധനയ്ക്കുള്ള പദ്ധതി'},summary:{en:'',ml:'പരിശോധനയ്ക്കുള്ള വിവരണം.'},sourceText:{en:'',ml:'പരിശോധനയ്ക്ക് മാത്രം 100 രൂപ. യഥാർത്ഥ ആനുകൂല്യമല്ല.'},sourceUrl:url,sourceUrls:{en:'',ml:url},sourceCheckedAt:{en:null,ml:date},criteriaUrl:url,applicationUrl:url,criteriaText:{en:'',ml:''},department:'local-government',categories:['housing'],aliases:[],scope:'unknown',verification:'source_confirmed',rulesComplete:false,rules:null,lastCheckedAt:date,lastVerifiedAt:null,deadline:null,applicationStatus:'unknown',sourceHash:'unchanged-evidence-hash',documents:[],steps:[],translation:{en:'unavailable',ml:'original'}};
 const catalogue={schemaVersion:2,runId:'test-lsg-translation',generatedAt:date,schemes:[scheme],sources:[{...LSG_SOURCE,status:'partial',lastAttemptedAt:date,lastCheckedAt:date,message:''}]};
 const cache={version:1,method:'AI-assisted translation',sourceLanguage:'ml',targetLanguage:'en',schemes:{[scheme.id]:{sourceHash:schemeTranslationKey(scheme),title:'Generated fallback title',summary:'A synthetic housing description used only for testing.',text:'For testing only: 100 rupees. This is not a real benefit.'}},criteria:{},details:{}};
 return {catalogue,scheme,cache};
}
test('LSG English titles do not block missing English descriptions and summaries',()=>{
 const {catalogue,scheme,cache}=fixture(),original=structuredClone(catalogue),output=withEnglishTranslations(catalogue,cache),s=output.schemes[0];
 assert.equal(validateCatalogue(output),null);assert.deepEqual(catalogue,original);
 assert.equal(s.title.en,scheme.title.en);assert.equal(s.summary.en,cache.schemes[s.id].summary);assert.equal(s.sourceText.en,cache.schemes[s.id].text);
 assert.deepEqual(s.translationMeta.en.fields,['summary','sourceText']);assert.equal(s.translation.en,'machine');
 for(const field of ['title','summary','sourceText']){assert.equal(s[field].ml,scheme[field].ml);assert.doesNotMatch(s[field].en,ml);}
 for(const field of ['lastCheckedAt','lastVerifiedAt','sourceHash','rules','rulesComplete','verification','documents','steps'])assert.deepEqual(s[field],scheme[field]);
 assert.equal(s.sourceUrls.en,scheme.sourceUrls.ml);assert.equal(s.sourceCheckedAt.en,scheme.sourceCheckedAt.ml);
 assert.deepEqual(withEnglishTranslations(output,cache),output);
});
test('native LSG English text and links always win over generated reading text',()=>{
 const {catalogue,scheme,cache}=fixture();
 scheme.summary.en='Original English summary';scheme.sourceText.en='Original English detail';scheme.translation.en='original';scheme.sourceUrls.en='https://lsgkerala.gov.in/en/schemes/translation-fixture';scheme.sourceCheckedAt.en=scheme.lastCheckedAt;
 const s=withEnglishTranslations(catalogue,cache).schemes[0];
 for(const field of ['title','summary','sourceText','sourceUrls','sourceCheckedAt'])assert.deepEqual(s[field],scheme[field]);
 assert.equal(s.translation.en,'original');assert.equal(s.translationMeta,undefined);
});
test('stale partial translations are removed without deleting the official English title',()=>{
 for(const change of [s=>{s.sourceText.ml+=' മാറ്റം';},s=>{s.title.ml+=' മാറ്റം';},s=>{s.sourceUrls.ml+='-changed';}]){
  const {catalogue,scheme,cache}=fixture(),previous=withEnglishTranslations(catalogue,cache);change(previous.schemes[0]);
  const s=withEnglishTranslations(previous,cache).schemes[0];
  assert.equal(s.title.en,scheme.title.en);assert.equal(s.summary.en,'');assert.equal(s.sourceText.en,'');assert.equal(s.translationMeta.en,undefined);assert.equal(s.translation.en,'unavailable');
  assert.equal(s.sourceUrls.en,'');assert.equal(s.sourceCheckedAt.en,null);
 }
});
test('a translated missing summary does not replace native English details or their provenance',()=>{
 const {catalogue,scheme,cache}=fixture();scheme.sourceText.en='Native English detailed description';scheme.translation.en='original';scheme.sourceUrls.en='https://lsgkerala.gov.in/en/schemes/translation-fixture';scheme.sourceCheckedAt.en=scheme.lastCheckedAt;
 const output=withEnglishTranslations(catalogue,cache),s=output.schemes[0];assert.equal(s.summary.en,cache.schemes[s.id].summary);assert.deepEqual(s.translationMeta.en.fields,['summary']);
 assert.equal(s.sourceText.en,scheme.sourceText.en);assert.deepEqual(s.sourceUrls,scheme.sourceUrls);assert.deepEqual(s.sourceCheckedAt,scheme.sourceCheckedAt);
 s.sourceText.ml+=' മാറ്റം';const refreshed=withEnglishTranslations(output,cache).schemes[0];
 assert.equal(refreshed.summary.en,'');assert.equal(refreshed.title.en,scheme.title.en);assert.equal(refreshed.sourceText.en,scheme.sourceText.en);assert.deepEqual(refreshed.sourceUrls,scheme.sourceUrls);assert.equal(refreshed.translation.en,'original');
});
test('unknown LSG evidence is not translated by ID alone and numeric changes still fail',()=>{
 const {catalogue,scheme,cache}=fixture();cache.schemes[scheme.id].sourceHash='0'.repeat(64);
 assert.equal(withEnglishTranslations(catalogue,cache).schemes[0].summary.en,'');
 cache.schemes[scheme.id].sourceHash=schemeTranslationKey(scheme);cache.schemes[scheme.id].text='For testing only: 101 rupees.';
 assert.throws(()=>withEnglishTranslations(catalogue,cache),/numeric source terms/);
 scheme.sourceId='unconfigured';assert.equal(withEnglishTranslations(catalogue,cache).schemes[0].summary.en,'');
});
test('translation field provenance rejects invalid, duplicated and empty field lists',()=>{
 for(const fields of [[],['summary','summary'],['sourceUrl'],['__proto__'],'summary']){
  const {catalogue,cache}=fixture(),output=withEnglishTranslations(catalogue,cache);output.schemes[0].translationMeta.en.fields=fields;
  assert.match(validateCatalogue(output),/translation provenance/);
 }
});
test('all eight Malayalam-only LSG descriptions have prepared English translations',()=>{
 const ids=['lsg-life','lsg-ems-housing-scheme','lsg-iay','lsg-pmay-u','lsg-pmay-g','lsg-ray','lsg-bsup','lsg-ihsdp'];
 assert.deepEqual(Object.keys(englishTranslations.schemes).filter(id=>id.startsWith('lsg-')).sort(),ids.sort());
 for(const id of ids){
  const entry=englishTranslations.schemes[id];assert.match(entry.sourceHash,/^[a-f0-9]{64}$/);
  for(const field of ['title','summary','text']){assert.ok(entry[field].trim());assert.doesNotMatch(entry[field],ml);}
 }
});
