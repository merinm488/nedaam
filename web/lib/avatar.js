// Only use the authenticated member's photo; do not allow arbitrary image hosts.
export function profilePictureURL(picture,origin){
 if(typeof picture!=='string'||!picture.trim())return '';
 try{
  const url=new URL(picture,origin);
  if(url.username||url.password)return '';
  const sameOrigin=url.origin===new URL(origin).origin&&['http:','https:'].includes(url.protocol);
  const google=url.protocol==='https:'&&!url.port&&url.hostname.endsWith('.googleusercontent.com');
  return sameOrigin||google?url.href:'';
 }catch{return '';}
}
