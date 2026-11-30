import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { sampleCatalogue } from './pension-fixtures.js';
import handler from '../api/main.js';
import { validateCatalogue } from '../api/schema.js';
import { MemoryDS,environment } from './helpers.js';
const seed=sampleCatalogue();
const origin='https://mer-nedaam.fazt.sh';
const id=seed.schemes[0].id;
function setup(){const shared=new MemoryDS(),members=new Map();const files={'catalogue.json':structuredClone(seed)};shared.insert('pension_state',{key:'catalogue',value:structuredClone(seed)});return {shared,members,files,env:member=>environment({member:member?{id:member,name:member}:null,shared,members,files})};}
const request=(path,method='GET',body,headers={})=>new Request(origin+path,{method,headers:{...(body?{'Content-Type':'application/json',Origin:origin}:{}),...headers},...(body?{body:JSON.stringify(body)}:{})});
test('published catalogue satisfies its schema',()=>assert.equal(validateCatalogue(seed),null));
test('anonymous visitors can read schemes, not private data',async()=>{
 const s=setup();assert.equal((await handler.fetch(request('/api/catalogue'),s.env())).status,200);
 for(const r of [request('/api/saved'),request('/api/saved/'+id,'PUT',{note:'private',version:0})])assert.equal((await handler.fetch(r,s.env())).status,401);
});
test('bookmarks and notes are partitioned by authenticated member',async()=>{
 const s=setup();let response=await handler.fetch(request('/api/saved/'+id,'PUT',{version:0,note:'Alice private note'}),s.env('alice'));assert.equal(response.status,200);
 const a=await (await handler.fetch(request('/api/saved'),s.env('alice'))).json();assert.equal(a.items[0].note,'Alice private note');
 const b=await (await handler.fetch(request('/api/saved'),s.env('bob'))).json();assert.deepEqual(b.items,[]);
 response=await handler.fetch(request('/api/saved/'+id,'DELETE',{version:1}),s.env('bob'));assert.equal(response.status,409);
 assert.equal(s.members.get('alice').count('saved'),1);
 assert.equal(s.shared.count('saved'),0);
});
test('account photo comes only from the authenticated member and is not cached',async()=>{
 const member={id:'alice',name:'Alice',picture:'https://lh3.googleusercontent.com/a/test-photo',email:'private@example.test',provider:'google',token:'not-public'};
 const response=await handler.fetch(request('/api/me?member=bob'),environment({member}));
 assert.equal(response.headers.get('cache-control'),'no-store');
 assert.deepEqual((await response.json()).member,{id:member.id,name:member.name,picture:member.picture});
 assert.equal((await (await handler.fetch(request('/api/me'),environment())).json()).member,null);
});
test('private responses cannot be cached',async()=>{
 const s=setup();const response=await handler.fetch(request('/api/saved'),s.env('alice'));assert.equal(response.headers.get('cache-control'),'no-store');
});
test('cross-origin writes and caller-supplied ownership are refused',async()=>{
 const s=setup();assert.equal((await handler.fetch(request('/api/saved/'+id,'PUT',{version:0,note:'x'},{Origin:'https://attacker.example'}),s.env('alice'))).status,403);
 assert.equal((await handler.fetch(request('/api/saved/'+id,'PUT',{version:0,note:'x',ownerId:'bob'}),s.env('alice'))).status,400);
});
test('concurrent edits reject stale versions; deleting a bookmark deletes its note',async()=>{
 const s=setup();const env=s.env('alice');
 await handler.fetch(request('/api/saved/'+id,'PUT',{version:0,note:'first'}),env);
 assert.equal((await handler.fetch(request('/api/saved/'+id,'PUT',{version:0,note:'stale'}),env)).status,409);
 const deleted=await handler.fetch(request('/api/saved/'+id,'DELETE',{version:1}),env);assert.equal(deleted.status,200);assert.equal(s.members.get('alice').count('saved'),0);
});
test('invalid notes, unknown schemes and accidental API paths are rejected',async()=>{
 const s=setup();assert.equal((await handler.fetch(request('/api/saved/'+id,'PUT',{version:0,note:'x'.repeat(4001)}),s.env('alice'))).status,400);
 assert.equal((await handler.fetch(request('/api/saved/unknown','PUT',{version:0,note:''}),s.env('alice'))).status,404);
 assert.equal((await handler.fetch(request('/api/not-real'),s.env())).status,404);
});
test('retired import cannot bring other sources back',async()=>{
 const s=setup();const response=await handler.fetch(request('/api/import','POST',seed),s.env());assert.equal(response.status,410);assert.equal(s.shared.findOne('pension_state',{key:'catalogue'}).value.runId,seed.runId);
});
test('legacy catalogue is hidden publicly but a member retains their saved notes',async()=>{
 const s=setup();const old={...structuredClone(seed.schemes[0]),id:'old-scheme',sourceId:'suneethi',sourceUrl:'https://suneethi.sjd.kerala.gov.in/'};
 s.shared.insert('catalogue',{key:'current',payload:{schemes:[old]}});
 const env=s.env('alice');s.members.get('alice').insert('saved',{schemeId:old.id,note:'Keep this private',version:1});
 const catalogue=await (await handler.fetch(request('/api/catalogue'),env)).json();assert.ok(!catalogue.schemes.some(s=>s.id===old.id));assert.equal(catalogue.sources.length,1);
 const saved=await (await handler.fetch(request('/api/saved'),env)).json();assert.equal(saved.items[0].archived,true);assert.equal(saved.items[0].note,'Keep this private');
 assert.equal((await handler.fetch(request('/api/saved/'+old.id,'PUT',{version:1,note:'Still editable'}),env)).status,200);
 const bob=await (await handler.fetch(request('/api/saved'),s.env('bob'))).json();assert.equal(bob.items.length,0);
});
test('new deployment begins empty, without fabricated pension crawl dates',async()=>{
 const initial=JSON.parse(await readFile(new URL('../api/catalogue.json',import.meta.url),'utf8'));assert.equal(validateCatalogue(initial),null);assert.equal(initial.schemes.length,0);assert.equal(initial.generatedAt,null);assert.equal(initial.sources[0].lastCheckedAt,null);
});
test('visitor-triggered crawling is retired regardless of origin or supplied URL',async()=>{
 const s=setup();
 for(const headers of [{},{Origin:'https://attacker.example'}]){
  const response=await handler.fetch(request('/api/refresh','POST',{action:'start',url:'https://attacker.example'},headers),s.env());
  assert.equal(response.status,410);assert.equal((await response.json()).error,'OWNER_LOCAL_REFRESH_ONLY');
 }
});
test('deployed snapshot wins over stale failed Holm runs without any network calls or public writes',async()=>{
 const s=setup();s.shared.insert('pension_state',{key:'run',value:{status:'failed',errorCode:'HOLM_NETWORK_PENDING'}});
 let requests=0;const env=s.env();env.holm.net.fetch=()=>{requests++;throw new Error('must not fetch');};
 for(const path of ['/api/catalogue','/api/refresh']){
  const data=await (await handler.fetch(request(path),env)).json();
  assert.equal(data.refresh?.mode||data.mode,'owner-manual');
  assert.notEqual(data.refresh?.status||data.status,'failed');
 }
 assert.equal(requests,0);assert.equal(s.shared.findOne('pension_state',{key:'run'}).value.errorCode,'HOLM_NETWORK_PENDING');
});
test('discovery omits duplicate audit text without changing schemes, provenance or full audit access',async()=>{
 const s=setup(),env=s.env(),original=structuredClone(s.files['catalogue.json']);
 original.refresh.pages[0].text='Additional synthetic audit text';original.refresh.skipped=[{url:original.sources[0].url,reason:'SYNTHETIC_REVIEW_GAP'}];s.files['catalogue.json']=structuredClone(original);
 const data=await (await handler.fetch(request('/api/catalogue'),env)).json();
 assert.deepEqual(data.schemes,original.schemes);assert.deepEqual(data.sources,original.sources);
 assert.equal(data.runId,original.runId);assert.equal(data.refresh.pages.length,original.refresh.pages.length);
 assert.equal(data.refresh.pages[0].schemeCount,original.refresh.pages[0].schemeCount);
 assert.equal(data.refresh.pages[0].excerpt,undefined);assert.equal(data.refresh.pages[0].text,undefined);
 assert.deepEqual(data.refresh.skipped,[]);assert.equal(data.refresh.skippedCount,1);
 assert.deepEqual(Object.keys(data.refresh.pages[0]).sort(),['url','httpStatus','schemeCount','errorCode'].filter(k=>original.refresh.pages[0][k]!==undefined).sort());
 const audit=await (await handler.fetch(request('/api/refresh'),env)).json();assert.deepEqual(audit,original.refresh);
 assert.deepEqual(s.files['catalogue.json'],original,'response shaping never mutates the published evidence');
});
test('schema rejects nonofficial application and criteria links',()=>{
 const copy=structuredClone(seed);copy.schemes[0].criteriaUrl='javascript:alert(1)';assert.ok(validateCatalogue(copy));
 copy.schemes[0].criteriaUrl=copy.schemes[0].sourceUrl;copy.schemes[0].applicationUrl='https://attacker.example';assert.ok(validateCatalogue(copy));
});
