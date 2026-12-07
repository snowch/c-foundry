// Controlled share/ownership transport tests only; no synthetic successful
// program result. Actual guest qualification remains an independent gate.
const assert=require('node:assert/strict');
(async()=>{
 const {runNativeExchange,runNativeAfterStartup,waitNativeStartup,nativeStartupLimit,nativeResultLimit}=await import('../dist/linux/native-exchange.mjs');
 const enc=new TextEncoder(),dec=new TextDecoder(),id='a'.repeat(32),prefix='foundry-native-example-'+id;
 const request={id,example:'files-bytes-1',file:'main.c',mode:'current',source:'int main(void){return 0;}'};
 const startupStamps=stamp=>({scriptEntry:stamp(1),moduleImports:['json','base64','hashlib','sys','os','selectors','signal','stat','re','shutil','subprocess','tempfile','pathlib'].map((module,i)=>({module,...stamp(i+2)})),importsComplete:stamp(15),started:stamp(16),markerBefore:stamp(17),markerPublished:stamp(18)});
 // Exact post-request capacity policy. Controlled fake-clock transport only:
 // no successful program result is ever invented. Normal result/nonce/startup
 // and cancel/reconciliation budgets remain unchanged.
 const heavy={...request,example:'local-db-service-4',compiler:'gcc',action:'run'};
 for(let i=1;i<=4;i++)for(const mode of ['starter','current'])
  assert.equal(nativeResultLimit({...heavy,example:'local-db-service-'+i,mode,source:mode==='starter'?null:'arbitrary draft',timeout:999999,budgetSeconds:999999}),mode==='starter'?900000:420000);
 for(const changed of [
  {example:'typed-transactions-2'},{example:'snapshot-workers-1'},{example:'service-frames-1'},
  {example:'local-db-service-5'},{example:'local-db-service-4-extra'},{file:'queue.h'},
  {mode:'verify'},{mode:'invalid'},{action:'verify-checkpoint'},{action:null},{compiler:'clang'},{compiler:null}
 ])assert.equal(nativeResultLimit({...heavy,...changed,timeout:999999}),240000);
 async function capacityExchange(req,wrongReceipt=false){
  let now=0,posted=null,cancelledAt=null;const files=new Map(),writes=[],stages=[];
  const stamp=n=>({monotonicNs:String(n),wallNs:String(100+n)});
  const vm={
   async create_file(name,data){
    writes.push(name);
    if(name.endsWith('.probe')){
     const probe=JSON.parse(dec.decode(data));
     const receipt={...probe,kind:'probe-receipt',marker:'4',inode:{device:'1',number:'2'},startup:startupStamps(stamp),ackBefore:stamp(19)};
     if(wrongReceipt)receipt.id='b'.repeat(32);
     files.set(name,enc.encode(JSON.stringify(receipt)));return;
    }
    if(name.endsWith('.request'))posted=now;
    if(name.endsWith('.cancel')){
     cancelledAt=now;
     files.set(prefix+'.result',enc.encode(JSON.stringify({id,status:'cancelled',message:'controlled cancellation acknowledgement'})));
    }
    files.set(name,data);
   },
   async read_file(name){
    if(name==='foundry-native-example-v4.ready')return enc.encode('4');
    if(!files.has(name))throw Error('File not found');
    return files.get(name);
   }
  };
  const task=runNativeExchange({vm,request:req,active:()=>true,progress:x=>stages.push(x),
   limits:{poll:1000,operation:3},now:()=>now,pause:async ms=>{now+=ms;}});
  if(wrongReceipt){
   await assert.rejects(task,/responding/);assert.equal(posted,null);assert.equal(cancelledAt,null);
   assert.ok(!writes.some(name=>name.endsWith('.data')));assert.equal(now,30000);
  }else{
   const result=await task;assert.equal(result.status,'cancelled');
   assert.equal(cancelledAt-posted,nativeResultLimit(req));assert.ok(stages.includes('cancelling'));
   assert.equal(writes.filter(name=>name.endsWith('.request')).length,1);
   if(req.example.startsWith('local-db-service-')){assert.ok(!writes.includes(prefix+'.ack'));assert.ok(writes.includes(prefix+'.abandon'));}
   else assert.ok(writes.includes(prefix+'.ack'));
  }
 }
 await capacityExchange(heavy);
 await capacityExchange({...request,timeout:999999,compiler:'gcc',action:'run'});
 await capacityExchange(heavy,true);
 console.log('PASS exact four heavy GCC mode result windows (900/420s), ordinary240s, unchanged30s wrong ownership, single cancel/no retry');
 // Separate stage-receipt shape negatives, not actual compile/guest output.
 const capacityOracle=require('./native-build-capacity-receipt.cjs');
 const expected=[{id,example:'local-db-service-4',file:'main.c',mode:'current',compiler:'gcc',
  sourceSha256:'1'.repeat(64),manifestSha256:'2'.repeat(64),commandSha256:'3'.repeat(64),
  translationUnits:17,budgetMaxSeconds:360,ackBefore:'99'}];
 const {ackBefore,budgetMaxSeconds,...base}=expected[0];
 const stageStart={...base,budgetSeconds:360,started:{monotonicNs:'100',wallNs:'1000'}};
 const stageFinish={...stageStart,finished:{monotonicNs:'190000000100',wallNs:'1001'},elapsedNs:'190000000000',exit:0,timedOut:false,cancelled:false};
 const stageLines=(a=stageStart,b=stageFinish)=>[capacityOracle.prefix+'start '+JSON.stringify(a),capacityOracle.prefix+'finish '+JSON.stringify(b)];
 assert.equal(capacityOracle.verifyCapacityReceipts(expected,stageLines()).length,1);
 for(const mutate of [
  a=>{a.id='b'.repeat(32);},a=>{a.example='local-db-service-3';},a=>{a.mode='starter';},
  a=>{a.file='queue.h';},a=>{a.compiler='clang';},a=>{a.sourceSha256='4'.repeat(64);},
  a=>{a.manifestSha256='4'.repeat(64);},a=>{a.commandSha256='4'.repeat(64);},
  a=>{a.translationUnits=16;},a=>{a.budgetSeconds=361;},a=>{a.started.monotonicNs='98';},
  a=>{a.started.monotonicNs='0100';},a=>{a.started.wallNs=null;}
 ]){
  const a=structuredClone(stageStart);mutate(a);assert.throws(()=>capacityOracle.verifyCapacityReceipts(expected,stageLines(a)));
 }
 for(const mutate of [
  b=>{b.id='b'.repeat(32);},b=>{b.started.monotonicNs='99';},b=>{b.finished.monotonicNs='98';},
  b=>{b.elapsedNs='1';},b=>{b.elapsedNs='0190000000000';},b=>{b.exit=1;},
  b=>{b.exit=null;b.timedOut=true;},b=>{b.exit=null;b.cancelled=true;},b=>{delete b.cancelled;},
  b=>{b.finished.monotonicNs='362000000101';b.elapsedNs='362000000001';}
 ]){
  const b=structuredClone(stageFinish);mutate(b);assert.throws(()=>capacityOracle.verifyCapacityReceipts(expected,stageLines(undefined,b)));
 }
 for(const lines of [[],stageLines().slice(0,1),stageLines().reverse(),[...stageLines(),...stageLines()]])
  assert.throws(()=>capacityOracle.verifyCapacityReceipts(expected,lines));
 assert.throws(()=>capacityOracle.verifyCapacityReceipts([...expected,...expected],[...stageLines(),...stageLines()]));
 console.log('PASS 28 independent wrong/stale/malformed/late/cancelled/timeout stage receipt shape controls; no guest output simulated');
 // Coherent independent serial-stage mutation: each stage is individually
 // valid, but the next request cannot be acknowledged before the preceding
 // private compiler has finished on this single worker.
 const second={...expected[0],id:'b'.repeat(32),ackBefore:'200000000100'};
 const {ackBefore:secondAck,budgetMaxSeconds:secondMax,...secondBase}=second;
 const secondStart={...secondBase,budgetSeconds:360,started:{monotonicNs:'200000000101',wallNs:'2000'}};
 const secondFinish={...secondStart,finished:{monotonicNs:'200000000200',wallNs:'2001'},elapsedNs:'99',exit:0,timedOut:false,cancelled:false};
 assert.equal(capacityOracle.verifyCapacityReceipts([...expected,second],[...stageLines(),...stageLines(secondStart,secondFinish)]).length,2);
 const overlapping={...second,ackBefore:'101'},overlapStart={...secondStart,started:{monotonicNs:'102',wallNs:'2000'}};
 const overlapFinish={...overlapStart,finished:{monotonicNs:'103',wallNs:'2001'},elapsedNs:'1',exit:0,timedOut:false,cancelled:false};
 assert.equal(capacityOracle.verifyCapacityReceipts([overlapping],stageLines(overlapStart,overlapFinish)).length,1);
 assert.throws(()=>capacityOracle.verifyCapacityReceipts([...expected,overlapping],[...stageLines(),...stageLines(overlapStart,overlapFinish)]));
 const zero={...stageFinish,finished:{monotonicNs:stageStart.started.monotonicNs,wallNs:'1001'},elapsedNs:'0'};
 assert.throws(()=>capacityOracle.verifyCapacityReceipts(expected,stageLines(undefined,zero)));
 for(const change of [{mode:'verify'},{budgetSeconds:270},{translationUnits:16},{commandSha256:'bad'}]){
  const altered={...expected[0],...change};const {ackBefore,...alteredBase}=altered;
  const a={...alteredBase,started:stageStart.started};const b={...stageFinish,...a};
  assert.throws(()=>capacityOracle.verifyCapacityReceipts([altered],stageLines(a,b)));
 }
 const c={id:'local-db-service-4',file:'main.c'},variant={name:'edited'},test=require('../native/examples/tests.json')[c.id][0];
 const owned={kind:'native-readiness',expectedVersion:'4',probeCreated:true,available:true,reason:'matching-worker-receipt-observed',
  id,example:c.id,mode:'current',probeReceipt:{kind:'probe-receipt',id,version:'4',example:c.id,file:c.file,
   mode:'current',action:'run',compiler:'gcc',marker:'4',inode:{device:'21',number:'6'},ackBefore:{monotonicNs:'99',wallNs:'1000'}}};
 const expectOwned=x=>capacityOracle.expectation(x,c,variant,'actual draft shape',test);
 assert.equal(expectOwned(owned).id,id);
 for(const change of [
  {kind:'unknown'},{expectedVersion:'3'},{probeCreated:false},{available:'true'},{reason:'other'},{id:'b'.repeat(32)},{example:'local-db-service-3'},{mode:'starter'}
 ])assert.throws(()=>expectOwned({...owned,...change}));
 for(const change of [
  {kind:'probe-request'},{version:'3'},{marker:'3'},{id:'b'.repeat(32)},{example:'local-db-service-3'},
  {file:'queue.h'},{mode:'starter'},{action:'verify-checkpoint'},{compiler:'clang'},{inode:{device:'21',number:'bad'}},{ackBefore:{monotonicNs:'099',wallNs:'1000'}}
 ])assert.throws(()=>expectOwned({...owned,probeReceipt:{...owned.probeReceipt,...change}}));
 console.log('PASS 25 independent serial chronology/positive-duration/expected metadata/raw ownership negatives; coherent overlapping stages rejected');


 const failures=['unavailable','hung','wrong-version','other-read-error','stale-probe','malformed-probe','probe-write-failed','late-probe','wrong-route','old-startup','wrong-import-order','late-import','wrong-action','wrong-compiler','stale-v3-receipt'];
 const fixture=async(mode)=>{
  let now=0;const writes=[],stages=[],diagnostics=[],files=new Map(),probes=[];
  const stamps=n=>({monotonicNs:String(n),wallNs:String(100+n)});
  const receipt={kind:'probe-receipt',id,version:'4',example:request.example,file:request.file,mode:request.mode,action:'run',compiler:'gcc',marker:'4',inode:{device:'1',number:'2'},
   startup:startupStamps(stamps),ackBefore:stamps(19)};
  const vm={
   async create_file(name,data){
    writes.push(name);
    if(name.endsWith('.probe')){
     const probe=JSON.parse(dec.decode(data));probes.push(probe);
     assert.deepEqual(probe,{kind:'probe-request',id,version:'4',example:request.example,file:request.file,mode:request.mode,action:'run',compiler:'gcc'});
     if(mode==='probe-write-failed')throw Error('controlled probe write failure');
     if(['unavailable','hung','other-read-error'].includes(mode)){files.set(name,data);return;}
     if(mode==='malformed-probe'){files.set(name,enc.encode('partial'));return;}
     const reply={...receipt};
     if(mode==='wrong-version')reply.version='2';
     if(mode==='stale-probe')reply.id='b'.repeat(32);
     if(mode==='wrong-route')reply.example='different';
     if(mode==='wrong-action')reply.action='verify-checkpoint';
     if(mode==='wrong-compiler')reply.compiler='clang';
     if(mode==='stale-v3-receipt'){reply.version='3';reply.marker='3';}
     if(mode==='old-startup')delete reply.startup.scriptEntry;
     if(mode==='wrong-import-order')reply.startup.moduleImports[1].module='json';
     if(mode==='late-import')reply.startup.moduleImports[5].monotonicNs='900';
     files.set(name,enc.encode(JSON.stringify(reply)));return;
    }
    if(mode==='lost-marker'&&name.endsWith('.request'))throw Error('controlled lost marker acknowledgement');
    if(name.endsWith('.request')){
     if(mode==='oversized')files.set(prefix+'.result',new Uint8Array(2*1024*1024+1));
     if(mode==='malformed')files.set(prefix+'.result',enc.encode('not JSON'));
     if(mode==='mismatch')files.set(prefix+'.result',enc.encode(JSON.stringify({id:'b'.repeat(32),status:'failed',message:'wrong request'})));
    }
    if(['cancel-confirmed','probe-only-ready'].includes(mode)&&name.endsWith('.cancel')){
     files.set(prefix+'.result',enc.encode(JSON.stringify({id,status:'cancelled',message:'controlled cancellation acknowledgement'})));
    }
    files.set(name,data);
   },
   async read_file(name){
    if(name==='foundry-native-example-v4.ready'){
     if(['unavailable','probe-only-ready'].includes(mode))throw Error('File not found');
     if(mode==='hung')return new Promise(()=>{});
     if(mode==='wrong-version')return enc.encode('2');
     if(mode==='other-read-error')throw Error('controlled exchange read failed');
     return enc.encode('4');
    }
    if(name.endsWith('.probe')&&mode==='late-probe')now=8;
    if(!files.has(name))throw Error('not yet published');
    return files.get(name);
   }
  };
  const task=runNativeExchange({vm,request,active:()=>true,aborted:()=>mode==='parent-abandon'&&now>=4,progress:x=>stages.push(x),diagnostic:x=>diagnostics.push(x),
    limits:{ready:8,result:12,reconcile:8,poll:2,operation:3},now:()=>now,pause:async ms=>{now+=ms;}});
  if(['cancel-confirmed','probe-only-ready'].includes(mode)){
   const result=await task;assert.equal(result.status,'cancelled');assert.ok(writes.includes(prefix+'.ack'));
   assert.ok(!writes.includes(prefix+'.abandon'));
  }else{
   const message=mode==='malformed'?/unreadable/:mode==='oversized'?/oversized/:mode==='mismatch'?/mismatched/:mode==='parent-abandon'?/no longer owned/:failures.includes(mode)?/responding/:/did not confirm/;
   await assert.rejects(task,message);
   assert.ok(now<=30,'controlled polling must be bounded');
   if(!failures.includes(mode)){
    assert.ok(writes.includes(prefix+'.cancel'),mode);
    assert.ok(writes.includes(prefix+'.abandon'),mode);
    assert.equal(writes.filter(name=>name===prefix+'.request').length,1,'no request resubmission');
   }else{
    assert.ok(!writes.includes(prefix+'.data'),'unconfirmed worker must not receive source');
    assert.ok(!writes.includes(prefix+'.request'),'unconfirmed worker must not claim a run');
   }
  }
  assert.equal(probes.length,1,'one unique host-owned probe only');
  assert.equal(writes.filter(name=>name===prefix+'.probe').length,1);
  assert.ok(writes.includes(prefix+'.probe-ack'),'bounded cleanup requested');
  assert.equal(diagnostics.length,1);
  const observed=diagnostics[0];assert.equal(observed.id,id);assert.equal(observed.expectedVersion,'4');assert.ok(observed.elapsedMs<=8);
  if(mode==='unavailable'){assert.equal(observed.reason,'marker-not-found');assert.equal(observed.missingReads,observed.attempts);}
  else if(mode==='hung'){assert.equal(observed.reason,'read-operation-timeout');assert.equal(observed.timeoutReads,observed.attempts);}
  else if(mode==='other-read-error'){assert.equal(observed.reason,'worker-receipt-not-confirmed');assert.equal(observed.otherReadErrors,observed.attempts);}
  else if(mode==='probe-write-failed'){assert.equal(observed.reason,'probe-write-failed');assert.equal(observed.probeCreated,false);}
  else if(failures.includes(mode)){assert.equal(observed.reason,'invalid-worker-receipt');assert.equal(observed.available,false);}
  else {
   assert.equal(observed.reason,'matching-worker-receipt-observed');assert.equal(observed.available,true);
   assert.deepEqual(observed.probeReceipt,receipt);
   if(mode==='probe-only-ready')assert.equal(observed.missingReads,1,'direct marker observation remains independent');
  }
  if(['lost-marker','missing','cancel-confirmed','probe-only-ready'].includes(mode))assert.ok(stages.includes('cancelling'));
  if(mode==='lost-marker')assert.ok(stages.includes('waiting'));
 };
 for(const mode of ['missing','lost-marker','malformed','oversized','mismatch','parent-abandon','cancel-confirmed','probe-only-ready',...failures])await fixture(mode);
 console.log('PASS controlled v4 exact ownership handshake, stale/wrong route/version, malformed/late/missing/hung/cleanup and existing transport cancellation; no successful execution simulated');
 // Reproduce the actual failed final readiness interval: final ordinary
 // poll at 29,496ms, worker writes exact nonce at 29,793ms, deadline 30,000.
 // Fake time and transport events ONLY; no successful program output.
 async function eventFixture(mode){
  let now=0,observer=null,released=0,subscribed=0,staleObserver=null;
  const writes=[],diagnostics=[],reads=[],events=[],files=new Map();
  const stamps=n=>({monotonicNs:String(n),wallNs:String(100+n)});
  const receipt={kind:'probe-receipt',id,version:'4',example:request.example,file:request.file,mode:request.mode,action:'run',compiler:'gcc',marker:'4',inode:{device:'1',number:'2'},
   startup:startupStamps(stamps),ackBefore:stamps(19)};
  const exact=prefix+'.probe',other='foundry-native-example-'+'b'.repeat(32)+'.probe';
  const emit=(name=exact)=>observer?.(name);
  const publish=(kind='valid',name=exact,signal=true)=>{
   const packet={...receipt};
   if(kind==='stale')packet.id='b'.repeat(32);
   if(kind==='wrong-version')packet.version='2';
   if(kind==='wrong-route')packet.example='other';
   if(kind==='wrong-file')packet.file='queue.h';
   files.set(exact,enc.encode(kind==='malformed'?'partial':JSON.stringify(packet)));
   if(signal)emit(name);
  };
  const schedule=(at,callback)=>events.push({at,callback});
  const pause=async(ms,signal)=>{
   const until=now+ms;
   events.sort((a,b)=>a.at-b.at);
   while(events.length&&events[0].at<=until){
    const item=events.shift();now=Math.max(now,item.at);item.callback();
    if(signal?.aborted)return;
   }
   now=until;
  };
  if(mode==='last-window')schedule(29793,()=>publish());
  if(mode==='no-event-fallback')schedule(1200,()=>publish('valid',exact,false));
  if(mode==='no-event-final-poll')schedule(29793,()=>publish('valid',exact,false));
  if(mode==='stale-event')schedule(29793,()=>publish('stale',other));
  if(mode==='wrong-name')schedule(29793,()=>emit(other));
  if(mode==='malformed')schedule(29793,()=>publish('malformed'));
  if(mode==='wrong-version')schedule(29793,()=>publish('wrong-version'));
  if(mode==='wrong-route')schedule(29793,()=>publish('wrong-route'));
  if(mode==='wrong-file')schedule(29793,()=>publish('wrong-file'));
  if(mode==='deadline')schedule(30000,()=>publish());
  if(mode==='late')schedule(30001,()=>publish());
  if(mode==='late-read')schedule(29990,()=>publish());
  if(mode==='abandon')schedule(29793,()=>publish());
  if(mode==='flood')for(let i=0;i<20;i++)schedule(100+i,()=>emit());
  if(mode==='marker-event')schedule(29793,()=>emit('foundry-native-example-v4.ready'));
  let eventDuringRead=true;
  const vm={
   async create_file(name,data){
    writes.push({name,at:now});
    if(name===exact){
     assert.equal(typeof observer,'function','subscribe before host probe inode creation');
     files.set(name,data);
     now=96;
     if(mode==='during-create')publish();
     if(mode==='probe-write-failure')throw Error('controlled failed host probe write');
     return;
    }
    files.set(name,data);
   },
   async read_file(name){
    if(name==='foundry-native-example-v4.ready')throw Error('File not found');
    if(name===exact){
     reads.push(now);const bytes=files.get(name);
     if(mode==='during-read'&&eventDuringRead){
      // Return the pre-write snapshot after the event was delivered. The
      // generation must force a new immediate read even without a sleeper.
      eventDuringRead=false;publish();return bytes;
     }
     if(mode==='late-read'&&now>=29990)now=30001;
     return bytes;
    }
    throw Error('No controlled result published');
   }
  };
  const task=runNativeExchange({vm,request,active:()=>true,aborted:()=>mode==='abandon'&&now>=29793,
   observeProbeWrites:listener=>{assert.equal(observer,null);observer=staleObserver=listener;subscribed++;return ()=>{assert.equal(observer,listener);observer=null;released++;};},
   progress:()=>{},diagnostic:record=>diagnostics.push(record),now:()=>now,pause,
   // Exact production readiness and poll durations, shortened only to avoid
   // irrelevant waiting for the intentionally absent controlled program result.
   limits:{result:1,reconcile:1}});
  const accepted=['last-window','during-create','during-read','no-event-fallback','no-event-final-poll'].includes(mode);
  await assert.rejects(task,accepted?/did not confirm/:mode==='abandon'?/no longer owned/:/responding/);
  assert.equal(subscribed,1);assert.equal(released,1);assert.equal(observer,null);
  assert.equal(writes.filter(w=>w.name===exact).length,1);
  assert.equal(writes.filter(w=>w.name===prefix+'.request').length,accepted?1:0);
  assert.equal(writes.filter(w=>w.name===prefix+'.data').length,accepted?1:0);
  assert.equal(writes.filter(w=>w.name===prefix+'.probe-ack').length,1);
  if(mode==='abandon'){assert.equal(diagnostics.length,0);console.log('PASS controlled event readiness: abandon (no program success simulated)');return;}
  assert.equal(diagnostics.length,1);
  const d=diagnostics[0];
  assert.equal(d.available,accepted);
  if(accepted){assert.ok(d.hostFinishedAt<30000);assert.deepEqual(d.probeReceipt,receipt);}
  else assert.equal(d.probeReceipt,null);
  // An already disposed callback cannot revive this transfer, even if retained
  // by an external caller; no event can cause another program submission.
  const before=JSON.stringify(d);staleObserver(exact);assert.equal(JSON.stringify(d),before);
  if(mode==='last-window'){
   assert.ok(reads.includes(29496));assert.equal(reads.at(-1),29793);
   assert.equal(d.probeWriteHints,1);assert.equal(d.probeWakeReads,1);assert.equal(d.probeWakeWaits,1);
  }
  if(mode==='during-create'){assert.deepEqual(reads,[96]);assert.equal(d.probeWakeReads,1);assert.equal(d.probeWakeWaits,0);}
  if(mode==='during-read'){assert.deepEqual(reads,[96,96]);assert.equal(d.probeWakeReads,1);assert.equal(d.probeWakeWaits,0);}
  if(mode==='no-event-final-poll'){assert.equal(reads.at(-1),29975);assert.equal(d.probeWriteHints,0);}
  if(['no-event-fallback','no-event-final-poll','wrong-name','stale-event','marker-event','deadline','late','no-event'].includes(mode))assert.equal(d.probeWriteHints,0,mode);
  if(mode==='late-read'){assert.ok(d.hostFinishedAt>30000);assert.equal(d.probeWriteHints,1);}
  if(mode==='flood'){assert.equal(d.probeWriteHints,8);assert.ok(d.attempts<=59);assert.ok(d.probeWakeReads<=8);}
  console.log('PASS controlled event readiness: '+mode+' (no program success simulated)');
 }
 for(const mode of ['last-window','during-create','during-read','no-event-fallback','no-event-final-poll','stale-event','wrong-name','marker-event','malformed','wrong-version','wrong-route','wrong-file','deadline','late','late-read','no-event','flood','probe-write-failure','abandon'])await eventFixture(mode);
 // Also exercise the actual default cancellable timer rather than relying
 // exclusively on the injected fake clock/pause contract.
 {
  let observer=null,replyTimer,disposed=0;const files=new Map(),diagnostics=[];
  const stamp=n=>({monotonicNs:String(n),wallNs:String(100+n)});
  const receipt={kind:'probe-receipt',id,version:'4',example:request.example,file:request.file,mode:request.mode,action:'run',compiler:'gcc',marker:'4',
   inode:{device:'1',number:'2'},startup:startupStamps(stamp),ackBefore:stamp(19)};
  const vm={
   async create_file(name,data){
    files.set(name,data);
    if(name===prefix+'.probe')replyTimer=setTimeout(()=>{files.set(name,enc.encode(JSON.stringify(receipt)));observer?.(name);},100);
    // A controlled cancellation acknowledgement is not a successful program.
    if(name===prefix+'.request')files.set(prefix+'.result',enc.encode(JSON.stringify({id,status:'cancelled',message:'controlled cancellation only'})));
   },
   async read_file(name){if(!files.has(name))throw Error('File not found');return files.get(name);}
  };
  try{
   const result=await runNativeExchange({vm,request,active:()=>true,
    observeProbeWrites:listener=>{observer=listener;return ()=>{observer=null;disposed++;};},
    progress:()=>{},diagnostic:x=>diagnostics.push(x),limits:{ready:1500,poll:1000}});
   assert.equal(result.status,'cancelled');assert.equal(disposed,1);assert.equal(observer,null);
   assert.equal(diagnostics.length,1);assert.equal(diagnostics[0].probeWakeWaits,1);assert.equal(diagnostics[0].probeWakeReads,1);
   assert.ok(diagnostics[0].elapsedMs<1000,'actual default poll timer must wake before its scheduled deadline');
   console.log('PASS controlled default timer interrupted by exact write event (no program success simulated)');
  }finally{clearTimeout(replyTimer);}
 }

 // Separate finite shell-to-worker lifecycle: marker event only wakes the
 // read, no probe or source is created while the worker is initializing.
 assert.equal(nativeStartupLimit,60000);
 for(const mode of ['ready-before-shell','cold-slow','no-event','last-window','wrong-event','empty-then-ready','wrong-version','stale-v3-marker','multi-byte-marker','absent','no-launch','deadline','late-read','session-ended','flood']){
  let now=0,observer=null,disposed=0,marker=null,active=true,reads=0;const events=[];
  const name='foundry-native-example-v4.ready';
  const schedule=(at,callback)=>events.push({at,callback});
  const publish=(value='4',event=name)=>{marker=value;if(event)observer?.(event);};
  if(mode==='ready-before-shell')marker='4';
  if(mode==='cold-slow')schedule(43500,()=>publish());
  if(mode==='no-event')schedule(43500,()=>publish('4',null));
  if(mode==='last-window')schedule(59793,()=>publish());
  if(mode==='wrong-event')schedule(200,()=>observer?.(name+'-other'));
  if(mode==='empty-then-ready'){schedule(200,()=>publish(''));schedule(805,()=>publish());}
  if(mode==='wrong-version')schedule(200,()=>publish('2'));
  if(mode==='stale-v3-marker')schedule(200,()=>publish('3'));
  if(mode==='multi-byte-marker')schedule(200,()=>publish('44'));
  if(mode==='deadline')schedule(60000,()=>publish());
  if(mode==='session-ended')schedule(200,()=>{active=false;});
  if(mode==='flood')schedule(200,()=>{for(let i=0;i<100;i++)observer?.(name);});
  const pause=async(ms,signal)=>{
   const until=now+ms;events.sort((a,b)=>a.at-b.at);
   while(events.length&&events[0].at<=until){const event=events.shift();now=event.at;event.callback();if(signal?.aborted)return;}
   now=until;
  };
  const vm={async read_file(file){
    assert.equal(file,name);reads++;
    if(mode==='late-read'){now=60000;return enc.encode('4');}
    if(marker===null)throw Error('File not found');
    return enc.encode(marker);
  },async create_file(){assert.fail('worker startup must not write any probe or source');}};
  const result=await waitNativeStartup({vm,launched:mode!=='no-launch',active:()=>active,now:()=>now,pause,observeMarkerWrites:listener=>{observer=listener;return ()=>{observer=null;disposed++;};}});
  const good=['ready-before-shell','cold-slow','no-event','last-window','empty-then-ready'].includes(mode);
  assert.equal(result.available,good,mode);
  assert.equal(observer,null);assert.equal(disposed,mode==='no-launch'?0:1);
  assert.equal(reads,result.attempts);assert.ok(result.elapsedMs<=60000);
  assert.ok(result.markerWriteHints<=8&&result.markerWakeReads<=result.markerWriteHints&&result.markerWakeWaits<=result.markerWriteHints);
  if(mode==='cold-slow')assert.equal(result.elapsedMs,43500);
  if(mode==='last-window')assert.equal(result.elapsedMs,59793);
  if(mode==='no-event')assert.equal(result.markerWriteHints,0);
  if(['wrong-version','stale-v3-marker','multi-byte-marker'].includes(mode))assert.equal(result.reason,'unexpected-marker-value');
  if(mode==='no-launch'){assert.equal(result.reason,'no-worker-launch');assert.equal(reads,0);}
  if(mode==='wrong-event')assert.equal(result.markerWriteHints,0);
  if(mode==='session-ended')assert.equal(result.reason,'session-ended');
  if(mode==='flood')assert.equal(result.markerWriteHints,8);
  if(mode==='deadline'||mode==='late-read'||mode==='absent')assert.equal(result.reason,'startup-timeout');
  if(!good){
   const startup=Promise.resolve(result);
   for(let i=0;i<2;i++)await assert.rejects(runNativeAfterStartup({startup,vm,request,active:()=>active,beforeProbe:()=>assert.fail('failed startup must not begin a nonce'),progress:()=>{}}), /did not initialize|no longer owned/);
   assert.equal(reads,result.attempts,'terminal reuse cannot restart failed lifecycle');
  }
 }
 // Use the actual production gate with a 43.5s initialization observation,
 // then a wholly separate 30s nonce deadline. Marker alone is not enough.
 {
  let now=0,observer=null,marker=null,attempts=0;const writes=[],diagnostics=[],files=new Map();
  const vm={async read_file(name){if(name==='foundry-native-example-v4.ready'){
    if(marker===null)throw Error('File not found');return enc.encode(marker);
   }return files.get(name);},async create_file(name,buffer){writes.push({name,at:now});files.set(name,buffer);}};
  const pause=async(ms,signal)=>{const until=now+ms;if(now<43500&&until>=43500){now=43500;marker='4';observer?.('foundry-native-example-v4.ready');if(signal?.aborted)return;}now=until;};
  const startup=waitNativeStartup({vm,launched:true,active:()=>true,observeMarkerWrites:f=>{observer=f;return ()=>observer=null;},now:()=>now,pause});
  await assert.rejects(runNativeAfterStartup({startup,vm,request,active:()=>true,beforeProbe:()=>attempts++,progress:()=>{},diagnostic:x=>diagnostics.push(x),now:()=>now,pause}),/responding/);
  assert.equal(attempts,1);assert.equal(writes[0].name,prefix+'.probe');assert.equal(writes[0].at,43500);
  assert.equal(writes.filter(x=>x.name===prefix+'.probe').length,1);
  assert.ok(writes.every(x=>x.name.endsWith('.probe')||x.name.endsWith('.probe-ack')));
  assert.equal(diagnostics[0].hostStartedAt,43500);assert.equal(diagnostics[0].elapsedMs,30000);
 }

 console.log('PASS 15 separate worker-startup controls: actual-time boundary, cold 43.5s, marker read/write, absent/wrong worker, empty marker, events/deadline/flood and session ended; no probe or source written');


 // Scoped user cancellation: before source submission, after publication
 // with an actual controlled worker cancellation receipt, and lost receipt.
 for(const mode of ['before-probe','during-data','during-run','lost-cancel']){
  const heavy={...request,example:'local-db-service-1',mode:'current',file:'main.c',source:'int main(void){return 0;}'};
  let clock=0,cancelled=mode==='before-probe';const files=new Map(),writes=[],progresses=[];
  const stamp=n=>({monotonicNs:String(n),wallNs:String(100+n)});
  const receipt={kind:'probe-receipt',id,version:'4',example:heavy.example,file:heavy.file,mode:heavy.mode,action:'run',compiler:'gcc',marker:'4',inode:{device:'1',number:'2'},startup:startupStamps(stamp),ackBefore:stamp(19)};
  const vm={async create_file(name,data){
    writes.push(name);files.set(name,data);
    if(name===prefix+'.probe')files.set(name,enc.encode(JSON.stringify(receipt)));
    if(mode==='during-data'&&name===prefix+'.data')cancelled=true;
    if(['during-run','lost-cancel'].includes(mode)&&name===prefix+'.request')cancelled=true;
    if(mode==='during-run'&&name===prefix+'.cancel')files.set(prefix+'.result',enc.encode(JSON.stringify({id,status:'cancelled',message:'controlled cancellation acknowledgement only'})));
   },async read_file(name){if(name==='foundry-native-example-v4.ready')return enc.encode('4');if(!files.has(name))throw Error('File not found');return files.get(name);}};
  const execution=runNativeExchange({vm,request:heavy,active:()=>true,cancelled:()=>cancelled,progress:x=>progresses.push(x),now:()=>clock,pause:async ms=>{clock+=ms;},limits:{ready:100,result:100,reconcile:100,poll:10}});
  if(mode==='during-run'){const r=await execution;assert.equal(r.status,'cancelled');assert.ok(writes.includes(prefix+'.cancel'));assert.ok(!writes.includes(prefix+'.ack'));assert.ok(writes.includes(prefix+'.abandon'));}
  else await assert.rejects(execution,mode==='lost-cancel'?/Cancellation was requested/:/cancelled before source submission/);
  if(mode==='before-probe')assert.deepEqual(writes,[]);
  if(mode==='during-data'){assert.ok(writes.includes(prefix+'.data')&&writes.includes(prefix+'.abandon'));assert.ok(!writes.includes(prefix+'.request'));}
  if(mode==='lost-cancel'){assert.ok(writes.includes(prefix+'.cancel')&&writes.includes(prefix+'.abandon'));assert.ok(clock<=100);}
  if(['during-run','lost-cancel'].includes(mode))assert.ok(progresses.includes('user-cancelling'));
 }
 console.log('PASS scoped controlled user cancellation before/after source publication and bounded lost acknowledgement; no successful program simulated');

 // Actual acceptance/cancel boundary transport controls. These are
 // controlled terminal packets only, never actual program success evidence.
 for(const mode of ['cancel-during-result-read','failed-cancel-write','cancel-during-decision','missing-decision','late-decision','observe-only','accept','cancel-after-parent-accept-during-ack','lost-ack-after-parent-accept']){
  const heavy={...request,example:'local-db-service-1',mode:'current',file:'main.c',source:'int main(void){return 0;}'};
  let clock=0,cancelled=false,parentAccepted=false;const files=new Map(),writes=[],events=[];
  const stamp=n=>({monotonicNs:String(n),wallNs:String(100+n)});
  const receipt={kind:'probe-receipt',id,version:'4',example:heavy.example,file:heavy.file,mode:heavy.mode,action:'run',compiler:'gcc',marker:'4',inode:{device:'1',number:'2'},startup:startupStamps(stamp),ackBefore:stamp(19)};
  const raw={exit:0,timedOut:false,cancelled:false,stdoutTruncated:false,stderrTruncated:false,stdout:'controlled late terminal capture; not guest evidence',stderr:''};
  const late={id,status:'ran',example:heavy.example,build:{...raw,stdout:''},run:raw};
  const vm={async create_file(name,data){
    writes.push(name);files.set(name,data);
    if(name===prefix+'.probe')files.set(name,enc.encode(JSON.stringify(receipt)));
    if(name===prefix+'.request'){
     files.set(prefix+'.result',enc.encode(JSON.stringify(late)));
     if(mode==='failed-cancel-write')cancelled=true;
    }
    if(name===prefix+'.cancel'&&mode==='failed-cancel-write')throw Error('controlled cancel write failure');
    if(name===prefix+'.ack'){
     assert.equal(parentAccepted,true,'positive ACK before parent accepted');
     if(mode==='cancel-after-parent-accept-during-ack')cancelled=true; // impossible via live parent; safe abandon if transport loses ownership
     if(mode==='lost-ack-after-parent-accept')throw Error('controlled acknowledgement write failure');
    }
   },async read_file(name){
     if(name==='foundry-native-example-v4.ready')return enc.encode('4');
     if(!files.has(name))throw Error('File not found');
     if(name===prefix+'.result'&&mode==='cancel-during-result-read')cancelled=true;
     return files.get(name);
   }};
  const decide=mode==='missing-decision'?null:async result=>{
    events.push('candidate');assert.deepEqual(result,late);
    if(mode==='cancel-during-decision'){cancelled=true;return 'accept';}
    if(mode==='late-decision'){clock=100;return 'accept';}
    if(mode==='observe-only')return 'observe';
    parentAccepted=true;return 'accept';
  };
  const result=await runNativeExchange({vm,request:heavy,active:()=>true,cancelled:()=>cancelled,decideResult:decide,progress:()=>{},now:()=>clock,pause:async ms=>{clock+=ms;},limits:{ready:100,result:100,reconcile:100,poll:10}});
  if(['cancel-during-result-read','failed-cancel-write','cancel-during-decision','missing-decision','late-decision','cancel-after-parent-accept-during-ack'].includes(mode)){
   assert.equal(result.status,'failed');assert.equal(result.run.stdout,raw.stdout);assert.equal(Object.hasOwn(result,'example'),false);
   assert.ok(writes.includes(prefix+'.abandon'));
  }else assert.deepEqual(result,late);
  if(['accept','cancel-after-parent-accept-during-ack','lost-ack-after-parent-accept'].includes(mode)){
   assert.equal(writes.filter(x=>x===prefix+'.ack').length,1);assert.deepEqual(events,['candidate']);
   assert.equal(writes.includes(prefix+'.abandon'),mode!=='accept');
  }else{assert.ok(!writes.includes(prefix+'.ack'));assert.ok(writes.includes(prefix+'.abandon'));}
 }
 console.log('PASS parent-owned companion acceptance/cancel races: awaited result, failed cancel, awaited decision, missing/observe-only decision, late/lost ACK; controlled packets only');

})().catch(e=>{console.error(e);process.exitCode=1});
