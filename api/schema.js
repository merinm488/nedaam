import { SOURCES,sourceFor,sourceOwnsURL } from './source-config.js';
import { hasApplicationRequirementEvidence } from '../web/lib/application.js';
import { validSourceStructure } from '../web/lib/source-content.js';
export const SOURCE_HOSTS = SOURCES.map(source=>new URL(source.url).hostname);
export const CATEGORIES = ['education','seniors','women','disability','employment','agriculture','fisheries','housing','health','transgender'];
export function officialURL(value) {
  try { const u=new URL(value); return u.protocol==='https:' && !u.username && !u.password && (!u.port || u.port==='443') && SOURCE_HOSTS.includes(u.hostname); } catch { return false; }
}
const text=(s,max)=>typeof s==='string' && s.length<=max;
const pair=(v,max)=>v && text(v.en,max) && text(v.ml,max);
const date=s=>s===null || (typeof s==='string'&&Number.isFinite(Date.parse(s)));
const translationMetadata=m=>m&&m.method==='AI-assisted translation'&&m.sourceLanguage==='ml'&&m.version===1&&typeof m.sourceHash==='string'&&/^[a-f0-9]{64}$/.test(m.sourceHash)&&typeof m.outputHash==='string'&&/^[a-f0-9]{64}$/.test(m.outputHash)&&(m.fields===undefined||(Array.isArray(m.fields)&&m.fields.length>0&&m.fields.length<=3&&new Set(m.fields).size===m.fields.length&&m.fields.every(field=>['title','summary','sourceText'].includes(field))));
const tableRow=row=>Array.isArray(row)&&row.length<=30&&row.every(cell=>text(cell,4000));
const validTable=table=>table&&tableRow(table.headers)&&Array.isArray(table.rows)&&table.rows.length<=300&&table.rows.every(tableRow)&&(table.headers.length>0||table.rows.some(row=>row.length>0));
function validRule(r, depth=0) {
  if(r===null) return true;
  if(!r || depth>5) return false;
  if(r.all || r.any) {
    const children=r.all || r.any;
    return !(r.all&&r.any) && Array.isArray(children) && children.length>0 && children.length<=30 && children.every(x=>validRule(x,depth+1));
  }
  return ['age','gender','student','disability','parentDisability','bpl','widow','farmer','fisher','unemployed','urban','homeless','income','resident','caregiver','professionalStudent'].includes(r.field) && ['eq','in','gte','lte','lt','gt'].includes(r.op) && pair(r.label,500) && text(r.evidence,4000) && r.evidence.length>0 && (['string','number','boolean'].includes(typeof r.value) || (Array.isArray(r.value)&&r.value.length<=20));
}
export function validateCatalogue(data) {
  if(!data || data.schemaVersion!==2 || !date(data.generatedAt) || !text(data.runId,120) || !/^[a-zA-Z0-9_-]+$/.test(data.runId)) return 'Invalid catalogue metadata';
  if(!Array.isArray(data.schemes)||data.schemes.length>200||!Array.isArray(data.sources)||data.sources.length<1||data.sources.length>SOURCES.length) return 'Invalid catalogue size';
  const ids=new Set();
  for(const s of data.schemes) {
    if(s?.duplicateOf!==undefined&&(!text(s.duplicateOf,100)||!/^[a-z0-9-]+$/.test(s.duplicateOf)||s.duplicateOf===s.id))return 'Invalid canonical scheme identity';
    if(s?.collectionNote&&!pair(s.collectionNote,2000))return 'Invalid collection note';
    if(s?.additionalSources){
      if(!Array.isArray(s.additionalSources)||s.additionalSources.length>30||s.additionalSources.some(a=>a.additionalSources||a.duplicateOf||a.id===s.id))return 'Invalid additional source';
      const invalid=validateCatalogue({...data,schemes:s.additionalSources});if(invalid)return invalid;
    }
    if(!s || !text(s.id,100)||!/^[a-z0-9-]+$/.test(s.id)||ids.has(s.id)) return 'Invalid or duplicate scheme id';
    ids.add(s.id);
    for(const additional of s.additionalSources||[]){if(ids.has(additional.id))return 'Invalid or duplicate supplementary scheme id';ids.add(additional.id);}
    if(!pair(s.title,600)||!(s.title.en||s.title.ml)||!pair(s.summary,5000)||!pair(s.sourceText,100000)) return 'Invalid source text';
    if(!sourceFor(s.sourceId)||!data.sources.some(source=>source.id===s.sourceId)||!sourceOwnsURL(s.sourceId,s.sourceUrl))return 'Unknown or mismatched scheme source';
    if(!officialURL(s.sourceUrl)||!officialURL(s.applicationUrl)||(s.criteriaUrl && !officialURL(s.criteriaUrl))||!text(s.department,100)||!text(s.sourceId,60)) return 'Invalid scheme source';
    if(!Array.isArray(s.categories)||!s.categories.every(c=>CATEGORIES.includes(c))||!Array.isArray(s.aliases)||s.aliases.length>20||!s.aliases.every(a=>text(a,300))) return 'Invalid tags';
    if(!['state','central','unknown'].includes(s.scope)||!['source_confirmed','changed','unavailable'].includes(s.verification)||typeof s.rulesComplete!=='boolean'||!validRule(s.rules)) return 'Invalid eligibility metadata';
    if(!date(s.lastCheckedAt)||!date(s.lastVerifiedAt)||!date(s.deadline)||!['unknown','open','closed'].includes(s.applicationStatus)||!text(s.sourceHash,128)) return 'Invalid freshness metadata';
    if(s.activity){
      const a=s.activity;
      if(s.sourceId!=='kerala'||!['reported_active','unverified'].includes(a.status)||!a.reviewedAt||!a.reviewUntil||!a.sourceUpdatedAt||![a.reviewedAt,a.reviewUntil,a.sourceUpdatedAt].every(date)||Date.parse(a.reviewUntil)<=Date.parse(a.reviewedAt)||Date.parse(a.reviewUntil)-Date.parse(a.reviewedAt)>90*86400000||!officialURL(a.sourceUrl)||!sourceOwnsURL(s.sourceId,a.sourceUrl)||!text(a.evidence,4000)||a.evidence.length<30||!s.sourceText.en.includes(a.evidence)||!/^[a-f0-9]{64}$/.test(a.contentHash))return 'Invalid scheme activity evidence';
    }
    if(s.deadlinePrecision!==undefined||s.applicationWindowEvidence!==undefined){
      if(s.sourceId!=='kerala'||s.deadlinePrecision!=='day'||!s.deadline||!text(s.applicationWindowEvidence,4000)||s.applicationWindowEvidence.length<30||!s.sourceText.en.includes(s.applicationWindowEvidence))return 'Invalid application window evidence';
    }
    if(s.applicationRequirement!==undefined&&!['required','not_required','unknown'].includes(s.applicationRequirement))return 'Invalid application requirement';
    if(s.applicationRequirementEvidence||['required','not_required'].includes(s.applicationRequirement)){
      const e=s.applicationRequirementEvidence;
      if(!['required','not_required'].includes(s.applicationRequirement)||!hasApplicationRequirementEvidence(s)||!text(e.quote,1500)||!officialURL(e.sourceUrl)||!sourceOwnsURL(s.sourceId,e.sourceUrl)||!e.reviewedAt||!date(e.reviewedAt)||!/^[a-f0-9]{64}$/.test(e.sourceHash))return 'Invalid application requirement evidence';
    }
    if(!Array.isArray(s.documents)||!s.documents.every(x=>pair(x,1000))||!Array.isArray(s.steps)||!s.steps.every(x=>pair(x,2000))) return 'Invalid application details';
    if(!s.translation || !['original','authored','machine','unavailable'].includes(s.translation.en)||!['original','authored','machine','unavailable'].includes(s.translation.ml)) return 'Invalid translation metadata';
    for(const field of ['sourceUrls','criteriaUrls','applicationUrls'])if(s[field]&&(!pair(s[field],1500)||!['en','ml'].every(lang=>!s[field][lang]||officialURL(s[field][lang]))))return 'Invalid localized source URL';
    if(s.sourceCheckedAt&&!['en','ml'].every(lang=>date(s.sourceCheckedAt[lang])))return 'Invalid localized source date';
    for(const field of ['translationMeta','criteriaTranslationMeta'])if(s[field])for(const lang of Object.keys(s[field])){
      const m=s[field][lang];
      if(!['en','ml'].includes(lang)||!translationMetadata(m))return 'Invalid translation provenance';
    }
    if(s.criteriaTranslation&&!['en','ml'].every(lang=>['original','machine','unavailable'].includes(s.criteriaTranslation[lang])))return 'Invalid criteria translation metadata';
    if(s.criteriaText&&!pair(s.criteriaText,20000))return 'Invalid criteria text';
    if(s.sourceStructure&&(typeof s.sourceStructure!=='object'||Array.isArray(s.sourceStructure)||!Object.entries(s.sourceStructure).every(([lang,blocks])=>['en','ml'].includes(lang)&&validSourceStructure(blocks,s.sourceText[lang]))))return 'Invalid source structure';
    if(s.collectedDetails&&(!Array.isArray(s.collectedDetails)||s.collectedDetails.length>30||!s.collectedDetails.every(d=>['amount','criteria','documents'].includes(d.kind)&&text(d.label,1000)&&text(d.text,20000)&&['en','ml'].includes(d.language)&&officialURL(d.sourceUrl)&&date(d.checkedAt)&&text(d.contentHash,128)&&(d.table===undefined||(d.kind==='amount'&&validTable(d.table)))&&(!d.translation||(d.translation==='machine'&&d.language==='en'&&translationMetadata(d.translationMeta))))))return 'Invalid collected details';
    // Unknown automatically discovered records must not assert complete rules.
    if(s.rulesComplete && (!s.rules || s.verification!=='source_confirmed'||!s.lastVerifiedAt)) return 'Rules lack verification';
  }
  const hosts=new Set();
  for(const s of data.sources) {
    if(!sourceFor(s.id)||!sourceOwnsURL(s.id,s.url)||!officialURL(s.url)||!text(s.id,60)||!text(s.name,100)||!['ok','partial','error','blocked','not_checked'].includes(s.status)||!date(s.lastAttemptedAt)||!date(s.lastCheckedAt)||!text(s.message,300)) return 'Invalid source status';
    const host=new URL(s.url).hostname;
    if(hosts.has(host))return 'Duplicate source host';
    hosts.add(host);
  }
  return null;
}
