const TOPICS = {
  education:['student','study','studying','school','college','scholarship','daughter','വിദ്യാർത്ഥി','പഠനം','സ്കോളർഷിപ്പ്','മകൾ'],
  seniors:['pension','elderly','retired','senior','old age','പെൻഷൻ','വയോജന'],
  women:['woman','women','widow','mother','വിധവ','സ്ത്രീ','അമ്മ'],
  disability:['disabled','disability','wheelchair','ഭിന്നശേഷി','വൈകല്യം'],
  employment:['job','unemployed','unemployment','work','തൊഴിൽ','ജോലി'],
  agriculture:['farm','farmer','agriculture','കൃഷി','കർഷക'],
  fisheries:['fish','fisherman','fisheries','മത്സ്യ','മീൻ'],
  housing:['house','housing','homeless','home','വീട്','ഭവന'],
  health:['medical','health','treatment','hospital','ആരോഗ്യ','ചികിത്സ'],
  transgender:['transgender','trans person','ട്രാൻസ്','ട്രാന്‍സ്']
};
export const normalise = s => String(s || '').normalize('NFKC').toLocaleLowerCase().replace(/[\u200b-\u200d]/g,'').replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim();
export function relatedCategories(query) {
  const q = normalise(query);
  return Object.entries(TOPICS).filter(([,words])=>words.some(w=>q.includes(normalise(w)))).map(([key])=>key);
}
export function searchSchemes(schemes, query) {
  const q = normalise(query).slice(0,300);
  if (!q) return {exact:schemes,related:[]};
  const terms = q.split(' ').filter(Boolean);
  const topics = relatedCategories(q);
  const scored = schemes.map(scheme=>{
    const names=normalise([scheme.title.en,scheme.title.ml,...(scheme.aliases||[])].join(' '));
    const body=normalise([names,scheme.summary.en,scheme.summary.ml,scheme.department,...scheme.categories].join(' '));
    const exact=names.includes(q) || terms.every(t=>body.includes(t));
    const score=(names.includes(q)?100:0)+terms.reduce((n,t)=>n+(body.includes(t)?3:0),0)+scheme.categories.filter(c=>topics.includes(c)).length*10;
    return {scheme,exact,score};
  }).sort((a,b)=>b.score-a.score);
  return {exact:scored.filter(r=>r.exact).map(r=>r.scheme),related:scored.filter(r=>!r.exact&&r.score>0).map(r=>r.scheme).slice(0,12)};
}
