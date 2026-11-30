// Historical Holm-runtime crawler, retained for regression tests only.
// api/main.js now serves published-catalogue.js; this module is NOT bundled/deployed.
import robotsParser from 'robots-parser';
import { parsePensionPage,isMaintenance } from './pension-parser.js';
import { validateCatalogue } from './schema.js';
import { PENSION_START,ROBOTS_URL,CRAWLER_AGENT,MAX_PAGES,PAGE_DELAY_MS,START_COOLDOWN_MS,LEASE_MS,RUN_LIFETIME_MS,SOURCE,allowedPage,emptyCatalogue } from './pension-config.js';
const STORE='pension_state';
const encoder=new TextEncoder();
const iso=ms=>new Date(ms).toISOString();
const row=(env,key)=>env.holm.app.ds.findOne(STORE,{key});
const value=(env,key)=>row(env,key)?.value;
const put=(tx,key,data)=>{const old=tx.findOne(STORE,{key});if(old)tx.update(STORE,{id:old.id},{$set:{value:data}});else tx.insert(STORE,{key,value:data});};
export function getPensionCatalogue(env){return value(env,'catalogue')||emptyCatalogue();}
function active(run,now){return run?.status==='running'&&now-run.startedMs<RUN_LIFETIME_MS;}
function project(run,catalogue,now){
 if(!run)return {mode:'manual',startUrl:PENSION_START,status:'idle',runId:null,pages:[],skipped:[],completed:0,total:0,schemeCount:0,lastSuccessAt:catalogue.generatedAt,nextStartAt:0,retryAfterMs:0};
 const status=run.status==='running'&&!active(run,now)?'interrupted':run.status;
 return {mode:'manual',startUrl:PENSION_START,status,runId:run.id,startedAt:iso(run.startedMs),finishedAt:run.finishedAt||null,pages:run.pages,skipped:run.skipped,completed:run.pages.length,total:run.pages.length+run.queue.length,schemeCount:run.records.length,lastSuccessAt:catalogue.generatedAt,nextStartAt:run.startedMs+START_COOLDOWN_MS,retryAfterMs:Math.max(0,(run.leaseUntil||0)-now,(run.nextAt||0)-now),errorCode:run.errorCode||null};
}
export function refreshStatus(env,now=Date.now()){return project(value(env,'run'),getPensionCatalogue(env),now);}
function sourceError(error){
 const text=String(error?.code||'')+' '+String(error?.message||'');
 if(/NET_PENDING/.test(text))return 'HOLM_NETWORK_PENDING';
 if(/NET_BLOCKED/.test(text))return 'HOLM_NETWORK_BLOCKED';
 if(/timeout|timed out|abort/i.test(text))return 'SOURCE_TIMEOUT';
 return 'SOURCE_FETCH_FAILED';
}
async function digest(text){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(text)))].map(b=>b.toString(16).padStart(2,'0')).join('');}
function header(response,name){const h=response.headers;if(typeof h?.get==='function')return h.get(name)||'';return h?.[name]||h?.[name.toLowerCase()]||h?.[name.replace(/(^|-)([a-z])/g,(_,a,b)=>a+b.toUpperCase())]||'';}
async function fetchPage(env,url){
 if(url!==ROBOTS_URL&&!allowedPage(url))throw new Error('OUTSIDE_SCOPE');
 // Holm owns egress/DNS/size/time limits; no browser cookies or user credentials are forwarded.
 const r=await env.holm.net.fetch(url,{method:'GET',redirect:'manual',headers:{'User-Agent':CRAWLER_AGENT,'Accept':'text/html,text/plain;q=0.9'}});
 const status=Number(r.status);
 if(Number(header(r,'content-length'))>256000)return {status,error:'SOURCE_TOO_LARGE'};
 const body=await r.text();
 if(typeof body!=='string'||encoder.encode(body).length>256000)return {status,error:'SOURCE_TOO_LARGE'};
 if(isMaintenance(body))return {status,error:'SOURCE_MAINTENANCE'};
 if([301,302,303,307,308].includes(status))return {status,redirect:header(r,'location')};
 if([401,403,429].includes(status))return {status,error:'SOURCE_ACCESS_REFUSED'};
 if(url===ROBOTS_URL&&[404,410].includes(status))return {status,body:''};
 if(status!==200)return {status,error:'SOURCE_HTTP_ERROR'};
 const type=header(r,'content-type');
 if(url===ROBOTS_URL&&/<(?:!doctype|html)\b/i.test(body))return {status,error:'ROBOTS_UNREADABLE'};
 if(url!==ROBOTS_URL&&type&&!/text\/html|application\/xhtml\+xml/i.test(type))return {status,error:'UNSUPPORTED_DOCUMENT'};
 if(url===ROBOTS_URL&&body.length>64000)return {status,error:'ROBOTS_UNREADABLE'};
 return {status,body};
}
function lastSource(catalogue,run){return {...SOURCE,status:run.status==='completed'?'ok':run.status==='partial'?'error':run.errorCode==='SOURCE_ACCESS_REFUSED'||run.errorCode==='ROBOTS_DISALLOWED'?'blocked':'error',lastAttemptedAt:iso(run.startedMs),lastCheckedAt:run.homeCheckedAt||catalogue.sources[0].lastCheckedAt,message:run.errorCode||''};}
function finish(tx,run,now){
 const previous=tx.findOne(STORE,{key:'catalogue'})?.value||emptyCatalogue();
 run.finishedAt=iso(now);run.leaseUntil=0;run.leaseId=null;
 if(run.homeCheckedAt&&run.records.length){
  const records=run.records.map(s=>({...s,verification:'source_confirmed'}));
  for(const old of previous.schemes)if(!records.some(s=>s.id===old.id))records.push({...old,verification:'changed'});
  run.status=run.pages.some(p=>p.errorCode)?'partial':'completed';
  const next={schemaVersion:2,runId:run.id,generatedAt:iso(now),schemes:records,sources:[lastSource(previous,run)],pendingCount:run.skipped.length};
  const invalid=validateCatalogue(next);
  if(invalid||encoder.encode(JSON.stringify(next)).length>950000){run.status='failed';run.errorCode='INVALID_EXTRACTION';}
  else{put(tx,'previous',previous);put(tx,'catalogue',next);}
 }else{
  run.status='failed';run.errorCode=run.errorCode||'NO_SCHEMES_EXTRACTED';
 }
 put(tx,'run',run);
}
function enqueue(run,url){
 if(!allowedPage(url)||run.seen.includes(url)||run.queue.includes(url))return;
 if(run.seen.length+run.queue.length>=MAX_PAGES){if(run.skipped.length<50)run.skipped.push({url,reason:'PILOT_PAGE_LIMIT'});return;}
 run.queue.push(url);
}
export async function refreshAction(env,input,clock=()=>Date.now()){
 const now=clock();
 if(!input||!['start','step'].includes(input.action)||Object.keys(input).some(k=>!['action','runId'].includes(k)))return {status:400,error:'INVALID_REFRESH_REQUEST'};
 if(input.action==='start'&&input.runId!==undefined)return {status:400,error:'INVALID_REFRESH_REQUEST'};
 if(input.action==='start'){
  const admitted=env.holm.app.ds.transaction(tx=>{
   const prior=tx.findOne(STORE,{key:'run'})?.value;
   if(active(prior,now))return {status:200}; // Coalesce visitors onto the same small run.
   if(prior&&now<prior.startedMs+START_COOLDOWN_MS)return {status:429,error:'REFRESH_COOLDOWN',retryAfterMs:prior.startedMs+START_COOLDOWN_MS-now};
   const run={id:'refresh-'+crypto.randomUUID(),status:'running',startedMs:now,queue:[ROBOTS_URL,PENSION_START],seen:[],pages:[],skipped:[],records:[],robotsText:null,delay:PAGE_DELAY_MS,nextAt:Math.max(now,prior?.nextAt||0),leaseUntil:0,leaseId:null};
   put(tx,'run',run);return {status:200};
  });
  return {...admitted,refresh:refreshStatus(env,clock())};
 }
 if(typeof input.runId!=='string'||!/^refresh-[0-9a-f-]{36}$/.test(input.runId))return {status:400,error:'INVALID_REFRESH_REQUEST'};
 const lease=env.holm.app.ds.transaction(tx=>{
  const run=tx.findOne(STORE,{key:'run'})?.value;
  if(!run||run.id!==input.runId)return {status:409,error:'RUN_REPLACED'};
  if(!active(run,now))return {status:run.status==='running'?409:200,error:run.status==='running'?'RUN_EXPIRED':null};
  if(now<run.nextAt||now<run.leaseUntil)return {status:200};
  const leaseId=crypto.randomUUID();run.leaseId=leaseId;run.leaseUntil=now+LEASE_MS;put(tx,'run',run);
  return {status:200,run,leaseId,url:run.queue[0]};
 });
 if(!lease.leaseId)return {...lease,refresh:refreshStatus(env,clock())};
 let result;
 try{
  if(lease.url!==ROBOTS_URL){
   const robots=robotsParser(ROBOTS_URL,lease.run.robotsText||'');
   if(lease.run.robotsText===null||robots.isAllowed(lease.url,'NedaamBot')!==true)result={status:null,error:'ROBOTS_DISALLOWED'};
  }
  if(!result)result=await fetchPage(env,lease.url);
  if(result.body!==undefined){
   result.hash=await digest(result.body);
   if(lease.url!==ROBOTS_URL){
    result.parsed=parsePensionPage(result.body,lease.url);
    for(const s of result.parsed.schemes){s.sourceHash=await digest(JSON.stringify(s.sourceText));s.lastCheckedAt=iso(clock());}
   }
  }
 }catch(error){result={status:result?.status??null,error:result?.body!==undefined?'PAGE_EXTRACTION_FAILED':sourceError(error)};}
 const doneAt=clock();
 env.holm.app.ds.transaction(tx=>{
  const run=tx.findOne(STORE,{key:'run'})?.value;
  if(!run||run.id!==input.runId||run.leaseId!==lease.leaseId)return; // Expired/overlapping work cannot commit.
  run.queue.shift();run.seen.push(lease.url);run.leaseUntil=0;run.leaseId=null;
  const page={url:lease.url,httpStatus:result.status,checkedAt:iso(doneAt),contentHash:result.hash||null,title:result.parsed?.title||'',excerpt:result.parsed?.excerpt.slice(0,2400)||'',schemeCount:result.parsed?.schemes.length||0,linkCount:result.parsed?.links.length||0,errorCode:result.error||null};
  run.pages.push(page);
  if(result.redirect){
   const target=allowedPage(result.redirect,lease.url);
   // robots redirects are refused: do not accidentally apply HTML page content as a policy.
   if(lease.url===ROBOTS_URL||!target||run.seen.includes(target)){page.errorCode='REDIRECT_OUTSIDE_SCOPE';run.errorCode=page.errorCode;}
   else if(run.queue.includes(target)){/* already queued */}else enqueue(run,target);
  }
  if(lease.url===ROBOTS_URL&&!result.error&&!result.redirect){
   run.robotsText=result.body;
   const robots=robotsParser(ROBOTS_URL,run.robotsText);
   const delay=Number(robots.getCrawlDelay('NedaamBot'));
   if(Number.isFinite(delay)&&delay>0)run.delay=Math.max(PAGE_DELAY_MS,Math.ceil(delay*1000));
   if(run.delay>120000){page.errorCode='CRAWL_DELAY_TOO_LONG';run.errorCode=page.errorCode;}
  }
  if(result.error)run.errorCode=result.error;
  if(result.parsed){
   if(new URL(lease.url).pathname.toLowerCase().startsWith('/index'))run.homeCheckedAt=iso(doneAt);
   for(const link of result.parsed.links)enqueue(run,link.url);
   for(const item of result.parsed.skipped)if(run.skipped.length<50&&!run.skipped.some(s=>s.url===item.url))run.skipped.push(item);
   for(const candidate of result.parsed.schemes){
    const old=run.records.find(s=>s.id===candidate.id);
    if(old){
     // Only combine original-language versions fetched in THIS run; never carry stale translations.
     for(const field of ['title','summary','sourceText'])for(const language of ['en','ml'])if(candidate[field][language])old[field][language]=candidate[field][language];
     for(const language of ['en','ml'])if(candidate.translation[language]==='original')old.translation[language]='original';
     old.lastCheckedAt=candidate.lastCheckedAt;
    }else run.records.push(candidate);
   }
   const criteriaId=new URL(lease.url).searchParams.get('pentypeid');
   if(criteriaId){
    const record=run.records.find(s=>s.id==='pension-'+criteriaId);
    if(record){record.criteriaExcerpt=result.parsed.excerpt.slice(0,12000);record.criteriaCheckedAt=iso(doneAt);record.criteriaSourceUrl=lease.url;}
   }
   if(/^\/schemes(?:eng)?\.aspx$/i.test(new URL(lease.url).pathname)&&!result.parsed.schemes.length){page.errorCode='PAGE_LAYOUT_CHANGED';run.errorCode=page.errorCode;}
  }
  run.nextAt=doneAt+run.delay;
  const fatal=(lease.url===ROBOTS_URL&&page.errorCode)||(lease.url===PENSION_START&&page.errorCode)||['HOLM_NETWORK_PENDING','HOLM_NETWORK_BLOCKED','SOURCE_MAINTENANCE'].includes(page.errorCode);
  if(fatal){run.queue=[];run.status='failed';run.finishedAt=iso(doneAt);put(tx,'run',run);}
  else if(!run.queue.length)finish(tx,run,doneAt);
  else put(tx,'run',run);
 });
 return {status:200,refresh:refreshStatus(env,clock())};
}
