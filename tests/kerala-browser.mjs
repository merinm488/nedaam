// Acceptance check against the prepared REAL snapshot, not a fixture/fallback.
// npm run build && node tests/kerala-browser.mjs
// NEDAAM_TEST_URL=https://mer-nedaam.fazt.sh node tests/kerala-browser.mjs
import { readFile,mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const base=process.env.NEDAAM_TEST_URL||'http://127.0.0.1:4174',live=base.startsWith('https:');
const catalogue=JSON.parse(await readFile(new URL('../artifacts/deploy/api/catalogue.json',import.meta.url),'utf8'));
const schemes=catalogue.schemes.filter(s=>s.sourceId==='kerala');
assert.ok(schemes.length>0,'Build the real combined catalogue first');
if(live){
 const response=await fetch(base+'/api/catalogue');assert.ok(response.ok);const actual=await response.json();
 assert.equal(actual.runId,catalogue.runId);assert.deepEqual(actual.schemes,catalogue.schemes);
}
const browser=await chromium.launch(),errors=[];
await mkdir('artifacts/screenshots',{recursive:true});
try{
 for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
  const context=await browser.newContext({viewport}),page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',request=>{if(new URL(request.url()).hostname==='kerala.gov.in')errors.push('Unexpected runtime crawl');});
  if(!live)await page.route('**/api/catalogue',route=>route.fulfill({json:catalogue}));
  for(const lang of ['en','ml']){
   await page.goto(base);await page.evaluate(lang=>localStorage.setItem('nedaam-language',lang),lang);await page.goto(base+'/#discover');await page.reload();
   await page.locator('.scheme-card').first().waitFor();
   assert.equal(await page.locator('.scheme-card').count(),catalogue.schemes.length);
   for(const scheme of schemes){
    assert.ok(scheme.title[lang]&&scheme.summary[lang]);
    await page.locator(`.scheme-card h3 [data-id="${scheme.id}"]`).click();
    const dialog=page.locator('#dialog');await dialog.waitFor({state:'visible'});
    assert.ok((await dialog.textContent()).includes(scheme.title[lang]));
    assert.ok((await dialog.textContent()).includes(scheme.summary[lang]));
    assert.ok(await dialog.locator('a').evaluateAll((links,url)=>links.some(link=>link.href===url),scheme.sourceUrls[lang]));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No horizontal overflow');
    await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
   }
   await page.locator('#search-input').fill('NORKA');assert.equal(await page.locator('.scheme-card').count(),1);
   await page.screenshot({path:`artifacts/screenshots/kerala-${live?'live':'local'}-${viewport.width}-${lang}.png`,fullPage:true});
  }
  await context.close();
 }
 assert.deepEqual(errors,[]);
 console.log(`Kerala acceptance passed: ${schemes.length} bilingual additions, ${catalogue.schemes.length} total; desktop/mobile, search, official links and no runtime source crawl.`);
}finally{await browser.close();}
