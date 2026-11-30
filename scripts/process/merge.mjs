import { randomUUID } from 'node:crypto';
import { SOURCES,sourceOwnsURL } from '../../api/source-config.js';
import { validatePublication } from '../lib/publication.mjs';
import { deduplicateSchemes,priorSourceSchemes } from './deduplicate.mjs';
// Merge by source, never by display title. Selective refreshes leave other records untouched.
export function mergeCatalogues(results,previous={schemes:[],sources:[]}){
 if(!results.some(result=>result.catalogue))throw new Error('No successfully processed source; last good catalogue is unchanged');
 const schemes=[],sources=[],pages=[],skipped=[],sourceRuns=[];
 let pendingCount=0;
 for(const source of SOURCES){
  const result=results.find(item=>item.sourceId===source.id),fresh=result?.catalogue;
  if(fresh){
   const invalid=validatePublication(fresh);if(invalid)throw new Error(invalid);
   if(fresh.sources.length!==1||fresh.sources[0].id!==source.id||fresh.schemes.some(s=>s.sourceId!==source.id))throw new Error('Mismatched source catalogue');
  }
  const oldSchemes=priorSourceSchemes(previous,source.id);
  const oldSource=(previous.sources||[]).find(s=>s.id===source.id);
  const oldRun=previous.refresh?.sourceRuns?.find(r=>r.sourceId===source.id)||{sourceId:source.id,runId:oldSource?previous.runId:null,engine:previous.refresh?.engine,lastSuccessAt:oldSource?.lastCheckedAt||null,pendingCount:oldSource?(previous.pendingCount||0):0};
  schemes.push(...(fresh?.schemes||oldSchemes.map(s=>result?{...s,verification:'changed',...(s.activity?{activity:{...s.activity,status:'unverified'},applicationStatus:'unknown'}:{})}:s)));
  if(fresh){
   sources.push(fresh.sources[0]);
   pages.push(...fresh.refresh.pages.map(page=>({...page,sourceId:source.id})));
   skipped.push(...fresh.refresh.skipped.map(item=>({...item,sourceId:source.id})));
   pendingCount+=fresh.pendingCount||0;
   sourceRuns.push({sourceId:source.id,runId:fresh.runId,engine:fresh.refresh.engine,lastSuccessAt:fresh.generatedAt,pendingCount:fresh.pendingCount||0});
  }else{
   const failed=!!result||!!oldRun.failed;
   const count=(oldRun.pendingCount||0)-(oldRun.failed?1:0)+(failed?1:0);pendingCount+=count;
   sources.push(result?{...source,status:'error',lastAttemptedAt:result.run?.startedAt||null,lastCheckedAt:oldSource?.lastCheckedAt||null,message:'Source refresh failed. Previously collected schemes are retained with their original collection dates.'}:oldSource||{...source,status:'not_checked',lastAttemptedAt:null,lastCheckedAt:null,message:''});
   for(const page of previous.refresh?.pages||[])if(page.sourceId===source.id||(!page.sourceId&&sourceOwnsURL(source.id,page.url)))pages.push({...page,sourceId:source.id});
   for(const item of previous.refresh?.skipped||[])if(item.sourceId===source.id||(!item.sourceId&&sourceOwnsURL(source.id,item.url)))skipped.push({...item,sourceId:source.id});
   if(result)skipped.push({sourceId:source.id,url:source.url,reason:result.error||'SOURCE_REFRESH_FAILED'});
   sourceRuns.push({...oldRun,pendingCount:count,failed,...(result?{lastAttemptRunId:result.run?.runId||null}:{})});
  }
 }
 const times=results.map(result=>result.catalogue?.generatedAt||result.run?.finishedAt).filter(Boolean);
 if(previous.generatedAt)times.push(previous.generatedAt);
 const finishedAt=times.sort((a,b)=>Date.parse(a)-Date.parse(b)).at(-1);
 const startedAt=results.map(result=>result.run?.startedAt||result.catalogue?.refresh.startedAt).filter(Boolean).sort((a,b)=>Date.parse(a)-Date.parse(b))[0]||finishedAt;
 const runId='browser-'+randomUUID(),status=sources.every(source=>source.status==='ok')?'completed':'partial';
 const uniqueSchemes=deduplicateSchemes(schemes,results.filter(r=>r.catalogue).map(r=>r.sourceId));
 const catalogue={schemaVersion:2,runId,generatedAt:finishedAt,schemes:uniqueSchemes,sources,pendingCount,refresh:{mode:'owner-manual',engine:'Playwright Chromium',status,runId,startUrl:SOURCES[0].url,startUrls:SOURCES.map(source=>source.url),startedAt,finishedAt,lastSuccessAt:finishedAt,sourceRuns,pages,skipped:[...new Map(skipped.map(item=>[JSON.stringify(item),item])).values()],completed:pages.length,total:pages.length,schemeCount:uniqueSchemes.length,errorCode:null}};
 const invalid=validatePublication(catalogue);if(invalid)throw new Error(invalid);
 return catalogue;
}
