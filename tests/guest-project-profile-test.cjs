const assert=require('node:assert/strict');
const {expectedRecords,verifyProfile}=require('./guest-project-profile.cjs');
const modules=[['tinydb','table.c'],['tinydb-query','query.c'],['tinydb-persistence','persistence.c'],['tinydb-pager','pager.c'],['tinydb-index','index.c'],['tinydb-planner','planner.c'],['tinydb-recovery','recovery.c'],['tinydb-app','app.c']];
function fixture(list,phase){
 return expectedRecords(list,phase).map(w=>{
  const names=['table.c','query.c','persistence.c','pager.c','index.c','planner.c','recovery.c','app.c'];
  const idx=list.findIndex(([project])=>project===w.project);
  const testNames=['tests.c','query-tests.c','persistence-tests.c','pager-tests.c','index-tests.c','planner-tests.c','recovery-tests.c','app-tests.c'];
  const inputs=names.slice(0,idx+1).map((file,i)=>'native/projects/tinydb/'+(idx===5&&i===4?'planner-index-observer.c':(w.reference?'.reference/':'')+file));
  inputs.push('native/projects/tinydb/'+testNames[idx]);
  return {schema:1,project:w.project,compiler:[w.compiler],reference:w.reference,sanitize:false,inputs,
   input_sha256:Object.fromEntries(inputs.map(f=>[f,'a'.repeat(64)])),project_header_sha256:Object.fromEntries(['table','query','persistence','pager','index','planner','planner-index-observer','recovery',...(list.length===8?['app']:[])].map(f=>['native/projects/tinydb/'+f+'.h','b'.repeat(64)])),flags:['-std=c17','-Wall','-Wextra','-Wpedantic','-Werror','-g','-O1',...(idx===5?['-I','/root/work/c-foundry/native/projects/tinydb'+(w.reference?'/.reference':'')]:[]),'-I','/root/work/c-foundry/native/projects/tinydb'],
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
  // Synthetic counter controls exercise the evidence validator only; actual
  // GCC/Clang equivalence and guest hits are checked separately.
  const cached=structuredClone(records),seen=new Set();
  let expectedHits=0;
  for(const r of cached){
   const c={mode:'uncached',units:0,hits:0,misses:0,invalid:0,compiled:0,links:0,identity_ms:0,preprocess_ms:0,compile_ms:0,link_ms:0};
   if(r.compiler[0]==='gcc'&&['tinydb-pager','tinydb-index','tinydb-recovery','tinydb-app'].includes(r.project)){
    const variant=String(r.reference);c.mode='gcc-object';c.target='i586-alpine-linux-musl';c.toolchain_sha256='c'.repeat(64);
    c.units=r.inputs.length-1;c.hits=seen.has(variant)&&c.units>1?1:0;seen.add(variant);expectedHits+=c.hits;
    c.misses=c.units-c.hits;c.compiled=c.misses+1;c.links=1;c.identity_ms=1;c.preprocess_ms=1;c.compile_ms=2;c.link_ms=1;
   }
   r.object_cache=c;
  }
  assert.equal(verifyProfile(jsonl(cached),list,phase,{cache:true}).totals.objectCache.hits,expectedHits);
  assert.throws(()=>verifyProfile(jsonl(records),list,phase,{cache:true}),/Missing actual cache/);
  for(const [name,value] of [['mode','uncached'],['hits',1],['compiled',0],['links',0],['identity_ms',-1],['toolchain_sha256','wrong']]){
   const bad=structuredClone(cached),first=bad.find(r=>r.object_cache.mode==='gcc-object');first.object_cache[name]=value;
   assert.throws(()=>verifyProfile(jsonl(bad),list,phase,{cache:true}),'Must reject wrong cache '+name);
  }
  assert.throws(()=>verifyProfile(jsonl(records.slice(1)),list,phase),/Wrong number/);
  assert.throws(()=>verifyProfile(jsonl(records).trimEnd(),list,phase),/incomplete/);
  for(const [name,value] of [['project','wrong'],['compiler',['wrong']],['reference',!records[0].reference],['inputs',[]],['inputs',['native/projects/tinydb/wrong.c',records[0].inputs[1]]],['input_sha256',{}],['project_header_sha256',{}],['flags',[]],['flags',[...records[0].flags,'-O2']],['compile_exit',1],['test_exit',records[0].test_exit===0?1:0],['compile_link_ms',null],['test_run_ms',-1]]){
   const bad=structuredClone(records);bad[0][name]=value;
   assert.throws(()=>verifyProfile(jsonl(bad),list,phase),'Must reject '+name);
  }
 }
}
console.log('PASS seven/eight-module cumulative and restored profile counts, compiler/variant/input identity, actual exit and duration negative controls');
