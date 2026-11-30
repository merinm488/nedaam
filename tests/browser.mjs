import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { translatedCatalogue } from './pension-fixtures.js';
import { checkThemes } from './theme-browser.mjs';
import { checkLoading } from './loading-browser.mjs';
import { checkSearch } from './search-browser.mjs';
import { checkAccountAvatar } from './account-browser.mjs';
import { assertSourcesPage,checkSourceStates } from './sources-browser.mjs';
import { checkBookmarks } from './bookmark-browser.mjs';
import { checkSchemeDetails } from './scheme-details-browser.mjs';
import { checkSchemeDialog } from './scheme-dialog-browser.mjs';
import { checkNotes } from './notes-browser.mjs';
import { checkLsgTranslations } from './lsg-translations-browser.mjs';
import { checkEmptySections } from './empty-sections-browser.mjs';
import { checkApplicationSections } from './application-sections-browser.mjs';
import { checkBranding } from './branding-browser.mjs';
import { messages } from '../web/i18n.js';
import { schemeReading } from '../web/lib/source-content.js';
import { checkSourceContent } from './source-content-browser.mjs';
import { SOURCES } from '../api/source-config.js';
const base=process.env.NEDAAM_TEST_URL||'http://127.0.0.1:4174';
const live=base.startsWith('https:');
const browser=await chromium.launch(),errors=[];
await mkdir('artifacts/screenshots',{recursive:true});
const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage();
page.on('pageerror',e=>errors.push(e.message));
async function openAccount(p){
 await p.locator('.app-bootstrap').waitFor({state:'hidden'});
 const menu=p.locator('.account-menu');
 if(!await menu.evaluate(el=>el.open))await menu.locator('summary').click();
}
async function accountAction(p,selector){await openAccount(p);await p.locator('.account-menu '+selector).click();}
async function checkFooter(p){
 await p.evaluate(()=>document.fonts.ready);
 const notice=p.locator('.site-notice'),footer=p.locator('footer');
 const copy=messages[await p.locator('html').getAttribute('lang')];
 assert.equal(await notice.count(),1);
 assert.equal(await notice.evaluate(el=>el.nextElementSibling?.tagName),'FOOTER');
 assert.equal(await notice.locator('.site-disclaimer').count(),0);
 assert.equal(await footer.locator('.site-notice,.catalogue-updated,.footer-bottom,.brand,img').count(),0);
 assert.equal(await p.locator('.site-disclaimer').count(),1);
 assert.equal(await footer.locator('.site-disclaimer').textContent(),copy.disclaimer);
 assert.equal(await footer.locator('.site-disclaimer').evaluate(el=>getComputedStyle(el).textAlign),'left');
 assert.doesNotMatch(await footer.textContent(),/Helping Kerala find its way to support/);
 const noticeBounds=await notice.boundingBox(),footerBounds=await footer.boundingBox();
 assert.ok(noticeBounds.y+noticeBounds.height<=footerBounds.y+1,'catalogue date remains above the footer');
 if(await p.locator('.home-main').count()){
  const cards=await p.locator('.category-grid').boundingBox(),updated=await notice.locator('.catalogue-updated').boundingBox();
  const gap=updated.y-(cards.y+cards.height);
  assert.ok(gap>=12&&gap<=24,'catalogue date retains its position below the support cards');
 }
 assert.equal(await notice.locator('.catalogue-updated').evaluate(el=>getComputedStyle(el).textAlign),'right');
 assert.ok(await notice.evaluate(el=>{
  const date=el.querySelector('.catalogue-updated').getBoundingClientRect();
  return Math.abs(date.right-(el.getBoundingClientRect().right-parseFloat(getComputedStyle(el).paddingRight)))<1;
 }),'catalogue date still reaches the right edge of the content');
 assert.ok(await footer.evaluate(el=>{
  const bounds=el.getBoundingClientRect(),style=getComputedStyle(el);
  const disclaimer=el.querySelector('.site-disclaimer').getBoundingClientRect(),links=el.querySelector('.footer-links').getBoundingClientRect();
  return Math.abs(disclaimer.left-bounds.left-parseFloat(style.paddingLeft))<1&&Math.abs(links.right-bounds.right+parseFloat(style.paddingRight))<1;
 }),'footer disclaimer is left-aligned and grouped links are right-aligned');
 const disclaimer=await footer.locator('.site-disclaimer').boundingBox(),group=await footer.locator('.footer-links').boundingBox();
 if(p.viewportSize().width>600)assert.ok(group.x>=disclaimer.x+disclaimer.width+23,'desktop footer keeps disclaimer and links side by side');
 else assert.ok(group.y>=disclaimer.y+disclaimer.height,'mobile footer wraps below the disclaimer without overlap');
 assert.equal(await p.locator('.updated-caption,[data-view="how"],.how-steps').count(),0);
 const links=footer.locator('.footer-links button');
 assert.equal(await links.count(),1);
 assert.deepEqual(await links.evaluateAll(items=>items.map(el=>el.dataset.view)),['sources']);
 assert.deepEqual(await links.allTextContents(),[copy.sources]);
 assert.equal(await p.locator('.footer-separator,[data-view="privacy"],a[href="#privacy"]').count(),0);
 const boxes=await links.evaluateAll(items=>items.map(el=>{const {x,y,width,height}=el.getBoundingClientRect();return {x,y,width,height};}));
 assert.ok(boxes.every(box=>box.height>=44&&box.width>=44),'footer links retain touch-friendly targets');
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'footer does not overflow');
}
async function checkAccountMenu(p){
 assert.deepEqual(await p.locator('.account-dropdown > *').evaluateAll(items=>items.map(el=>el.dataset.view||el.dataset.action||el.className)),['language','saved','theme-row','account-session']);
 assert.equal(await p.locator('.theme-row').evaluate(el=>getComputedStyle(el).borderTopWidth),'1px','theme row has a divider above it');
 assert.equal(await p.locator('.account-dropdown a,.account-dropdown button').last().evaluate(el=>el.closest('.account-session')!==null),true,'session action is last in the menu');
}
async function checkFinder(p){
 const lang=await p.locator('html').getAttribute('lang'),copy=messages[lang];
 await p.locator('.brand').first().click();
 await p.locator('[data-action="finder"]').click();
 for(const key of ['finderIntro','noLogin','sensitive'])assert.equal(await p.locator('#dialog').getByText(copy[key],{exact:true}).count(),0);
 assert.equal(await p.locator('.small-privacy').count(),0);
 const footer=p.locator('.dialog-footer');
 assert.ok(await footer.evaluate(el=>{
  const style=getComputedStyle(el),button=el.querySelector('[type="submit"]');
  return Math.abs(el.getBoundingClientRect().right-parseFloat(style.paddingRight)-button.getBoundingClientRect().right)<1;
 }),'Continue stays right-aligned without the privacy caption');
 await p.locator('input[name="interest"][value="seniors"]').check();
 await p.locator('#finder-form [type="submit"]').click();
 for(const key of ['finderIntro','noLogin','sensitive'])assert.equal(await p.locator('#dialog').getByText(copy[key],{exact:true}).count(),0);
 assert.equal(await p.locator('[data-action="finder-back"]').isVisible(),true);
 await p.locator('input[name="age"]').fill('68');
 await p.locator('#finder-form [type="submit"]').click();
 await p.getByRole('heading',{name:copy.dashboard,exact:true}).waitFor();
 assert.ok(await p.locator('.scheme-card').count()>0);
 for(const key of ['dashboardText','incompleteRules'])assert.equal(await p.locator('#main').getByText(copy[key],{exact:true}).count(),0);
 assert.equal(await p.locator('#main .results-notice,.page-heading > p').count(),0,'removed copy leaves no empty notice or subtitle');
 const family=await p.locator('.family-bar').boundingBox(),results=await p.locator('.results-section').boundingBox();
 assert.ok(results.y-(family.y+family.height)>=20,'results retain spacing below family controls');
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'finder results fit the viewport');
}
async function checkSavedGuest(p){
 const lang=await p.locator('html').getAttribute('lang'),copy=messages[lang];
 await accountAction(p,'[data-view="saved"]');
 const panel=p.locator('.login-panel');
 await panel.waitFor();
 assert.equal(await panel.locator('h1').textContent(),copy.loginTitle);
 assert.equal(await panel.locator('p').textContent(),copy.loginText);
 assert.equal(await panel.locator('.eyebrow,.large-icon,.icon').count(),0,'signed-out page has no Saved schemes label or icon');
 assert.equal(await panel.getByText(copy.saved,{exact:true}).count(),0);
 assert.doesNotMatch(await panel.textContent(),/You can explore and use the finder without an account|അക്കൗണ്ടില്ലാതെയും/);
 const signIn=panel.locator('.login-actions a'),explore=panel.locator('.login-actions button');
 assert.equal(await signIn.textContent(),copy.signIn);
 assert.ok((await signIn.getAttribute('href')).includes('/auth/login'));
 assert.equal(await explore.textContent(),copy.browse);
 const panelBounds=await panel.boundingBox(),headingBounds=await panel.locator('h1').boundingBox(),textBounds=await panel.locator('p').boundingBox(),signInBounds=await signIn.boundingBox(),exploreBounds=await explore.boundingBox();
 const center=panelBounds.x+panelBounds.width/2;
 for(const box of [headingBounds,textBounds,signInBounds,exploreBounds])assert.ok(Math.abs(box.x+box.width/2-center)<1,'saved-page content and actions share a center line');
 assert.ok(signInBounds.y>=textBounds.y+textBounds.height+20,'sign-in action follows the description');
 const gap=exploreBounds.y-signInBounds.y-signInBounds.height;
 assert.ok(gap>=7&&gap<=9,'Explore all schemes sits directly below Sign in');
 assert.ok(exploreBounds.height>=44);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await checkFooter(p);
 await p.locator('.catalogue-updated time').waitFor();
 const timestamp=await p.locator('.catalogue-updated time').getAttribute('datetime');
 const formatted=new Intl.DateTimeFormat(lang==='ml'?'ml-IN':'en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'}).format(new Date(timestamp));
 assert.equal(await p.locator('.catalogue-updated').textContent(),`${copy.lastUpdated}: ${formatted}`);
 assert.equal(await p.locator('.catalogue-updated').count(),1);
 await explore.click();
 await p.locator('#search-input').waitFor();
 assert.equal(await panel.count(),0,'Explore all schemes navigates to Discover');
 await checkFooter(p);
}
async function checkLanding(p){
 await p.locator('.hero').waitFor();
 assert.equal(await p.locator('.manual-refresh,.hero-art,.featured,.trust-strip,img[src="/illustration.svg"],.home-main .privacy-caption,.home-main .how-steps').count(),0);
 assert.equal(await p.locator('.hero-description').textContent(),'Discover Kerala government schemes that could help you and your family.');
 assert.equal(await p.locator('.hero-copy').evaluate(el=>getComputedStyle(el).textAlign),'left');
 await p.locator('.hero-image').evaluate(image=>image.decode());
 const copyBounds=await p.locator('.hero-copy').boundingBox(),illustration=await p.locator('.hero-image').boundingBox();
 assert.ok(illustration&&illustration.width>0&&illustration.height>0,'the supplied illustration fills the reserved image area');
 assert.deepEqual(await p.locator('.hero-image').evaluate(image=>[image.naturalWidth,image.naturalHeight]),[1280,853]);
 assert.equal(await p.locator('.hero-image-placeholder').count(),0);
 assert.ok(Math.abs(illustration.width/illustration.height-1280/853)<.01,'the image is not cropped or stretched');
 if(p.viewportSize().width>600)assert.ok(illustration.x>=copyBounds.x+copyBounds.width,'desktop image is to the right of the copy');
 else assert.ok(illustration.y>=copyBounds.y+copyBounds.height,'mobile image stacks below the copy');
 assert.equal(await p.locator('.home-main .scheme-card').count(),0,'Discover cards belong on the separate tab');
 assert.equal(await p.locator('.category-tile').count(),10);
 await checkFooter(p);
 assert.equal(await p.locator('.hero .eyebrow').textContent(),'For you. For your family. For a better tomorrow.');
 assert.equal(await p.getByText('For you. For your family. For a better tomorrow.',{exact:true}).count(),1,'tagline appears only in the hero');
 assert.equal(await p.locator('.site-disclaimer').textContent(),'Nedaam is not a government website. Matching is guidance, not a guarantee of eligibility or approval. Always confirm current terms with the department.');
 assert.equal(await p.locator('nav [data-view="discover"]').isVisible(),true);
 assert.equal(await p.locator('.account-menu [data-action="language"]').isVisible(),false);
 const avatar=p.getByLabel('Account menu',{exact:true});
 await avatar.focus();await p.keyboard.press('Enter');
 await p.locator('.account-session a').waitFor();
 for(const selector of ['a','[data-view="saved"]','[data-action="language"]'])assert.equal(await p.locator('.account-menu '+selector).isVisible(),true);
 assert.ok((await p.locator('.account-menu a').getAttribute('href')).includes('/auth/login'));
 await checkAccountMenu(p);
 await p.keyboard.press('Escape');
 assert.equal(await p.locator('.account-menu').evaluate(el=>el.open),false);
 assert.equal(await avatar.evaluate(el=>el===document.activeElement),true);
 await avatar.click();await p.locator('.hero').click({position:{x:1,y:1}});
 assert.equal(await p.locator('.account-menu').evaluate(el=>el.open),false,'outside click closes avatar menu');
 await avatar.click();await p.keyboard.press('Tab');
 assert.equal(await p.locator('.account-menu [data-action="language"]').evaluate(el=>el===document.activeElement),true);
 await p.locator('nav [data-view="discover"]').focus();
 assert.equal(await p.locator('.account-menu').evaluate(el=>el.open),false,'focus leaving closes avatar menu');
}

try{
 await checkBranding(browser,base);
 await checkThemes(browser,base);
 await checkLoading(browser,base);
 await checkSearch(browser,base);
 await checkAccountAvatar(browser,base);
 const before=await (await context.request.get(base+'/api/catalogue')).json();
 assert.deepEqual(before.sources.map(s=>s.id),live?SOURCES.map(s=>s.id):['pension']);
 assert.equal(before.sources[0].url,'https://welfarepension.lsgkerala.gov.in/index.aspx');
 let crawlPosts=0;page.on('request',r=>{if(r.url().endsWith('/api/refresh')&&r.method()==='POST')crawlPosts++;});
 await page.goto(base);await checkLanding(page);
 await page.reload();await checkLanding(page);
 assert.equal(await page.locator('[data-action="refresh-source"]').count(),0);
 assert.equal(crawlPosts,0);
 const afterLoad=await (await context.request.get(base+'/api/catalogue')).json();
 assert.equal(afterLoad.refresh.runId,before.refresh.runId,'loading/reloading must not start a crawl');
 await page.screenshot({path:'artifacts/screenshots/manual-before-refresh.png',fullPage:true});
 assert.equal((await context.request.post(base+'/api/refresh',{data:{action:'start'}})).status(),410);
 const data=await (await context.request.get(base+'/api/catalogue')).json();
 assert.equal(data.refresh.mode,'owner-manual');
 assert.ok(['completed','partial'].includes(data.refresh.status));
 if(!live){assert.equal(data.refresh.status,'completed');assert.equal(data.schemes.length,5);}
 if(data.refresh.status==='failed')assert.equal(data.generatedAt,before.generatedAt,'failed refresh preserves last good data');
 await page.locator('footer [data-view="sources"]').click();
 await assertSourcesPage(page,data.sources);
 await page.screenshot({path:'artifacts/screenshots/sources-websites.png',fullPage:true});
 await checkSourceStates(browser,base,data);
 await checkBookmarks(browser,base,data);
 await checkSchemeDetails(browser,base,data);
 await checkEmptySections(browser,base);
 await checkSourceContent(browser,base);
 await checkApplicationSections(browser,base);
 await checkSchemeDialog(browser,base,data);
 await checkNotes(browser,base,data);
 await checkLsgTranslations(browser,base,data);
 if(data.schemes.length){
  await page.locator('nav [data-view="discover"]').click();assert.equal(await page.locator('.scheme-card').count(),data.schemes.length);
  assert.equal(await page.locator('.manual-refresh').count(),0);
  // Check actual scheme content, not just translated interface labels.
  for(const lang of ['en','ml']){
   if(await page.locator('html').getAttribute('lang')!==lang)await accountAction(page,'[data-action="language"]');
   for(const s of data.schemes){
    const title=page.locator('.scheme-card h3 button[data-id="'+s.id+'"]');
    assert.equal(await title.textContent(),s.title[lang]||s.title.en||s.title.ml);
    const card=title.locator('xpath=ancestor::article');
    assert.equal(await card.locator('.card-summary').textContent(),s.summary[lang]||s.summary.en||s.summary.ml);
    assert.equal(await card.locator('.card-translation').count(),0,'scheme cards must not show AI translation badges');
    if(!live){assert.ok(s.title[lang]&&s.summary[lang]);assert.equal(await card.locator('.original-language-note').count(),0);}
   }
   const s=data.schemes[0];await page.locator('.scheme-card h3 button').first().click();
   assert.equal(await page.locator('#dialog-title').textContent(),s.title[lang]||s.title.en||s.title.ml);
   assert.deepEqual(await page.locator('.source-body-block').allTextContents(),schemeReading(s,lang).blocks.map(b=>b.text));
   assert.equal(await page.locator('.evidence-panel,.private-note-section,#private-note,[data-action="detail-finder"],.criteria-original').count(),0);
   assert.equal(await page.locator('.detail-badges .status').count(),0,'browsing without a profile is not a matching result');
   assert.doesNotMatch(await page.locator('#dialog').textContent(),/Translated source excerpt|Rules last verified|complete current eligibility criteria|Your private note/);
   if(!live){
    assert.equal(await page.locator('.criteria-section .source-excerpt').textContent(),s.criteriaText[lang]);
    assert.deepEqual(await page.locator('.amount-history thead th').allTextContents(),s.collectedDetails.find(d=>d.kind==='amount'&&d.language===lang).table.headers);
    assert.equal(await page.locator('.detail-links a').first().getAttribute('href'),s.applicationUrls[lang]);
    assert.equal(await page.locator('.detail-links a').last().getAttribute('href'),s.criteriaUrls[lang]);
   }
   await page.locator('[data-action="close-dialog"]').click();
   await page.reload();await page.locator('.scheme-card').first().waitFor();
   assert.equal(await page.locator('html').getAttribute('lang'),lang,'language choice survives reload');
  }
  await accountAction(page,'[data-action="language"]');
  await page.locator('.scheme-card h3 button').first().click();await page.getByRole('heading',{name:'Your next steps'}).waitFor();
  assert.equal(await page.locator('#private-note').count(),0);
  await page.getByRole('button',{name:'Close',exact:true}).click();
  for(const width of [1440,390]){
   await page.setViewportSize({width,height:1000});
   for(const lang of ['en','ml']){
    if(await page.locator('html').getAttribute('lang')!==lang)await accountAction(page,'[data-action="language"]');
    await checkFinder(page);
   }
  }
  await accountAction(page,'[data-action="language"]');
  await page.setViewportSize({width:1440,height:1000});
 }
 await accountAction(page,'[data-view="saved"]');await page.getByRole('heading',{name:'Keep a little support close.'}).waitFor();
 assert.equal((await context.request.get(base+'/api/saved')).status(),401);
 assert.equal((await context.request.get(base+'/api/not-real')).status(),404);
 assert.equal((await context.request.get(base+'/missing-page')).status(),404);
 for(const width of [1440,390,360]){
  await page.setViewportSize({width,height:900});
  for(const lang of ['en','ml']){
   if(await page.locator('html').getAttribute('lang')!==lang)await accountAction(page,'[data-action="language"]');
   await checkSavedGuest(page);
  }
 }
 await accountAction(page,'[data-action="language"]');
 for(const width of [390,360]){
  await page.setViewportSize({width,height:844});await page.goto(base);await checkLanding(page);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no English mobile overflow');
  await page.screenshot({path:`artifacts/screenshots/manual-${width}.png`,fullPage:true});
  await accountAction(page,'[data-action="language"]');assert.equal(await page.locator('html').getAttribute('lang'),'ml');
  await checkFooter(page);
  assert.equal(await page.locator('.hero .eyebrow').textContent(),'നിങ്ങൾക്കായി. കുടുംബത്തിനായി. നല്ലൊരു നാളേക്കായി.');
  assert.equal(await page.getByText('നിങ്ങൾക്കായി. കുടുംബത്തിനായി. നല്ലൊരു നാളേക്കായി.',{exact:true}).count(),1);
  assert.equal(await page.locator('.hero-description').textContent(),'നിങ്ങൾക്കും കുടുംബത്തിനും സഹായകരമായേക്കാവുന്ന കേരള സർക്കാർ പദ്ധതികൾ കണ്ടെത്താം.');
  assert.equal(await page.locator('.home-main .privacy-caption,.home-main .how-steps').count(),0);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no Malayalam mobile overflow');
  const menuBounds=await page.locator('.account-dropdown').boundingBox();
  assert.ok(menuBounds.x>=0&&menuBounds.x+menuBounds.width<=width,'avatar menu fits mobile viewport');
  assert.equal(await page.locator('.account-menu [data-view="saved"]').isVisible(),true);
  assert.equal(await page.locator('[data-view="how"]').count(),0);
  await page.screenshot({path:`artifacts/screenshots/manual-ml-${width}.png`,fullPage:true});
  await accountAction(page,'[data-action="language"]');
 }
 if(!live){
  const a=await browser.newContext(),b=await browser.newContext();await a.request.post(base+'/__test/signin?user=alice');await b.request.post(base+'/__test/signin?user=bob');
  // Keep existing private data intact even though the scheme note editor is removed.
  const existing=await (await a.request.get(base+'/api/saved')).json();
  const seeded=await a.request.put(base+'/api/saved/'+data.schemes[0].id,{headers:{Origin:base},data:{version:existing.items.find(i=>i.schemeId===data.schemes[0].id)?.version||0,note:'<img src=x onerror=alert(1)> Private pension reminder'}});
  assert.equal(seeded.status(),200);
  const p=await a.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(base+'/#discover');await p.locator('.scheme-card h3 button').first().click();
  assert.equal(await p.locator('#private-note,.private-note-section,#note-form').count(),0);
  await p.locator('[data-action="language"]').evaluate(button=>button.click());
  assert.equal(await p.locator('#dialog-title').textContent(),data.schemes[0].title.ml);
  await p.locator('[data-action="language"]').evaluate(button=>button.click());
  assert.equal(await p.locator('#dialog-title').textContent(),data.schemes[0].title.en);
  await p.locator('#dialog .note-button').click();
  await p.locator('#private-note').fill('<img src=x onerror=alert(1)> Private pension reminder updated through note icon');
  await p.locator('#note-form [type=submit]').click();await p.getByText('Note saved.',{exact:true}).waitFor();
  const own=await (await a.request.get(base+'/api/saved')).json(),other=await (await b.request.get(base+'/api/saved')).json();assert.ok(own.items[0].note.includes('Private pension reminder'));assert.equal(other.items.length,0);
  await p.reload();await accountAction(p,'[data-view="saved"]');await p.locator('.note-preview').waitFor();assert.equal(await p.locator('.note-preview img').count(),0);
  for(const width of [1440,390]){
   await p.setViewportSize({width,height:900});
   for(const lang of ['en','ml']){
    if(await p.locator('html').getAttribute('lang')!==lang)await accountAction(p,'[data-action="language"]');
    assert.equal(await p.locator('.page-heading h1').textContent(),messages[lang].savedTitle);
    assert.equal(await p.locator('.page-heading p').count(),0,'signed-in Saved heading has no subtitle');
    assert.ok((await p.locator('.note-preview').textContent()).includes('Private pension reminder'));
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   }
  }
  await accountAction(p,'[data-action="language"]');
  await openAccount(p);
  assert.equal(await p.locator('.account-menu [data-action="logout"]').isVisible(),true);
  assert.equal(await p.locator('.account-menu a').textContent(),'Your Sign-ins');
  await checkAccountMenu(p);
  assert.equal(await p.locator('.scheme-card h3 button').textContent(),data.schemes[0].title.en);
  await accountAction(p,'[data-action="language"]');assert.equal(await p.locator('.scheme-card h3 button').textContent(),data.schemes[0].title.ml);
  await a.close();await b.close();
  const fallbackContext=await browser.newContext(),fallbackPage=await fallbackContext.newPage();
  fallbackPage.on('pageerror',e=>errors.push(e.message));
  const fallback=structuredClone(data);
  for(const s of fallback.schemes){for(const field of ['title','summary','sourceText','criteriaText'])s[field].en='';s.collectedDetails=s.collectedDetails.filter(d=>d.language==='ml');}
  await fallbackPage.route('**/api/catalogue',route=>route.fulfill({json:fallback}));
  await fallbackPage.goto(base+'/#discover');await fallbackPage.locator('.scheme-card').first().waitFor();
  assert.equal(await fallbackPage.locator('.scheme-card h3 button').first().textContent(),fallback.schemes[0].title.ml);
  assert.equal(await fallbackPage.locator('.original-language-note').count(),5);
  await fallbackPage.locator('.scheme-card h3 button').first().click();
  assert.equal(await fallbackPage.locator('.criteria-section .source-excerpt').textContent(),fallback.schemes[0].criteriaText.ml);
  assert.equal(await fallbackPage.locator('.amount-history .translation-notice').count(),1);
  await fallbackContext.close();
  const translatedContext=await browser.newContext(),translatedPage=await translatedContext.newPage(),translated=translatedCatalogue();
  translatedPage.on('pageerror',e=>errors.push(e.message));
  await translatedPage.route('**/api/catalogue',route=>route.fulfill({json:translated}));
  await translatedPage.goto(base+'/#discover');await translatedPage.locator('.scheme-card').first().waitFor();
  assert.equal(await translatedPage.locator('.card-translation').count(),0);
  assert.doesNotMatch(await translatedPage.locator('.cards').textContent(),/AI-translated|AI പരിഭാഷ/);
  for(const s of translated.schemes){
   const button=translatedPage.locator('.scheme-card h3 button[data-id="'+s.id+'"]');
   assert.equal(await button.textContent(),s.title.en);await button.click();
   assert.deepEqual(await translatedPage.locator('.source-body-block').allTextContents(),schemeReading(s,'en').blocks.map(b=>b.text));
   assert.equal(await translatedPage.locator('.scheme-detail > section').first().locator('.translation-notice').count(),0);
   assert.doesNotMatch(await translatedPage.locator('#dialog').textContent(),/AI-translated|AI പരിഭാഷ|AI ഉപയോഗിച്ച്/);
   assert.equal(await translatedPage.locator('.evidence-panel,.criteria-original,.private-note-section').count(),0);
   assert.equal(await translatedPage.locator('.criteria-section .source-excerpt').textContent(),s.criteriaText.en);
   await translatedPage.locator('[data-action="close-dialog"]').click();
  }
  await accountAction(translatedPage,'[data-action="language"]');
  assert.equal(await translatedPage.locator('.card-translation').count(),0);
  assert.equal(await translatedPage.locator('.scheme-card h3 button').first().textContent(),translated.schemes[0].title.ml);
  for(const width of [390,360]){
   await translatedPage.setViewportSize({width,height:844});
   for(let i=0;i<2;i++){
    await accountAction(translatedPage,'[data-action="language"]');
    assert.ok(await translatedPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'translated mobile cards must not overflow');
   }
  }
  await translatedContext.close();
 }
 for(const retired of ['how','privacy']){
  await page.goto(base+'/#'+retired);
  await page.locator('.hero').waitFor();
  assert.equal(await page.locator('.how-steps,[data-view="how"],[data-view="privacy"],.text-page').count(),0,'retired pages fall back to home');
  assert.equal(new URL(page.url()).hash,'');
  await accountAction(page,'[data-view="saved"]');
  await page.locator('.login-panel').waitFor();
  await page.evaluate(view=>{location.hash=view;},retired);
  await page.locator('.hero').waitFor();
  assert.equal(new URL(page.url()).hash,'');
  assert.equal(await page.locator('.account-menu').evaluate(el=>el.open),false);
 }
 assert.deepEqual(errors,[]);
 console.log(live?`Live snapshot UI/API checks passed: ${data.schemes.length} schemes, run ${data.runId}, coverage ${data.refresh.status}.`:'Bilingual scheme content, English translations without AI labels, preserved Malayalam originals, persistence/fallback, mobile layout, no runtime crawling and private notes checks passed.');
}finally{await browser.close();}
