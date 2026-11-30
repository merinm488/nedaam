import assert from 'node:assert/strict';
import { messages } from '../web/i18n.js';

async function assertFilledNote(page,note){
 const originalTheme=await page.evaluate(()=>window.nedaamTheme.get());
 for(const theme of ['light','dark']){
  await page.evaluate(theme=>window.nedaamTheme.set(theme),theme);
  const styles=await note.evaluate(el=>{
   const appearance=button=>{
    const style=getComputedStyle(button);
    return {color:style.color,background:style.backgroundColor,border:style.borderColor,fill:getComputedStyle(button.querySelector('svg path')).fill};
   };
   return {note:appearance(el),bookmark:appearance(el.previousElementSibling)};
  });
  assert.deepEqual(styles.note,styles.bookmark,'saved note matches the filled bookmark in '+theme+' mode');
  assert.equal(styles.note.fill,styles.note.color);
 }
 await page.evaluate(theme=>window.nedaamTheme.set(theme),originalTheme);
}
async function assertEmptyNote(note){
 assert.equal(await note.locator('svg path').evaluate(el=>getComputedStyle(el).fill),'none','empty notes keep an outline icon');
}

// All member/note responses are browser fixtures, including when testing the live host.
// Never write to a real visitor's saved schemes.
export async function checkNotes(browser,base,catalogue){
 if(!catalogue.schemes.length)return;
 const scheme=catalogue.schemes[0],id=scheme.id;
 for(const width of [1440,390])for(const lang of ['en','ml']){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage(),errors=[];
  await context.addInitScript(lang=>localStorage.setItem('nedaam-language',lang),lang);
  // The caller already fetched the catalogue. Keep note-state tests independent
  // of repeated upstream catalogue requests (especially on the live host).
  await context.route('**/api/catalogue',route=>route.fulfill({json:catalogue}));
  let saved=null,fail=null,writes=0;
  page.on('pageerror',e=>errors.push(e.message));
  await context.route('**/api/me',route=>route.fulfill({json:{member:{id:'note-fixture'},loginURL:'/auth/login',accountURL:'/auth/account',logoutURL:'/auth/logout'}}));
  await context.route('**/api/saved**',async route=>{
   const request=route.request(),path=new URL(request.url()).pathname;
   if(path==='/api/saved')return route.fulfill({json:{items:saved?[saved]:[]}});
   assert.equal(path,'/api/saved/'+id);writes++;
   if(fail)return route.fulfill({status:fail,json:{error:fail===409?'VERSION_CONFLICT':'TEMPORARILY_UNAVAILABLE'}});
   if(request.method()==='DELETE'){saved=null;return route.fulfill({json:{removed:true}});}
   const input=request.postDataJSON();assert.equal(input.version,saved?.version||0);
   saved={schemeId:id,scheme,note:input.note,version:input.version+1};
   return route.fulfill({json:{item:saved}});
  });
  const cardNote=()=>page.locator('.scheme-card .note-button[data-id="'+id+'"]');
  const dialogNote=()=>page.locator('#dialog .note-button');
  const submit=()=>page.locator('#note-form [type=submit]');
  try{
   await page.goto(base+'/#discover');
   await cardNote().waitFor();
   assert.equal(await cardNote().getAttribute('aria-label'),messages[lang].addNote);
   await assertEmptyNote(cardNote());
   assert.equal(await cardNote().evaluate(el=>el.previousElementSibling.classList.contains('bookmark-button')),true);
   const bounds=await cardNote().boundingBox();assert.ok(bounds.width>=44&&bounds.height>=44);
   await cardNote().click();await page.locator('#private-note').waitFor();
   assert.equal(await dialogNote().getAttribute('aria-expanded'),'true');
   assert.equal(await page.locator('#private-note').inputValue(),'');
   assert.equal(await page.locator('#scheme-note').evaluate(el=>el.previousElementSibling.classList.contains('detail-badges')),true,'note editor is beside the top actions, not at the bottom');
   const draft='<img src=x onerror=alert(1)> Private note '+lang;
   await page.locator('#private-note').fill(draft);
   // Switching language preserves the draft instead of replacing it with the stored note.
   await page.locator('[data-action="language"]').evaluate(el=>el.click());
   assert.equal(await page.locator('#private-note').inputValue(),draft);
   await page.locator('[data-action="language"]').evaluate(el=>el.click());
   page.once('dialog',d=>d.dismiss());await dialogNote().click();
   assert.equal(await page.locator('#private-note').inputValue(),draft,'cancelled discard preserves the note');
   page.once('dialog',d=>d.dismiss());await page.locator('[data-action="close-dialog"]').click();
   assert.equal(await page.locator('#dialog').evaluate(el=>el.open),true);
   page.once('dialog',d=>d.dismiss());await page.mouse.click(1,1);
   assert.equal(await page.locator('#dialog').evaluate(el=>el.open),true,'backdrop dismissal also protects unsaved notes');
   assert.equal(await page.locator('#private-note').inputValue(),draft);
   // Save failures and conflicts must keep the editor and draft intact.
   for(const status of [503,409]){
    fail=status;await submit().click();await page.getByText(messages[lang][status===409?'conflict':'genericError'],{exact:true}).waitFor();
    assert.equal(await page.locator('#private-note').inputValue(),draft);assert.equal(saved,null);
    await assertEmptyNote(dialogNote());
    await page.waitForFunction(()=>!document.querySelector('#note-form [type=submit]').disabled);
   }
   fail=null;await submit().click();await page.getByText(messages[lang].noteSaved,{exact:true}).waitFor();
   assert.equal(saved.note,draft);assert.equal(saved.version,1);
   assert.equal(await page.locator('#private-note').getAttribute('data-saved'),draft);
   assert.equal(await page.locator('#dialog .bookmark-button').getAttribute('aria-pressed'),'true','adding a note saves the scheme too');
   assert.equal(await dialogNote().getAttribute('aria-label'),messages[lang].editNote);
   await assertFilledNote(page,dialogNote());
   await assertFilledNote(page,cardNote());
   assert.equal(await page.locator('#scheme-note img').count(),0,'note text is escaped');
   await dialogNote().click();assert.equal(await page.locator('#scheme-note').isVisible(),false);
   await dialogNote().click();assert.equal(await page.locator('#private-note').inputValue(),draft);
   await page.locator('#private-note').fill(draft+' edited');
   await submit().click();await page.waitForFunction(()=>document.querySelector('#private-note').dataset.saved.endsWith(' edited'));
   assert.equal(saved.version,2);assert.equal(saved.note,draft+' edited');
   await page.locator('[data-action="close-dialog"]').click();
   await page.reload();await cardNote().waitFor();
   await page.locator('.scheme-card .bookmark-button[data-id="'+id+'"][aria-pressed="true"]:enabled').waitFor();
   await assertFilledNote(page,cardNote());
   await cardNote().click();assert.equal(await page.locator('#private-note').inputValue(),draft+' edited');
   assert.equal(await page.evaluate(()=>JSON.stringify({...localStorage}).includes('Private note')),false);
   assert.equal(await page.locator('#dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
   await page.locator('[data-action="close-dialog"]').click();
   await page.locator('.account-menu summary').click();await page.locator('.account-menu [data-view="saved"]').click();
   await page.locator('.note-preview').click();assert.equal(await page.locator('#private-note').inputValue(),saved.note,'Saved preview opens the same editor');
   // Clearing the note restores its outline without removing the bookmark.
   await page.locator('#private-note').fill('');await submit().click();
   await page.waitForFunction(()=>document.querySelector('#private-note').dataset.saved==='');
   await assertEmptyNote(dialogNote());await assertEmptyNote(cardNote());
   assert.equal(await page.locator('#dialog .bookmark-button').getAttribute('aria-pressed'),'true');
   await page.locator('#private-note').fill(draft);await submit().click();
   await page.waitForFunction(()=>document.querySelector('#private-note').dataset.saved!=='');
   await assertFilledNote(page,dialogNote());
   // Removing a bookmark with a note requires confirmation.
   const prior=writes;page.once('dialog',d=>d.dismiss());await page.locator('#dialog .bookmark-button').click();assert.equal(writes,prior);
   page.once('dialog',d=>d.accept());await page.locator('#dialog .bookmark-button').click();
   await page.locator('#dialog .bookmark-button[aria-pressed="false"]').waitFor();assert.equal(saved,null);
   await assertEmptyNote(dialogNote());
   assert.deepEqual(errors,[]);
  }finally{await context.close();}
 }
 // Guests can discover the action, but cannot enter or save a private note.
 const context=await browser.newContext();
 await context.route('**/api/catalogue',route=>route.fulfill({json:catalogue}));
 await context.route('**/api/me',route=>route.fulfill({json:{member:null,loginURL:'/auth/login?redirect=/',accountURL:'/auth/account'}}));
 try{
  const page=await context.newPage();await page.goto(base+'/#discover');await page.locator('.scheme-card .note-button').first().click();
  await page.locator('#scheme-note a[href^="/auth/login"]').waitFor();
  assert.equal(await page.locator('#private-note,#note-form').count(),0);
 }finally{await context.close();}
 // An editor opened before private data arrives must not start with an empty version.
 const delayed=await browser.newContext();let release;
 await delayed.route('**/api/catalogue',route=>route.fulfill({json:catalogue}));
 const gate=new Promise(resolve=>{release=resolve;});
 await delayed.route('**/api/me',route=>route.fulfill({json:{member:{id:'delayed-note'},loginURL:'/auth/login'}}));
 await delayed.route('**/api/saved',async route=>{await gate;await route.fulfill({json:{items:[{schemeId:id,scheme,note:'Previously saved note',version:3}]}}).catch(()=>{});});
 try{
  const page=await delayed.newPage();await page.goto(base+'/#discover');await page.locator('.scheme-card .note-button[data-id="'+id+'"]').click();
  await page.locator('#scheme-note [data-note-pending]').waitFor();assert.equal(await page.locator('#private-note').count(),0);
  release();await page.locator('#private-note').waitFor();assert.equal(await page.locator('#private-note').inputValue(),'Previously saved note');
 }finally{release();await delayed.close();}
}
