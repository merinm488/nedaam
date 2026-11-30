import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,mkdir,writeFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { classifyLink,browserRequestAllowed,extractPage,languageAlternates,navigationHeaders } from '../scripts/crawler/kerala.mjs';
import { robotsPolicyText } from '../scripts/crawler/browser.mjs';
import { configuredSources } from '../scripts/crawler/sources.mjs';
import { processKeralaRun,reviewHash,reviewProblem } from '../scripts/process/kerala.mjs';
import { mergeCatalogues } from '../scripts/process/merge.mjs';
import { hash } from '../scripts/lib/files.mjs';
import { validatePublication } from '../scripts/lib/publication.mjs';
import { validateCatalogue,officialURL } from '../api/schema.js';
import { sampleCatalogue } from './pension-fixtures.js';
const origin='https://kerala.gov.in',path='/articledetail/MTIzLjQ1/0',en=origin+path+'?lan=en',ml=origin+path+'?lan=mal';
const now='2026-11-30T08:00:00.000Z';
// Entirely synthetic, not real benefit data or a live fallback.
const body='This synthetic fixture describes an ongoing scheme for parser tests, not a real government benefit.';
const mlBody='പരിശോധനയ്ക്കായി മാത്രം സൃഷ്ടിച്ച പദ്ധതി വിവരണം. യഥാർത്ഥ സർക്കാർ ആനുകൂല്യമോ അപേക്ഷാ നിർദ്ദേശമോ അല്ല.';
const article=(title,value)=>`<html><title>Portal</title><nav>Menu noise</nav><div class="post-details"><h2 class="post-title">${title}</h2><div class="detail-inner"><p>${value}</p><p><span class="text-primary">Last updated: 2026-11-20 10:00:00</span></p><span><small>Article 999</small></span><div class="share-list">Social noise</div></div></div><aside>Sidebar noise</aside><footer>Footer noise</footer></html>`;
const listing=`<div class="single-blog"><a href="${path}"><img></a><a href="${path}"><h5>Synthetic scheme</h5></a></div>`;
async function evidence(t){
 const directory=await mkdtemp(resolve(tmpdir(),'nedaam-kerala-test-'));t.after(()=>rm(directory,{recursive:true,force:true}));await mkdir(resolve(directory,'raw'));
 const run={formatVersion:1,mode:'local-headless',sourceId:'kerala',sourceUrl:origin+'/',runId:'browser-00000000-0000-4000-8000-000000000003',status:'completed',startedAt:now,finishedAt:now,pages:[],documents:[],skipped:[]};
 for(const [url,html] of [[origin+'/initiatives?page=1&lan=en',listing],[en,article('Synthetic active fixture',body)],[ml,article('പരിശോധന പദ്ധതി',mlBody)],[origin+'/articledetail/NDU2LjE=/0?lan=en',article('Unreviewed news',body)]]){
  const htmlFile='raw/'+hash(url)+'.html';await writeFile(resolve(directory,htmlFile),html);
  run.pages.push({url,httpStatus:200,checkedAt:now,htmlFile,contentHash:hash(html),...extractPage(html,url),errorCode:null});
 }
 const review={id:'kerala-synthetic',path,reviewedAt:now,validUntil:'2026-12-15T00:00:00Z',categories:['education'],hashes:{en:reviewHash(run.pages[1]),ml:reviewHash(run.pages[2])},evidence:body,criteria:{en:[body],ml:[mlBody]}};
 return {run,directory,review,reviews:{version:1,schemes:[review]}};
}
test('Kerala source is selectable; only bounded public articles/listing GETs are allowed',async()=>{
 const config=(await configuredSources(['--source','kerala']))[0];assert.equal(config.url,origin+'/');
 const pinned=config.paths.filter(url=>new URL(url).pathname.startsWith('/articledetail/'));
 assert.ok(pinned.length>0,'reviewed schemes are seeded even after they leave rolling indexes');
 for(const url of pinned)assert.ok(config.paths.includes(languageAlternates(url)[0].url));
 assert.ok(config.paths.length<=config.maxPages);
 assert.equal(officialURL(origin+'/'),true);
 assert.equal(classifyLink(en).url,en);
 assert.equal(classifyLink(path+'#anchor',origin+'/initiatives?page=1&lan=en').url,en);
 assert.equal(languageAlternates(en)[0].url,ml);
 assert.equal(classifyLink('/initiatives?lan=en&page=2').url,origin+'/initiatives?page=2&lan=en');
 for(const url of ['http://kerala.gov.in/','https://kerala.gov.in.evil.example/','https://user@kerala.gov.in/',origin+':444/','/login','/setbilingualval','/feedback','/articledetail/ZXZpbA==/0','/articledetail/%4dTIzLjQ1/0','/initiatives?page=4','/newsandannouncements?page=2','/initiatives?page=1&page=2','/initiatives?lan=en&lan=mal','/initiatives?person=1','/initiatives?lan=eng'])assert.ok(classifyLink(url).reason,url);
 assert.deepEqual(navigationHeaders(origin+'/initiatives?page=1&lan=en'),{'X-Requested-With':'XMLHttpRequest'});
 assert.deepEqual(navigationHeaders(en),{});
 assert.equal(browserRequestAllowed(en,'GET','document',true),true);
 for(const args of [[en,'POST','document',true],[en,'GET','xhr',false],[origin+'/assets/code.js','GET','script',false],['https://evil.example','GET','document',true]])assert.equal(browserRequestAllowed(...args),false);
});
test('real missing robots files allow crawling, but soft errors, refusals and server errors fail closed',()=>{
 assert.equal(robotsPolicyText(404,'<html>Not found</html>'),'');assert.equal(robotsPolicyText(410,'<html>Gone</html>'),'');
 assert.equal(robotsPolicyText(200,'User-agent: *\nDisallow: /'),'User-agent: *\nDisallow: /');
 for(const status of [200,301,401,403,429,500,503])assert.throws(()=>robotsPolicyText(status,'<html>Not found</html>'),/ROBOTS_UNREADABLE/);
});
test('Kerala extractor handles fragment listings, strips chrome and separates source date from article evidence',()=>{
 const index=extractPage(listing,origin+'/initiatives?page=1&lan=en');
 assert.equal(index.links.length,1);assert.equal(index.links[0].label,'Synthetic scheme');assert.equal(index.links[0].url,en);
 const news=extractPage(`<div class="card-body"><h5 class="card-title">Test news</h5><a href="/whatsnewdetailwise/MTIzLjQ1">Read more</a></div>`,origin+'/newsandannouncements?page=1&lan=en');
 assert.equal(news.links.length,1);
 assert.equal(extractPage('<html>Unsupported listing</html>',origin+'/initiatives?page=1&lan=en').text,'');
 const page=extractPage(article('Fixture',body),en);
 assert.equal(page.text,body);assert.equal(page.sourceUpdatedAt,'2026-11-20 10:00:00');assert.equal(page.sections.length,1);
 assert.doesNotMatch(page.text,/noise|Last updated|999/);
 assert.equal(extractPage('<h1>Changed layout</h1>',en).text,'');
});
test('only exact-source reviewed current schemes are admitted, never general news or invented application windows',async t=>{
 const {run,directory,reviews}=await evidence(t);
 const {catalogue,processed}=await processKeralaRun(run,directory,undefined,reviews,now);
 assert.equal(validatePublication(catalogue),null);assert.equal(catalogue.schemes.length,1);
 const s=catalogue.schemes[0];assert.equal(s.sourceId,'kerala');assert.equal(s.sourceText.en,body);assert.equal(s.sourceText.ml,mlBody);
 assert.equal(s.translation.en,'original');assert.equal(s.translation.ml,'original');assert.equal(s.criteriaText.en,'','an unheaded reviewed quotation is not eligibility');
 assert.equal(s.activity.status,'reported_active');assert.equal(s.applicationStatus,'unknown');assert.equal(s.deadline,null);assert.equal(s.rulesComplete,false);assert.equal(s.rules,null);
 assert.ok(processed.pending.some(p=>p.reason==='SCHEME_REVIEW_REQUIRED'));
 const previous=sampleCatalogue(),merged=mergeCatalogues([{sourceId:'kerala',catalogue}],previous);
 assert.equal(validatePublication(merged),null);assert.equal(merged.sources.length,12);assert.deepEqual(merged.schemes.filter(s=>s.sourceId==='pension'),previous.schemes);
});
test('explicit article headings, rather than reviewed prose selections, determine criteria and documents',async t=>{
 const {run,directory,reviews}=await evidence(t),page=run.pages[1];
 const html=article('Synthetic active fixture',body+'</p><p><strong>Eligibility criteria</strong></p><p>Explicit test condition.</p><h3>Key Services</h3><p>Not a condition.</p><h3>Documents required</h3><p>Explicit test document.');
 await writeFile(resolve(directory,page.htmlFile),html);page.contentHash=hash(html);Object.assign(page,extractPage(html,en));
 reviews.schemes[0].hashes.en=reviewHash(page);
 const {catalogue}=await processKeralaRun(run,directory,undefined,reviews,now),scheme=catalogue.schemes[0];
 assert.equal(scheme.criteriaText.en,'Explicit test condition.');assert.equal(scheme.criteriaText.ml,'');
 assert.equal(scheme.collectedDetails[0].text,'Explicit test document.');
 assert.equal(scheme.sourceStructure.en.filter(b=>b.kind==='heading').length,3);
 assert.equal(validatePublication(catalogue),null);
});
test('review gate rejects changed, stale, future and unsubstantiated activity evidence',async t=>{
 const {run,review}=await evidence(t),page=run.pages[1];
 assert.equal(reviewProblem(review,page,now),null);
 assert.equal(reviewProblem(undefined,page,now),'SCHEME_REVIEW_REQUIRED');
 assert.equal(reviewProblem(review,{...page,text:body+' changed'},now),'ACTIVITY_EVIDENCE_CHANGED');
 assert.equal(reviewProblem({...review,evidence:'No current source ever said this fictitious information.'},page,now),'ACTIVITY_EVIDENCE_CHANGED');
 assert.equal(reviewProblem(review,page,'2027-01-01T00:00:00Z'),'ACTIVITY_REVIEW_EXPIRED');
 assert.equal(reviewProblem({...review,reviewedAt:'2026-12-01T00:00:00Z'},page,now),'ACTIVITY_REVIEW_EXPIRED');
 assert.equal(reviewProblem(review,{...page,sourceUpdatedAt:'2025-01-01 00:00:00'},now),'ACTIVITY_EVIDENCE_NOT_CURRENT');
 assert.equal(reviewProblem(review,{...page,sourceUpdatedAt:'2027-01-01 00:00:00'},now),'ACTIVITY_EVIDENCE_NOT_CURRENT');
});
test('expired reviews retain existing IDs and original dates without renewing active status',async t=>{
 const {run,directory,reviews}=await evidence(t),previous=(await processKeralaRun(run,directory,undefined,reviews,now)).catalogue;
 const {catalogue}=await processKeralaRun(run,directory,previous,reviews,'2027-01-01T00:00:00Z');
 assert.equal(catalogue.schemes[0].id,previous.schemes[0].id);assert.equal(catalogue.schemes[0].lastCheckedAt,now);
 assert.equal(catalogue.schemes[0].verification,'changed');assert.equal(catalogue.schemes[0].activity.status,'unverified');
 assert.equal(previous.schemes[0].activity.status,'reported_active');
 await assert.rejects(()=>processKeralaRun(run,directory,undefined,reviews,'2027-01-01T00:00:00Z'),/No reviewed current/);
});
test('date-only news notices and explicit deadlines do not become permanently open schemes',async t=>{
 const news=extractPage(`<div class="post-details"><h2 class="post-title">Fixture</h2><div class="detail-inner"><p>${body}</p><p class="float-right">Last updated on :28-11-2026</p></div></div>`,en);
 assert.equal(news.sourceUpdatedAt,'2026-11-28');assert.equal(news.text,body);
 const {run,directory,reviews}=await evidence(t);
 reviews.schemes[0].applicationWindow={deadline:'2026-12-10',evidence:body};
 const previous=(await processKeralaRun(run,directory,undefined,reviews,now)).catalogue;
 assert.equal(previous.schemes[0].applicationStatus,'open');assert.equal(previous.schemes[0].deadline,'2026-12-10T18:29:59.999Z');
 assert.equal(previous.schemes[0].deadlinePrecision,'day');
 assert.equal(reviewProblem(reviews.schemes[0],run.pages[1],'2026-12-10T18:29:00Z'),null);
 assert.equal(reviewProblem(reviews.schemes[0],run.pages[1],'2026-12-10T18:30:00Z'),'APPLICATION_DEADLINE_PASSED');
 const closed=(await processKeralaRun(run,directory,previous,reviews,'2026-12-11T00:00:00Z')).catalogue.schemes[0];
 assert.equal(closed.applicationStatus,'closed');assert.equal(closed.activity.status,'unverified');assert.equal(closed.lastCheckedAt,now);
 const pension=sampleCatalogue(Date.parse(now));pension.runId=run.runId;pension.refresh={...pension.refresh,runId:run.runId,engine:'Playwright Chromium'};
 const failed=mergeCatalogues([{sourceId:'pension',catalogue:pension},{sourceId:'kerala',error:'SOURCE_REFRESH_FAILED'}],previous);
 assert.equal(failed.schemes.find(s=>s.sourceId==='kerala').activity.status,'unverified');assert.equal(failed.schemes.find(s=>s.sourceId==='kerala').applicationStatus,'unknown');
});
test('malformed reviews, quotes and evidence cannot replace a good catalogue',async t=>{
 const {run,directory,reviews}=await evidence(t);
 await assert.rejects(()=>processKeralaRun({...run,status:'failed'},directory,undefined,reviews,now));
 await assert.rejects(()=>processKeralaRun({...run,pages:[...run.pages,{url:'https://evil.example',errorCode:'failed'}]},directory,undefined,reviews,now),/Unexpected Kerala/);
 const forged=structuredClone(reviews);forged.schemes[0].criteria.en=['Invented eligibility'];
 await assert.rejects(()=>processKeralaRun(run,directory,undefined,forged,now),/quote not found/);
 const catalogue=(await processKeralaRun(run,directory,undefined,reviews,now)).catalogue;
 catalogue.schemes[0].activity.sourceUrl='https://unrelated.gov.in/';assert.match(validateCatalogue(catalogue),/activity/);
 await writeFile(resolve(directory,run.pages[1].htmlFile),'tampered');
 await assert.rejects(()=>processKeralaRun(run,directory,undefined,reviews,now),/hash mismatch/);
});
