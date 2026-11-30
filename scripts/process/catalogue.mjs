import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { hash } from '../lib/files.mjs';
import { processDocuments } from './documents.mjs';
import { parsePensionPage } from '../../api/pension-parser.js';
import { extractPage } from '../crawler/extract.mjs';
import { validateCatalogue } from '../../api/schema.js';
import { SOURCE,PENSION_START } from '../../api/pension-config.js';
import { classifyLink } from '../crawler/policy.mjs';
const language=text=>/[\u0d00-\u0d7f]/.test(text)?'ml':'en';
export async function processRun(run,directory,previous={schemes:[]}){
 if(run.formatVersion!==1||run.mode!=='local-headless'||!['completed','partial'].includes(run.status)||run.sourceUrl!==PENSION_START)throw new Error('Not a successful local browser run');
 if(!run.pages.some(p=>p.url===PENSION_START&&!p.errorCode))throw new Error('Homepage was not successfully read');
 const records=new Map(),pages=[],unmatchedDetails=[],languageGaps=[];
 for(const page of run.pages){
  if(classifyLink(page.url).kind!=='html')throw new Error('Unexpected page in local run');
  if(page.errorCode){pages.push({...page,schemeCount:0});continue;}
  if(!/^raw\/[a-f0-9]{64}\.html$/.test(page.htmlFile||''))throw new Error('Invalid evidence path');
  const html=await readFile(resolve(directory,page.htmlFile),'utf8');
  if(hash(html)!==page.contentHash)throw new Error('Evidence hash mismatch: '+page.url);
  const parsed=parsePensionPage(html,page.finalUrl||page.url);
  pages.push({...page,faqDetails:extractPage(html,page.finalUrl||page.url).faqDetails,schemeCount:parsed.schemes.length});
  for(const candidate of parsed.schemes){
   const existing=records.get(candidate.id);
   const record=existing||{...candidate,verification:'source_confirmed',lastCheckedAt:page.checkedAt,criteriaText:{en:'',ml:''},sourceCheckedAt:{en:null,ml:null},sourceVersions:[]};
   if(existing){
    for(const field of ['title','summary','sourceText','sourceUrls','criteriaUrls','sourceStructure'])for(const lang of ['en','ml'])if(candidate[field]?.[lang]){record[field]??={};record[field][lang]=candidate[field][lang];}
    record.categories=[...new Set([...record.categories,...candidate.categories])];
    for(const lang of ['en','ml'])if(candidate.translation[lang]==='original')record.translation[lang]='original';
    record.aliases=[...new Set([...record.aliases,...candidate.aliases])];
   }
   record.sourceCheckedAt[candidate.originalLanguage]=page.checkedAt;
   record.sourceVersions.push({url:page.finalUrl||page.url,checkedAt:page.checkedAt,contentHash:page.contentHash,language:candidate.originalLanguage});
   records.set(record.id,record);
  }
 }
 if(!records.size)throw new Error('No schemes extracted; last good catalogue is unchanged');
 for(const page of pages.filter(p=>!p.errorCode)){
  let record;
  if(page.action){
   const normalize=text=>String(text).normalize('NFC').replace(/[\u200c\u200d]/g,'').replace(/[^\p{L}\p{N}]/gu,'').toLowerCase();
   const label=normalize(page.action.schemeLabel);
   const matches=[...records.values()].filter(record=>[record.title.en,record.title.ml].filter(Boolean).some(title=>label.startsWith(normalize(title))||label.startsWith(normalize(title.split(/\s+/).slice(0,4).join(' ')))));
   if(matches.length===1)record=matches[0];
   else unmatchedDetails.push({url:page.url,reason:'DETAIL_SCHEME_LINK_NEEDS_REVIEW',label:page.action.schemeLabel});
  }else record=records.get('pension-'+new URL(page.url).searchParams.get('pentypeid'));
  if(!record)continue;
  // The FAQ overview is shared by all pension IDs. Only the selected detail
  // controls are scheme evidence, never the overview table or whole page text.
  const details=page.faqDetails.filter(d=>!page.action||d.kind===page.action.detail);
  for(const detail of details){
   const lang=language(detail.text);
   const evidence={...detail,language:lang,sourceUrl:page.finalUrl||page.url,checkedAt:page.checkedAt,contentHash:page.contentHash};
   if(detail.kind==='criteria'&&!page.action){
    record.criteriaText[lang]=detail.text;
    record.criteriaUrls[lang]=evidence.sourceUrl;
    record.criteriaCheckedAt=page.checkedAt;record.criteriaSourceUrl=page.url;
   }
   if(detail.kind!=='criteria'){
    record.collectedDetails??=[];
    if(!record.collectedDetails.some(d=>d.kind===detail.kind&&d.language===lang&&d.text===detail.text&&JSON.stringify(d.table)===JSON.stringify(detail.table)))record.collectedDetails.push(evidence);
   }
   record.sourceVersions.push({url:evidence.sourceUrl,checkedAt:page.checkedAt,contentHash:page.contentHash,language:lang});
  }
 }
 const documents=await processDocuments(run.documents,directory,classifyLink);
 // A partial refresh of one language must not erase the other official version.
 for(const record of records.values()){
  const old=previous.schemes.find(s=>s.id===record.id);
  for(const lang of ['en','ml']){
   if(!record.title[lang]||!record.summary[lang]||!record.sourceText[lang]){
    const retained=old?.title[lang]&&old?.summary[lang]&&old?.sourceText[lang];
    if(retained){
     for(const field of ['title','summary','sourceText'])record[field][lang]=old[field][lang];
     record.translation[lang]=old.translation[lang];
     if(old.sourceStructure?.[lang]){record.sourceStructure??={};record.sourceStructure[lang]=structuredClone(old.sourceStructure[lang]);}
     if(old.translationMeta?.[lang]){record.translationMeta??={};record.translationMeta[lang]=structuredClone(old.translationMeta[lang]);}
     record.sourceUrls[lang]=old.sourceUrls?.[lang]||old.sourceUrl;
     record.sourceCheckedAt[lang]=old.sourceCheckedAt?.[lang]||old.lastCheckedAt;
     record.aliases=[...new Set([...record.aliases,...old.aliases])];
     record.sourceVersions.push(...(old.sourceVersions||[]).filter(v=>v.language===lang));
    }
    languageGaps.push({url:record.sourceUrls[lang]||record.sourceUrl,schemeId:record.id,language:lang,reason:retained?'SCHEME_LANGUAGE_RETAINED':'SCHEME_LANGUAGE_NOT_COLLECTED',label:record.title[lang]||record.title.en||record.title.ml});
   }
   if(!record.criteriaText[lang]){
    if(old?.criteriaText?.[lang]){
     record.criteriaText[lang]=old.criteriaText[lang];
     if(old.criteriaTranslation?.[lang]){record.criteriaTranslation??={en:record.criteriaText.en?'original':'unavailable',ml:record.criteriaText.ml?'original':'unavailable'};record.criteriaTranslation[lang]=old.criteriaTranslation[lang];}
     if(old.criteriaTranslationMeta?.[lang]){record.criteriaTranslationMeta??={};record.criteriaTranslationMeta[lang]=structuredClone(old.criteriaTranslationMeta[lang]);}
     record.criteriaUrls[lang]=old.criteriaUrls?.[lang]||old.criteriaSourceUrl||old.criteriaUrl||old.sourceUrl;
     record.sourceVersions.push(...(old.sourceVersions||[]).filter(v=>v.language===lang&&new URL(v.url).searchParams.has('pentypeid')));
    }
    languageGaps.push({url:record.criteriaUrls[lang]||record.criteriaUrl,schemeId:record.id,language:lang,reason:record.criteriaText[lang]?'CRITERIA_LANGUAGE_RETAINED':'CRITERIA_LANGUAGE_NOT_COLLECTED',label:record.title[lang]||record.title.en||record.title.ml});
   }
  }
  const freshDetails=new Set((record.collectedDetails||[]).map(d=>d.kind+':'+d.language));
  for(const detail of old?.collectedDetails||[])if(!freshDetails.has(detail.kind+':'+detail.language)){
   record.collectedDetails??=[];record.collectedDetails.push(structuredClone(detail));
   languageGaps.push({url:detail.sourceUrl,schemeId:record.id,language:detail.language,reason:'DETAIL_LANGUAGE_RETAINED',label:detail.label+' · '+detail.kind});
  }
  record.criteriaExcerpt=record.criteriaText.en||record.criteriaText.ml;
  record.sourceVersions=[...new Map(record.sourceVersions.map(v=>[JSON.stringify(v),v])).values()];
 }
 const schemes=[...records.values()].map(record=>({...record,sourceHash:hash(JSON.stringify({title:record.title,sourceText:record.sourceText,criteriaText:record.criteriaText,details:record.collectedDetails?.map(({kind,text,language,table})=>({kind,text,language,...(table?{table}:{})}))||[]}))}));
 for(const old of previous.schemes)if(!records.has(old.id))schemes.push({...old,verification:'changed'});
 const pending=[...languageGaps,...unmatchedDetails,...pages.filter(p=>p.errorCode).map(p=>({url:p.url,reason:p.errorCode})),...documents.filter(p=>p.errorCode).map(p=>({url:p.url,reason:p.errorCode})),...run.skipped.filter(p=>/LIMIT|POSTBACK|REFUSAL_STOP/.test(p.reason))];
 for(const record of records.values())if(!record.criteriaCheckedAt)pending.push({url:record.criteriaUrl,reason:'CRITERIA_NOT_EXTRACTED'});
 const reportPages=[...(run.robots?[{...run.robots,title:'robots.txt',text:run.robots.text,schemeCount:0}]:[]),...pages,...documents].map(page=>({url:page.url,httpStatus:page.httpStatus,checkedAt:page.checkedAt,contentHash:page.contentHash||null,title:page.action?page.action.schemeLabel+' · '+page.action.detail:page.title||page.label||'',excerpt:(page.text||'').slice(0,1800),schemeCount:page.schemeCount||0,linkCount:page.links?.length||0,errorCode:page.errorCode||null}));
 const status=pending.length||run.status==='partial'?'partial':'completed';
 const catalogue={schemaVersion:2,runId:run.runId,generatedAt:run.finishedAt,schemes,sources:[{...SOURCE,status:status==='completed'?'ok':'partial',lastAttemptedAt:run.startedAt,lastCheckedAt:run.finishedAt,message:status==='partial'?'Public pages collected; some language versions, documents or navigation need review. See crawl report.':''}],pendingCount:pending.length,refresh:{mode:'owner-manual',engine:'Playwright Chromium',status,runId:run.runId,startUrl:PENSION_START,startedAt:run.startedAt,finishedAt:run.finishedAt,lastSuccessAt:run.finishedAt,pages:reportPages,skipped:[...run.skipped,...languageGaps],completed:reportPages.length,total:reportPages.length,schemeCount:records.size,errorCode:null}};
 const invalid=validateCatalogue(catalogue);if(invalid)throw new Error(invalid);
 if(Buffer.byteLength(JSON.stringify(catalogue))>950000)throw new Error('Catalogue exceeds publication limit');
 return {catalogue,processed:{runId:run.runId,processedAt:new Date().toISOString(),schemes,pages:pages.map(({htmlFile,...page})=>page),documents,pending}};
}
