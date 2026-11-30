export const localize=(value,language)=>value?.[language]||value?.en||value?.ml||'';
export const schemeURL=(scheme,field,language)=>scheme[field+'s']?.[language]||scheme[field]||scheme.sourceUrl;
export const sourceDate=(scheme,language)=>scheme.sourceCheckedAt?.[language]||scheme.sourceCheckedAt?.en||scheme.sourceCheckedAt?.ml||scheme.lastCheckedAt;
export const criteriaContent=(scheme,language)=>localize(scheme.criteriaText,language)||scheme.criteriaExcerpt||'';
// Each kind has its own fallback: an English amount must not hide Malayalam-only documents.
export function detailsForLanguage(details=[],language){
 const kinds=[...new Set(details.map(detail=>detail.kind))];
 return kinds.flatMap(kind=>{
  const items=details.filter(detail=>detail.kind===kind);
  const preferred=items.filter(detail=>detail.language===language);
  return preferred.length?preferred:items;
 });
}
