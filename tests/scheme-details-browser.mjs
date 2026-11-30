import assert from 'node:assert/strict';
import { historyTable } from '../web/lib/tables.js';
import { requiresApplication } from '../web/lib/application.js';
import { criteriaContent,detailsForLanguage,localize } from '../web/lib/localization.js';
import { messages } from '../web/i18n.js';

const lines=text=>text.split(/\n+/).map(s=>s.trim()).filter(Boolean);
async function assertReading(locator,text){
 const items=lines(text);
 if(items.length>1&&items.every(line=>/^\d+\s*[.)]/.test(line))){
  assert.deepEqual(await locator.locator('li').allTextContents(),items.map(line=>line.replace(/^\d+\s*[.)]\s*/,'')));
  assert.equal(await locator.evaluate(el=>getComputedStyle(el).maxHeight),'none','criteria/checklists are not trapped in a nested scroll box');
 }else assert.equal(await locator.textContent(),text);
}
export async function checkSchemeDetails(browser,base,catalogue){
 for(const width of [1440,390])for(const lang of ['en','ml']){
  const context=await browser.newContext({viewport:{width,height:900}});
  await context.addInitScript(lang=>localStorage.setItem('nedaam-language',lang),lang);
  try{
   const page=await context.newPage();await page.goto(base+'/#discover');
   for(const scheme of catalogue.schemes){
    await page.locator('.scheme-card h3 button[data-id="'+scheme.id+'"]').click();
    assert.equal(await page.locator('.detail-badges .status').count(),0);
    assert.equal(await page.locator('#scheme-note').isVisible(),false,'notes are collapsed until their icon is used');
    assert.equal(await page.locator('#dialog .note-button').evaluate(el=>el.previousElementSibling.classList.contains('bookmark-button')),true);
    const application=requiresApplication(scheme);
    assert.equal(await page.locator('.application-section').count(),application?1:0);
    assert.equal(await page.getByRole('heading',{name:messages[lang].application,exact:true}).count(),application?1:0);
    assert.equal(await page.locator('.deadline-notice').count(),application&&scheme.deadline?1:0);
    assert.equal(await page.locator('.detail-links a.button.primary').count(),2);
    const links=await page.locator('.detail-links a').evaluateAll(els=>els.map(el=>{const css=getComputedStyle(el),rect=el.getBoundingClientRect();return {background:css.backgroundColor,color:css.color,padding:css.padding,border:css.border,radius:css.borderRadius,font:css.fontSize,width:rect.width,height:rect.height};}));
    assert.deepEqual(links[0],links[1],'official links have identical button styles and dimensions');
    assert.equal(await page.locator('#dialog [data-action="detail-finder"],.evidence-panel,.private-note-section,#note-form').count(),0);
    const criteria=criteriaContent(scheme,lang).trim();
    const criterionDetails=detailsForLanguage(scheme.collectedDetails,lang).filter(d=>d.kind==='criteria'&&d.text.trim());
    assert.equal(await page.locator('.criteria-section').count(),criteria||criterionDetails.length?1:0,'missing criteria omit the entire section');
    if(criteria)await assertReading(page.locator('.criteria-section > .source-excerpt'),criteria);
    const histories=detailsForLanguage(scheme.collectedDetails,lang).filter(d=>d.kind==='amount');
    const tables=histories.map(historyTable).filter(Boolean);
    assert.equal(await page.locator('.history-table').count(),tables.length);
    for(let i=0;i<tables.length;i++){
     const table=page.locator('.history-table').nth(i);
     assert.deepEqual(await table.locator('thead th').allTextContents(),tables[i].headers);
     assert.deepEqual(await table.locator('tbody tr').evaluateAll(rows=>rows.map(row=>[...row.cells].map(cell=>cell.textContent))),tables[i].rows);
    }
    const docs=detailsForLanguage(scheme.collectedDetails,lang).filter(d=>d.kind==='documents');
    for(let i=0;i<docs.length;i++)await assertReading(page.locator('.documents-section .source-excerpt').nth(i),docs[i].text);
    if(docs.length)assert.equal(await page.locator('.documents-section .source-excerpt').count(),docs.length);
    assert.equal(await page.locator('.documents-section').count(),docs.some(d=>d.text.trim())||scheme.documents.some(d=>localize(d,lang).trim())?1:0,'missing documents omit the entire section');
    for(const key of ['criteriaUnavailable','documentsUnknown'])assert.ok(!(await page.locator('#dialog').innerText()).includes(messages[lang][key]));
    assert.equal(await page.locator('#dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true,'scheme details fit the viewport');
    await page.locator('[data-action="close-dialog"]').click();
   }
  }finally{await context.close();}
 }
}
