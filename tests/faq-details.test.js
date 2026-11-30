import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,mkdir,writeFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { extractPage } from '../scripts/crawler/extract.mjs';
import { processRun } from '../scripts/process/catalogue.mjs';
import { withEnglishTranslations,englishTranslations,detailTranslationKey } from '../scripts/process/translations.mjs';
import { hash } from '../scripts/lib/files.mjs';
import { homeHTML,schemeHTML,PENSION_START,PENSION_ORIGIN,sampleCatalogue } from './pension-fixtures.js';
import { validateCatalogue } from '../api/schema.js';
const prefix='ctl00_ContentPlaceHolder1_';
const overview='<div id="content-page"><table><tr><td>Shared pension overview</td><td>2000</td></tr></table></div>';
const list=(id,items)=>`<ul id="${prefix+id}">${items.map(item=>`<li>${item}</li>`).join('')}</ul>`;

test('FAQ criteria and documents outside content-page are extracted separately, never the shared pension list',()=>{
 const url=PENSION_ORIGIN+'/FAQs.aspx?pentypeid=1';
 const html=overview+list('BulletedList1',['1. Synthetic age condition','2. Synthetic income condition'])+list('BulletedList2',['1. Synthetic document']);
 const page=extractPage(html,url);
 assert.deepEqual(page.faqDetails.map(d=>[d.kind,d.text]),[['criteria','1. Synthetic age condition\n2. Synthetic income condition'],['documents','1. Synthetic document']]);
 assert.deepEqual(extractPage(overview,url).faqDetails,[]);
 assert.deepEqual(extractPage(html,PENSION_START).faqDetails,[],'FAQ controls cannot be taken from an unrelated page');
});

test('processing binds each FAQ to its pension, does not promote overview-only pages, and keeps documents as reading evidence',async t=>{
 const directory=await mkdtemp(resolve(tmpdir(),'nedaam-faq-'));t.after(()=>rm(directory,{recursive:true,force:true}));await mkdir(resolve(directory,'raw'));
 const now=new Date().toISOString(),run={formatVersion:1,mode:'local-headless',runId:'browser-00000000-0000-4000-8000-000000000001',sourceUrl:PENSION_START,startedAt:now,finishedAt:now,status:'completed',pages:[],documents:[],skipped:[]};
 for(const [url,html] of [[PENSION_START,homeHTML],[PENSION_ORIGIN+'/Schemes.aspx',schemeHTML],...[1,2].map(id=>[PENSION_ORIGIN+'/FAQsEng.aspx?pentypeid='+id,overview+list('BulletedList1',['1. Synthetic condition for pension '+id])+list('BulletedList2',['1. Synthetic document for pension '+id])]),[PENSION_ORIGIN+'/FAQsEng.aspx?pentypeid=3',overview]]){
  const htmlFile='raw/'+hash(url)+'.html';await writeFile(resolve(directory,htmlFile),html);
  run.pages.push({url,htmlFile,httpStatus:200,checkedAt:now,contentHash:hash(html),errorCode:null,...extractPage(html,url)});
 }
 const {catalogue,processed}=await processRun(run,directory);
 for(const id of [1,2]){
  const s=catalogue.schemes.find(s=>s.id==='pension-'+id);
  assert.equal(s.criteriaText.en,'1. Synthetic condition for pension '+id);
  assert.equal(s.collectedDetails[0].text,'1. Synthetic document for pension '+id);
  assert.equal(s.rules,null);assert.equal(s.rulesComplete,false);assert.equal(s.lastVerifiedAt,null);
 }
 assert.equal(catalogue.schemes.find(s=>s.id==='pension-3').criteriaText.en,'');
 assert.ok(processed.pending.some(p=>p.reason==='CRITERIA_NOT_EXTRACTED'&&p.url.endsWith('pentypeid=3')));
});

test('document translations bind to exact evidence, preserve originals, prefer native English, and remove stale generated text',()=>{
 const data=sampleCatalogue(),scheme=data.schemes[0];
 const detail={kind:'documents',label:'രേഖകൾ',text:'1. രേഖകൾ 4000',language:'ml',sourceUrl:scheme.criteriaUrl,checkedAt:scheme.lastCheckedAt,contentHash:'synthetic-evidence'};
 scheme.collectedDetails=[detail];const cache=structuredClone(englishTranslations),key=detailTranslationKey(detail);
 cache.details={[key]:{label:'Documents',text:'1. Synthetic documents 4000'}};
 const translated=withEnglishTranslations(data,cache),details=translated.schemes[0].collectedDetails;
 assert.equal(details.length,2);assert.deepEqual(details[0],detail);assert.equal(details[1].translation,'machine');assert.equal(details[1].translationMeta.sourceHash,key);
 assert.equal(details[1].checkedAt,detail.checkedAt);assert.equal(validateCatalogue(translated),null);
 assert.deepEqual(scheme.collectedDetails,[detail],'canonical evidence is not mutated');
 assert.deepEqual(withEnglishTranslations(translated,cache),translated,'repeat builds are idempotent');
 const changed=structuredClone(translated);changed.schemes[0].collectedDetails[0].text+=' changed';
 assert.equal(withEnglishTranslations(changed,cache).schemes[0].collectedDetails.length,1);
 const native={...detail,language:'en',text:'Official English fixture'};scheme.collectedDetails.push(native);
 assert.deepEqual(withEnglishTranslations(data,cache).schemes[0].collectedDetails,[detail,native]);
 scheme.collectedDetails=[detail];cache.details[key].text='1. Synthetic documents 5000';
 assert.throws(()=>withEnglishTranslations(data,cache),/numeric detail terms/);
 details[1].translationMeta.sourceHash='invalid';assert.equal(validateCatalogue(translated),'Invalid collected details');
});
