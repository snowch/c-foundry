const assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {captureStage,framedCommand}=require('./cache-geometry-guest-evidence.cjs');
const {restoredModules,runTinydbStage,assertRecoveryReference,assertRecoveryEdited}=require('./tinydb-guest-evidence.cjs');
assert.deepEqual(restoredModules.map(row=>row[0]),['tinydb','tinydb-query','tinydb-persistence','tinydb-pager','tinydb-index','tinydb-planner','tinydb-recovery']);
const stage=framedCommand('TINYDB_restored_contract_tinydb-recovery','0123456789abcdef0123456789abcdef','make project PROJECT=tinydb-recovery CC=gcc');
const parse=transcript=>captureStage({...stage,transcript});
assert.equal(parse(stage.command+'\r\n'),false);
assert.equal(parse(stage.begin+'\r\n'+stage.end+'0'),false);
const earlier=framedCommand('TINYDB_restored_contract_tinydb-recovery','11111111111111111111111111111111','true');
assert.equal(parse(earlier.begin+'\r\n'+earlier.end+'0\r\n'),false);
const failure='assertion failed: db_recover(&table, path, bytes, n, &result) == expected',pass='PASS TinyDB checkpoint 7: all replay prefixes, atomic rejection and new snapshot';
assertRecoveryReference([failure,pass]);assertRecoveryEdited([pass,pass]);
assert.throws(()=>assertRecoveryReference([pass]),/starter must fail/);
assert.throws(()=>assertRecoveryReference([failure]),/reference must pass/);
assert.throws(()=>assertRecoveryEdited([pass]),/Both current edited-student compilers/);
console.log('PASS checkpoint-7 and all seven restore stage frame/contract controls');
(async()=>{
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'foundry-tinydb-evidence-')),file=path.join(tmp,'restore.json'),report={stages:[],lastCompleted:null};
 try{
  let raw;
  const fake={
   async waitForFunction(fn,markers){raw=markers.begin+'\r\n'+markers.end+'1\r\n';return {jsonValue:async()=>fn({...markers,transcript:raw}),dispose:async()=>{}};},
   async evaluate(){return raw;}
  };
  await assert.rejects(runTinydbStage(async()=>{},fake,report,'restored_contract_tinydb-recovery','false',10,{project:'tinydb-recovery',phase:'contract'},file),/did not pass/);
  const artifact=JSON.parse(await fs.readFile(file,'utf8'));
  assert.equal(artifact.lastCompleted,null);assert.equal(artifact.stages[0].exitCode,1);
  assert.equal(artifact.stages[0].transcriptTail,raw);assert.match(artifact.stages[0].failure,/did not pass/);
  console.log('PASS failed restored contract retains raw evidence and does not advance lastCompleted');
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
})().catch(error=>{console.error(error);process.exitCode=1});
