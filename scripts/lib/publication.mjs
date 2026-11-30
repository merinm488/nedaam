import { validateCatalogue } from '../../api/schema.js';
export function validatePublication(catalogue){
 const invalid=validateCatalogue(catalogue);if(invalid)return invalid;
 if(!catalogue.schemes.length||!catalogue.generatedAt)return 'Refusing to publish an empty/uncollected catalogue';
 const r=catalogue.refresh;
 const browser=r?.engine==='Playwright Chromium'&&/^browser-[0-9a-f-]{36}$/.test(r.runId);
 const recovered=r?.engine==='Node HTTPS (earlier local audit)'&&/^audit-refresh-[0-9a-f-]{36}$/.test(r.runId)&&r.recoveredEvidence?.sha256?.match(/^[a-f0-9]{64}$/)&&r.notice?.en&&r.notice?.ml;
 if(!r||r.mode!=='owner-manual'||(!browser&&!recovered)||!['completed','partial'].includes(r.status)||r.runId!==catalogue.runId||r.finishedAt!==catalogue.generatedAt)return 'Expected a postprocessed local snapshot with collection provenance';
 if(!Array.isArray(r.pages)||!r.pages.some(p=>p.schemeCount>0&&p.httpStatus===200&&!p.errorCode))return 'Missing successful extraction evidence';
 if(Buffer.byteLength(JSON.stringify(catalogue))>8000000)return 'Catalogue exceeds publication limit';
 return null;
}
