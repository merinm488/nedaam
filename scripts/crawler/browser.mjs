import { isMaintenance } from '../../api/pension-parser.js';
// A real 404/410 means no robots policy, even when the server renders an HTML
// error page. A 200 HTML response, access refusal or server error fails closed.
export function robotsPolicyText(status,body){
 if(status===404||status===410)return '';
 if(status!==200||isMaintenance(body)||/<(?:!doctype|html)\b/i.test(body))throw new Error('ROBOTS_UNREADABLE_OR_REFUSED');
 return body;
}
// Use the actual installed Chromium identity for both navigation and API requests.
// No fabricated browser version, stealth patches, existing user session or TLS bypass.
export async function nativeUserAgent(browser){
 const page=await browser.newPage();
 try{return await page.evaluate(()=>navigator.userAgent);}finally{await page.close();}
}
const agents=['NedaamBot','HeadlessChrome'];
export const sourceRobotsAllowed=(robots,url)=>agents.every(agent=>robots.isAllowed(url,agent)===true);
export const sourceCrawlDelay=robots=>Math.max(2000,...agents.map(agent=>Number(robots.getCrawlDelay(agent)||0)*1000));
