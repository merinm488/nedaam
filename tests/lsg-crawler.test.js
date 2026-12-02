import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,mkdir,writeFile,readFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { classifyLink,browserRequestAllowed,extractPage,languageAlternates } from '../scripts/crawler/lsg.mjs';
import { configuredSources } from '../scripts/crawler/sources.mjs';
import { processLsgRun } from '../scripts/process/lsg.mjs';
import { mergeCatalogues } from '../scripts/process/merge.mjs';
import { hash } from '../scripts/lib/files.mjs';
import { LSG_SOURCE } from '../api/source-config.js';
import { officialURL,validateCatalogue } from '../api/schema.js';
import { validatePublication } from '../scripts/lib/publication.mjs';
import { withEnglishTranslations } from '../scripts/process/translations.mjs';
import { sampleCatalogue } from './pension-fixtures.js';
import { buildSnapshot } from '../scripts/build.mjs';
import handler from '../api/main.js';
import { environment } from './helpers.js';
const origin='https://lsgkerala.gov.in',start=LSG_SOURCE.url;
// Synthetic Drupal-shaped fixtures only; never used as live fallback data.
const page=(title,body)=>`<html><title>Portal</title><body><nav><a href="/en/schemes/menu-only">Menu only</a></nav><h1 class="page-title">${title}</h1><article><div class="field--name-body">${body}</div></article><footer>Not scheme evidence</footer></body></html>`;
const index=page('Schemes','<ul><li><a href="/en/schemes/life">LIFE</a></li><li><a href="/en/schemes/employment">Employment</a></li><li>Unlinked scheme fixture</li></ul>');
const mlText='പരിശോധനയ്ക്ക് മാത്രം സൃഷ്ടിച്ച ഭവന പദ്ധതിയുടെ വിവരങ്ങൾ. യഥാർത്ഥ ആനുകൂല്യമോ അർഹതാ നിർദ്ദേശമോ അല്ല.';
async function evidence(t){
 const directory=await mkdtemp(resolve(tmpdir(),'nedaam-lsg-test-'));t.after(()=>rm(directory,{recursive:true,force:true}));await mkdir(resolve(directory,'raw'));
 const now='2026-11-28T04:00:00.000Z',run={formatVersion:1,mode:'local-headless',runId:'browser-00000000-0000-4000-8000-000000000001',sourceId:'lsg',sourceUrl:start,status:'completed',startedAt:now,finishedAt:now,pages:[],documents:[],skipped:[]};
 const items=[
  [start,index],
  [origin+'/en/schemes/life',page('LIFE Housing Fixture','<p>'+mlText+'</p>')],
  [origin+'/ml/schemes/life',page('ഭവന പദ്ധതി പരിശോധന','<p>'+mlText+'</p>')],
  [origin+'/en/schemes/employment',page('Employment Fixture','<p>This synthetic scheme description is test evidence only, not a real government benefit.</p><h2>Eligibility</h2><ul><li>Synthetic eligibility criterion only.</li></ul><h2>Documents required</h2><ul><li>Synthetic document checklist only.</li></ul>')],
 ];
 for(const [url,html] of items){
  const htmlFile='raw/'+hash(url)+'.html';await writeFile(resolve(directory,htmlFile),html);
  run.pages.push({url,httpStatus:200,checkedAt:now,htmlFile,contentHash:hash(html),...extractPage(html,url),errorCode:null});
 }
 return {directory,run};
}
test('configured crawl includes the second source and supports safe selective refreshes',async()=>{
 assert.deepEqual((await configuredSources()).map(c=>c.id),['pension','lsg','kerala','suneethi','fims','agriculture','stdd','kboc','hpwc','lc','sha','health']);
 assert.deepEqual((await configuredSources(['--source','lsg'])).map(c=>c.url),[start]);
 await assert.rejects(()=>configuredSources(['--source','https://attacker.example']));
 await assert.rejects(()=>configuredSources(['--source','lsg','extra']));
});
test('LSG scope accepts scheme counterparts and linked PDFs, not portals, searches or arbitrary hosts',()=>{
 for(const path of ['/en/schemes','/ml/schemes/life','/en/schemes/ems-housing%20scheme','/en/schemes/ayyankali_urban_employment_guarantee_scheme'])assert.equal(classifyLink(path).kind,'html');
 assert.equal(classifyLink('/system/files/forms/housing.pdf').kind,'pdf');
 assert.equal(languageAlternates(origin+'/en/schemes/life')[0].url,origin+'/ml/schemes/life');
 for(const url of ['http://lsgkerala.gov.in/en/schemes','https://evil.example/en/schemes',origin+'.evil.example/en/schemes',origin+':444/en/schemes','https://user@lsgkerala.gov.in/en/schemes','/en/user/login','/en/search/node','/en/schemes?person=123','/en/schemes/%2fuser','/en/schemes/%252fuser','/en/schemes/../../../user','/en/schemes/life/extra','/private.pdf'])assert.ok(classifyLink(url).reason,url);
 assert.equal(browserRequestAllowed(start,'GET','document',true),true);
 assert.equal(browserRequestAllowed(origin+'/core/jquery.js?v=1','GET','script',false),true);
 for(const args of [[start,'POST','document',true],[start,'GET','document',false],[origin+'/en/user','GET','xhr',false],['https://evil.example/a.js','GET','script',false]])assert.equal(browserRequestAllowed(...args),false);
});
test('LSG extractor isolates article evidence and reports unlinked schemes without fabricating descriptions',()=>{
 const parsed=extractPage(index,start);
 assert.equal(parsed.listing,true);assert.equal(parsed.links.length,2);
 assert.doesNotMatch(parsed.text,/Menu only|Not scheme evidence/);
 assert.ok(parsed.skipped.some(item=>item.reason==='SCHEME_DETAIL_LINK_MISSING'&&item.label==='Unlinked scheme fixture'));
 assert.equal(extractPage('<h1>Unexpected layout</h1>',start).text,'');
});
test('LSG processing joins languages, respects actual content language and retains provenance',async t=>{
 const {run,directory}=await evidence(t),{catalogue,processed}=await processLsgRun(run,directory);
 assert.equal(validatePublication(catalogue),null);assert.equal(catalogue.schemes.length,2);
 const life=catalogue.schemes.find(s=>s.id==='lsg-life');
 assert.equal(life.title.en,'LIFE Housing Fixture');assert.equal(life.sourceText.en,'');assert.equal(life.sourceText.ml,mlText);
 assert.equal(life.translation.en,'unavailable');assert.equal(life.translation.ml,'original');
 assert.equal(life.sourceUrls.ml,origin+'/ml/schemes/life');assert.equal(life.sourceVersions.length,2);
 assert.deepEqual(life.categories,['housing']);assert.equal(life.rules,null);assert.equal(life.rulesComplete,false);assert.equal(life.applicationStatus,'unknown');
 const work=catalogue.schemes.find(s=>s.id==='lsg-employment');
 assert.equal(work.criteriaText.en,'Synthetic eligibility criterion only.');assert.equal(work.collectedDetails[0].text,'Synthetic document checklist only.');
 assert.ok(processed.pending.some(item=>item.reason==='SCHEME_DETAIL_LINK_MISSING'));
 const reversed=(await processLsgRun({...run,pages:[...run.pages].reverse()},directory)).catalogue.schemes.find(s=>s.id===life.id);
 for(const field of ['title','sourceText','sourceUrls','summary'])assert.deepEqual(reversed[field],life[field]);
 const translated=withEnglishTranslations(catalogue);
 for(const scheme of catalogue.schemes){
  const result=translated.schemes.find(s=>s.id===scheme.id);
  for(const field of ['title','summary','sourceText'])assert.deepEqual(result[field],scheme[field],'unmatched synthetic LSG evidence is not given a real cached translation');
 }
});
test('LSG rejects tampered, foreign, failed and empty evidence without changing prior data',async t=>{
 const {run,directory}=await evidence(t),before=sampleCatalogue(),copy=structuredClone(before);
 await assert.rejects(()=>processLsgRun({...run,status:'failed'},directory,before));
 await assert.rejects(()=>processLsgRun({...run,pages:[run.pages[0]]},directory,before),/No LSG schemes/);
 await assert.rejects(()=>processLsgRun({...run,pages:[...run.pages,{url:'https://attacker.example',errorCode:'failed'}]},directory),/Unexpected LSG/);
 await writeFile(resolve(directory,run.pages[1].htmlFile),'changed');
 await assert.rejects(()=>processLsgRun(run,directory,before),/hash mismatch/);assert.deepEqual(before,copy);
});
test('partial LSG refresh retains missing records, languages and old evidence dates',async t=>{
 const {run,directory}=await evidence(t),previous=(await processLsgRun(run,directory)).catalogue,original=structuredClone(previous);
 const partial={...run,status:'partial',pages:run.pages.filter(p=>p.url!==origin+'/ml/schemes/life'&&p.url!==origin+'/en/schemes/employment')};
 const {catalogue}=await processLsgRun(partial,directory,previous);
 const retained=catalogue.schemes.find(s=>s.id==='lsg-employment');
 assert.equal(retained.verification,'changed');assert.equal(retained.lastCheckedAt,previous.schemes.find(s=>s.id===retained.id).lastCheckedAt);
 assert.equal(catalogue.schemes.find(s=>s.id==='lsg-life').title.ml,previous.schemes.find(s=>s.id==='lsg-life').title.ml);
 assert.deepEqual(previous,original);
});
test('fresh unheaded LSG prose withdraws old criteria/checklists instead of retaining inferred sections',async t=>{
 const {run,directory}=await evidence(t),previous=(await processLsgRun(run,directory)).catalogue,p=run.pages.at(-1);
 const html=page('Employment Fixture','<p>This synthetic scheme describes support without defining eligibility or document sections.</p><p>Eligibility</p><p>This unheaded information remains general scheme text.</p>');
 await writeFile(resolve(directory,p.htmlFile),html);p.contentHash=hash(html);
 const scheme=(await processLsgRun(run,directory,previous)).catalogue.schemes.find(s=>s.id==='lsg-employment');
 assert.equal(scheme.criteriaText.en,'');assert.equal(scheme.criteriaExcerpt,'');assert.equal(scheme.collectedDetails,undefined);
 assert.ok(scheme.sourceText.en.includes('This unheaded information'));assert.equal(scheme.sourceStructure.en.filter(b=>b.kind==='heading').length,0);
});
test('oversized LSG articles are reported and retained as changed, never silently truncated into a new record',async t=>{
 const {run,directory}=await evidence(t),previous=(await processLsgRun(run,directory)).catalogue,p=run.pages.at(-1);
 const html=page('Employment Fixture','<p>'+('Long test prose. '.repeat(1400))+'</p>');await writeFile(resolve(directory,p.htmlFile),html);p.contentHash=hash(html);
 const {catalogue,processed}=await processLsgRun(run,directory,previous),scheme=catalogue.schemes.find(s=>s.id==='lsg-employment');
 assert.equal(scheme.verification,'changed');assert.equal(scheme.sourceText.en,previous.schemes.find(s=>s.id===scheme.id).sourceText.en);
 assert.ok(processed.pending.some(p=>p.reason==='SCHEME_DETAIL_NOT_EXTRACTED'));
});
test('multi-source merge preserves pensions exactly and reports source failure without deleting private-link IDs',async t=>{
 const {run,directory}=await evidence(t),lsg=(await processLsgRun(run,directory)).catalogue,previous=sampleCatalogue(),copy=structuredClone(previous);
 const merged=mergeCatalogues([{sourceId:'lsg',run,catalogue:lsg}],previous);
 assert.equal(validatePublication(merged),null);assert.equal(merged.sources.length,12);assert.equal(merged.schemes.length,7);
 assert.deepEqual(merged.schemes.filter(s=>s.sourceId==='pension'),previous.schemes);assert.deepEqual(previous,copy);
 const pension={...previous,runId:run.runId,generatedAt:run.finishedAt,refresh:{...previous.refresh,runId:run.runId,engine:'Playwright Chromium',finishedAt:run.finishedAt}};
 const failed=mergeCatalogues([{sourceId:'pension',catalogue:pension},{sourceId:'lsg',run:{...run,status:'failed'},error:'SOURCE_REFRESH_FAILED'}],merged);
 assert.equal(failed.schemes.length,7);assert.equal(failed.sources.find(s=>s.id==='lsg').status,'error');
 assert.equal(failed.sources.find(s=>s.id==='lsg').lastCheckedAt,lsg.generatedAt);
 assert.ok(failed.schemes.filter(s=>s.sourceId==='lsg').every(s=>s.verification==='changed'&&s.lastCheckedAt===run.finishedAt));
 const retried=mergeCatalogues([{sourceId:'pension',catalogue:pension},{sourceId:'lsg',run:{...run,status:'failed'},error:'SOURCE_REFRESH_FAILED'}],failed);
 assert.equal(retried.pendingCount,failed.pendingCount);assert.deepEqual(retried.refresh.skipped,failed.refresh.skipped);
 assert.throws(()=>mergeCatalogues([{sourceId:'lsg',error:'failed'}],merged),/No successfully processed source/);
});
test('repeated LSG processing and merging replaces changed schemes and inserts new IDs only once',async t=>{
 const {run,directory}=await evidence(t),first=(await processLsgRun(run,directory)).catalogue;
 let combined=mergeCatalogues([{sourceId:'lsg',catalogue:first}],sampleCatalogue()),source=first;
 for(let i=0;i<3;i++){
  const next=(await processLsgRun(run,directory,source)).catalogue;
  assert.deepEqual(next.schemes,source.schemes);source=next;
  const merged=mergeCatalogues([{sourceId:'lsg',catalogue:next}],combined);
  assert.deepEqual(merged.schemes,combined.schemes);combined=merged;
 }
 run.runId='browser-00000000-0000-4000-8000-000000000002';
 run.startedAt=run.finishedAt='2026-11-29T04:00:00.000Z';for(const page of run.pages)page.checkedAt=run.finishedAt;
 const oldWork=source.schemes.find(s=>s.id==='lsg-employment'),p=run.pages.at(-1);
 const changed=page('Renamed Employment Fixture','<p>Updated synthetic benefit information. This is not real government guidance.</p>');
 await writeFile(resolve(directory,p.htmlFile),changed);p.contentHash=hash(changed);
 const url=origin+'/en/schemes/new-benefit',html=page('New Benefit Fixture','<p>New synthetic benefit information. This is not real government guidance.</p>'),htmlFile='raw/'+hash(url)+'.html';
 await writeFile(resolve(directory,htmlFile),html);run.pages.push({url,httpStatus:200,checkedAt:run.finishedAt,htmlFile,contentHash:hash(html),errorCode:null});
 const updated=(await processLsgRun(run,directory,source)).catalogue;
 const merged=mergeCatalogues([{sourceId:'lsg',catalogue:updated}],combined);
 assert.equal(merged.schemes.length,8);assert.equal(new Set(merged.schemes.map(s=>s.id)).size,8);
 const work=merged.schemes.find(s=>s.id===oldWork.id);
 assert.equal(work.title.en,'Renamed Employment Fixture');assert.notEqual(work.sourceHash,oldWork.sourceHash);
 assert.deepEqual(merged.schemes.filter(s=>s.sourceId==='pension'),combined.schemes.filter(s=>s.sourceId==='pension'));
 const retried=(await processLsgRun(run,directory,updated)).catalogue;
 assert.deepEqual(mergeCatalogues([{sourceId:'lsg',catalogue:retried}],merged).schemes,merged.schemes);
});
test('schema permits only configured official sources and rejects cross-source identities',async t=>{
 const {run,directory}=await evidence(t),lsg=(await processLsgRun(run,directory)).catalogue;
 assert.equal(officialURL(start),true);assert.equal(officialURL('https://unrelated.gov.in'),false);
 const merged=mergeCatalogues([{sourceId:'lsg',catalogue:lsg}],sampleCatalogue());assert.equal(validateCatalogue(merged),null);
 for(const change of [c=>{c.schemes[0].sourceId='lsg';},c=>{c.sources[1].url='https://welfarepension.lsgkerala.gov.in/index.aspx';},c=>{c.sources.push({...c.sources[1]});},c=>{c.sources.splice(1,1);}]){
  const invalid=structuredClone(merged);change(invalid);assert.ok(validateCatalogue(invalid));
 }
});
test('two-source snapshots build without frontend changes and serve with no runtime crawling',async t=>{
 const {run,directory}=await evidence(t),lsg=(await processLsgRun(run,directory)).catalogue,catalogue=mergeCatalogues([{sourceId:'lsg',catalogue:lsg}],sampleCatalogue());
 const path=resolve(directory,'catalogue.json'),output=resolve(directory,'deploy');await writeFile(path,JSON.stringify(catalogue));
 await buildSnapshot(path,output);
 const staged=JSON.parse(await readFile(resolve(output,'api/catalogue.json'),'utf8'));assert.equal(staged.schemes.length,7);
 assert.equal(await readFile(resolve(output,'web/styles.css'),'utf8'),await readFile(new URL('../web/styles.css',import.meta.url),'utf8'));
 const env=environment({files:{'catalogue.json':staged},netFetch:()=>{throw new Error('Runtime crawl forbidden');}});
 const response=await handler.fetch(new Request('https://mer-nedaam.fazt.sh/api/catalogue'),env);
 assert.equal(response.status,200);assert.equal((await response.json()).sources.length,12);
});
