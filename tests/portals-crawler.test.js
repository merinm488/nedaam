import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,mkdir,writeFile,rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';
import * as suneethi from '../scripts/crawler/suneethi.mjs';
import * as fims from '../scripts/crawler/fims.mjs';
import { SUNEETHI_SOURCE,FIMS_SOURCE } from '../api/source-config.js';
import { processPortalRun } from '../scripts/process/portals.mjs';
import { mergeCatalogues } from '../scripts/process/merge.mjs';
import { validatePublication } from '../scripts/lib/publication.mjs';
import { validateCatalogue } from '../api/schema.js';
import { sourceBlocks,validSourceStructure,cleanText,headedText } from '../web/lib/source-content.js';
import { hash } from '../scripts/lib/files.mjs';
import { sampleCatalogue } from './pension-fixtures.js';
const title='Synthetic fishing support',intro='Only synthetic test beneficiaries receive this support. This unheaded description is not an eligibility section.';
const card=(code='1234',name=title)=>`<div class="scheme-card"><div class="scheme-content"><h4 class="scheme-expansion">${name}</h4><p>${intro}</p><p>Complete later index paragraph.</p></div><input name="scheme_code" value="${code}"></div>`;
const listing=()=>`<header>Navigation noise</header><form id="schemedetails" action="scheme_details.php">${card()}${card('1235','Second test scheme')}</form><footer>Footer noise</footer>`;
const detail=(name=title,extra='')=>`<div id="mainContant"><div class="panel-info"><table><tr><td>Name Of Service</td><td>${name}</td></tr><tr><td>Description</td><td><p>Complete first detail paragraph.</p><p><strong>Key Approaches of the Initiative</strong></p><p>Complete later approaches.</p><h4>Key Services for Survivors</h4><p>Complete later services.</p>${extra}</td></tr><tr><td>Service Eligibility</td><td>Explicit source criterion.</td></tr><tr><td>Documents required</td><td><ul><li>Test document one.</li><li>Test document two.</li></ul></td></tr><tr><td>Whom To Contact</td><td>Test contact.</td></tr></table></div></div>`;
const panel=(name,body,anchor='collapseOne')=>`<div class="accordion-item"><h2 class="accordion-header"><button><h4>${name}</h4></button></h2><div class="accordion-collapse" id="${anchor}"><div class="accordion-body">${body}</div></div></div>`;
const action={type:'fims-scheme-detail',code:'1234',title};
const fimsKey=fims.detailURL+'#scheme-1234';
async function evidence(t){
 const directory=await mkdtemp(resolve(tmpdir(),'nedaam-portals-test-'));t.after(()=>rm(directory,{recursive:true,force:true}));await mkdir(resolve(directory,'raw'));
 const now='2026-11-30T10:00:00.000Z',run={formatVersion:1,mode:'local-headless',runId:'browser-00000000-0000-4000-8000-000000000005',sourceId:'fims',sourceUrl:FIMS_SOURCE.url,status:'completed',startedAt:now,finishedAt:now,pages:[],documents:[],skipped:[]};
 async function add(url,html,metadata={}){
  const htmlFile='raw/'+hash(metadata.key||url)+'.html';await writeFile(resolve(directory,htmlFile),html);
  run.pages.push({url,httpStatus:200,checkedAt:now,htmlFile,contentHash:hash(html),errorCode:null,...metadata});
 }
 await add(FIMS_SOURCE.url,listing());await add(fims.detailURL,detail(),{action,key:fimsKey});
 return {directory,run,add};
}
const assertComplete=scheme=>{
 assert.ok(validSourceStructure(scheme.sourceStructure,scheme.text));
 assert.equal(cleanText(sourceBlocks(scheme.text,scheme.sourceStructure).map(b=>b.text).join(' ')),cleanText(scheme.text));
};
test('new portal scopes exclude logins, searches, nonempty tokens, credentials and unsafe paths',()=>{
 for(const [adapter,source] of [[suneethi,SUNEETHI_SOURCE],[fims,FIMS_SOURCE]]){
  assert.equal(adapter.classifyLink(source.url).kind,'html');
  for(const url of ['https://evil.example/','http://'+new URL(source.url).host+new URL(source.url).pathname,'/login.php','/profile_search.php','/private.pdf',source.url+(source.url.includes('?')?'&':'?')+'person=123','https://user@'+new URL(source.url).host+new URL(source.url).pathname])assert.ok(adapter.classifyLink(url).reason,url);
  assert.equal(adapter.browserRequestAllowed(source.url,'POST','document',true),false);
  assert.equal(adapter.browserRequestAllowed(source.url,'GET','xhr',false),false);
 }
 assert.equal(suneethi.classifyLink('../../smartoffice/suneethi_downloads/test%20form.pdf').kind,'pdf');
 assert.ok(suneethi.classifyLink('../../smartoffice/suneethi_downloads/%252fprivate.pdf').reason);
 assert.ok(fims.classifyLink(FIMS_SOURCE.url+'secret').reason);assert.ok(fims.classifyLink(FIMS_SOURCE.url+'&gtoken=').reason);
 assert.ok(fims.classifyLink(fims.detailURL+'?scheme_code=1234').reason);
});
test('Suneethi robots soft-missing exception is limited to the exact public homepage and verified layout',()=>{
 assert.equal(suneethi.robotsRedirect(302,SUNEETHI_SOURCE.url),SUNEETHI_SOURCE.url);
 for(const [status,url] of [[403,SUNEETHI_SOURCE.url],[302,'https://evil.example'],[302,'/auth_login.php'],[200,SUNEETHI_SOURCE.url]])assert.equal(suneethi.robotsRedirect(status,url),null);
 const home='<a href="criteria.php">Criteria</a><div id="services"><div class="services__content"><ol><li>Public service</li></ol></div></div>';
 assert.equal(suneethi.softMissingRobots(200,home),true);
 for(const [status,html] of [[403,home],[200,'<html>Unknown page</html>'],[200,home+'\nUser-agent: *\nDisallow: /'],[200,home+'captcha']])assert.equal(suneethi.softMissingRobots(status,html),false);
});
test('Suneethi expands every static panel, preserves headings, line breaks, tables and unheaded information',()=>{
 const body='<p>'+intro+'</p>Unheaded criteria-like text.<br>Later information.<h4>Key Approaches of the Initiative</h4><p>Detailed approach.</p><p><strong>Key Services for Survivors</strong></p><p>Final service.</p><table><tr><td>Rate</td><td>100</td></tr></table><a href="../../smartoffice/suneethi_downloads/test.pdf">Certificate</a>';
 const parsed=suneethi.extractPage('<div id="accordionExample">'+panel('Synthetic programme I',body)+panel('Synthetic programme II','Second distinct description.','collapseTwo')+'</div>',suneethi.criteriaURL);
 assert.equal(parsed.schemes.length,2);assert.notEqual(parsed.schemes[0].id,parsed.schemes[1].id);
 const scheme=parsed.schemes[0];assertComplete(scheme);assert.ok(scheme.text.includes('Rate\n100'));assert.ok(scheme.text.endsWith('Certificate'));
 assert.equal(headedText(sourceBlocks(scheme.text,scheme.sourceStructure),'criteria'),'');assert.equal(parsed.links[0].kind,'pdf');
 assert.deepEqual(sourceBlocks(scheme.text,scheme.sourceStructure).filter(b=>b.kind==='heading').map(b=>b.text),['Key Approaches of the Initiative','Key Services for Survivors']);
 assert.equal(suneethi.extractPage('<h1>Unexpected page</h1>',suneethi.criteriaURL).schemes.length,0);
});
test('Suneethi home-to-detail joins are exact-source bound, not positional or guessed eligibility',()=>{
 const text='Test programme - full unheaded description.',home='<div id="services"><div class="services__content"><ol><li>'+text+'</li></ol></div></div>';
 const links=[{introHash:hash(text),titleHash:hash('Test programme')}];
 const result=suneethi.extractPage(home,SUNEETHI_SOURCE.url,null,links);
 assert.equal(result.schemes[0].id,'suneethi-'+hash('Test programme').slice(0,24));assert.equal(result.schemes[0].text,text);
 const changed=suneethi.extractPage(home.replace('full','changed'),SUNEETHI_SOURCE.url,null,links);
 assert.equal(changed.schemes.length,0);assert.ok(changed.skipped.some(p=>p.reason==='SUNEETHI_INDEX_IDENTITY_NEEDS_REVIEW'));
});
test('FIMS discovers separate read-only states for repeated-name forms, and rejects arbitrary POSTs',()=>{
 const page=fims.extractPage(listing(),FIMS_SOURCE.url);
 assert.equal(page.schemes.length,2);assert.equal(new Set(page.links.map(l=>l.key)).size,2);assert.doesNotMatch(page.text,/noise/);
 assert.equal(page.schemes[0].text,intro+'\nComplete later index paragraph.');
 assert.equal(fims.browserRequestAllowed(fims.detailURL,'POST','document',true,action,'scheme_code=1234'),true);
 for(const body of ['scheme_code=1235','scheme_code=1234&scheme_code=1235','scheme_code=1234&person=1','password=test'])assert.equal(fims.browserRequestAllowed(fims.detailURL,'POST','document',true,action,body),false);
 assert.equal(fims.browserRequestAllowed(fims.detailURL,'POST','xhr',false,action,'scheme_code=1234'),false);
});
test('FIMS retains full labelled detail fields and matches the returned service name before attribution',()=>{
 const page=fims.extractPage(detail(),fims.detailURL,action),scheme=page.schemes[0];assertComplete(scheme);
 const blocks=sourceBlocks(scheme.text,scheme.sourceStructure);
 assert.equal(headedText(blocks,'criteria'),'Explicit source criterion.');assert.equal(headedText(blocks,'documents'),'Test document one.\nTest document two.');assert.ok(scheme.text.endsWith('Test contact.'));
 assert.equal(fims.extractPage(detail('Wrong scheme'),fims.detailURL,action).schemes.length,0);
 assert.equal(fims.extractPage(detail(),fims.detailURL).schemes.length,0);
});
test('processing merges cards and full details without changing pensions, headings or document lists',async t=>{
 const {run,directory}=await evidence(t),{catalogue}=await processPortalRun(run,directory);
 assert.equal(validatePublication(catalogue),null);assert.equal(catalogue.schemes.length,2);
 const scheme=catalogue.schemes.find(s=>s.id==='fims-1234');assert.ok(scheme.sourceText.en.startsWith(intro));assert.ok(scheme.sourceText.en.endsWith('Test contact.'));assert.ok(scheme.sourceText.en.includes('Complete later services.'));
 assert.ok(scheme.summary.en.startsWith('Complete first detail paragraph.'));assert.ok(scheme.summary.en.endsWith('Complete later services.'));assert.doesNotMatch(scheme.summary.en,/Only synthetic test beneficiaries/);
 assert.equal(scheme.criteriaText.en,'Explicit source criterion.');assert.equal(scheme.collectedDetails[0].text,'Test document one.\nTest document two.');assert.equal(scheme.rules,null);assert.equal(scheme.applicationStatus,'unknown');assert.equal(scheme.scope,'unknown');
 const pension=sampleCatalogue(),copy=structuredClone(pension),merged=mergeCatalogues([{sourceId:'fims',catalogue}],pension);
 assert.deepEqual(merged.schemes.filter(s=>s.sourceId==='pension'),pension.schemes);assert.deepEqual(pension,copy);
 assert.equal(merged.sources.length,12);assert.equal(validatePublication(merged),null);
});
test('partial detail failures retain complete previous records and evidence dates, not just fresh cards',async t=>{
 const {run,directory}=await evidence(t),previous=(await processPortalRun(run,directory)).catalogue;
 const partial={...run,status:'partial',pages:[run.pages[0],{...run.pages[1],errorCode:'SOURCE_HTTP_ERROR'}]};
 const {catalogue}=await processPortalRun(partial,directory,previous),record=catalogue.schemes.find(s=>s.id==='fims-1234');
 assert.deepEqual(record,{...previous.schemes[0],verification:'changed'});
});
test('fresh unheaded details withdraw old derived criteria but do not delete the narrative',async t=>{
 const {run,directory}=await evidence(t),previous=(await processPortalRun(run,directory)).catalogue,p=run.pages[1];
 const html=detail().replace('Service Eligibility','General information').replace('Documents required','Additional information');
 await writeFile(resolve(directory,p.htmlFile),html);p.contentHash=hash(html);
 const record=(await processPortalRun(run,directory,previous)).catalogue.schemes[0];assert.equal(record.criteriaText.en,'');assert.equal(record.collectedDetails,undefined);assert.ok(record.sourceText.en.includes('Explicit source criterion.'));assert.ok(record.sourceText.en.includes('Test document two.'));
});
test('tampered, foreign, undiscovered and all-failed portal evidence cannot replace a snapshot',async t=>{
 const {run,directory}=await evidence(t);
 await assert.rejects(()=>processPortalRun({...run,status:'failed'},directory));
 await assert.rejects(()=>processPortalRun({...run,pages:[...run.pages,{url:'https://evil.example',errorCode:'failed'}]},directory),/Unexpected portal/);
 const changed=structuredClone(run);changed.pages[1].key='invented';await assert.rejects(()=>processPortalRun(changed,directory),/not discovered/);
 await writeFile(resolve(directory,run.pages[1].htmlFile),'tampered');await assert.rejects(()=>processPortalRun(run,directory),/hash mismatch/);
});
test('oversized descriptions are reported instead of silently shortened into published schemes',async t=>{
 const {run,directory}=await evidence(t),previous=(await processPortalRun(run,directory)).catalogue,p=run.pages[1],html=detail(title,'<p>'+('Important full prose. '.repeat(1100))+'</p>');
 await writeFile(resolve(directory,p.htmlFile),html);p.contentHash=hash(html);
 const {catalogue,processed}=await processPortalRun(run,directory,previous);assert.equal(catalogue.schemes[0].verification,'changed');assert.equal(catalogue.schemes[0].sourceText.en,previous.schemes[0].sourceText.en);assert.ok(processed.pending.some(p=>p.reason==='SCHEME_DETAIL_NOT_EXTRACTED'));
});
test('partial Suneethi refresh retains a separately dated introduction while refreshing detail text',async t=>{
 const {run,directory,add}=await evidence(t);run.sourceId='suneethi';run.sourceUrl=SUNEETHI_SOURCE.url;run.pages=[];
 await add(SUNEETHI_SOURCE.url,'<div id="services"><p>Synthetic public service index with no matched introduction.</p></div>');
 const name='Synthetic Suneethi programme',body='<p>Fresh complete unheaded detail information.</p>';
 await add(suneethi.criteriaURL,'<div id="accordionExample">'+panel(name,body)+'</div>');
 const previous=(await processPortalRun(run,directory)).catalogue,old=previous.schemes[0],introText='Previously collected introduction.';
 const original=old.sourceText.en;old.sourceText.en=introText+'\n'+original;
 old.sourceStructure.en=[{kind:'p',start:0,end:introText.length},...old.sourceStructure.en.map(b=>({...b,start:b.start+introText.length+1,end:b.end+introText.length+1}))];
 old.sourceVersions.unshift({url:SUNEETHI_SOURCE.url,part:'intro',language:'en',start:0,end:introText.length,checkedAt:'2026-11-20T00:00:00Z',contentHash:'a'.repeat(64)});
 const {catalogue,processed}=await processPortalRun(run,directory,previous),record=catalogue.schemes[0];
 assert.equal(record.sourceText.en,introText+'\n'+original);assert.equal(record.verification,'changed');assert.equal(record.sourceVersions[0].checkedAt,'2026-11-20T00:00:00Z');assert.equal(record.criteriaText.en,'');
 assert.ok(processed.pending.some(p=>p.reason==='SCHEME_INTRO_RETAINED'));assert.equal(validatePublication(catalogue),null);
});
test('FIMS repeat collection updates existing codes and adds each newly discovered code only once',async t=>{
 const {run,directory,add}=await evidence(t),first=(await processPortalRun(run,directory)).catalogue;
 let previous=first;
 for(let i=0;i<3;i++){
  const next=(await processPortalRun(run,directory,previous)).catalogue;
  assert.deepEqual(next.schemes,previous.schemes);previous=next;
 }
 run.runId='browser-00000000-0000-4000-8000-000000000006';
 run.startedAt=run.finishedAt='2026-12-01T10:00:00.000Z';for(const page of run.pages)page.checkedAt=run.finishedAt;
 const html=detail(title,'<p>Updated benefit information, for testing only.</p>');
 await writeFile(resolve(directory,run.pages[1].htmlFile),html);run.pages[1].contentHash=hash(html);
 const index=listing().replace('</form>',card('1236','New test scheme')+'</form>');
 await writeFile(resolve(directory,run.pages[0].htmlFile),index);run.pages[0].contentHash=hash(index);
 await add(fims.detailURL,detail('New test scheme'),{key:fims.detailURL+'#scheme-1236',action:{type:'fims-scheme-detail',code:'1236',title:'New test scheme'}});
 const updated=(await processPortalRun(run,directory,previous)).catalogue;
 assert.deepEqual(updated.schemes.map(s=>s.id).sort(),['fims-1234','fims-1235','fims-1236']);
 assert.match(updated.schemes.find(s=>s.id==='fims-1234').sourceText.en,/Updated benefit information/);
 assert.equal(updated.schemes.find(s=>s.id==='fims-1235').sourceText.en,first.schemes.find(s=>s.id==='fims-1235').sourceText.en);
 assert.deepEqual((await processPortalRun(run,directory,updated)).catalogue.schemes,updated.schemes);
});
test('a refreshed listing-only FIMS record can update without replacing previously collected full details',async t=>{
 const {run,directory}=await evidence(t),previous=(await processPortalRun(run,directory)).catalogue;
 const p=run.pages[0],html=listing().replace('Second test scheme','Renamed second test scheme');
 await writeFile(resolve(directory,p.htmlFile),html);p.contentHash=hash(html);
 const updated=(await processPortalRun(run,directory,previous)).catalogue;
 assert.equal(updated.schemes.length,2);
 assert.equal(updated.schemes.find(s=>s.id==='fims-1235').title.en,'Renamed second test scheme');
 assert.equal(updated.schemes.find(s=>s.id==='fims-1235').collectionCoverage,'listing_only');
 assert.equal(updated.schemes.find(s=>s.id==='fims-1235').verification,'source_confirmed');
 assert.deepEqual((await processPortalRun(run,directory,updated)).catalogue.schemes,updated.schemes);
});
test('Suneethi ambiguous title changes require review instead of duplicating retained schemes',async t=>{
 const {run,directory,add}=await evidence(t);run.sourceId='suneethi';run.sourceUrl=SUNEETHI_SOURCE.url;run.pages=[];
 await add(SUNEETHI_SOURCE.url,'<div id="services"><p>Synthetic public service index without reviewed introductions.</p></div>');
 const name='Original synthetic programme',other='Other synthetic programme',renamed='Renamed synthetic programme';
 const body='<p>Full synthetic description, not official government guidance.</p>';
 await add(suneethi.criteriaURL,'<div id="accordionExample">'+panel(name,body)+panel(other,body,'collapseTwo')+'</div>');
 const original=(await processPortalRun(run,directory)).catalogue,oldId='suneethi-'+hash(name).slice(0,24);
 const html='<div id="accordionExample">'+panel(renamed,body,'collapseThree')+panel(other,body,'collapseOne')+'</div>';
 await writeFile(resolve(directory,run.pages[1].htmlFile),html);run.pages[1].contentHash=hash(html);
 const pending=(await processPortalRun(run,directory,original)).catalogue;
 assert.equal(pending.schemes.length,2,'a renamed title must not become a third scheme, even when anchors also move');
 assert.equal(pending.schemes.find(s=>s.id===oldId).verification,'changed');
 assert.ok(pending.refresh.skipped.some(p=>p.reason==='SUNEETHI_SCHEME_IDENTITY_REVIEW_REQUIRED'));
 assert.deepEqual((await processPortalRun(run,directory,pending)).catalogue.schemes,pending.schemes);
 const reviews={links:[],titleAliases:[{titleHash:hash(renamed),id:oldId}]};
 const approved=(await processPortalRun(run,directory,pending,reviews)).catalogue;
 assert.equal(approved.schemes.length,2);assert.equal(approved.schemes.find(s=>s.id===oldId).title.en,renamed);
 assert.equal(approved.schemes.find(s=>s.id===oldId).verification,'source_confirmed');
 assert.deepEqual((await processPortalRun(run,directory,approved,reviews)).catalogue.schemes,approved.schemes);
});
test('an entirely ambiguous Suneethi rename retains the previous record but cannot supply fresh publication evidence',async t=>{
 const {run,directory,add}=await evidence(t);run.sourceId='suneethi';run.sourceUrl=SUNEETHI_SOURCE.url;run.pages=[];
 await add(SUNEETHI_SOURCE.url,'<div id="services"><p>Synthetic public service index without reviewed introductions.</p></div>');
 const body='<p>Full synthetic description, not official government guidance.</p>';
 await add(suneethi.criteriaURL,'<div id="accordionExample">'+panel('Original only scheme',body)+'</div>');
 const previous=(await processPortalRun(run,directory)).catalogue;
 const html='<div id="accordionExample">'+panel('Renamed only scheme',body)+'</div>';
 await writeFile(resolve(directory,run.pages[1].htmlFile),html);run.pages[1].contentHash=hash(html);
 const retained=(await processPortalRun(run,directory,previous)).catalogue;
 assert.deepEqual(retained.schemes,[{...previous.schemes[0],verification:'changed'}]);
 assert.equal(validatePublication(retained),'Missing successful extraction evidence');
 assert.throws(()=>mergeCatalogues([{sourceId:'suneethi',catalogue:retained}],previous),/Missing successful extraction evidence/);
});
test('Suneethi reordered panels and genuinely new schemes do not change existing IDs',async t=>{
 const {run,directory,add}=await evidence(t);run.sourceId='suneethi';run.sourceUrl=SUNEETHI_SOURCE.url;run.pages=[];
 await add(SUNEETHI_SOURCE.url,'<div id="services"><p>Synthetic public service index without reviewed introductions.</p></div>');
 const body='<p>Full synthetic description, not official government guidance.</p>';
 await add(suneethi.criteriaURL,'<div id="accordionExample">'+panel('First test scheme',body)+panel('Second test scheme',body,'collapseTwo')+'</div>');
 const first=(await processPortalRun(run,directory)).catalogue;
 const html='<div id="accordionExample">'+panel('New test scheme',body)+panel('Second test scheme',body,'collapseThree')+panel('First test scheme',body,'collapseTwo')+'</div>';
 await writeFile(resolve(directory,run.pages[1].htmlFile),html);run.pages[1].contentHash=hash(html);
 const updated=(await processPortalRun(run,directory,first)).catalogue;
 assert.equal(updated.schemes.length,3);
 for(const old of first.schemes)assert.equal(updated.schemes.find(s=>s.id===old.id).title.en,old.title.en);
 assert.deepEqual((await processPortalRun(run,directory,updated)).catalogue.schemes,updated.schemes);
});
test('Suneethi reviewed title aliases apply to both introductions and details and reject conflicting identities',()=>{
 const old='Old test title',name='New test title',text='Synthetic reviewed introduction.',id='suneethi-'+hash(old).slice(0,24);
 const links=[{introHash:hash(text),titleHash:hash(name)}],aliases=[{titleHash:hash(name),id}];
 const home='<div id="services"><div class="services__content"><ol><li>'+text+'</li></ol></div></div>';
 const html='<div id="accordionExample">'+panel(name,'<p>Synthetic detailed description.</p>')+'</div>';
 assert.equal(suneethi.extractPage(home,SUNEETHI_SOURCE.url,null,links,aliases).schemes[0].id,id);
 assert.equal(suneethi.extractPage(html,suneethi.criteriaURL,null,links,aliases).schemes[0].id,id);
 for(const invalid of [[{titleHash:'invalid',id}],[{titleHash:hash(name),id:'pension-1'}],[...aliases,...aliases]])assert.throws(()=>suneethi.extractPage(html,suneethi.criteriaURL,null,links,invalid),/Invalid Suneethi title aliases/);
});
test('catalogue supports expanded coverage beyond 50 schemes but retains a finite size bound',()=>{
 const c=sampleCatalogue(),template=c.schemes[0];c.schemes=Array.from({length:72},(_,i)=>({...template,id:'test-'+i}));assert.equal(validateCatalogue(c),null);
 c.schemes=Array.from({length:201},(_,i)=>({...template,id:'test-'+i}));assert.equal(validateCatalogue(c),'Invalid catalogue size');
});
