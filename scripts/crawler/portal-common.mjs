import { articleBlocks } from './article.mjs';
import { cleanText,structureFromBlocks } from '../../web/lib/source-content.js';
import { selectAll } from 'css-select';
import { removeElement,textContent } from 'domutils';
export const nodeText=node=>node?cleanText(textContent(node)):'';
export const contentLanguage=value=>/[\u0d00-\u0d7f]/.test(value)?'ml':'en';
export function stripNoise(tree){
 for(const node of selectAll('script,style,noscript,iframe,nav,header,footer,.breadcrumb',tree))removeElement(node);
}
// Keep every collected block, including repetitions and table cells, in order.
// Do not infer eligibility from a page name, beneficiary keyword or plain prose.
export function readingFromBlocks(blocks,maximum=20000){
 const text=blocks.map(b=>b.text).join('\n');
 return {text,sourceStructure:structureFromBlocks(text,blocks),truncated:text.length>maximum||blocks.length>2000};
}
export const readingFromNode=node=>readingFromBlocks(articleBlocks(node));
export function pageResult(title,schemes=[],links=[],skipped=[]){
 return {title,text:[title,...schemes.map(s=>s.title+'\n'+s.text)].join('\n'),schemes,links,skipped,sections:[],tables:[],actions:[],faqDetails:[]};
}
export function safeURL(value,base,origin){
 const u=new URL(value,base);
 if(u.origin!==origin||u.username||u.password||u.href.length>1500||/%(?:2f|5c|00|25)|\\/i.test(u.pathname))throw new Error('Unsafe URL');
 u.hash='';return u;
}
export function seeds(config,classifyLink,source){
 if(!Array.isArray(config.paths)||!config.paths.includes(source.url))throw new Error('Missing '+source.id+' seed');
 const urls=[...new Set(config.paths.map(value=>{
  const link=classifyLink(value);if(link.kind!=='html')throw new Error('Invalid '+source.id+' seed');return link.url;
 }))];
 if(urls.length>config.maxPages)throw new Error('Page limit is smaller than seed list');
 return urls.map(url=>({url,depth:0,label:source.name}));
}
export function collectLinks(main,url,classifyLink){
 const links=[],skipped=[];
 for(const a of selectAll('a[href]',main)){
  const href=a.attribs.href;if(!href||href.startsWith('#'))continue;
  const link=classifyLink(href,url),label=nodeText(a);
  if(link.url)links.push({...link,label});
  else try{const target=new URL(href,url);if(/^https?:$/.test(target.protocol))skipped.push({url:target.href,label,reason:link.reason});}catch{}
 }
 return {links:[...new Map(links.map(l=>[l.url,l])).values()],skipped};
}
