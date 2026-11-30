import { readFileSync } from 'node:fs';
import { hash } from '../lib/files.mjs';
import { officialURL } from '../../api/schema.js';
import { sourceOwnsURL } from '../../api/source-config.js';
import { sourceBlocks,structureFromBlocks,validSourceStructure } from '../../web/lib/source-content.js';
const caches=['english-translations.json','extended-english-translations.json'].map(name=>JSON.parse(readFileSync(new URL('../../config/'+name,import.meta.url),'utf8')));
export const englishTranslations={...caches[0],schemes:Object.assign({},...caches.map(c=>c.schemes)),criteria:Object.assign({},...caches.map(c=>c.criteria)),details:Object.assign({},...caches.map(c=>c.details))};
const METHOD='AI-assisted translation';
const hasMalayalam=text=>/[\u0d00-\u0d7f]/.test(text||'');
const numbers=text=>JSON.stringify((text.match(/\d+(?:[./]\d+)*%?/g)||[]).sort());
export const detailTranslationKey=d=>hash(JSON.stringify({kind:d.kind,sourceUrl:d.sourceUrl,label:d.label,text:d.text}));
export const schemeTranslationKey=s=>hash(JSON.stringify({sourceUrl:s.sourceUrls?.ml||s.sourceUrl,title:s.title.ml,text:s.sourceText.ml}));
const metadata=(sourceHash,output,version)=>({method:METHOD,sourceLanguage:'ml',sourceHash,outputHash:hash(JSON.stringify(output)),version});
function validateCache(cache){
 if(cache.version!==1||cache.method!==METHOD||cache.sourceLanguage!=='ml'||cache.targetLanguage!=='en')throw new Error('Unsupported translation cache');
 for(const entry of Object.values(cache.schemes)){
  if(!/^[a-f0-9]{64}$/.test(entry.sourceHash))throw new Error('Invalid translation source hash');
  for(const [field,max] of [['title',600],['summary',5000],['text',20000]])if(typeof entry[field]!=='string'||!entry[field].trim()||entry[field].length>max||hasMalayalam(entry[field]))throw new Error('Invalid cached English '+field);
  if(entry.structure&&!validSourceStructure(entry.structure,entry.text))throw new Error('Invalid cached English structure');
 }
 for(const [key,entry] of Object.entries(cache.details||{}))if(!/^[a-f0-9]{64}$/.test(key)||!entry.label||hasMalayalam(entry.label)||typeof entry.text!=='string'||!entry.text.trim()||entry.text.length>20000||hasMalayalam(entry.text))throw new Error('Invalid cached English detail');
 for(const [key,entry] of Object.entries(cache.criteria))if(!/^[a-f0-9]{64}$/.test(key)||typeof entry.text!=='string'||!entry.text.trim()||entry.text.length>20000||hasMalayalam(entry.text))throw new Error('Invalid cached English criteria');
}
for(const cache of caches)validateCache(cache);
for(const field of ['schemes','criteria','details']){
 const keys=caches.flatMap(cache=>Object.keys(cache[field]||{}));
 if(new Set(keys).size!==keys.length)throw new Error('Duplicate translation cache entries: '+field);
}
// Publication must not silently reintroduce Malayalam in the English reader.
// Collection/build may still retain untranslated evidence for offline review.
export function englishReadingGaps(catalogue){
 return catalogue.schemes.flatMap(s=>[s,...s.additionalSources||[]]).flatMap(s=>{
  const fields=['title','summary','sourceText'].filter(field=>!s[field]?.en?.trim()||hasMalayalam(s[field].en));
  return fields.length?[{id:s.id,fields}]:[];
 });
}
// Publication-time text enrichment only. Never fetch, translate personal data, or change source dates/rules.
// Known translations match the exact Malayalam source, not merely a scheme ID. Unseen text stays pending.
export function withEnglishTranslations(catalogue,cache=englishTranslations){
 validateCache(cache);
 const result=structuredClone(catalogue);
 // Supplementary official references need the same language handling as cards.
 for(const s of result.schemes.flatMap(s=>[s,...s.additionalSources||[]])){
  if(!officialURL(s.sourceUrl)||!sourceOwnsURL(s.sourceId,s.sourceUrl))continue;
  const fields=['title','summary','sourceText'];
  const key=schemeTranslationKey(s),entry=cache.schemes[s.id],managed=s.translation.en==='machine'&&s.translationMeta?.en?.method===METHOD;
  const managedFields=managed?(s.translationMeta.en.fields||fields):[];
  const nativeBody=['summary','sourceText'].some(field=>s[field].en&&!managedFields.includes(field));
  if(managed&&(!entry||entry.sourceHash!==key)){
   // A translated description must not erase an independently collected English title.
   for(const field of managedFields)s[field].en='';
   if(managedFields.includes('sourceText')&&s.sourceStructure)delete s.sourceStructure.en;
   s.translation.en=nativeBody?'original':'unavailable';delete s.translationMeta.en;
   if(!nativeBody){if(s.sourceUrls)s.sourceUrls.en='';if(s.sourceCheckedAt)s.sourceCheckedAt.en=null;}
  }
  const missing=fields.filter(field=>!s[field].en||managedFields.includes(field));
  if(entry?.sourceHash===key&&missing.length){
   if(numbers(s.sourceText.ml)!==numbers(entry.text))throw new Error('Cached translation changed numeric source terms: '+s.id);
   const output={};
   for(const field of missing){const cached=field==='sourceText'?'text':field;s[field].en=entry[cached];output[cached]=entry[cached];}
   s.translation.en='machine';
   if(missing.includes('sourceText')){
    s.sourceStructure??={};s.sourceStructure.en=entry.structure?structuredClone(entry.structure):structureFromBlocks(s.sourceText.en,sourceBlocks(s.sourceText.en));
   }
   s.translationMeta??={};s.translationMeta.en={...metadata(key,output,cache.version),...(missing.length<fields.length?{fields:missing}:{})};
   if(!nativeBody){
    const sourceUrl=s.sourceUrls?.ml||s.sourceUrl;
    s.sourceUrls={ml:sourceUrl,...s.sourceUrls,en:sourceUrl};
    const checkedAt=s.sourceCheckedAt?.ml||s.lastCheckedAt;
    s.sourceCheckedAt={ml:checkedAt,...s.sourceCheckedAt,en:checkedAt};
   }
  }
  if(s.collectedDetails){
   // Rebuild managed translations from exact current originals on every build.
   // Native English always wins. A retained translation cannot outlive its source.
   s.collectedDetails=s.collectedDetails.filter(d=>!(d.translation==='machine'&&d.translationMeta?.method===METHOD));
   const originalDetails=[...s.collectedDetails];
   for(const detail of originalDetails.filter(d=>d.language==='ml')){
    if(originalDetails.some(d=>d.kind===detail.kind&&d.language==='en'))continue;
    const detailKey=detailTranslationKey(detail),translated=cache.details?.[detailKey];
    if(!translated)continue;
    if(numbers(detail.text)!==numbers(translated.text))throw new Error('Cached translation changed numeric detail terms: '+s.id);
    const output={label:translated.label,text:translated.text};
    s.collectedDetails.push({...detail,...output,language:'en',translation:'machine',translationMeta:metadata(detailKey,output,cache.version)});
   }
  }
  if(!s.criteriaText?.en&&!s.criteriaText?.ml&&s.criteriaExcerpt){
   const ml=hasMalayalam(s.criteriaExcerpt);s.criteriaText={en:ml?'':s.criteriaExcerpt,ml:ml?s.criteriaExcerpt:''};
  }
  if(s.criteriaText){
   s.criteriaTranslation??={en:s.criteriaText.en?'original':'unavailable',ml:s.criteriaText.ml?'original':'unavailable'};
   const criteriaKey=hash(s.criteriaText.ml),translation=cache.criteria[criteriaKey];
   const managedCriteria=s.criteriaTranslation.en==='machine'&&s.criteriaTranslationMeta?.en?.method===METHOD;
   if(managedCriteria&&(!translation||criteriaKey!==s.criteriaTranslationMeta.en.sourceHash)){
    s.criteriaText.en='';s.criteriaTranslation.en='unavailable';delete s.criteriaTranslationMeta.en;
    if(s.criteriaUrls)s.criteriaUrls.en='';
   }
   if(translation&&(!s.criteriaText.en||managedCriteria)){
    s.criteriaText.en=translation.text;s.criteriaTranslation.en='machine';
    s.criteriaTranslationMeta??={};s.criteriaTranslationMeta.en=metadata(criteriaKey,translation.text,cache.version);
    const sourceUrl=s.criteriaUrls?.ml||s.criteriaSourceUrl||s.criteriaUrl||s.sourceUrl;
    s.criteriaUrls={ml:sourceUrl,...s.criteriaUrls,en:sourceUrl};
   }
  }
 }
 return result;
}
