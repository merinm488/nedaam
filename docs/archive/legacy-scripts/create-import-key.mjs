import { generateKeyPairSync } from 'node:crypto';
import { mkdir,writeFile,access } from 'node:fs/promises';
const root=new URL('../',import.meta.url);
const privatePath=new URL('.local/import-private.pem',root);
try{await access(privatePath);throw new Error('An import key already exists. Rotate deliberately; do not overwrite it.');}catch(error){if(error.code!=='ENOENT')throw error;}
const {privateKey,publicKey}=generateKeyPairSync('ed25519');
await mkdir(new URL('.local/',root),{recursive:true,mode:0o700});
await writeFile(privatePath,privateKey.export({type:'pkcs8',format:'pem'}),{mode:0o600,flag:'wx'});
const jwk=publicKey.export({format:'jwk'});
await writeFile(new URL('api/import-key.json',root),JSON.stringify({algorithm:'Ed25519',publicKey:Buffer.from(jwk.x,'base64url').toString('base64')},null,2)+'\n');
console.log('Created upload-only signing key in .local/import-private.pem (ignored by Git). Public verification key saved in api/import-key.json. No private key printed.');
