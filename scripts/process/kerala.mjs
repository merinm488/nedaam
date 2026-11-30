import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { hash,root,readJSON } from '../lib/files.mjs';
import { KERALA_SOURCE } from '../../api/source-config.js';
import { CATEGORIES,validateCatalogue } from '../../api/schema.js';
import { classifyLink,extractPage } from '../crawler/kerala.mjs';
import { sourceBlocks,headedText } from '../../web/lib/source-content.js';
const pair=()=>({en:'',ml:''});
const day=86400000;
const sourceDate=value=>value?.length===10?value:value?.replace(' ','T')+'+05:30';
// Date-only notices specify no cutoff time. Use the end of that Kerala calendar
// day for sorting; retain day precision so this is not presented as an official time.
const deadlineTime=value=>Date.parse(value+'T23:59:59.999+05:30');
export const reviewHash=page=>hash(page.title+'\n'+page.text);
export function reviewProblem(review,page,checkedAt){
 if(!review)return 'SCHEME_REVIEW_REQUIRED';
 if(!/^kerala-[a-z0-9-]+$/.test(review.id)||!Array.isArray(review.categories)||!review.categories.every(c=>CATEGORIES.includes(c)))throw new Error('Invalid Kerala scheme review');
 const now=Date.parse(checkedAt),reviewed=Date.parse(review.reviewedAt),until=Date.parse(review.validUntil);
 if(!Number.isFinite(now)||!Number.isFinite(reviewed)||!Number.isFinite(until)||reviewed>now||until<now||until<=reviewed||until-reviewed>90*day)return 'ACTIVITY_REVIEW_EXPIRED';
 // Last-updated is source metadata, not a guarantee of an open application window.
 const updated=Date.parse(sourceDate(page.sourceUpdatedAt));
 if(!Number.isFinite(updated)||updated>now||now-updated>90*day)return 'ACTIVITY_EVIDENCE_NOT_CURRENT';
 if(review.hashes?.en!==reviewHash(page)||typeof review.evidence!=='string'||review.evidence.length<30||!page.text.includes(review.evidence))return 'ACTIVITY_EVIDENCE_CHANGED';
 if(review.applicationWindow){
  const window=review.applicationWindow;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(window.deadline)||!Number.isFinite(deadlineTime(window.deadline))||typeof window.evidence!=='string'||window.evidence.length<30||!page.text.includes(window.evidence))throw new Error('Invalid reviewed application window');
  if(now>deadlineTime(window.deadline))return 'APPLICATION_DEADLINE_PASSED';
 }
 return null;
}
export async function processKeralaRun(run,directory,previous={schemes:[]},reviews,asOf=new Date().toISOString()){ 
 if(run.formatVersion!==1||run.mode!=='local-headless'||!['completed','partial'].includes(run.status)||run.sourceId!=='kerala'||run.sourceUrl!==KERALA_SOURCE.url)throw new Error('Not a successful local Kerala browser run');
 reviews??=await readJSON(resolve(root,'config/kerala-scheme-reviews.json'));
 if(reviews.version!==1||!Array.isArray(reviews.schemes)||new Set(reviews.schemes.map(r=>r.id)).size!==reviews.schemes.length||new Set(reviews.schemes.map(r=>r.path)).size!==reviews.schemes.length)throw new Error('Invalid Kerala review manifest');
 const pages=[],pending=[],groups=new Map();
 for(const page of run.pages){
  const link=classifyLink(page.url);
  if(link.kind!=='html'||(page.finalUrl&&classifyLink(page.finalUrl).url!==link.url))throw new Error('Unexpected Kerala page in local run');
  if(page.errorCode){pages.push({...page,schemeCount:0});pending.push({url:page.url,reason:page.errorCode});continue;}
  if(page.httpStatus!==200||!/^raw\/[a-f0-9]{64}\.html$/.test(page.htmlFile||''))throw new Error('Invalid Kerala evidence');
  const html=await readFile(resolve(directory,page.htmlFile),'utf8');
  if(hash(html)!==page.contentHash)throw new Error('Evidence hash mismatch: '+page.url);
  const extracted=extractPage(html,page.finalUrl||page.url),report={...page,...extracted,schemeCount:0};pages.push(report);
  if(extracted.listing)continue;
  if(extracted.truncated||!extracted.title||extracted.text.length<50||extracted.text.length>20000){pending.push({url:page.url,reason:'SCHEME_DETAIL_NOT_EXTRACTED'});continue;}
  const key=new URL(page.url).pathname,language=/[\u0d00-\u0d7f]/.test(extracted.text)?'ml':'en';
  const group=groups.get(key)||{};
  // An English URL carrying Malayalam must never masquerade as English.
  if(!group[language]||new URL(page.url).searchParams.get('lan')===(language==='en'?'en':'mal'))group[language]=report;
  groups.set(key,group);
 }
 if(!pages.some(p=>!p.errorCode&&p.listing&&new URL(p.url).pathname==='/initiatives'))throw new Error('Kerala initiatives index was not successfully read');
 const schemes=[];
 for(const [path,group] of groups){
  const review=reviews.schemes.find(r=>r.path===path),en=group.en;
  const problem=!en?'OFFICIAL_ENGLISH_NOT_COLLECTED':reviewProblem(review,en,asOf);
  if(problem){pending.push({url:en?.url||group.ml.url,reason:problem});continue;}
  const record={id:review.id,title:pair(),summary:pair(),sourceText:pair(),criteriaText:pair(),aliases:[],department:review.department||'government',categories:review.categories,scope:'state',sourceId:'kerala',sourceUrl:en.url,sourceUrls:pair(),criteriaUrl:en.url,criteriaUrls:pair(),applicationUrl:en.url,applicationUrls:pair(),originalLanguage:'en',translation:{en:'unavailable',ml:'unavailable'},rules:null,rulesComplete:false,documents:[],steps:[],applicationStatus:'unknown',deadline:null,lastVerifiedAt:null,verification:'source_confirmed',lastCheckedAt:en.checkedAt,sourceCheckedAt:{en:null,ml:null},sourceVersions:[],activity:{status:'reported_active',reviewedAt:review.reviewedAt,reviewUntil:review.validUntil,sourceUpdatedAt:sourceDate(en.sourceUpdatedAt),sourceUrl:en.url,evidence:review.evidence,contentHash:review.hashes.en}};
  if(review.applicationWindow){
   record.applicationStatus='open';record.deadline=new Date(deadlineTime(review.applicationWindow.deadline)).toISOString();
   record.deadlinePrecision='day';record.applicationWindowEvidence=review.applicationWindow.evidence;
  }
  for(const lang of ['en','ml']){
   const page=group[lang];
   if(!page||review.hashes?.[lang]!==reviewHash(page)){pending.push({url:en.url,schemeId:record.id,language:lang,reason:page?'LANGUAGE_EVIDENCE_CHANGED':'SCHEME_LANGUAGE_NOT_COLLECTED'});continue;}
   record.title[lang]=page.title;record.sourceText[lang]=page.text;
   record.sourceStructure??={en:[],ml:[]};record.sourceStructure[lang]=page.sourceStructure;
   const summary=review.summary?.[lang];
   if(summary&&(!Array.isArray(summary)||summary.some(quote=>typeof quote!=='string'||!quote||!page.text.includes(quote))))throw new Error('Review summary not found in evidence: '+review.id);
   record.summary[lang]=summary?.length?summary.join('\n'):(page.sections.find(s=>s.kind==='p'&&s.text.length>50)?.text||page.text).slice(0,900);
   record.translation[lang]='original';
   for(const field of ['sourceUrls','criteriaUrls','applicationUrls'])record[field][lang]=page.url;
   record.sourceCheckedAt[lang]=page.checkedAt;
   record.aliases.push(page.title.slice(0,300));
   record.sourceVersions.push({url:page.url,language:lang,checkedAt:page.checkedAt,contentHash:page.contentHash});
   // Reviewed quotes remain auditable, but unheaded prose is never eligibility
   // or a checklist. Preserve it once in the complete article instead.
   const blocks=sourceBlocks(page.text,page.sourceStructure);
   for(const kind of ['criteria','documents']){
    const quotes=review[kind]?.[lang]||[];
    if(!Array.isArray(quotes)||quotes.some(quote=>typeof quote!=='string'||!quote||!page.text.includes(quote)))throw new Error('Review quote not found in evidence: '+review.id);
    const explicit=headedText(blocks,kind);
    if(kind==='criteria')record.criteriaText[lang]=explicit;
    else if(explicit){record.collectedDetails??=[];record.collectedDetails.push({kind:'documents',label:page.title,text:explicit,language:lang,sourceUrl:page.url,checkedAt:page.checkedAt,contentHash:page.contentHash});}
   }
   if(!record.criteriaText[lang])pending.push({url:page.url,schemeId:record.id,language:lang,reason:'CRITERIA_NOT_COLLECTED'});
   page.schemeCount=1;
  }
  record.criteriaExcerpt=record.criteriaText.en||record.criteriaText.ml;
  record.sourceHash=hash(JSON.stringify({title:record.title,sourceText:record.sourceText,criteriaText:record.criteriaText,details:record.collectedDetails||[]}));
  schemes.push(record);
 }
 // Never silently renew activity claims from a missing page or stale review.
 for(const old of previous.schemes)if(!schemes.some(s=>s.id===old.id)){
  schemes.push({...old,verification:'changed',applicationStatus:old.deadline&&Date.parse(old.deadline)<Date.parse(asOf)?'closed':'unknown',activity:{...old.activity,status:'unverified'}});
  pending.push({url:old.sourceUrl,schemeId:old.id,reason:'SCHEME_RETAINED_ACTIVITY_UNVERIFIED'});
 }
 if(!schemes.length)throw new Error('No reviewed current Kerala schemes extracted; last good catalogue is unchanged');
 pending.push(...run.skipped.filter(item=>/LIMIT|REFUSAL_STOP|OLDER_LISTINGS/.test(item.reason)));
 const reportPages=[...(run.robots?[{...run.robots,title:'robots.txt'}]:[]),...pages].map(page=>({url:page.url,httpStatus:page.httpStatus,checkedAt:page.checkedAt,contentHash:page.contentHash||null,title:page.title||'',excerpt:(page.text||'').slice(0,page.schemeCount?900:240),schemeCount:page.schemeCount||0,linkCount:page.links?.length||0,errorCode:page.errorCode||null}));
 const catalogue={schemaVersion:2,runId:run.runId,generatedAt:run.finishedAt,schemes,sources:[{...KERALA_SOURCE,status:'partial',lastAttemptedAt:run.startedAt,lastCheckedAt:run.finishedAt,message:'Recent official announcements, reviewed for ongoing schemes. General news and unreviewed or older entries are excluded. Application windows are not confirmed.'}],pendingCount:pending.length,refresh:{mode:'owner-manual',engine:'Playwright Chromium',status:'partial',runId:run.runId,startUrl:KERALA_SOURCE.url,startedAt:run.startedAt,finishedAt:run.finishedAt,lastSuccessAt:run.finishedAt,pages:reportPages,skipped:pending,completed:reportPages.length,total:reportPages.length,schemeCount:schemes.length,errorCode:null}};
 const invalid=validateCatalogue(catalogue);if(invalid)throw new Error(invalid);
 return {catalogue,processed:{runId:run.runId,processedAt:new Date().toISOString(),schemes,pages,pending}};
}
