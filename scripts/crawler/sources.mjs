import { resolve } from 'node:path';
import { root,readJSON } from '../lib/files.mjs';
import { sourceFor,DEPARTMENT_IDS } from '../../api/source-config.js';
import { departmentAdapter } from './departments.mjs';
import * as pension from './policy.mjs';
import { extractPage } from './extract.mjs';
import * as lsg from './lsg.mjs';
import * as kerala from './kerala.mjs';
import * as suneethi from './suneethi.mjs';
import * as fims from './fims.mjs';
export function adapterFor(id){
 if(id==='pension')return {...pension,extractPage};
 if(id==='lsg')return lsg;
 if(id==='kerala')return kerala;
 if(id==='suneethi')return suneethi;
 if(id==='fims')return fims;
 if(DEPARTMENT_IDS.includes(id))return departmentAdapter(id);
 throw new Error('Unknown crawler source: '+id);
}
export async function configuredSources(args=[]){
 const configs=await readJSON(resolve(root,'config/sources.json'));
 if(!Array.isArray(configs)||!configs.length||new Set(configs.map(c=>c.id)).size!==configs.length)throw new Error('Invalid source configuration');
 for(const config of configs){
  if(config.url!==sourceFor(config.id)?.url||config.adapter!=='local-playwright')throw new Error('Unsupported source configuration');
  if(!Number.isInteger(config.maxPages)||config.maxPages<1||config.maxPages>500||!Number.isInteger(config.maxDocuments)||config.maxDocuments<0||config.maxDocuments>100||!Number.isInteger(config.maxDepth)||config.maxDepth<1||config.maxDepth>8)throw new Error('Invalid crawler limits');
  const adapter=adapterFor(config.id);adapter.crawlSeeds(config);
  if(DEPARTMENT_IDS.includes(config.id)){
   const reviews=await readJSON(resolve(root,'config/department-scheme-reviews.json'));
   if(reviews.version!==1||!Array.isArray(reviews.schemes))throw new Error('Invalid department review manifest');
   const reviewed=reviews.schemes.filter(s=>s.sourceId===config.id).flatMap(s=>s.parts.map(part=>{
    const link=adapter.classifyLink(part.url);if(link.kind!=='html')throw new Error('Invalid reviewed department URL');return link.url;
   }));
   config.paths=[...new Set([...config.paths,...reviewed])];adapter.crawlSeeds(config);
  }
  if(config.id==='kerala'){
   // Rolling news indexes must not make a previously reviewed scheme disappear
   // from the next crawl. Expired reviews still need fresh evidence for review;
   // seeding a URL never renews its activity or application status.
   const reviews=await readJSON(resolve(root,'config/kerala-scheme-reviews.json'));
   if(reviews.version!==1||!Array.isArray(reviews.schemes))throw new Error('Invalid Kerala review manifest');
   const reviewed=reviews.schemes.flatMap(review=>['en','mal'].map(language=>{
    const url=new URL(review.path,config.url);url.searchParams.set('lan',language);
    const link=adapter.classifyLink(url.href);if(link.kind!=='html')throw new Error('Invalid reviewed Kerala URL');return link.url;
   }));
   config.paths=[...new Set([...config.paths,...reviewed])];adapter.crawlSeeds(config);
  }
 }
 if(!args.length)return configs;
 if(args.length===2&&args[0]==='--source'&&args[1]==='departments')return configs.filter(c=>DEPARTMENT_IDS.includes(c.id));
 if(args.length!==2||args[0]!=='--source'||!configs.some(c=>c.id===args[1]))throw new Error('Use no arguments for all sources, or --source '+configs.map(c=>c.id).join('|')+'.');
 return configs.filter(c=>c.id===args[1]);
}
