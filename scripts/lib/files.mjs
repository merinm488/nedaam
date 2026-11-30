import { mkdir,readFile,writeFile,rename } from 'node:fs/promises';
import { dirname } from 'node:path';
import { createHash } from 'node:crypto';
export const root=new URL('../../',import.meta.url).pathname;
export const hash=value=>createHash('sha256').update(value).digest('hex');
export const readJSON=async path=>JSON.parse(await readFile(path,'utf8'));
export async function writeJSON(path,value){
 await mkdir(dirname(path),{recursive:true});
 const temp=path+'.'+process.pid+'.tmp';
 await writeFile(temp,JSON.stringify(value,null,2)+'\n');await rename(temp,path);
}
