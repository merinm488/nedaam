import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateRule,matchScheme,rankSchemes } from '../web/lib/matching.js';
import { searchSchemes } from '../web/lib/search.js';
const rule=(field,op,value)=>({field,op,value,label:{en:field,ml:field},evidence:'official source'});
const scheme=(rules,extra={})=>({id:'test',title:{en:'Student support',ml:'വിദ്യാഭ്യാസ സഹായം'},summary:{en:'Education scholarship',ml:'പഠന സഹായം'},aliases:[],department:'education',categories:['education'],lastCheckedAt:new Date().toISOString(),verification:'source_confirmed',rulesComplete:true,rules,...extra});
test('numeric age boundary is inclusive, not coerced from strings',()=>{
 const r=rule('age','gte',60);
 assert.equal(evaluateRule(r,{age:59}).state,'fail');assert.equal(evaluateRule(r,{age:60}).state,'pass');assert.equal(evaluateRule(r,{age:'60'}).state,'unknown');
});
test('zero and false are known answers; missing and null remain unknown',()=>{
 assert.equal(evaluateRule(rule('income','lt',100000),{income:0}).state,'pass');
 assert.equal(evaluateRule(rule('disability','eq',true),{disability:false}).state,'fail');
 for(const value of [undefined,null,''])assert.equal(evaluateRule(rule('age','gte',60),{age:value}).state,'unknown');
});
test('nested ANY/ALL follows three-valued logic',()=>{
 const r={all:[rule('resident','eq',true),{any:[rule('age','gte',60),rule('disability','eq',true)]}]};
 assert.equal(evaluateRule(r,{resident:true,age:55,disability:true}).state,'pass');
 assert.equal(evaluateRule(r,{resident:true,age:55}).state,'unknown');
 assert.equal(evaluateRule(r,{resident:false,disability:true}).state,'fail');
});
test('empty rules, partial criteria and outdated evidence cannot produce likely eligibility',()=>{
 for(const s of [scheme(null),scheme({all:[]}),scheme(rule('student','eq',true),{rulesComplete:false}),scheme(rule('student','eq',true),{lastCheckedAt:'2020-01-01T00:00:00Z'}),scheme(rule('student','eq',true),{verification:'unavailable'}),scheme(rule('student','eq',true),{verification:'changed'})])assert.equal(matchScheme(s,{student:true}).status,'needs_verification');
});
test('known mandatory mismatch is explained; full known pass can be likely',()=>{
 const s=scheme(rule('age','gte',60));assert.equal(matchScheme(s,{age:59}).status,'not_matched');assert.equal(matchScheme(s,{age:60}).status,'likely');assert.deepEqual(matchScheme(s,{}).missing,['age']);
});
test('family members are evaluated independently',()=>{
 const s=scheme(rule('age','gte',60));assert.equal(matchScheme(s,{age:65}).status,'likely');assert.equal(matchScheme(s,{age:20}).status,'not_matched');
});
test('related search suggestions are distinct from direct matches',()=>{
 const s=scheme(null);const result=searchSchemes([s],'my daughter is studying');assert.equal(result.exact.length,0);assert.equal(result.related.length,1);
 assert.equal(searchSchemes([s],'വിദ്യാഭ്യാസ').exact.length,1);
});
test('relevance ranking does not change eligibility state',()=>{
 const results=rankSchemes([scheme(rule('age','gte',60))],{interests:['education'],facts:{age:10}});assert.equal(results[0].match.status,'not_matched');
});
