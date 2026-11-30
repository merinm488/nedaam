import assert from 'node:assert/strict';
import { schemeReading } from '../web/lib/source-content.js';
const malayalam=/[\u0d00-\u0d7f]/;
export async function checkLsgTranslations(browser,base,catalogue){
 const schemes=catalogue.schemes.filter(s=>s.sourceId==='lsg');if(!schemes.length)return;
 for(const scheme of schemes)for(const field of ['title','summary','sourceText']){
  assert.ok(scheme[field].en,scheme.id+' needs an English '+field);
  assert.doesNotMatch(scheme[field].en,malayalam,scheme.id+' English must not contain Malayalam');
 }
 for(const width of [1440,390]){
  const context=await browser.newContext({viewport:{width,height:1000}}),page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await context.addInitScript(()=>{if(!localStorage.getItem('nedaam-language'))localStorage.setItem('nedaam-language','en');});
  const toggle=async()=>{await page.locator('.account-menu summary').click();await page.locator('[data-action="language"]').click();};
  try{
   await page.goto(base+'/#discover');await page.locator('.scheme-card').first().waitFor();
   // Start with saved English, switch to Malayalam and back using the setting.
   for(const [index,language] of ['en','ml','en'].entries()){
    await page.waitForFunction(lang=>document.documentElement.lang===lang,language);
    for(const scheme of schemes){
     const card=page.locator('.scheme-card').filter({has:page.locator('.note-button[data-id="'+scheme.id+'"]')});
     assert.equal(await card.locator('h3').innerText(),scheme.title[language]);
     assert.equal(await card.locator('.card-summary').innerText(),scheme.summary[language]);
     if(language==='en')assert.doesNotMatch(await card.innerText(),malayalam);
     await card.locator('h3 button').click();await page.locator('#dialog[open]').waitFor();
     assert.deepEqual(await page.locator('#dialog .source-body-block').allTextContents(),schemeReading(scheme,language).blocks.map(b=>b.text));
     if(language==='en')assert.doesNotMatch(await page.locator('#dialog').innerText(),malayalam);
     assert.ok(await page.locator('#dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
     await page.locator('[data-action="close-dialog"]').click();
    }
    if(index<2)await toggle();
   }
   await page.reload();await page.locator('.scheme-card').first().waitFor();
   assert.equal(await page.locator('html').getAttribute('lang'),'en');
   for(const scheme of schemes){
    const card=page.locator('.scheme-card').filter({has:page.locator('.note-button[data-id="'+scheme.id+'"]')});
    assert.equal(await card.locator('.card-summary').innerText(),scheme.summary.en);
   }
   assert.deepEqual(errors,[]);
  }finally{await context.close();}
 }
}
