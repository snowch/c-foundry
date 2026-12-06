const assert=require('node:assert/strict');
const {expectedRecords,verifyProfile,verifyReferenceInputs}=require('./guest-project-profile.cjs');
const modules=[['tinydb','table.c'],['tinydb-query','query.c'],['tinydb-persistence','persistence.c'],['tinydb-pager','pager.c'],['tinydb-index','index.c'],['tinydb-planner','planner.c'],['tinydb-recovery','recovery.c'],['tinydb-app','app.c'],['tinydb-column','column.c'],['tinydb-analytics','analytics.c'],['tinydb-operators','operators.c'],['tinydb-transaction','transaction.c'],['tinydb-coordinator','coordinator.c'],['tinydb-versions','versions.c'],['tinydb-journal','journal.c'],['tinydb-service','service.c']];
function fixture(list,phase){
 return expectedRecords(list,phase).map(w=>{
  const names=['table.c','query.c','persistence.c','pager.c','index.c','planner.c','recovery.c','app.c','column.c','analytics.c','operators.c','transaction.c','coordinator.c','versions.c','journal.c','service.c'];
  const owner=w.project==='tinydb-journal-owner';const idx=owner?14:list.findIndex(([project])=>project===w.project);
  const testNames=['tests.c','query-tests.c','persistence-tests.c','pager-tests.c','index-tests.c','planner-tests.c','recovery-tests.c','app-tests.c','column-tests.c','analytics-tests.c','operators-tests.c','transaction-tests.c','coordinator-tests.c','versions-tests.c','journal-tests.c','service-tests.c'];
  const selected=names.slice(0,idx+1).filter(file=>owner||idx<13||idx===15||file!=='coordinator.c');
  const inputs=selected.map((file,i)=>'native/projects/tinydb/'+(!owner&&idx===5&&i===4?'planner-index-observer.c':!owner&&idx===9&&i===8?'analytics-column-observer.c':!owner&&idx===10&&i===7?'operators-app-observer.c':!owner&&idx===10&&i===9?'operators-analytics-adapter.c':!owner&&idx===12&&i===12?'coordinator-test-adapter.c':!owner&&idx===14&&file==='persistence.c'?'journal-persistence-observer.c':idx===15&&file==='service.c'?'service-test-adapter.c':(w.reference?'.reference/':'')+file));
  inputs.push('native/projects/tinydb/'+(owner?'journal-owner-tests.c':testNames[idx]));
  return {schema:1,project:w.project,compiler:[w.compiler],reference:w.reference,sanitize:false,inputs,
   input_sha256:Object.fromEntries(inputs.map(f=>[f,'a'.repeat(64)])),project_header_sha256:Object.fromEntries(['table','query','persistence','pager','index','planner','planner-index-observer','recovery',...(list.length>=8?['app']:[]),...(list.length>=9?['column']:[]),...(list.length>=10?['analytics','analytics-column-observer','analytics-packed-observer']:[]),...(list.length>=11?['operators','operators-app-observer']:[]),...(list.length>=12?['transaction']:[]),...(list.length>=13?['coordinator','coordinator-test-hooks']:[]),...(list.length>=15?['versions','journal','journal-test-hooks','journal-coordinator']:[]),...(list.length===16?['service','service-test-hooks']:[])].map(f=>['native/projects/tinydb/'+f+'.h','b'.repeat(64)])),flags:['-std=c17','-Wall','-Wextra','-Wpedantic','-Werror','-g','-O1',...(['tinydb-column','tinydb-analytics'].includes(w.project)&&w.reference?['-DDB_COLUMN_REQUIRE_REFERENCE_PATH']:[]),...(idx===12||owner||idx===15?['-pthread']:[]),...(owner||idx===15?['-DDB_COORDINATOR_JOURNAL']:[]),...(idx===15?['-DDB_SERVICE_POSIX']:[]),...((!owner&&(idx===5||idx===9||idx===10||idx===12||idx===14||idx===15))?['-I','/root/work/c-foundry/native/projects/tinydb'+(w.reference?'/.reference':'')]:[]),'-I','/root/work/c-foundry/native/projects/tinydb'],
   compile_exit:0,test_exit:w.pass?0:1,compile_link_ms:20,test_run_ms:1};
 });
}
const jsonl=records=>records.map(r=>JSON.stringify(r)).join('\n')+'\n';
for(const list of [modules.slice(0,7),modules.slice(0,8),modules.slice(0,9),modules.slice(0,10),modules.slice(0,11),modules.slice(0,12),modules.slice(0,13),modules.slice(0,15),modules]){
 for(const phase of ['cumulative','learner','reference','restored']){
  const records=fixture(list,phase),report=verifyProfile(jsonl(records),list,phase);
  assert.equal(report.records.length,(phase==='restored'?list.length:phase==='reference'?2*list.length:phase==='learner'?3*list.length+Math.max(0,list.length-6):5*list.length+Math.max(0,list.length-6))+(list.length>=15?(phase==='restored'?1:phase==='cumulative'?4:2):0));
  assert.equal(report.totals.compileLinkMs,records.length*20);
  assert.equal(report.totals.testRunMs,records.length);
  assert.ok(report.totals.repeatedUnitCandidates>0);assert.equal(report.totals.linkedInvocations,records.length);assert.equal(report.totals.projectHeaderSnapshots,records.length*(list.length+1+(list.length>=10?2:0)+(list.length>=11?1:0)+(list.length>=13?1:0)+(list.length>=15?2:0)+(list.length===16?1:0)));
  assert.throws(()=>verifyProfile(jsonl(records.slice(1)),list,phase),/Wrong number/);
  assert.throws(()=>verifyProfile(jsonl(records).trimEnd(),list,phase),/incomplete/);
  if(list.length>=9&&phase==='cumulative'){
   const name=list.length>=10?'tinydb-analytics':'tinydb-column';
   const ref=records.findIndex(r=>r.project===name&&r.reference);
   const student=records.findIndex(r=>r.project===name&&!r.reference);
   const missing=structuredClone(records);missing[ref].flags=missing[ref].flags.filter(f=>f!=='-DDB_COLUMN_REQUIRE_REFERENCE_PATH');
   assert.throws(()=>verifyProfile(jsonl(missing),list,phase),/flags\/order/);
   const extra=structuredClone(records);extra[student].flags.splice(7,0,'-DDB_COLUMN_REQUIRE_REFERENCE_PATH');
   assert.throws(()=>verifyProfile(jsonl(extra),list,phase),/include path\/order or extra flags/);
   if(list.length>=10){
    const wrong=structuredClone(records);
    wrong[ref].inputs[8]='native/projects/tinydb/.reference/column.c';
    assert.throws(()=>verifyProfile(jsonl(wrong),list,phase),/Wrong selected translation-unit path/);
    const headers=structuredClone(records);
    delete headers[ref].project_header_sha256['native/projects/tinydb/analytics-column-observer.h'];
    assert.throws(()=>verifyProfile(jsonl(headers),list,phase));
    const packedHeaders=structuredClone(records);
    delete packedHeaders[ref].project_header_sha256['native/projects/tinydb/analytics-packed-observer.h'];
    assert.throws(()=>verifyProfile(jsonl(packedHeaders),list,phase));
   }
  }
  if(list.length>=11&&['cumulative','reference'].includes(phase)){
   const i=records.findIndex(r=>r.project==='tinydb-operators'&&r.reference);
   const wrong=structuredClone(records);
   wrong[i].inputs[7]='native/projects/tinydb/.reference/app.c';
   const wrongAnalytics=structuredClone(records);
   wrongAnalytics[i].inputs[9]='native/projects/tinydb/.reference/analytics.c';
   assert.throws(()=>verifyProfile(jsonl(wrongAnalytics),list,phase),/Wrong selected translation-unit path/);
   const wrongRoute=structuredClone(records);
   wrongRoute[i].flags[8]='/root/work/c-foundry/native/projects/tinydb';
   assert.throws(()=>verifyProfile(jsonl(wrongRoute),list,phase),/include path/);
   assert.throws(()=>verifyProfile(jsonl(wrong),list,phase),/Wrong selected translation-unit path/);
   const headers=structuredClone(records);
   delete headers[i].project_header_sha256['native/projects/tinydb/operators-app-observer.h'];
   assert.throws(()=>verifyProfile(jsonl(headers),list,phase));
  }
  if(list.length>=13&&['cumulative','reference'].includes(phase)){
   const i=records.findIndex(r=>r.project==='tinydb-coordinator'&&r.reference);
   const wrong=structuredClone(records);wrong[i].inputs[12]='native/projects/tinydb/.reference/coordinator.c';
   assert.throws(()=>verifyProfile(jsonl(wrong),list,phase),/Wrong selected translation-unit path/);
   const wrongRoute=structuredClone(records);wrongRoute[i].flags[9]='/root/work/c-foundry/native/projects/tinydb';
   assert.throws(()=>verifyProfile(jsonl(wrongRoute),list,phase),/include path/);
   const flags=structuredClone(records);flags[i].flags=flags[i].flags.filter(f=>f!=='-pthread');
   assert.throws(()=>verifyProfile(jsonl(flags),list,phase),/flags\/order/);
   const headers=structuredClone(records);delete headers[i].project_header_sha256['native/projects/tinydb/coordinator-test-hooks.h'];
   assert.throws(()=>verifyProfile(jsonl(headers),list,phase));
  }
  if(list.length>=15&&['cumulative','reference'].includes(phase)){
   const j=records.findIndex(r=>r.project==='tinydb-journal'&&r.reference),o=records.findIndex(r=>r.project==='tinydb-journal-owner'&&r.reference);
   const wrong=structuredClone(records);wrong[j].inputs[2]='native/projects/tinydb/.reference/persistence.c';
   assert.throws(()=>verifyProfile(jsonl(wrong),list,phase),/Wrong selected translation-unit path/);
   const wrongRoute=structuredClone(records);wrongRoute[j].flags[8]='/root/work/c-foundry/native/projects/tinydb';
   assert.throws(()=>verifyProfile(jsonl(wrongRoute),list,phase),/include path/);
   const omitted=structuredClone(records);omitted[o].inputs.splice(12,1);
   assert.throws(()=>verifyProfile(jsonl(omitted),list,phase),/Wrong selected translation-unit path/);
   const flags=structuredClone(records);flags[o].flags=flags[o].flags.filter(f=>f!=='-DDB_COORDINATOR_JOURNAL');
   assert.throws(()=>verifyProfile(jsonl(flags),list,phase),/flags\/order/);
  }
  if(list.length===16&&['cumulative','reference'].includes(phase)){
   const i=records.findIndex(r=>r.project==='tinydb-service'&&r.reference);
   const wrong=structuredClone(records);wrong[i].inputs[15]='native/projects/tinydb/.reference/service.c';
   assert.throws(()=>verifyProfile(jsonl(wrong),list,phase),/Wrong selected translation-unit path/);
   const route=structuredClone(records);route[i].flags[11]='/root/work/c-foundry/native/projects/tinydb';
   assert.throws(()=>verifyProfile(jsonl(route),list,phase),/include path/);
   const flags=structuredClone(records);flags[i].flags=flags[i].flags.filter(f=>f!=='-DDB_SERVICE_POSIX');
   assert.throws(()=>verifyProfile(jsonl(flags),list,phase),/flags\/order/);
   const headers=structuredClone(records);delete headers[i].project_header_sha256['native/projects/tinydb/service-test-hooks.h'];
   assert.throws(()=>verifyProfile(jsonl(headers),list,phase));
  }
  for(const [name,value] of [['project','wrong'],['compiler',['wrong']],['reference',!records[0].reference],['inputs',[]],['inputs',['native/projects/tinydb/wrong.c',records[0].inputs[1]]],['input_sha256',{}],['project_header_sha256',{}],['flags',[]],['flags',[...records[0].flags,'-O2']],['compile_exit',1],['test_exit',records[0].test_exit===0?1:0],['compile_link_ms',null],['test_run_ms',-1]]){
   const bad=structuredClone(records);bad[0][name]=value;
   assert.throws(()=>verifyProfile(jsonl(bad),list,phase),'Must reject '+name);
  }
 }
}
console.log('PASS seven/eight/nine/ten/eleven/twelve/thirteen/fifteen/sixteen-module cumulative and restored profile counts, compiler/variant/input identity, actual exit and duration negative controls');
// Independently enumerate the prior full local sequence and exact ordered
// held-out reference subset. Repeated project names alone cannot pass.
const key=r=>[r.project,r.compiler,r.reference,r.pass];
for(const list of [modules.slice(0,7),modules.slice(0,8),modules.slice(0,9),modules.slice(0,10),modules.slice(0,11),modules.slice(0,12),modules.slice(0,13),modules.slice(0,15),modules]){
 const local=[],learner=[],reference=[];
 for(const [i,[project]] of list.entries()){
  for(const cc of ['gcc','clang']){
   const starter=[project,cc,false,false],ref=[project,cc,true,true];
   local.push(starter,ref);learner.push(starter);reference.push(ref);
  }
  const edited=[[project,'gcc',false,true],...(i>=6?[[project,'clang',false,true]]:[])];
  local.push(...edited);learner.push(...edited);
  if(project==='tinydb-journal')for(const cc of ['gcc','clang']){
  const ref=['tinydb-journal-owner',cc,true,true],edited=['tinydb-journal-owner',cc,false,true];
  local.push(ref,edited);reference.push(ref);learner.push(edited);
  }
 }
 for(const [phase,expected] of Object.entries({cumulative:local,learner,reference})){
  assert.deepEqual(expectedRecords(list,phase).map(key),expected);
  const records=fixture(list,phase);
  const duplicate=structuredClone(records);duplicate[1]=duplicate[0];
  assert.throws(()=>verifyProfile(jsonl(duplicate),list,phase));
  const reordered=structuredClone(records);[reordered[0],reordered[1]]=[reordered[1],reordered[0]];
  assert.throws(()=>verifyProfile(jsonl(reordered),list,phase));
  const reused=structuredClone(records);reused[0].object_reuse={};
  assert.throws(()=>verifyProfile(jsonl(reused),list,phase),/outside the explicit restored phase/);
 }
 const ref=fixture(list,'reference');
 const wrong=structuredClone(ref);wrong.find(r=>r.project==='tinydb-planner').flags[8]='/root/work/c-foundry/native/projects/tinydb';
 assert.throws(()=>verifyProfile(jsonl(wrong),list,'reference'),/include path/);
 assert.throws(()=>verifyProfile(jsonl(fixture(list,'learner')),list,'reference'));
}
for(const [phase,invocations,logical] of [['cumulative',94,937],['learner',60,605],['reference',34,332],['restored',17,166]]){
 const report=verifyProfile(jsonl(fixture(modules,phase)),modules,phase);
 assert.equal(report.records.length,invocations);
 assert.equal(report.totals.translationUnits,logical);
}
console.log('PASS exact independent GCC/Clang reference and cumulative learner profile union, order, duplicate, wrong-role, adapter include routing and reuse rejection');


// Independent fixture of a fresh restored cache: no hit may precede a miss,
// and every hit must retain the complete observed candidate/object identity.
const {createHash}=require('node:crypto');
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const scope='foundry-restored-objects-'+'1'.repeat(32);
const reused=fixture(modules,'restored'),seen=new Set();
for(const r of reused){
 if(['tinydb-coordinator','tinydb-journal-owner','tinydb-service'].includes(r.project)){
  r.object_reuse={schema:1,scope,mode:'fallback',reason:'ValueError',linked:true,link_ms:null,identity_ms:null,
   preprocess_attempts:0,fallback_compile_link_ms:40,units:r.inputs.map(input=>({input,status:'fallback'}))};
  continue;
 }
 const units=r.inputs.map(input=>{
  const key=digest([input,r.flags]),status=seen.has(key)?'hit':'miss';seen.add(key);
  return {input,key,status,admitted:true,dependency_count:3,dependency_sha256:digest(input),
   preprocessed_sha256:digest([input,'preprocessed']),toolchain_sha256:'d'.repeat(64),environment_sha256:'e'.repeat(64),target:'i586-alpine-linux-musl',
   object_sha256:digest([input,r.flags,'object']),compile_ms:status==='hit'?0:9,preprocess_ms:2};
 });
 r.object_reuse={schema:1,scope,mode:'objects',linked:true,link_ms:2,identity_ms:3,preprocess_attempts:units.length,units};
}
const report=verifyProfile(jsonl(reused),modules,'restored',{expectedScope:scope});
assert.equal(report.totals.objectReuse.logicalUnits,166);
assert.equal(report.totals.objectReuse.freshLinks,17);
assert.ok(report.totals.objectReuse.hits>0);assert.equal(report.totals.objectReuse.fallbackUnits,47);
assert.equal(report.totals.objectReuse.physicalCompiledUnits+report.totals.objectReuse.hits,166);
const fail=mutate=>{const copy=structuredClone(reused);mutate(copy);assert.throws(()=>verifyProfile(jsonl(copy),modules,'restored',{expectedScope:scope}));};
fail(c=>c[0].object_reuse.units[0].status='hit');
fail(c=>c[1].object_reuse.units[0].dependency_sha256='a'.repeat(64));
// Same key/preprocessed/dependency/object evidence, but the raw source digest
// is different. This must not be accepted as a hit on the earlier miss.
const mismatchedRaw=structuredClone(reused);
const hit=mismatchedRaw[1].object_reuse.units[0];
assert.equal(hit.status,'hit');
mismatchedRaw[1].input_sha256[hit.input]='f'.repeat(64);
assert.throws(()=>verifyProfile(jsonl(mismatchedRaw),modules,'restored',{expectedScope:scope}),
 /Hit without an earlier identical verified miss/);

fail(c=>c[1].object_reuse.units[0].object_sha256='b'.repeat(64));
fail(c=>c[0].object_reuse.units[0].admitted=false);
fail(c=>c[1].object_reuse.scope='foundry-restored-objects-'+'2'.repeat(32));
fail(c=>c[1].object_reuse.linked=false);
fail(c=>c[1].object_reuse.units.pop());
fail(c=>delete c[0].object_reuse);
fail(c=>c[12].object_reuse.mode='objects');
fail(c=>c[12].object_reuse.preprocess_attempts=1);
fail(c=>c[15].object_reuse.mode='objects');
fail(c=>c[15].object_reuse.preprocess_attempts=1);
fail(c=>c.at(-1).object_reuse.preprocess_attempts=1);
fail(c=>c.at(-1).object_reuse.mode='objects');
const fallback=structuredClone(reused);
fallback[10].object_reuse={schema:1,scope,mode:'fallback',reason:'ValueError',linked:true,link_ms:null,identity_ms:3,
 preprocess_attempts:1,fallback_compile_link_ms:40,units:fallback[10].inputs.map(input=>({input,status:'fallback'}))};
for(let i=11;i<fallback.length;i++){const preceding=new Set(fallback.slice(0,i).flatMap(r=>r.object_reuse.mode==='objects'?r.object_reuse.units.filter(u=>u.status==='miss').map(u=>u.key):[]));if(fallback[i].object_reuse.mode==='objects')for(const u of fallback[i].object_reuse.units)if(u.status==='hit'&&!preceding.has(u.key)){u.status='miss';u.compile_ms=9;}}
assert.equal(verifyProfile(jsonl(fallback),modules,'restored',{expectedScope:scope}).totals.objectReuse.fallbackUnits,59);
assert.throws(()=>verifyProfile(jsonl(reused),modules,'restored'),/outside the explicit restored phase/);
console.log('PASS restored object evidence: fresh scope, key/object lineage, no unadmitted/early hits, complete order, fresh link, fallback and accounting controls');

(async()=>{
 const fs=require('node:fs/promises');
 const records=fixture(modules,'reference');
 for(const r of records)for(const digests of [r.input_sha256,r.project_header_sha256])
  for(const file of Object.keys(digests))digests[file]=createHash('sha256').update(await fs.readFile(file)).digest('hex');
 await verifyReferenceInputs(verifyProfile(jsonl(records),modules,'reference'));
 const bad=structuredClone(records);bad[0].input_sha256[bad[0].inputs[0]]='f'.repeat(64);
 await assert.rejects(verifyReferenceInputs(verifyProfile(jsonl(bad),modules,'reference')),/Wrong exact reference checkout input bytes/);
 console.log('PASS independent reference checkout source, adapter and header digest validation; wrong literal source rejected');
})().catch(error=>{console.error(error);process.exitCode=1});
