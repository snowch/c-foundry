// Frame actual guest commands so a wrapped echoed marker, incomplete line
// or earlier invocation can never substitute for a current contract.
const assert = require('node:assert/strict');
const {randomBytes} = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const {captureStage, framedCommand} = require('./cache-geometry-guest-evidence.cjs');

const restoredModules = [
 ['tinydb', 'table.c', 'checkpoint verification edit'],
 ['tinydb-query', 'query.c', 'query verification edit'],
 ['tinydb-persistence', 'persistence.c', 'persistence verification edit'],
 ['tinydb-pager', 'pager.c', 'pager verification edit'],
 ['tinydb-index', 'index.c', 'index verification edit'],
 ['tinydb-planner', 'planner.c', 'planner verification edit'],
 ['tinydb-recovery', 'recovery.c', 'recovery verification edit'],
];

async function runTinydbStage(send, frame, report, label, body, timeout, fields = {}, file = 'test-results/tinydb-framed-guest.json', verify = () => {}) {
 const {begin,end,command}=framedCommand('TINYDB_'+label, randomBytes(16).toString('hex'), 'cd /root/work/c-foundry && '+body);
 const stage={...fields,label,begin,end,timeout,exitCode:null,elapsedMs:null,capture:null,transcriptTail:null};
 report.stages.push(stage);
 const started=Date.now();
 let failure;
 try {
  await send(command);
  const handle=await frame.waitForFunction(captureStage,{begin,end,limit:65536},{timeout,polling:250});
  stage.capture=await handle.jsonValue();await handle.dispose();
  assert.ok(stage.capture&&!stage.capture.error,stage.capture?.error||'Missing complete guest contract frame');
  stage.exitCode=stage.capture.exitCode;
  assert.equal(stage.exitCode,0,'TinyDB '+label+' did not pass');
  verify(stage.capture.lines);
  report.lastCompleted={...fields,label,exitCode:stage.exitCode};
  return stage.capture;
 } catch(error) {
  failure=error;stage.failure=error.message;throw error;
 } finally {
  stage.elapsedMs=Date.now()-started;
  console.log(`TinyDB ${label}: exit=${stage.exitCode??'missing'} elapsed=${stage.elapsedMs} ms`);
  try {
   stage.transcriptTail=await frame.evaluate(()=>foundryLinux.getTranscript().slice(-16384));
  } catch(error) {
   stage.transcriptTail='Guest transcript unavailable: '+error.message;
   if(!failure)throw error;
  } finally {
   try {
    await fs.mkdir(path.dirname(file),{recursive:true});
    await fs.writeFile(file,JSON.stringify(report,null,2));
   } catch(error) {
    if(!failure)throw error;
    console.error('Unable to record TinyDB guest evidence:',error);
   }
   if(failure)console.error('TinyDB guest tail:',JSON.stringify(stage.transcriptTail));
  }
 }
}
const failureText='db_recover(&table, path, bytes, n, &result) == expected';
const passText='PASS TinyDB checkpoint 7: all replay prefixes, atomic rejection and new snapshot';
function assertRecoveryReference(lines){
 assert.ok(lines.some(line=>line.includes(failureText)),'Current starter must fail the intended recovery assertion');
 assert.ok(lines.some(line=>line.includes(passText)),'Current reference must pass recovery contracts');
}
function assertRecoveryEdited(lines){
 assert.equal(lines.filter(line=>line.includes(passText)).length,2,'Both current edited-student compilers must report recovery success');
}
async function verifyCheckpoint7(send,frame,report,file){
 for(const cc of ['gcc','clang']){
  await runTinydbStage(send,frame,report,'checkpoint7_'+cc,
   `(make project PROJECT=tinydb-recovery CC=${cc} >/tmp/tinydb7-starter.log 2>&1; result=$?; cat /tmp/tinydb7-starter.log; test "$result" -ne 0 && grep -Fq '${failureText}' /tmp/tinydb7-starter.log) && make project PROJECT=tinydb-recovery REFERENCE=1 CC=${cc}`,
   240000,{project:'tinydb-recovery',phase:'starter-reference',compiler:cc},file,assertRecoveryReference);
 }
 await runTinydbStage(send,frame,report,'checkpoint7_edited',
  "cp native/projects/tinydb/.reference/recovery.c native/projects/tinydb/recovery.c && printf '\\n/* recovery verification edit */\\n' >> native/projects/tinydb/recovery.c && make project PROJECT=tinydb-recovery CC=gcc && make project PROJECT=tinydb-recovery CC=clang",
  240000,{project:'tinydb-recovery',phase:'edited'},file,assertRecoveryEdited);
}

async function verifyRestoredTinydb(send, frame, report, file='test-results/tinydb-restored-framed-guest.json') {
 // Preserve existing per-stage bounds and the full seven-module sequence.
 for (const [project, source, edit] of restoredModules) {
  await runTinydbStage(send,frame,report,'restored_edit_'+project,`grep -Fq '${edit}' native/projects/tinydb/${source}`,30000,{project,phase:'edit'},file);
 }
 for (const [project] of restoredModules) {
  await runTinydbStage(send,frame,report,'restored_contract_'+project,`make project PROJECT=${project} CC=gcc`,240000,{project,phase:'contract'},file);
 }
}

module.exports={restoredModules,runTinydbStage,verifyCheckpoint7,verifyRestoredTinydb,assertRecoveryReference,assertRecoveryEdited};
