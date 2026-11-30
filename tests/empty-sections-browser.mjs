import assert from 'node:assert/strict';
import { bilingualCatalogue } from './pension-fixtures.js';
import { messages } from '../web/i18n.js';

// Browser-only synthetic fixtures; never published or written to member storage.
export async function checkEmptySections(browser,base){
 const catalogue=bilingualCatalogue(),template=catalogue.schemes[0];
 const empty=()=>({...structuredClone(template),summary:{en:'',ml:''},sourceText:{en:'',ml:''},sourceStructure:undefined,criteriaText:{en:'',ml:''},criteriaExcerpt:'',documents:[],collectedDetails:[],rules:null});
 const detail=(kind,language,text)=>({kind,language,text,label:'Fixture detail',sourceUrl:template.sourceUrl,checkedAt:template.lastCheckedAt,contentHash:'synthetic-fixture'});
 const cases=[
  {id:'empty',scheme:{...empty(),summary:{en:'  ',ml:'\n'},criteriaText:{en:'\n',ml:'  '},documents:[{en:'  ',ml:''}],collectedDetails:[detail('criteria','en',' '),detail('documents','en','\n')]},benefit:false,criteria:false,documents:false},
  {id:'text',scheme:{...empty(),summary:template.summary,criteriaText:template.criteriaText,documents:[{en:'Fixture document',ml:'പരിശോധനയ്ക്കുള്ള രേഖ'}]},benefit:true,criteria:true,documents:true},
  {id:'collected',scheme:{...empty(),collectedDetails:['en','ml'].flatMap(language=>[detail('criteria',language,language==='en'?'Collected fixture criterion':'പരിശോധനയ്ക്കുള്ള മാനദണ്ഡം'),detail('documents',language,language==='en'?'Collected fixture document':'പരിശോധനയ്ക്കുള്ള രേഖ')])},benefit:false,criteria:true,documents:true},
  {id:'fallback',scheme:{...empty(),criteriaExcerpt:'Legacy fixture criteria',documents:[{en:'',ml:'പരിശോധനയ്ക്കുള്ള രേഖ'}]},benefit:false,criteria:true,documents:true},
  {id:'history',scheme:{...empty(),collectedDetails:template.collectedDetails.map(d=>({...d,text:''}))},benefit:true,criteria:false,documents:false},
  {id:'rules',scheme:{...empty(),summary:template.summary,categories:['seniors'],rules:{field:'age',op:'gte',value:60,label:{en:'Age sixty or older',ml:'അറുപത് വയസോ അതിൽ കൂടുതലോ'},evidence:'Synthetic test rule only'}},benefit:true,criteria:false,documents:false},
 ];
 catalogue.schemes=cases.map(item=>({...item.scheme,id:'section-fixture-'+item.id}));
 for(const width of [1440,390])for(const language of ['en','ml']){
  const context=await browser.newContext({viewport:{width,height:1000}}),page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await context.addInitScript(language=>localStorage.setItem('nedaam-language',language),language);
  await context.route('**/api/catalogue',route=>route.fulfill({json:catalogue}));
  try{
   await page.goto(base+'/#discover');await page.locator('.scheme-card').first().waitFor();
   for(const item of cases){
    await page.locator('.scheme-card h3 button[data-id="section-fixture-'+item.id+'"]').click();
    const dialog=page.locator('#dialog[open]');await dialog.waitFor();
    for(const [section,heading,expected] of [['benefit','benefit',item.benefit],['criteria','eligibility',item.criteria],['documents','documents',item.documents]]){
     assert.equal(await dialog.locator('.'+section+'-section').count(),Number(expected),item.id+' '+section);
     assert.equal(await dialog.getByRole('heading',{name:messages[language][heading],exact:true}).count(),Number(expected));
    }
    for(const key of ['criteriaUnavailable','documentsUnknown'])assert.ok(!(await dialog.innerText()).includes(messages[language][key]));
    assert.equal(await dialog.locator('.detail-links a').count(),2,'official links remain available without criteria');
    assert.equal(await dialog.locator('.note-button,.bookmark-button').count(),2);
    assert.equal(await dialog.locator('.personal-match').count(),0);
    if(item.id==='history')assert.equal(await dialog.locator('.history-table').count(),1,'available tables survive an empty description');
    assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await page.locator('[data-action="close-dialog"]').click();
   }
   // Preserve real personal checks without reintroducing a missing-criteria heading.
   await page.locator('.brand').click();await page.locator('[data-action="finder"]').click();
   await page.locator('input[name="interest"][value="seniors"]').check();await page.locator('#finder-form [type="submit"]').click();
   await page.locator('input[name="age"]').fill('68');await page.locator('#finder-form [type="submit"]').click();
   await page.locator('nav [data-view="discover"]').click();
   for(const id of ['rules','empty']){
    await page.locator('.scheme-card h3 button[data-id="section-fixture-'+id+'"]').click();
    assert.equal(await page.locator('#dialog .criteria-section').count(),0);
    assert.equal(await page.locator('#dialog .personal-match-section').count(),id==='rules'?1:0);
    if(id==='rules')assert.equal(await page.locator('#dialog .rule-list li').count(),1);
    await page.locator('[data-action="close-dialog"]').click();
   }
   assert.deepEqual(errors,[]);
  }finally{await context.close();}
 }
}
