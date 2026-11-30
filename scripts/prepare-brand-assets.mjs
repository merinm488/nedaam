// Reproducible local asset preparation. Original uploads are never modified.
// Correct the tick INSIDE its badge, then remove the black matte for a transparent cutout.
import { chromium } from 'playwright';
import { readFile,writeFile,copyFile,mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { root,hash,writeJSON } from './lib/files.mjs';
const photo=await readFile(resolve(root,'assets-input/photo_2026-11-30_12-04-26.jpg'));
if(hash(photo)!=='2b86d64dbe6e1df57cebf360ee2a7fd05480a54f3df92cb5fcbe3ecfafe777a3')throw new Error('Different hero source: review the tick coordinates before editing.');
const logo=await readFile(resolve(root,'web/favicon.svg'),'utf8');
const browser=await chromium.launch();
try{
 const page=await browser.newPage();
 const result=await page.evaluate(async ({photo,logo})=>{
  const decode=async src=>{const image=new Image();image.src=src;await image.decode();return image;};
  const image=await decode(photo),canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
  if(image.width!==1280||image.height!==853)throw new Error('Unexpected hero dimensions');
  const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);
  const original=ctx.getImageData(0,0,1280,853),output=new ImageData(new Uint8ClampedArray(original.data),1280,853),mask=new Set();
  const pixel=(x,y)=>y*1280+x;
  // Badge: x=150..209, y=353..412. Never alter its border or the rest of the illustration.
  for(let y=370;y<=400;y++)for(let x=157;x<=202;x++){
   const p=pixel(x,y)*4,d=original.data;
   if((x-179.5)**2+(y-382.5)**2<26**2&&d[p]>165&&d[p+1]>175&&d[p+2]>130)mask.add(pixel(x,y));
  }
  if(mask.size<150||mask.size>500)throw new Error('Tick mask needs review: '+mask.size);
  // Include the anti-aliased JPEG edge, but nothing outside the small badge interior.
  const core=[...mask];
  for(const p of core)for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)mask.add(p+dy*1280+dx);
  const samples=[];
  for(let y=359;y<=405;y++)for(let x=155;x<=204;x++){
   const p=pixel(x,y),d=original.data;
   if((x-179.5)**2+(y-382.5)**2<25**2&&!mask.has(p)&&d[p*4]<150)samples.push({x:x-179.5,y:y-382.5,rgb:[...d.slice(p*4,p*4+3)]});
  }
  if(samples.length<300)throw new Error('Insufficient untouched badge background');
  // Fit the existing smooth badge colour, used only where the OLD tick is removed.
  function fit(channel){
   const m=Array.from({length:3},()=>[0,0,0,0]);
   for(const sample of samples){const v=[1,sample.x,sample.y];for(let i=0;i<3;i++){for(let j=0;j<3;j++)m[i][j]+=v[i]*v[j];m[i][3]+=v[i]*sample.rgb[channel];}}
   for(let i=0;i<3;i++){const divisor=m[i][i];for(let j=i;j<4;j++)m[i][j]/=divisor;for(let k=0;k<3;k++)if(k!==i){const f=m[k][i];for(let j=i;j<4;j++)m[k][j]-=f*m[i][j];}}
   return m.map(row=>row[3]);
  }
  const colour=[0,1,2].map(fit),background=(x,y,c)=>colour[c][0]+colour[c][1]*(x-179.5)+colour[c][2]*(y-382.5);
  for(const p of mask){const x=p%1280,y=Math.floor(p/1280);for(let c=0;c<3;c++)output.data[p*4+c]=background(x,y,c);}
  for(const p of mask){const x=p%1280,y=Math.floor(p/1280),targetX=359-x,target=pixel(targetX,y);for(let c=0;c<3;c++)output.data[target*4+c]=background(targetX,y,c)+original.data[p*4+c]-background(x,y,c);}
  let changed=0,x0=1280,y0=853,x1=0,y1=0;
  for(let p=0;p<1280*853;p++)if([0,1,2].some(c=>original.data[p*4+c]!==output.data[p*4+c])){
   const x=p%1280,y=Math.floor(p/1280);if(x<157||x>202||y<370||y>400)throw new Error('Edit escaped the tick region');
   changed++;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
  }
  ctx.putImageData(output,0,0);
  const hero=canvas.toDataURL('image/png');
  const symbol=await decode(logo),icons={};
  for(const [name,size] of [['favicon.png',32],['apple-touch-icon.png',180],['icon-192.png',192],['icon-512.png',512],['icon-maskable-512.png',512],['logo.png',512]]){
   const icon=document.createElement('canvas');icon.width=size;icon.height=size;const c=icon.getContext('2d');
   c.fillStyle='#234e40';c.fillRect(0,0,size,size);c.drawImage(symbol,0,0,size,size);icons[name]=icon.toDataURL('image/png');
  }
  return {hero,icons,report:{dimensions:[1280,853],tickCorePixels:core.length,changedPixels:changed,changedBounds:[x0,y0,x1,y1],unchangedPixels:1280*853-changed}};
 },{photo:'data:image/jpeg;base64,'+photo.toString('base64'),logo:'data:image/svg+xml;base64,'+Buffer.from(logo).toString('base64')});
 await mkdir(resolve(root,'artifacts/branding'),{recursive:true});
 const save=async (path,data)=>writeFile(resolve(root,'web',path),Buffer.from(data.split(',')[1],'base64'));
 const heroPNG=resolve(root,'artifacts/branding/hero.png');
 await writeFile(heroPNG,Buffer.from(result.hero.split(',')[1],'base64'));
 const cutout=resolve(root,'artifacts/branding/hero-art.png');
 const backgroundReport=resolve(root,'artifacts/branding/hero-background.json');
 const removed=spawnSync(resolve(root,'.venv/bin/python'),['-I',resolve(root,'scripts/branding/remove-background.py'),heroPNG,cutout,backgroundReport],{encoding:'utf8'});
 if(removed.error||removed.status!==0)throw new Error('Background removal failed: '+(removed.stderr||removed.error||''));
 const encoded=spawnSync(resolve(root,'.venv/bin/python'),['-I',resolve(root,'scripts/branding/encode-webp.py'),cutout,resolve(root,'web/hero-art.webp')],{encoding:'utf8'});
 if(encoded.error||encoded.status!==0)throw new Error('Lossless encoding failed (requires scripts/branding/requirements.txt in .venv). '+(encoded.stderr||encoded.error||''));
 for(const [name,data] of Object.entries(result.icons))await save(name,data);
 await copyFile(resolve(root,'assets-input/Nedaam _preview.png'),resolve(root,'web/social_preview.png'));
 await writeJSON(resolve(root,'artifacts/branding/hero-edit.json'),{...result.report,sourceSHA256:hash(photo),outputSHA256:hash(await readFile(resolve(root,'web/hero-art.webp'))),background:JSON.parse(await readFile(backgroundReport,'utf8')),previewSHA256:hash(await readFile(resolve(root,'web/social_preview.png')))});
 console.log('Prepared hero, exact supplied preview and Nedaam logo icons:',result.report);
}finally{await browser.close();}
