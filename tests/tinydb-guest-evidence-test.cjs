const assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {captureStage,framedCommand}=require('./cache-geometry-guest-evidence.cjs');
const {restoredModules,runTinydbStage,assertRecoveryReference,assertRecoveryEdited,assertAppJourney,assertAppStarter,assertColumnJourney,assertColumnStarter,assertColumnReference,columnReferenceCommand}=require('./tinydb-guest-evidence.cjs');
assert.deepEqual(restoredModules.map(row=>row[0]),['tinydb','tinydb-query','tinydb-persistence','tinydb-pager','tinydb-index','tinydb-planner','tinydb-recovery','tinydb-app','tinydb-column','tinydb-analytics','tinydb-operators','tinydb-transaction','tinydb-coordinator','tinydb-versions','tinydb-journal','tinydb-service']);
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

const {assertAnalyticsJourney,assertAnalyticsStarter,assertOperatorsJourney,assertOperatorsStarter}=require('./tinydb-guest-evidence.cjs');
const analyticsLines=[
 'analytics range: masks=5,10,1 ids=30,50,60,80,90 count=5 sum=425 min=80 max=90; fresh count=6 sum=513',
 'analytics oracle: 5151 ranges x 2 modes; all counts 0..16; max sum=1600',
 'PASS TinyDB checkpoint 10: composed masks, row oracle, aggregates, fresh action and rejection'
];
assertAnalyticsJourney(analyticsLines);
assert.throws(()=>assertAnalyticsJourney(analyticsLines.slice(1)));
assert.throws(()=>assertAnalyticsJourney(analyticsLines.map(s=>s.replace('sum=425','sum=424'))));
assertAnalyticsStarter(['FAIL line 75: db_column_analytics(snapshot,lo,hi,mode,&actual)==DB_OK']);
assert.throws(()=>assertAnalyticsStarter(['Build failed.']));
console.log('PASS exact composed analytics frame and intentional-starter controls');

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
