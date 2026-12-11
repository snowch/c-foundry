const assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {captureStage,framedCommand}=require('./cache-geometry-guest-evidence.cjs');
const {restoredModules,runTinydbStage,assertRecoveryReference,assertRecoveryEdited,assertAppJourney,assertAppStarter,assertColumnJourney,assertColumnStarter,assertColumnReference,columnReferenceCommand,assertEarlyReference,verifyTinydbReferences,verifyCheckpoint7,verifyCheckpoint8,verifyCheckpoint9,verifyCheckpoint10,verifyCheckpoint11,verifyCheckpoint12,verifyCheckpoint13,verifyCheckpoint14,verifyCheckpoint15,verifyCheckpoint16,verifyJournalOwner,verifyRestoredTinydb}=require('./tinydb-guest-evidence.cjs');
assert.deepEqual(restoredModules.map(row=>row[0]),['tinydb','tinydb-query','tinydb-persistence','tinydb-pager','tinydb-index','tinydb-planner','tinydb-recovery','tinydb-app','tinydb-column','tinydb-analytics','tinydb-operators','tinydb-transaction','tinydb-coordinator','tinydb-versions','tinydb-journal','tinydb-service']);
// Independent exact label list: no other historical watchdog may broaden.
const extendedWaitLabels=new Set([
 'checkpoint7_edited','checkpoint11_edited_clang','checkpoint14_starter_clang','checkpoint14_edited_clang','checkpoint15_starter_clang','checkpoint15_edited_clang',
 'checkpoint16_starter_gcc','checkpoint16_edited_gcc',
 'checkpoint13_starter_clang','checkpoint13_edited_clang','checkpoint13_reference_clang','checkpoint13_reference_gcc',
 'journal_owner_edited_clang','journal_owner_reference_clang',
 'checkpoint15_reference_clang','journal_owner_reference_gcc','checkpoint16_reference_gcc',
 'checkpoint11_reference_gcc','checkpoint11_reference_clang'
]);
const serviceClangLabels=new Set(['checkpoint16_starter_clang','checkpoint16_edited_clang','checkpoint16_reference_clang']);
const expectedWait=(label,oldMs)=>serviceClangLabels.has(label)?480000:extendedWaitLabels.has(label)?360000:oldMs;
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
console.log('PASS checkpoint-7 and all sixteen restore stage frame/contract controls');
const appLines=[
 'selected 10/Lin/80; missing SELECT preserved the row',
 'range SCAN: 10/Lin/80, 30/Ada/90; scan=3 index=0 estimates=3/8',
 'range INDEX: 10/Lin/80, 30/Ada/90; scan=0 index=1 estimates=3/8',
 'range SCAN: 10/Lin/80, 30/Ada/90; scan=3 index=0 estimates=3/8',
 'open tail: commits=1 stop=44; 30/Ada/91, 50/Eve/70',
 'PASS TinyDB checkpoint 8: assembled SQL, range, persistence, recovery and transfer journey'
];
assertAppJourney(appLines);
assert.throws(()=>assertAppJourney(appLines.slice(1)),/all independently expected/);
assert.throws(()=>assertAppJourney(appLines.map(line=>line.replace('estimates=3/8','estimates=3/9'))),/all independently expected/);
assert.throws(()=>assertAppStarter([appLines.at(-1)]),/starter must fail/);
console.log('PASS assembled app frame rejects missing or wrong actual named outputs, not just a completion line');
const columnLines=['column paths: auto=scalar portable=scalar','column snapshot: masks=5,11,1 ids=30,50,40,60,80,90 sum=525; fresh sum=625','PASS TinyDB checkpoint 9: copied columns, ordered masks, inclusive filter, fresh action and rejection'];
assertColumnJourney(columnLines);assertColumnJourney(columnLines.map(s=>s.replace('auto=scalar','auto=sse2')),'sse2');assert.throws(()=>assertColumnJourney(columnLines,'sse2'),/Exact ordered/);assert.throws(()=>assertColumnJourney(columnLines.map(s=>s.replace('portable=scalar','portable=sse2'))),/Exact ordered/);assert.throws(()=>assertColumnJourney(columnLines.slice(1)),/Exact ordered/);
assert.throws(()=>assertColumnJourney(columnLines.map(s=>s.replace('sum=525','sum=526'))),/Exact ordered/);
assertColumnStarter(['FAIL line 20: db_column_snapshot(&app.table,&snapshot)==DB_OK']);assert.throws(()=>assertColumnStarter(columnLines),/intended snapshot/);
console.log('PASS column caller frame rejects missing or wrong named outputs and starter failure');
// Independent compiler evidence must be present and match the actual path;
// the hosted i586 reference really returned SCALAR, not x86-64 SSE2.
const referenceFrame=(target,x64,sse2,path)=>[
 'column compiler target: '+target,'column macro __x86_64__: '+x64,'column macro __SSE2__: '+sse2,
 ...columnLines.map(s=>s.replace('auto=scalar','auto='+path))
];
const i586=referenceFrame('i586-alpine-linux-musl','absent','absent','scalar');
const x64=referenceFrame('x86_64-linux-gnu','defined','defined','sse2');
assertColumnReference(i586);assertColumnReference(x64);
assertColumnReference(referenceFrame('i586-alpine-linux-musl','absent','defined','scalar'));
assertColumnReference(referenceFrame('x86_64-linux-gnu','defined','absent','scalar'));
assert.throws(()=>assertColumnReference(i586.map(s=>s.replace('auto=scalar','auto=sse2'))),/Exact ordered/);
assert.throws(()=>assertColumnReference(x64.map(s=>s.replace('auto=sse2','auto=scalar'))),/Exact ordered/);
assert.throws(()=>assertColumnReference(i586.slice(1)),/compiler target/);
assert.throws(()=>assertColumnReference(i586.filter(s=>!s.startsWith('column macro __SSE2__'))),/compiler macro/);
assert.throws(()=>assertColumnReference([...i586,'column macro __SSE2__: defined']),/compiler macro/);
assert.throws(()=>assertColumnReference(i586.map(s=>s.replace('column macro __SSE2__: absent','column macro __SSE2__: unknown'))),/Invalid compiler macro/);
assert.throws(()=>assertColumnReference(i586.map(s=>s.replace('column macro __SSE2__: absent','column macro __SSE2__:xabsent'))),/Invalid compiler macro/);
assert.throws(()=>assertColumnReference([...i586,i586[0]]),/compiler target/);
assert.throws(()=>assertColumnReference(i586.map(s=>s.replace('column compiler target: i586-alpine-linux-musl','column compiler target: '))),/Invalid compiler target/);
assert.throws(()=>assertColumnReference([i586[0],i586[2],i586[1],...i586.slice(3)]),/Out-of-order/);
assert.throws(()=>assertColumnReference([i586[3],...i586.slice(0,3),...i586.slice(4)]),/precede reference/);
assert.throws(()=>columnReferenceCommand('cc'),/Known guest reference compiler/);
for(const cc of ['gcc','clang'])assert.match(columnReferenceCommand(cc),new RegExp(cc+' -dumpmachine.*'+cc+' -std=c17.*-DDB_COLUMN_REQUIRE_REFERENCE_PATH -dM -E.*&& make project PROJECT=tinydb-column REFERENCE=1 CC='+cc));
console.log('PASS current compiler target/macro reference oracle: i586, x86-64, fallback and contradictory/missing/duplicate evidence');


const {assertAnalyticsJourney,assertAnalyticsStarter}=require('./tinydb-guest-evidence.cjs');
const analyticsLines=[
 'analytics range: masks=5,10,1 ids=30,50,60,80,90 count=5 sum=425 min=80 max=90; fresh count=6 sum=513',
 'analytics oracle: 5151 ranges x 2 modes; all counts 0..16; max sum=1600',
 'analytics oracle: all 16 full-batch masks',
 'PASS TinyDB checkpoint 10: composed masks, row oracle, aggregates, fresh action and rejection'
];
assertAnalyticsJourney(analyticsLines);
assert.throws(()=>assertAnalyticsJourney(analyticsLines.slice(1)));
assert.throws(()=>assertAnalyticsJourney(analyticsLines.map(s=>s.replace('sum=425','sum=424'))));
assert.throws(()=>assertAnalyticsJourney(analyticsLines.filter(s=>!s.includes('16 full-batch masks'))));
assertAnalyticsStarter(['FAIL line 75: db_column_analytics(snapshot,lo,hi,mode,&actual)==DB_OK']);
assert.throws(()=>assertAnalyticsStarter(['Build failed.']));
console.log('PASS exact composed analytics frame and intentional-starter controls');

const {assertOperatorsJourney,assertOperatorsStarter}=require('./tinydb-guest-evidence.cjs');
const operatorLines=[
 'operators selection: IDs=30,50,60,80 count=4 estimates=9,1 first candidates=7,5 AUTO=score',
 'operators join: pairs=6 nested comparisons=20 merge runs=4 row-sort=10 pair-sort=12',
 'operators hash: 4 buckets, 5 build rows, 16 candidate probes, 4 exact pairs; collision-only no match',
 'operators oracle: full 256 pairs, all row counts 0..16, owned rows, invalid/failure preservation',
 'PASS TinyDB checkpoint 11: typed selection, both access orders, nested, merge and hash joins'
];
assertOperatorsJourney(operatorLines);
assert.throws(()=>assertOperatorsJourney(operatorLines.slice(1)));
assert.throws(()=>assertOperatorsJourney(operatorLines.map(s=>s.replace('16 candidate probes','15 candidate probes'))));
assertOperatorsStarter(['FAIL line 74: db_app_select(app,&spec,&actual).phase==SELECT_DONE']);
assert.throws(()=>assertOperatorsStarter(['FAIL line 75: wrong check']));
console.log('PASS exact operators frame and intentional-starter controls');

const {assertTransactionJourney,assertTransactionStarter,assertCoordinatorJourney,assertCoordinatorStarter}=require('./tinydb-guest-evidence.cjs');
const transactionLines=[
 'transaction snapshots: generation0 ids=30,10,50 sum=170; generation1 ids=30,50,42 sum=179',
 'transaction rejection: late duplicate/missing/invalid, empty/oversize and saturated generation preserve state',
 'PASS TinyDB checkpoint 12: staged typed transaction, generation, copied snapshots and prior queries'
];
const ownerLines=[
 'coordinator FIFO: tickets=1,2,3,4 outcomes=OK,DUPLICATE,OK,NOT_FOUND generations=1,1,2,2',
 'coordinator snapshots: old generation=0 sum=170; fresh generation=2 ids=30,50,42 sum=180',
 'coordinator reply ownership: exactly one collector; reuse ticket=2; stale and exhausted rejected',
 'coordinator capacity: completed uncollected replies reserve slots; invalid operation receives DB_INVALID',
 'parallel analytics: cut=4 masks=5,10,1 count=5 sum=425 min=80 max=90 generation=7',
 'parallel oracle: all counts 0..16, both modes, empty shards and checked create/analytics failures',
 'coordinator failures: allocation/init/create/lock cleanup and retry verified',
 'PASS TinyDB checkpoint 13: bounded copied queue, single writer, coherent snapshots and joined analytics'
];
assertTransactionJourney(transactionLines);assertCoordinatorJourney(ownerLines);
// The actual prior timeout ended after all named coordinator results, but
// without the complete physical EXIT footer. A semantic PASS is not a stage
// receipt. This controlled fixture exercises the same incomplete shape.
const coordinatorFrame=framedCommand('TINYDB_checkpoint13_reference_gcc','abcdef0123456789abcdef0123456789','true');
const coordinatorTail=[coordinatorFrame.begin,...ownerLines,''].join('\r\n');
assert.equal(captureStage({...coordinatorFrame,transcript:coordinatorTail}),false);
assert.equal(captureStage({...coordinatorFrame,transcript:coordinatorTail+coordinatorFrame.end+'0'}),false);
assert.equal(captureStage({...coordinatorFrame,transcript:coordinatorTail+coordinatorFrame.end+'0\r\n'}).exitCode,0);
assert.throws(()=>assertTransactionJourney(transactionLines.map(s=>s.replace('sum=179','sum=178'))));
assert.throws(()=>assertCoordinatorJourney(ownerLines.slice(1)));assert.throws(()=>assertCoordinatorJourney(ownerLines.map(s=>s.replace('generations=1,1,2,2','generations=1,2,3,4'))));
assertTransactionStarter(['FAIL line 32: db_versioned_init(&initial,&state)==DB_OK']);
assertCoordinatorStarter(['FAIL line 64: db_coordinator_create(&app,UINTMAX_MAX,&service).code==COORD_OK']);
assert.throws(()=>assertTransactionStarter(['Build failed.']));assert.throws(()=>assertCoordinatorStarter(['Build failed.']));
console.log('PASS exact transaction and coordinator frame controls, not completion labels alone');

const {assertVersionsJourney,assertJournalJourney,assertJournalOwnerJourney,assertVersionsStarter,assertJournalStarter}=require('./tinydb-guest-evidence.cjs');
const versionsLines=['versions: pins g0/g1 sums170/179; full g2 sum180; release/reclaim then g3 sum181','PASS TinyDB checkpoint 14: retained full generations, two pins, horizon, stale handles and atomic staging'];
const journalLines=['journal bytes: literal 47 TDL1 bytes; replay complete/short/open offsets 4,19,34,44,44,47','checkpoint: actual verified 24-byte candidate; old 47-byte log retained, in-memory reset 4; suffix22 generation3','PASS TinyDB checkpoint 15: actual TDL1 encoding, independent recovery, failed checkpoint preservation and verified base selection'];
const journalOwnerLines=['PASS actual F3 drain/join/destroy, owned generation1 handoff, journal generation2 and verified base; no second live owner','PASS same F3 worker/lock journal mode: g0/g1 pins, version/log-full preserve publication, reclaim g3, quiesced verified checkpoint'];
for(const [check,lines] of [[assertVersionsJourney,versionsLines],[assertJournalJourney,journalLines],[assertJournalOwnerJourney,journalOwnerLines]]){
 check(lines);assert.throws(()=>check(lines.slice(1)));assert.throws(()=>check(lines.concat(lines[0])));
}
assertVersionsStarter(['FAIL line 32: db_versions_init(&initial,UINTMAX_MAX,&s).code==VERSION_OK']);
assertJournalStarter(['FAIL line 33: db_journal_init(&initial,"base.tdb",DB_RECOVERY_LOG_MAX,UINTMAX_MAX,&journal).code==JOURNAL_OK']);
console.log('PASS exact retained versions, journal replay and same-owner evidence frame controls');

const {assertServiceJourney,assertServiceStarter}=require('./tinydb-guest-evidence.cjs');
const serviceLines=[
 'service codec: all 1..128 lengths and every split, coalesced frames, exact SELECT bytes, status and rejection preservation',
 'service streams: local socketpair + IPv4 loopback, 1-byte I/O/EINTR/EAGAIN, two clients, literal replies, journal replay and verified restart generation=1',
 'service capacity: reserved queue pressure and journal full => BUSY; actual table full => DB_FULL; no mutation on rejection',
 'service failures: zero/partial response EPIPE leaves generation=2 and no complete acknowledgements; invalid length, clean EOF and bounded timeout dispatch nothing',
 'PASS TinyDB checkpoint 16: bounded local stream service, actual journal owner and verified restart'];
assertServiceJourney(serviceLines);assertServiceStarter(['FAIL line 28: used==cut']);
assert.throws(()=>assertServiceStarter(['compiler error']));
for(const line of serviceLines)assert.throws(()=>assertServiceJourney(serviceLines.filter(x=>x!==line)));
assert.throws(()=>assertServiceJourney(serviceLines.map(s=>s.replace('generation=2','generation=0'))));
console.log('PASS exact local service frames, capacity, acknowledgement and journal restart controls');

// F3 owns exact disjoint variants; same learner guest retains the earlier
// edits, rather than populating reference files or using a prior result.
(async()=>{
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'foundry-f3-role-'));
 try{
  for(const [project,run,starter,lines] of [
   ['tinydb-transaction',verifyCheckpoint12,'FAIL line 32: db_versioned_init(&initial,&state)==DB_OK',transactionLines],
   ['tinydb-coordinator',verifyCheckpoint13,'FAIL line 64: db_coordinator_create(&app,UINTMAX_MAX,&service).code==COORD_OK',ownerLines],
   ['tinydb-versions',verifyCheckpoint14,'FAIL line 32: db_versions_init(&initial,UINTMAX_MAX,&s).code==VERSION_OK',versionsLines],
   ['tinydb-journal',verifyCheckpoint15,'FAIL line 33: db_journal_init(&initial,"base.tdb",DB_RECOVERY_LOG_MAX,UINTMAX_MAX,&journal).code==JOURNAL_OK',journalLines],
   ['tinydb-service',verifyCheckpoint16,'FAIL line 28: used==cut',serviceLines]
  ])for(const role of ['all','learner','reference']){
   const file=path.join(tmp,project+'-'+role+'.json'),report={stages:[],lastCompleted:null};
   const wanted=[];
   for(const cc of ['gcc','clang']){
    if(role!=='reference')wanted.push({phase:'starter',cc,lines:[starter]});
    if(role!=='learner')wanted.push({phase:'reference',cc,lines:[...(project==='tinydb-coordinator'?['native/projects/tinydb/.reference/coordinator.c: OK']:project==='tinydb-journal'?['native/projects/tinydb/.reference/persistence.c: OK']:project==='tinydb-service'?['native/projects/tinydb/.reference/service.c: OK']:[]),...lines]});
   }
   if(role!=='reference')wanted.push({phase:'edit-source',lines:[]},...['gcc','clang'].map(cc=>({phase:'edited',cc,lines})));
   let raw='',index=0,command;
   const fake={
    async waitForFunction(fn,markers,options){
     const want=wanted[index++];
     assert.ok(want,'Unexpected F3 command');
     const number={'tinydb-transaction':12,'tinydb-coordinator':13,'tinydb-versions':14,'tinydb-journal':15,'tinydb-service':16}[project];
     const label=want.phase==='edit-source'?'checkpoint'+number+'_edit_source':'checkpoint'+number+'_'+want.phase+'_'+want.cc;
     assert.match(markers.begin,new RegExp('^__FOUNDRY_TINYDB_'+label+'_'));
     assert.equal(options.timeout,expectedWait(label,want.phase==='edit-source'?30000:240000));
     if(want.phase==='edit-source'){
      const module=project.slice(7);
      assert.ok(command.includes('cp native/projects/tinydb/.reference/'+module+'.c native/projects/tinydb/'+module+'.c'));
     }else{
      assert.match(command,new RegExp('make project PROJECT='+project+' '+(want.phase==='reference'?'REFERENCE=1 ':'')+'CC='+want.cc));
      if(want.phase!=='reference')assert.doesNotMatch(command,/REFERENCE=1/);
     }
     raw=[markers.begin,...want.lines,markers.end+'0',''].join('\r\n');
     return {jsonValue:async()=>fn({...markers,transcript:raw}),dispose:async()=>{}};
    },
    async evaluate(){return raw;}
   };
   await run(async cmd=>{command=cmd},fake,report,file,role);
   assert.equal(index,wanted.length);
   assert.deepEqual(report.stages.map(s=>[s.phase,s.compiler,s.timeout]),wanted.map(w=>[w.phase,w.cc,expectedWait('checkpoint'+({'tinydb-transaction':12,'tinydb-coordinator':13,'tinydb-versions':14,'tinydb-journal':15,'tinydb-service':16}[project])+'_'+w.phase+'_'+w.cc,w.phase==='edit-source'?30000:240000)]));
  }
  const noDigest={
   async waitForFunction(fn,markers){
    const raw=[markers.begin,...ownerLines,markers.end+'0',''].join('\r\n');
    return {jsonValue:async()=>fn({...markers,transcript:raw}),dispose:async()=>{}};
   },
   async evaluate(){return '';}
  };
  await assert.rejects(verifyCheckpoint13(async()=>{},noDigest,{stages:[]},path.join(tmp,'missing-digest.json'),'reference'),/Exact indirect coordinator reference digest required/);
  const noJournalDigest={
   async waitForFunction(fn,markers){
    const raw=[markers.begin,...journalLines,markers.end+'0',''].join('\r\n');
    return {jsonValue:async()=>fn({...markers,transcript:raw}),dispose:async()=>{}};
   },
   async evaluate(){return '';}
  };
  await assert.rejects(verifyCheckpoint15(async()=>{},noJournalDigest,{stages:[]},path.join(tmp,'missing-journal-digest.json'),'reference'),/Exact indirect journal reference digest required/);
  const noServiceDigest={
   async waitForFunction(fn,markers){
    const raw=[markers.begin,...serviceLines,markers.end+'0',''].join('\r\n');
    return {jsonValue:async()=>fn({...markers,transcript:raw}),dispose:async()=>{}};
   },
   async evaluate(){return '';}
  };
  await assert.rejects(verifyCheckpoint16(async()=>{},noServiceDigest,{stages:[]},path.join(tmp,'missing-service-digest.json'),'reference'),/Exact indirect service reference digest required/);
  console.log('PASS checkpoints 12–16 exact all/learner/reference order, historic waits and missing adapter source digest rejection');
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
})().catch(error=>{console.error(error);process.exitCode=1});

// Same-owner is an extra actual caller, not an additional editable module.
// Keep precisely two reference and two learner variants in their respective
// roles, and the original interleaved order in the default local journey.
(async()=>{
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'foundry-journal-owner-role-'));
 try{
  for(const role of ['all','learner','reference']){
   const report={stages:[],lastCompleted:null},expected=[];
   for(const cc of ['gcc','clang']){
    if(role!=='learner')expected.push({cc,phase:'reference'});
    if(role!=='reference')expected.push({cc,phase:'edited'});
   }
   let command,raw='',index=0;
   const fake={
    async waitForFunction(fn,markers,options){
     const want=expected[index++];
     assert.ok(want);
     const label='journal_owner_'+want.phase+'_'+want.cc;
     assert.match(markers.begin,new RegExp('^__FOUNDRY_TINYDB_'+label+'_'));
     assert.equal(options.timeout,expectedWait(label,240000));
     assert.match(command,new RegExp('make project PROJECT=tinydb-journal-owner '+(want.phase==='reference'?'REFERENCE=1 ':'')+'CC='+want.cc));
     if(want.phase==='edited')assert.doesNotMatch(command,/REFERENCE=1/);
     assert.doesNotMatch(command,/\bcp |verification edit|export_file/);
     raw=[markers.begin,...journalOwnerLines,markers.end+'0',''].join('\r\n');
     return {jsonValue:async()=>fn({...markers,transcript:raw}),dispose:async()=>{}};
    },
    async evaluate(){return raw;}
   };
   await verifyJournalOwner(async cmd=>{command=cmd},fake,report,path.join(tmp,role+'.json'),role);
   assert.equal(index,expected.length);
   assert.deepEqual(report.stages.map(s=>[s.phase,s.compiler,s.timeout]),expected.map(w=>[w.phase,w.cc,expectedWait('journal_owner_'+w.phase+'_'+w.cc,240000)]));
  }
  console.log('PASS same-owner exact all/learner/reference extra caller ownership and original bounds');
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
})().catch(error=>{console.error(error);process.exitCode=1});

// The restored role must verify every actual edited byte before admitting
// private object reuse, then execute every fresh contract and same-owner.
(async()=>{
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'foundry-restored-f4-role-'));
 try{
  const wanted=[];
  for(const [project,source,edit] of restoredModules){
   const ref=source==='column.c'?'column-portable.c':source;
   const text=await fs.readFile('native/projects/tinydb/.reference/'+ref,'utf8');
   const digest=require('node:crypto').createHash('sha256').update(text+'\n/* '+edit+' */\n').digest('hex');
   wanted.push({project,phase:'edit',source,digest,lines:[]});
  }
  const oracles={'tinydb-app':appLines,'tinydb-column':columnLines,'tinydb-analytics':analyticsLines,'tinydb-operators':operatorLines,'tinydb-transaction':transactionLines,'tinydb-coordinator':ownerLines,'tinydb-versions':versionsLines,'tinydb-journal':journalLines,'tinydb-journal-owner':journalOwnerLines,'tinydb-service':serviceLines};
  for(const [project] of [...restoredModules.slice(0,15),['tinydb-journal-owner'],...restoredModules.slice(15)])wanted.push({project,phase:'contract',lines:oracles[project]||[]});
  let command,raw='',index=0,opened=false;
  const fake={
   async waitForFunction(fn,markers,options){
    const want=wanted[index++];
    assert.ok(want);
    assert.equal(options.timeout,want.phase==='edit'?30000:want.project==='tinydb-service'?360000:240000);
    if(want.phase==='edit'){
     assert.equal(opened,false);
     assert.ok(command.includes(want.digest));
     assert.match(command,/sha256sum -c -/);
     assert.ok(command.includes('native/projects/tinydb/'+want.source));
    }else{
     assert.equal(opened,true);
     assert.match(command,new RegExp('make project PROJECT='+want.project+' CC=gcc'));
     assert.doesNotMatch(command,/REFERENCE=1/);
    }
    raw=[markers.begin,...want.lines,markers.end+'0',''].join('\r\n');
    return {jsonValue:async()=>fn({...markers,transcript:raw}),dispose:async()=>{}};
   },
   async evaluate(){return raw;}
  };
  const report={stages:[],lastCompleted:null};
  await verifyRestoredTinydb(async cmd=>{command=cmd},fake,report,path.join(tmp,'restored.json'),async()=>{assert.equal(index,16);opened=true;});
  assert.equal(index,33);
  assert.deepEqual(report.stages.map(s=>[s.project,s.phase]),wanted.map(w=>[w.project,w.phase]));
  console.log('PASS exact restored 16 source digest stages then 17 genuine contract command stages, same-owner and private scope ordering');
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
})().catch(error=>{console.error(error);process.exitCode=1});

// The early reference stage must consume CURRENT output rather than an
// echoed command, replayed markers, a wrong, missing or duplicate result.
const earlyRefs=[
 ['tinydb',['PASS TinyDB checkpoint 1: copy ownership, validation, insert/find/update/delete, order, capacity, failure invariants and reuse']],
 ['tinydb-query',['PASS TinyDB checkpoint 2: complete syntax, bounded integers/names, failed parse output, real table dispatch and failure invariants']],
 ['tinydb-persistence',['PASS TinyDB checkpoint 3: portable bytes, cumulative query/table, roundtrip, validation and unchanged destination']],
 ['tinydb-pager',['PASS independent page/slot offsets: 27, 5, 121','PASS TinyDB checkpoint 4: packed pages, stable locators, validation and cumulative modules']],
 ['tinydb-index',['PASS independent separators 5,30,45; sorted leaves, literal locators and inclusive ranges','PASS TinyDB checkpoint 5: bounded index, copied rows and inclusive ranges']],
 ['tinydb-planner',['PASS independent estimates 9/8, 9/9, 9/16; ordered keys and outer counts','PASS independent observed point/range calls, no scan or stale calls','PASS TinyDB checkpoint 6: snapshot-bound planning and copied ordered results']]
];
for(const [project,lines] of earlyRefs){
 assertEarlyReference(project,lines);
 assert.throws(()=>assertEarlyReference(project,lines.slice(1)),/Missing\/duplicate/);
 assert.throws(()=>assertEarlyReference(project,[...lines,lines[0]]),/Missing\/duplicate/);
}
assert.throws(()=>assertEarlyReference('unknown',[]),/Unknown early/);

(async()=>{
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'foundry-tinydb-role-'));
 try{
  const expected=[...earlyRefs,['tinydb-recovery',[pass]],['tinydb-app',appLines],['tinydb-column',i586],['tinydb-analytics',['native/projects/tinydb/.reference/column.c: OK',...analyticsLines]],['tinydb-operators',['native/projects/tinydb/.reference/app.c: OK','native/projects/tinydb/.reference/analytics.c: OK',...operatorLines]],['tinydb-transaction',transactionLines],['tinydb-coordinator',['native/projects/tinydb/.reference/coordinator.c: OK',...ownerLines]],['tinydb-versions',versionsLines],['tinydb-journal',['native/projects/tinydb/.reference/persistence.c: OK',...journalLines]],['tinydb-journal-owner',journalOwnerLines],['tinydb-service',['native/projects/tinydb/.reference/service.c: OK',...serviceLines]]]
   .flatMap(([project,lines])=>['gcc','clang'].map(cc=>({project,cc,lines})));
  const analyticsColumnDigest=require('node:crypto').createHash('sha256').update(await fs.readFile('native/projects/tinydb/.reference/column.c')).digest('hex');
  const operatorDigests=await Promise.all(['app','analytics'].map(async name=>require('node:crypto').createHash('sha256').update(await fs.readFile('native/projects/tinydb/.reference/'+name+'.c')).digest('hex')));
  const coordinatorDigest=require('node:crypto').createHash('sha256').update(await fs.readFile('native/projects/tinydb/.reference/coordinator.c')).digest('hex');
  const journalDigest=require('node:crypto').createHash('sha256').update(await fs.readFile('native/projects/tinydb/.reference/persistence.c')).digest('hex');
  const serviceDigest=require('node:crypto').createHash('sha256').update(await fs.readFile('native/projects/tinydb/.reference/service.c')).digest('hex');
  const commands=[];let raw='',index=0;
  const fake={
   async waitForFunction(fn,markers,options){
    const ordinal=index,want=expected[index++];
    const label=markers.begin.match(/^__FOUNDRY_TINYDB_(.+)_[a-f0-9]{32}:BEGIN$/)[1];
    assert.equal(options.timeout,expectedWait(label,ordinal<4?180000:240000));
    const command=commands.at(-1);
    assert.ok(want,'Unexpected extra reference command');
    assert.match(command,new RegExp('make project PROJECT='+want.project+' REFERENCE=1 CC='+want.cc));
    assert.doesNotMatch(command,/\bcp |starter\.log|verification edit|export_file/);
    if(want.project==='tinydb-analytics'){
     assert.ok(command.includes(analyticsColumnDigest));
     assert.match(command,/native\/projects\/tinydb\/\.reference\/column\.c.*sha256sum -c - && make project/);
    }
    if(want.project==='tinydb-operators'){
     for(const digest of operatorDigests)assert.ok(command.includes(digest));
     assert.match(command,/native\/projects\/tinydb\/\.reference\/app\.c.*native\/projects\/tinydb\/\.reference\/analytics\.c.*sha256sum -c - && make project/);
    }
    if(want.project==='tinydb-coordinator'){
     assert.ok(command.includes(coordinatorDigest));
     assert.match(command,/native\/projects\/tinydb\/\.reference\/coordinator\.c.*sha256sum -c - && make project/);
    }
    if(want.project==='tinydb-journal'){
     assert.ok(command.includes(journalDigest));
     assert.match(command,/native\/projects\/tinydb\/\.reference\/persistence\.c.*sha256sum -c - && make project/);
    }
    if(want.project==='tinydb-service'){
     assert.ok(command.includes(serviceDigest));
     assert.match(command,/native\/projects\/tinydb\/\.reference\/service\.c.*sha256sum -c - && make project/);
    }
    raw=[markers.begin,...want.lines,markers.end+'0',''].join('\r\n');
    return {jsonValue:async()=>fn({...markers,transcript:raw}),dispose:async()=>{}};
   },
   async evaluate(){return raw;}
  };
  const file=path.join(tmp,'references.json');
  await verifyTinydbReferences(async(command)=>commands.push(command),fake,file);
  const report=JSON.parse(await fs.readFile(file,'utf8'));
  assert.equal(commands.length,34);assert.equal(index,34);
  assert.deepEqual(report.stages.map(s=>[s.project,s.compiler,s.phase,s.exitCode]),expected.map(w=>[w.project,w.cc,'reference',0]));
  const expectedLabels=[
   ...earlyRefs.flatMap(([project])=>['gcc','clang'].map(cc=>'reference_'+project+'_'+cc)),
   ...[7,8,9,10,11,12,13,14,15].flatMap(n=>['gcc','clang'].map(cc=>'checkpoint'+n+'_reference_'+cc)),
   ...['gcc','clang'].map(cc=>'journal_owner_reference_'+cc),
   ...['gcc','clang'].map(cc=>'checkpoint16_reference_'+cc)
  ];
  // Check all historical caps by explicit observed labels (checkpoint 7 uses
  // the role-neutral label; no broadening from its combined legacy bound).
  expectedLabels[12]='checkpoint7_gcc';expectedLabels[13]='checkpoint7_clang';
  assert.deepEqual(report.stages.map(s=>s.label),expectedLabels);
  assert.deepEqual(report.stages.map(s=>s.timeout),expectedLabels.map((label,i)=>expectedWait(label,i<4?180000:240000)),'Only exact high-risk reference labels gain a finite margin');
  for(const checkpoint of [verifyCheckpoint7,verifyCheckpoint8,verifyCheckpoint9,verifyCheckpoint10,verifyCheckpoint11,verifyCheckpoint12,verifyCheckpoint13,verifyCheckpoint14,verifyCheckpoint15,verifyJournalOwner,verifyCheckpoint16]){
   await assert.rejects(checkpoint(async()=>{throw Error('must not send');},fake,{stages:[]},file,'typo'),/Unknown TinyDB role/);
  }
  console.log('PASS exact independent 34 reference commands with both compilers, no learner mutation, current framed oracles and unknown role rejection');
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
})().catch(error=>{console.error(error);process.exitCode=1});

// The new checkpoint must preserve exact phase ownership in both the
// historical local path and the stateful learner-only required path.
(async()=>{
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'foundry-analytics-role-'));
 try{
  for(const role of ['all','learner','reference']){
   const file=path.join(tmp,role+'.json'),report={stages:[],lastCompleted:null};
   const expected=[];
   for(const cc of ['gcc','clang']){
    if(role!=='reference')expected.push({phase:'starter',cc,lines:['FAIL line 75: db_column_analytics(snapshot,lo,hi,mode,&actual)==DB_OK']});
    if(role!=='learner')expected.push({phase:'reference',cc,lines:['native/projects/tinydb/.reference/column.c: OK',...analyticsLines]});
   }
   if(role!=='reference')expected.push({phase:'edit-source',lines:[]},...['gcc','clang'].map(cc=>({phase:'edited',cc,lines:analyticsLines})));
   let raw='',index=0,command;
   const fake={
    async waitForFunction(fn,markers){
     const want=expected[index++];
     assert.ok(want,'Unexpected analytics command');
     if(want.phase==='edit-source'){
      assert.match(command,/cp native\/projects\/tinydb\/\.reference\/analytics\.c native\/projects\/tinydb\/analytics\.c/);
     }else{
      assert.match(command,new RegExp('make project PROJECT=tinydb-analytics '+(want.phase==='reference'?'REFERENCE=1 ':'')+'CC='+want.cc));
      if(want.phase!=='reference')assert.doesNotMatch(command,/REFERENCE=1/);
     }
     raw=[markers.begin,...want.lines,markers.end+'0',''].join('\r\n');
     return {jsonValue:async()=>fn({...markers,transcript:raw}),dispose:async()=>{}};
    },
    async evaluate(){return raw;}
   };
   await verifyCheckpoint10(async cmd=>{command=cmd},fake,report,file,role);
   assert.equal(index,expected.length);
   assert.deepEqual(report.stages.map(s=>[s.phase,s.compiler]),expected.map(w=>[w.phase,w.cc]));
  }
  // A genuine framed analytics PASS without the indirect reference digest
  // cannot stand in for the exact reference column input.
  const noDigest={
   async waitForFunction(fn,markers){
    const raw=[markers.begin,...analyticsLines,markers.end+'0',''].join('\r\n');
    return {jsonValue:async()=>fn({...markers,transcript:raw}),dispose:async()=>{}};
   },
   async evaluate(){return '';}
  };
  await assert.rejects(verifyCheckpoint10(async()=>{},noDigest,{stages:[]},path.join(tmp,'missing-digest.json'),'reference'),/Exact indirect reference column digest required/);
  console.log('PASS checkpoint 10 exact all/learner/reference order; missing indirect source digest rejected');
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
})().catch(error=>{console.error(error);process.exitCode=1});

// The new checkpoint must preserve exact phase ownership in both the
// historical local path and the stateful learner-only required path.
(async()=>{
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'foundry-operators-role-'));
 try{
  for(const role of ['all','learner','reference']){
   const file=path.join(tmp,role+'.json'),report={stages:[],lastCompleted:null};
   const expected=[];
   for(const cc of ['gcc','clang']){
    if(role!=='reference')expected.push({phase:'starter',cc,lines:['FAIL line 75: db_app_select(app,&spec,&actual).phase==SELECT_DONE']});
    if(role!=='learner')expected.push({phase:'reference',cc,lines:['native/projects/tinydb/.reference/app.c: OK','native/projects/tinydb/.reference/analytics.c: OK',...operatorLines]});
   }
   if(role!=='reference')expected.push({phase:'edit-source',lines:[]},...['gcc','clang'].map(cc=>({phase:'edited',cc,lines:operatorLines})));
   let raw='',index=0,command;
   const fake={
    async waitForFunction(fn,markers){
     const want=expected[index++];
     assert.ok(want,'Unexpected operators command');
     if(want.phase==='edit-source'){
      assert.match(command,/cp native\/projects\/tinydb\/\.reference\/operators\.c native\/projects\/tinydb\/operators\.c/);
     }else{
      assert.match(command,new RegExp('make project PROJECT=tinydb-operators '+(want.phase==='reference'?'REFERENCE=1 ':'')+'CC='+want.cc));
      if(want.phase!=='reference')assert.doesNotMatch(command,/REFERENCE=1/);
     }
     raw=[markers.begin,...want.lines,markers.end+'0',''].join('\r\n');
     return {jsonValue:async()=>fn({...markers,transcript:raw}),dispose:async()=>{}};
    },
    async evaluate(){return raw;}
   };
   await verifyCheckpoint11(async cmd=>{command=cmd},fake,report,file,role);
   assert.equal(index,expected.length);
   assert.deepEqual(report.stages.map(s=>[s.phase,s.compiler]),expected.map(w=>[w.phase,w.cc]));
  }
  // A genuine framed operators PASS without the indirect reference digest
  // cannot stand in for the exact reference source inputs.
  for(const present of ['app','analytics']){const noDigest={
   async waitForFunction(fn,markers){
    const raw=[markers.begin,'native/projects/tinydb/.reference/'+present+'.c: OK',...operatorLines,markers.end+'0',''].join('\r\n');
    return {jsonValue:async()=>fn({...markers,transcript:raw}),dispose:async()=>{}};
   },
   async evaluate(){return '';}
  };
  await assert.rejects(verifyCheckpoint11(async()=>{},noDigest,{stages:[]},path.join(tmp,'missing-digest.json'),'reference'),/Exact indirect operator reference digest required/);}
  console.log('PASS checkpoint 11 exact all/learner/reference order; missing indirect source digest rejected');
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
})().catch(error=>{console.error(error);process.exitCode=1});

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
  // Only the measured restored service contract gains margin, and only with its exact identity and original bound.
  const sent=[];
  for(const [timeout,fields] of [[360000,{project:'tinydb-service',phase:'contract'}],[240000,{project:'tinydb-journal',phase:'contract'}],[240000,{project:'tinydb-service',phase:'contract',compiler:'gcc'}]])
   await assert.rejects(runTinydbStage(async c=>sent.push(c),fake,{stages:[],lastCompleted:null},'restored_contract_tinydb-service','true',timeout,fields,path.join(tmp,'wrong-'+sent.length+'.json')),/restored service contract/);
  assert.equal(sent.length,0);
  let waited;
  const timed={...fake,async waitForFunction(fn,markers,options){waited=options.timeout;return fake.waitForFunction(fn,markers,options);}};
  await assert.rejects(runTinydbStage(async()=>{},timed,{stages:[],lastCompleted:null},'restored_contract_tinydb-service','false',240000,{project:'tinydb-service',phase:'contract'},path.join(tmp,'service.json')),/did not pass/);
  assert.equal(waited,360000);
  console.log('PASS restored service contract wait is 360s only for its exact identity and original 240s bound');
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
})().catch(error=>{console.error(error);process.exitCode=1});


// A widened wait is not a weaker completion test: reject missing/late frames,
// wrong output and nonzero exit under both original and extended watchdogs.
(async()=>{
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'foundry-bounded-frame-margin-'));
 try{
  for(const [label,fields,wantedMs] of [
   ['checkpoint7_edited',{project:'tinydb-recovery',phase:'edited'},360000],
   ['checkpoint7_clang',{project:'tinydb-recovery',phase:'starter',compiler:'clang'},240000],
   ['checkpoint15_starter_clang',{project:'tinydb-journal',phase:'starter',compiler:'clang'},360000],
   ['checkpoint15_edited_clang',{project:'tinydb-journal',phase:'edited',compiler:'clang'},360000],
   ['checkpoint15_starter_gcc',{project:'tinydb-journal',phase:'starter',compiler:'gcc'},240000],
   ['checkpoint15_edited_gcc',{project:'tinydb-journal',phase:'edited',compiler:'gcc'},240000],
   ['checkpoint11_edited_clang',{project:'tinydb-operators',phase:'edited',compiler:'clang'},360000],
   ['checkpoint11_starter_clang',{project:'tinydb-operators',phase:'starter',compiler:'clang'},240000],
   ['checkpoint14_starter_clang',{project:'tinydb-versions',phase:'starter',compiler:'clang'},360000],
   ['checkpoint14_edited_clang',{project:'tinydb-versions',phase:'edited',compiler:'clang'},360000],
   ['checkpoint14_edited_gcc',{project:'tinydb-versions',phase:'edited',compiler:'gcc'},240000],
   ['checkpoint16_starter_gcc',{project:'tinydb-service',phase:'starter',compiler:'gcc'},360000],
   ['checkpoint16_edited_gcc',{project:'tinydb-service',phase:'edited',compiler:'gcc'},360000],
   ['checkpoint16_starter_clang',{project:'tinydb-service',phase:'starter',compiler:'clang'},480000],
   ['checkpoint16_edited_clang',{project:'tinydb-service',phase:'edited',compiler:'clang'},480000],
   ['checkpoint16_reference_clang',{project:'tinydb-service',phase:'reference',compiler:'clang'},480000],
   ['checkpoint16_reference_gcc',{project:'tinydb-service',phase:'reference',compiler:'gcc'},360000],
   ['journal_owner_reference_gcc',{project:'tinydb-journal-owner',phase:'reference',compiler:'gcc'},360000],
   ['checkpoint15_reference_gcc',{project:'tinydb-journal',phase:'reference',compiler:'gcc'},240000],
   ['checkpoint14_reference_clang',{project:'tinydb-versions',phase:'reference',compiler:'clang'},240000],
   ['checkpoint13_edited_clang',{project:'tinydb-coordinator',phase:'edited',compiler:'clang'},360000],
   ['checkpoint13_edited_gcc',{project:'tinydb-coordinator',phase:'edited',compiler:'gcc'},240000],
   ['checkpoint13_reference_gcc',{project:'tinydb-coordinator',phase:'reference',compiler:'gcc'},360000],
   ['checkpoint15_reference_clang',{project:'tinydb-journal',phase:'reference',compiler:'clang'},360000]
  ])for(const variant of ['missing','nonzero','wrong-result','correct']){
   const report={stages:[],lastCompleted:null},file=path.join(tmp,label+'-'+variant+'.json');
   let sends=0,waits=0;
   const fake={
    async waitForFunction(fn,markers,options){
     waits++;assert.equal(options.timeout,wantedMs);
     if(variant==='missing')throw Error('finite frame timeout');
     const line=variant==='wrong-result'?'WRONG':'EXPECTED';
     const raw=[markers.begin,line,markers.end+(variant==='nonzero'?'1':'0'),''].join('\r\n');
     return {jsonValue:async()=>fn({...markers,transcript:raw}),dispose:async()=>{}};
    },
    async evaluate(){return 'current transcript';}
   };
   const actual=runTinydbStage(async()=>{sends++},fake,report,label,'true',240000,fields,file,lines=>assert.deepEqual(lines,['EXPECTED']));
   if(variant==='correct'){await actual;assert.equal(report.lastCompleted.exitCode,0);}
   else{await assert.rejects(actual);assert.equal(report.lastCompleted,null);}
   assert.equal(sends,1);assert.equal(waits,1);
   assert.equal(report.stages[0].timeout,wantedMs);
   const persisted=JSON.parse(await fs.readFile(file,'utf8'));
   assert.deepEqual(persisted,report);
  }
  for(const fields of [{project:'tinydb-coordinator',phase:'edited',compiler:'gcc'},{project:'tinydb-coordinator',phase:'reference',compiler:'clang'},{project:'tinydb-service',phase:'edited',compiler:'clang'}]){
   await assert.rejects(runTinydbStage(async()=>{assert.fail('mismatched identity must not send')},{},{stages:[]},'checkpoint13_edited_clang','true',240000,fields,path.join(tmp,'bad.json')),/extended Clang frame identity/);
  }
  await assert.rejects(runTinydbStage(async()=>{assert.fail('mismatched old cap must not send')},{},{stages:[]},'checkpoint13_edited_clang','true',240001,{project:'tinydb-coordinator',phase:'edited',compiler:'clang'},path.join(tmp,'bad-cap.json')),/original bounded Clang frame timeout/);
  for(const fields of [{project:'tinydb-recovery',phase:'edited',compiler:'clang'},{project:'tinydb-recovery',phase:'starter'},{project:'tinydb-journal',phase:'edited'}]){
   await assert.rejects(runTinydbStage(async()=>{assert.fail('mismatched combined recovery must not send')},{},{stages:[]},'checkpoint7_edited','true',240000,fields,path.join(tmp,'bad-recovery.json')),/combined recovery frame identity/);
  }
  for(const [label,phase] of [['checkpoint15_starter_clang','starter'],['checkpoint15_edited_clang','edited']]){
   for(const fields of [{project:'tinydb-journal',phase,compiler:'gcc'},{project:'tinydb-versions',phase,compiler:'clang'},{project:'tinydb-journal',phase:'reference',compiler:'clang'}]){
    await assert.rejects(runTinydbStage(async()=>{assert.fail('mismatched journal margin must not send')},{},{stages:[]},label,'true',240000,fields,path.join(tmp,'bad-journal.json')),/extended Clang frame identity/);
   }
  }
  await assert.rejects(runTinydbStage(async()=>{assert.fail('wrong combined recovery cap must not send')},{},{stages:[]},'checkpoint7_edited','true',360000,{project:'tinydb-recovery',phase:'edited'},path.join(tmp,'bad-recovery-cap.json')),/original bounded recovery frame timeout/);
  for(const [label,project,phase,compiler] of [
   ['checkpoint11_edited_clang','tinydb-operators','edited','clang'],['checkpoint14_starter_clang','tinydb-versions','starter','clang'],['checkpoint14_edited_clang','tinydb-versions','edited','clang'],
   ['checkpoint16_starter_gcc','tinydb-service','starter','gcc'],['checkpoint16_edited_gcc','tinydb-service','edited','gcc'],['checkpoint16_starter_clang','tinydb-service','starter','clang'],['checkpoint16_edited_clang','tinydb-service','edited','clang']]){
   for(const fields of [{project,phase,compiler:compiler==='gcc'?'clang':'gcc'},{project,phase:'reference',compiler},{project:'tinydb-journal',phase,compiler}]){
    await assert.rejects(runTinydbStage(async()=>{assert.fail('wrong near-cap identity must not send')},{},{stages:[]},label,'true',240000,fields,path.join(tmp,'bad-near-cap.json')),/extended (Clang|GCC) frame identity/);
   }
   await assert.rejects(runTinydbStage(async()=>{assert.fail('wrong near-cap original cap must not send')},{},{stages:[]},label,'true',240001,{project,phase,compiler},path.join(tmp,'bad-near-cap-wait.json')),/original bounded (Clang|GCC) frame timeout/);
  }
  for(const [label,project,compiler] of [['checkpoint13_reference_gcc','tinydb-coordinator','gcc'],['checkpoint15_reference_clang','tinydb-journal','clang'],['journal_owner_reference_gcc','tinydb-journal-owner','gcc'],['checkpoint16_reference_gcc','tinydb-service','gcc'],['checkpoint16_reference_clang','tinydb-service','clang']]){
   for(const fields of [{project,phase:'reference',compiler:compiler==='gcc'?'clang':'gcc'},{project,phase:'starter',compiler},{project:'tinydb-versions',phase:'reference',compiler}]){
    await assert.rejects(runTinydbStage(async()=>{assert.fail('wrong reference identity must not send')},{},{stages:[]},label,'true',240000,fields,path.join(tmp,'bad-reference.json')),/extended (Clang|GCC) frame identity/);
   }
   await assert.rejects(runTinydbStage(async()=>{assert.fail('wrong reference original cap must not send')},{},{stages:[]},label,'true',240001,{project,phase:'reference',compiler},path.join(tmp,'bad-reference-wait.json')),/original bounded (Clang|GCC) frame timeout/);
  }
  console.log('PASS exact named frame margin preserves finite wait, no retries, strict source-role identity, exit, result and failure evidence');
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
})().catch(error=>{console.error(error);process.exitCode=1});
