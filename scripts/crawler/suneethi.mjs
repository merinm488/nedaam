import { parseDocument } from 'htmlparser2';
import { selectAll,selectOne } from 'css-select';
import { readFileSync } from 'node:fs';
import { hash } from '../lib/files.mjs';
import { SUNEETHI_SOURCE as SOURCE } from '../../api/source-config.js';
import { nodeText,stripNoise,readingFromNode,pageResult,safeURL,seeds,collectLinks } from './portal-common.mjs';
const origin=new URL(SOURCE.url).origin,basePath='/Citizen_Platform/suneethi/';
const reviewed=JSON.parse(readFileSync(new URL('../../config/suneethi-scheme-links.json',import.meta.url),'utf8')).links;
export const criteriaURL=origin+basePath+'criteria.php';
export function classifyLink(value,base=SOURCE.url){
 try{
  const u=safeURL(value,base,origin);
  if(u.search)return {reason:'UNRECOGNISED_QUERY'};
  if([SOURCE.url,criteriaURL].includes(u.href))return {url:u.href,kind:'html'};
  if(/^\/smartoffice\/suneethi_downloads\/[\w% .()-]+\.pdf$/i.test(u.pathname)||u.pathname===basePath+'aks-388-2022-717.pdf')return {url:u.href,kind:'pdf'};
  return {reason:'OUTSIDE_PUBLIC_INFORMATION_SCOPE'};
 }catch{return {reason:'OTHER_HOST_OR_UNSAFE_URL'};}
}
export const crawlSeeds=config=>seeds(config,classifyLink,SOURCE);
export const languageAlternates=()=>[];
export const isUnavailableRedirect=()=>false;
export const browserRequestAllowed=(url,method,type,isMain)=>method==='GET'&&isMain&&type==='document'&&classifyLink(url).kind==='html';
// This host redirects missing /robots.txt to its public home (soft 404).
// Only this exact redirect is followed. Refusals, unknown HTML and directives
// are NOT converted into an empty policy. Both responses remain in evidence.
export function robotsRedirect(status,location){
 if([301,302,303,307,308].includes(status)&&location&&new URL(location,origin).href===SOURCE.url)return SOURCE.url;
 return null;
}
export function softMissingRobots(status,html){
 const tree=parseDocument(html);
 return status===200&&!/(?:^|\n)\s*(?:user-agent|disallow|allow)\s*:|captcha|access denied|verify you are human/i.test(html)&&!!selectOne('#services .services__content ol li',tree)&&!!selectOne('a[href="criteria.php"]',tree);
}
export function extractPage(html,url,_action,identityLinks=reviewed){
 const tree=parseDocument(html);stripNoise(tree);
 const home=new URL(url).pathname===basePath+'index.php',main=selectOne(home?'#services':'#accordionExample',tree);
 if(!main)return pageResult('Suneethi',[],[],[{url,reason:'SUNEETHI_CONTENT_NOT_FOUND'}]);
 const schemes=[],{links,skipped}=collectLinks(main,url,classifyLink);
 if(home){
  links.push({url:criteriaURL,kind:'html',label:'പദ്ധതി മാനദണ്ഡങ്ങള്‍'});
  // Index descriptions are linked only by reviewed exact text, never by position
  // or a guessed fuzzy title. This keeps the two Parinayam services distinct.
  const categoryByHeading={'ഭിന്നശേഷിക്കാർ':'disability','ട്രാന്‍സ്ജെന്‍ഡര്‍ വ്യക്തികള്‍':'transgender','വയോജനങ്ങള്‍':'seniors'};
  for(const group of selectAll('.services__content',main))for(const item of selectAll('ol > li',group)){
   const introHash=hash(nodeText(item)),identity=identityLinks.find(link=>link.introHash===introHash);
   if(!identity){skipped.push({url,label:nodeText(item),reason:'SUNEETHI_INDEX_IDENTITY_NEEDS_REVIEW'});continue;}
   schemes.push({id:'suneethi-'+identity.titleHash.slice(0,24),title:nodeText(selectOne('strong',item))||nodeText(item),...readingFromNode(item),sourceUrl:SOURCE.url,part:'intro',categories:[categoryByHeading[nodeText(selectOne('h3',group))]].filter(Boolean)});
  }
 }else for(const item of selectAll('#accordionExample > .accordion-item',tree)){
  const title=nodeText(selectOne('.accordion-header',item)),body=selectOne('.accordion-collapse',item),anchor=body?.attribs.id;
  if(!title||!body||!/^[A-Za-z][\w-]*$/.test(anchor||'')){skipped.push({url,label:title,reason:'SCHEME_DETAIL_NOT_EXTRACTED'});continue;}
  schemes.push({id:'suneethi-'+hash(title).slice(0,24),title,...readingFromNode(body),sourceUrl:criteriaURL+'#'+anchor,part:'detail'});
 }
 if(!schemes.length)skipped.push({url,reason:'SUNEETHI_SCHEMES_NOT_FOUND'});
 return pageResult(home?'Suneethi services':'പദ്ധതി മാനദണ്ഡങ്ങള്‍',schemes,links,skipped);
}
