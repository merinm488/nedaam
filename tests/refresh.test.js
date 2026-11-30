import test from 'node:test';
import assert from 'node:assert/strict';
import { environment,MemoryDS } from './helpers.js';
import { fixtureFetch,sampleCatalogue,schemeHTML,PENSION_START,PENSION_ORIGIN,ROBOTS_URL } from './pension-fixtures.js';
import { refreshAction,refreshStatus,getPensionCatalogue } from '../api/pension-refresh.js';
import { allowedPage,START_COOLDOWN_MS,PAGE_DELAY_MS } from '../api/pension-config.js';
import { parsePensionPage } from '../api/pension-parser.js';
import { validateCatalogue } from '../api/schema.js';
function rig(fetcher=fixtureFetch){let time=Date.now();const calls=[];const shared=new MemoryDS();const env=environment({shared,netFetch:async(url,options)=>{calls.push({url,options});return fetcher(url,options);}});return {env,shared,calls,clock:()=>time,tick:ms=>{time+=ms;}};}
async function complete(r){let response=await refreshAction(r.env,{action:'start'},r.clock);for(let n=0;response.refresh.status==='running'&&n<30;n++){r.tick(Math.max(1,response.refresh.retryAfterMs+1));response=await refreshAction(r.env,{action:'step',runId:response.refresh.runId},r.clock);}return response.refresh;}
test('page scope permits only pension metadata, not arbitrary URLs or citizen lookups',()=>{
 assert.equal(allowedPage('Schemes.aspx'),PENSION_ORIGIN+'/Schemes.aspx');
 assert.equal(allowedPage('fAQs.aspx?pentypeid=2'),PENSION_ORIGIN+'/FAQs.aspx?pentypeid=2');
 for(const u of ['http://welfarepension.lsgkerala.gov.in/index.aspx','https://attacker.example/','https://127.0.0.1/','/web_Pensioneridsearch.aspx','/Official_Login.aspx','/FAQs.aspx?person=123','/FAQs.aspx?pentypeid=2&private=1','/index.aspx?redirect=https://attacker.example','/index.aspx;foo'])assert.equal(allowedPage(u),null,u);
});
test('parser extracts the observed scheme descriptions without making up English or eligibility',()=>{
 const result=parsePensionPage(schemeHTML,PENSION_ORIGIN+'/Schemes.aspx');assert.equal(result.schemes.length,5);
 for(const s of result.schemes){assert.ok(s.title.ml);assert.equal(s.title.en,'');assert.equal(s.translation.en,'unavailable');assert.equal(s.rules,null);assert.equal(s.rulesComplete,false);}
 assert.deepEqual(result.schemes.find(s=>s.id==='pension-2').categories,['seniors']);
});
test('browser-repaired empty anchors cannot drop or misidentify a scheme',()=>{
 const html='<div id="content-page"><div class="toggle"><a href="FAQs.aspx?pentypeid=1"></a><p class="tab-index"><a href="FAQs.aspx?pentypeid=1"> </a><a href="#">Old Age Pension</a></p><div class="content-tab"><p>Test-only scheme description with sufficient content to exercise the parser. Not official guidance.</p><a href="FAQs.aspx?pentypeid=2">Criteria</a></div></div></div>';
 const {schemes}=parsePensionPage(html,PENSION_ORIGIN+'/Schemes.aspx');
 assert.equal(schemes.length,1);assert.equal(schemes[0].id,'pension-2');assert.equal(schemes[0].title.en,'Old Age Pension');
});
test('reading status/catalogue never starts a network request',()=>{
 const r=rig();assert.equal(refreshStatus(r.env,r.clock()).status,'idle');assert.equal(getPensionCatalogue(r.env).schemes.length,0);assert.equal(r.calls.length,0);
});
test('manual run checks robots, homepage, scheme overview and discovered criteria on this host only',async()=>{
 const r=rig();const result=await complete(r);assert.equal(result.status,'completed');assert.equal(result.schemeCount,5);
 assert.equal(r.calls[0].url,ROBOTS_URL);assert.equal(r.calls[1].url,PENSION_START);
 assert.ok(r.calls.some(c=>c.url.endsWith('/Schemes.aspx')));assert.ok(r.calls.some(c=>c.url.includes('pentypeid=2')));
 assert.ok(r.calls.every(c=>c.url===ROBOTS_URL||allowedPage(c.url)));assert.ok(r.calls.length<=12);
 const data=getPensionCatalogue(r.env);assert.equal(validateCatalogue(data),null);assert.equal(data.sources.length,1);assert.ok(data.generatedAt);assert.ok(data.schemes.every(s=>s.sourceHash&&s.lastCheckedAt));
 assert.ok(result.pages.find(p=>p.schemeCount===5).excerpt);assert.ok(data.schemes.find(s=>s.id==='pension-2').criteriaExcerpt);
});
test('robots disallow is honoured without requesting the disallowed page',async()=>{
 const r=rig(url=>url===ROBOTS_URL?new Response('User-agent: *\nDisallow: /',{status:200}):fixtureFetch(url));const result=await complete(r);
 assert.equal(result.status,'failed');assert.equal(result.errorCode,'ROBOTS_DISALLOWED');assert.deepEqual(r.calls.map(c=>c.url),[ROBOTS_URL]);
});
test('maintenance is reported, not parsed or promoted as a successful crawl',async()=>{
 const r=rig(()=>new Response('<h2>Maintenance-Mode will be back in One Hour</h2>',{status:403}));
 const prior=sampleCatalogue(r.clock()-60000);r.shared.insert('pension_state',{key:'catalogue',value:prior});
 const result=await complete(r);assert.equal(result.status,'failed');assert.equal(result.errorCode,'SOURCE_MAINTENANCE');
 assert.equal(getPensionCatalogue(r.env).generatedAt,prior.generatedAt);assert.equal(getPensionCatalogue(r.env).schemes.length,5);
});
test('Holm network approval failure has a safe actionable code',async()=>{
 const r=rig(()=>{const e=new Error('NET_PENDING');e.code='NET_PENDING';throw e;});const result=await complete(r);assert.equal(result.errorCode,'HOLM_NETWORK_PENDING');assert.equal(result.pages[0].httpStatus,null);assert.equal(getPensionCatalogue(r.env).generatedAt,null);
});
test('cross-host redirect cannot turn the refresh endpoint into a proxy',async()=>{
 const r=rig(url=>url===ROBOTS_URL?fixtureFetch(url):new Response('',{status:302,headers:{Location:'https://attacker.example'}}));const result=await complete(r);assert.equal(result.errorCode,'REDIRECT_OUTSIDE_SCOPE');assert.equal(r.calls.length,2);
});
test('unrecognised layout cannot replace the last good catalogue with zero schemes',async()=>{
 const r=rig(url=>url.includes('Schemes.aspx')?new Response('<main>New page layout without recognised scheme sections</main>',{headers:{'Content-Type':'text/html'}}):fixtureFetch(url));
 const prior=sampleCatalogue();r.shared.insert('pension_state',{key:'catalogue',value:prior});
 const result=await complete(r);assert.equal(result.status,'failed');assert.equal(getPensionCatalogue(r.env).generatedAt,prior.generatedAt);
});
test('repeat starts coalesce; completed/failed runs have a cooldown',async()=>{
 const r=rig(()=>new Response('Forbidden',{status:403}));const a=await refreshAction(r.env,{action:'start'},r.clock);const b=await refreshAction(r.env,{action:'start'},r.clock);assert.equal(a.refresh.runId,b.refresh.runId);
 await refreshAction(r.env,{action:'step',runId:a.refresh.runId},r.clock);
 const blocked=await refreshAction(r.env,{action:'start'},r.clock);assert.equal(blocked.status,429);assert.ok(blocked.retryAfterMs>0);
 r.tick(START_COOLDOWN_MS+1);assert.equal((await refreshAction(r.env,{action:'start'},r.clock)).status,200);
});
test('per-page source delay is enforced on the backend, not just by the UI',async()=>{
 const r=rig();const start=await refreshAction(r.env,{action:'start'},r.clock);const input={action:'step',runId:start.refresh.runId};
 await refreshAction(r.env,input,r.clock);const n=r.calls.length;await refreshAction(r.env,input,r.clock);assert.equal(r.calls.length,n);
 r.tick(PAGE_DELAY_MS+1);await refreshAction(r.env,input,r.clock);assert.equal(r.calls.length,n+1);
});
test('concurrent callers cannot perform duplicate in-flight requests',async()=>{
 let release;const pending=new Promise(resolve=>{release=resolve;});const r=rig(()=>pending);
 const start=await refreshAction(r.env,{action:'start'},r.clock);const input={action:'step',runId:start.refresh.runId};
 const first=refreshAction(r.env,input,r.clock);await Promise.resolve();const second=await refreshAction(r.env,input,r.clock);
 assert.equal(r.calls.length,1);assert.ok(second.refresh.retryAfterMs>0);release(new Response('',{status:404}));await first;
});
test('one rollback snapshot is retained, and legacy catalogue/private stores are untouched',async()=>{
 const r=rig();r.shared.insert('catalogue',{key:'current',payload:{schemes:[{id:'legacy'}]}});
 await complete(r);const first=getPensionCatalogue(r.env).runId;r.tick(START_COOLDOWN_MS+1);await complete(r);
 assert.equal(r.shared.findOne('pension_state',{key:'previous'}).value.runId,first);assert.equal(r.shared.findOne('catalogue',{key:'current'}).payload.schemes[0].id,'legacy');
});
