import { parseDocument } from 'htmlparser2';
import { selectAll,selectOne } from 'css-select';
import { textContent,removeElement } from 'domutils';
import { classifyLink,publicPostback } from './policy.mjs';
const clean=value=>String(value||'').replace(/\s+/g,' ').trim();
function contentText(node){
 if(node.type==='text')return node.data||'';
 const value=(node.children||[]).map(contentText).join('');
 return /^(?:p|div|section|article|li|tr|td|th|h[1-6]|br|table)$/.test(node.name||'')?' '+value+' ':value;
}
export function extractFAQDetails(tree,url){
 if(!/^\/faqs(?:eng)?\.aspx$/i.test(new URL(url).pathname))return [];
 const prefix='#ctl00_ContentPlaceHolder1_';
 return [['criteria','BulletedList1','lblPenType'],['documents','BulletedList2','lblPentype3'],['amount','Grdrate','lblPentype2']].flatMap(([kind,id,heading])=>{
  const node=selectOne(prefix+id,tree);if(!node)return [];
  const cells=kind==='amount'?selectAll('tr',node).map(row=>(row.children||[]).filter(cell=>cell.name==='th'||cell.name==='td').map(cell=>clean(contentText(cell)))).filter(row=>row.length):null;
  const items=cells?cells.map(row=>row.join(' · ')):selectAll('li',node).map(item=>clean(contentText(item))).filter(Boolean);
  if(!items.length)return [];
  return [{kind,label:clean(textContent(selectOne(prefix+heading,tree)||node)).slice(0,1000),text:items.join('\n').slice(0,20000),...(cells?{table:{headers:cells[0],rows:cells.slice(1)}}:{})}];
 });
}
export function extractPage(html,url){
 const tree=parseDocument(html,{decodeEntities:true});
 const title=clean(textContent(selectOne('title',tree)||tree)).slice(0,500);
 const links=[],actions=[],skipped=[],seen=new Set();
 for(const a of selectAll('a[href]',tree)){
  const href=a.attribs.href,label=clean(textContent(a)).slice(0,500);
  if(!href||href.startsWith('#'))continue;
  if(/^javascript:/i.test(href)){
   const action=publicPostback(href,a.attribs.id,url);
   if(action){
    let row=a.parent;while(row&&row.name!=='tr')row=row.parent;
    const cells=row?selectAll('td',row):[];
    actions.push({...action,url,label,schemeLabel:cells[1]?clean(textContent(cells[1])):''});
   }else if(/__doPostBack/i.test(href)&&!/ctl00\$Homemal/.test(href))skipped.push({url,reason:'POSTBACK_REQUIRES_ADAPTER',label});
   continue;
  }
  const choice=classifyLink(href,url);
  if(choice.url&&!seen.has(choice.url)){seen.add(choice.url);links.push({...choice,label});}
  else if(!choice.url){try{const target=new URL(href,url);if(/^https?:$/.test(target.protocol))skipped.push({url:target.href.slice(0,1500),reason:choice.reason,label});}catch{}}
 }
 for(const node of selectAll('script,style,noscript,nav,header,footer,input,select,textarea,button,iframe,#header,#footer',tree))removeElement(node);
 const faqDetails=extractFAQDetails(tree,url);
 const main=selectOne('#ctl00_UpdatePanel1',tree)||selectOne('#content-page',tree)||selectOne('main',tree)||selectOne('article',tree)||selectOne('#content',tree)||selectOne('body',tree)||tree;
 const sections=selectAll('h1,h2,h3,h4,h5,p,li,tr',main).map(node=>({kind:node.name,text:clean(contentText(node))})).filter(x=>x.text);
 const fullText=clean(contentText(main));
 const tables=selectAll('table',main).slice(0,30).map(table=>selectAll('tr',table).slice(0,300).map(row=>selectAll('th,td',row).slice(0,30).map(cell=>clean(contentText(cell)).slice(0,4000))));
 const truncated=fullText.length>150000||sections.length>2000||links.length>2000||actions.length>100;
 if(truncated)skipped.push({url,reason:'PAGE_TEXT_LIMIT',label:title});
 return {title,faqDetails,text:fullText.slice(0,150000),sections:sections.slice(0,2000),tables,truncated,links:links.slice(0,2000),actions:actions.slice(0,100),skipped:skipped.slice(0,1000)};
}
