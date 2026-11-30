import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { root,hash } from '../lib/files.mjs';
export async function processDocuments(items,directory,classifyLink){
 const documents=[];
 for(const doc of items){
  if(classifyLink(doc.url).kind!=='pdf')throw new Error('Unexpected document URL');
  const result={...doc,text:'',pageCount:0,needsOCR:false};documents.push(result);
  if(doc.errorCode)continue;
  if(!/^raw\/[a-f0-9]{64}\.pdf$/.test(doc.file||''))throw new Error('Invalid document path');
  const path=resolve(directory,doc.file),bytes=await readFile(path);
  if(hash(bytes)!==doc.contentHash)throw new Error('Evidence hash mismatch: '+doc.url);
  const python=existsSync(resolve(root,'.venv/bin/python'))?resolve(root,'.venv/bin/python'):'python3';
  const child=spawnSync(python,['-I',resolve(root,'scripts/process/pdf_text.py'),path],{encoding:'utf8',timeout:20000,maxBuffer:2000000});
  if(child.status!==0){result.errorCode='PDF_EXTRACTION_FAILED';continue;}
  try{Object.assign(result,JSON.parse(child.stdout));if(result.needsOCR)result.errorCode='PDF_NEEDS_OCR';}catch{result.errorCode='PDF_EXTRACTION_FAILED';}
 }
 return documents;
}
