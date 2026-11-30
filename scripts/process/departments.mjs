import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseDocument } from 'htmlparser2';
import { selectAll } from 'css-select';
import { removeElement } from 'domutils';
import { root,hash,readJSON } from '../lib/files.mjs';
import { sourceFor } from '../../api/source-config.js';
import { departmentAdapter } from '../crawler/departments.mjs';
import { articleBlocks } from '../crawler/article.mjs';
import { readingFromBlocks,contentLanguage } from '../crawler/portal-common.mjs';
import { sourceBlocks,headedText } from '../../web/lib/source-content.js';
import { validateCatalogue } from '../../api/schema.js';
import { processDocuments } from './documents.mjs';
const pair=()=>({en:'',ml:''});
export function reviewedReading(html,url,part,adapter){
 let blocks;
 if(part.selector){
  const tree=parseDocument(html,{decodeEntities:true});
  for(const n of selectAll('script,style,noscript,iframe,nav,header,footer,form',tree))removeElement(n);
  const nodes=selectAll(part.selector,tree);
  if(nodes.length!==1)throw new Error('Reviewed selector must identify exactly one source section');
  blocks=articleBlocks(nodes[0]);
 }else{
  const page=adapter.extractPage(html,url);blocks=sourceBlocks(page.text,page.sourceStructure);
 }
 if(part.start){const start=blocks.findIndex(b=>b.text===part.start);if(start<0)throw new Error('Reviewed start heading missing');blocks=blocks.slice(start);}
 if(part.end){const end=blocks.findIndex(b=>b.text===part.end);if(end<0)throw new Error('Reviewed end heading missing');blocks=blocks.slice(0,end);}
 return readingFromBlocks(blocks,100000);
}
export async function processDepartmentRun(run,directory,previous={schemes:[]},reviews){
 const source=sourceFor(run.sourceId),adapter=departmentAdapter(run.sourceId);
 if(run.formatVersion!==1||run.mode!=='local-headless'||!['completed','partial'].includes(run.status)||run.sourceUrl!==source.url)throw new Error('Not a successful department crawl');
 reviews??=await readJSON(resolve(root,'config/department-scheme-reviews.json'));
 if(reviews.version!==1||!Array.isArray(reviews.schemes)||new Set(reviews.schemes.map(s=>s.id)).size!==reviews.schemes.length)throw new Error('Invalid department review manifest');
 const pages=[],pending=[],evidence=new Map();
 for(const page of run.pages){
  if(adapter.classifyLink(page.url).kind!=='html'||(page.finalUrl&&adapter.classifyLink(page.finalUrl).kind!=='html'))throw new Error('Unexpected department page');
  if(page.errorCode){pages.push({...page,schemeCount:0});pending.push({url:page.url,reason:page.errorCode});continue;}
  if(page.httpStatus!==200||!/^raw\/[a-f0-9]{64}\.html$/.test(page.htmlFile||''))throw new Error('Invalid department evidence');
  const html=await readFile(resolve(directory,page.htmlFile),'utf8');if(hash(html)!==page.contentHash)throw new Error('Evidence hash mismatch: '+page.url);
  const extracted=adapter.extractPage(html,page.finalUrl||page.url),entry={...page,...extracted,schemeCount:0};pages.push(entry);
  evidence.set(adapter.classifyLink(page.url).url,{html,page:entry});
  if(page.finalUrl)evidence.set(adapter.classifyLink(page.finalUrl).url,{html,page:entry});
 }
 const schemes=[];
 for(const review of reviews.schemes.filter(s=>s.sourceId===source.id)){
  if(!review.id.startsWith(source.id+'-')||!Array.isArray(review.parts)||!review.parts.length||!review.reviewedAt||!Number.isFinite(Date.parse(review.reviewedAt)))throw new Error('Invalid department identity review');
  const parts=[];let gap=false;
  for(const part of review.parts){
   const link=adapter.classifyLink(part.url);if(link.kind!=='html'||!['en','ml'].includes(part.language)||!/^[a-f0-9]{64}$/.test(part.textHash))throw new Error('Invalid reviewed source part');
   const item=evidence.get(link.url);
   if(!item){pending.push({url:part.url,schemeId:review.id,reason:'REVIEWED_SCHEME_PAGE_NOT_COLLECTED'});gap=true;continue;}
   let reading;
   try{reading=reviewedReading(item.html,item.page.finalUrl||part.url,part,adapter);}catch{reading=null;}
   if(!reading||reading.truncated||hash(reading.text)!==part.textHash){pending.push({url:part.url,schemeId:review.id,reason:'SCHEME_CONTENT_REVIEW_REQUIRED'});gap=true;continue;}
   if(!reading.text.trim())throw new Error('Empty reviewed scheme');
   parts.push({...part,...reading,publicUrl:item.page.publicUrl||part.url,page:item.page});
  }
  // Never replace full prior text with a partially recovered or changed section.
  const old=previous.schemes.find(s=>s.id===review.id);
  if(gap){if(old)schemes.push({...old,verification:'changed'});continue;}
  const main=parts[0],checkedAt=parts.map(p=>p.page.checkedAt).sort().at(-1);
  const record={id:review.id,title:review.title,summary:pair(),sourceText:pair(),sourceStructure:{},criteriaText:pair(),aliases:[],department:source.id,categories:review.categories||[],scope:'unknown',sourceId:source.id,sourceUrl:main.publicUrl,sourceUrls:pair(),criteriaUrl:main.publicUrl,criteriaUrls:pair(),applicationUrl:main.publicUrl,applicationUrls:pair(),originalLanguage:main.language,translation:{en:'unavailable',ml:'unavailable'},rules:null,rulesComplete:false,documents:[],steps:[],applicationStatus:'unknown',deadline:null,lastVerifiedAt:null,verification:'source_confirmed',lastCheckedAt:checkedAt,sourceCheckedAt:{en:null,ml:null},sourceVersions:[],collectionCoverage:review.collectionCoverage||'reviewed_public_detail',...(review.collectionNote?{collectionNote:review.collectionNote}:{}),...(review.duplicateOf?{duplicateOf:review.duplicateOf}:{})};
  for(const language of ['en','ml']){
   const selected=parts.filter(p=>p.language===language);if(!selected.length)continue;
   const reading=readingFromBlocks(selected.flatMap(p=>sourceBlocks(p.text,p.sourceStructure)),100000);
   if(reading.truncated)throw new Error('Combined department text exceeds publication bounds: '+review.id);
   if(!record.title[language])record.title[language]='';
   record.sourceText[language]=reading.text;record.sourceStructure[language]=reading.sourceStructure;record.summary[language]=selected[0].text.slice(0,900);
   record.criteriaText[language]=headedText(sourceBlocks(reading.text,reading.sourceStructure),'criteria');
   record.translation[language]='original';record.sourceUrls[language]=selected[0].publicUrl;record.criteriaUrls[language]=selected[0].publicUrl;record.applicationUrls[language]=selected[0].publicUrl;record.sourceCheckedAt[language]=selected.map(p=>p.page.checkedAt).sort().at(-1);
  }
  for(const part of parts){part.page.schemeCount++;record.sourceVersions.push({url:part.url,language:part.language,checkedAt:part.page.checkedAt,contentHash:part.page.contentHash,textHash:part.textHash,...(part.selector?{selector:part.selector}:{}),...(part.start?{startHeading:part.start}:{}),...(part.end?{endHeading:part.end}:{})});}
  record.sourceHash=hash(JSON.stringify({title:record.title,sourceText:record.sourceText,criteriaText:record.criteriaText}));
  if(!record.sourceText.en||!record.sourceText.ml)pending.push({url:main.url,schemeId:review.id,reason:'SCHEME_LANGUAGE_NOT_COLLECTED'});
  schemes.push(record);
 }
 for(const old of previous.schemes)if(!schemes.some(s=>s.id===old.id)){schemes.push({...old,verification:'changed'});pending.push({url:old.sourceUrl,schemeId:old.id,reason:'SCHEME_RETAINED'});}
 if(!schemes.length)throw new Error('NO_REVIEWED_SCHEMES_COLLECTED');
 const documents=await processDocuments(run.documents,directory,adapter.classifyLink);
 pending.push(...documents.filter(d=>d.errorCode).map(d=>({url:d.url,reason:d.errorCode})),...run.skipped.filter(s=>/LIMIT|REFUSAL_STOP/.test(s.reason)));
 pending.push(...(reviews.excluded||[]).filter(p=>p.sourceId===source.id));
 const unique=[...new Map(pending.map(p=>[JSON.stringify(p),p])).values()];
 const reportPages=[...pages,...documents].map(p=>({url:p.url,httpStatus:p.httpStatus,checkedAt:p.checkedAt,contentHash:p.contentHash||null,title:p.title||p.label||'',excerpt:(p.text||'').slice(0,300),schemeCount:p.schemeCount||0,linkCount:p.links?.length||0,errorCode:p.errorCode||null}));
 const status=unique.length||run.status==='partial'?'partial':'completed';
 const catalogue={schemaVersion:2,runId:run.runId,generatedAt:run.finishedAt,schemes,sources:[{...source,status:status==='completed'?'ok':'partial',lastAttemptedAt:run.startedAt,lastCheckedAt:run.finishedAt,message:'Reviewed public scheme text. Coverage is partial: missing pages, languages, PDF-only details and unreviewed material remain explicit. Application windows are unknown.'}],pendingCount:unique.length,refresh:{mode:'owner-manual',engine:'Playwright Chromium',status,runId:run.runId,startUrl:source.url,startedAt:run.startedAt,finishedAt:run.finishedAt,lastSuccessAt:run.finishedAt,pages:reportPages,skipped:unique,completed:reportPages.length,total:reportPages.length,schemeCount:schemes.length,errorCode:null}};
 const invalid=validateCatalogue(catalogue);if(invalid)throw new Error(invalid);
 return {catalogue,processed:{runId:run.runId,processedAt:new Date().toISOString(),schemes,pages,documents,pending:unique}};
}
