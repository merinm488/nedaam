import { resolve } from 'node:path';
import { copyFile } from 'node:fs/promises';
import { root,readJSON,writeJSON } from './lib/files.mjs';
import { configuredSources } from './crawler/sources.mjs';
import { processRun } from './process/catalogue.mjs';
import { processLsgRun } from './process/lsg.mjs';
import { processKeralaRun } from './process/kerala.mjs';
import { processPortalRun } from './process/portals.mjs';
import { processDepartmentRun } from './process/departments.mjs';
import { priorSourceSchemes } from './process/deduplicate.mjs';
import { mergeCatalogues } from './process/merge.mjs';
import { withApplicationRequirements } from './process/applications.mjs';
const configs=await configuredSources(process.argv.slice(2));
// Keep the existing publication path so builds, deployments and rollback commands remain compatible.
const output=resolve(root,'artifacts/pension/catalogue.json');
let previous={schemes:[],sources:[]};
try{previous=await readJSON(output);}catch(error){if(error.code!=='ENOENT')throw error;}
const results=[];
for(const config of configs){
 let pointer;
 try{pointer=await readJSON(resolve(root,'artifacts',config.id,'latest-crawl.json'));}
 catch(error){if(error.code!=='ENOENT')throw error;results.push({sourceId:config.id,error:'SOURCE_NOT_COLLECTED'});continue;}
 if(!/^browser-[0-9a-f-]{36}$/.test(pointer.runId))throw new Error('Invalid local run pointer');
 const directory=resolve(root,'artifacts',config.id,'runs',pointer.runId);
 const run=await readJSON(resolve(directory,'crawl.json'));
 if(run.runId!==pointer.runId||run.sourceUrl!==config.url)throw new Error('Mismatched local run pointer');
 if(run.status==='failed'){results.push({sourceId:config.id,run,error:'SOURCE_REFRESH_FAILED'});continue;}
 const processSource={pension:processRun,lsg:processLsgRun,kerala:processKeralaRun,suneethi:processPortalRun,fims:processPortalRun}[config.id]||processDepartmentRun;
 let result;
 try{result=await processSource(run,directory,{schemes:priorSourceSchemes(previous,config.id)});}
 catch(error){if(error.message!=='NO_REVIEWED_SCHEMES_COLLECTED')throw error;results.push({sourceId:config.id,run,error:error.message});continue;}
 const {catalogue,processed}=result;
 await writeJSON(resolve(directory,'processed.json'),processed);
 await writeJSON(resolve(directory,'catalogue.json'),catalogue);
 results.push({sourceId:config.id,run,catalogue});
 console.log(config.name+':',catalogue.schemes.length,'schemes;',catalogue.pendingCount,'items need review.');
}
const catalogue=withApplicationRequirements(mergeCatalogues(results,previous));
if(previous.schemes.length)await copyFile(output,resolve(root,'artifacts/pension/previous-catalogue.json'));
await writeJSON(output,catalogue);
console.log('Processed',catalogue.schemes.length,'schemes across',catalogue.sources.length,'sources.');
console.log('Local catalogue:',output);
console.log('Not published yet. Run npm run publish to update the website.');
