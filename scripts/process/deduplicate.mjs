// Cross-source identities are explicitly reviewed, never guessed from generic
// names such as Pension or Marriage Assistance. Keep the saved canonical ID.
export function deduplicateSchemes(records,refreshedSources=[]){
 const result=records.filter(s=>!s.duplicateOf).map(s=>({...s})),byId=new Map(result.map(s=>[s.id,s]));
 if(byId.size!==result.length)throw new Error('Duplicate canonical scheme ID');
 for(const scheme of result){
  const retained=(scheme.additionalSources||[]).filter(s=>!refreshedSources.includes(s.sourceId));
  if(retained.length)scheme.additionalSources=retained;else delete scheme.additionalSources;
 }
 for(const duplicate of records.filter(s=>s.duplicateOf)){
  const target=byId.get(duplicate.duplicateOf);
  if(!target||target.id===duplicate.id)throw new Error('Missing or chained canonical scheme identity: '+duplicate.id);
  const {duplicateOf,additionalSources,...attachment}=duplicate;
  target.additionalSources=[...(target.additionalSources||[]).filter(s=>s.id!==duplicate.id),attachment];
 }
 return result;
}
// Make prior source evidence available for failure retention on selective runs.
export function priorSourceSchemes(catalogue,sourceId){
 return [...(catalogue.schemes||[]).filter(s=>s.sourceId===sourceId),...(catalogue.schemes||[]).flatMap(s=>(s.additionalSources||[]).filter(a=>a.sourceId===sourceId).map(a=>({...a,duplicateOf:s.id})))];
}
