const assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {captureStage,framedCommand}=require('./cache-geometry-guest-evidence.cjs');
const {restoredModules,runTinydbStage,assertRecoveryReference,assertRecoveryEdited,assertAppJourney,assertAppStarter,assertColumnJourney,assertColumnStarter,assertColumnReference,columnReferenceCommand,assertEarlyReference,verifyTinydbReferences,verifyCheckpoint7,verifyCheckpoint8,verifyCheckpoint9,verifyCheckpoint10,verifyCheckpoint11,verifyCheckpoint12,verifyCheckpoint13}=require('./tinydb-guest-evidence.cjs');
assert.deepEqual(restoredModules.map(row=>row[0]),['tinydb','tinydb-query','tinydb-persistence','tinydb-pager','tinydb-index','tinydb-planner','tinydb-recovery','tinydb-app','tinydb-column','tinydb-analytics','tinydb-operators','tinydb-transaction','tinydb-coordinator']);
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
console.log('PASS checkpoint-7 and all thirteen restore stage frame/contract controls');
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
assert.throws(()=>assertTransactionJourney(transactionLines.map(s=>s.replace('sum=179','sum=178'))));
assert.throws(()=>assertCoordinatorJourney(ownerLines.slice(1)));assert.throws(()=>assertCoordinatorJourney(ownerLines.map(s=>s.replace('generations=1,1,2,2','generations=1,2,3,4'))));
assertTransactionStarter(['FAIL line 32: db_versioned_init(&initial,&state)==DB_OK']);
assertCoordinatorStarter(['FAIL line 64: db_coordinator_create(&app,UINTMAX_MAX,&service).code==COORD_OK']);
assert.throws(()=>assertTransactionStarter(['Build failed.']));assert.throws(()=>assertCoordinatorStarter(['Build failed.']));
console.log('PASS exact transaction and coordinator frame controls, not completion labels alone');

// F3 owns exact disjoint variants; same learner guest retains the earlier
// edits, rather than populating reference files or using a prior result.
(async()=>{
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'foundry-f3-role-'));
 try{
  for(const [project,run,starter,lines] of [
   ['tinydb-transaction',verifyCheckpoint12,'FAIL line 32: db_versioned_init(&initial,&state)==DB_OK',transactionLines],
   ['tinydb-coordinator',verifyCheckpoint13,'FAIL line 64: db_coordinator_create(&app,UINTMAX_MAX,&service).code==COORD_OK',ownerLines]
  ])for(const role of ['all','learner','reference']){
   const file=path.join(tmp,project+'-'+role+'.json'),report={stages:[],lastCompleted:null};
   const wanted=[];
   for(const cc of ['gcc','clang']){
    if(role!=='reference')wanted.push({phase:'starter',cc,lines:[starter]});
    if(role!=='learner')wanted.push({phase:'reference',cc,lines:[...(project==='tinydb-coordinator'?['native/projects/tinydb/.reference/coordinator.c: OK']:[]),...lines]});
   }
   if(role!=='reference')wanted.push({phase:'edit-source',lines:[]},...['gcc','clang'].map(cc=>({phase:'edited',cc,lines})));
   let raw='',index=0,command;
   const fake={
    async waitForFunction(fn,markers){
     const want=wanted[index++];
     assert.ok(want,'Unexpected F3 command');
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
   assert.deepEqual(report.stages.map(s=>[s.phase,s.compiler,s.timeout]),wanted.map(w=>[w.phase,w.cc,w.phase==='edit-source'?30000:240000]));
  }
  const noDigest={
   async waitForFunction(fn,markers){
    const raw=[markers.begin,...ownerLines,markers.end+'0',''].join('\r\n');
    return {jsonValue:async()=>fn({...markers,transcript:raw}),dispose:async()=>{}};
   },
   async evaluate(){return '';}
  };
  await assert.rejects(verifyCheckpoint13(async()=>{},noDigest,{stages:[]},path.join(tmp,'missing-digest.json'),'reference'),/Exact indirect coordinator reference digest required/);
  console.log('PASS checkpoints 12 and 13 exact all/learner/reference order, historic waits and missing adapter source digest rejection');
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
  const expected=[...earlyRefs,['tinydb-recovery',[pass]],['tinydb-app',appLines],['tinydb-column',i586],['tinydb-analytics',['native/projects/tinydb/.reference/column.c: OK',...analyticsLines]],['tinydb-operators',['native/projects/tinydb/.reference/app.c: OK','native/projects/tinydb/.reference/analytics.c: OK',...operatorLines]],['tinydb-transaction',transactionLines],['tinydb-coordinator',['native/projects/tinydb/.reference/coordinator.c: OK',...ownerLines]]]
   .flatMap(([project,lines])=>['gcc','clang'].map(cc=>({project,cc,lines})));
  const analyticsColumnDigest=require('node:crypto').createHash('sha256').update(await fs.readFile('native/projects/tinydb/.reference/column.c')).digest('hex');
  const operatorDigests=await Promise.all(['app','analytics'].map(async name=>require('node:crypto').createHash('sha256').update(await fs.readFile('native/projects/tinydb/.reference/'+name+'.c')).digest('hex')));
  const coordinatorDigest=require('node:crypto').createHash('sha256').update(await fs.readFile('native/projects/tinydb/.reference/coordinator.c')).digest('hex');
  const commands=[];let raw='',index=0;
  const fake={
   async waitForFunction(fn,markers){
    const want=expected[index++];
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
    raw=[markers.begin,...want.lines,markers.end+'0',''].join('\r\n');
    return {jsonValue:async()=>fn({...markers,transcript:raw}),dispose:async()=>{}};
   },
   async evaluate(){return raw;}
  };
  const file=path.join(tmp,'references.json');
  await verifyTinydbReferences(async(command)=>commands.push(command),fake,file);
  const report=JSON.parse(await fs.readFile(file,'utf8'));
  assert.equal(commands.length,26);assert.equal(index,26);
  assert.deepEqual(report.stages.map(s=>[s.project,s.compiler,s.phase,s.exitCode]),expected.map(w=>[w.project,w.cc,'reference',0]));
  assert.deepEqual(report.stages.map(s=>s.timeout),[180000,180000,180000,180000,...Array(22).fill(240000)],'Preserve each historical checkpoint reference wait cap');
  for(const checkpoint of [verifyCheckpoint7,verifyCheckpoint8,verifyCheckpoint9,verifyCheckpoint10,verifyCheckpoint11,verifyCheckpoint12,verifyCheckpoint13]){
   await assert.rejects(checkpoint(async()=>{throw Error('must not send');},fake,{stages:[]},file,'typo'),/Unknown TinyDB role/);
  }
  console.log('PASS exact independent 26 reference commands with both compilers, no learner mutation, current framed oracles and unknown role rejection');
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
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
})().catch(error=>{console.error(error);process.exitCode=1});
