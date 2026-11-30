import assert from 'node:assert/strict';
import { messages } from '../web/i18n.js';

export async function checkSchemeDialog(browser,base,catalogue){
 if(!catalogue.schemes.length)return;
 for(const width of [1440,390])for(const lang of ['en','ml'])for(const theme of ['light','dark']){
  const context=await browser.newContext({viewport:{width,height:900},hasTouch:width===390});
  await context.addInitScript(({lang,theme})=>{localStorage.setItem('nedaam-language',lang);localStorage.setItem('nedaam-theme',theme);},{lang,theme});
  // Simulate a future source adding columns and rows without changing application code.
  const data=structuredClone(catalogue),scheme=data.schemes[0];
  const headers=lang==='en'?['Serial number','Pension type','Effective date','Amount','Extra benefit','New source column']:['ക്രമ നമ്പർ','പെൻഷൻ തരം','തീയതി','തുക','അധിക ആനുകൂല്യം','പുതിയ നിര'];
  const rows=[['1','Pension · variant','01/01/2026','2000','0','New data'],['2','<img src=x onerror=alert(1)>','01/02/2026','2500'],['3','New pension','01/03/2026','3000','100','More data','Additional unlabelled value']];
  scheme.collectedDetails=[{kind:'amount',label:'Future source fixture',language:lang,text:'Fallback should not override structured cells.',table:{headers,rows}}];
  await context.route('**/api/catalogue',route=>route.fulfill({json:data}));
  try{
   const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
   await page.goto(base+'/#discover');
   const open=async()=>{await page.locator('.scheme-card h3 button[data-id="'+scheme.id+'"]').click();await page.locator('#dialog[open]').waitFor();};
   await open();
   await page.locator('.dialog-header').click({position:{x:4,y:4}});
   assert.equal(await page.locator('#dialog').evaluate(el=>el.open),true,'clicks inside the scheme do not dismiss it');
   const title=await page.locator('#dialog-title').boundingBox();
   await page.mouse.move(title.x+5,title.y+5);await page.mouse.down();await page.mouse.move(1,1);await page.mouse.up();
   assert.equal(await page.locator('#dialog').evaluate(el=>el.open),true,'dragging text out of the dialog does not dismiss it');
   await page.locator('.amount-history > summary').click();
   const table=page.locator('.history-table');
   assert.deepEqual(await table.locator('thead th').allTextContents(),[...headers,messages[lang].tableColumn+' 7']);
   assert.equal(await table.locator('tbody tr').count(),3);
   for(let i=0;i<rows.length;i++)assert.deepEqual(await table.locator('tbody tr').nth(i).locator('td').allTextContents(),Array.from({length:7},(_,column)=>rows[i][column]??''));
   assert.equal(await table.locator('img').count(),0,'source values remain text, not markup');
   assert.equal(await table.getAttribute('lang'),lang);
   const alignment=await table.evaluate(el=>{
    const headers=[...el.querySelectorAll('thead th')].map(cell=>cell.getBoundingClientRect());
    return [...el.querySelectorAll('tbody tr')].every(row=>[...row.cells].every((cell,index)=>{const bounds=cell.getBoundingClientRect();return Math.abs(bounds.x-headers[index].x)<1&&Math.abs(bounds.width-headers[index].width)<1;}));
   });
   assert.equal(alignment,true,'each value aligns with its heading, including added columns');
   assert.equal(await page.locator('#dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true,'wide tables scroll inside their container instead of overflowing the dialog');
   const wrap=page.locator('.history-table-wrap');await wrap.focus();
   await page.keyboard.press('ArrowRight');
   if(width===390)assert.ok(await wrap.evaluate(el=>el.scrollWidth>el.clientWidth),'extra columns are horizontally scrollable on mobile');
   const hash=new URL(page.url()).hash;
   if(width===390)await page.touchscreen.tap(1,1);else await page.mouse.click(1,1);
   assert.equal(await page.locator('#dialog').evaluate(el=>el.open),false,'a click/tap on the backdrop closes the scheme');
   assert.equal(new URL(page.url()).hash,hash,'dismissal does not activate a page link behind the backdrop');
   await open();await page.keyboard.press('Escape');assert.equal(await page.locator('#dialog').evaluate(el=>el.open),false);
   await open();await page.locator('[data-action="close-dialog"]').click();assert.equal(await page.locator('#dialog').evaluate(el=>el.open),false);
   assert.match(await page.locator('.catalogue-updated').textContent(),new RegExp('^'+messages[lang].lastUpdated+':'));
   if(lang==='en')assert.doesNotMatch(await page.locator('.catalogue-updated').textContent(),/Catalogue updated/);
   assert.deepEqual(errors,[]);
  }finally{await context.close();}
 }
}
