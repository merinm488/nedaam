// Owner-operated pipeline. Nothing runs on a schedule or in the Holm runtime.
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { root } from './lib/files.mjs';
if(process.argv.length>2)throw new Error('Run npm run refresh without arguments.');
for(const script of ['crawler/crawl.mjs','process.mjs','publish.mjs']){
 const result=spawnSync(process.execPath,[resolve(root,'scripts',script)],{cwd:root,stdio:'inherit'});
 if(result.error||result.status!==0){console.error('Stopped at',script,'— later stages were not run.');process.exit(result.status||1);}
}
