// Loopback-only development server. Mock sessions exist ONLY when explicitly enabled.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve,extname } from 'node:path';
import handler from '../api/main.js';
import { MemoryDS,environment } from '../tests/helpers.js';
import { bilingualCatalogue } from '../tests/pension-fixtures.js';
import { withEnglishTranslations } from './process/translations.mjs';
import { withApplicationRequirements } from './process/applications.mjs';
const root=resolve(new URL('../',import.meta.url).pathname), shared=new MemoryDS(), members=new Map();
const port=Number(process.env.PORT||4173), origin='http://127.0.0.1:'+port;
const testing=process.env.NEDAAM_TEST_AUTH==='1';
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.ttf':'font/ttf','.json':'application/json','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json'};
createServer(async(req,res)=>{
 try {
  if(req.headers.host!=='127.0.0.1:'+port){res.writeHead(403);res.end();return;}
  const url=new URL(req.url,origin);
  if(testing&&url.pathname==='/__test/signin'&&req.method==='POST'){
   const user=url.searchParams.get('user');if(!['alice','bob'].includes(user)){res.writeHead(400);res.end();return;}
   res.writeHead(200,{'Set-Cookie':'nedaam_test='+user+'; HttpOnly; SameSite=Strict; Path=/','Content-Type':'application/json'});res.end('{"ok":true}');return;
  }
  const cookie=testing?/nedaam_test=(alice|bob)/.exec(req.headers.cookie||''):null;
  const member=cookie?{id:cookie[1],name:cookie[1]==='alice'?'Alice':'Bob'}:null;
  const files={'catalogue.json':testing?bilingualCatalogue():withApplicationRequirements(withEnglishTranslations(JSON.parse(await readFile(resolve(root,'artifacts/pension/catalogue.json'),'utf8'))))};
  const netFetch=()=>{throw new Error('Runtime source networking is disabled');};
  const env=environment({member,shared,members,files,netFetch,staticFetch:async request=>{
   const path=decodeURIComponent(new URL(request.url).pathname);
   if(path.includes('..')||path.includes('\\'))return new Response('Not found',{status:404});
   const filename=resolve(root,'web','.'+(path==='/'?'/index.html':path));
   try{return new Response(await readFile(filename),{headers:{'Content-Type':types[extname(filename)]||'application/octet-stream'}});}catch{return new Response(await readFile(resolve(root,'web','404.html')),{status:404,headers:{'Content-Type':'text/html'}});}
  }});
  const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>1_050_000){res.writeHead(413);res.end();return;}chunks.push(chunk);}
  const request=new Request(url,{method:req.method,headers:req.headers,...(['GET','HEAD'].includes(req.method)?{}:{body:Buffer.concat(chunks)})});
  const response=await handler.fetch(request,env);
  res.writeHead(response.status,Object.fromEntries(response.headers.entries()));res.end(Buffer.from(await response.arrayBuffer()));
 }catch{res.writeHead(500);res.end('Development server error');}
}).listen(port,'127.0.0.1',()=>console.log('Nedaam development server: '+origin+(testing?' (TEST sessions and HISTORICAL/SYNTHETIC crawler fixtures; NOT live source data)':' (local published snapshot; no source HTTP)')));
