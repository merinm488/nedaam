import { getPensionCatalogue,publicationStatus } from './published-catalogue.js';
const encoder=new TextEncoder();
const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const failure=(code,status)=>json({error:code},status);
function catalogue(env){
 const data=getPensionCatalogue(env),refresh=publicationStatus(data);
 // Discovery needs complete schemes, source metadata and extraction counts,
 // not thousands of crawl diagnostics. Full evidence remains at /api/refresh.
 return {...data,refresh:{...refresh,pages:(refresh.pages||[]).map(({url,httpStatus,schemeCount,errorCode})=>({url,httpStatus,schemeCount,errorCode})),skipped:[],skippedCount:(refresh.skipped||[]).length}};
}
async function limitedJSON(request,maximum){
 if(Number(request.headers.get('content-length')||0)>maximum)throw new Error('large');
 const body=await request.text();if(encoder.encode(body).length>maximum)throw new Error('large');return JSON.parse(body);
}
export default {
 async fetch(request,env){
  const url=new URL(request.url),{pathname}=url,{auth,app}=env.holm;
  try{
   // Retired: old CI jobs/signing keys cannot repopulate the seven-source catalogue.
   if(pathname==='/api/import')return failure('EXTERNAL_IMPORT_DISABLED',410);
   if(pathname==='/api/refresh'){
    if(request.method==='GET')return json(publicationStatus(getPensionCatalogue(env)));
    return failure('OWNER_LOCAL_REFRESH_ONLY',410);
   }
   if(pathname==='/api/me'){
    if(request.method!=='GET')return failure('METHOD_NOT_ALLOWED',405);
    const member=auth.getMember();
    return json({member:member?{id:member.id,name:member.name,picture:member.picture}:null,loginURL:auth.getLoginURL('/'),logoutURL:auth.getLogoutURL(),accountURL:auth.getAccountURL('/')});
   }
   if(pathname==='/api/catalogue'){
    if(request.method!=='GET')return failure('METHOD_NOT_ALLOWED',405);
    return json(catalogue(env));
   }
   if(pathname==='/api/health'&&request.method==='GET')return json({ok:true,app:'nedaam',mode:'owner-local-snapshot'});
   if(pathname==='/api/saved'||pathname.startsWith('/api/saved/')){
    if(!auth.isLoggedIn())return failure('SIGN_IN_REQUIRED',401);
    const ds=app.member.ds;
    if(pathname==='/api/saved'&&request.method==='GET'){
     const current=getPensionCatalogue(env).schemes;
     // Preserve old private notes/bookmarks when narrowing PUBLIC discovery to pensions.
     const legacy=[...(app.ds.findOne('pension_state',{key:'catalogue'})?.value?.schemes||[]),...(app.ds.findOne('catalogue',{key:'current'})?.payload?.schemes||[])];
     return json({items:ds.find('saved',{}, {limit:200,order:'desc'}).map(r=>({schemeId:r.schemeId,note:r.note,version:r.version,updatedAt:r.updatedAt,archived:!current.some(s=>s.id===r.schemeId),scheme:current.find(s=>s.id===r.schemeId)||legacy.find(s=>s.id===r.schemeId)||null}))});
    }
    if(!['PUT','DELETE'].includes(request.method))return failure('METHOD_NOT_ALLOWED',405);
    if(request.headers.get('origin')!==url.origin)return failure('ORIGIN_REQUIRED',403);
    if(!request.headers.get('content-type')?.startsWith('application/json'))return failure('JSON_REQUIRED',415);
    const schemeId=pathname.slice('/api/saved/'.length);
    if(!/^[a-z0-9-]{1,100}$/.test(schemeId))return failure('INVALID_SCHEME',400);
    let input;try{input=await limitedJSON(request,20000);}catch{return failure('INVALID_BODY',400);}
    if(!input||!Number.isInteger(input.version)||input.version<0||Object.keys(input).some(k=>!['version','note'].includes(k)))return failure('INVALID_BODY',400);
    if(request.method==='PUT'&&(typeof input.note!=='string'||input.note.length>4000))return failure('INVALID_NOTE',400);
    const inCatalogue=getPensionCatalogue(env).schemes.some(s=>s.id===schemeId);
    const result=ds.transaction(tx=>{
     const existing=tx.findOne('saved',{schemeId});
     if((existing?.version||0)!==input.version)return {status:409,error:'VERSION_CONFLICT'};
     if(request.method==='DELETE'){if(existing)tx.delete('saved',{id:existing.id});return {status:200,removed:true};}
     if(!inCatalogue&&!existing)return {status:404,error:'SCHEME_NOT_FOUND'};
     if(!existing&&tx.count('saved',{})>=200)return {status:409,error:'SAVE_LIMIT'};
     const record={schemeId,note:input.note,version:input.version+1,updatedAt:new Date().toISOString()};
     if(existing)tx.update('saved',{id:existing.id},{$set:record});else tx.insert('saved',record);
     return {status:200,item:record};
    });
    return json(result,result.status);
   }
   if(pathname.startsWith('/api/'))return failure('NOT_FOUND',404);
   return env.holm.web.fetch(request);
  }catch{
   env.holm.log.error('Nedaam request failed');return failure('TEMPORARILY_UNAVAILABLE',503);
  }
 }
};
