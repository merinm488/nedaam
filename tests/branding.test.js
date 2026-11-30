import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseDocument } from 'htmlparser2';
import { selectAll,selectOne } from 'css-select';
import { hash } from '../scripts/lib/files.mjs';
const web=new URL('../web/',import.meta.url);
const html=await readFile(new URL('index.html',web),'utf8'),tree=parseDocument(html);
const pngSize=bytes=>[bytes.readUInt32BE(16),bytes.readUInt32BE(20)];
test('landing image reserves the supplied photo proportions before and after bootstrap',async()=>{
 const initial=selectOne('.hero-image',tree);
 assert.equal(initial.attribs.src,'/hero-art.webp?v=hair-2');assert.equal(initial.attribs.width,'1280');assert.equal(initial.attribs.height,'853');assert.equal(initial.attribs.fetchpriority,'high');
 assert.equal(selectAll('.hero-image-placeholder',tree).length,0);
 const hero=await readFile(new URL('hero-art.webp',web));assert.equal(hero.toString('ascii',0,4),'RIFF');assert.equal(hero.toString('ascii',8,12),'WEBP');
 const app=await readFile(new URL('app.js',web),'utf8');assert.ok(app.includes('<img class="hero-image" src="/hero-art.webp?v=hair-2"'));assert.ok(!app.includes('hero-image-placeholder'));
});
test('social metadata points to the exact supplied Nedaam preview, not host branding',async()=>{
 const preview=await readFile(new URL('social_preview.png',web));
 assert.equal(hash(preview),'cfe9bb66efedc0e2abe40c0898892bf6aee68a2c0292c999217ff8eff08214d6');assert.deepEqual(pngSize(preview),[1586,992]);
 for(const selector of ['meta[property="og:image"]','meta[name="twitter:image"]']){
  const tags=selectAll(selector,tree);assert.equal(tags.length,1);
  assert.equal(tags[0].attribs.content,'https://mer-nedaam.fazt.sh/social_preview.png?v=cfe9bb66efed');
 }
 assert.equal(selectOne('meta[property="og:image:width"]',tree).attribs.content,'1586');
 assert.equal(selectOne('meta[property="og:image:height"]',tree).attribs.content,'992');
 for(const selector of ['meta[name="description"]','meta[property="og:description"]','meta[name="twitter:description"]']){
  const tags=selectAll(selector,tree);assert.equal(tags.length,1);
  assert.equal(tags[0].attribs.content,'Discover Kerala government schemes for you and your family. Clear eligibility guidance and official sources.');
 }
 assert.equal(selectOne('meta[name="twitter:card"]',tree).attribs.content,'summary_large_image');
});
test('install manifest and Apple icons use locally supplied Nedaam identity assets',async()=>{
 const manifest=JSON.parse(await readFile(new URL('manifest.webmanifest',web),'utf8'));
 assert.equal(manifest.name,'Nedaam');assert.equal(manifest.short_name,'Nedaam');assert.equal(manifest.id,'/');assert.equal(manifest.start_url,'/');assert.equal(manifest.scope,'/');assert.equal(manifest.display,'standalone');
 assert.equal(selectAll('link[rel="manifest"]',tree).length,1);
 assert.equal(selectOne('link[rel="manifest"]',tree).attribs.href,'/manifest.webmanifest');
 assert.equal(manifest.icons.length,3);
 for(const icon of manifest.icons){
  const url=new URL(icon.src,'https://mer-nedaam.fazt.sh');assert.equal(url.origin,'https://mer-nedaam.fazt.sh');assert.equal(icon.type,'image/png');
  assert.deepEqual(pngSize(await readFile(new URL(url.pathname.slice(1),web))),icon.sizes.split('x').map(Number));
 }
 assert.ok(manifest.icons.some(icon=>icon.purpose==='maskable'));
 assert.equal(selectOne('link[rel="apple-touch-icon"]',tree).attribs.href,'/apple-touch-icon.png?v=nedaam-1');
 assert.deepEqual(pngSize(await readFile(new URL('apple-touch-icon.png',web))),[180,180]);
 assert.deepEqual(pngSize(await readFile(new URL('logo.png',web))),[512,512]);
 const favicon=await readFile(new URL('favicon.svg',web),'utf8'),symbol=await readFile(new URL('../holm.symbol.svg',import.meta.url),'utf8');
 assert.match(favicon,/fill="#f3db8c"/);
 const canonical=parseDocument(symbol,{xmlMode:true});
 assert.equal(selectOne('svg',canonical).attribs.viewBox,'0 0 24 24');
 assert.equal(selectAll('path',canonical).length,1,'Holm receives a canonical single-path version of the Nedaam mark');
});
