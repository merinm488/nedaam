import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,mkdir,writeFile,readFile,rm,readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { classifyLink,browserRequestAllowed,publicPostback,languageAlternates,crawlSeeds,isUnavailableRedirect } from '../scripts/crawler/policy.mjs';
import robotsParser from 'robots-parser';
import { nativeUserAgent,sourceRobotsAllowed,sourceCrawlDelay } from '../scripts/crawler/browser.mjs';
import { isPublicAddress } from '../scripts/crawler/network.mjs';
import { extractPage } from '../scripts/crawler/extract.mjs';
import { processRun } from '../scripts/process/catalogue.mjs';
import { validatePublication } from '../scripts/lib/publication.mjs';
import { buildSnapshot } from '../scripts/build.mjs';
import { hash } from '../scripts/lib/files.mjs';
import { homeHTML,schemeHTML,englishSchemeHTML,criteriaHTML,PENSION_START,PENSION_ORIGIN,sampleCatalogue } from './pension-fixtures.js';
const origin=PENSION_ORIGIN;
async function evidence(t){
 const directory=await mkdtemp(resolve(tmpdir(),'nedaam-local-test-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 await mkdir(resolve(directory,'raw'));
 const now=new Date().toISOString();
 const run={formatVersion:1,mode:'local-headless',runId:'browser-00000000-0000-4000-8000-000000000000',sourceUrl:PENSION_START,startedAt:now,finishedAt:now,status:'completed',pages:[],documents:[],skipped:[]};
 for(const [url,html] of [[PENSION_START,homeHTML],[origin+'/Schemes.aspx',schemeHTML],...[1,2,3,5,6].map(id=>[origin+'/FAQs.aspx?pentypeid='+id,'<div id="content-page">Shared overview, not criteria</div><ul id="ctl00_ContentPlaceHolder1_BulletedList1"><li>1. പരിശോധനയ്ക്ക് മാത്രം '+id+'</li></ul>'])]){
  const htmlFile='raw/'+hash(url)+'.html';await writeFile(resolve(directory,htmlFile),html);
  run.pages.push({url,httpStatus:200,checkedAt:now,htmlFile,contentHash:hash(html),...extractPage(html,url),errorCode:null});
 }
 return {directory,run};
}
async function addEvidence(run,directory,url,html,action){
 const htmlFile='raw/'+hash(url+(action?.target||''))+'.html';await writeFile(resolve(directory,htmlFile),html);
 run.pages.push({url,httpStatus:200,checkedAt:run.finishedAt,htmlFile,contentHash:hash(html),...extractPage(html,url),errorCode:null,...(action?{action}:{})});
}
async function addEnglish(run,directory){
 await addEvidence(run,directory,origin+'/SchemesEng.aspx',englishSchemeHTML);
 for(const id of [1,2,3,5,6])await addEvidence(run,directory,origin+'/FAQsEng.aspx?pentypeid='+id,'<div id="content-page">Shared overview, not criteria</div><ul id="ctl00_ContentPlaceHolder1_BulletedList1"><li>1. Synthetic English criteria for scheme '+id+'. Testing only.</li></ul>');
}
test('public IPv4 is not rejected by the IPv4-mapped IPv6 deny range',()=>{
 for(const address of ['164.100.197.137','117.239.77.95','2606:4700:4700::1111'])assert.equal(isPublicAddress(address),true,address);
 for(const address of ['0.0.0.0','10.0.0.1','100.64.0.1','127.0.0.1','169.254.169.254','172.16.1.1','192.168.1.1','224.0.0.1','240.0.0.1','::','::1','::ffff:127.0.0.1','::ffff:164.100.197.137','fc00::1','fe80::1','ff02::1','not an IP'])assert.equal(isPublicAddress(address),false,address);
});
test('configured seeds collect both languages even without a discoverable English link',async()=>{
 const [config]=JSON.parse(await readFile(new URL('../config/sources.json',import.meta.url),'utf8'));
 assert.deepEqual(crawlSeeds(config).map(p=>p.url),[PENSION_START,origin+'/index_en.aspx',origin+'/Schemes.aspx',origin+'/SchemesEng.aspx']);
 assert.equal(languageAlternates(PENSION_START)[0].url,origin+'/index_en.aspx');
 assert.equal(languageAlternates(origin+'/index_en.aspx')[0].url,PENSION_START);
 assert.equal(languageAlternates(origin+'/fAQs.aspx?pentypeid=5')[0].url,origin+'/FAQsEng.aspx?pentypeid=5');
 assert.equal(languageAlternates(origin+'/FAQsEng.aspx?pentypeid=5')[0].url,origin+'/FAQs.aspx?pentypeid=5');
 for(const url of ['/Official_Login.aspx','/FAQs.aspx?person=1','/Forms.pdf','https://attacker.example/Schemes.aspx'])assert.deepEqual(languageAlternates(url),[]);
 assert.throws(()=>crawlSeeds({...config,paths:[PENSION_START,'https://attacker.example/SchemesEng.aspx']}),/Invalid public/);
});
test('offline processing joins both official-language shapes by pension ID in either crawl order',async t=>{
 const {run,directory}=await evidence(t);await addEnglish(run,directory);
 for(const pages of [run.pages,[...run.pages].reverse()]){
  const {catalogue,processed}=await processRun({...run,pages},directory);
  assert.equal(catalogue.schemes.length,5);assert.equal(validatePublication(catalogue),null);
  assert.equal(catalogue.refresh.status,'completed');assert.equal(processed.pending.length,0);
  for(const s of catalogue.schemes){
   for(const lang of ['en','ml']){
    assert.ok(s.title[lang]&&s.summary[lang]&&s.sourceText[lang]&&s.criteriaText[lang]);
    assert.equal(s.translation[lang],'original');assert.equal(s.sourceCheckedAt[lang],run.finishedAt);
    assert.ok(s.sourceVersions.some(v=>v.language===lang&&v.contentHash));
    assert.ok(s.aliases.includes(s.title[lang]));
   }
   assert.match(s.sourceUrls.en,/SchemesEng.aspx$/);assert.match(s.sourceUrls.ml,/Schemes.aspx$/);
   assert.match(s.criteriaUrls.en,/FAQsEng.aspx\?pentypeid=/);assert.match(s.criteriaUrls.ml,/FAQs.aspx\?pentypeid=/);
   assert.equal(s.rulesComplete,false);assert.equal(s.rules,null);
  }
 }
});
test('repeat pension collections keep five stable IDs and update changed criteria in place',async t=>{
 const {run,directory}=await evidence(t);await addEnglish(run,directory);
 const first=(await processRun(run,directory)).catalogue;
 assert.deepEqual((await processRun(run,directory,first)).catalogue.schemes,first.schemes);
 const later=new Date(Date.parse(run.finishedAt)+86400000).toISOString();
 run.startedAt=later;run.finishedAt=later;for(const page of run.pages)page.checkedAt=later;
 const recrawled=(await processRun(run,directory,first)).catalogue;
 assert.deepEqual(recrawled.schemes.map(s=>[s.id,s.sourceHash]),first.schemes.map(s=>[s.id,s.sourceHash]));
 const p=run.pages.find(p=>p.url.endsWith('/FAQsEng.aspx?pentypeid=2'));
 const html='<ul id="ctl00_ContentPlaceHolder1_BulletedList1"><li>1. Updated synthetic criterion for testing only.</li></ul>';
 await writeFile(resolve(directory,p.htmlFile),html);p.contentHash=hash(html);
 const updated=(await processRun(run,directory,recrawled)).catalogue;
 assert.equal(updated.schemes.length,5);assert.equal(new Set(updated.schemes.map(s=>s.id)).size,5);
 assert.match(updated.schemes.find(s=>s.id==='pension-2').criteriaText.en,/Updated synthetic criterion/);
 for(const old of recrawled.schemes)if(old.id!=='pension-2')assert.deepEqual(updated.schemes.find(s=>s.id===old.id),old);
 assert.deepEqual((await processRun(run,directory,updated)).catalogue.schemes,updated.schemes);
});
test('a partial language refresh preserves earlier text, links and source dates and reports the gap',async t=>{
 const {run,directory}=await evidence(t);await addEnglish(run,directory);
 const {catalogue:previous}=await processRun(run,directory),original=structuredClone(previous);
 const partial={...run,pages:run.pages.filter(p=>!p.url.includes('Eng.aspx'))};
 const {catalogue,processed}=await processRun(partial,directory,previous);
 assert.equal(catalogue.refresh.status,'partial');assert.deepEqual(previous,original);
 for(const s of catalogue.schemes){
  const old=previous.schemes.find(p=>p.id===s.id);
  for(const field of ['title','summary','sourceText','criteriaText','sourceUrls','criteriaUrls','sourceCheckedAt'])assert.equal(s[field].en,old[field].en,field);
  assert.equal(s.translation.en,'original');
 }
 assert.equal(processed.pending.filter(p=>p.reason==='SCHEME_LANGUAGE_RETAINED').length,5);
 assert.equal(catalogue.refresh.skipped.filter(p=>p.reason==='CRITERIA_LANGUAGE_RETAINED').length,5);
});
test('language gaps are explicit rather than calling a Malayalam-only run complete',async t=>{
 const {run,directory}=await evidence(t),{catalogue}=await processRun(run,directory);
 assert.equal(catalogue.refresh.status,'partial');
 assert.equal(catalogue.refresh.skipped.filter(p=>p.reason==='SCHEME_LANGUAGE_NOT_COLLECTED'&&p.language==='en').length,5);
});
test('public detail controls keep separate English and Malayalam evidence for the same scheme',async t=>{
 const {run,directory}=await evidence(t);await addEnglish(run,directory);
 const {catalogue:initial}=await processRun(run,directory),scheme=initial.schemes[0];
 for(const language of ['en','ml']){
  const url=origin+'/FAQs'+(language==='en'?'Eng':'')+'.aspx';
  await addEvidence(run,directory,url,'<table id="ctl00_ContentPlaceHolder1_Grdrate"><tr><td>'+(language==='en'?'English amount fixture only.':'പരിശോധനയ്ക്കുള്ള തുകയുടെ വിവരം.')+'</td></tr></table>',{schemeLabel:scheme.title[language],detail:'amount',target:'test-amount'});
 }
 const {catalogue}=await processRun(run,directory),details=catalogue.schemes[0].collectedDetails;
 assert.equal(details.length,2);assert.deepEqual(details.map(d=>d.language),['en','ml']);
 const {catalogue:partial}=await processRun({...run,pages:run.pages.filter(p=>!p.action||!p.url.includes('Eng.aspx'))},directory,catalogue);
 const retained=partial.schemes[0].collectedDetails.find(d=>d.language==='en');
 assert.deepEqual(retained,details[0]);assert.ok(partial.refresh.skipped.some(p=>p.reason==='DETAIL_LANGUAGE_RETAINED'&&p.language==='en'));
});
test('native Chromium identity is read from the installed browser and the probe always closes',async()=>{
 let closed=0;
 const browser={newPage:async()=>({evaluate:async()=> 'native-headless-test-agent',close:async()=>{closed++;}})};
 assert.equal(await nativeUserAgent(browser),'native-headless-test-agent');assert.equal(closed,1);
 await assert.rejects(()=>nativeUserAgent({newPage:async()=>({evaluate:async()=>{throw new Error('probe failed');},close:async()=>{closed++;}})}),/probe failed/);
 assert.equal(closed,2);
});
test('native browser collection still honours bot-specific robots rules and the longest delay',()=>{
 const robotsURL=origin+'/robots.txt';
 const allow=robotsParser(robotsURL,'User-agent: *\nAllow: /');assert.equal(sourceRobotsAllowed(allow,PENSION_START),true);
 for(const agent of ['NedaamBot','HeadlessChrome']){
  const robots=robotsParser(robotsURL,'User-agent: *\nAllow: /\n\nUser-agent: '+agent+'\nDisallow: /SchemesEng.aspx\nCrawl-delay: 7');
  assert.equal(sourceRobotsAllowed(robots,origin+'/SchemesEng.aspx'),false);
  assert.equal(sourceRobotsAllowed(robots,PENSION_START),true);assert.equal(sourceCrawlDelay(robots),7000);
 }
});
test('the source error-page redirect is distinguished from a portal-wide refusal',()=>{
 assert.equal(isUnavailableRedirect(origin+'/SchemesEng.aspx',302,'/error.htm?aspxerrorpath=/SchemesEng.aspx'),true);
 assert.equal(isUnavailableRedirect(origin+'/SchemesEng.aspx',200,'/error.htm'),false);
 assert.equal(isUnavailableRedirect(origin+'/SchemesEng.aspx',302,'https://attacker.example/error.htm'),false);
 assert.equal(isUnavailableRedirect(origin+'/SchemesEng.aspx',302,'/index.aspx'),false);
});
test('local discovery includes public forms/orders/PDFs but excludes people, login and foreign hosts',()=>{
 for(const path of ['/Schemes.aspx','/FAQsEng.aspx?pentypeid=5','/ApplicationForms.aspx','/OrdersEng.aspx','/MoreDBTNews.aspx'])assert.equal(classifyLink(path).kind,'html',path);
 assert.equal(classifyLink('/Documents/application.pdf').kind,'pdf');
 for(const url of ['https://attacker.example/','https://127.0.0.1/','http://welfarepension.lsgkerala.gov.in/index.aspx',origin+'@attacker.example/','/Official_Login.aspx','/web_Pensioneridsearch.aspx','/DBTPensionersSearch.aspx','/Web_Report.aspx','/FAQs.aspx?person=1','/FAQs.aspx?pentypeid=2&extra=1'])assert.ok(classifyLink(url).reason,url);
});
test('browser subrequests cannot submit forms, request citizen records, or leave the fixed origin',()=>{
 assert.equal(browserRequestAllowed(origin+'/Schemes.aspx','GET','document',true),true);
 assert.equal(browserRequestAllowed(origin+'/BootHomeCSS/js/jquery.js','GET','script',false),true);
 assert.equal(browserRequestAllowed(origin+'/Schemes.aspx','POST','document',true),false);
 assert.equal(browserRequestAllowed(origin+'/Schemes.aspx','GET','document',false),false);
 assert.equal(browserRequestAllowed(origin+'/web_Pensioneridsearch.aspx','GET','xhr',false),false);
 assert.equal(browserRequestAllowed('https://attacker.example/a.js','GET','script',false),false);
});
test('only the observed public FAQ read controls may submit an ASP.NET postback',()=>{
 const url=origin+'/FAQs.aspx',target='ctl00$ContentPlaceHolder1$GridView1$ctl02$lnkcriteria',id=target.replaceAll('$','_');
 const action={...publicPostback("javascript:__doPostBack('"+target+"','')",id,url),url};
 assert.equal(action.detail,'criteria');
 const post=new URLSearchParams({__EVENTTARGET:target,__EVENTARGUMENT:'',__ASYNCPOST:'true'}).toString();
 assert.equal(browserRequestAllowed(url,'POST','xhr',false,action,post),true);
 for(const [requestURL,control,body] of [[origin+'/Official_Login.aspx',action,post],[url,null,post],[url,action,post.replace('lnkcriteria','delete')],[url,action,post.replace('__EVENTARGUMENT=','__EVENTARGUMENT=delete')]])assert.equal(browserRequestAllowed(requestURL,'POST','xhr',false,control,body),false);
 assert.equal(browserRequestAllowed(url,'POST','document',true,action,new URLSearchParams({__EVENTTARGET:target,__EVENTARGUMENT:''}).toString()),true);
 assert.equal(browserRequestAllowed(url,'POST','document',true,action,new URLSearchParams({__EVENTTARGET:'delete',__EVENTARGUMENT:''}).toString()),false);
 assert.equal(publicPostback("javascript:__doPostBack('delete','')",'delete',url),null);
 assert.equal(publicPostback("javascript:__doPostBack('"+target+"','')",id,origin+'/Official_Login.aspx'),null);
});
test('clean local page JSON preserves text, public links, and explicit unsupported postbacks',()=>{
 const page=extractPage('<html><title>Public page</title><body><main><h1>Criteria</h1><p>Original evidence</p><input value="not evidence"><script>secret</script><a href="ApplicationForms.aspx">Forms</a><a href="javascript:__doPostBack(\'x\',\'\')">More</a></main></body></html>',PENSION_START);
 assert.ok(page.text.includes('Original evidence'));assert.ok(!page.text.includes('secret'));
 assert.ok(page.links.some(l=>l.url.endsWith('ApplicationForms.aspx')));assert.ok(page.skipped.some(s=>s.reason==='POSTBACK_REQUIRES_ADAPTER'));
});
test('offline postprocessing extracts, joins criteria, deduplicates, and creates a publishable snapshot',async t=>{
 const {run,directory}=await evidence(t),{catalogue,processed}=await processRun(run,directory);
 assert.equal(catalogue.schemes.length,5);assert.equal(validatePublication(catalogue),null);
 assert.ok(catalogue.schemes.every(s=>s.criteriaCheckedAt&&s.sourceHash&&s.rulesComplete===false));
 assert.equal(catalogue.refresh.mode,'owner-manual');assert.equal(processed.pages.length,7);
 assert.ok(catalogue.schemes.every(s=>!s.title.en),'no fabricated English translation');
});
test('historical fixtures and unlabelled recovered data cannot be published',()=>{
 const sample=sampleCatalogue();assert.ok(validatePublication(sample));
 sample.refresh.engine='Node HTTPS (earlier local audit)';assert.ok(validatePublication(sample));
});
test('modified local evidence is rejected before publication',async t=>{
 const {run,directory}=await evidence(t);await writeFile(resolve(directory,run.pages[1].htmlFile),'Modified');
 await assert.rejects(()=>processRun(run,directory),/hash mismatch/);
});
test('failed and empty crawls cannot replace the last good catalogue',async t=>{
 const {run,directory}=await evidence(t),previous=sampleCatalogue(),original=structuredClone(previous);
 await assert.rejects(()=>processRun({...run,status:'failed'},directory,previous));
 await assert.rejects(()=>processRun({...run,pages:[run.pages[0]]},directory,previous),/No schemes/);
 assert.deepEqual(previous,original);assert.ok(validatePublication({...previous,schemes:[]}));
});
test('missing prior schemes are retained with their old dates and changed status',async t=>{
 const {run,directory}=await evidence(t),old={...sampleCatalogue().schemes[0],id:'pension-20',lastCheckedAt:'2020-01-01T00:00:00Z'};
 const {catalogue}=await processRun(run,directory,{schemes:[old]});
 const retained=catalogue.schemes.find(s=>s.id===old.id);assert.equal(retained.verification,'changed');assert.equal(retained.lastCheckedAt,old.lastCheckedAt);
});
test('unreadable PDFs and coverage limits are reported, not fabricated as extracted evidence',async t=>{
 const {run,directory}=await evidence(t),bytes=Buffer.from('%PDF-invalid-for-test'),file='raw/'+hash('test-pdf')+'.pdf';await writeFile(resolve(directory,file),bytes);
 run.documents=[{url:origin+'/test.pdf',file,contentHash:hash(bytes),httpStatus:200,checkedAt:run.finishedAt}];
 run.skipped=[{url:origin+'/OrdersEng.aspx',reason:'PAGE_LIMIT'}];
 const {catalogue,processed}=await processRun(run,directory);
 assert.equal(catalogue.refresh.status,'partial');assert.equal(catalogue.sources[0].status,'partial');
 assert.equal(processed.documents[0].errorCode,'PDF_EXTRACTION_FAILED');assert.equal(processed.documents[0].text,'');assert.ok(catalogue.pendingCount>=2);
});
test('build stages only clean publication and app code, with no crawler or network declaration',async t=>{
 const {run,directory}=await evidence(t),{catalogue}=await processRun(run,directory),path=resolve(directory,'catalogue.json'),output=resolve(directory,'deploy');
 await writeFile(path,JSON.stringify(catalogue));await buildSnapshot(path,output);
 const staged=JSON.parse(await readFile(resolve(output,'api/catalogue.json'),'utf8'));
 assert.ok(staged.schemes.every(s=>s.title.en&&s.translation.en==='machine'));
 assert.equal(staged.generatedAt,catalogue.generatedAt);
 assert.ok(JSON.parse(await readFile(path,'utf8')).schemes.every(s=>!s.title.en),'build must not alter collected evidence');
 assert.deepEqual((await readdir(output)).sort(),['api','holm.json','holm.symbol.svg','web']);
 assert.deepEqual((await readdir(resolve(output,'api'))).sort(),['catalogue.json','main.js']);
 assert.equal(JSON.parse(await readFile(resolve(output,'holm.json'),'utf8')).net,undefined);
 const code=await readFile(resolve(output,'api/main.js'),'utf8');assert.ok(!code.includes('net.fetch'));assert.ok(!code.includes('NET_PENDING'));
 await assert.rejects(()=>buildSnapshot(resolve(directory,'missing.json'),output));
 assert.equal(JSON.parse(await readFile(resolve(output,'api/catalogue.json'),'utf8')).runId,run.runId);
});
