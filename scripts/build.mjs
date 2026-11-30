import { cp,mkdir,rm,readFile,writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { root } from './lib/files.mjs';
import { validatePublication } from './lib/publication.mjs';
import { withEnglishTranslations } from './process/translations.mjs';
import { withApplicationRequirements } from './process/applications.mjs';
export async function buildSnapshot(cataloguePath=process.env.NEDAAM_CATALOGUE||resolve(root,'artifacts/pension/catalogue.json'),output=resolve(root,'artifacts/deploy')){
 const source=JSON.parse(await readFile(cataloguePath,'utf8'));
 const sourceError=validatePublication(source);if(sourceError)throw new Error(sourceError);
 const catalogue=withApplicationRequirements(withEnglishTranslations(source));
 const invalid=validatePublication(catalogue);if(invalid)throw new Error(invalid);
 // Explicit allowlist: no keys, browser profiles, raw evidence, Python, tests or archived code.
 await rm(output,{recursive:true,force:true});await mkdir(output,{recursive:true});
 for(const path of ['web','holm.json','holm.symbol.svg'])await cp(resolve(root,path),resolve(output,path),{recursive:true});
 await mkdir(resolve(output,'api'),{recursive:true});
 await writeFile(resolve(output,'api/catalogue.json'),JSON.stringify(catalogue));
 await build({entryPoints:[resolve(root,'api/main.js')],outfile:resolve(output,'api/main.js'),bundle:true,platform:'browser',format:'esm',target:'es2022',minify:true,legalComments:'eof'});
 console.log('Staged snapshot',catalogue.runId,'in',output);
 return {catalogue,output};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)await buildSnapshot();
