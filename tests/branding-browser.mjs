import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { hash } from '../scripts/lib/files.mjs';

export async function checkBranding(browser,base){
 const context=await browser.newContext(),page=await context.newPage();
 try{
  context.setDefaultTimeout(60000);
  await page.goto(base,{waitUntil:'domcontentloaded'});await page.locator('.app-bootstrap').waitFor({state:'hidden'});
  for(const selector of ['meta[property="og:image"]','meta[name="twitter:image"]']){
   assert.equal(await page.locator(selector).count(),1,'only one preview declaration');
   const url=new URL(await page.locator(selector).getAttribute('content'));assert.equal(url.origin,'https://mer-nedaam.fazt.sh');assert.equal(url.pathname,'/social_preview.png');
  }
  const preview=await context.request.get(base+'/social_preview.png',{timeout:120000});assert.ok(preview.ok());assert.match(preview.headers()['content-type'],/^image\/png/);
  assert.equal(hash(await preview.body()),'cfe9bb66efedc0e2abe40c0898892bf6aee68a2c0292c999217ff8eff08214d6','the supplied preview is unchanged');
  assert.equal(await page.locator('link[rel="manifest"]').count(),1);
  const manifestResponse=await context.request.get(base+'/manifest.webmanifest');assert.ok(manifestResponse.ok());
  const manifest=await manifestResponse.json();assert.equal(manifest.name,'Nedaam');assert.equal(manifest.icons.length,3);
  for(const icon of manifest.icons){
   const response=await context.request.get(new URL(icon.src,base).href);assert.ok(response.ok());assert.match(response.headers()['content-type'],/^image\/png/);
   const bytes=await response.body();assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],icon.sizes.split('x').map(Number));
  }
  const apple=await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');assert.ok(apple.startsWith('/apple-touch-icon.png'));
  const response=await context.request.get(base+'/hero-art.webp?v=hair-2',{timeout:120000});assert.ok(response.ok());
  const photo=await readFile(new URL('../assets-input/photo_2026-11-30_12-04-26.jpg',import.meta.url));
  const logo=await context.request.get(base+'/icon-512.png');assert.ok(logo.ok());
  // Compare decoded pixels in a blank page so app CSP does not affect local test inputs.
  const inspection=await context.newPage();
  const pixels=await inspection.evaluate(async inputs=>{
   const decode=async src=>{const image=new Image();image.src=src;await image.decode();const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const ctx=c.getContext('2d');ctx.drawImage(image,0,0);return {width:c.width,height:c.height,data:ctx.getImageData(0,0,c.width,c.height).data};};
   const original=await decode(inputs.original),edited=await decode(inputs.edited),icon=await decode(inputs.icon);
   let changed=0,escaped=0,core=0,mirrored=0,leftTop=0,rightTop=0,gold=0,transparent=0,softEdges=0,opaque=0;
   for(let p=0;p<original.width*original.height;p++){
    if(edited.data[p*4+3]===0){transparent++;continue;}
    if(edited.data[p*4+3]<255){softEdges++;continue;}
    opaque++;
    if([0,1,2].some(channel=>original.data[p*4+channel]!==edited.data[p*4+channel])){
     changed++;const x=p%original.width,y=Math.floor(p/original.width);if(x<160||x>199||y<372||y>397)escaped++;
    }
   }
   const white=(data,x,y)=>{const p=(y*1280+x)*4;return data[p]>165&&data[p+1]>175&&data[p+2]>130;};
   for(let y=370;y<=400;y++)for(let x=157;x<=202;x++)if((x-179.5)**2+(y-382.5)**2<26**2&&white(original.data,x,y)){
    core++;if(white(edited.data,359-x,y))mirrored++;
   }
   for(let y=374;y<380;y++)for(let x=160;x<200;x++)if(white(edited.data,x,y)){if(x<180)leftTop++;else rightTop++;}
   for(let p=0;p<512*512;p++){const d=icon.data;if(d[p*4]>220&&d[p*4+1]>190&&d[p*4+2]<170)gold++;}
   const cornerAlpha=[[0,0],[1279,0],[0,852],[1279,852],[640,0],[0,426]].map(([x,y])=>edited.data[(y*1280+x)*4+3]);
   // These original brown hair pixels were transparent in the broken cutout.
   const hair=[[592,208],[563,241],[555,336],[554,353],[556,381],[688,264],[711,296],[696,341],[682,374],[824,252],[879,261],[895,298],[782,321]].map(([x,y])=>{const p=(y*1280+x)*4;return {x,y,original:[...original.data.slice(p,p+4)],edited:[...edited.data.slice(p,p+4)]};});
   return {size:[edited.width,edited.height],changed,escaped,core,mirrored,leftTop,rightTop,transparent,softEdges,opaque,cornerAlpha,hair,iconSize:[icon.width,icon.height],iconCorner:[...icon.data.slice(0,4)],gold};
  },{original:'data:image/jpeg;base64,'+photo.toString('base64'),edited:'data:image/webp;base64,'+(await response.body()).toString('base64'),icon:'data:image/png;base64,'+(await logo.body()).toString('base64')});
  assert.deepEqual(pixels.size,[1280,853]);assert.equal(pixels.changed,742);assert.equal(pixels.escaped,0,'opaque artwork outside the small tick region stays unchanged');
  assert.ok(pixels.transparent>500000,'the surrounding black matte stays transparent without removing dark artwork');assert.ok(pixels.opaque>480000,'the illustration remains intact');assert.ok(pixels.softEdges>0,'silhouette edges retain smooth transparency');assert.deepEqual(pixels.cornerAlpha,[0,0,0,0,0,0]);
  for(const sample of pixels.hair)assert.deepEqual(sample.edited,sample.original,'hair at '+sample.x+','+sample.y+' retains its original brown colour and full opacity');
  assert.ok(pixels.mirrored/pixels.core>.98,'the original check glyph is reflected, not redrawn');assert.ok(pixels.rightTop>pixels.leftTop,'the corrected tick has its long ascending arm on the right');
  assert.deepEqual(pixels.iconSize,[512,512]);assert.deepEqual(pixels.iconCorner,[35,78,64,255]);assert.ok(pixels.gold>20000,'the install icon contains the Nedaam gold mark');
  await inspection.close();
  for(const width of [1440,390])for(const lang of ['en','ml'])for(const theme of ['light','dark']){
   await page.setViewportSize({width,height:1000});
   if(await page.locator('html').getAttribute('lang')!==lang){
    if(!await page.locator('.account-menu').evaluate(menu=>menu.open))await page.locator('.account-menu summary').click();
    await page.locator('[data-action="language"]').click();
   }
   await page.evaluate(theme=>window.nedaamTheme.set(theme),theme);
   const hero=page.locator('.hero-image');assert.equal(await hero.count(),1);await hero.evaluate(image=>image.decode());
   const box=await hero.boundingBox();assert.ok(box&&box.width>0&&box.height>0);assert.ok(Math.abs(box.width/box.height-1280/853)<.01);
   const hairOnPage=await hero.evaluate((image,samples)=>{
    const canvas=document.createElement('canvas');canvas.width=1;canvas.height=1;const ctx=canvas.getContext('2d');
    return samples.map(({x,y})=>{ctx.fillStyle=getComputedStyle(document.documentElement).backgroundColor;ctx.fillRect(0,0,1,1);ctx.drawImage(image,x,y,1,1,0,0,1,1);return [...ctx.getImageData(0,0,1,1).data];});
   },pixels.hair);
   assert.deepEqual(hairOnPage,pixels.hair.map(sample=>sample.original),'hair stays solid brown on the '+theme+' page rather than showing the page through it');
   assert.deepEqual(await hero.evaluate(image=>{const style=getComputedStyle(image);return {fit:style.objectFit,border:style.borderWidth,radius:style.borderRadius,background:style.backgroundColor};}),{fit:'contain',border:'0px',radius:'0px',background:'rgba(0, 0, 0, 0)'},'only the art is shown, without a frame or coloured backdrop');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
 }finally{await context.close();}
}
