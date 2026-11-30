import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {departmentAdapter} from '../scripts/crawler/departments.mjs';
import {DEPARTMENT_SOURCES} from '../api/source-config.js';
import {processDepartmentRun,reviewedReading} from '../scripts/process/departments.mjs';
import {deduplicateSchemes,priorSourceSchemes} from '../scripts/process/deduplicate.mjs';
import {hash} from '../scripts/lib/files.mjs';
import {sourceBlocks,headedText,validSourceStructure} from '../web/lib/source-content.js';
import {robotsPolicyText} from '../scripts/crawler/browser.mjs';
const html='<nav>Navigation noise</nav><h1>Test benefit</h1><div class="entry-content"><p>Unheaded information for test beneficiaries.</p><h3>Key Approaches of the Initiative</h3><p>First approach.</p><h4>Key Services for Survivors</h4><p>Complete later services.</p><h3>Documents required</h3><ul><li>Test document.</li></ul><p>Last full paragraph.</p></div><footer>Footer noise</footer>';
test('seven department adapters are same-host read-only and exclude unsafe/interactive URLs',()=>{
 for(const source of DEPARTMENT_SOURCES){const a=departmentAdapter(source.id);assert.equal(a.classifyLink(source.url).kind,'html');for(const u of ['https://example.org/','javascript:alert(1)',new URL('/login',source.url).href,new URL('/?password=secret',source.url).href,new URL('/%2fadmin',source.url).href])assert.equal(a.classifyLink(u).kind,undefined);assert.equal(a.browserRequestAllowed(source.url,'POST','document',true),false);assert.equal(a.browserRequestAllowed(source.url,'GET','xhr',false),false);}
 const a=departmentAdapter('sha');for(const url of ['index.php?rest_route=/wp/v2/pages/110','index.php?rest_route=/wp/v2/pages&per_page=100&_fields=id,status,link,title,content.protected&page=1'])assert.equal(a.classifyLink(url).kind,'html');for(const url of ['index.php?rest_route=/wp/v2/users','index.php?rest_route=/wp/v2/pages/110&context=edit','index.php?rest_route=/wp/v2/pages&per_page=100&page=1&status=private'])assert.equal(a.classifyLink(url).kind,undefined);
});
test('complete department content preserves official headings and never infers criteria from prose',()=>{
 const a=departmentAdapter('agriculture'),p=a.extractPage(html,'https://keralaagriculture.gov.in/test/'),blocks=sourceBlocks(p.text,p.sourceStructure);
 assert.ok(validSourceStructure(p.sourceStructure,p.text));assert.equal(blocks.at(-1).text,'Last full paragraph.');assert.equal(headedText(blocks,'criteria'),'');assert.match(headedText(blocks,'documents'),/Test document/);assert.doesNotMatch(p.text,/Navigation noise|Footer noise/);assert.deepEqual(blocks.filter(b=>b.kind==='heading').map(b=>b.text),['Key Approaches of the Initiative','Key Services for Survivors','Documents required']);
});
test('long departmental descriptions remain complete instead of falling back to a short summary',()=>{
 const body='Full official paragraph. '.repeat(1500),a=departmentAdapter('agriculture');
 const page=a.extractPage('<h1>Long description</h1><div class="entry-content"><p>'+body+'</p><h3>Final official heading</h3><p>Closing paragraph.</p></div>','https://keralaagriculture.gov.in/long/');
 assert.ok(page.text.length>20000);assert.equal(page.truncated,false);assert.ok(page.text.endsWith('Closing paragraph.'));assert.ok(validSourceStructure(page.sourceStructure,page.text));
});
test('official SHA JSON pages require a public matching identity and contain full original HTML',()=>{
 const a=departmentAdapter('sha'),url='https://sha.kerala.gov.in/index.php?rest_route=/wp/v2/pages/110';
 const data={id:110,status:'publish',link:'https://sha.kerala.gov.in/?page_id=110',title:{rendered:'Test benefit'},content:{protected:false,rendered:html}};
 const wrap=d=>'<pre>'+JSON.stringify(d).replaceAll('&','&amp;').replaceAll('<','&lt;')+'</pre>';
 assert.match(a.extractPage(wrap(data),url).text,/Last full paragraph/);
 for(const altered of [{...data,status:'private'},{...data,id:111},{...data,content:{...data.content,protected:true}},{...data,link:'https://example.org/'}])assert.throws(()=>a.extractPage(wrap(altered),url),/IDENTITY_MISMATCH/);
 const incomplete=a.extractPage('<title>Missing article</title><link rel="alternate" type="application/json" href="'+url+'">','https://sha.kerala.gov.in/?page_id=110');assert.equal(incomplete.text,'');assert.equal(incomplete.links[0].url,url);
});
test('robots refusals and rejected HTML cannot be treated as missing policies',()=>{
 assert.throws(()=>robotsPolicyText(403,''),/ROBOTS/);assert.throws(()=>robotsPolicyText(200,'<html><title>Request Rejected</title></html>'),/ROBOTS/);assert.equal(robotsPolicyText(404,'<html>Not found</html>'),'');
});
test('review processing is bound to complete hash-checked evidence and preserves old records on content drift',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'nedaam-department-'));
 try{
  const a=departmentAdapter('agriculture'),url='https://keralaagriculture.gov.in/',reading=reviewedReading(html,url,{},a),now='2026-11-30T13:00:00.000Z';
  await import('node:fs/promises').then(fs=>fs.mkdir(join(dir,'raw')));await writeFile(join(dir,'raw/'+hash(html)+'.html'),html);
  const run={formatVersion:1,runId:'browser-00000000-0000-4000-8000-000000000009',mode:'local-headless',sourceId:'agriculture',sourceUrl:url,status:'completed',startedAt:now,finishedAt:now,pages:[{url,httpStatus:200,checkedAt:now,htmlFile:'raw/'+hash(html)+'.html',contentHash:hash(html)}],documents:[],skipped:[]};
  const reviews={version:1,schemes:[{id:'agriculture-test',sourceId:'agriculture',title:{en:'Test benefit',ml:''},reviewedAt:now,parts:[{url,language:'en',textHash:hash(reading.text)}]}]};
  const {catalogue}=await processDepartmentRun(run,dir,undefined,reviews);assert.equal(catalogue.schemes[0].sourceText.en,reading.text);assert.equal(catalogue.schemes[0].criteriaText.en,'');
  const drift=structuredClone(reviews);drift.schemes[0].parts[0].textHash='0'.repeat(64);const changed=await processDepartmentRun(run,dir,catalogue,drift);assert.equal(changed.catalogue.schemes[0].verification,'changed');assert.equal(changed.catalogue.schemes[0].sourceText.en,reading.text);
  await writeFile(join(dir,run.pages[0].htmlFile),html+'tampered');await assert.rejects(processDepartmentRun(run,dir,catalogue,reviews),/hash mismatch/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('reviewed cross-source duplicates retain the canonical ID and full supplementary text across selective refreshes',()=>{
 const canonical={id:'pension-1',sourceId:'pension',title:{en:'Agricultural workers pension',ml:''},sourceText:{en:'Genuine pension narrative',ml:''},criteriaText:{en:'Genuine FAQ conditions',ml:''},collectedDetails:[{kind:'documents',text:'Genuine documents'}]};
 const additional={id:'lc-agricultural-workers-pension',sourceId:'lc',duplicateOf:'pension-1',sourceText:{en:'Full historical department text',ml:''}};
 const merged=deduplicateSchemes([canonical,additional],['lc']);assert.equal(merged.length,1);assert.equal(merged[0].id,canonical.id);assert.deepEqual(merged[0].collectedDetails,canonical.collectedDetails);assert.deepEqual(merged[0].criteriaText,canonical.criteriaText);assert.equal(merged[0].additionalSources[0].sourceText.en,additional.sourceText.en);
 const previous={schemes:merged};assert.deepEqual(priorSourceSchemes(previous,'lc')[0],additional);
 assert.deepEqual(deduplicateSchemes([...priorSourceSchemes(previous,'pension'),...priorSourceSchemes(previous,'lc')]),merged);
 assert.throws(()=>deduplicateSchemes([{...additional,duplicateOf:'missing'}]),/Missing/);
 assert.equal(deduplicateSchemes([{id:'fims-pension',sourceId:'fims',title:'Pension'},{id:'kboc-pension',sourceId:'kboc',title:'Pension'}]).length,2,'unrelated pensions are not merged by generic title');
});
