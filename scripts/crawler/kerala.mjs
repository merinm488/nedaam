import { parseDocument } from 'htmlparser2';
import { selectAll,selectOne } from 'css-select';
import { removeElement } from 'domutils';
import { KERALA_SOURCE } from '../../api/source-config.js';
import { articleStructure } from './article.mjs';
const origin=KERALA_SOURCE.url.replace(/\/$/,'');
const lists=new Set(['/initiatives','/newsandannouncements']);
const clean=value=>String(value||'').replace(/\s+/g,' ').trim();
function contentText(node){
 if(node.type==='text')return node.data||'';
 const value=(node.children||[]).map(contentText).join('');
 return /^(?:p|div|section|article|li|tr|td|th|h[1-6]|br|table)$/.test(node.name||'')?' '+value+' ':value;
}
const text=node=>node?clean(contentText(node)):'';
export function classifyLink(value,base=KERALA_SOURCE.url){
 try{
  const u=new URL(value,base);
  if(u.origin!==origin||u.username||u.password||u.href.length>1500||/%|\\/.test(u.pathname))return {reason:'OTHER_HOST_OR_UNSAFE_URL'};
  if([...u.searchParams.keys()].some(k=>!['lan','page'].includes(k))||['lan','page'].some(k=>u.searchParams.getAll(k).length>1))return {reason:'UNRECOGNISED_QUERY'};
  const language=u.searchParams.get('lan');
  if(language&&!['en','mal'].includes(language))return {reason:'UNRECOGNISED_LANGUAGE'};
  const listing=lists.has(u.pathname),page=u.searchParams.get('page');
  if(page&&(!listing||!(/^[1-3]$/).test(page)||(u.pathname==='/newsandannouncements'&&page!=='1')))return {reason:'PAGINATION_OUTSIDE_SCOPE'};
  const match=u.pathname.match(/^\/(?:articledetail\/([A-Za-z0-9=]+)\/[01]|whatsnewdetailwise\/([A-Za-z0-9=]+))$/);
  if(u.pathname!=='/'&&!listing&&!match)return {reason:'OUTSIDE_PUBLIC_INFORMATION_SCOPE'};
  if(match&&!/^\d+(?:\.\d+)?$/.test(Buffer.from(match[1]||match[2],'base64').toString('utf8')))return {reason:'UNSAFE_ARTICLE_ID'};
  u.hash='';u.search='';
  if(listing)u.searchParams.set('page',page||'1');
  if(u.pathname!=='/')u.searchParams.set('lan',language||new URL(base).searchParams.get('lan')||'mal');
  return {url:u.href,kind:'html'};
 }catch{return {reason:'OTHER_HOST_OR_UNSAFE_URL'};}
}
export function languageAlternates(value){
 const link=classifyLink(value);if(!link.url||new URL(link.url).pathname==='/')return [];
 const u=new URL(link.url);u.searchParams.set('lan',u.searchParams.get('lan')==='en'?'mal':'en');
 return [{...classifyLink(u.href),label:'Official language counterpart'}];
}
export function crawlSeeds(config){
 if(!Array.isArray(config.paths)||!config.paths.includes(KERALA_SOURCE.url))throw new Error('Missing Kerala portal seed');
 const seeds=[...new Set(config.paths.map(url=>{
  const link=classifyLink(url);if(link.kind!=='html')throw new Error('Invalid Kerala seed');return link.url;
 }))];
 if(seeds.length>config.maxPages)throw new Error('Page limit is smaller than seed list');
 return seeds.map(url=>({url,depth:0,label:KERALA_SOURCE.name}));
}
// The portal's public Load more button uses this GET header. Only bounded
// listing URLs receive it; no arbitrary XHR, session switch or form is allowed.
export function navigationHeaders(url){
 return lists.has(new URL(url).pathname)?{'X-Requested-With':'XMLHttpRequest'}:{};
}
export function browserRequestAllowed(url,method,type,isMain){
 return method==='GET'&&isMain&&type==='document'&&classifyLink(url).kind==='html';
}
export const isUnavailableRedirect=()=>false;
export function extractPage(html,url){
 const tree=parseDocument(html,{decodeEntities:true}),u=new URL(url),home=u.pathname==='/',listing=home||lists.has(u.pathname);
 const title=text(selectOne('.post-title',tree)||selectOne('h1.page-title',tree)||selectOne('title',tree)).slice(0,500)|| (listing?'Kerala Government announcements':'');
 const detail=selectOne('.post-details .detail-inner',tree);
 const dateText=text(detail&&(selectOne('span.text-primary',detail)||selectOne('p.float-right',detail)));
 const dayDate=dateText.match(/\b(\d{2})-(\d{2})-(\d{4})\b/);
 const sourceUpdatedAt=dateText.match(/\b\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\b/)?.[0]||(dayDate?dayDate[3]+'-'+dayDate[2]+'-'+dayDate[1]:null);
 for(const node of selectAll('script,style,noscript,nav,header,footer,form,iframe,aside,.share-list,.detail-inner > span,.detail-inner > p:has(.text-primary),.detail-inner > p.float-right',tree))removeElement(node);
 const main=home?tree:listing?(selectOne('#post',tree)||tree):detail;
 if(!main)return {title,text:'',sections:[],tables:[],links:[],actions:[],faqDetails:[],skipped:[{url,reason:'KERALA_CONTENT_NOT_FOUND'}],listing,sourceUpdatedAt};
 const links=[],skipped=[],seen=new Set();
 for(const a of selectAll(home?'a[href]':listing?'.single-blog a[href],.card-body a[href]':'a[href]',main)){
  const href=a.attribs.href;if(!href||href.startsWith('#'))continue;
  const link=classifyLink(href,url),label=text(a).slice(0,300);
  if(home&&(!link.url||!lists.has(new URL(link.url).pathname)))continue;
  if(link.url&&!seen.has(link.url)){seen.add(link.url);links.push({...link,label});}
  else if(link.url&&label&&!links.find(item=>item.url===link.url)?.label){links.find(item=>item.url===link.url).label=label;}
  else if(!link.url){try{const target=new URL(href,url);if(/^https?:$/.test(target.protocol))skipped.push({url:target.href.slice(0,1500),label,reason:link.reason});}catch{}}
 }
 if(listing&&!home&&links.length)skipped.push({url,label:'Older announcements are not automatically treated as active schemes',reason:'OLDER_LISTINGS_NOT_COLLECTED'});
 const sections=listing?[]:selectAll('h1,h2,h3,h4,h5,p,li,tr',main).filter(node=>!selectOne('p,li,tr',node)).map(node=>({kind:node.name,text:text(node)})).filter(s=>s.text);
 const fullText=listing?(links.length?[title,...links.map(link=>link.label||link.url)].join('\n'):''):text(main);
 if(listing&&!links.length)skipped.push({url,reason:'KERALA_LISTING_EMPTY_OR_UNSUPPORTED'});
 return {title,text:fullText.slice(0,150000),sourceStructure:listing?[]:articleStructure(main,fullText.slice(0,150000)),sections:sections.slice(0,2000),tables:[],links:links.slice(0,2000),actions:[],faqDetails:[],skipped,listing,sourceUpdatedAt,truncated:fullText.length>150000||sections.length>2000};
}
