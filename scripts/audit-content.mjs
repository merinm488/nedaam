// Offline audit of full reading text against an earlier summary-only release.
// Usage: node scripts/audit-content.mjs <before-catalogue> <after-catalogue>
import { readFile } from 'node:fs/promises';
import { cleanText,schemeReading,validSourceStructure } from '../web/lib/source-content.js';
const [beforePath,afterPath]=process.argv.slice(2);
if(!beforePath||!afterPath)throw new Error('Pass the before and after catalogue paths');
const before=JSON.parse(await readFile(beforePath,'utf8')),after=JSON.parse(await readFile(afterPath,'utf8'));
const schemes=after.schemes.map(s=>{
 const old=before.schemes.find(item=>item.id===s.id);if(!old)throw new Error('Not present in baseline: '+s.id);
 const languages={};
 for(const lang of ['en','ml']){
  if(s.sourceText[lang]!==old.sourceText[lang])throw new Error('Source text changed; review separately: '+s.id+' '+lang);
  const visible=cleanText([old.summary[lang],old.criteriaText?.[lang],...(old.collectedDetails||[]).filter(d=>d.language===lang).map(d=>d.text),...old.documents.map(d=>d[lang])].filter(Boolean).join(' '));
  const reading=schemeReading(s,lang),missing=reading.blocks.filter(b=>b.kind!=='heading'&&!visible.includes(cleanText(b.text)));
  if(cleanText(reading.blocks.map(b=>b.text).join(' '))!==cleanText(s.sourceText[lang]))throw new Error('Incomplete new detail reading: '+s.id+' '+lang);
  if(s.sourceStructure?.[lang]&&!validSourceStructure(s.sourceStructure[lang],s.sourceText[lang]))throw new Error('Invalid formatting');
  languages[lang]={native:s.translation[lang]==='original',totalBlocks:reading.blocks.length,incompleteBodyBlocksBefore:missing.length,headings:reading.blocks.filter(b=>b.kind==='heading').map(b=>b.text),missingExamples:missing.slice(0,2).map(b=>b.text)};
 }
 return {id:s.id,title:s.title.en,sourceUrl:s.sourceUrls.en||s.sourceUrl,languages,removedInferredCriteria:!!(old.criteriaText?.en||old.criteriaText?.ml)&&!(s.criteriaText?.en||s.criteriaText?.ml)};
});
const affected=schemes.filter(s=>Object.values(s.languages).some(l=>l.incompleteBodyBlocksBefore));
const nativeAffected=schemes.filter(s=>Object.values(s.languages).some(l=>l.native&&l.incompleteBodyBlocksBefore));
console.log(JSON.stringify({beforeRun:before.runId,afterRun:after.runId,schemeCount:schemes.length,affectedCount:affected.length,nativeAffectedCount:nativeAffected.length,removedInferredCriteriaCount:schemes.filter(s=>s.removedInferredCriteria).length,schemes},null,2));
