// Shared, deterministic matching. No profile ever leaves the current browser page.
export const FIELDS = new Set(['age','gender','student','disability','parentDisability','bpl','widow','farmer','fisher','unemployed','urban','homeless','income','resident','caregiver','professionalStudent']);
export function evaluateRule(rule, facts) {
  if (!rule || typeof rule !== 'object') return { state: 'unknown', checks: [] };
  if (Array.isArray(rule.all) || Array.isArray(rule.any)) {
    const group = rule.all || rule.any;
    if (!group.length) return { state: 'unknown', checks: [] };
    const evaluated = group.map(r => evaluateRule(r, facts));
    const states = evaluated.map(r => r.state);
    const state = rule.all
      ? states.includes('fail') ? 'fail' : states.includes('unknown') ? 'unknown' : 'pass'
      : states.includes('pass') ? 'pass' : states.includes('unknown') ? 'unknown' : 'fail';
    return { state, checks: evaluated.flatMap(r => r.checks) };
  }
  const value = facts[rule.field];
  let state = 'unknown';
  if (FIELDS.has(rule.field) && value !== undefined && value !== null && value !== '') {
    let result;
    if (rule.op === 'eq' && typeof value === typeof rule.value) result = value === rule.value;
    if (rule.op === 'in' && Array.isArray(rule.value)) result = rule.value.includes(value);
    if (typeof value === 'number' && Number.isFinite(value) && typeof rule.value === 'number') {
      if (rule.op === 'gte') result = value >= rule.value;
      if (rule.op === 'lte') result = value <= rule.value;
      if (rule.op === 'lt') result = value < rule.value;
      if (rule.op === 'gt') result = value > rule.value;
    }
    if (typeof result === 'boolean') state = result ? 'pass' : 'fail';
  }
  return { state, checks: [{ field: rule.field, label: rule.label, evidence: rule.evidence, state }] };
}
export function matchScheme(scheme, facts, now = Date.now()) {
  const checked = Date.parse(scheme.lastCheckedAt || '');
  const current = Number.isFinite(checked) && now - checked < 30 * 86400000 && scheme.verification === 'source_confirmed';
  const evaluation = current ? evaluateRule(scheme.rules, facts) : { state:'unknown', checks:[] };
  const status = evaluation.state === 'fail' ? 'not_matched' : evaluation.state === 'pass' && scheme.rulesComplete && current ? 'likely' : 'needs_verification';
  return { status, checks: evaluation.checks, missing: [...new Set(evaluation.checks.filter(c => c.state === 'unknown').map(c => c.field))], incomplete: !scheme.rulesComplete || !current };
}
export function rankSchemes(schemes, profile, now = Date.now()) {
  const interests = profile.interests || [];
  return schemes.map(scheme => {
    const match = matchScheme(scheme, profile.facts || {}, now);
    const relevant = interests.length === 0 || scheme.categories.some(c => interests.includes(c));
    const deadline = Date.parse(scheme.deadline || '');
    const closed = scheme.applicationStatus === 'closed' || (Number.isFinite(deadline) && deadline < now);
    const urgent = Number.isFinite(deadline) && deadline >= now && deadline - now < 14 * 86400000;
    const score = (relevant ? 100 : 0) + ({likely:40, needs_verification:20, not_matched:0}[match.status]) + (urgent ? 5 : 0) - (closed ? 50 : 0);
    return {scheme,match,relevant,closed,score};
  }).sort((a,b)=>b.score-a.score || a.scheme.title.en.localeCompare(b.scheme.title.en));
}
