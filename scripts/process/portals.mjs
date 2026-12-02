import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { hash } from '../lib/files.mjs';
import { sourceFor } from '../../api/source-config.js';
import { validateCatalogue } from '../../api/schema.js';
import * as suneethi from '../crawler/suneethi.mjs';
import * as fims from '../crawler/fims.mjs';
import { contentLanguage,readingFromBlocks } from '../crawler/portal-common.mjs';
import { sourceBlocks,headedText,validSourceStructure } from '../../web/lib/source-content.js';
import { processDocuments } from './documents.mjs';
const pair=()=>({en:'',ml:''});
export async function processPortalRun(run,directory,previous={schemes:[]},identityReviews){
 const source=sourceFor(run.sourceId),adapter={suneethi,fims}[run.sourceId];
 if(!adapter||run.formatVersion!==1||run.mode!=='local-headless'||!['completed','partial'].includes(run.status)||run.sourceUrl!==source.url)throw new Error('Not a successful local public portal run');
 if(!run.pages.some(p=>p.url===source.url&&!p.errorCode))throw new Error('Public schemes index was not successfully read');
 const pages=[],pending=[],parts=new Map();
 // Always re-extract from hash-checked HTML, not mutable crawl.json descriptions.
 for(const page of run.pages){
  if(adapter.classifyLink(page.url).kind!=='html'||(page.finalUrl&&adapter.classifyLink(page.finalUrl).kind!=='html'))throw new Error('Unexpected portal page in local run');
  if(page.errorCode){pages.push({...page,schemes:[],schemeCount:0});pending.push({url:page.url,reason:page.errorCode});continue;}
  if(page.httpStatus!==200||!/^raw\/[a-f0-9]{64}\.html$/.test(page.htmlFile||''))throw new Error('Invalid portal evidence');
  const html=await readFile(resolve(directory,page.htmlFile),'utf8');
  if(hash(html)!==page.contentHash)throw new Error('Evidence hash mismatch: '+page.url);
  const extracted=adapter.extractPage(html,page.finalUrl||page.url,page.action,identityReviews?.links,identityReviews?.titleAliases);
  pages.push({...page,...extracted,schemeCount:0});pending.push(...extracted.skipped);
 }
 const discovered=new Map(pages.flatMap(p=>p.errorCode?[]:p.links||[]).filter(l=>l.action).map(l=>[l.key,l]));
 for(const page of pages){
  if(page.errorCode)continue;
  if(run.sourceId==='fims'&&page.url===fims.detailURL){
   const expected=discovered.get(page.key);
   if(!expected||expected.action.code!==page.action?.code||expected.action.title!==page.action?.title||page.action.type!=='fims-scheme-detail')throw new Error('FIMS detail was not discovered in the verified index');
  }
  for(const item of page.schemes){
   if(item.truncated||!item.text.trim()||item.title.length>600){pending.push({url:page.url,schemeId:item.id,reason:'SCHEME_DETAIL_NOT_EXTRACTED'});continue;}
   const group=parts.get(item.id)||[];
   if(group.some(p=>p.part===item.part))throw new Error('Duplicate portal scheme identity: '+item.id);
   group.push({...item,page});parts.set(item.id,group);page.schemeCount++;
  }
 }
 const schemes=[];
 const currentDetails=new Set([...parts].filter(([,items])=>items.some(i=>i.part==='detail')).map(([id])=>id));
 const missingSuneethiIdentity=run.sourceId==='suneethi'&&previous.schemes.some(s=>!currentDetails.has(s.id));
 for(const [id,items] of parts){
  const old=previous.schemes.find(s=>s.id===id),detail=items.find(i=>i.part==='detail');
  // If an old title disappears while an unknown title appears, it may be a
  // rename, not a new scheme. Neither panel position nor fuzzy text is identity
  // evidence. Retain the old ID and require an exact reviewed title alias.
  if(missingSuneethiIdentity&&!old&&detail&&!detail.identityReviewed){
   pending.push({url:detail.sourceUrl,schemeId:id,reason:'SUNEETHI_SCHEME_IDENTITY_REVIEW_REQUIRED'});
   for(const item of items)item.page.schemeCount--;
   continue;
  }
  if(!detail){
   pending.push({url:items[0].sourceUrl,schemeId:id,reason:'SCHEME_DETAIL_NOT_COLLECTED'});
   // A refreshed card cannot replace a previously collected full description.
   if(old&&old.collectionCoverage!=='listing_only'){schemes.push({...old,verification:'changed'});continue;}
  }
  // A changed home entry may no longer match the reviewed identity link. Keep
  // the old, separately dated introduction while reporting that review gap.
  const oldIntro=old?.sourceVersions?.find(v=>v.part==='intro');
  if(detail&&!items.some(i=>i.part==='intro')&&oldIntro&&Number.isInteger(oldIntro.start)&&Number.isInteger(oldIntro.end)){
   const text=old.sourceText[oldIntro.language].slice(oldIntro.start,oldIntro.end);
   const structure=(old.sourceStructure?.[oldIntro.language]||[]).filter(b=>b.start>=oldIntro.start&&b.end<=oldIntro.end).map(b=>({...b,start:b.start-oldIntro.start,end:b.end-oldIntro.start}));
   if(text&&validSourceStructure(structure,text)){
    items.push({id,title:old.title[oldIntro.language],text,sourceStructure:structure,sourceUrl:oldIntro.url,part:'intro',categories:old.categories,retained:true,page:{url:oldIntro.url,checkedAt:oldIntro.checkedAt,contentHash:oldIntro.contentHash}});
    pending.push({url:oldIntro.url,schemeId:id,reason:'SCHEME_INTRO_RETAINED'});
   }
  }
  const ordered=[...items].sort((a,b)=>Number(a.part==='detail')-Number(b.part==='detail'));
  const main=detail||ordered[0],reading=readingFromBlocks(ordered.flatMap(i=>sourceBlocks(i.text,i.sourceStructure))),language=contentLanguage(reading.text);
  if(reading.truncated){pending.push({url:main.sourceUrl,schemeId:id,reason:'COMBINED_SCHEME_TEXT_LIMIT'});if(old)schemes.push({...old,verification:'changed'});continue;}
  const checkedAt=ordered.map(i=>i.page.checkedAt).sort().at(-1);
  const record={id,title:pair(),summary:pair(),sourceText:pair(),sourceStructure:{},criteriaText:pair(),aliases:[],department:run.sourceId==='fims'?'fisheries':'social-justice',categories:run.sourceId==='fims'?['fisheries']:[...new Set(items.flatMap(i=>i.categories||[]))],scope:'unknown',sourceId:source.id,sourceUrl:main.sourceUrl,sourceUrls:pair(),criteriaUrl:main.sourceUrl,criteriaUrls:pair(),applicationUrl:source.url,applicationUrls:pair(),originalLanguage:language,translation:{en:'unavailable',ml:'unavailable'},rules:null,rulesComplete:false,documents:[],steps:[],applicationStatus:'unknown',deadline:null,lastVerifiedAt:null,verification:'source_confirmed',lastCheckedAt:checkedAt,sourceCheckedAt:{en:null,ml:null},sourceVersions:[],collectionCoverage:detail?'public_detail':'listing_only'};
  record.title[contentLanguage(main.title)]=main.title;
  record.sourceText[language]=reading.text;record.sourceStructure[language]=reading.sourceStructure;
  // The detail field is authoritative; listing cards can be clipped teasers.
  record.summary[language]=(detail?.description||ordered[0].text).slice(0,5000);record.translation[language]='original';
  record.sourceUrls[language]=main.sourceUrl;record.criteriaUrls[language]=main.sourceUrl;record.applicationUrls[language]=source.url;record.sourceCheckedAt[language]=checkedAt;
  const blocks=sourceBlocks(reading.text,reading.sourceStructure),criteria=headedText(blocks,'criteria'),documents=headedText(blocks,'documents');
  record.criteriaText[language]=criteria;record.criteriaExcerpt=criteria;
  if(documents)record.collectedDetails=[{kind:'documents',label:main.title,text:documents,language,sourceUrl:main.sourceUrl,checkedAt,contentHash:main.page.contentHash}];
  let cursor=0;
  for(const item of ordered){
   record.sourceVersions.push({url:item.page.url,part:item.part,language,start:cursor,end:cursor+item.text.length,checkedAt:item.page.checkedAt,contentHash:item.page.contentHash,...(item.page.action?{request:{method:'POST',fields:{scheme_code:item.page.action.code}}}:{})});
   cursor+=item.text.length+1;
  }
  if(items.some(i=>i.retained))record.verification='changed';
  record.sourceHash=hash(JSON.stringify({title:record.title,sourceText:record.sourceText,criteriaText:record.criteriaText,details:record.collectedDetails||[]}));
  pending.push({url:main.sourceUrl,schemeId:id,language:language==='ml'?'en':'ml',reason:'SCHEME_LANGUAGE_NOT_COLLECTED'});
  schemes.push(record);
 }
 for(const old of previous.schemes)if(!schemes.some(s=>s.id===old.id)){
  schemes.push({...old,verification:'changed'});pending.push({url:old.sourceUrl,schemeId:old.id,reason:'SCHEME_RETAINED'});
 }
 if(!schemes.length)throw new Error('No portal schemes extracted; last good catalogue is unchanged');
 const documents=await processDocuments(run.documents,directory,adapter.classifyLink);
 pending.push(...documents.filter(d=>d.errorCode).map(d=>({url:d.url,reason:d.errorCode})),...run.skipped.filter(s=>/LIMIT|REFUSAL_STOP/.test(s.reason)));
 const unique=[...new Map(pending.map(p=>[JSON.stringify(p),p])).values()];
 const reportPages=[...pages,...documents].map(p=>({url:p.url,httpStatus:p.httpStatus,checkedAt:p.checkedAt,contentHash:p.contentHash||null,title:p.title||p.label||'',excerpt:(p.text||'').slice(0,1800),schemeCount:p.schemeCount||0,linkCount:p.links?.length||0,errorCode:p.errorCode||null,...(p.action?{request:{method:'POST',fields:{scheme_code:p.action.code}}}:{})}));
 const status=unique.length||run.status==='partial'?'partial':'completed';
 const catalogue={schemaVersion:2,runId:run.runId,generatedAt:run.finishedAt,schemes,sources:[{...source,status:status==='completed'?'ok':'partial',lastAttemptedAt:run.startedAt,lastCheckedAt:run.finishedAt,message:'Collected public scheme descriptions and available details. Missing languages, uncollected links and incomplete details are reported; application windows are not confirmed.'}],pendingCount:unique.length,refresh:{mode:'owner-manual',engine:'Playwright Chromium',status,runId:run.runId,startUrl:source.url,startedAt:run.startedAt,finishedAt:run.finishedAt,lastSuccessAt:run.finishedAt,pages:reportPages,skipped:unique,completed:reportPages.length,total:reportPages.length,schemeCount:schemes.length,errorCode:null}};
 const invalid=validateCatalogue(catalogue);if(invalid)throw new Error(invalid);
 return {catalogue,processed:{runId:run.runId,processedAt:new Date().toISOString(),schemes,pages,documents,pending:unique}};
}
