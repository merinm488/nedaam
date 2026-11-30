import assert from 'node:assert/strict';
import {messages} from '../web/i18n.js';

// Browser-only member and bookmark API fixtures; no writes to live member storage.
export async function checkBookmarks(browser,base,catalogue){
 if(!catalogue.schemes.length)return;
 const scheme=catalogue.schemes[0],id=scheme.id;
 const context=await browser.newContext(),page=await context.newPage(),errors=[];
 let saved=null;
 page.on('pageerror',error=>errors.push(error.message));
 await context.route('**/api/me',route=>route.fulfill({json:{member:{id:'bookmark-test',name:'Test member'},loginURL:'/auth/login',logoutURL:'/auth/logout',accountURL:'/auth/account'}}));
 await context.route('**/api/saved**',async route=>{
  const request=route.request(),path=new URL(request.url()).pathname;
  if(path==='/api/saved')return route.fulfill({json:{items:saved?[saved]:[]}});
  assert.equal(path,'/api/saved/'+id);
  if(request.method()==='DELETE'){saved=null;return route.fulfill({json:{removed:true}});}
  assert.equal(request.method(),'PUT');
  const body=request.postDataJSON();
  saved={schemeId:id,note:body.note,version:body.version+1,scheme};
  await route.fulfill({json:{item:saved}});
 });
 async function openMenu(){
  const menu=page.locator('.account-menu');
  if(!await menu.evaluate(el=>el.open))await menu.locator('summary').click();
  return menu;
 }
 async function checkState(selector,isSaved,lang){
  await page.locator(`${selector}[aria-pressed="${isSaved}"]:not(:disabled)`).waitFor();
  const button=page.locator(selector);
  assert.equal(await button.getAttribute('aria-label'),messages[lang][isSaved?'removeSave':'save']);
  const style=await button.evaluate(el=>{
   const css=getComputedStyle(el),svg=getComputedStyle(el.querySelector('svg'));
   const luminance=color=>color.match(/[\d.]+/g).slice(0,3).map(Number).map(c=>c/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((sum,c,i)=>sum+c*[.2126,.7152,.0722][i],0);
   const foreground=luminance(css.color),background=luminance(css.backgroundColor);
   return {fill:svg.fill,color:css.color,background:css.backgroundColor,luminance:foreground,contrast:(Math.max(foreground,background)+.05)/(Math.min(foreground,background)+.05)};
  });
  if(isSaved){
   assert.equal(style.fill,style.color,'saved bookmark has a solid fill, not a pale interior');
   assert.ok(style.luminance<.06,'saved icon is dark in both themes');
   assert.ok(style.contrast>=4.5,'dark saved glyph contrasts clearly against its selected background');
  }else assert.equal(style.fill,'none','unsaved bookmark stays outlined');
  return style;
 }
 const card=`.scheme-card .bookmark-button[data-id="${id}"]`,detail='#dialog .bookmark-button';
 try{
  await page.goto(base+'/#discover');
  for(const width of [1440,390]){
   await page.setViewportSize({width,height:1000});
   for(const theme of ['light','dark'])for(const lang of ['en','ml']){
    let menu=await openMenu();
    if(await page.locator('html').getAttribute('lang')!==lang)await menu.locator('[data-action="language"]').click();
    menu=await openMenu();await menu.locator(`[data-theme="${theme}"]`).click();
    await page.keyboard.press('Escape');
    const unsaved=await checkState(card,false,lang),bounds=await page.locator(card).boundingBox();
    await page.locator(card).click();const selected=await checkState(card,true,lang);
    assert.notEqual(selected.background,unsaved.background);
    assert.deepEqual(await page.locator(card).boundingBox(),bounds,'saving does not change button geometry');
    await page.locator(card).hover();assert.deepEqual(await checkState(card,true,lang),selected,'hover preserves selected styling');
    await page.reload();await checkState(card,true,lang);
    await page.locator(`.scheme-card h3 button[data-id="${id}"]`).click();
    await checkState(detail,true,lang);
    await page.locator(detail).click();await checkState(detail,false,lang);
    await page.locator(detail).click();await checkState(detail,true,lang);
    await page.locator('[data-action="close-dialog"]').click();await checkState(card,true,lang);
    menu=await openMenu();await menu.locator('[data-view="saved"]').click();
    await checkState(card,true,lang);
    await page.locator(card).click();await page.locator('.saved-cards .empty-state').waitFor();
    assert.equal(saved,null);
    await page.locator('nav [data-view="discover"]').click();await checkState(card,false,lang);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   }
  }
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
}
