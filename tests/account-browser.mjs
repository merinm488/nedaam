import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {messages} from '../web/i18n.js';

// Browser-only identity/photo fixtures; never signs in or writes private live data.
export async function checkAccountAvatar(browser,base){
 const context=await browser.newContext({viewport:{width:1440,height:900}});
 const page=await context.newPage(),errors=[],photoRequests=[];
 page.on('pageerror',error=>errors.push(error.message));
 const picture='https://lh3.googleusercontent.com/a/nedaam-test-photo=s96-c';
 const member={id:'avatar-test',name:'Test member',picture};
 let currentMember=member,broken=false,expired=false,logoutCount=0,releaseAccount;
 const accountReady=new Promise(resolve=>{releaseAccount=resolve;});
 await context.route('**/api/me',async route=>{
  await accountReady;
  await route.fulfill({json:{member:currentMember,loginURL:'/auth/login?redirect=/',logoutURL:'/auth/logout',accountURL:'/auth/account?redirect=/'}});
 });
 await context.route('**/api/saved',route=>route.fulfill(expired?{status:401,json:{error:'SIGN_IN_REQUIRED'}}:{json:{items:[]}}));
 await context.route('**/auth/logout',async route=>{
  assert.equal(route.request().method(),'POST');logoutCount++;currentMember=null;
  await route.fulfill({json:{ok:true}});
 });
 await context.route('https://*.googleusercontent.com/**',async route=>{
  photoRequests.push(route.request());
  await route.fulfill(broken?{status:404,body:'Not found'}:{contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" fill="#234e40"/><circle cx="48" cy="48" r="24" fill="#e7bf65"/></svg>'});
 });
 // The loopback dev server does not apply holm.json headers; exercise the real CSP here.
 if(!base.startsWith('https:')){
  const config=JSON.parse(await readFile(new URL('../holm.json',import.meta.url),'utf8'));
  await context.route(base+'/',async route=>{
   const response=await route.fetch();
   await route.fulfill({response,headers:{...response.headers(),'content-security-policy':config.web.headers[0].set['Content-Security-Policy']}});
  });
 }
 const summary=page.locator('.account-menu summary'),menu=page.locator('.account-menu');
 async function openMenu(){if(!await menu.evaluate(el=>el.open))await summary.click();}
 async function loadedPhoto(){
  await page.locator('.account-avatar.is-loaded').waitFor();
  assert.equal(await page.locator('.account-avatar').getAttribute('src'),picture);
  assert.ok(await page.locator('.account-avatar').evaluate(img=>img.complete&&img.naturalWidth>0));
  assert.equal(await summary.locator('.icon').isVisible(),false);
 }
 async function fallback(){
  assert.equal(await page.locator('.account-avatar').count(),0);
  assert.equal(await summary.locator('.icon').isVisible(),true);
 }
 try{
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await summary.waitFor();await fallback();
  await summary.focus();await summary.press('Enter');
  const before=await summary.boundingBox();
  releaseAccount();await loadedPhoto();
  assert.equal(await summary.evaluate(el=>el===document.activeElement),true,'account loading preserves focus');
  assert.equal(await menu.evaluate(el=>el.open),true,'account loading preserves the open menu');
  assert.deepEqual(await summary.boundingBox(),before,'photo does not change the avatar button layout');
  assert.equal(await page.getByRole('link',{name:'Your Sign-ins',exact:true}).getAttribute('href'),'/auth/account?redirect=/');
  for(const width of [1440,390]){
   await page.setViewportSize({width,height:900});
   for(const lang of ['en','ml']){
    if(await page.locator('html').getAttribute('lang')!==lang){await openMenu();await menu.locator('[data-action="language"]').click();}
    await loadedPhoto();await openMenu();
    assert.equal(await page.getByRole('link',{name:messages[lang].account,exact:true}).count(),1);
    for(const theme of ['light','dark']){
     await menu.locator(`[data-theme="${theme}"]`).click();await loadedPhoto();
     const bounds=await summary.boundingBox();assert.equal(bounds.width,44);assert.equal(bounds.height,44);
     assert.equal(await page.locator('.account-avatar').evaluate(img=>getComputedStyle(img).objectFit),'cover');
    }
    await menu.locator('[data-view="saved"]').click();await loadedPhoto();
    await page.locator('.brand').click();await loadedPhoto();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   }
  }
  assert.ok(photoRequests.length>0);
  assert.ok(photoRequests.every(request=>!request.headers().referer),'no page referrer is sent with Google photos');
  await openMenu();await menu.locator('[data-action="logout"]').click();
  await page.waitForFunction(()=>!!document.querySelector('.account-session a[href^="/auth/login"]'));
  assert.equal(logoutCount,1);await fallback();
  for(const value of [undefined,'https://untrusted.example/photo','javascript:alert(1)']){
   currentMember={...member,picture:value};await page.reload();
   await page.locator('.account-session a[href^="/auth/account"]').waitFor({state:'attached'});await fallback();
  }
  broken=true;currentMember=member;await page.reload();
  await page.locator('.account-session a[href^="/auth/account"]').waitFor({state:'attached'});
  await page.waitForFunction(()=>!document.querySelector('.account-avatar'));await fallback();
  await openMenu();await menu.locator('[data-view="saved"]').click();await fallback();
  broken=false;expired=true;await page.reload();
  await page.waitForFunction(()=>!!document.querySelector('.account-session a[href^="/auth/login"]'));await fallback();
  assert.deepEqual(errors,[]);
 }finally{releaseAccount();await context.close();}
}
