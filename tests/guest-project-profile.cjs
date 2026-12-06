const assert=require('node:assert/strict');
const {randomBytes,createHash}=require('node:crypto');
const fs=require('node:fs/promises');
const path=require('node:path');

function expectedRecords(modules,phase){
 assert.ok(['cumulative','learner','reference','restored'].includes(phase));
 const expected=[];
 const prefix="native/projects/tinydb/";
 for(const [index,[project]] of modules.entries()){
  const add=(compiler,reference,pass)=>{
   const selected=modules.slice(0,index+1).filter(([,source])=>!(['tinydb-versions','tinydb-journal'].includes(project)&&source==='coordinator.c'));
   const inputs=selected.map(([,source])=>prefix+
    (project==='tinydb-planner'&&source==='index.c'?'planner-index-observer.c':project==='tinydb-analytics'&&source==='column.c'?'analytics-column-observer.c':project==='tinydb-operators'&&source==='app.c'?'operators-app-observer.c':project==='tinydb-operators'&&source==='analytics.c'?'operators-analytics-adapter.c':project==='tinydb-coordinator'&&source==='coordinator.c'?'coordinator-test-adapter.c':project==='tinydb-journal'&&source==='persistence.c'?'journal-persistence-observer.c':project==='tinydb-service'&&source==='service.c'?'service-test-adapter.c':(reference?'.reference/':'')+source));
   inputs.push(prefix+(project==='tinydb'?'tests.c':project.slice('tinydb-'.length)+'-tests.c'));
   expected.push({project,compiler,reference,pass,inputs});
  };
  if(phase==='restored'){add('gcc',false,true);continue;}
  for(const compiler of ['gcc','clang']){
   if(phase!=='reference')add(compiler,false,false);
   if(phase!=='learner')add(compiler,true,true);
  }
  if(phase==='reference')continue;
  add('gcc',false,true);
  if(index>=6)add('clang',false,true);
 }
 if(modules.some(([project])=>project==='tinydb-journal')){
  const ownerRecords=[];
  const addOwner=(compiler,reference)=>{
   const inputs=modules.slice(0,15).map(([,source])=>prefix+(reference?'.reference/':'')+source);
   inputs.push(prefix+'journal-owner-tests.c');ownerRecords.push({project:'tinydb-journal-owner',compiler,reference,pass:true,inputs});
  };
  if(phase==='restored')addOwner('gcc',false);
  else for(const compiler of ['gcc','clang']){if(phase!=='learner')addOwner(compiler,true);if(phase!=='reference')addOwner(compiler,false);}
  const index=expected.findIndex(r=>r.project==='tinydb-service');expected.splice(index<0?expected.length:index,0,...ownerRecords);
 }
 return expected;
}

function verifyProfile(raw,modules,phase,{expectedScope=null}={}){
 assert.ok(raw.endsWith('\n'),'Profile JSONL is incomplete');
 const lines=raw.slice(0,-1).split('\n');
 const records=lines.map(line=>JSON.parse(line));
 const expected=expectedRecords(modules,phase);
 assert.equal(records.length,expected.length,'Wrong number of actual project invocations');
 const totals={compileLinkMs:0,testRunMs:0,translationUnits:0,linkedInvocations:0,projectHeaderSnapshots:0,repeatedUnitCandidates:0};
 const seenUnits=new Set();
 const seenObjects=new Map();
 if(expectedScope){assert.equal(phase,"restored");assert.match(expectedScope,/^foundry-restored-objects-[0-9a-f]{32}$/);totals.objectReuse={scope:expectedScope,hits:0,misses:0,fallbackUnits:0,logicalUnits:0,physicalCompiledUnits:0,preprocessAttempts:0,preprocessMs:0,identityMs:0,objectCompileMs:0,linkMs:0,fallbackCompileLinkMs:0,freshLinks:0};}
 for(const [i,want] of expected.entries()){
  const r=records[i];
  assert.equal(r.schema,1);assert.equal(r.project,want.project,'Wrong profiled project');
  assert.deepEqual(r.compiler,[want.compiler]);assert.equal(r.reference,want.reference);
  assert.equal(r.sanitize,false);assert.deepEqual(r.inputs,want.inputs,'Wrong selected translation-unit path/order');
  assert.deepEqual(Object.keys(r.input_sha256).sort(),[...r.inputs].sort());
  const headers=Object.keys(r.project_header_sha256);
  assert.ok([8,9,10,13,15,16,18,22,24].includes(headers.length));
  if(modules.length===10)assert.equal(headers.length,13);
  if(modules.length===11)assert.equal(headers.length,15);
  if(modules.length===12)assert.equal(headers.length,16);
  if(modules.length===13)assert.equal(headers.length,18);
  if(modules.length===15)assert.equal(headers.length,22);
  if(modules.length===16)assert.equal(headers.length,24);
  if(modules.length===7)assert.equal(headers.length,8);
  if(modules.length===8)assert.equal(headers.length,9);
  if(modules.length===9)assert.equal(headers.length,10);
  assert.ok(headers.every(file=>file.startsWith("native/projects/tinydb/")&&file.endsWith(".h")));
  if(modules.length>=8)assert.ok(headers.includes("native/projects/tinydb/app.h"));
  if(modules.length>=9)assert.ok(headers.includes("native/projects/tinydb/column.h"));
  if(modules.length>=10)for(const name of ["analytics.h","analytics-column-observer.h","analytics-packed-observer.h"])assert.ok(headers.includes("native/projects/tinydb/"+name));
  if(modules.length>=11)for(const name of ["operators.h","operators-app-observer.h"])assert.ok(headers.includes("native/projects/tinydb/"+name));
  if(modules.length>=12)assert.ok(headers.includes("native/projects/tinydb/transaction.h"));
  if(modules.length>=13)for(const name of ["coordinator.h","coordinator-test-hooks.h"])assert.ok(headers.includes("native/projects/tinydb/"+name));
  if(modules.length>=15)for(const name of ["versions.h","journal.h","journal-test-hooks.h","journal-coordinator.h"])assert.ok(headers.includes("native/projects/tinydb/"+name));
  if(modules.length===16)for(const name of ["service.h","service-test-hooks.h"])assert.ok(headers.includes("native/projects/tinydb/"+name));
  for(const name of ["table.h","query.h","persistence.h","pager.h","index.h","planner.h","planner-index-observer.h","recovery.h"])assert.ok(headers.includes("native/projects/tinydb/"+name));
  for(const digest of Object.values(r.project_header_sha256))assert.match(digest,/^[0-9a-f]{64}$/);
  for(const file of r.inputs){
   assert.match(r.input_sha256[file],/^[0-9a-f]{64}$/);
   // This count is merely a potential repeated TU. It does not prove
   // equality of preprocessed input, dependencies or object bytes.
   const key=JSON.stringify([r.compiler,r.flags,headers.map(name=>[name,r.project_header_sha256[name]]),file,r.input_sha256[file]]);
   if(seenUnits.has(key))totals.repeatedUnitCandidates++;
   seenUnits.add(key);
  }
  const baseFlags=['-std=c17','-Wall','-Wextra','-Wpedantic','-Werror','-g','-O1'];
  if(['tinydb-column','tinydb-analytics'].includes(want.project)&&want.reference)baseFlags.push('-DDB_COLUMN_REQUIRE_REFERENCE_PATH');
  if(['tinydb-coordinator','tinydb-journal-owner','tinydb-service'].includes(want.project))baseFlags.push('-pthread');
  if(['tinydb-journal-owner','tinydb-service'].includes(want.project))baseFlags.push('-DDB_COORDINATOR_JOURNAL');
  if(want.project==='tinydb-service')baseFlags.push('-DDB_SERVICE_POSIX');
  assert.deepEqual(r.flags.slice(0,baseFlags.length),baseFlags,'Wrong effective compiler flags/order');
  const includes=r.flags.slice(baseFlags.length);
  const folder=includes.at(-1);
  assert.ok(typeof folder==='string'&&folder.startsWith('/')&&folder.endsWith('/native/projects/tinydb'),'Wrong project include path');
  const expectedIncludes=['tinydb-planner','tinydb-analytics','tinydb-operators','tinydb-coordinator','tinydb-journal','tinydb-service'].includes(want.project)?['-I',folder+(want.reference?'/.reference':''),'-I',folder]:['-I',folder];
  assert.deepEqual(includes,expectedIncludes,'Wrong effective include path/order or extra flags');
  assert.equal(r.compile_exit,0,'Project compiler/link did not succeed');
  assert.ok(Number.isInteger(r.test_exit)&&r.test_exit>=0);
  assert.equal(r.test_exit===0,want.pass,'Profile result does not match intended starter/reference/edited outcome');
  for(const value of [r.compile_link_ms,r.test_run_ms])assert.ok(Number.isFinite(value)&&value>=0,'Missing/invalid actual elapsed time');
  if(expectedScope){
   const reuse=r.object_reuse,t=totals.objectReuse;
   assert.equal(reuse?.schema,1,'Missing restored object evidence');
   assert.equal(reuse.scope,expectedScope,'Wrong private restoration scope');
   assert.equal(reuse.linked,true,'Missing fresh link');
   assert.ok(['objects','fallback'].includes(reuse.mode));
   if(['tinydb-coordinator','tinydb-journal-owner','tinydb-service'].includes(want.project)){
    assert.equal(reuse.mode,'fallback','POSIX flags must use original compiler fallback, not broaden cache eligibility');
    assert.equal(reuse.reason,'ValueError');assert.equal(reuse.preprocess_attempts,0);
   }
   assert.ok(Number.isInteger(reuse.preprocess_attempts)&&reuse.preprocess_attempts>=0&&reuse.preprocess_attempts<=want.inputs.length);
   t.preprocessAttempts+=reuse.preprocess_attempts;
   if(reuse.identity_ms!==null){assert.ok(Number.isFinite(reuse.identity_ms)&&reuse.identity_ms>=0);t.identityMs+=reuse.identity_ms;}
   if(reuse.mode==='objects'){
    assert.equal(reuse.preprocess_attempts,want.inputs.length);
    assert.ok(Number.isFinite(reuse.link_ms)&&reuse.link_ms>=0);t.linkMs+=reuse.link_ms;
   }else{
    assert.equal(reuse.link_ms,null);assert.ok(Number.isFinite(reuse.fallback_compile_link_ms)&&reuse.fallback_compile_link_ms>=0);t.fallbackCompileLinkMs+=reuse.fallback_compile_link_ms;
   }
   assert.deepEqual(reuse.units.map(u=>u.input),want.inputs,'Wrong logical object order');
   t.freshLinks++;t.logicalUnits+=reuse.units.length;
   for(const u of reuse.units){
    if(reuse.mode==='fallback'){
     assert.equal(u.status,'fallback');assert.ok(reuse.reason);t.fallbackUnits++;t.physicalCompiledUnits++;continue;
    }
    for(const key of ['key','dependency_sha256','preprocessed_sha256','toolchain_sha256','environment_sha256','object_sha256'])assert.match(u[key],/^[0-9a-f]{64}$/);
    assert.ok(Number.isInteger(u.dependency_count)&&u.dependency_count>0);
    assert.match(u.target,/^[a-zA-Z0-9_.-]+$/);
    for(const key of ['preprocess_ms','compile_ms'])assert.ok(Number.isFinite(u[key])&&u[key]>=0);
    // Bind the hit to the raw translation-unit bytes reported for this invocation too.
    const identity=JSON.stringify([u.input,r.input_sha256[u.input],u.dependency_count,u.dependency_sha256,u.preprocessed_sha256,u.target,u.toolchain_sha256,u.environment_sha256,r.flags,u.object_sha256]);
    if(u.status==='hit'){
     assert.equal(u.compile_ms,0,'Hit must not claim a compile');assert.equal(u.admitted,true);
     assert.equal(seenObjects.get(u.key),identity,'Hit without an earlier identical verified miss in the fresh cache');
     t.hits++;
    }else{
     assert.equal(u.status,'miss');assert.equal(typeof u.admitted,'boolean');if(u.admitted)seenObjects.set(u.key,identity);else seenObjects.delete(u.key);t.misses++;t.physicalCompiledUnits++;
    }
    t.preprocessMs+=u.preprocess_ms;t.objectCompileMs+=u.compile_ms;
   }
  }else assert.equal(r.object_reuse,undefined,'Object reuse outside the explicit restored phase');
  totals.compileLinkMs+=r.compile_link_ms;totals.testRunMs+=r.test_run_ms;totals.translationUnits+=r.inputs.length;totals.linkedInvocations++;totals.projectHeaderSnapshots+=headers.length;
 }
 if(expectedScope){const t=totals.objectReuse;assert.equal(t.logicalUnits,totals.translationUnits);assert.equal(t.physicalCompiledUnits+t.hits,t.logicalUnits);assert.equal(t.freshLinks,expected.length);}
 return {phase,records,totals};
}

async function startProjectProfile(send,frame){
 const token=randomBytes(16).toString('hex'),file='/tmp/foundry-project-profile-'+token+'.jsonl';
 // Split the fresh marker so an echoed/wrapped command cannot appear to
 // have set the environment. The shell export must persist across commands.
 const marker='__FOUNDRY_PROJECT_PROFILE_'+token+'__';
 await send("export FOUNDRY_PROJECT_PROFILE_FILE='"+file+"'; printf '\\n%s%s\\n' '__FOUNDRY_PROJECT_PROFILE_' '"+token+"__'");
 await frame.waitForFunction(marker=>foundryLinux.getTranscript().split('\n').slice(0,-1).some(line=>line.replace(/\r$/,'')===marker),marker,{timeout:30000});
 return file;
}

async function startProjectObjectCache(send,frame){
 const token=randomBytes(16).toString('hex'),scope='foundry-restored-objects-'+token;
 const directory='/tmp/'+scope,marker='__FOUNDRY_RESTORED_OBJECTS_'+token+'__';
 // mkdir, not mkdir -p: an existing directory must not be accepted as fresh.
 await send("mkdir -m 700 '"+directory+"' && test -z \"$(ls -A '"+directory+"')\" && export FOUNDRY_RESTORED_OBJECT_DIR='"+directory+"' && printf '\\n%s%s\\n' '__FOUNDRY_RESTORED_OBJECTS_' '"+token+"__'");
 await frame.waitForFunction(marker=>foundryLinux.getTranscript().split('\n').slice(0,-1).some(line=>line.replace(/\r$/,'')===marker),marker,{timeout:30000});
 return scope;
}

// Reference-only guest sources and adapters must be the exact checkout bytes,
 // not learner edits, cached binaries, or substituted already-passing sources.
async function verifyReferenceInputs(report){
 assert.equal(report.phase,'reference');
 const digests=new Map();
 for(const record of report.records){
  assert.equal(record.reference,true);
  for(const [file,digest] of Object.entries({...record.input_sha256,...record.project_header_sha256})){
   if(!digests.has(file))digests.set(file,createHash('sha256').update(await fs.readFile(file)).digest('hex'));
   assert.equal(digest,digests.get(file),'Wrong exact reference checkout input bytes: '+file);
  }
 }
}
async function collectProjectProfile(page,send,file,modules,phase,output='test-results/tinydb-project-profile-'+phase+'.json',options={}){
 assert.match(file,/^\/tmp\/foundry-project-profile-[0-9a-f]{32}\.jsonl$/);
 const downloaded=page.waitForEvent('download',{timeout:90000});
 await send('export_file '+file);
 const download=await downloaded;
 assert.equal(download.suggestedFilename(),path.basename(file));
 const raw=await fs.readFile(await download.path(),'utf8');
 const report=verifyProfile(raw,modules,phase,options);
 if(phase==='reference')await verifyReferenceInputs(report);
 await fs.mkdir(path.dirname(output),{recursive:true});
 await fs.writeFile(output,JSON.stringify(report,null,2));
 console.log('TinyDB actual project profile '+JSON.stringify({phase,invocations:report.records.length,...report.totals}));
 return report;
}

module.exports={expectedRecords,verifyProfile,verifyReferenceInputs,startProjectProfile,startProjectObjectCache,collectProjectProfile};
