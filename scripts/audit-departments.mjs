// Independent, read-only raw-DOM audit. Does not reuse the article extractor.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {parseDocument} from 'htmlparser2';
import {selectOne,selectAll} from 'css-select';
import {removeElement,textContent} from 'domutils';
import {isDeepStrictEqual} from 'node:util';
import {hash} from './lib/files.mjs';
import {cleanText,validSourceStructure} from '../web/lib/source-content.js';
const read=async path=>JSON.parse(await readFile(path,'utf8'));
const catalogue=await read(process.argv[2]||'artifacts/pension/catalogue.json'),before=await read(process.argv[3]||'artifacts/before-departments-catalogue.json'),reviews=await read('config/department-scheme-reviews.json');
const records=catalogue.schemes.flatMap(s=>[s,...s.additionalSources||[]]),sources=new Map(),report=[];
function rawText(node){
 if(node.type==='text')return node.data;
 if(node.name==='br')return ' ';
 const value=(node.children||[]).map(rawText).join('');
 return /^(?:p|div|section|article|ul|ol|li|table|thead|tbody|tfoot|tr|td|th|h[1-6])$/.test(node.name||'')?' '+value+' ':value;
}
for(const sourceId of [...new Set(reviews.schemes.map(s=>s.sourceId))]){
 const pointer=await read('artifacts/'+sourceId+'/latest-crawl.json');sources.set(sourceId,{directory:pointer.directory,run:await read(pointer.directory+'/crawl.json')});
}
for(const review of reviews.schemes){
 const record=records.find(s=>s.id===review.id);assert.ok(record,'Missing reviewed record '+review.id);
 const {directory,run}=sources.get(review.sourceId),expected={en:[],ml:[]};
 for(const part of review.parts){
  const page=run.pages.find(p=>p.url===part.url&&!p.errorCode);assert.ok(page,part.url);
  const html=await readFile(directory+'/'+page.htmlFile,'utf8');assert.equal(hash(html),page.contentHash);
  let tree=parseDocument(html,{decodeEntities:true});
  if(review.sourceId==='sha'&&new URL(part.url).searchParams.has('rest_route')){
   const data=JSON.parse(textContent(selectOne('pre',tree)));assert.equal(data.status,'publish');assert.equal(data.content.protected,false);
   tree=parseDocument('<div class="entry-content">'+data.content.rendered+'</div>',{decodeEntities:true});
  }
  for(const node of selectAll('script,style,noscript,iframe,nav,header,footer,form,.breadcrumb,.breadcrumbs,.sharedaddy,.post-navigation,.entry-meta,.wp-block-search',tree))removeElement(node);
  const selectors={agriculture:'.entry-content',stdd:'#sp-component',kboc:'.whitebg2 .container',lc:'.region-content',sha:'.entry-content'};
  const nodes=selectAll(part.selector||selectors[review.sourceId],tree);assert.equal(nodes.length,1,'Unique raw source root '+part.url);
  let original=cleanText(rawText(nodes[0]));
  if(part.start){const index=original.indexOf(cleanText(part.start));assert.ok(index>=0);original=original.slice(index);}
  if(part.end){const index=original.indexOf(cleanText(part.end));assert.ok(index>=0);original=original.slice(0,index);}
  expected[part.language].push(original.trim());
 }
 for(const language of ['en','ml']){
  assert.equal(cleanText(record.sourceText[language]),cleanText(expected[language].join(' ')),review.id+' complete raw '+language);
  if(record.sourceText[language])assert.ok(validSourceStructure(record.sourceStructure[language],record.sourceText[language]),review.id+' structure');
 }
 report.push({id:review.id,canonicalId:review.duplicateOf||review.id,sourceId:review.sourceId,parts:review.parts.length,characters:record.sourceText.en.length+record.sourceText.ml.length});
}
for(const old of before.schemes){const current=structuredClone(catalogue.schemes.find(s=>s.id===old.id));assert.ok(current,old.id);delete current.additionalSources;assert.ok(isDeepStrictEqual(current,old),old.id+' original record preserved');}
assert.equal(new Set(catalogue.schemes.map(s=>s.id)).size,catalogue.schemes.length);
for(const review of reviews.schemes.filter(s=>s.duplicateOf)){assert.ok(!catalogue.schemes.some(s=>s.id===review.id));assert.ok(catalogue.schemes.find(s=>s.id===review.duplicateOf)?.additionalSources.some(s=>s.id===review.id));}
const result={auditedAt:new Date().toISOString(),schemes:catalogue.schemes.length,previousRecordsPreserved:before.schemes.length,reviewedRecords:report.length,supplementaryRecords:report.filter(s=>s.id!==s.canonicalId).length,coverage:[...sources.entries()].map(([sourceId,{run}])=>({sourceId,status:run.status,htmlAttempts:run.pages.length,htmlCollected:run.pages.filter(p=>!p.errorCode).length,pdfAttempts:run.documents.length,pdfCollected:run.documents.filter(p=>!p.errorCode).length,omissions:run.skipped.length})),records:report};
await writeFile('artifacts/department-content-audit.json',JSON.stringify(result,null,2)+'\n');console.log('Independent raw-DOM audit passed:',result.reviewedRecords,'reviewed records;',result.previousRecordsPreserved,'original records unchanged;',result.supplementaryRecords,'duplicate references consolidated.');
