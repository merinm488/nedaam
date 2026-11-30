// Read-only checks of the real prepared catalogue (never writes member data).
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { cleanText,schemeReading } from '../web/lib/source-content.js';
import { requiresApplication } from '../web/lib/application.js';
import { messages } from '../web/i18n.js';
const base=process.env.NEDAAM_TEST_URL||'http://127.0.0.1:4183';
const browser=await chromium.launch();
await mkdir('artifacts/screenshots',{recursive:true});
try{
 for(const width of [1440,390])for(const lang of ['en','ml']){
  const context=await browser.newContext({viewport:{width,height:1000}}),page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await context.addInitScript(lang=>localStorage.setItem('nedaam-language',lang),lang);
  try{
   page.setDefaultTimeout(90000);
   const catalogue=await (await context.request.get(base+'/api/catalogue',{timeout:90000})).json();assert.equal(catalogue.schemes.length,Number(process.env.NEDAAM_EXPECTED_SCHEMES||72));
   await page.goto(base+'/#discover');await page.locator('.scheme-card').first().waitFor();
   for(const scheme of catalogue.schemes){
    const title=page.locator('.scheme-card h3 button[data-id="'+scheme.id+'"]');
    const scope=['state','central'].includes(scheme.scope)?[messages[lang][scheme.scope]]:[];
    assert.deepEqual(await title.locator('xpath=ancestor::article').locator('.scope-tag').allTextContents(),scope,scheme.id+' card scope');
    await title.click();
    const dialog=page.locator('#dialog[open]'),blocks=dialog.locator('.scheme-detail > :is(.source-section,.benefit-section) .source-body-block'),reading=schemeReading(scheme,lang);
    if(scheme.sourceText[lang])assert.equal(reading.language,lang,scheme.id+' selected language');
    else assert.ok(await dialog.locator('.translation-notice').count()>0,scheme.id+' explicit original-language fallback');
    if(lang==='en'&&scheme.sourceText.en){
     assert.doesNotMatch((await blocks.allTextContents()).join(' '),/[\u0d00-\u0d7f]/,scheme.id+' English body');
     assert.doesNotMatch(await title.textContent(),/[\u0d00-\u0d7f]/,scheme.id+' English title');
    }
    if(scheme.sourceId==='fims'){
     const description=dialog.locator('.source-section').filter({has:page.getByRole('heading',{name:'Description',exact:true})});
     assert.equal(await description.count(),1);
     assert.equal(cleanText((await description.locator('p').allTextContents()).join(' ')),cleanText(scheme.summary.en));
     assert.equal(await dialog.locator('.benefit-section').count(),0,'no duplicate teaser offered as a benefit');
    }
    assert.deepEqual(await dialog.locator('.detail-badges > .tag').allTextContents(),scope,scheme.id+' detail scope');
    assert.equal(await dialog.locator('.scope-note').count(),0,scheme.id+' no scope explanation');
    assert.equal(cleanText((await blocks.allTextContents()).join(' ')),cleanText(reading.blocks.map(b=>b.text).join(' ')),scheme.id+' full reading body');
    assert.deepEqual(await dialog.locator('.scheme-detail > .source-section h3').allTextContents(),reading.blocks.filter(b=>b.kind==='heading').map(b=>b.text),scheme.id+' official headings');
    for(const [index,additional] of (scheme.additionalSources||[]).entries()){
     const section=dialog.locator('.additional-source').nth(index),extra=schemeReading(additional,lang);
     assert.equal(cleanText((await section.locator('.source-body-block').allTextContents()).join(' ')),cleanText(extra.blocks.map(b=>b.text).join(' ')),additional.id+' complete supplementary text');
     assert.deepEqual(await section.locator('.source-section h3').allTextContents(),extra.blocks.filter(b=>b.kind==='heading').map(b=>b.text));
    }
    if(scheme.sourceId!=='pension')assert.equal(await dialog.locator('.criteria-section,.documents-section').count(),0,'no duplicate inferred sections');
    else{assert.equal(await dialog.locator('.criteria-section').count(),1,'genuine pension FAQ criteria remain');assert.equal(await dialog.locator('.documents-section').count(),1,'genuine pension document lists remain');}
    assert.equal(await dialog.locator('.application-section').count(),Number(requiresApplication(scheme)),'application evidence is unchanged');
    assert.equal(await dialog.locator('.detail-links a').count(),2);assert.equal(await dialog.locator('.note-button,.bookmark-button').count(),2);
    await blocks.last().scrollIntoViewIfNeeded();assert.ok(await blocks.last().isVisible());
    assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),scheme.id+' no horizontal overflow');
    if(['kerala-honor-a-home','kerala-speak-up-to-stand-up','fims-1236','suneethi-847406190b1752cbf32e89fa'].includes(scheme.id)){
     await dialog.evaluate(el=>el.scrollTop=0);await page.screenshot({path:`artifacts/screenshots/content-${scheme.id}-${lang}-${width}.png`});
    }
    await page.locator('[data-action="close-dialog"]').click();
   }
   assert.deepEqual(errors,[]);console.log(`All ${catalogue.schemes.length} full-text dialogs passed: ${lang}, ${width}px`);
  }finally{await context.close();}
 }
}finally{await browser.close();}
