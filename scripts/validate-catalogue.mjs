import { readFile } from 'node:fs/promises';
import { validatePublication } from './lib/publication.mjs';
const path=process.argv[2]||'artifacts/pension/catalogue.json';
const text=await readFile(path,'utf8');
const error=validatePublication(JSON.parse(text));
if(error)throw new Error(error);
console.log('Validated '+path+' ('+Buffer.byteLength(text)+' bytes)');
