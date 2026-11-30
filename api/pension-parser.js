import { parseDocument } from 'htmlparser2';
import { selectAll,selectOne } from 'css-select';
import { textContent,removeElement } from 'domutils';
import { allowedPage,PENSION_ORIGIN } from './pension-config.js';
import { articleStructure } from '../scripts/crawler/article.mjs';
const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
const text=el=>el?clean(textContent(el)):'';
const lang=s=>/[\u0d00-\u0d7f]/.test(s)?'ml':'en';
const bilingual=s=>({en:lang(s)==='en'?s:'',ml:lang(s)==='ml'?s:''});
export function isMaintenance(body){return /maintenance[\s-]*mode|under maintenance|temporarily unavailable|scheduled maintenance/i.test(body.slice(0,8000));}
export function parsePensionPage(html,url){
 const root=parseDocument(html,{decodeEntities:true});
 for(const node of selectAll('script,style,noscript,input,select,textarea,button,iframe',root))removeElement(node);
 const title=text(selectOne('title',root));
 const main=selectOne('#content-page',root)||selectOne('main',root)||selectOne('body',root)||root;
 const excerpt=text(main).slice(0,16000);
 const links=[];const seen=new Set();const skipped=[];
 for(const a of selectAll('a[href]',root)){
  const href=a.attribs.href;if(!href||href.startsWith('#')||/^(?:javascript|mailto|tel):/i.test(href))continue;const selected=allowedPage(href,url);
  if(selected&&!seen.has(selected)){seen.add(selected);links.push({url:selected,label:text(a).slice(0,300)});}
  else if(!selected && /scheme|criteria|\.pdf|മാനദണ്ഡ|സ്കീം|പദ്ധതി/i.test(href+' '+text(a)) && skipped.length<30){
   try{const u=new URL(href,url);if(u.protocol==='https:'||u.protocol==='http:')skipped.push({url:u.href.slice(0,500),reason:'OUTSIDE_HTML_PILOT'});}catch{}
  }
 }
 const schemes=[];
 if(/^\/schemes(?:eng)?\.aspx$/i.test(new URL(url).pathname)){
  for(const panel of selectAll('#content-page .toggle',root)){
   // Chromium repairs a missing closing anchor in the source into empty links in the next panel.
   const heading=selectAll('.tab-index a',panel).find(a=>text(a).length>=3);
   const content=selectOne('.content-tab',panel);
   const criteria=content&&selectAll('a[href]',content).map(a=>allowedPage(a.attribs.href,url)).find(href=>href&&new URL(href).searchParams.has('pentypeid'));
   if(!heading||!content||!criteria)continue;
   const name=text(heading);const description=text(content);
   if(name.length<3||description.length<50)continue;
   const sourceLanguage=lang(name+' '+description);
   const id='pension-'+new URL(criteria).searchParams.get('pentypeid');
   const categories=[];const words=name.toLowerCase();
   if(/old.age|elder|വാര്‍ദ്ധക്യ|വാർദ്ധക്യ/.test(words))categories.push('seniors');
   if(/widow|women|വിധവ|വനിത/.test(words))categories.push('women');
   if(/disab|വൈകല്യ|ഡിസബിലിറ്റി|വികലാംഗ/.test(words))categories.push('disability');
   if(/agricult|farmer|കര്‍ഷ|കർഷ/.test(words))categories.push('agriculture');
   const scope=/national|ദേശീയ/i.test(name)?'central':'state';
   schemes.push({id,title:bilingual(name),summary:bilingual(description.slice(0,900)),sourceText:bilingual(description.slice(0,12000)),sourceStructure:{[sourceLanguage]:articleStructure(content,description.slice(0,12000))},aliases:[name],department:'local-government',categories,scope,sourceId:'pension',sourceUrl:url,sourceUrls:{en:sourceLanguage==='en'?url:'',ml:sourceLanguage==='ml'?url:''},applicationUrl:PENSION_ORIGIN+'/index.aspx',applicationUrls:{en:PENSION_ORIGIN+'/index_en.aspx',ml:PENSION_ORIGIN+'/index.aspx'},criteriaUrl:criteria,criteriaUrls:{en:/FAQsEng/i.test(criteria)?criteria:'',ml:/FAQsEng/i.test(criteria)?'':criteria},originalLanguage:sourceLanguage,translation:{en:sourceLanguage==='en'?'original':'unavailable',ml:sourceLanguage==='ml'?'original':'unavailable'},rules:null,rulesComplete:false,documents:[],steps:[],applicationStatus:'unknown',deadline:null,lastVerifiedAt:null});
  }
 }
 return {title,excerpt,links,skipped,schemes};
}
