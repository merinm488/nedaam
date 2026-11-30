import { cleanText,structureFromBlocks } from '../../web/lib/source-content.js';
import { selectOne } from 'css-select';
// Walk the already isolated article body in document order. Do not select both
// a parent paragraph/list item and its children (which repeats nested content).
const containers=/^(?:p|div|section|article|ul|ol|li|table|thead|tbody|tfoot|tr|td|th|details|summary|h[1-6])$/;
const ignored=/^(?:script|style|noscript|iframe)$/;
function isBold(node){return /^(?:strong|b)$/.test(node.name||'')||/(?:^|;)\s*font-weight\s*:\s*(?:bold|[6-9]00)\s*(?:;|$)/i.test(node.attribs?.style||'');}
function boldOnly(node,bold=false){
 if(node.type==='text')return !node.data.trim()||bold;
 return (node.children||[]).every(child=>boldOnly(child,bold||isBold(node)));
}
export function articleBlocks(main){
 const blocks=[];let buffer='',kind='p';
 const flush=()=>{const text=cleanText(buffer);if(text)blocks.push({kind,text});buffer='';};
 function walk(node,parentKind='p'){
  if(node.type==='text'){buffer+=node.data;return;}
  if(ignored.test(node.name||''))return;
  if(node.name==='br'){flush();return;}
  const block=containers.test(node.name||'');
  const nextKind=node.name==='summary'||/^h[1-6]$/.test(node.name||'')||(['p','div'].includes(node.name)&&boldOnly(node)&&!selectOne('br,a',node))?'heading':node.name==='li'?'li':parentKind;
  if(block){flush();kind=nextKind;}
  for(const child of node.children||[])walk(child,nextKind);
  if(block){flush();kind=parentKind;}
 }
 walk(main);flush();return blocks;
}
export const articleStructure=(main,text)=>structureFromBlocks(text,articleBlocks(main));
