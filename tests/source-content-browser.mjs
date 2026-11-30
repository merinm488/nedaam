import assert from 'node:assert/strict';
import { bilingualCatalogue } from './pension-fixtures.js';
import { structureFromBlocks } from '../web/lib/source-content.js';
import { messages } from '../web/i18n.js';
export async function checkSourceContent(browser,base){
 const catalogue=bilingualCatalogue(),template=catalogue.schemes[0];
 catalogue.schemes=['headed','unheaded','legacy','unclassified'].map((kind,index)=>{
  const scheme={...structuredClone(template),id:'content-fixture-'+kind,sourceId:'kerala',scope:['state','unknown','central',undefined][index],sourceText:{en:'',ml:''},sourceStructure:{},summary:{en:'Short fixture card summary.',ml:'ചെറിയ പരിശോധനാ സംഗ്രഹം.'},collectedDetails:[],documents:[],steps:[],criteriaText:{en:'Inferred repetition must not be shown.',ml:'ആവർത്തനം കാണിക്കരുത്.'},criteriaExcerpt:'Inferred repetition must not be shown.'};
  for(const language of ['en','ml']){
   const blocks=[{kind:'p',text:language==='en'?'First full paragraph.':'ആദ്യ പൂർണ്ണ ഖണ്ഡിക.'},{kind:'p',text:language==='en'?'Second full paragraph.':'രണ്ടാം പൂർണ്ണ ഖണ്ഡിക.'},...(kind==='headed'?[{kind:'heading',text:language==='en'?'Key Approaches of the Initiative':'പദ്ധതിയുടെ പ്രധാന സമീപനങ്ങൾ'}]:[]),...Array.from({length:16},(_,i)=>({kind:'p',text:language==='en'?`Later paragraph ${i}. Complete official fixture information.`:`പിന്നീടുള്ള ഖണ്ഡിക ${i}. പൂർണ്ണ പരിശോധനാ വിവരങ്ങൾ.`})),...(kind==='headed'?[{kind:'heading',text:language==='en'?'Key Services for Survivors':'പ്രധാന സേവനങ്ങൾ'},{kind:'li',text:'<img src=x onerror=alert(1)> is text, not markup.'}]:[]),{kind:'p',text:language==='en'?'Final paragraph. Pilot districts only.':'അവസാന ഖണ്ഡിക. പരീക്ഷണ ജില്ലകളിൽ മാത്രം.'}];
   scheme.sourceText[language]=blocks.map(b=>b.text).join('\n\n');scheme.sourceStructure[language]=structureFromBlocks(scheme.sourceText[language],blocks);
  }
  if(kind==='legacy')delete scheme.sourceStructure;
  return scheme;
 });
 for(const width of [1440,390])for(const language of ['en','ml']){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));await context.addInitScript(lang=>localStorage.setItem('nedaam-language',lang),language);
  await context.route('**/api/catalogue',route=>route.fulfill({json:catalogue}));
  try{
   await page.goto(base+'/#discover');await page.locator('.scheme-card').first().waitFor();
   for(const scheme of catalogue.schemes){
    const card=page.locator('.scheme-card').filter({has:page.locator('button[data-action="detail"][data-id="'+scheme.id+'"]')});
    assert.equal(await card.locator('.card-summary').textContent(),scheme.summary[language]);
    const scope=['state','central'].includes(scheme.scope)?[messages[language][scheme.scope]]:[];
    assert.deepEqual(await card.locator('.scope-tag').allTextContents(),scope,'only confirmed types appear on cards');
    await page.locator('.scheme-card h3 button[data-id="'+scheme.id+'"]').click();
    const dialog=page.locator('#dialog[open]'),blocks=dialog.locator('.source-body-block');
    const normalize=text=>text.replace(/\s+/g,' ').trim();
    assert.equal(normalize((await blocks.allTextContents()).join(' ')),normalize(scheme.sourceText[language]));
    assert.equal(await dialog.locator('.criteria-section,.documents-section').count(),0);
    assert.equal(await dialog.locator('.source-section h3').count(),scheme.id.endsWith('headed')&&!scheme.id.endsWith('unheaded')?2:0);
    assert.equal(await dialog.locator('img').count(),0,'source text must be escaped');
    assert.equal(await dialog.locator('.scope-note').count(),0,'no classification explanation');
    assert.deepEqual(await dialog.locator('.detail-badges > .tag').allTextContents(),scope,'unknown or absent types leave no badge');
    assert.doesNotMatch(await dialog.innerText(),/Scheme type unconfirmed|Classified as|classification has not been confirmed|പദ്ധതിയുടെ തരം സ്ഥിരീകരിച്ചിട്ടില്ല/);
    await blocks.last().scrollIntoViewIfNeeded();assert.ok(await blocks.last().isVisible());
    assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await page.locator('[data-action="close-dialog"]').click();
   }
   assert.deepEqual(errors,[]);
  }finally{await context.close();}
 }
}
