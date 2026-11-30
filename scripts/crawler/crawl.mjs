import { chromium } from 'playwright';
import robotsParser from 'robots-parser';
import { mkdir,writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { lookup } from 'node:dns/promises';
import { isPublicAddress } from './network.mjs';
import { nativeUserAgent,sourceRobotsAllowed,sourceCrawlDelay,robotsPolicyText } from './browser.mjs';
import { randomUUID } from 'node:crypto';
import { root,writeJSON,hash } from '../lib/files.mjs';
import { isMaintenance } from '../../api/pension-parser.js';
import { AGENT } from './policy.mjs';
import { configuredSources,adapterFor } from './sources.mjs';

async function crawlSource(config){
const {classifyLink,browserRequestAllowed,languageAlternates,crawlSeeds,isUnavailableRedirect,extractPage,navigationHeaders,navigatePage,robotsRedirect,softMissingRobots,acceptsJSON}=adapterFor(config.id);
const startURL=config.url,host=new URL(startURL).hostname,robotsURL=new URL('/robots.txt',startURL).href;
const seeds=crawlSeeds(config);
async function checkDNS(){
 const addresses=await lookup(host,{all:true});
 if(!addresses.length||addresses.some(({address})=>!isPublicAddress(address)))throw new Error('Non-public source DNS refused');
}
const runId='browser-'+randomUUID(),directory=resolve(root,'artifacts',config.id,'runs',runId);
await mkdir(resolve(directory,'raw'),{recursive:true});
const run={formatVersion:1,runId,mode:'local-headless',sourceId:config.id,sourceUrl:startURL,startedAt:new Date().toISOString(),finishedAt:null,status:'running',browserVersion:null,limits:{html:config.maxPages,pdf:config.maxDocuments,depth:config.maxDepth},robots:null,pages:[],documents:[],skipped:[]};
let browser,context,robots,lastRequest=0,delay=2000;
const skipped=new Set();
function skip(item){const key=item.url+'|'+item.reason+'|'+(item.label||'');if(!skipped.has(key)&&run.skipped.length<2000){skipped.add(key);run.skipped.push(item);}}
async function pace(){const wait=lastRequest+delay-Date.now();if(wait>0)await new Promise(r=>setTimeout(r,wait));lastRequest=Date.now();}
async function getBytes(url,maximum){
 await checkDNS();await pace();
 const response=await context.request.get(url,{maxRedirects:0,timeout:25000});
 try{
  const status=response.status(),headers=response.headers();
  if(Number(headers['content-length'])>maximum)throw new Error('DOCUMENT_TOO_LARGE');
  const body=await response.body();if(body.length>maximum)throw new Error('DOCUMENT_TOO_LARGE');
  return {status,headers,body};
 }finally{await response.dispose();}
}
try{
 await checkDNS();browser=await chromium.launch({headless:true});run.browserVersion=browser.version();
 run.crawler=AGENT;run.userAgent=await nativeUserAgent(browser);
 context=await browser.newContext({userAgent:run.userAgent,serviceWorkers:'block',acceptDownloads:false,ignoreHTTPSErrors:false,viewport:{width:1280,height:900}});
 await context.route('**/*',route=>route.abort()); // Popups/unmanaged pages fail closed; page-specific routes override this.
 await context.routeWebSocket('**/*',socket=>socket.close());
 const policy=await getBytes(robotsURL,64000);
 const policyText=policy.body.toString('utf8');
 run.robots={url:robotsURL,httpStatus:policy.status,checkedAt:new Date().toISOString(),contentHash:hash(policy.body),text:policyText};
 let robotsText;
 const redirect=robotsRedirect?.(policy.status,policy.headers.location);
 if(redirect){
  const target=await getBytes(redirect,64000),body=target.body.toString('utf8');
  run.robots.redirect={url:redirect,httpStatus:target.status,contentHash:hash(target.body),text:body};
  if(isMaintenance(body)||!softMissingRobots?.(target.status,body))throw new Error('ROBOTS_UNREADABLE_OR_REFUSED');
  run.robots.notice='Missing robots.txt redirects to the verified public Suneethi homepage; no robots directives were served.';
  robotsText='';
 }else robotsText=robotsPolicyText(policy.status,policyText);
 robots=robotsParser(robotsURL,robotsText);
 delay=sourceCrawlDelay(robots);
 if(delay>120000)throw new Error('CRAWL_DELAY_TOO_LONG');
 const queue=[...seeds],queued=new Set(seeds.map(item=>item.url)),pdfs=new Map();
 while(queue.length){
  if(Date.now()-Date.parse(run.startedAt)>15*60*1000){for(const item of queue)skip({...item,reason:'RUN_TIME_LIMIT'});break;}
  const item=queue.shift(),record={...item,httpStatus:null,checkedAt:new Date().toISOString(),errorCode:null};
  run.pages.push(record);
  if(!sourceRobotsAllowed(robots,item.url)){record.errorCode='ROBOTS_DISALLOWED';continue;}
  const page=await context.newPage();
  if(navigationHeaders)await page.setExtraHTTPHeaders(navigationHeaders(item.url));
  page.on('popup',popup=>popup.close().catch(()=>{}));let resourceCount=0,routeError=null;
  await page.route('**/*',async route=>{
   const request=route.request(),main=request.isNavigationRequest()&&request.frame()===page.mainFrame(),detailRequest=!!item.action&&request.method()==='POST'&&request.url()===item.url;
   try{
    if(!browserRequestAllowed(request.url(),request.method(),request.resourceType(),main,item.action,request.postData()||'')||!sourceRobotsAllowed(robots,request.url())||++resourceCount>100){
     if(main||detailRequest)routeError='NAVIGATION_OUTSIDE_SCOPE';await route.abort();return;
    }
    if(main||detailRequest){await checkDNS();await pace();}
    const response=await route.fetch({maxRedirects:0,timeout:20000});
    if(main&&isUnavailableRedirect(request.url(),response.status(),response.headers().location)){
     record.httpStatus=response.status();record.redirectUrl=new URL(response.headers().location,request.url()).href;
     await response.dispose();throw new Error('SOURCE_PAGE_UNAVAILABLE');
    }
    const maximum=main?2000000:4000000;
    if(Number(response.headers()['content-length'])>maximum)throw new Error('DOCUMENT_TOO_LARGE');
    const body=await response.body();if(body.length>maximum)throw new Error('DOCUMENT_TOO_LARGE');
    await route.fulfill({response,body});await response.dispose();
   }catch(error){if(main||detailRequest)routeError=error.message;await route.abort().catch(()=>{});}
  });
  try{
   let response=navigatePage?await navigatePage(page,item):await page.goto(item.url,{waitUntil:'domcontentloaded',timeout:45000});
   if(item.action&&!navigatePage&&response?.status()===200){
    const control=page.locator('[id="'+item.action.id+'"]');
    if(await control.count()!==1)throw new Error('PUBLIC_CONTROL_MISSING');
    // UpdatePanel controls use XHR, not a document navigation. Wait for the
    // exact allowed response and for ASP.NET to finish updating the DOM.
    [response]=await Promise.all([page.waitForResponse(r=>r.url()===item.url&&r.request().method()==='POST', {timeout:30000}),control.click({timeout:10000})]);
    await response.finished();
    await page.waitForFunction(()=>!window.Sys?.WebForms?.PageRequestManager?.getInstance().get_isInAsyncPostBack(),{},{timeout:15000});
   }
   record.httpStatus=response?.status()??null;
   if(!response||record.httpStatus!==200)throw new Error([401,403,429].includes(record.httpStatus)?'SOURCE_ACCESS_REFUSED':'SOURCE_HTTP_ERROR');
   if(!(acceptsJSON?.(item.url)?/application\/json/i:item.action?/text\/(?:html|plain)|application\/xhtml/i:/text\/html|application\/xhtml/i).test(response.headers()['content-type']||''))throw new Error('UNSUPPORTED_DOCUMENT');
   await page.waitForTimeout(500); // Allow public source scripts to render.
   if(classifyLink(page.url()).kind!=='html')throw new Error('REDIRECT_OUTSIDE_SCOPE');
   const html=await page.content();if(Buffer.byteLength(html)>2000000)throw new Error('DOCUMENT_TOO_LARGE');
   if(isMaintenance(html))throw new Error('SOURCE_MAINTENANCE');
   const htmlFile='raw/'+hash(item.key||item.url)+'.html';await writeFile(resolve(directory,htmlFile),html);
   Object.assign(record,{finalUrl:page.url(),htmlFile,contentHash:hash(html)});
   const extracted=extractPage(html,page.url(),item.action);
   if(item.action&&!navigatePage&&!extracted.faqDetails.some(d=>d.kind===item.action.detail))throw new Error('PUBLIC_DETAIL_NOT_RENDERED');
   if(item.action&&navigatePage&&!extracted.schemes?.length)throw new Error(extracted.skipped[0]?.reason||'PUBLIC_DETAIL_NOT_RENDERED');
   // Keep discovery on incomplete public HTML (for example an official linked
   // JSON representation); never treat that empty body as scheme evidence.
   if(extracted.text.length<30)record.errorCode=extracted.skipped.find(s=>/CONTENT_NOT_FOUND/.test(s.reason))?.reason||'EMPTY_PAGE';
   if(/captcha|access denied|verify you are human|request rejected/i.test(extracted.title))throw new Error('SOURCE_ACCESS_REFUSED');
   Object.assign(record,{finalUrl:page.url(),checkedAt:new Date().toISOString(),htmlFile,contentHash:hash(html),...extracted});
   delete record.skipped;for(const excluded of extracted.skipped)skip(excluded);
   const discoveries=[...languageAlternates(page.url()),...extracted.links.flatMap(link=>[link,...languageAlternates(link.url)]),...(item.action?[]:extracted.actions.map(action=>({url:action.url,key:new URL(action.url).origin+new URL(action.url).pathname+'#'+action.target,kind:'postback',action,label:action.schemeLabel+' · '+action.detail})))];
   for(const link of discoveries){
    if(link.kind==='pdf'){if(!pdfs.has(link.url))pdfs.set(link.url,{...link,discoveredOn:page.url()});continue;}
    const key=link.key||link.url;if(queued.has(key))continue;
    if(item.depth>=config.maxDepth){skip({...link,reason:'DEPTH_LIMIT'});continue;}
    if(queued.size>=config.maxPages){skip({...link,reason:'PAGE_LIMIT'});continue;}
    queued.add(key);queue.push({...link,depth:item.depth+1});
   }
   console.log('HTML',record.httpStatus,item.url,extracted.text.length+' characters');
  }catch(error){record.errorCode=routeError||error.message;console.error('FAILED',item.url,record.errorCode);}
  finally{await page.close();await writeJSON(resolve(directory,'crawl.json'),run);}
  if(record.errorCode==='SOURCE_ACCESS_REFUSED'||record.errorCode==='SOURCE_MAINTENANCE'){
   for(const remaining of queue)skip({...remaining,reason:'SOURCE_REFUSAL_STOP'});queue.length=0;run.sourceRefused=true;break;
  }
 }
 // Application forms are collected before supporting orders; overflow remains explicit in the report.
 const documents=[...pdfs.values()].sort((a,b)=>Number(/applicationform/i.test(b.discoveredOn))-Number(/applicationform/i.test(a.discoveredOn)));
 for(const item of documents){
  if(run.sourceRefused){skip({...item,reason:'SOURCE_REFUSAL_STOP'});continue;}
  if(run.documents.length>=config.maxDocuments||Date.now()-Date.parse(run.startedAt)>15*60*1000){skip({...item,reason:'DOCUMENT_OR_TIME_LIMIT'});continue;}
  const record={...item,httpStatus:null,checkedAt:new Date().toISOString(),errorCode:null};run.documents.push(record);
  try{
   if(!sourceRobotsAllowed(robots,item.url))throw new Error('ROBOTS_DISALLOWED');
   const result=await getBytes(item.url,5000000);record.httpStatus=result.status;
   if([401,403,429].includes(result.status)){run.sourceRefused=true;throw new Error('SOURCE_ACCESS_REFUSED');}
   if(result.status!==200)throw new Error('DOCUMENT_HTTP_ERROR');
   if(!result.body.subarray(0,5).equals(Buffer.from('%PDF-')))throw new Error('NOT_A_PDF');
   record.file='raw/'+hash(item.url)+'.pdf';record.contentHash=hash(result.body);
   await writeFile(resolve(directory,record.file),result.body);
   console.log('PDF',result.status,item.url);
  }catch(error){record.errorCode=error.message;console.error('FAILED PDF',item.url,record.errorCode);}
  await writeJSON(resolve(directory,'crawl.json'),run);
 }
 run.status=run.pages.some(p=>!p.errorCode)?(run.sourceRefused||run.pages.some(p=>p.errorCode)||run.documents.some(p=>p.errorCode)||run.skipped.some(p=>/LIMIT|POSTBACK/.test(p.reason))?'partial':'completed'):'failed';
}catch(error){run.status='failed';run.error=error.message;console.error(error.message);}
finally{
 if(browser)await browser.close();run.finishedAt=new Date().toISOString();
 await writeJSON(resolve(directory,'crawl.json'),run);
 await writeJSON(resolve(root,'artifacts',config.id,'latest-crawl.json'),{runId,directory});
 console.log('Saved local crawl:',resolve(directory,'crawl.json'));
}
return run;
}
const configs=await configuredSources(process.argv.slice(2));
let successes=0;
for(const config of configs){
 console.log('Collecting source:',config.name,config.url);
 const run=await crawlSource(config);if(run.status!=='failed')successes++;
}
// One unavailable site must not prevent collecting the other configured source.
if(!successes)process.exitCode=1;
