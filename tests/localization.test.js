import test from 'node:test';
import assert from 'node:assert/strict';
import { localize,schemeURL,sourceDate,criteriaContent,detailsForLanguage } from '../web/lib/localization.js';
import { bilingualCatalogue,sampleCatalogue } from './pension-fixtures.js';
import { searchSchemes } from '../web/lib/search.js';
import { validateCatalogue } from '../api/schema.js';

test('scheme content, criteria and official links follow the selected language',()=>{
 const catalogue=bilingualCatalogue();assert.equal(validateCatalogue(catalogue),null);
 for(const s of catalogue.schemes)for(const lang of ['en','ml']){
  for(const field of ['title','summary','sourceText'])assert.equal(localize(s[field],lang),s[field][lang]);
  assert.equal(criteriaContent(s,lang),s.criteriaText[lang]);
  for(const field of ['sourceUrl','criteriaUrl','applicationUrl'])assert.equal(schemeURL(s,field,lang),s[field+'s'][lang]);
  assert.ok(searchSchemes(catalogue.schemes,s.title[lang]).exact.some(item=>item.id===s.id));
 }
});
test('legacy or missing language content falls back without empty criteria or invented translations',()=>{
 const s=sampleCatalogue().schemes[0];
 assert.equal(localize(s.title,'en'),s.title.ml);assert.equal(s.title.en,'');
 assert.equal(schemeURL(s,'sourceUrl','en'),s.sourceUrl);
 assert.equal(sourceDate(s,'en'),s.lastCheckedAt);
 assert.equal(criteriaContent({...s,criteriaText:{en:'',ml:''},criteriaExcerpt:'Legacy excerpt'},'en'),'Legacy excerpt');
 assert.equal(criteriaContent(s,'en'),'');
});
test('freshness uses the actual date of the selected-language evidence',()=>{
 const s={lastCheckedAt:'2026-11-27T00:00:00Z',sourceCheckedAt:{en:'2026-10-01T00:00:00Z',ml:'2026-11-27T00:00:00Z'}};
 assert.equal(sourceDate(s,'en'),s.sourceCheckedAt.en);assert.equal(sourceDate(s,'ml'),s.sourceCheckedAt.ml);
});
test('details prefer the selected language per kind, with fallback only for missing kinds',()=>{
 const details=[{kind:'amount',language:'ml',text:'മലയാളം'},{kind:'criteria',language:'ml',text:'മാനദണ്ഡം'},{kind:'amount',language:'en',text:'English amount'},{kind:'documents',language:'en',text:'English documents'}];
 assert.deepEqual(detailsForLanguage(details,'en'),[details[2],details[1],details[3]]);
 assert.deepEqual(detailsForLanguage(details,'ml'),[details[0],details[1],details[3]]);
 assert.deepEqual(detailsForLanguage(undefined,'en'),[]);
});
test('localized URLs and timestamps cannot bypass catalogue validation',()=>{
 for(const field of ['sourceUrls','criteriaUrls','applicationUrls']){
  const data=bilingualCatalogue();data.schemes[0][field].en='javascript:alert(1)';assert.match(validateCatalogue(data),/localized source URL/);
  data.schemes[0][field].en='https://attacker.example';assert.match(validateCatalogue(data),/localized source URL/);
 }
 const data=bilingualCatalogue();data.schemes[0].sourceCheckedAt={en:'invalid',ml:null};assert.match(validateCatalogue(data),/localized source date/);
});
