import { PENSION_ORIGIN,PENSION_START,allowedPage } from '../../api/pension-config.js';
export const AGENT='NedaamBot/0.3 (+https://mer-nedaam.fazt.sh; owner-operated public information crawler)';
export function sourceURL(value,base=PENSION_START){
 try{
  const u=new URL(value,base);
  if(u.origin!==PENSION_ORIGIN||u.username||u.password||u.href.length>1500||/%(?:2f|5c|00)/i.test(u.pathname))return null;
  u.hash='';return u;
 }catch{return null;}
}
export function classifyLink(value,base=PENSION_START){
 const u=sourceURL(value,base);
 if(!u)return {reason:'OTHER_HOST_OR_UNSAFE_URL'};
 const path=u.pathname.toLowerCase();
 if(path.endsWith('.pdf')&&!u.search)return {url:u.href,kind:'pdf'};
 const families=/^\/(?:index(?:eng|_en)?|schemes(?:eng)?|faqs(?:eng)?|applicationforms(?:eng)?|orders(?:eng)?|dbtprocess_docs|moredbtnews|web_datapolicy|contact(?:us)?(?:eng)?|about(?:us)?(?:eng)?)\.aspx$/i;
 if(!families.test(path))return {reason:/login|search|pensioner|report|muster|audit|status/i.test(path)?'PRIVATE_OR_TRANSACTIONAL_PAGE':'OUTSIDE_PUBLIC_INFORMATION_SCOPE'};
 const params=[...u.searchParams];
 if(params.length){
  if(!/^\/faqs(?:eng)?\.aspx$/i.test(path)||params.length!==1||params[0][0].toLowerCase()!=='pentypeid'||!/^([1-9]|1[0-9]|20)$/.test(params[0][1]))return {reason:'UNRECOGNISED_QUERY'};
  u.search='?pentypeid='+params[0][1];
 }
 return {url:allowedPage(u.href)||u.href,kind:'html'};
}
// These public counterparts are explicitly supported by the portal adapter. No arbitrary URL rewriting.
export function languageAlternates(value){
 const link=classifyLink(value);if(link.kind!=='html')return [];
 const u=new URL(link.url);
 const counterparts={'/index.aspx':'/index_en.aspx','/index_en.aspx':'/index.aspx','/indexeng.aspx':'/index.aspx','/schemes.aspx':'/SchemesEng.aspx','/schemeseng.aspx':'/Schemes.aspx','/faqs.aspx':'/FAQsEng.aspx','/faqseng.aspx':'/FAQs.aspx'};
 const path=counterparts[u.pathname.toLowerCase()];if(!path)return [];
 u.pathname=path;
 return [{...classifyLink(u.href),label:/eng|_en/i.test(path)?'English version':'Malayalam version'}];
}
export function crawlSeeds(config){
 if(!Array.isArray(config.paths)||!config.paths.includes(PENSION_START))throw new Error('Missing pension homepage seed');
 const urls=[...new Set(config.paths.map(url=>{
  const link=classifyLink(url);if(link.kind!=='html')throw new Error('Invalid public page seed');
  return link.url;
 }))];
 if(urls.length>config.maxPages)throw new Error('Page limit is smaller than seed list');
 return urls.map(url=>({url,depth:0,label:'Sevana Pension'}));
}
export function publicPostback(href,id,url){
 const u=sourceURL(url);if(!u||!/^\/FAQs(?:Eng)?\.aspx$/i.test(u.pathname))return null;
 const match=/^javascript:__doPostBack\('((?:ctl00\$ContentPlaceHolder1\$GridView1\$ctl[0-9]{2}\$)(lnkamount|lnkcriteria|lnkattachment))',''\);?$/i.exec(href||'');
 if(!match||id!==match[1].replaceAll('$','_'))return null;
 return {id,target:match[1],detail:{lnkamount:'amount',lnkcriteria:'criteria',lnkattachment:'documents'}[match[2].toLowerCase()]};
}
export function isUnavailableRedirect(url,status,location){
 if(status<300||status>=400||!location)return false;
 const target=sourceURL(location,url);
 return target?.pathname.toLowerCase()==='/error.htm';
}
export function browserRequestAllowed(url,method,type,isMain,action=null,postData=''){
 if(method==='POST'){
  // Only observed public FAQ controls may POST, including ASP.NET UpdatePanel XHRs.
  if(!(isMain||type==='xhr')||!action||url!==action.url||postData.length>300000)return false;
  const params=new URLSearchParams(postData);
  return !!publicPostback("javascript:__doPostBack('"+action.target+"','')",action.id,url)&&params.get('__EVENTTARGET')===action.target&&params.get('__EVENTARGUMENT')==='';
 }
 if(method!=='GET')return false;
 const u=sourceURL(url);if(!u)return false;
 if(isMain)return classifyLink(url).kind==='html';
 if(type==='document')return false; // No subframes, even on the source host.
 if(type==='script')return /\.js$/i.test(u.pathname)||/^\/(?:ScriptResource|WebResource)\.axd$/i.test(u.pathname);
 if(type==='stylesheet')return /\.css$/i.test(u.pathname)||/^\/WebResource\.axd$/i.test(u.pathname);
 return false; // No tracking, images/media, WebSockets, form submission or XHR records.
}
