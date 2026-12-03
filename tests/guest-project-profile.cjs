const assert=require('node:assert/strict');
const {randomBytes}=require('node:crypto');
const fs=require('node:fs/promises');
const path=require('node:path');

function expectedRecords(modules,phase){
 assert.ok(['cumulative','restored'].includes(phase));
 const expected=[];
 const prefix="native/projects/tinydb/";
 for(const [index,[project]] of modules.entries()){
  const add=(compiler,reference,pass)=>{
   const inputs=modules.slice(0,index+1).map(([,source])=>prefix+
    (project==='tinydb-planner'&&source==='index.c'?'planner-index-observer.c':(reference?'.reference/':'')+source));
   inputs.push(prefix+(project==='tinydb'?'tests.c':project.slice('tinydb-'.length)+'-tests.c'));
   expected.push({project,compiler,reference,pass,inputs});
  };
  if(phase==='restored'){add('gcc',false,true);continue;}
  for(const compiler of ['gcc','clang']){
   add(compiler,false,false);add(compiler,true,true);
  }
  add('gcc',false,true);
  if(index>=6)add('clang',false,true);
 }
 return expected;
}

function verifyProfile(raw,modules,phase){
 assert.ok(raw.endsWith('\n'),'Profile JSONL is incomplete');
 const lines=raw.slice(0,-1).split('\n');
 const records=lines.map(line=>JSON.parse(line));
 const expected=expectedRecords(modules,phase);
 assert.equal(records.length,expected.length,'Wrong number of actual project invocations');
 const totals={compileLinkMs:0,testRunMs:0,translationUnits:0,linkedInvocations:0,projectHeaderSnapshots:0,repeatedUnitCandidates:0};
 const seenUnits=new Set();
 for(const [i,want] of expected.entries()){
  const r=records[i];
  assert.equal(r.schema,1);assert.equal(r.project,want.project,'Wrong profiled project');
  assert.deepEqual(r.compiler,[want.compiler]);assert.equal(r.reference,want.reference);
  assert.equal(r.sanitize,false);assert.deepEqual(r.inputs,want.inputs,'Wrong selected translation-unit path/order');
  assert.deepEqual(Object.keys(r.input_sha256).sort(),[...r.inputs].sort());
  const headers=Object.keys(r.project_header_sha256);
  assert.ok([8,9,10].includes(headers.length));
  if(modules.length===7)assert.equal(headers.length,8);
  if(modules.length===8)assert.equal(headers.length,9);
  if(modules.length===9)assert.equal(headers.length,10);
  assert.ok(headers.every(file=>file.startsWith("native/projects/tinydb/")&&file.endsWith(".h")));
  if(modules.length>=8)assert.ok(headers.includes("native/projects/tinydb/app.h"));
  if(modules.length>=9)assert.ok(headers.includes("native/projects/tinydb/column.h"));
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
  if(want.project==='tinydb-column'&&want.reference)baseFlags.push('-DDB_COLUMN_REQUIRE_REFERENCE_PATH');
  assert.deepEqual(r.flags.slice(0,baseFlags.length),baseFlags,'Wrong effective compiler flags/order');
  const includes=r.flags.slice(baseFlags.length);
  const folder=includes.at(-1);
  assert.ok(typeof folder==='string'&&folder.startsWith('/')&&folder.endsWith('/native/projects/tinydb'),'Wrong project include path');
  const expectedIncludes=want.project==='tinydb-planner'?['-I',folder+(want.reference?'/.reference':''),'-I',folder]:['-I',folder];
  assert.deepEqual(includes,expectedIncludes,'Wrong effective include path/order or extra flags');
  assert.equal(r.compile_exit,0,'Project compiler/link did not succeed');
  assert.ok(Number.isInteger(r.test_exit)&&r.test_exit>=0);
  assert.equal(r.test_exit===0,want.pass,'Profile result does not match intended starter/reference/edited outcome');
  for(const value of [r.compile_link_ms,r.test_run_ms])assert.ok(Number.isFinite(value)&&value>=0,'Missing/invalid actual elapsed time');
  totals.compileLinkMs+=r.compile_link_ms;totals.testRunMs+=r.test_run_ms;totals.translationUnits+=r.inputs.length;totals.linkedInvocations++;totals.projectHeaderSnapshots+=headers.length;
 }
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

async function collectProjectProfile(page,send,file,modules,phase,output='test-results/tinydb-project-profile-'+phase+'.json'){
 assert.match(file,/^\/tmp\/foundry-project-profile-[0-9a-f]{32}\.jsonl$/);
 const downloaded=page.waitForEvent('download',{timeout:90000});
 await send('export_file '+file);
 const download=await downloaded;
 assert.equal(download.suggestedFilename(),path.basename(file));
 const raw=await fs.readFile(await download.path(),'utf8');
 const report=verifyProfile(raw,modules,phase);
 await fs.mkdir(path.dirname(output),{recursive:true});
 await fs.writeFile(output,JSON.stringify(report,null,2));
 console.log('TinyDB actual project profile '+JSON.stringify({phase,invocations:report.records.length,...report.totals}));
 return report;
}

module.exports={expectedRecords,verifyProfile,startProjectProfile,collectProjectProfile};
