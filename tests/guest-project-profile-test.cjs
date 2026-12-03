const assert=require('node:assert/strict');
const {expectedRecords,verifyProfile}=require('./guest-project-profile.cjs');
const modules=[['tinydb','table.c'],['tinydb-query','query.c'],['tinydb-persistence','persistence.c'],['tinydb-pager','pager.c'],['tinydb-index','index.c'],['tinydb-planner','planner.c'],['tinydb-recovery','recovery.c'],['tinydb-app','app.c'],['tinydb-column','column.c']];
function fixture(list,phase){
 return expectedRecords(list,phase).map(w=>{
  const names=['table.c','query.c','persistence.c','pager.c','index.c','planner.c','recovery.c','app.c','column.c'];
  const idx=list.findIndex(([project])=>project===w.project);
  const testNames=['tests.c','query-tests.c','persistence-tests.c','pager-tests.c','index-tests.c','planner-tests.c','recovery-tests.c','app-tests.c','column-tests.c'];
  const inputs=names.slice(0,idx+1).map((file,i)=>'native/projects/tinydb/'+(idx===5&&i===4?'planner-index-observer.c':(w.reference?'.reference/':'')+file));
  inputs.push('native/projects/tinydb/'+testNames[idx]);
  return {schema:1,project:w.project,compiler:[w.compiler],reference:w.reference,sanitize:false,inputs,
   input_sha256:Object.fromEntries(inputs.map(f=>[f,'a'.repeat(64)])),project_header_sha256:Object.fromEntries(['table','query','persistence','pager','index','planner','planner-index-observer','recovery',...(list.length>=8?['app']:[]),...(list.length>=9?['column']:[])].map(f=>['native/projects/tinydb/'+f+'.h','b'.repeat(64)])),flags:['-std=c17','-Wall','-Wextra','-Wpedantic','-Werror','-g','-O1',...(w.project==='tinydb-column'&&w.reference?['-DDB_COLUMN_REQUIRE_REFERENCE_PATH']:[]),...(idx===5?['-I','/root/work/c-foundry/native/projects/tinydb'+(w.reference?'/.reference':'')]:[]),'-I','/root/work/c-foundry/native/projects/tinydb'],
   compile_exit:0,test_exit:w.pass?0:1,compile_link_ms:20,test_run_ms:1};
 });
}
const jsonl=records=>records.map(r=>JSON.stringify(r)).join('\n')+'\n';
for(const list of [modules.slice(0,7),modules.slice(0,8),modules]){
 for(const phase of ['cumulative','restored']){
  const records=fixture(list,phase),report=verifyProfile(jsonl(records),list,phase);
  assert.equal(report.records.length,phase==='restored'?list.length:5*list.length+Math.max(0,list.length-6));
  assert.equal(report.totals.compileLinkMs,records.length*20);
  assert.equal(report.totals.testRunMs,records.length);
  assert.ok(report.totals.repeatedUnitCandidates>0);assert.equal(report.totals.linkedInvocations,records.length);assert.equal(report.totals.projectHeaderSnapshots,records.length*(list.length+1));
  assert.throws(()=>verifyProfile(jsonl(records.slice(1)),list,phase),/Wrong number/);
  assert.throws(()=>verifyProfile(jsonl(records).trimEnd(),list,phase),/incomplete/);
  if(list.length===9&&phase==='cumulative'){
   const ref=records.findIndex(r=>r.project==='tinydb-column'&&r.reference);
   const student=records.findIndex(r=>r.project==='tinydb-column'&&!r.reference);
   const missing=structuredClone(records);missing[ref].flags=missing[ref].flags.filter(f=>f!=='-DDB_COLUMN_REQUIRE_REFERENCE_PATH');
   assert.throws(()=>verifyProfile(jsonl(missing),list,phase),/flags\/order/);
   const extra=structuredClone(records);extra[student].flags.splice(7,0,'-DDB_COLUMN_REQUIRE_REFERENCE_PATH');
   assert.throws(()=>verifyProfile(jsonl(extra),list,phase),/include path\/order or extra flags/);
  }
  for(const [name,value] of [['project','wrong'],['compiler',['wrong']],['reference',!records[0].reference],['inputs',[]],['inputs',['native/projects/tinydb/wrong.c',records[0].inputs[1]]],['input_sha256',{}],['project_header_sha256',{}],['flags',[]],['flags',[...records[0].flags,'-O2']],['compile_exit',1],['test_exit',records[0].test_exit===0?1:0],['compile_link_ms',null],['test_run_ms',-1]]){
   const bad=structuredClone(records);bad[0][name]=value;
   assert.throws(()=>verifyProfile(jsonl(bad),list,phase),'Must reject '+name);
  }
 }
}
console.log('PASS seven/eight/nine-module cumulative and restored profile counts, compiler/variant/input identity, actual exit and duration negative controls');
