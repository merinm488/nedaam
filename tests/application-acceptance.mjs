// Prepared real snapshot acceptance; no private-data writes or source crawling.
import { readFile,mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { messages } from '../web/i18n.js';
const base=process.env.NEDAAM_TEST_URL||'http://127.0.0.1:4174',live=base.startsWith('https:');
const catalogue=JSON.parse(await readFile(new URL('../artifacts/deploy/api/catalogue.json',import.meta.url),'utf8'));
const expected=new Set(['pension-1','pension-2','pension-3','pension-5','pension-6','kerala-norka-private-industrial-estate','kerala-folklore-training-stipend']);
assert.equal(catalogue.schemes.length,25);
assert.deepEqual(new Set(catalogue.schemes.filter(s=>s.applicationRequirement==='required').map(s=>s.id)),expected);
if(live){const response=await fetch(base+'/api/catalogue');assert.ok(response.ok);assert.deepEqual((await response.json()).schemes,catalogue.schemes);}
const browser=await chromium.launch(),errors=[];
await mkdir('artifacts/screenshots',{recursive:true});
try{
 for(const width of [1440,390])for(const lang of ['en','ml']){
  const context=await browser.newContext({viewport:{width,height:1000}}),page=await context.newPage();
  await context.addInitScript(lang=>localStorage.setItem('nedaam-language',lang),lang);
  if(!live)await context.route('**/api/catalogue',route=>route.fulfill({json:catalogue}));
  page.on('pageerror',error=>errors.push(error.message));
  try{
   await page.goto(base+'/#discover');await page.locator('.scheme-card').first().waitFor();
   assert.equal(await page.locator('.scheme-card').count(),catalogue.schemes.length);
   for(const s of catalogue.schemes){
    await page.locator(`.scheme-card h3 button[data-id="${s.id}"]`).click();
    const dialog=page.locator('#dialog[open]');await dialog.waitFor();
    const required=expected.has(s.id);
    assert.equal(await dialog.locator('.application-section').count(),Number(required),s.id);
    assert.equal(await dialog.getByRole('heading',{name:messages[lang].application,exact:true}).count(),Number(required),s.id+' heading');
    assert.equal(await dialog.locator('.application-steps li').count(),required?4:0);
    assert.equal(await dialog.getByText(messages[lang].guidanceLabel,{exact:true}).count(),Number(required));
    assert.equal(await dialog.locator('.detail-links a').count(),2,'official links retained for '+s.id);
    assert.equal(await dialog.locator('.note-button,.bookmark-button').count(),2);
    assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    if(['kerala-womn','kerala-panchami-gramam','kerala-norka-private-industrial-estate'].includes(s.id))await page.screenshot({path:`artifacts/screenshots/application-${live?'live':'local'}-${s.id}-${width}-${lang}.png`});
    await page.keyboard.press('Escape');
   }
  }finally{await context.close();}
 }
 assert.deepEqual(errors,[]);
 console.log('Application guidance acceptance passed: shown for 7 confirmed application-based schemes, hidden for 18 other/unknown records; all 25 checked in English/Malayalam on desktop/mobile.');
}finally{await browser.close();}
