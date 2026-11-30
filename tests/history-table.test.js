import test from 'node:test';
import assert from 'node:assert/strict';
import { extractPage } from '../scripts/crawler/extract.mjs';
import { historyTable } from '../web/lib/tables.js';
import { sampleCatalogue,PENSION_ORIGIN } from './pension-fixtures.js';
import { validateCatalogue } from '../api/schema.js';

const html=(headers,rows)=>'<table id="ctl00_ContentPlaceHolder1_Grdrate"><tr>'+headers.map(h=>`<th>${h}</th>`).join('')+'</tr>'+rows.map(row=>'<tr>'+row.map(c=>`<td>${c}</td>`).join('')+'</tr>').join('')+'</table>';

test('amount-history extraction keeps cells, source headings and new columns without a fixed schema',()=>{
 const headers=['Serial number','Pension type','Effective date','Amount','New allowance','New source column'];
 const rows=[['1','Pension · variant','01/04/2026','2000','','Additional amount'],['2','Another pension','01/05/2026','2100','0','Updated amount']];
 const [detail]=extractPage(html(headers,rows),PENSION_ORIGIN+'/FAQsEng.aspx?pentypeid=1').faqDetails;
 assert.deepEqual(detail.table,{headers,rows});
 assert.deepEqual(historyTable(detail),{headers,rows});
 assert.equal(historyTable(detail).rows[0][1],'Pension · variant','a delimiter inside a source cell remains inside that column');
});

test('legacy table text is rendered with matching columns and preserves blank cells and zeroes',()=>{
 const result=historyTable({kind:'amount',text:'Serial · Type · Amount · Extra\n1 · Pension · 0 · \n2 ·  · 2000 · 10'});
 assert.deepEqual(result,{headers:['Serial','Type','Amount','Extra'],rows:[['1','Pension','0',''],['2','','2000','10']]});
});

test('new columns extend the whole table; shorter rows are padded instead of shifting cells',()=>{
 const detail={kind:'amount',table:{headers:['Date','Amount'],rows:[['2025','1000'],['2026','2000','Additional benefit'],['2027']]}};
 const original=structuredClone(detail);
 assert.deepEqual(historyTable(detail),{headers:['Date','Amount',''],rows:[['2025','1000',''],['2026','2000','Additional benefit'],['2027','','']]});
 assert.deepEqual(detail,original,'formatting never mutates evidence');
});

test('non-tabular text is not forced into a fabricated history table',()=>{
 for(const detail of [{kind:'criteria',text:'A · B\nC · D'},{kind:'amount',text:'A plain source paragraph.'},{kind:'amount',text:''},{kind:'amount',table:{headers:[],rows:[]}},{kind:'amount',table:{headers:'broken',rows:[]}}])assert.equal(historyTable(detail),null);
});

test('publication validates optional history tables and still accepts existing text-only snapshots',()=>{
 const c=sampleCatalogue(),s=c.schemes[0];
 const detail={kind:'amount',label:'Synthetic pension history',text:'Date · Amount\n2026 · 2000',language:'en',sourceUrl:s.criteriaUrl,checkedAt:s.lastCheckedAt,contentHash:'test-history'};
 s.collectedDetails=[detail];assert.equal(validateCatalogue(c),null);
 detail.table={headers:['Date','Amount','Additional column'],rows:[['2026','2000','0']]};assert.equal(validateCatalogue(c),null);
 for(const table of [null,{}, {headers:['Amount'],rows:[[123]]},{headers:Array(31).fill('Column'),rows:[]},{headers:['Column'],rows:Array(301).fill(['Value'])},{headers:['Column'],rows:[['x'.repeat(4001)]]}]){
  detail.table=table;assert.equal(validateCatalogue(c),'Invalid collected details');
 }
 detail.table={headers:['Amount'],rows:[['2000']]};detail.kind='documents';assert.equal(validateCatalogue(c),'Invalid collected details');
});
