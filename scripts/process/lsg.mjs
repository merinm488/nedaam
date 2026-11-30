import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { hash } from '../lib/files.mjs';
import { LSG_SOURCE } from '../../api/source-config.js';
import { validateCatalogue } from '../../api/schema.js';
import { classifyLink,extractPage,contentLanguage } from '../crawler/lsg.mjs';
import { processDocuments } from './documents.mjs';
import { sourceBlocks,headedText } from '../../web/lib/source-content.js';
const pair=()=>({en:'',ml:''});
function schemeKey(url){return decodeURIComponent(new URL(url).pathname.replace(/^\/(en|ml)\/schemes\//,'')).toLowerCase();}
function categories(title){
 const values=[];
 if(/\blife\b|hous|awaa?s|slum|bsup|ihsdp|പാര്‍പ്പിട|ഭവന|പാർപ്പിട/i.test(title))values.push('housing');
 if(/employment|livelihood|തൊഴി/i.test(title))values.push('employment');
 if(/agricult|farmer|kisan|കർഷ|കര്‍ഷ/i.test(title))values.push('agriculture');
 return values;
}
export async function processLsgRun(run,directory,previous={schemes:[]}){
 if(run.formatVersion!==1||run.mode!=='local-headless'||!['completed','partial'].includes(run.status)||run.sourceUrl!==LSG_SOURCE.url)throw new Error('Not a successful local LSG browser run');
 if(!run.pages.some(page=>page.url===LSG_SOURCE.url&&!page.errorCode))throw new Error('LSG schemes index was not successfully read');
 const records=new Map(),pages=[],pending=[],keys=new Map();
 for(const page of run.pages){
  if(classifyLink(page.url).kind!=='html'||(page.finalUrl&&classifyLink(page.finalUrl).kind!=='html'))throw new Error('Unexpected LSG page in local run');
  if(page.errorCode){pages.push({...page,schemeCount:0});pending.push({url:page.url,reason:page.errorCode});continue;}
  if(page.httpStatus!==200||!/^raw\/[a-f0-9]{64}\.html$/.test(page.htmlFile||''))throw new Error('Invalid LSG evidence');
  const html=await readFile(resolve(directory,page.htmlFile),'utf8');
  if(hash(html)!==page.contentHash)throw new Error('Evidence hash mismatch: '+page.url);
  const url=page.finalUrl||page.url,extracted=extractPage(html,url),report={...page,...extracted,schemeCount:0};pages.push(report);
  pending.push(...extracted.skipped.filter(item=>item.reason==='SCHEME_DETAIL_LINK_MISSING'||/LIMIT|CONTENT_NOT_FOUND/.test(item.reason)));
  if(extracted.listing)continue;
  if(extracted.truncated||extracted.text.length>20000||!extracted.title||extracted.text.length<50){pending.push({url,reason:'SCHEME_DETAIL_NOT_EXTRACTED'});continue;}
  const key=schemeKey(url),slug=key.replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''),id='lsg-'+(slug.length<=80?slug:hash(key).slice(0,32));
  if(keys.has(id)&&keys.get(id)!==key)throw new Error('Conflicting LSG scheme identities');keys.set(id,key);
  const bodyLanguage=contentLanguage(extracted.text),titleLanguage=contentLanguage(extracted.title);
  const record=records.get(id)||{id,title:pair(),summary:pair(),sourceText:pair(),criteriaText:pair(),aliases:[],department:'local-government',categories:[],scope:'unknown',sourceId:'lsg',sourceUrl:url,sourceUrls:pair(),criteriaUrl:url,criteriaUrls:pair(),applicationUrl:url,applicationUrls:pair(),originalLanguage:bodyLanguage,translation:{en:'unavailable',ml:'unavailable'},rules:null,rulesComplete:false,documents:[],steps:[],applicationStatus:'unknown',deadline:null,lastVerifiedAt:null,verification:'source_confirmed',lastCheckedAt:page.checkedAt,sourceCheckedAt:{en:null,ml:null},sourceVersions:[]};
  if(!record.title[titleLanguage]||new URL(url).pathname.startsWith('/'+titleLanguage+'/'))record.title[titleLanguage]=extracted.title;
  // An /en URL can contain Malayalam. Keep the actual language; never relabel or invent a translation.
  // Prefer the native-language route when both routes carry the same language.
  if(!record.sourceText[bodyLanguage]||new URL(url).pathname.startsWith('/'+bodyLanguage+'/')){
   record.sourceText[bodyLanguage]=extracted.text;
   record.sourceStructure??={};
   record.sourceStructure[bodyLanguage]=extracted.sourceStructure;
   record.summary[bodyLanguage]=(extracted.sections.find(section=>section.kind==='p'&&section.text.length>50)?.text||extracted.text).slice(0,900);
   record.translation[bodyLanguage]='original';
   record.sourceUrls[bodyLanguage]=url;record.applicationUrls[bodyLanguage]=url;record.criteriaUrls[bodyLanguage]=url;
   record.sourceCheckedAt[bodyLanguage]=page.checkedAt;
  }
  if(new URL(url).pathname.startsWith('/en/')){record.sourceUrl=url;record.applicationUrl=url;record.criteriaUrl=url;}
  if(Date.parse(page.checkedAt)>Date.parse(record.lastCheckedAt))record.lastCheckedAt=page.checkedAt;
  record.aliases=[...new Set([...record.aliases,extracted.title])].slice(0,20);
  record.categories=[...new Set([...record.categories,...categories(extracted.title+' '+key)])];
  record.sourceVersions.push({url,language:bodyLanguage,checkedAt:page.checkedAt,contentHash:page.contentHash});
  const blocks=sourceBlocks(extracted.text,extracted.sourceStructure);
  const criteria=headedText(blocks,'criteria');
  if(criteria){record.criteriaText[contentLanguage(criteria)]=criteria;record.criteriaCheckedAt=page.checkedAt;}
  const documents=headedText(blocks,'documents');
  if(documents){
   record.collectedDetails??=[];
   const language=contentLanguage(documents);
   record.collectedDetails=record.collectedDetails.filter(detail=>detail.language!==language);
   record.collectedDetails.push({kind:'documents',label:extracted.title,text:documents,language,sourceUrl:url,checkedAt:page.checkedAt,contentHash:page.contentHash});
  }

  records.set(id,record);report.schemeCount=1;
 }
 if(!records.size)throw new Error('No LSG schemes extracted; last good catalogue is unchanged');
 for(const record of records.values()){
  const old=previous.schemes.find(s=>s.id===record.id),freshLanguages=new Set(record.sourceVersions.map(v=>v.language));
  for(const lang of ['en','ml']){
   if(!record.title[lang]&&old?.title[lang])record.title[lang]=old.title[lang];
   if(!record.sourceText[lang]){
    if(old?.sourceText[lang]){
     for(const field of ['title','summary','sourceText','sourceUrls','sourceCheckedAt','applicationUrls'])if(old[field]?.[lang])record[field][lang]=old[field][lang];
     record.translation[lang]=old.translation[lang];
     if(old.sourceStructure?.[lang]){record.sourceStructure??={en:[],ml:[]};record.sourceStructure[lang]=old.sourceStructure[lang];}
     record.sourceVersions.push(...(old.sourceVersions||[]).filter(v=>v.language===lang));
    }
    pending.push({url:record.sourceUrl,schemeId:record.id,language:lang,reason:record.sourceText[lang]?'SCHEME_LANGUAGE_RETAINED':'SCHEME_LANGUAGE_NOT_COLLECTED'});
   }
   if(!record.criteriaText[lang]){
    // A successfully read page without a heading withdraws old criteria.
    if(!freshLanguages.has(lang)&&old?.criteriaText?.[lang]){record.criteriaText[lang]=old.criteriaText[lang];record.criteriaUrls[lang]=old.criteriaUrls?.[lang]||old.criteriaUrl;}
    pending.push({url:record.criteriaUrls[lang]||record.sourceUrl,schemeId:record.id,language:lang,reason:record.criteriaText[lang]?'CRITERIA_LANGUAGE_RETAINED':'CRITERIA_LANGUAGE_NOT_COLLECTED'});
   }
  }
  for(const detail of old?.collectedDetails||[])if(!freshLanguages.has(detail.language)&&!record.collectedDetails?.some(d=>d.kind===detail.kind&&d.language===detail.language)){
   record.collectedDetails??=[];record.collectedDetails.push(structuredClone(detail));
   pending.push({url:detail.sourceUrl,schemeId:record.id,language:detail.language,reason:'DETAIL_LANGUAGE_RETAINED'});
  }
  record.criteriaExcerpt=record.criteriaText.en||record.criteriaText.ml;
  record.sourceHash=hash(JSON.stringify({title:record.title,sourceText:record.sourceText,criteriaText:record.criteriaText,details:record.collectedDetails||[]}));
 }
 const schemes=[...records.values()];
 for(const old of previous.schemes)if(!records.has(old.id)){
  schemes.push({...old,verification:'changed'});pending.push({url:old.sourceUrl,schemeId:old.id,reason:'SCHEME_RETAINED'});
 }
 const documents=await processDocuments(run.documents,directory,classifyLink);
 pending.push(...documents.filter(doc=>doc.errorCode).map(doc=>({url:doc.url,reason:doc.errorCode})),...run.skipped.filter(item=>/LIMIT|REFUSAL_STOP/.test(item.reason)));
 const uniquePending=[...new Map(pending.map(item=>[JSON.stringify(item),item])).values()];
 const reportPages=[...(run.robots?[{...run.robots,title:'robots.txt'}]:[]),...pages,...documents].map(page=>({url:page.url,httpStatus:page.httpStatus,checkedAt:page.checkedAt,contentHash:page.contentHash||null,title:page.title||page.label||'',excerpt:(page.text||'').slice(0,1800),schemeCount:page.schemeCount||0,linkCount:page.links?.length||0,errorCode:page.errorCode||null}));
 const status=uniquePending.length||run.status==='partial'?'partial':'completed';
 const catalogue={schemaVersion:2,runId:run.runId,generatedAt:run.finishedAt,schemes,sources:[{...LSG_SOURCE,status:status==='completed'?'ok':'partial',lastAttemptedAt:run.startedAt,lastCheckedAt:run.finishedAt,message:status==='partial'?'Collected available scheme pages. Unlinked entries, missing languages and eligibility details remain in the crawl report.':''}],pendingCount:uniquePending.length,refresh:{mode:'owner-manual',engine:'Playwright Chromium',status,runId:run.runId,startUrl:LSG_SOURCE.url,startedAt:run.startedAt,finishedAt:run.finishedAt,lastSuccessAt:run.finishedAt,pages:reportPages,skipped:uniquePending,completed:reportPages.length,total:reportPages.length,schemeCount:records.size,errorCode:null}};
 const invalid=validateCatalogue(catalogue);if(invalid)throw new Error(invalid);
 return {catalogue,processed:{runId:run.runId,processedAt:new Date().toISOString(),schemes,pages,documents,pending:uniquePending}};
}
