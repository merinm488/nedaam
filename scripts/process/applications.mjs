import { readFile } from 'node:fs/promises';
import { hasApplicationRequirementEvidence } from '../../web/lib/application.js';
import { sourceOwnsURL } from '../../api/source-config.js';
import { officialURL } from '../../api/schema.js';
export const applicationReviews=JSON.parse(await readFile(new URL('../../config/application-reviews.json',import.meta.url),'utf8'));
// Publication enrichment only: exact-source review, never title/keyword guessing.
// Rebuild on every process/build so changed evidence cannot reuse stale flags.
export function withApplicationRequirements(catalogue,reviews=applicationReviews){
 if(reviews.version!==1||!reviews.schemes||Array.isArray(reviews.schemes)||typeof reviews.schemes!=='object')throw new Error('Invalid application reviews');
 for(const [id,review] of Object.entries(reviews.schemes)){
  if(!/^[a-z0-9-]+$/.test(id)||!['required','not_required'].includes(review.requirement)||!review.evidence||!/^[a-f0-9]{64}$/.test(review.evidence.sourceHash)||!officialURL(review.evidence.sourceUrl)||!['en','ml'].includes(review.evidence.language)||typeof review.evidence.quote!=='string'||review.evidence.quote.trim().length<15||review.evidence.quote.length>1500||!Number.isFinite(Date.parse(review.evidence.reviewedAt)))throw new Error('Invalid application review: '+id);
 }
 const result=structuredClone(catalogue);
 for(const scheme of result.schemes){
  scheme.applicationRequirement='unknown';delete scheme.applicationRequirementEvidence;
  const review=reviews.schemes[scheme.id];
  if(!review||scheme.verification!=='source_confirmed'||!sourceOwnsURL(scheme.sourceId,review.evidence.sourceUrl))continue;
  const reviewed={...scheme,applicationRequirementEvidence:review.evidence};
  if(!hasApplicationRequirementEvidence(reviewed))continue;
  scheme.applicationRequirement=review.requirement;
  scheme.applicationRequirementEvidence=structuredClone(review.evidence);
 }
 return result;
}
