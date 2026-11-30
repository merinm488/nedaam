// Offline verification against the saved evidence, independent of UI selection.
// Usage: node scripts/audit-content-corrections.mjs [candidate] [previous]
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseDocument } from 'htmlparser2';
import { selectAll,selectOne } from 'css-select';
import { textContent } from 'domutils';
import { hash } from './lib/files.mjs';
import { englishReadingGaps,schemeTranslationKey,withEnglishTranslations } from './process/translations.mjs';
import { sourceBlocks,schemeReading,cleanText } from '../web/lib/source-content.js';
const read=async path=>JSON.parse(await readFile(path,'utf8'));
const candidate=await read(process.argv[2]||'artifacts/deploy/api/catalogue.json');
const previous=withEnglishTranslations(await read(process.argv[3]||'artifacts/pension/previous-catalogue.json'),await read('config/english-translations.json'));
const records=c=>c.schemes.flatMap(s=>[s,...s.additionalSources||[]]);
assert.deepEqual(englishReadingGaps(candidate),[]);
assert.deepEqual(records(candidate).map(s=>s.id),records(previous).map(s=>s.id),'stable identities, including supplementary sources');
const translated=[];
const numbers=text=>(text.match(/\d+(?:[./]\d+)*%?/g)||[]).sort();
for(const old of records(previous)){
 const s=records(candidate).find(s=>s.id===old.id);
 for(const field of ['sourceHash','sourceVersions','lastCheckedAt','lastVerifiedAt','criteriaText','rules','rulesComplete','verification','applicationStatus','applicationRequirement','applicationRequirementEvidence','deadline','documents','steps'])assert.deepEqual(s[field],old[field],s.id+' unchanged '+field);
 for(const field of ['title','summary','sourceText'])assert.equal(s[field].ml,old[field].ml,s.id+' unchanged original Malayalam');
 assert.deepEqual(s.sourceStructure?.ml,old.sourceStructure?.ml);
 if(old.sourceText.en)assert.equal(s.sourceText.en,old.sourceText.en,s.id+' retained English');
 else{
  assert.equal(s.translationMeta.en.sourceHash,schemeTranslationKey(old));
  const original=sourceBlocks(old.sourceText.ml,old.sourceStructure.ml),english=sourceBlocks(s.sourceText.en,s.sourceStructure.en);
  assert.equal(english.length,original.length,s.id+' every original block translated');
  for(let i=0;i<original.length;i++){
   assert.equal(english[i].kind,original[i].kind,s.id+' preserved structure');
   assert.deepEqual(numbers(english[i].text),numbers(original[i].text),s.id+' numeric terms in block '+i);
  }
  translated.push(s.id);
 }
}
function rawText(node){
 if(node.type==='text')return node.data;
 if(/^(?:script|style|noscript|iframe)$/.test(node.name||''))return '';
 const text=(node.children||[]).map(rawText).join('');
 return /^(?:p|div|section|article|ul|ol|li|table|thead|tbody|tr|td|th|details|summary|h[1-6]|br)$/.test(node.name||'')?' '+text+' ':text;
}
const portals=[];
for(const sourceId of ['suneethi','fims']){
 const pointer=await read('artifacts/'+sourceId+'/latest-crawl.json'),run=await read(pointer.directory+'/crawl.json');
 let panels=0;
 for(const page of run.pages){
  if(page.errorCode||(!page.action&&sourceId==='fims')||page.url.endsWith('index.php'))continue;
  const html=await readFile(pointer.directory+'/'+page.htmlFile,'utf8');assert.equal(hash(html),page.contentHash);
  const tree=parseDocument(html);
  if(sourceId==='suneethi'){
   for(const item of selectAll('#accordionExample > .accordion-item',tree)){
    const title=cleanText(textContent(selectOne('.accordion-header',item))),body=selectOne('.accordion-collapse',item);
    const scheme=candidate.schemes.find(s=>s.id==='suneethi-'+hash(title).slice(0,24));assert.ok(scheme);
    assert.equal(new URL(scheme.sourceUrl).hash,'#'+body.attribs.id);
    const version=scheme.sourceVersions.find(v=>v.part==='detail');
    assert.equal(cleanText(scheme.sourceText.ml.slice(version.start,version.end)),cleanText(rawText(body)),'entire panel, including hidden content');
    panels++;
   }
  }else{
   const fields=selectAll('#mainContant .panel-info > table > tbody > tr, #mainContant .panel-info > table > tr',tree).map(row=>selectAll(':scope > td',row));
   const value=label=>cleanText(rawText(fields.find(c=>cleanText(textContent(c[0]))===label)?.[1]));
   const s=candidate.schemes.find(s=>s.id==='fims-'+page.action.code);
   assert.equal(s.title.en,value('Name Of Service'),'requested service matches returned identity');
   const description=value('Description');assert.ok(description);
   assert.equal(cleanText(s.summary.en),description,'card uses the actual complete Description');
   const blocks=schemeReading(s,'en').blocks,index=blocks.findIndex(b=>b.kind==='heading'&&b.text==='Description');
   assert.ok(index>=0);assert.equal(cleanText(blocks[index+1].text),description);
   assert.equal(blocks.filter(b=>cleanText(b.text)===description).length,1,'no duplicate offer/description');
   assert.doesNotMatch(blocks.map(b=>b.text).join('\n'),/\.{3,}|…/,'no clipped listing teaser in details');
   panels++;
  }
 }
 assert.equal(panels,candidate.schemes.filter(s=>s.sourceId===sourceId).length,'every scheme remains separately represented');
 portals.push({sourceId,verifiedDetails:panels});
}
console.log(JSON.stringify({schemes:candidate.schemes.length,allOriginalEvidencePreserved:true,englishReadingGaps:0,newFullTranslations:translated.length,translated,portals},null,2));
