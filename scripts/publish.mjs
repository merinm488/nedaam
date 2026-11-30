import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { isDeepStrictEqual } from 'node:util';
import { cp,mkdir } from 'node:fs/promises';
import { root,readJSON,writeJSON } from './lib/files.mjs';
import { validatePublication } from './lib/publication.mjs';
import { buildSnapshot } from './build.mjs';
import { withEnglishTranslations,englishReadingGaps } from './process/translations.mjs';
import { withApplicationRequirements } from './process/applications.mjs';
const origin='https://mer-nedaam.fazt.sh';
const path=process.env.NEDAAM_CATALOGUE||resolve(root,'artifacts/pension/catalogue.json');
const source=await readJSON(path),sourceError=validatePublication(source);if(sourceError)throw new Error(sourceError);
const candidate=withApplicationRequirements(withEnglishTranslations(source)),invalid=validatePublication(candidate);if(invalid)throw new Error(invalid);
if(process.argv.slice(2).some(x=>x!=='--allow-older'))throw new Error('Only --allow-older is supported (explicit rollback).');
const allowOlder=process.argv.includes('--allow-older');
const languageGaps=englishReadingGaps(candidate);
if(!allowOlder&&languageGaps.length)throw new Error('Prepare complete English reading before publishing: '+JSON.stringify(languageGaps));
async function get(path){const response=await fetch(origin+path,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(90000)});if(!response.ok)throw new Error('Live verification failed: HTTP '+response.status);return response.json();}
const before=await get('/api/catalogue');
// Discovery returns compact diagnostics; rollback backups retain the full audit.
const beforeAudit=await get('/api/refresh');
if(beforeAudit.runId!==before.runId)throw new Error('Live snapshot changed during backup; retry before deploying.');
before.refresh=beforeAudit;
if(!allowOlder&&before.generatedAt&&Date.parse(candidate.generatedAt)<Date.parse(before.generatedAt))throw new Error('Refusing an older snapshot. Use --allow-older only for an intentional rollback.');
if(!allowOlder&&(before.schemes||[]).some(old=>!candidate.schemes.some(s=>s.id===old.id)))throw new Error('Snapshot would drop existing schemes. Merge the last published catalogue before processing.');
const release=resolve(root,'artifacts/releases',candidate.runId+'-'+Date.now());
await mkdir(release,{recursive:true});await writeJSON(resolve(release,'previous-live-catalogue.json'),before);
const {output}=await buildSnapshot(path);
function holm(args){const result=spawnSync('holm',args,{cwd:root,stdio:'inherit',timeout:120000});if(result.error||result.status!==0)throw new Error('Holm command failed; do not assume publication succeeded.');}
holm(['app','validate',output,'--spec-v1']);
// Fixed, already-owned host and existing scoped peer. No admin token or importer is involved.
holm(['@zyt-space','app','deploy',output,'--spec-v1','--host','mer-nedaam.fazt.sh','--force']);
await cp(output,resolve(release,'deploy'),{recursive:true});
let verified=false;
for(let attempt=0;attempt<5;attempt++){
 try{
  const [live,health]=await Promise.all([get('/api/catalogue'),get('/api/health')]);
  verified=health.mode==='owner-local-snapshot'&&live.runId===candidate.runId&&live.generatedAt===candidate.generatedAt&&live.schemes.length===candidate.schemes.length&&candidate.schemes.every(s=>live.schemes.some(item=>item.id===s.id&&isDeepStrictEqual(item,s)));
 }catch(error){console.error('Read-only verification attempt failed; not redeploying:',error.message);}
 if(verified)break;
 await new Promise(r=>setTimeout(r,1000));
}
if(!verified)throw new Error('Deployment returned success but live data did not match. Inspect before retrying.');
await writeJSON(resolve(root,'artifacts/pension/published.json'),{runId:candidate.runId,verifiedAt:new Date().toISOString(),url:origin,schemes:candidate.schemes.length,release});
console.log('Verified live update:',origin,'—',candidate.schemes.length,'schemes, snapshot',candidate.runId);
