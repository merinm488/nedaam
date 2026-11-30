// Independent raw-DOM completeness audit for the two public service portals.
// Usage: node scripts/audit-portals.mjs [prepared-catalogue] [previous-published-catalogue]
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseDocument } from 'htmlparser2';
import { selectAll,selectOne } from 'css-select';
import { removeElement } from 'domutils';
import { hash } from './lib/files.mjs';
import { cleanText,sourceBlocks,validSourceStructure } from '../web/lib/source-content.js';
const read=async path=>JSON.parse(await readFile(path,'utf8'));
const candidate=await read(process.argv[2]||'artifacts/deploy/api/catalogue.json');
const before=await read(process.argv[3]||'artifacts/before-suneethi-fims-published-catalogue.json');
for(const old of before.schemes)assert.deepEqual(candidate.schemes.find(s=>s.id===old.id),old,'Existing record unchanged: '+old.id);
const identities=(await read('config/suneethi-scheme-links.json')).links;
function rawText(node){
 if(node.type==='text')return node.data;
 if(/^(?:script|style|noscript|iframe)$/.test(node.name||''))return '';
 const text=(node.children||[]).map(rawText).join('');
 return /^(?:p|div|section|article|ul|ol|li|table|thead|tbody|tr|td|th|h[1-6]|br)$/.test(node.name||'')?' '+text+' ':text;
}
const report=[];
for(const sourceId of ['suneethi','fims']){
 const pointer=await read('artifacts/'+sourceId+'/latest-crawl.json'),run=await read(pointer.directory+'/crawl.json');
 const original=new Map();
 for(const page of run.pages){
  if(page.errorCode)continue;
  const html=await readFile(pointer.directory+'/'+page.htmlFile,'utf8');assert.equal(hash(html),page.contentHash);
  const tree=parseDocument(html);
  if(sourceId==='suneethi'&&page.url.endsWith('index.php')){
   for(const item of selectAll('#services .services__content ol > li',tree)){
    const text=cleanText(rawText(item)),identity=identities.find(l=>l.introHash===hash(text));assert.ok(identity,'Reviewed home identity');
    original.set('suneethi-'+identity.titleHash.slice(0,24)+':intro',text);
   }
  }else if(sourceId==='suneethi'){
   for(const item of selectAll('#accordionExample > .accordion-item',tree)){
    const title=cleanText(rawText(selectOne('.accordion-header',item)));
    original.set('suneethi-'+hash(title).slice(0,24)+':detail',cleanText(rawText(selectOne('.accordion-collapse',item))));
   }
  }else if(!page.action){
   for(const card of selectAll('#schemedetails .scheme-card',tree)){
    const code=selectOne('input[name="scheme_code"]',card).attribs.value,content=selectOne('.scheme-content',card);
    removeElement(selectOne('.scheme-expansion',content));original.set('fims-'+code+':intro',cleanText(rawText(content)));
   }
  }else original.set('fims-'+page.action.code+':detail',cleanText(rawText(selectOne('#mainContant .panel-info > table',tree))));
 }
 const schemes=candidate.schemes.filter(s=>s.sourceId===sourceId);
 assert.equal(original.size,schemes.length*2,'Every public entry and detail is represented');
 for(const scheme of schemes){
  for(const version of scheme.sourceVersions){
   const text=scheme.sourceText[version.language].slice(version.start,version.end);
   assert.equal(cleanText(text),original.get(scheme.id+':'+version.part),scheme.id+' complete '+version.part);
  }
  const lang=scheme.originalLanguage;assert.ok(validSourceStructure(scheme.sourceStructure[lang],scheme.sourceText[lang]));
  report.push({id:scheme.id,title:scheme.title[lang],sourceUrl:scheme.sourceUrl,language:lang,characters:scheme.sourceText[lang].length,headings:sourceBlocks(scheme.sourceText[lang],scheme.sourceStructure[lang]).filter(b=>b.kind==='heading').map(b=>b.text)});
 }
}
const survivor=candidate.schemes.find(s=>s.id==='kerala-speak-up-to-stand-up');
for(const heading of ['Key Approaches of the Initiative','Key Services for Survivors'])assert.ok(sourceBlocks(survivor.sourceText.en,survivor.sourceStructure.en).some(b=>b.kind==='heading'&&b.text===heading));
console.log(JSON.stringify({existingRecordsUnchanged:before.schemes.length,completeNewRecords:report.length,total:candidate.schemes.length,schemes:report},null,2));
