import { parseDocument } from 'htmlparser2';
import { selectAll,selectOne } from 'css-select';
import { removeElement } from 'domutils';
import { LSG_SOURCE } from '../../api/source-config.js';
import { articleStructure } from './article.mjs';
const origin=new URL(LSG_SOURCE.url).origin;
const clean=value=>String(value||'').replace(/\s+/g,' ').trim();
function contentText(node){
 if(node.type==='text')return node.data||'';
 const value=(node.children||[]).map(contentText).join('');
 return /^(?:p|div|section|article|li|tr|td|th|h[1-6]|br|table)$/.test(node.name||'')?' '+value+' ':value;
}
const text=node=>node?clean(contentText(node)):'';
export const contentLanguage=value=>/[\u0d00-\u0d7f]/.test(value)?'ml':'en';
export function classifyLink(value,base=LSG_SOURCE.url){
 try{
  const u=new URL(value,base);
  if(u.origin!==origin||u.username||u.password||u.href.length>1500||/%(?:2f|5c|00|25)/i.test(u.pathname))return {reason:'OTHER_HOST_OR_UNSAFE_URL'};
  if(u.search)return {reason:'UNRECOGNISED_QUERY'};
  u.hash='';
  if(/^\/(?:system\/files|public_files|sites\/default\/files)\/[\w% .()/-]+\.pdf$/i.test(u.pathname))return {url:u.href,kind:'pdf'};
  if(!/^\/(?:en|ml)\/schemes(?:\/[a-z0-9_% -]+)?\/?$/i.test(u.pathname))return {reason:'OUTSIDE_PUBLIC_INFORMATION_SCOPE'};
  // A URL slug, not the translated title, is the scheme's cross-language identity.
  if(!/^\/(?:en|ml)\/schemes(?:\/[a-z0-9_ -]+)?\/?$/i.test(decodeURIComponent(u.pathname)))return {reason:'UNSAFE_SCHEME_SLUG'};
  u.pathname=u.pathname.replace(/\/$/,'');
  return {url:u.href,kind:'html'};
 }catch{return {reason:'OTHER_HOST_OR_UNSAFE_URL'};}
}
export function languageAlternates(value){
 const link=classifyLink(value);if(link.kind!=='html')return [];
 const u=new URL(link.url);u.pathname=u.pathname.replace(/^\/(en|ml)\//,(_,lang)=>lang==='en'?'/ml/':'/en/');
 return [{...classifyLink(u.href),label:'Official language counterpart'}];
}
export function crawlSeeds(config){
 if(!Array.isArray(config.paths)||!config.paths.includes(LSG_SOURCE.url))throw new Error('Missing LSG schemes seed');
 const seeds=[...new Set(config.paths.map(url=>{
  const link=classifyLink(url);if(link.kind!=='html')throw new Error('Invalid LSG seed');return link.url;
 }))];
 if(seeds.length>config.maxPages)throw new Error('Page limit is smaller than seed list');
 return seeds.map(url=>({url,depth:0,label:LSG_SOURCE.name}));
}
export function browserRequestAllowed(url,method,type,isMain){
 if(method!=='GET')return false;
 if(isMain)return classifyLink(url).kind==='html';
 try{
  const u=new URL(url);
  if(u.origin!==origin||u.username||u.password||/%(?:2f|5c|00|25)/i.test(u.pathname))return false;
  return (type==='script'&&/\.js$/i.test(u.pathname))||(type==='stylesheet'&&/\.css$/i.test(u.pathname));
 }catch{return false;}
}
export const isUnavailableRedirect=()=>false;
export function extractPage(html,url){
 const tree=parseDocument(html,{decodeEntities:true});
 const title=text(selectOne('h1.page-title',tree)||selectOne('h1',tree)||selectOne('title',tree)).slice(0,500);
 for(const node of selectAll('script,style,noscript,nav,header,footer,form,iframe,.field--name-comment',tree))removeElement(node);
 // Only the Drupal article body is evidence. Menus, service links and footer are not schemes.
 const main=selectOne('article .field--name-body',tree);
 if(!main)return {title,text:'',sections:[],tables:[],links:[],actions:[],faqDetails:[],skipped:[{url,reason:'LSG_CONTENT_NOT_FOUND'}]};
 const links=[],skipped=[],seen=new Set();
 for(const a of selectAll('a[href]',main)){
  const href=a.attribs.href;if(!href||href.startsWith('#'))continue;
  const link=classifyLink(href,url),label=text(a).slice(0,500);
  if(link.url&&!seen.has(link.url)){seen.add(link.url);links.push({...link,label});}
  else if(!link.url){try{const target=new URL(href,url);if(/^https?:$/.test(target.protocol))skipped.push({url:target.href.slice(0,1500),label,reason:link.reason});}catch{}}
 }
 const sections=selectAll('h1,h2,h3,h4,h5,p,li,tr',main).map(node=>({kind:node.name,text:text(node)})).filter(section=>section.text);
 const fullText=text(main),listing=/^\/(?:en|ml)\/schemes\/?$/.test(new URL(url).pathname);
 if(listing)for(const item of selectAll('li',main)){
  if(!selectAll('a[href]',item).some(a=>classifyLink(a.attribs.href,url).kind==='html'))skipped.push({url,label:text(item).slice(0,500),reason:'SCHEME_DETAIL_LINK_MISSING'});
 }
 const truncated=fullText.length>150000||sections.length>2000||links.length>2000;
 if(truncated)skipped.push({url,label:title,reason:'PAGE_TEXT_LIMIT'});
 return {title,text:fullText.slice(0,150000),sourceStructure:listing?[]:articleStructure(main,fullText.slice(0,150000)),sections:sections.slice(0,2000),tables:[],links:links.slice(0,2000),actions:[],faqDetails:[],skipped,truncated,listing};
}
