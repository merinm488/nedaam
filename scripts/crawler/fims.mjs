import { parseDocument } from 'htmlparser2';
import { selectAll,selectOne } from 'css-select';
import { FIMS_SOURCE as SOURCE } from '../../api/source-config.js';
import { articleBlocks } from './article.mjs';
import { nodeText,stripNoise,readingFromBlocks,readingFromNode,pageResult,safeURL,seeds } from './portal-common.mjs';
const origin=new URL(SOURCE.url).origin;
export const detailURL=origin+'/portalassets/scheme_details.php';
export function classifyLink(value,base=SOURCE.url){
 try{
  const u=safeURL(value,base,origin);
  if([...u.searchParams.keys()].some(k=>k!=='gtoken')||u.searchParams.getAll('gtoken').length>1||u.searchParams.get('gtoken'))return {reason:'UNRECOGNISED_QUERY'};
  if(u.pathname==='/portalassets/schemes.php')return {url:SOURCE.url,kind:'html'};
  if(u.pathname==='/portalassets/scheme_details.php'&&!u.search)return {url:detailURL,kind:'html'};
  return {reason:'OUTSIDE_PUBLIC_INFORMATION_SCOPE'};
 }catch{return {reason:'OTHER_HOST_OR_UNSAFE_URL'};}
}
export function crawlSeeds(config){
 const result=seeds(config,classifyLink,SOURCE);
 if(result.some(s=>s.url!==SOURCE.url))throw new Error('FIMS details must be discovered from public cards');
 return result;
}
export const languageAlternates=()=>[];
export const isUnavailableRedirect=()=>false;
export const validAction=action=>action?.type==='fims-scheme-detail'&&/^\d{1,8}$/.test(action.code)&&typeof action.title==='string'&&action.title.length>0&&action.title.length<=600;
export function browserRequestAllowed(url,method,type,isMain,action,postData=''){
 if(!isMain||type!=='document')return false;
 if(method==='GET')return classifyLink(url).kind==='html';
 return method==='POST'&&url===detailURL&&validAction(action)&&postData===new URLSearchParams({scheme_code:action.code}).toString();
}
export async function navigatePage(page,item){
 if(!item.action)return page.goto(item.url,{waitUntil:'domcontentloaded',timeout:45000});
 if(item.url!==detailURL||!validAction(item.action))throw new Error('INVALID_PUBLIC_DETAIL_REQUEST');
 // The official listing wraps every card in a single form with repeated hidden
 // names. Clicking it would send all codes (and select the last card). Submit
 // only the discovered public scheme ID, never credentials or citizen fields.
 const initial=await page.goto(SOURCE.url,{waitUntil:'domcontentloaded',timeout:45000});
 if(initial?.status()!==200)return initial;
 const [response]=await Promise.all([
  page.waitForNavigation({waitUntil:'domcontentloaded',timeout:45000}),
  page.evaluate(({url,code})=>{
   const form=document.createElement('form');form.method='POST';form.action=url;
   const input=document.createElement('input');input.type='hidden';input.name='scheme_code';input.value=code;
   form.append(input);document.body.append(form);form.submit();
  },{url:detailURL,code:item.action.code}),
 ]);
 return response;
}
export function extractPage(html,url,action){
 const tree=parseDocument(html);stripNoise(tree);
 const schemes=[],links=[],skipped=[];
 if(new URL(url).pathname==='/portalassets/schemes.php'){
  for(const card of selectAll('#schemedetails .scheme-card',tree)){
   const title=nodeText(selectOne('.scheme-expansion',card)),code=selectOne('input[name="scheme_code"]',card)?.attribs.value;
   if(!validAction({type:'fims-scheme-detail',title,code})){skipped.push({url,label:title,reason:'SCHEME_CARD_IDENTITY_MISSING'});continue;}
   const content=selectOne('.scheme-content',card);
   // The repeated card title is already metadata, not description text.
   const blocks=(content?.children||[]).filter(n=>n!==selectOne('.scheme-expansion',card)).flatMap(articleBlocks);
   schemes.push({id:'fims-'+code,title,...readingFromBlocks(blocks),sourceUrl:SOURCE.url,part:'intro'});
   links.push({url:detailURL,key:detailURL+'#scheme-'+code,kind:'html',label:title,action:{type:'fims-scheme-detail',code,title}});
  }
 }else{
  if(!validAction(action))return pageResult('FIMS scheme details',[],[],[{url,reason:'PUBLIC_DETAIL_IDENTITY_MISSING'}]);
  const table=selectOne('#mainContant .panel-info > table',tree),rows=table?selectAll('tr',table):[];
  const fields=rows.map(row=>selectAll(':scope > td',row));
  const name=fields.find(c=>nodeText(c[0])==='Name Of Service'),title=nodeText(name?.[1]);
  if(title!==action.title)return pageResult('FIMS scheme details',[],[],[{url,label:action.title,reason:'PUBLIC_DETAIL_IDENTITY_MISMATCH'}]);
  const blocks=[];let description='';
  for(const cells of fields){
   if(cells.length!==2){skipped.push({url,reason:'PUBLIC_DETAIL_LAYOUT_UNSUPPORTED'});continue;}
   const label=nodeText(cells[0]),body=readingFromNode(cells[1]);
   if(/^Description\s*:?$/i.test(label))description=body.text;
   // Field labels are explicit source headings; empty fields supply no criteria.
   blocks.push({kind:'heading',text:label},...articleBlocks(cells[1]));
   if(body.truncated)skipped.push({url,reason:'PAGE_TEXT_LIMIT'});
  }
  schemes.push({id:'fims-'+action.code,title,description,...readingFromBlocks(blocks),sourceUrl:SOURCE.url,part:'detail',truncated:skipped.length>0||blocks.length>2000||blocks.reduce((n,b)=>n+b.text.length+1,0)>20000});
 }
 if(!schemes.length)skipped.push({url,reason:'FIMS_SCHEMES_NOT_FOUND'});
 return pageResult('FIMS schemes',schemes,links,skipped);
}
