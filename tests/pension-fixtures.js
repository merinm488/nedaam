import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { parsePensionPage } from '../api/pension-parser.js';
import { withEnglishTranslations } from '../scripts/process/translations.mjs';
import { emptyCatalogue,PENSION_START,PENSION_ORIGIN,ROBOTS_URL,allowedPage } from '../api/pension-config.js';
export const homeHTML=await readFile(new URL('./fixtures/pension-index.html',import.meta.url),'utf8');
export const schemeHTML=await readFile(new URL('./fixtures/pension-schemes.html',import.meta.url),'utf8');
export const englishSchemeHTML=await readFile(new URL('./fixtures/pension-schemes-en.html',import.meta.url),'utf8');
export const criteriaHTML=await readFile(new URL('./fixtures/pension-criteria.html',import.meta.url),'utf8');
export function sampleCatalogue(now=Date.now()){
 const catalogue=emptyCatalogue();catalogue.generatedAt=new Date(now).toISOString();catalogue.runId='test-fixture-not-live';
 catalogue.schemes=parsePensionPage(schemeHTML,PENSION_ORIGIN+'/Schemes.aspx').schemes.map(s=>({...s,sourceHash:createHash('sha256').update(JSON.stringify(s.sourceText)).digest('hex'),lastCheckedAt:catalogue.generatedAt,verification:'source_confirmed'}));
 catalogue.sources[0]={...catalogue.sources[0],status:'ok',lastCheckedAt:catalogue.generatedAt,lastAttemptedAt:catalogue.generatedAt};
 catalogue.refresh={mode:'owner-manual',engine:'Historical test fixture',runId:catalogue.runId,status:'completed',startedAt:catalogue.generatedAt,finishedAt:catalogue.generatedAt,lastSuccessAt:catalogue.generatedAt,schemeCount:5,completed:1,total:1,skipped:[],pages:[{url:PENSION_ORIGIN+'/Schemes.aspx',title:'Historical fixture — NOT live data',httpStatus:200,checkedAt:catalogue.generatedAt,schemeCount:5,linkCount:5,excerpt:'Historical fixture for tests only',errorCode:null}]};
 return catalogue;
}
// UI-only bilingual fixture; English content is synthetic and cannot be published.
export function bilingualCatalogue(){
 const catalogue=sampleCatalogue();
 const english=parsePensionPage(englishSchemeHTML,PENSION_ORIGIN+'/SchemesEng.aspx').schemes;
 for(const s of catalogue.schemes){
  const en=english.find(item=>item.id===s.id);
  for(const field of ['title','summary','sourceText','sourceUrls','criteriaUrls'])s[field].en=en[field].en;
  s.criteriaUrls.ml=PENSION_ORIGIN+'/FAQs.aspx?pentypeid='+s.id.slice(8);
  s.translation.en='original';s.aliases.push(en.title.en);
  // Explicit source-bound application classification for this UI fixture only.
  s.applicationRequirement='required';
  s.applicationRequirementEvidence={sourceHash:s.sourceHash,sourceUrl:s.sourceUrls.ml,language:'ml',quote:s.sourceText.ml.slice(0,100),reviewedAt:s.lastCheckedAt};
  s.criteriaText={en:'Synthetic English criteria for UI testing only.',ml:'പരിശോധനയ്ക്ക് മാത്രമുള്ള മാതൃകാ മാനദണ്ഡങ്ങൾ.'};
  s.criteriaExcerpt=s.criteriaText.en;
  s.collectedDetails=['en','ml'].map(language=>{const table={headers:language==='en'?['Serial number','Pension type','Amount']:['ക്രമ നമ്പർ','പെൻഷൻ തരം','തുക'],rows:[['1',s.title[language],'2000']]};return {kind:'amount',label:s.title[language],text:[table.headers,...table.rows].map(row=>row.join(' · ')).join('\n'),table,language,sourceUrl:s.criteriaUrls[language],checkedAt:s.lastCheckedAt,contentHash:'fixture-not-live'};});
 }
 return catalogue;
}
export function translatedCatalogue(){
 const data=sampleCatalogue();
 const excerpt=parsePensionPage(criteriaHTML,PENSION_ORIGIN+'/FAQs.aspx?pentypeid=1').excerpt;
 for(const s of data.schemes){s.criteriaExcerpt=excerpt;s.criteriaSourceUrl=s.criteriaUrl;}
 return withEnglishTranslations(data);
}
export function fixtureFetch(url){
 if(url===ROBOTS_URL)return new Response('',{status:404});
 if(!allowedPage(url))throw new Error('Unexpected source URL in test');
 const path=new URL(url).pathname.toLowerCase();
 const html=path.startsWith('/index')?homeHTML:path.startsWith('/schemes')?schemeHTML:criteriaHTML;
 return new Response(html,{status:200,headers:{'Content-Type':'text/html; charset=utf-8'}});
}
export {PENSION_START,PENSION_ORIGIN,ROBOTS_URL};
