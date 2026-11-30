// Structured reading is a lossless view over sourceText, not another summary.
// Offsets keep the published snapshot small and bind formatting to exact text.
export const cleanText=value=>String(value||'').replace(/\s+/g,' ').trim();
export function validSourceStructure(structure,text){
 if(!Array.isArray(structure)||structure.length>2000||typeof text!=='string')return false;
 let cursor=0;
 for(const block of structure){
  if(!block||!['p','heading','li'].includes(block.kind)||!Number.isInteger(block.start)||!Number.isInteger(block.end)||block.start<cursor||block.end<=block.start||block.end>text.length||text.slice(cursor,block.start).trim())return false;
  cursor=block.end;
 }
 return !text.slice(cursor).trim();
}
export function structureFromBlocks(text,blocks){
 const structure=[];let cursor=0;
 const add=(kind,start,end)=>{while(start<end&&/\s/.test(text[start]))start++;while(end>start&&/\s/.test(text[end-1]))end--;if(start<end)structure.push({kind,start,end});};
 for(const block of blocks){
  if(!block.text?.trim())continue;
  const start=text.indexOf(block.text,cursor);
  if(start<0)continue; // Unknown formatting must never discard the underlying text.
  add('p',cursor,start);add(block.kind,start,start+block.text.length);cursor=start+block.text.length;
 }
 add('p',cursor,text.length);
 return structure;
}
export function sourceBlocks(text,structure){
 if(validSourceStructure(structure,text))return structure.map(block=>({kind:block.kind,text:text.slice(block.start,block.end)}));
 return String(text||'').split(/\n+/).map(text=>({kind:'p',text:text.trim()})).filter(block=>block.text);
}
export function headedText(blocks,kind){
 const pattern=kind==='criteria'?/^(?:eligibility(?: criteria)?|service eligibility|criteria|who can apply|അർഹത|അര്‍ഹത|അർഹതാ മാനദണ്ഡങ്ങൾ|അര്‍ഹതാ മാനദണ്ഡങ്ങള്‍)\s*:?$/i:/^(?:documents required|required documents|documents|ആവശ്യമായ രേഖകൾ|ആവശ്യമായ രേഖകള്‍)\s*:?$/i;
 const result=[];let collecting=false;
 for(const block of blocks){
  if(block.kind==='heading'){collecting=pattern.test(block.text);continue;}
  if(collecting)result.push(block.text);
 }
 return result.join('\n');
}
// A portal listing teaser is evidence, but is not an additional benefit. Keep it
// in sourceText for audit; omit it from reading only when the detail Description
// demonstrably contains the same text (including the completion of an ellipsis).
function portalReadingBlocks(scheme,language,text,blocks){
 if(scheme.sourceId!=='fims')return blocks;
 const intro=scheme.sourceVersions?.find(v=>v.part==='intro'&&v.language===language);
 const detail=scheme.sourceVersions?.find(v=>v.part==='detail'&&v.language===language);
 const structure=scheme.sourceStructure?.[language];
 if(intro&&detail&&validSourceStructure(structure,text)&&[intro.start,intro.end,detail.start,detail.end].every(Number.isInteger)&&intro.start===0&&intro.end>0&&intro.end<detail.start&&detail.start<detail.end&&detail.end===text.length&&!text.slice(intro.end,detail.start).trim()){
  const detailed=structure.filter(b=>b.start>=detail.start).map(b=>({kind:b.kind,text:text.slice(b.start,b.end)}));
  const index=detailed.findIndex(b=>b.kind==='heading'&&/^Description\s*:?$/i.test(b.text));
  const description=[];
  if(index>=0)for(const block of detailed.slice(index+1)){if(block.kind==='heading')break;description.push(block.text);}
  const teaser=cleanText(text.slice(intro.start,intro.end));
  const complete=cleanText(description.join(' ')),clipped=/(?:\.{3,}|…)\s*$/.test(teaser);
  const prefix=clipped?teaser.replace(/(?:\.{3,}|…)\s*$/,'').trim():teaser;
  if(prefix&&(complete===teaser||(clipped&&complete.startsWith(prefix))))blocks=detailed;
 }
 // Empty table fields are not sections. Never hide an empty heading on other
 // sources, where it may itself be a meaningful document/download link.
 const field=block=>block?.kind==='heading'&&/^(?:Name Of Service|Description|Scheme|Scheme Component|Service Eligibility|Documents required|How To Avail|Whom To Contact)\s*:?$/i.test(block.text);
 return blocks.filter((block,index)=>!field(block)||(blocks[index+1]&&!field(blocks[index+1])));
}
export function schemeReading(scheme,language){
 // A short translated card summary must never replace a complete description.
 const languages=[language,...['en','ml'].filter(lang=>lang!==language)];
 const chosen=languages.find(lang=>scheme.sourceText?.[lang]?.trim())||languages.find(lang=>scheme.summary?.[lang]?.trim())||language;
 const full=scheme.sourceText?.[chosen]?.trim();
 const text=full?scheme.sourceText[chosen]:scheme.summary?.[chosen]||'';
 const blocks=sourceBlocks(text,full?scheme.sourceStructure?.[chosen]:undefined);
 return {language:chosen,blocks:full?portalReadingBlocks(scheme,chosen,text,blocks):blocks};
}
