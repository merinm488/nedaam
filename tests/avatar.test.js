import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {profilePictureURL} from '../web/lib/avatar.js';
const origin='https://mer-nedaam.fazt.sh';
test('profile photos accept Google HTTPS and same-origin member images',()=>{
 for(const value of ['https://lh3.googleusercontent.com/a/profile=s96-c','https://lh6.googleusercontent.com/photo.jpg'])assert.equal(profilePictureURL(value,origin),value);
 assert.equal(profilePictureURL('/auth/avatar/member',origin),origin+'/auth/avatar/member');
});
test('missing, malformed and untrusted profile photos use the generic icon',()=>{
 for(const value of [null,undefined,{},'', ' ', 'javascript:alert(1)','data:image/svg+xml,<svg/>','http://lh3.googleusercontent.com/a','https://lh3.googleusercontent.com:8443/a','https://lh3.googleusercontent.com.evil.test/a','https://evilgoogleusercontent.com/a','https://user:pass@lh3.googleusercontent.com/a','//evil.test/photo','https://['])assert.equal(profilePictureURL(value,origin),'',String(value));
});
test('image CSP permits Google photos without opening scripts or connections',async()=>{
 const config=JSON.parse(await readFile(new URL('../holm.json',import.meta.url),'utf8'));
 const csp=config.web.headers[0].set['Content-Security-Policy'];
 assert.ok(csp.includes("img-src 'self' data: https://*.googleusercontent.com;"));
 assert.ok(csp.includes("script-src 'self';"));
 assert.ok(csp.includes("connect-src 'self';"));
 assert.equal(config.net,undefined);
});
