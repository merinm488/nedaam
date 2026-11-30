import assert from 'node:assert/strict';
import { bilingualCatalogue } from './pension-fixtures.js';
import { messages } from '../web/i18n.js';

// Browser-only fixtures; none of these records or private sessions are published.
export async function checkApplicationSections(browser,base){
 const catalogue=bilingualCatalogue(),template=catalogue.schemes[0];
 const cases=[
  {id:'required',scheme:{applicationRequirement:'required'},visible:true},
  {id:'service',scheme:{applicationRequirement:'not_required'},visible:false},
  {id:'unknown',scheme:{applicationRequirement:'unknown',applicationRequirementEvidence:undefined,applicationStatus:'open',deadline:'2026-12-10T18:29:59.999Z'},visible:false},
  {id:'legacy',scheme:{applicationRequirement:undefined,applicationRequirementEvidence:undefined,steps:[{en:'Unverified old instructions',ml:'സ്ഥിരീകരിക്കാത്ത നിർദ്ദേശം'}]},visible:false},
  {id:'changed',scheme:{sourceHash:'different'},visible:false},
  {id:'missing-proof',scheme:{applicationRequirementEvidence:undefined},visible:false},
  {id:'source-failed',scheme:{verification:'changed'},visible:false},
  {id:'closed',scheme:{applicationStatus:'closed'},visible:true},
  {id:'specific',scheme:{steps:[{en:'A reviewed synthetic step',ml:'പരിശോധനയ്ക്കുള്ള നിർദ്ദേശം'}]},visible:true,specific:true},
 ];
 catalogue.schemes=cases.map(c=>({...structuredClone(template),...c.scheme,id:'application-fixture-'+c.id}));
 for(const width of [1440,390])for(const lang of ['en','ml']){
  const context=await browser.newContext({viewport:{width,height:1000}}),page=await context.newPage(),errors=[];
  await context.addInitScript(lang=>localStorage.setItem('nedaam-language',lang),lang);
  await context.route('**/api/catalogue',route=>route.fulfill({json:catalogue}));
  page.on('pageerror',error=>errors.push(error.message));
  try{
   await page.goto(base+'/#discover');await page.locator('.scheme-card').first().waitFor();
   for(const item of cases){
    await page.locator(`.scheme-card h3 button[data-id="application-fixture-${item.id}"]`).click();
    const dialog=page.locator('#dialog[open]');await dialog.waitFor();
    assert.equal(await dialog.locator('.application-section').count(),Number(item.visible),item.id+' section');
    assert.equal(await dialog.getByRole('heading',{name:messages[lang].application,exact:true}).count(),Number(item.visible),item.id+' heading');
    assert.equal(await dialog.getByText(messages[lang].guidanceLabel,{exact:true}).count(),Number(item.visible&&!item.specific));
    assert.equal(await dialog.locator('.application-steps li').count(),item.visible?(item.specific?1:4):0);
    if(!item.visible)for(const key of ['guidanceOne','guidanceTwo','guidanceThree','guidanceFour'])assert.ok(!(await dialog.textContent()).includes(messages[lang][key]));
    assert.equal(await dialog.locator('.detail-links a').count(),2,'official links are independent of application instructions');
    assert.equal(await dialog.locator('.detail-links').evaluate(el=>el.closest('.application-section')===null),true);
    assert.equal(await dialog.locator('.bookmark-button,.note-button').count(),2);
    assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await page.keyboard.press('Escape');
   }
   // Saved/older records use the same gate, not an unconditional fallback.
   const saved=catalogue.schemes.find(s=>s.id==='application-fixture-legacy');
   await context.route('**/api/me',route=>route.fulfill({json:{member:{id:'application-ui-fixture'},loginURL:'/auth/login',accountURL:'/auth/account'}}));
   await context.route('**/api/saved',route=>route.fulfill({json:{items:[{schemeId:saved.id,scheme:saved,note:'Fixture only',version:1}]}}));
   await page.goto(base+'/#saved');await page.reload();await page.locator('.scheme-card h3 button').click();
   assert.equal(await page.locator('#dialog .application-section').count(),0);
   assert.equal(await page.locator('#dialog .detail-links a').count(),2);
   assert.deepEqual(errors,[]);
  }finally{await context.close();}
 }
}
