import test from 'node:test';
import assert from 'node:assert/strict';
import { extractPage as fimsPage,detailURL } from '../scripts/crawler/fims.mjs';
import { extractPage as suneethiPage,criteriaURL } from '../scripts/crawler/suneethi.mjs';
import { articleBlocks } from '../scripts/crawler/article.mjs';
import { parseDocument } from 'htmlparser2';
import { structureFromBlocks,sourceBlocks,schemeReading } from '../web/lib/source-content.js';
import { withEnglishTranslations,schemeTranslationKey,englishTranslations,englishReadingGaps } from '../scripts/process/translations.mjs';
import { sampleCatalogue } from './pension-fixtures.js';

const title='Synthetic public service',description='The complete official description contains important final conditions.';
function readingFixture(teaser=description){
 const blocks=[{kind:'p',text:teaser},{kind:'heading',text:'Name Of Service'},{kind:'p',text:title},{kind:'heading',text:'Description'},{kind:'p',text:description},{kind:'heading',text:'Service Eligibility'},{kind:'heading',text:'How To Avail'},{kind:'heading',text:'Whom To Contact'}];
 const text=blocks.map(b=>b.text).join('\n');
 return {sourceId:'fims',sourceText:{en:text,ml:''},summary:{en:'Short card teaser...',ml:''},sourceStructure:{en:structureFromBlocks(text,blocks)},sourceVersions:[{part:'intro',language:'en',start:0,end:teaser.length},{part:'detail',language:'en',start:teaser.length+1,end:text.length}]};
}
test('FIMS reading uses the full Description once, not the duplicate or clipped listing teaser',()=>{
 for(const teaser of [description,'The complete official descr...','The complete official descr…']){
  const s=readingFixture(teaser),before=structuredClone(s),reading=schemeReading(s,'en');
  assert.equal(reading.blocks.filter(b=>b.text===description).length,1);
  assert.deepEqual(reading.blocks.map(b=>b.text),['Name Of Service',title,'Description',description]);
  assert.deepEqual(s,before,'raw text and evidence offsets remain untouched');
 }
});
test('unique introductory information and unmatched ellipses are not silently discarded',()=>{
 for(const teaser of ['Additional source-only information.','An unrelated teaser...'])assert.equal(schemeReading(readingFixture(teaser),'en').blocks[0].text,teaser);
 const s=readingFixture();s.sourceVersions[1].end--;
 assert.equal(schemeReading(s,'en').blocks.filter(b=>b.text===description).length,2,'bad offsets cannot remove source text');
 s.sourceId='other';assert.equal(schemeReading(s,'en').blocks.at(-1).text,'Whom To Contact','portal-specific empty fields do not remove document headings elsewhere');
});
test('nested Description headings and long endings survive reading',()=>{
 const s=readingFixture(),extra=[{kind:'heading',text:'Description'},{kind:'heading',text:'Official subsection'},{kind:'p',text:'Long complete description. '.repeat(150).trim()},{kind:'p',text:'Important final exception.'}];
 s.sourceText.en=extra.map(b=>b.text).join('\n');s.sourceStructure.en=structureFromBlocks(s.sourceText.en,extra);s.sourceVersions=[];
 assert.deepEqual(schemeReading(s,'en').blocks,extra);
});
test('the actual FIMS Description field is distinct from names and other fields, with returned identity verified',()=>{
 const field=(label,body)=>`<tr><td>${label}</td><td>${body}</td></tr>`;
 const html='<div id="mainContant"><div class="panel-info"><table>'+field('Name Of Service',title)+field('Description','<p>'+description+'</p><h4>Additional detail</h4><p>Final source paragraph.</p>')+field('Scheme','A scheme name is not the description.')+'</table></div></div>';
 const action={type:'fims-scheme-detail',title,code:'2111'},s=fimsPage(html,detailURL,action).schemes[0];
 assert.equal(s.description,description+'\nAdditional detail\nFinal source paragraph.');
 assert.equal(fimsPage(html,detailURL,{...action,title:'Another service'}).schemes.length,0);
});
test('every Suneethi panel is separate even when hidden; nested tabs and details stay with their parent scheme',()=>{
 const panel=(i,body)=>`<div class="accordion-item"><h2 class="accordion-header"><button aria-expanded="${i===1}" data-bs-target="#panel${i}">Test scheme ${i}</button></h2><div id="panel${i}" class="accordion-collapse collapse ${i===1?'show':''}" ${i===1?'':'hidden style="display:none"'}><div class="accordion-body">${body}</div></div></div>`;
 const html='<div id="accordionExample">'+Array.from({length:31},(_,j)=>panel(j+1,`<p>Description ${j+1}.</p><div role="tabpanel" hidden><p>Hidden conditions ${j+1}.</p></div><details><summary>Documents</summary><p>Last document ${j+1}.</p></details>`)).join('')+'</div>';
 const schemes=suneethiPage(html,criteriaURL+'#panel16').schemes;
 assert.equal(schemes.length,31);assert.equal(new Set(schemes.map(s=>s.id)).size,31);
 for(let i=0;i<31;i++){
  assert.equal(schemes[i].sourceUrl,criteriaURL+'#panel'+(i+1));
  assert.deepEqual(sourceBlocks(schemes[i].text,schemes[i].sourceStructure).map(b=>b.text),[`Description ${i+1}.`,`Hidden conditions ${i+1}.`,'Documents',`Last document ${i+1}.`]);
 }
});
test('native details/summary and hidden panels preserve boundaries without clicking or executing scripts',()=>{
 const blocks=articleBlocks(parseDocument('<details><summary>Section title</summary><p>Initially hidden content.</p></details><div hidden>Last hidden text.</div><script>untrusted()</script>'));
 assert.deepEqual(blocks,[{kind:'heading',text:'Section title'},{kind:'p',text:'Initially hidden content.'},{kind:'p',text:'Last hidden text.'}]);
});
test('supplementary references receive exact-source-bound translations, including stale-source invalidation',()=>{
 const c=sampleCatalogue(),s=structuredClone(c.schemes[0]);s.id='supplementary-test';c.schemes[1].additionalSources=[s];
 const cache=structuredClone(englishTranslations);cache.schemes[s.id]={...cache.schemes[c.schemes[0].id],sourceHash:schemeTranslationKey(s)};
 const result=withEnglishTranslations(c,cache),translated=result.schemes[1].additionalSources[0];
 assert.ok(translated.sourceText.en);assert.doesNotMatch(translated.sourceText.en,/[\u0d00-\u0d7f]/);assert.equal(s.sourceText.en,'');
 assert.deepEqual(withEnglishTranslations(result,cache),result);
 translated.sourceText.ml+=' Changed source';
 assert.equal(withEnglishTranslations(result,cache).schemes[1].additionalSources[0].sourceText.en,'');
});
test('publication language checks include mixed-language fields and supplementary records',()=>{
 const c=withEnglishTranslations(sampleCatalogue());assert.deepEqual(englishReadingGaps(c),[]);
 c.schemes[0].additionalSources=[{id:'extra',title:{en:'English title'},summary:{en:'Mixed മലയാളം'},sourceText:{en:''}}];
 assert.deepEqual(englishReadingGaps(c),[{id:'extra',fields:['summary','sourceText']}]);
});
test('prepared English coverage includes all Suneethi panels and the three department language gaps',()=>{
 assert.equal(Object.keys(englishTranslations.schemes).filter(id=>id.startsWith('suneethi-')).length,31);
 for(const id of ['agriculture-base-price','agriculture-small-marginal-farmers-pension','sha-sruthitharangam'])assert.ok(englishTranslations.schemes[id]);
 for(const [id,s] of Object.entries(englishTranslations.schemes).filter(([id])=>id.startsWith('suneethi-'))){
  assert.ok(s.text.length>s.summary.length,id+' full detail, not only a translated summary');
  assert.ok(s.structure.length>1);assert.doesNotMatch(s.title+s.text,/[\u0d00-\u0d7f]/);
 }
});
