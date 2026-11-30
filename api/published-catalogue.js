import { emptyCatalogue } from './pension-config.js';
// Deployment is the publication boundary. No runtime crawling or writes to public storage.
export function getPensionCatalogue(env){
 return env.holm.private.readJSON('catalogue.json')||emptyCatalogue();
}
export function publicationStatus(data){
 return data.refresh||{mode:'owner-manual',status:data.generatedAt?'completed':'idle',runId:data.generatedAt?data.runId:null,lastSuccessAt:data.generatedAt,pages:[],skipped:[],completed:0,total:0,schemeCount:data.schemes.length};
}
