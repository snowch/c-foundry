// Frame actual guest commands so a wrapped echoed marker, incomplete line
// or earlier invocation can never substitute for a current contract.
const assert = require('node:assert/strict');
const {randomBytes,createHash} = require('node:crypto');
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
 ['tinydb-app', 'app.c', 'app verification edit'],
 ['tinydb-column', 'column.c', 'column verification edit'],
 ['tinydb-analytics', 'analytics.c', 'analytics verification edit'],
 ['tinydb-operators', 'operators.c', 'operators verification edit'],
 ['tinydb-transaction', 'transaction.c', 'transaction verification edit'],
 ['tinydb-coordinator', 'coordinator.c', 'coordinator verification edit'],
 ['tinydb-versions', 'versions.c', 'versions verification edit'],
 ['tinydb-journal', 'journal.c', 'journal verification edit'],
 ['tinydb-service', 'service.c', 'service verification edit'],
];

// Only these empirically long exact frames have extra wall-clock
// margin in the emulated guest. The executable's own test timeout and all
// existing role/job caps, commands, exit codes and assertions stay unchanged.
const extendedClangFrames=Object.freeze({
 checkpoint11_edited_clang:['tinydb-operators','edited'],
 checkpoint14_starter_clang:['tinydb-versions','starter'],
 checkpoint14_edited_clang:['tinydb-versions','edited'],
 checkpoint13_starter_clang:['tinydb-coordinator','starter'],
 checkpoint13_edited_clang:['tinydb-coordinator','edited'],
 checkpoint15_starter_clang:['tinydb-journal','starter'],
 checkpoint15_edited_clang:['tinydb-journal','edited'],
 checkpoint15_reference_clang:['tinydb-journal','reference'],
 checkpoint11_reference_clang:['tinydb-operators','reference'],
 checkpoint13_reference_clang:['tinydb-coordinator','reference'],
 journal_owner_edited_clang:['tinydb-journal-owner','edited'],
 journal_owner_reference_clang:['tinydb-journal-owner','reference'],
 checkpoint16_starter_clang:['tinydb-service','starter',480000],
 checkpoint16_edited_clang:['tinydb-service','edited',480000],
 checkpoint16_reference_clang:['tinydb-service','reference',480000]
});
const extendedGccFrames=Object.freeze({
 checkpoint13_reference_gcc:['tinydb-coordinator','reference'],
 checkpoint11_reference_gcc:['tinydb-operators','reference'],
 checkpoint16_starter_gcc:['tinydb-service','starter'],
 checkpoint16_edited_gcc:['tinydb-service','edited'],
 journal_owner_reference_gcc:['tinydb-journal-owner','reference'],
 checkpoint16_reference_gcc:['tinydb-service','reference']
});
function guestFrameWait(label,timeout,fields){
 if(label==='checkpoint7_edited'){
  assert.equal(timeout,240000,'Unexpected original bounded recovery frame timeout');
  assert.deepEqual(fields,{project:'tinydb-recovery',phase:'edited'},'Unexpected combined recovery frame identity');
  return 360000;
 }
 if(label==='restored_contract_tinydb-service'){
  assert.equal(timeout,240000,'Unexpected original bounded restored service contract timeout');
  assert.deepEqual(fields,{project:'tinydb-service',phase:'contract'},'Unexpected restored service contract identity');
  return 360000;
 }
 if(Object.hasOwn(extendedGccFrames,label)){
  const [project,phase]=extendedGccFrames[label];
  assert.equal(timeout,240000,'Unexpected original bounded GCC frame timeout');
  assert.deepEqual([fields.project,fields.phase,fields.compiler],[project,phase,'gcc'],'Unexpected extended GCC frame identity');
  return 360000;
 }
 if(!Object.hasOwn(extendedClangFrames,label))return timeout;
 const [project,phase,wait=360000]=extendedClangFrames[label];
 assert.equal(timeout,240000,'Unexpected original bounded Clang frame timeout');
 assert.deepEqual([fields.project,fields.phase,fields.compiler],[project,phase,'clang'],'Unexpected extended Clang frame identity');
 return wait;
}

async function runTinydbStage(send, frame, report, label, body, timeout, fields = {}, file = 'test-results/tinydb-framed-guest.json', verify = () => {}) {
 const waitMs=guestFrameWait(label,timeout,fields);
 const {begin,end,command}=framedCommand('TINYDB_'+label, randomBytes(16).toString('hex'), 'cd /root/work/c-foundry && '+body);
 const stage={...fields,label,begin,end,timeout:waitMs,exitCode:null,elapsedMs:null,capture:null,transcriptTail:null};
 report.stages.push(stage);
 const started=Date.now();
 let failure;
 try {
  await send(command);
  const handle=await frame.waitForFunction(captureStage,{begin,end,limit:65536},{timeout:waitMs,polling:250});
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
// Keep the traditional combined local stage; hosted roles own disjoint checks.
function validateRole(role){assert.ok(['all','learner','reference'].includes(role),'Unknown TinyDB role');}
async function verifyCheckpoint7(send,frame,report,file,role='all'){
 validateRole(role);
 for(const cc of ['gcc','clang']){
  const starter=`(make project PROJECT=tinydb-recovery CC=${cc} >/tmp/tinydb7-starter.log 2>&1; result=$?; cat /tmp/tinydb7-starter.log; test "$result" -ne 0 && grep -Fq '${failureText}' /tmp/tinydb7-starter.log)`;
  const reference=`make project PROJECT=tinydb-recovery REFERENCE=1 CC=${cc}`;
  await runTinydbStage(send,frame,report,'checkpoint7_'+cc,
   role==='all'?starter+' && '+reference:role==='learner'?starter:reference,
   240000,{project:'tinydb-recovery',phase:role==='all'?'starter-reference':role==='learner'?'starter':'reference',compiler:cc},file,
   role==='all'?assertRecoveryReference:role==='learner'?lines=>assert.ok(lines.some(line=>line.includes(failureText)),'Current starter must fail the intended recovery assertion'):lines=>assert.equal(lines.filter(line=>line.includes(passText)).length,1,'Current reference must pass recovery contracts'));
 }
 if(role==='reference')return;
 await runTinydbStage(send,frame,report,'checkpoint7_edited',
  "cp native/projects/tinydb/.reference/recovery.c native/projects/tinydb/recovery.c && printf '\\n/* recovery verification edit */\\n' >> native/projects/tinydb/recovery.c && make project PROJECT=tinydb-recovery CC=gcc && make project PROJECT=tinydb-recovery CC=clang",
  240000,{project:'tinydb-recovery',phase:'edited'},file,assertRecoveryEdited);
}

const appFailure=`db_app_sql(&app,"INSERT INTO people VALUES (30, 'Ada', 90);",&row)==DB_OK`;
const appOutput=[
 'selected 10/Lin/80; missing SELECT preserved the row',
 'range SCAN: 10/Lin/80, 30/Ada/90; scan=3 index=0 estimates=3/8',
 'range INDEX: 10/Lin/80, 30/Ada/90; scan=0 index=1 estimates=3/8',
 'range SCAN: 10/Lin/80, 30/Ada/90; scan=3 index=0 estimates=3/8',
 'open tail: commits=1 stop=44; 30/Ada/91, 50/Eve/70',
 'PASS TinyDB checkpoint 8: assembled SQL, range, persistence, recovery and transfer journey'
];
function assertAppJourney(lines){
 const observed=lines.filter(line=>/^(selected |range |open tail:|PASS TinyDB checkpoint 8)/.test(line));
 assert.deepEqual(observed,appOutput,'Current assembled app must report all independently expected named results and counts');
}
function assertAppStarter(lines){
 assert.ok(lines.some(line=>line.startsWith('FAIL line ')&&line.includes(appFailure)),'Current app starter must fail the intended SQL action');
}
async function verifyCheckpoint8(send,frame,report,file='test-results/tinydb-checkpoint8-framed-guest.json',role='all'){
 validateRole(role);
 for(const cc of ['gcc','clang']){
  if(role!=='reference')await runTinydbStage(send,frame,report,'checkpoint8_starter_'+cc,
   `(make project PROJECT=tinydb-app CC=${cc} >/tmp/tinydb8-starter.log 2>&1; result=$?; cat /tmp/tinydb8-starter.log; test "$result" -ne 0)`,
   240000,{project:'tinydb-app',phase:'starter',compiler:cc},file,assertAppStarter);
  if(role!=='learner')await runTinydbStage(send,frame,report,'checkpoint8_reference_'+cc,
   `make project PROJECT=tinydb-app REFERENCE=1 CC=${cc}`,
   240000,{project:'tinydb-app',phase:'reference',compiler:cc},file,assertAppJourney);
 }
 if(role==='reference')return;
 await runTinydbStage(send,frame,report,'checkpoint8_edit_source',
  "cp native/projects/tinydb/.reference/app.c native/projects/tinydb/app.c && printf '\\n/* app verification edit */\\n' >> native/projects/tinydb/app.c",
  30000,{project:'tinydb-app',phase:'edit-source'},file);
 for(const cc of ['gcc','clang']){
  await runTinydbStage(send,frame,report,'checkpoint8_edited_'+cc,
   `make project PROJECT=tinydb-app CC=${cc}`,
   240000,{project:'tinydb-app',phase:'edited',compiler:cc},file,assertAppJourney);
 }
}
const columnOutput=[
 'column snapshot: masks=5,11,1 ids=30,50,40,60,80,90 sum=525; fresh sum=625',
 'PASS TinyDB checkpoint 9: copied columns, ordered masks, inclusive filter, fresh action and rejection'
];
function assertColumnJourney(lines,expectedPath="scalar"){
 assert.deepEqual(lines.filter(line=>/^(column paths:|column snapshot:|PASS TinyDB checkpoint 9)/.test(line)),["column paths: auto="+expectedPath+" portable=scalar",...columnOutput],'Exact ordered column selection and fresh application output');
}
// This is a separate probe of the actual reference compiler, not a guess
// from the host CPU or a path label returned by the implementation under test.
// In particular, the Browser Linux guest is not necessarily x86-64.
function columnReferenceCommand(cc){
 assert.ok(['gcc','clang'].includes(cc),'Known guest reference compiler');
 // Match the reference language/optimization/define flags. Diagnostic and
 // debug-only flags do not select these target macros and are unnecessary
 // for a preprocessing-only invocation.
 const macros='/tmp/tinydb9-'+cc+'-macros';
 const macroLine=name=>`(if grep -Eq '^#define ${name}([[:space:]]|$)' ${macros}; then echo 'column macro ${name}: defined'; else result=$?; test "$result" -eq 1 && echo 'column macro ${name}: absent'; fi)`;
 return [
  `target=$(${cc} -dumpmachine)`,
  `${cc} -std=c17 -O1 -DDB_COLUMN_REQUIRE_REFERENCE_PATH -dM -E -x c /dev/null >${macros}`,
  `test -s ${macros}`,
  `grep -Eq '^#define __STDC__([[:space:]]|$)' ${macros}`,
  "printf 'column compiler target: %s\\n' \"$target\"",
  macroLine('__x86_64__'),macroLine('__SSE2__'),
  `make project PROJECT=tinydb-column REFERENCE=1 CC=${cc}`
 ].join(' && ');
}
function assertColumnReference(lines){
 const target=lines.filter(line=>line.startsWith('column compiler target:'));
 assert.equal(target.length,1,'Exactly one current compiler target is required');
 assert.match(target[0],/^column compiler target: [a-zA-Z0-9_.-]+$/,'Invalid compiler target evidence');
 let previous=lines.indexOf(target[0]);
 const defined=name=>{
  const prefix='column macro '+name+': ';
  const matching=lines.filter(line=>line.startsWith('column macro '+name+':'));
  assert.equal(matching.length,1,'Exactly one current compiler macro: '+name);
  assert.ok([prefix+'defined',prefix+'absent'].includes(matching[0]),'Invalid compiler macro evidence: '+name);
  const index=lines.indexOf(matching[0]);
  assert.ok(index>previous,'Out-of-order compiler evidence');previous=index;
  return matching[0]===prefix+'defined';
 };
 const x64=defined('__x86_64__'),sse2=defined('__SSE2__');
 assert.ok(lines.findIndex(line=>line.startsWith('column paths:'))>previous,'Compiler evidence must precede reference results');
 assertColumnJourney(lines,x64&&sse2?'sse2':'scalar');
}
function assertColumnStarter(lines){
 assert.ok(lines.some(line=>line.startsWith('FAIL line ')&&line.includes('db_column_snapshot(&app.table,&snapshot)==DB_OK')),'Column starter must fail intended snapshot contract');
}
async function verifyCheckpoint9(send,frame,report,file='test-results/tinydb-checkpoint9-framed-guest.json',role='all'){
 validateRole(role);
 for(const cc of ['gcc','clang']){
  if(role!=='reference')await runTinydbStage(send,frame,report,'checkpoint9_starter_'+cc,
   `(make project PROJECT=tinydb-column CC=${cc} >/tmp/tinydb9-starter.log 2>&1; result=$?; cat /tmp/tinydb9-starter.log; test "$result" -ne 0)`,
   240000,{project:'tinydb-column',phase:'starter',compiler:cc},file,assertColumnStarter);
  if(role!=='learner')await runTinydbStage(send,frame,report,'checkpoint9_reference_'+cc,
   columnReferenceCommand(cc),
   240000,{project:'tinydb-column',phase:'reference',compiler:cc},file,assertColumnReference);
 }
 if(role==='reference')return;
 await runTinydbStage(send,frame,report,'checkpoint9_edit_source',
  "cp native/projects/tinydb/.reference/column-portable.c native/projects/tinydb/column.c && printf '\\n/* column verification edit */\\n' >> native/projects/tinydb/column.c",
  30000,{project:'tinydb-column',phase:'edit-source'},file);
 for(const cc of ['gcc','clang']){
  await runTinydbStage(send,frame,report,'checkpoint9_edited_'+cc,
   `make project PROJECT=tinydb-column CC=${cc}`,
   240000,{project:'tinydb-column',phase:'edited',compiler:cc},file,assertColumnJourney);
 }
}
const analyticsOutput=[
 'analytics range: masks=5,10,1 ids=30,50,60,80,90 count=5 sum=425 min=80 max=90; fresh count=6 sum=513',
 'analytics oracle: 5151 ranges x 2 modes; all counts 0..16; max sum=1600',
 'analytics oracle: all 16 full-batch masks',
 'PASS TinyDB checkpoint 10: composed masks, row oracle, aggregates, fresh action and rejection'
];
function assertAnalyticsJourney(lines){
 assert.deepEqual(lines.filter(line=>/^(analytics range:|analytics oracle:|PASS TinyDB checkpoint 10)/.test(line)),analyticsOutput,'Exact composed analytics outcomes');
}
function assertAnalyticsStarter(lines){
 assert.ok(lines.some(line=>line.startsWith('FAIL line ')&&line.includes('db_column_analytics(snapshot,lo,hi,mode,&actual)==DB_OK')),'Analytics starter must fail intended composed range contract');
}
// The analytics adapter includes column.c rather than listing it as a TU.
 // Bind that actual checkout file as well as the profiled adapter and ordered
 // reference include path. Learner/restore still use the separately edited
 // portable column implementation.
async function analyticsReferenceCommand(cc){
 assert.ok(['gcc','clang'].includes(cc),'Known guest reference compiler');
 const source='native/projects/tinydb/.reference/column.c';
 const digest=createHash('sha256').update(await fs.readFile(source)).digest('hex');
 return `printf '%s  %s\\n' '${digest}' '${source}' | sha256sum -c - && make project PROJECT=tinydb-analytics REFERENCE=1 CC=${cc}`;
}
async function verifyCheckpoint10(send,frame,report,file='test-results/tinydb-checkpoint10-framed-guest.json',role='all'){
 validateRole(role);
 for(const cc of ['gcc','clang']){
  if(role!=='reference')await runTinydbStage(send,frame,report,'checkpoint10_starter_'+cc,
   `(make project PROJECT=tinydb-analytics CC=${cc} >/tmp/tinydb10-starter.log 2>&1; result=$?; cat /tmp/tinydb10-starter.log; test "$result" -ne 0)`,
   240000,{project:'tinydb-analytics',phase:'starter',compiler:cc},file,assertAnalyticsStarter);
  if(role!=='learner')await runTinydbStage(send,frame,report,'checkpoint10_reference_'+cc,
   await analyticsReferenceCommand(cc),
   240000,{project:'tinydb-analytics',phase:'reference',compiler:cc},file,lines=>{
    assert.equal(lines.filter(line=>line==='native/projects/tinydb/.reference/column.c: OK').length,1,'Exact indirect reference column digest required');
    assertAnalyticsJourney(lines);
   });
 }
 if(role==='reference')return;
 await runTinydbStage(send,frame,report,'checkpoint10_edit_source',
  "cp native/projects/tinydb/.reference/analytics.c native/projects/tinydb/analytics.c && printf '\\n/* analytics verification edit */\\n' >> native/projects/tinydb/analytics.c",
  30000,{project:'tinydb-analytics',phase:'edit-source'},file);
 for(const cc of ['gcc','clang']){
  await runTinydbStage(send,frame,report,'checkpoint10_edited_'+cc,
   `make project PROJECT=tinydb-analytics CC=${cc}`,
   240000,{project:'tinydb-analytics',phase:'edited',compiler:cc},file,assertAnalyticsJourney);
 }
}
const operatorsOutput=[
 'operators selection: IDs=30,50,60,80 count=4 estimates=9,1 first candidates=7,5 AUTO=score',
 'operators join: pairs=6 nested comparisons=20 merge runs=4 row-sort=10 pair-sort=12',
 'operators hash: 4 buckets, 5 build rows, 16 candidate probes, 4 exact pairs; collision-only no match',
 'operators oracle: full 256 pairs, all row counts 0..16, owned rows, invalid/failure preservation',
 'PASS TinyDB checkpoint 11: typed selection, both access orders, nested, merge and hash joins'
];
function assertOperatorsJourney(lines){
 assert.deepEqual(lines.filter(line=>/^(operators selection:|operators join:|operators hash:|operators oracle:|PASS TinyDB checkpoint 11)/.test(line)),operatorsOutput,'Exact typed operator outcomes');
}
function assertOperatorsStarter(lines){
 assert.ok(lines.some(line=>line.startsWith('FAIL line ')&&line.includes('db_app_select(app,&spec,&actual).phase==SELECT_DONE')),'Operators starter must fail intended selection contract');
}
// Bind both indirect reference files selected by the profiled operator adapters.
const operatorsReferenceFiles=['native/projects/tinydb/.reference/app.c','native/projects/tinydb/.reference/analytics.c'];
async function operatorsReferenceCommand(cc){
 assert.ok(['gcc','clang'].includes(cc),'Known guest reference compiler');
 const pairs=await Promise.all(operatorsReferenceFiles.map(async source=>`'${createHash('sha256').update(await fs.readFile(source)).digest('hex')}' '${source}'`));
 return `printf '%s  %s\\n' ${pairs.join(' ')} | sha256sum -c - && make project PROJECT=tinydb-operators REFERENCE=1 CC=${cc}`;
}
async function verifyCheckpoint11(send,frame,report,file='test-results/tinydb-checkpoint11-framed-guest.json',role='all'){
 validateRole(role);
 for(const cc of ['gcc','clang']){
  if(role!=='reference')await runTinydbStage(send,frame,report,'checkpoint11_starter_'+cc,
   `(make project PROJECT=tinydb-operators CC=${cc} >/tmp/tinydb11-starter.log 2>&1; result=$?; cat /tmp/tinydb11-starter.log; test "$result" -ne 0)`,
   240000,{project:'tinydb-operators',phase:'starter',compiler:cc},file,assertOperatorsStarter);
  if(role!=='learner')await runTinydbStage(send,frame,report,'checkpoint11_reference_'+cc,
   await operatorsReferenceCommand(cc),
   240000,{project:'tinydb-operators',phase:'reference',compiler:cc},file,lines=>{
    for(const source of operatorsReferenceFiles)assert.equal(lines.filter(line=>line===source+': OK').length,1,'Exact indirect operator reference digest required: '+source);
    assertOperatorsJourney(lines);
   });
 }
 if(role==='reference')return;
 await runTinydbStage(send,frame,report,'checkpoint11_edit_source',
  "cp native/projects/tinydb/.reference/operators.c native/projects/tinydb/operators.c && printf '\\n/* operators verification edit */\\n' >> native/projects/tinydb/operators.c",
  30000,{project:'tinydb-operators',phase:'edit-source'},file);
 for(const cc of ['gcc','clang']){
  await runTinydbStage(send,frame,report,'checkpoint11_edited_'+cc,
   `make project PROJECT=tinydb-operators CC=${cc}`,
   240000,{project:'tinydb-operators',phase:'edited',compiler:cc},file,assertOperatorsJourney);
 }
}
// An adapter includes the selected coordinator C source indirectly, so
// validate its actual checkout bytes before the separate reference compile.
const coordinatorReferenceFile='native/projects/tinydb/.reference/coordinator.c';
async function f3ReferenceCommand(project,cc){
 assert.ok(['tinydb-transaction','tinydb-coordinator','tinydb-versions','tinydb-journal','tinydb-service'].includes(project));
 assert.ok(['gcc','clang'].includes(cc));
 const command=`make project PROJECT=${project} REFERENCE=1 CC=${cc}`;
 const indirect=project==='tinydb-coordinator'?coordinatorReferenceFile:project==='tinydb-journal'?journalReferenceFile:project==='tinydb-service'?serviceReferenceFile:null;
 if(!indirect)return command;
 const digest=createHash('sha256').update(await fs.readFile(indirect)).digest('hex');
 return `printf '%s  %s\\n' '${digest}' '${indirect}' | sha256sum -c - && ${command}`;
}
const transactionOutput=[
 'transaction snapshots: generation0 ids=30,10,50 sum=170; generation1 ids=30,50,42 sum=179',
 'transaction rejection: late duplicate/missing/invalid, empty/oversize and saturated generation preserve state',
 'PASS TinyDB checkpoint 12: staged typed transaction, generation, copied snapshots and prior queries'
];
const coordinatorOutput=[
 'coordinator FIFO: tickets=1,2,3,4 outcomes=OK,DUPLICATE,OK,NOT_FOUND generations=1,1,2,2',
 'coordinator snapshots: old generation=0 sum=170; fresh generation=2 ids=30,50,42 sum=180',
 'coordinator reply ownership: exactly one collector; reuse ticket=2; stale and exhausted rejected',
 'coordinator capacity: completed uncollected replies reserve slots; invalid operation receives DB_INVALID',
 'parallel analytics: cut=4 masks=5,10,1 count=5 sum=425 min=80 max=90 generation=7',
 'parallel oracle: all counts 0..16, both modes, empty shards and checked create/analytics failures',
 'coordinator failures: allocation/init/create/lock cleanup and retry verified',
 'PASS TinyDB checkpoint 13: bounded copied queue, single writer, coherent snapshots and joined analytics'
];
const journalReferenceFile='native/projects/tinydb/.reference/persistence.c';
const serviceReferenceFile='native/projects/tinydb/.reference/service.c';
function assertTransactionJourney(lines){
 assert.deepEqual(lines.filter(line=>/^(transaction snapshots:|transaction rejection:|PASS TinyDB checkpoint 12)/.test(line)),transactionOutput,'Exact transaction and copied snapshot outcomes');
}
function assertCoordinatorJourney(lines){
 assert.deepEqual(lines.filter(line=>/^(coordinator FIFO:|coordinator snapshots:|coordinator reply ownership:|coordinator capacity:|parallel analytics:|parallel oracle:|coordinator failures:|PASS TinyDB checkpoint 13)/.test(line)),coordinatorOutput,'Exact owner, response identity and joined analytics outcomes');
}
function assertTransactionStarter(lines){
 assert.ok(lines.some(line=>line.startsWith('FAIL line ')&&line.includes('db_versioned_init(&initial,&state)==DB_OK')),'Transaction starter must fail intended initialization contract');
}
function assertCoordinatorStarter(lines){
 assert.ok(lines.some(line=>line.startsWith('FAIL line ')&&line.includes('db_coordinator_create(&app,UINTMAX_MAX,&service).code==COORD_OK')),'Coordinator starter must fail intended owner creation contract');
}
async function verifyF3Checkpoint(send,frame,report,number,module,assertStarter,assertJourney,file,role='all'){
 validateRole(role);
 const project='tinydb-'+module,label='checkpoint'+number;
 for(const cc of ['gcc','clang']){
  if(role!=='reference')await runTinydbStage(send,frame,report,label+'_starter_'+cc,
   `(make project PROJECT=${project} CC=${cc} >/tmp/tinydb${number}-starter.log 2>&1; result=$?; cat /tmp/tinydb${number}-starter.log; test "$result" -ne 0)`,
   240000,{project,phase:'starter',compiler:cc},file,assertStarter);
  if(role!=='learner')await runTinydbStage(send,frame,report,label+'_reference_'+cc,
   await f3ReferenceCommand(project,cc),
   240000,{project,phase:'reference',compiler:cc},file,lines=>{
    if(project==='tinydb-coordinator')assert.equal(lines.filter(line=>line===coordinatorReferenceFile+': OK').length,1,'Exact indirect coordinator reference digest required');
    if(project==='tinydb-journal')assert.equal(lines.filter(line=>line===journalReferenceFile+': OK').length,1,'Exact indirect journal reference digest required');
    if(project==='tinydb-service')assert.equal(lines.filter(line=>line===serviceReferenceFile+': OK').length,1,'Exact indirect service reference digest required');
    assertJourney(lines);
   });
 }
 if(role==='reference')return;
 await runTinydbStage(send,frame,report,label+'_edit_source',
  `cp native/projects/tinydb/.reference/${module}.c native/projects/tinydb/${module}.c && printf '\\n/* ${module} verification edit */\\n' >> native/projects/tinydb/${module}.c`,
  30000,{project,phase:'edit-source'},file);
 for(const cc of ['gcc','clang']){
  await runTinydbStage(send,frame,report,label+'_edited_'+cc,
   `make project PROJECT=${project} CC=${cc}`,
   240000,{project,phase:'edited',compiler:cc},file,assertJourney);
 }
}
async function verifyCheckpoint12(send,frame,report,file='test-results/tinydb-checkpoint12-framed-guest.json',role='all'){
 return verifyF3Checkpoint(send,frame,report,12,'transaction',assertTransactionStarter,assertTransactionJourney,file,role);
}
async function verifyCheckpoint13(send,frame,report,file='test-results/tinydb-checkpoint13-framed-guest.json',role='all'){
 return verifyF3Checkpoint(send,frame,report,13,'coordinator',assertCoordinatorStarter,assertCoordinatorJourney,file,role);
}
// Independent early reference oracles. Neither these commands nor the
// later reference helpers edit a learner module or consume another job's data.
const earlyReferenceOracles=Object.freeze([
 ['tinydb',['PASS TinyDB checkpoint 1: copy ownership, validation, insert/find/update/delete, order, capacity, failure invariants and reuse']],
 ['tinydb-query',['PASS TinyDB checkpoint 2: complete syntax, bounded integers/names, failed parse output, real table dispatch and failure invariants']],
 ['tinydb-persistence',['PASS TinyDB checkpoint 3: portable bytes, cumulative query/table, roundtrip, validation and unchanged destination']],
 ['tinydb-pager',['PASS independent page/slot offsets: 27, 5, 121','PASS TinyDB checkpoint 4: packed pages, stable locators, validation and cumulative modules']],
 ['tinydb-index',['PASS independent separators 5,30,45; sorted leaves, literal locators and inclusive ranges','PASS TinyDB checkpoint 5: bounded index, copied rows and inclusive ranges']],
 ['tinydb-planner',['PASS independent estimates 9/8, 9/9, 9/16; ordered keys and outer counts','PASS independent observed point/range calls, no scan or stale calls','PASS TinyDB checkpoint 6: snapshot-bound planning and copied ordered results']]
]);
function assertEarlyReference(project,lines){
 const entry=earlyReferenceOracles.find(([name])=>name===project);
 assert.ok(entry,'Unknown early reference project');
 for(const line of entry[1])assert.equal(lines.filter(actual=>actual===line).length,1,'Missing/duplicate current reference result: '+line);
}
async function verifyTinydbReferences(send,frame,file='test-results/tinydb-reference-framed-guest.json'){
 const report={stages:[],lastCompleted:null};
 for(const [project] of earlyReferenceOracles)for(const cc of ['gcc','clang']){
  await runTinydbStage(send,frame,report,'reference_'+project+'_'+cc,`make project PROJECT=${project} REFERENCE=1 CC=${cc}`,
   ['tinydb','tinydb-query'].includes(project)?180000:240000,{project,phase:'reference',compiler:cc},file,lines=>assertEarlyReference(project,lines));
 }
 await verifyCheckpoint7(send,frame,report,file,'reference');
 await verifyCheckpoint8(send,frame,report,file,'reference');
 await verifyCheckpoint9(send,frame,report,file,'reference');
 await verifyCheckpoint10(send,frame,report,file,'reference');
 await verifyCheckpoint11(send,frame,report,file,'reference');
 await verifyCheckpoint12(send,frame,report,file,'reference');
 await verifyCheckpoint13(send,frame,report,file,'reference');
 await verifyCheckpoint14(send,frame,report,file,'reference');
 await verifyCheckpoint15(send,frame,report,file,'reference');
 await verifyJournalOwner(send,frame,report,file,'reference');
 await verifyCheckpoint16(send,frame,report,file,'reference');
}
const versionsOutput=[
 'versions: pins g0/g1 sums170/179; full g2 sum180; release/reclaim then g3 sum181',
 'PASS TinyDB checkpoint 14: retained full generations, two pins, horizon, stale handles and atomic staging'
];
const journalOutput=[
 'journal bytes: literal 47 TDL1 bytes; replay complete/short/open offsets 4,19,34,44,44,47',
 'checkpoint: actual verified 24-byte candidate; old 47-byte log retained, in-memory reset 4; suffix22 generation3',
 'PASS TinyDB checkpoint 15: actual TDL1 encoding, independent recovery, failed checkpoint preservation and verified base selection'
];
const journalOwnerOutput=[
 'PASS actual F3 drain/join/destroy, owned generation1 handoff, journal generation2 and verified base; no second live owner',
 'PASS same F3 worker/lock journal mode: g0/g1 pins, version/log-full preserve publication, reclaim g3, quiesced verified checkpoint'
];
function assertVersionsJourney(lines){assert.deepEqual(lines.filter(x=>/^(versions:|PASS TinyDB checkpoint 14)/.test(x)),versionsOutput);}
function assertJournalJourney(lines){assert.deepEqual(lines.filter(x=>/^(journal bytes:|checkpoint:|PASS TinyDB checkpoint 15)/.test(x)),journalOutput);}
function assertJournalOwnerJourney(lines){assert.deepEqual(lines.filter(x=>/^(PASS actual F3 drain|PASS same F3 worker)/.test(x)),journalOwnerOutput);}
function assertVersionsStarter(lines){assert.ok(lines.some(x=>x.startsWith('FAIL line ')&&x.includes('db_versions_init(&initial,UINTMAX_MAX,&s).code==VERSION_OK')));}
function assertJournalStarter(lines){assert.ok(lines.some(x=>x.startsWith('FAIL line ')&&x.includes('db_journal_init(&initial,"base.tdb",DB_RECOVERY_LOG_MAX,UINTMAX_MAX,&journal).code==JOURNAL_OK')));}
async function verifyCheckpoint14(send,frame,report,file='test-results/tinydb-checkpoint14-framed-guest.json',role='all'){
 return verifyF3Checkpoint(send,frame,report,14,'versions',assertVersionsStarter,assertVersionsJourney,file,role);
}
async function verifyCheckpoint15(send,frame,report,file='test-results/tinydb-checkpoint15-framed-guest.json',role='all'){
 return verifyF3Checkpoint(send,frame,report,15,'journal',assertJournalStarter,assertJournalJourney,file,role);
}
// No independent new learner module for the optional owner target. It compiles
// the same previously edited coordinator.c in journal mode, plus both new
// edited sources. Keep actual reference and learner targets for each compiler.
async function verifyJournalOwner(send,frame,report,file='test-results/tinydb-journal-owner-framed-guest.json',role='all'){
 validateRole(role);
 for(const cc of ['gcc','clang']){
  if(role!=='learner')await runTinydbStage(send,frame,report,'journal_owner_reference_'+cc,`make project PROJECT=tinydb-journal-owner REFERENCE=1 CC=${cc}`,240000,
   {project:'tinydb-journal-owner',phase:'reference',compiler:cc},file,assertJournalOwnerJourney);
  if(role!=='reference')await runTinydbStage(send,frame,report,'journal_owner_edited_'+cc,`make project PROJECT=tinydb-journal-owner CC=${cc}`,240000,
   {project:'tinydb-journal-owner',phase:'edited',compiler:cc},file,assertJournalOwnerJourney);
 }
}
const serviceOutput=[
 'service codec: all 1..128 lengths and every split, coalesced frames, exact SELECT bytes, status and rejection preservation',
 'service streams: local socketpair + IPv4 loopback, 1-byte I/O/EINTR/EAGAIN, two clients, literal replies, journal replay and verified restart generation=1',
 'service capacity: reserved queue pressure and journal full => BUSY; actual table full => DB_FULL; no mutation on rejection',
 'service failures: zero/partial response EPIPE leaves generation=2 and no complete acknowledgements; invalid length, clean EOF and bounded timeout dispatch nothing',
 'PASS TinyDB checkpoint 16: bounded local stream service, actual journal owner and verified restart'
];
function assertServiceJourney(lines){
 assert.deepEqual(lines.filter(line=>/^(service codec:|service streams:|service capacity:|service failures:|PASS TinyDB checkpoint 16)/.test(line)),serviceOutput,'Exact local service and journal restart outcomes');
}
function assertServiceStarter(lines){
 assert.ok(lines.some(line=>line.startsWith('FAIL line ')&&line.includes('used==cut')),'Service starter must fail intended portable frame contract');
}
async function verifyCheckpoint16(send,frame,report,file='test-results/tinydb-checkpoint16-framed-guest.json',role='all'){
 return verifyF3Checkpoint(send,frame,report,16,'service',assertServiceStarter,assertServiceJourney,file,role);
}
async function verifyRestoredTinydb(send, frame, report, file='test-results/tinydb-restored-framed-guest.json',beforeContracts=null) {
 // Preserve existing per-stage bounds and the full sixteen-module sequence.
 for (const [project, source, edit] of restoredModules) {
  const reference=source==='column.c'?'column-portable.c':source;
  const content=await fs.readFile('native/projects/tinydb/.reference/'+reference,'utf8');
  const digest=createHash('sha256').update(content+'\n/* '+edit+' */\n').digest('hex');
  await runTinydbStage(send,frame,report,'restored_edit_'+project,`printf '%s  %s\\n' '${digest}' 'native/projects/tinydb/${source}' | sha256sum -c -`,30000,{project,phase:'edit'},file);
 }
 if(beforeContracts)await beforeContracts();
 for (const [project] of restoredModules) {
  await runTinydbStage(send,frame,report,'restored_contract_'+project,`make project PROJECT=${project} CC=gcc`,240000,{project,phase:'contract'},file,project==='tinydb-app'?assertAppJourney:project==='tinydb-column'?assertColumnJourney:project==='tinydb-analytics'?assertAnalyticsJourney:project==='tinydb-operators'?assertOperatorsJourney:project==='tinydb-transaction'?assertTransactionJourney:project==='tinydb-coordinator'?assertCoordinatorJourney:project==='tinydb-versions'?assertVersionsJourney:project==='tinydb-journal'?assertJournalJourney:project==='tinydb-service'?assertServiceJourney:undefined);
  if(project==='tinydb-journal')await runTinydbStage(send,frame,report,'restored_contract_tinydb-journal-owner','make project PROJECT=tinydb-journal-owner CC=gcc',240000,{project:'tinydb-journal-owner',phase:'contract'},file,assertJournalOwnerJourney);
 }

}

module.exports={restoredModules,runTinydbStage,verifyCheckpoint7,verifyCheckpoint8,verifyCheckpoint9,verifyCheckpoint10,verifyCheckpoint11,verifyCheckpoint12,verifyCheckpoint13,verifyCheckpoint14,verifyCheckpoint15,verifyJournalOwner,verifyCheckpoint16,verifyTinydbReferences,assertEarlyReference,verifyRestoredTinydb,assertRecoveryReference,assertRecoveryEdited,assertAppJourney,assertAppStarter,assertColumnJourney,assertColumnStarter,assertColumnReference,columnReferenceCommand,assertAnalyticsJourney,assertAnalyticsStarter,assertOperatorsJourney,assertOperatorsStarter,assertTransactionJourney,assertTransactionStarter,assertCoordinatorJourney,assertCoordinatorStarter,assertVersionsJourney,assertJournalJourney,assertJournalOwnerJourney,assertVersionsStarter,assertJournalStarter,assertServiceStarter,assertServiceJourney};
