import test from 'node:test';
import assert from 'node:assert/strict';
import { extractPage } from '../scripts/crawler/kerala.mjs';
import { extractPage as extractLsg } from '../scripts/crawler/lsg.mjs';
import { sourceBlocks,schemeReading,validSourceStructure,headedText,cleanText } from '../web/lib/source-content.js';
import { validateCatalogue } from '../api/schema.js';
import { sampleCatalogue } from './pension-fixtures.js';
const url='https://kerala.gov.in/articledetail/MTIzLjQ1/0?lan=en';
const article=body=>`<div class="post-details"><h2 class="post-title">Synthetic test article</h2><div class="detail-inner">${body}<p><span class="text-primary">Last updated: 2026-11-20 10:00:00</span></p><div class="share-list">Share noise</div></div></div>`;
const blocks=page=>sourceBlocks(page.text,page.sourceStructure);
function assertComplete(page){assert.ok(validSourceStructure(page.sourceStructure,page.text));assert.equal(cleanText(blocks(page).map(b=>b.text).join(' ')),cleanText(page.text));}
test('complete articles preserve standalone bold/HTML headings without inventing eligibility from prose',()=>{
 const page=extractPage(article('<p>First description.</p><p>Second description. Only test beneficiaries receive test support.</p><p><strong>Key Approaches of the Initiative</strong></p><p>All the later approaches.</p><h4>Key Services for Survivors</h4><p>All later services.</p><p><b>Implementation in Phases</b></p><p>Selected pilot locations only.</p>'),url);
 assertComplete(page);
 assert.deepEqual(blocks(page).filter(b=>b.kind==='heading').map(b=>b.text),['Key Approaches of the Initiative','Key Services for Survivors','Implementation in Phases']);
 assert.equal(headedText(blocks(page),'criteria'),'');
 assert.doesNotMatch(page.text,/noise|Last updated/);
 assert.equal(blocks(page).at(-1).text,'Selected pilot locations only.');
});
test('only actual eligibility/checklist headings collect criteria; the next source heading ends the section',()=>{
 const page=extractPage(article('<p>Eligibility</p><p>This plain word does not establish a section.</p><p><strong>Eligibility criteria:</strong></p><ul><li>First condition.</li><li>Second condition.</li></ul><p><b>Key Services</b></p><p>Service description is not a condition.</p><h6>Documents required</h6><p>Test document.</p><h3>Other information</h3><p>Closing information.</p>'),url);
 assertComplete(page);
 assert.equal(headedText(blocks(page),'criteria'),'First condition.\nSecond condition.');
 assert.equal(headedText(blocks(page),'documents'),'Test document.');
 const ml=extractPage(article('<p><strong>അർഹതാ മാനദണ്ഡങ്ങൾ</strong></p><p>പരിശോധനാ നിബന്ധന.</p><p><strong>മറ്റു വിവരങ്ങൾ</strong></p><p>മറ്റു വാചകം.</p>'),url);
 assert.equal(headedText(blocks(ml),'criteria'),'പരിശോധനാ നിബന്ധന.');assertComplete(ml);
});
test('nested paragraphs, repeated items, unwrapped text and line breaks survive once in source order',()=>{
 const page=extractPage(article('Unwrapped introduction.<div><p>Before <strong>inline emphasis</strong> after.</p><ul><li>Repeated item.</li><li><p>Repeated item.</p><ul><li>Nested item.</li></ul>End of parent.</li></ul></div><p><strong>North: 123<br>South: 456</strong></p>Unwrapped ending.'),url);
 assertComplete(page);
 assert.equal(blocks(page).filter(b=>b.text==='Repeated item.').length,2);
 assert.equal(blocks(page).filter(b=>b.kind==='heading').length,0,'bold contact lists and inline emphasis are not section headings');
 assert.ok(blocks(page).some(b=>b.text==='South: 456'));assert.equal(blocks(page).at(-1).text,'Unwrapped ending.');
});
test('LSG detail formatting preserves all paragraphs and explicit headings too',()=>{
 const page=extractLsg('<h1>Test</h1><article><div class="field--name-body"><p>'+('Long description. '.repeat(90))+'</p><p><strong>Official heading</strong></p><p>Final paragraph.</p></div></article>','https://lsgkerala.gov.in/en/schemes/life');
 assertComplete(page);assert.ok(page.text.length>900);assert.equal(blocks(page).at(-1).text,'Final paragraph.');assert.equal(blocks(page).at(-2).kind,'heading');
});
test('detail reading uses complete selected-language text, leaving card summaries unchanged',()=>{
 const s={summary:{en:'Short card summary.',ml:''},sourceText:{en:'First full paragraph.\n\nLast full paragraph.',ml:'മലയാളം വാചകം.'}};
 assert.deepEqual(schemeReading(s,'en').blocks.map(b=>b.text),['First full paragraph.','Last full paragraph.']);assert.equal(s.summary.en,'Short card summary.');
 assert.equal(schemeReading(s,'ml').language,'ml');
 s.sourceText.en='';assert.equal(schemeReading(s,'en').language,'ml','complete original beats a short translated card summary');
 s.sourceText.ml='';assert.equal(schemeReading(s,'en').blocks[0].text,'Short card summary.');
 s.summary.en='';assert.deepEqual(schemeReading(s,'en').blocks,[]);
});
test('invalid or stale formatting cannot hide text or inject markup, and fails publication validation',()=>{
 const s={summary:{en:'Short',ml:''},sourceText:{en:'Beginning. Important ending.',ml:''},sourceStructure:{en:[{kind:'p',start:0,end:10}]}};
 assert.equal(validSourceStructure(s.sourceStructure.en,s.sourceText.en),false);
 assert.equal(schemeReading(s,'en').blocks[0].text,s.sourceText.en);
 const c=sampleCatalogue(),scheme=c.schemes[0];scheme.sourceStructure.ml=[{kind:'p',start:0,end:1}];assert.equal(validateCatalogue(c),'Invalid source structure');
 for(const structure of [[{kind:'script',start:0,end:3}],[{kind:'p',start:-1,end:3}],[{kind:'p',start:0,end:2},{kind:'p',start:1,end:3}],[{kind:'p',start:0,end:4}]])assert.equal(validSourceStructure(structure,'abc'),false);
});
