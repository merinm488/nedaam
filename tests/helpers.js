// Test-only Holm storage adapter. Never imported by deployed app code.
export class MemoryDS {
 constructor(){this.tables=new Map();this.sequence=0;}
 collection(name){if(!this.tables.has(name))this.tables.set(name,[]);return this.tables.get(name);}
 matches(row,query){if(typeof query==='string')return row.id===query;return Object.entries(query||{}).every(([k,v])=>row[k]===v);}
 find(name,query={},options={limit:50}){let rows=this.collection(name).filter(r=>this.matches(r,query));if(options.order==='desc')rows=rows.slice().reverse();return structuredClone(rows.slice(0,options.limit||50));}
 findOne(name,query){return structuredClone(this.collection(name).find(r=>this.matches(r,query))||null);}
 count(name,query={}){return this.collection(name).filter(r=>this.matches(r,query)).length;}
 insert(name,value){const id='test-'+(++this.sequence);this.collection(name).push({...structuredClone(value),id});return id;}
 update(name,query,update){for(const row of this.collection(name).filter(r=>this.matches(r,query)))Object.assign(row,structuredClone(update.$set||{}));}
 delete(name,query){this.tables.set(name,this.collection(name).filter(r=>!this.matches(r,query)));}
 transaction(fn){const snapshot=structuredClone(this.tables);try{return fn(this);}catch(e){this.tables=snapshot;throw e;}}
}
export function environment({member=null,shared=new MemoryDS(),members=new Map(),files={},netFetch=()=>{const error=new Error('NET_PENDING');error.code='NET_PENDING';throw error;},staticFetch=()=>new Response('Not found',{status:404})}={}) {
 if(member&&!members.has(member.id))members.set(member.id,new MemoryDS());
 return {holm:{
  app:{ds:shared,member:{get ds(){if(!member)throw new Error('sign-in required');return members.get(member.id);}}},
  auth:{getMember:()=>member,isLoggedIn:()=>!!member,getLoginURL:()=>'/auth/login?redirect=/',getLogoutURL:()=>'/auth/logout',getAccountURL:()=>'/auth/account?redirect=/'},
  private:{readJSON:name=>structuredClone(files[name])},
  net:{fetch:netFetch},
  web:{fetch:staticFetch},log:{error:()=>{}}
 }};
}
