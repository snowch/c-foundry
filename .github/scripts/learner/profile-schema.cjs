'use strict';
// Exact current original tools/project.py/project_profile.py record schema.
// The independent original verifier remains authoritative for ordered role,
// flags, selected inputs, outcomes, exact source/header and restored reuse.
const a=require('node:assert/strict');
const LEARNER_KEYS=Object.freeze(['compile_exit','compile_link_ms','compiler','flags','input_sha256','inputs',
 'project','project_header_sha256','reference','sanitize','schema','test_exit','test_run_ms']);
const RESTORED_KEYS=Object.freeze([...LEARNER_KEYS,'object_reuse'].sort());
const plain=x=>x&&Object.getPrototypeOf(x)===Object.prototype;

// JSON.parse otherwise silently accepts duplicate raw object fields. Check
// each decoded key in every object before trusting parsed record semantics.
function strictParse(text){
 let i=0;const ws=()=>{while(i<text.length&&/\s/.test(text[i]))i++;};
 const str=()=>{a.equal(text[i],'"');const start=i++;
  while(i<text.length){const ch=text[i++];if(ch==='\\'){a.ok(i<text.length);i++;continue;}if(ch==='"')return JSON.parse(text.slice(start,i));}
  throw Error('Unterminated raw profile string');
 };
 function value(){
  ws();const ch=text[i];
  if(ch==='"'){str();return;}
  if(ch==='{'){
   i++;ws();const seen=new Set();if(text[i]==='}'){i++;return;}
   while(true){ws();const key=str();a.ok(!seen.has(key),'Duplicate raw profile field '+key);seen.add(key);
    ws();a.equal(text[i++],':');value();ws();const sep=text[i++];if(sep==='}')return;a.equal(sep,',');
   }
  }
  if(ch==='['){
   i++;ws();if(text[i]===']'){i++;return;}
   while(true){value();ws();const sep=text[i++];if(sep===']')return;a.equal(sep,',');}
  }
  const start=i;while(i<text.length&&!/[\s,\]}]/.test(text[i]))i++;
  a.ok(i>start,'Missing raw profile JSON value');JSON.parse(text.slice(start,i));
 }
 value();ws();a.equal(i,text.length,'Trailing raw profile JSON');
 return JSON.parse(text);
}
function verifyRecords(rows,role){
 a.ok(['learner','continuity','restored'].includes(role),'Unexpected exact raw profile role');
 a.ok(Array.isArray(rows)&&rows.length>0,'Empty raw learner profile');
 const keys=role==='restored'?RESTORED_KEYS:LEARNER_KEYS;
 for(const row of rows){
  a.ok(plain(row),'Raw profile row must be an object');
  a.deepEqual(Object.keys(row).sort(),keys,'Wrong exact current raw '+role+' profile keys');
  a.equal(row.schema,1);a.equal(row.reference,false);a.equal(row.sanitize,false);
  a.equal(row.compile_exit,0);
  a.ok(Number.isInteger(row.test_exit)&&row.test_exit>=0,'Wrong actual test status type');
  if(role!=='learner')a.equal(row.test_exit,0,'Selected continuity/restored actual invocation did not pass');
  for(const key of ['compile_link_ms','test_run_ms'])a.ok(Number.isFinite(row[key])&&row[key]>=0,'Wrong actual timing type');
  a.ok(typeof row.project==='string'&&row.project.length>0);
  a.ok(Array.isArray(row.compiler)&&row.compiler.length===1&&['gcc','clang'].includes(row.compiler[0]));
  if(role==='restored')a.deepEqual(row.compiler,['gcc']);
  for(const key of ['inputs','flags'])a.ok(Array.isArray(row[key])&&row[key].length>0&&row[key].every(x=>typeof x==='string'&&x.length>0));
  for(const key of ['input_sha256','project_header_sha256']){
   const hashes=row[key];a.ok(plain(hashes),'Wrong actual digest map type');
   for(const digest of Object.values(hashes)){a.equal(typeof digest,'string');a.match(digest,/^[0-9a-f]{64}$/);}
  }
  if(role==='restored')a.ok(plain(row.object_reuse),'Missing original accepted restored object evidence');
 }
 return rows;
}
function verifyRaw(raw,role){
 a.ok(typeof raw==='string'&&raw.endsWith('\n'),'Incomplete raw profile JSONL');
 return verifyRecords(raw.slice(0,-1).split('\n').map(strictParse),role);
}
module.exports={verifyRaw,verifyRecords,strictParse,LEARNER_KEYS,RESTORED_KEYS};
