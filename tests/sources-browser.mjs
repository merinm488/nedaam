import assert from 'node:assert/strict';
import {messages} from '../web/i18n.js';

async function assertSourcesFooter(page,short=true){
 await page.evaluate(()=>document.fonts.ready);
 const layout=await page.evaluate(()=>{
  const footer=document.querySelector('footer'),notice=document.querySelector('.site-notice');
  const main=document.querySelector('#main'),last=document.querySelector('.source-row:last-child');
  const box=el=>{const rect=el.getBoundingClientRect();return {top:rect.top+scrollY,bottom:rect.bottom+scrollY};};
  return {footer:box(footer),notice:box(notice),main:box(main),last:last?box(last):null,viewport:innerHeight,position:getComputedStyle(footer).position};
 });
 assert.ok(!['fixed','absolute','sticky'].includes(layout.position),'footer remains in normal document flow');
 assert.ok(layout.footer.top>=layout.notice.bottom-1,'catalogue update row remains above the footer');
 assert.ok(layout.notice.top>=layout.main.bottom-1,'footer area follows the main content');
 if(layout.last)assert.ok(layout.notice.top>=layout.last.bottom,'source cards never overlap the footer area');
 if(short)assert.ok(Math.abs(layout.footer.bottom-layout.viewport)<1,'short Sources page footer reaches the viewport bottom without excess scrolling');
 else assert.ok(layout.footer.bottom>layout.viewport,'long Sources content pushes the footer below the viewport');
}

export async function assertSourcesPage(page,expectedSources){
 await page.locator('.source-list').waitFor({state:'attached'});
 const lang=await page.locator('html').getAttribute('lang'),copy=messages[lang],main=page.locator('#main');
 assert.equal(await main.locator('h1').textContent(),copy.sources);
 assert.equal(await main.locator('.page-heading .eyebrow,.page-heading p,.manual-refresh,.crawl-report,.crawl-page,.results-notice,.status,time,code,details').count(),0);
 assert.equal(await main.locator('.source-row').count(),expectedSources.length);
 assert.equal(await main.locator('a').count(),expectedSources.length,'one main-website link per contributing source, never individual crawl pages');
 for(const [index,source] of expectedSources.entries()){
  const card=main.locator('.source-row').nth(index),link=card.locator('a');
  assert.equal(await link.textContent(),source.name);
  assert.equal(await link.getAttribute('href'),source.url);
  assert.equal(await link.getAttribute('target'),'_blank');
  assert.equal(await card.locator('.source-host').textContent(),new URL(source.url).hostname);
  assert.equal(await card.locator('p,.status,time').count(),0,'no timestamps or check/HTTP status on source cards');
 }
 const content=await main.textContent();
 for(const key of ['pensionPilot','refreshTitle','refreshScopeText','lastSuccessfulRefresh','refreshBrowserNote','sourcesTitle','sourcesText','sourceNote','lastChecked','lastAttempt','error','crawlReport'])assert.ok(!content.includes(copy[key]),`removed Sources copy: ${key}`);
 assert.doesNotMatch(content,/HTTP\s+\d{3}|SHA-256|SOURCE_MAINTENANCE/);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
}

// Use browser-only catalogue fixtures: do not modify the live source history or crawler.
export async function checkSourceStates(browser,base,catalogue){
 const context=await browser.newContext(),page=await context.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 const retained=structuredClone(catalogue);
 retained.sources[0].status='error';
 retained.sources[0].message='Later page failed with HTTP 403';
 retained.refresh.pages.push({url:new URL('/robots.txt',retained.sources[0].url).href,title:'Failed page',httpStatus:403,errorCode:'SOURCE_MAINTENANCE',schemeCount:0,linkCount:0});
 let data=retained,fail=false,release;
 const gate=new Promise(resolve=>{release=resolve;});
 await context.route('**/api/catalogue',async route=>{
  await gate;
  await route.fulfill(fail?{status:503,json:{error:'TEMPORARILY_UNAVAILABLE'}}:{json:data});
 });
 try{
  await page.goto(base+'/#sources',{waitUntil:'domcontentloaded'});
  await page.locator('#main .data-loading').waitFor();
  assert.equal(await page.locator('#main h1').textContent(),'Sources');
  assert.equal(await page.locator('.manual-refresh,.crawl-report,.page-heading p').count(),0);
  release();await assertSourcesPage(page,retained.sources);
  for(const width of [1440,768,390,360]){
   await page.setViewportSize({width,height:900});
   for(const lang of ['en','ml']){
    if(await page.locator('html').getAttribute('lang')!==lang){
     const menu=page.locator('.account-menu');
     if(!await menu.evaluate(el=>el.open))await menu.locator('summary').click();
     await menu.locator('[data-action="language"]').click();
    }
    await assertSourcesPage(page,retained.sources);
    await assertSourcesFooter(page);
   }
  }
  // No successful collection and no retained schemes: an inaccessible website is omitted.
  data=structuredClone(retained);for(const source of data.sources)source.lastCheckedAt=null;data.schemes=[];
  await page.reload();await assertSourcesPage(page,[]);await assertSourcesFooter(page);
  // Retained schemes still establish a source even if its last-check timestamp is absent.
  data.schemes=retained.schemes;
  await page.reload();await assertSourcesPage(page,retained.sources);
  fail=true;await page.reload();
  await page.locator('#main .load-error [data-action="retry"]').waitFor();
  assert.equal(await page.locator('.manual-refresh,.crawl-report,.source-row').count(),0);
  await assertSourcesFooter(page);
  fail=false;await page.locator('#main [data-action="retry"]').click();
  await assertSourcesPage(page,retained.sources);await assertSourcesFooter(page);
  // Browser-only expanded list checks natural overflow without changing the published sources.
  data=structuredClone(retained);
  data.sources=Array.from({length:20},(_,index)=>({...retained.sources[0],id:'test-source-'+index,name:'Test source '+index,url:'https://source'+index+'.example.test/'}));
  for(const width of [1440,390]){
   await page.setViewportSize({width,height:900});await page.reload();
   await assertSourcesPage(page,data.sources);await assertSourcesFooter(page,false);
   await page.locator('footer').scrollIntoViewIfNeeded();await assertSourcesFooter(page,false);
  }
  await page.locator('.brand').click();await page.locator('.hero').waitFor();
  assert.equal(await page.locator('#app.sources-page').count(),0,'Sources layout does not affect the home page');
  assert.deepEqual(errors,[]);
 }finally{release();await context.close();}
}
