import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleCatalogue } from './pension-fixtures.js';
import { validateCatalogue } from '../api/schema.js';
import { requiresApplication } from '../web/lib/application.js';
import { withApplicationRequirements } from '../scripts/process/applications.mjs';
const now='2026-11-30T09:00:00.000Z';
function fixture(requirement='required'){
 const catalogue=sampleCatalogue(Date.parse(now)),scheme=catalogue.schemes[0];
 scheme.sourceText.ml='പരിശോധനയ്ക്കുള്ള അപേക്ഷാ നിർദ്ദേശം. ഇത് യഥാർത്ഥ സർക്കാർ പദ്ധതിയുടെ വിവരമല്ല.';
 delete scheme.sourceStructure; // This fixture supplies replacement prose, not parser formatting.
 scheme.sourceHash='a'.repeat(64);
 const evidence={sourceHash:scheme.sourceHash,sourceUrl:scheme.sourceUrls.ml,language:'ml',quote:scheme.sourceText.ml,reviewedAt:now};
 const reviews={version:1,schemes:{[scheme.id]:{requirement,evidence}}};
 return {catalogue,scheme,reviews,evidence};
}
test('application guidance requires an explicit exact-source review, not a link, deadline or application window',()=>{
 const {scheme,evidence}=fixture();
 for(const change of [{},{applicationUrl:'https://kerala.gov.in/'},{applicationStatus:'open'},{deadline:'2026-12-10'},{steps:[{en:'Apply now',ml:''}]},{documents:[{en:'Application form',ml:''}]},{applicationRequirement:'required'}])assert.equal(requiresApplication({...scheme,...change}),false);
 const reviewed={...scheme,applicationRequirement:'required',applicationRequirementEvidence:evidence};assert.equal(requiresApplication(reviewed),true);
 for(const applicationRequirement of ['unknown','not_required',undefined])assert.equal(requiresApplication({...reviewed,applicationRequirement}),false);
 assert.equal(requiresApplication({...reviewed,verification:'changed'}),false);
 assert.equal(requiresApplication({...reviewed,sourceHash:'changed'}),false);
 assert.equal(requiresApplication({...reviewed,sourceText:{en:'',ml:'Changed source'}}),false);
 assert.equal(requiresApplication(null),false);
});
test('enrichment attaches provenance but never changes source text, dates, eligibility or open/closed status',()=>{
 const {catalogue,reviews}=fixture(),original=structuredClone(catalogue),result=withApplicationRequirements(catalogue,reviews),scheme=result.schemes[0];
 assert.equal(validateCatalogue(result),null);assert.equal(requiresApplication(scheme),true);
 const {applicationRequirement,applicationRequirementEvidence,...unchanged}=scheme;
 assert.deepEqual(unchanged,catalogue.schemes[0]);assert.deepEqual(catalogue,original);
 assert.equal(applicationRequirement,'required');assert.deepEqual(applicationRequirementEvidence,reviews.schemes[scheme.id].evidence);
 assert.equal(scheme.applicationStatus,'unknown');assert.ok(result.schemes.slice(1).every(s=>s.applicationRequirement==='unknown'));
 assert.deepEqual(withApplicationRequirements(result,reviews),result,'repeated builds are idempotent');
});
test('service classifications are separate from unknown requirements and do not assert an application',()=>{
 const {catalogue,reviews}=fixture('not_required'),result=withApplicationRequirements(catalogue,reviews);
 assert.equal(validateCatalogue(result),null);assert.equal(result.schemes[0].applicationRequirement,'not_required');assert.equal(requiresApplication(result.schemes[0]),false);
});
test('changed hashes, quotations, source URLs or machine translations invalidate previous classifications',()=>{
 const {catalogue,reviews}=fixture(),previous=withApplicationRequirements(catalogue,reviews);
 for(const change of [s=>s.sourceHash='b'.repeat(64),s=>s.sourceText.ml+='changed',s=>s.sourceText.ml='Completely replaced',s=>s.sourceUrls.ml='https://lsgkerala.gov.in/en/schemes/life',s=>s.translation.ml='machine',s=>s.verification='changed']){
  const updated=structuredClone(previous);change(updated.schemes[0]);
  // All real source edits regenerate sourceHash; same quote appearing in revised
  // text must not by itself keep the old review valid.
  if(updated.schemes[0].sourceText.ml!==previous.schemes[0].sourceText.ml)updated.schemes[0].sourceHash='c'.repeat(64);
  const scheme=withApplicationRequirements(updated,reviews).schemes[0];
  assert.equal(scheme.applicationRequirement,'unknown');assert.equal(scheme.applicationRequirementEvidence,undefined);assert.equal(requiresApplication(scheme),false);
 }
 const removed=withApplicationRequirements(previous,{version:1,schemes:{}}).schemes[0];assert.equal(removed.applicationRequirement,'unknown');assert.equal(removed.applicationRequirementEvidence,undefined);
});
test('malformed or cross-source reviews cannot introduce application guidance',()=>{
 const {catalogue,reviews}=fixture();
 for(const change of [r=>r.requirement=true,r=>r.evidence.quote='',r=>r.evidence.sourceHash='bad',r=>r.evidence.reviewedAt='invalid',r=>r.evidence.sourceUrl='https://attacker.example/']){
  const invalid=structuredClone(reviews);change(Object.values(invalid.schemes)[0]);assert.throws(()=>withApplicationRequirements(catalogue,invalid),/Invalid application review/);
 }
 const foreign=structuredClone(reviews);Object.values(foreign.schemes)[0].evidence.sourceUrl='https://kerala.gov.in/';
 assert.equal(withApplicationRequirements(catalogue,foreign).schemes[0].applicationRequirement,'unknown');
});
test('catalogue schema rejects unsupported application claims but accepts legacy unknown records',()=>{
 const {catalogue,reviews}=fixture();assert.equal(validateCatalogue(catalogue),null);
 for(const change of [s=>s.applicationRequirement=true,s=>delete s.applicationRequirementEvidence,s=>s.applicationRequirementEvidence.quote='Invented application instructions',s=>s.applicationRequirementEvidence.sourceUrl='https://attacker.example/',s=>s.applicationRequirementEvidence.sourceHash='different',s=>s.applicationRequirementEvidence.reviewedAt='invalid',s=>s.applicationRequirement='unknown']){
  const invalid=withApplicationRequirements(catalogue,reviews);change(invalid.schemes[0]);assert.match(validateCatalogue(invalid),/application requirement/i);
 }
});
