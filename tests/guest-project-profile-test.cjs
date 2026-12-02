const assert=require('node:assert/strict');
const {expectedRecords,verifyProfile}=require('./guest-project-profile.cjs');
const modules=[['tinydb','table.c'],['tinydb-query','query.c'],['tinydb-persistence','persistence.c'],['tinydb-pager','pager.c'],['tinydb-index','index.c'],['tinydb-planner','planner.c'],['tinydb-recovery','recovery.c'],['tinydb-app','app.c']];
function fixture(list,phase){
 return expectedRecords(list,phase).map(w=>{
  const inputs=Array.from({length:w.units},(_,i)=>'native/projects/tinydb/'+i+'.c');
  return {schema:1,project:w.project,compiler:[w.compiler],reference:w.reference,sanitize:false,inputs,
   input_sha256:Object.fromEntries(inputs.map(f=>[f,'a'.repeat(64)])),project_header_sha256:Object.fromEntries(['table','query','persistence','pager','index','planner','planner-index-observer','recovery',...(list.length===8?['app']:[])].map(f=>['native/projects/tinydb/'+f+'.h','b'.repeat(64)])),flags:['-std=c17','-Werror','-O1'],
   compile_exit:0,test_exit:w.pass?0:1,compile_link_ms:20,test_run_ms:1};
 });
}
const jsonl=records=>records.map(r=>JSON.stringify(r)).join('\n')+'\n';
for(const list of [modules.slice(0,7),modules]){
 for(const phase of ['cumulative','restored']){
  const records=fixture(list,phase),report=verifyProfile(jsonl(records),list,phase);
  assert.equal(report.records.length,phase==='restored'?list.length:5*list.length+Math.max(0,list.length-6));
  assert.equal(report.totals.compileLinkMs,records.length*20);
  assert.equal(report.totals.testRunMs,records.length);
  assert.ok(report.totals.repeatedUnitCandidates>0);assert.equal(report.totals.linkedInvocations,records.length);assert.equal(report.totals.projectHeaderSnapshots,records.length*(list.length===8?9:8));
  assert.throws(()=>verifyProfile(jsonl(records.slice(1)),list,phase),/Wrong number/);
  assert.throws(()=>verifyProfile(jsonl(records).trimEnd(),list,phase),/incomplete/);
  for(const [name,value] of [['project','wrong'],['compiler',['wrong']],['reference',!records[0].reference],['inputs',[]],['input_sha256',{}],['project_header_sha256',{}],['compile_exit',1],['test_exit',records[0].test_exit===0?1:0],['compile_link_ms',null],['test_run_ms',-1]]){
   const bad=structuredClone(records);bad[0][name]=value;
   assert.throws(()=>verifyProfile(jsonl(bad),list,phase),'Must reject '+name);
  }
 }
}
console.log('PASS seven/eight-module cumulative and restored profile counts, compiler/variant/input identity, actual exit and duration negative controls');
