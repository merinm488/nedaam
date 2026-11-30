// A portal URL, deadline, document list or open window does not by itself prove
// that this scheme requires an application. Old/saved records fail closed.
export function hasApplicationRequirementEvidence(scheme){
 const evidence=scheme?.applicationRequirementEvidence;
 return !!evidence&&typeof evidence.quote==='string'&&evidence.quote.trim().length>=15&&
  evidence.sourceHash===scheme.sourceHash&&['en','ml'].includes(evidence.language)&&
  scheme.translation?.[evidence.language]==='original'&&
  scheme.sourceText?.[evidence.language]?.includes(evidence.quote)===true&&
  evidence.sourceUrl===(scheme.sourceUrls?.[evidence.language]||scheme.sourceUrl);
}
export function requiresApplication(scheme){
 return scheme?.applicationRequirement==='required'&&scheme.verification==='source_confirmed'&&hasApplicationRequirementEvidence(scheme);
}
