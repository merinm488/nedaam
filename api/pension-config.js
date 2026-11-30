export const PENSION_HOST='welfarepension.lsgkerala.gov.in';
export const PENSION_ORIGIN='https://'+PENSION_HOST;
export const PENSION_START=PENSION_ORIGIN+'/index.aspx';
export const ROBOTS_URL=PENSION_ORIGIN+'/robots.txt';
export const CRAWLER_AGENT='NedaamBot/0.2 (+https://mer-nedaam.fazt.sh)';
export const MAX_PAGES=12; // Explicit HTML-only pilot; skipped links are reported.
export const PAGE_DELAY_MS=2000;
export const START_COOLDOWN_MS=60000;
export const LEASE_MS=30000;
export const RUN_LIFETIME_MS=10*60*1000;
export const SOURCE={id:'pension',name:'Sevana Pension',url:PENSION_START};
export function allowedPage(value,base=PENSION_START){
 try{
  const u=new URL(value,base);
  if(u.protocol!=='https:'||u.hostname!==PENSION_HOST||u.port||u.username||u.password)return null;
  const paths={'/index.aspx':'/index.aspx','/indexeng.aspx':'/indexEng.aspx','/index_en.aspx':'/index_en.aspx','/schemes.aspx':'/Schemes.aspx','/schemeseng.aspx':'/SchemesEng.aspx','/faqs.aspx':'/FAQs.aspx','/faqseng.aspx':'/FAQsEng.aspx'};
  const path=paths[u.pathname.toLowerCase()];if(!path)return null;
  const entries=[...u.searchParams.entries()];
  if(entries.length){
   if(!path.toLowerCase().startsWith('/faqs')||entries.length!==1||entries[0][0].toLowerCase()!=='pentypeid'||!/^([1-9]|1[0-9]|20)$/.test(entries[0][1]))return null;
   return PENSION_ORIGIN+path+'?pentypeid='+entries[0][1];
  }
  return PENSION_ORIGIN+path;
 }catch{return null;}
}
export function emptyCatalogue(){return {schemaVersion:2,runId:'not-yet-refreshed',generatedAt:null,schemes:[],sources:[{...SOURCE,status:'not_checked',lastAttemptedAt:null,lastCheckedAt:null,message:''}],pendingCount:0};}
