'use strict';
// Pure unit schema controls only, not generated learner or restored proof.
const a=require('node:assert/strict'),schema=require('./profile-schema.cjs');
const row={schema:1,project:'tinydb',reference:false,compiler:['gcc'],inputs:['native/projects/tinydb/table.c'],
 flags:['-std=c17'],sanitize:false,compile_link_ms:1,compile_exit:0,test_run_ms:1,test_exit:0,
 input_sha256:{'native/projects/tinydb/table.c':'a'.repeat(64)},project_header_sha256:{'native/projects/tinydb/table.h':'b'.repeat(64)}};
const raw=r=>JSON.stringify(r)+'\n';
schema.verifyRaw(raw(row),'learner');schema.verifyRaw(raw(row),'continuity');
schema.verifyRaw(raw({...row,object_reuse:{scope:'unit-only'}}),'restored');
for(const role of ['learner','continuity','restored']){
 const actual=role==='restored'?{...row,object_reuse:{scope:'unit-only'}}:row;
 a.throws(()=>schema.verifyRaw(raw({...actual,learner_object_trial:true}),role));
 for(const key of Object.keys(actual)){const x={...actual};delete x[key];a.throws(()=>schema.verifyRaw(raw(x),role));}
 for(const [key,value] of [['reference',true],['sanitize',0],['compile_exit','0'],['compile_link_ms','1'],['test_exit',null],
  ['compiler','gcc'],['inputs',[]],['flags',[0]],['input_sha256',[]],['project_header_sha256',{'x':false}]]){
  a.throws(()=>schema.verifyRaw(raw({...actual,[key]:value}),role));
 }
 a.throws(()=>schema.verifyRaw(raw(actual).replace(/^\{/,'{"schema":1,'),role));
}
a.throws(()=>schema.verifyRaw(raw({...row,object_reuse:{}}),'learner'));
a.throws(()=>schema.verifyRaw(raw({...row,test_exit:1}),'continuity'));
a.throws(()=>schema.verifyRaw(raw({...row,compiler:['clang'],object_reuse:{}}),'restored'));
a.throws(()=>schema.strictParse('{"x":{"a":1,"a":2}}'));
console.log('PASS exact 13 learner/continuity and 14 restored record keys, role/types and duplicate raw field controls (unit only)');
