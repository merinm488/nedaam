import { parseDocument } from 'htmlparser2';
import { selectAll,selectOne } from 'css-select';
import { removeElement,textContent } from 'domutils';
import { sourceFor,DEPARTMENT_IDS } from '../../api/source-config.js';
import { articleBlocks } from './article.mjs';
import { nodeText,readingFromBlocks,seeds,collectLinks } from './portal-common.mjs';
// Traverse public information, not logins, citizen records, searches or writes.
// Import decisions are separately reviewed against this hash-checked evidence.
export function departmentAdapter(id){
 if(!DEPARTMENT_IDS.includes(id))throw new Error('Unknown department');
 const source=sourceFor(id),origin=new URL(source.url).origin;
 function classifyLink(value,base=source.url){
  try{
   const u=new URL(value,base);
   // Some official CMS links still use http. Collect their HTTPS counterpart only.
   if(u.protocol==='http:'&&u.hostname===new URL(origin).hostname&&!u.port)u.protocol='https:';
   if(u.origin!==origin||u.username||u.password||u.href.length>1500||/%(?:2f|5c|00|25)|\\/i.test(u.pathname))return {reason:'OTHER_HOST_OR_UNSAFE_URL'};
   u.hash='';
   if(/(?:^|\/)(?:wp-admin|wp-login|wp-json|xmlrpc|login|log-in|logout|admin|user|search|search-page|component\/users)(?:[/._-]|$)/i.test(u.pathname))return {reason:'PRIVATE_OR_INTERACTIVE_PATH'};
   if(/\.pdf$/i.test(u.pathname)&&!u.search)return {url:u.href,kind:'pdf'};
   if(/\.(?:xml|rss|json|zip|docx?|xlsx?|pptx?|jpe?g|png|gif|svg|webp|mp[34]|avi|css|js|txt|ico)$/i.test(u.pathname))return {reason:'UNSUPPORTED_DOCUMENT'};
   if(id==='sha'&&u.pathname==='/index.php'){
    const rest=u.searchParams.get('rest_route')||'',keys=[...u.searchParams.keys()];
    if(keys.length===1&&/^\/wp\/v2\/(?:pages|posts)\/\d{1,8}$/.test(rest))return {url:u.href,kind:'html'};
    if(rest==='/wp/v2/pages'&&keys.length===4&&keys.every(k=>['rest_route','per_page','page','_fields'].includes(k))&&u.searchParams.get('_fields')==='id,status,link,title,content.protected'&&u.searchParams.get('per_page')==='100'&&/^(?:[1-9]|1\d|20)$/.test(u.searchParams.get('page')||''))return {url:u.href,kind:'html'};
   }
   const allowed={page_id:/^\d{1,8}$/,p:/^\d{1,8}$/,cat:/^\d{1,8}$/,paged:/^\d{1,3}$/,page:/^\d{1,3}$/,lang:/^(?:en|ml|mal)$/,start:/^\d{1,5}$/,option:/^com_(?:content|sppagebuilder)$/,view:/^(?:article|page|category)$/,id:/^\d{1,8}$/,catid:/^\d{1,8}$/,Itemid:/^\d{1,8}$/};
   for(const [key,value] of u.searchParams)if(!allowed[key]?.test(value)||u.searchParams.getAll(key).length!==1)return {reason:'UNRECOGNISED_QUERY'};
   if(id==='kboc'&&!/^\/kboc\/(?:$|public\/view\/[a-z0-9_-]+\/?$)/i.test(u.pathname))return {reason:'OUTSIDE_PUBLIC_INFORMATION_SCOPE'};
   u.searchParams.sort();
   return {url:u.href,kind:'html'};
  }catch{return {reason:'OTHER_HOST_OR_UNSAFE_URL'};}
 }
 function extractPage(html,url){
  let tree=parseDocument(html,{decodeEntities:true}),publicUrl=null;
  const rest=new URL(url).searchParams.get('rest_route');
  if(id==='sha'&&rest){
   const data=JSON.parse(textContent(selectOne('pre',tree)||tree));
   if(rest==='/wp/v2/pages'){
    if(!Array.isArray(data)||data.some(p=>p.status!=='publish'||!Number.isInteger(p.id)||p.content?.protected!==false||classifyLink(p.link).kind!=='html'))throw new Error('PUBLIC_CONTENT_IDENTITY_MISMATCH');
    const links=data.map(p=>({url:origin+'/index.php?rest_route=/wp/v2/pages/'+p.id,kind:'html',label:p.title.rendered}));
    const page=Number(new URL(url).searchParams.get('page'));
    if(data.length===100&&page<20)links.push({url:origin+'/index.php?rest_route=/wp/v2/pages&per_page=100&_fields=id,status,link,title,content.protected&page='+(page+1),kind:'html',label:'Public pages continuation'});
    return {title:'Public pages',text:data.map(p=>p.title.rendered).join('\n'),links,skipped:[],sections:[],tables:[],actions:[],faqDetails:[]};
   }
   if(data.status!=='publish'||data.content?.protected!==false||String(data.id)!==rest.split('/').at(-1)||classifyLink(data.link).kind!=='html')throw new Error('PUBLIC_CONTENT_IDENTITY_MISMATCH');
   publicUrl=data.link;tree=parseDocument('<h1>'+data.title.rendered+'</h1><div class="entry-content">'+data.content.rendered+'</div>');
  }
  const discovered=collectLinks(tree,publicUrl||url,classifyLink);
  if(id==='sha')for(const alternate of selectAll('link[rel=alternate][type="application/json"][href]',tree)){
   const link=classifyLink(alternate.attribs.href,url);if(link.kind==='html'&&new URL(link.url).searchParams.has('rest_route'))discovered.links.unshift({...link,label:'Official public JSON representation'});
  }
  // Include navigation for discovery, but never in article evidence.
  const selectors={agriculture:'.entry-content',stdd:'#sp-component',kboc:'.whitebg2 .container, .kboc-main',hpwc:'.entry-content',lc:'.region-content',sha:'.entry-content',health:'main'};
  const title=nodeText(selectOne('h1.entry-title,h1.page-title,.page-header h1,.page-header h2,.custom-website-page-header h4,h1',tree)||selectOne('title',tree));
  const main=selectOne(selectors[id],tree);
  for(const node of selectAll('script,style,noscript,iframe,nav,header,footer,form,.breadcrumb,.breadcrumbs,.sharedaddy,.post-navigation,.entry-meta,.wp-block-search',tree))removeElement(node);
  const reading=main?readingFromBlocks(articleBlocks(main),100000):{text:'',sourceStructure:[],truncated:false};
  const skipped=[...discovered.skipped];
  if(!main)skipped.push({url,reason:'DEPARTMENT_CONTENT_NOT_FOUND'});
  // The entire isolated article is retained locally even if too big to import.
  return {title,publicUrl,...reading,links:discovered.links.sort((a,b)=>Number(/scheme|welfare|benefit|pension|education|health|agriculture|social|assistance/i.test(b.label+' '+b.url))-Number(/scheme|welfare|benefit|pension|education|health|agriculture|social|assistance/i.test(a.label+' '+a.url))),skipped,sections:[],tables:[],actions:[],faqDetails:[]};
 }
 return {classifyLink,extractPage,acceptsJSON:url=>id==='sha'&&/^\/wp\/v2\/(?:pages|posts)(?:\/\d{1,8})?$/.test(new URL(url).searchParams.get('rest_route')||''),crawlSeeds:config=>seeds(config,classifyLink,source),languageAlternates:()=>[],isUnavailableRedirect:()=>false,browserRequestAllowed:(url,method,type,main)=>{
  if(method!=='GET')return false;
  if(main)return classifyLink(url).kind==='html';
  // These CMS scheme bodies are server-rendered. No subresource or script
  // request is needed to read them; dynamic-only omissions remain explicit.
  return false;
 }};
}
