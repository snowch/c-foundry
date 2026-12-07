/* Finite, request-owned v86 exchange for the isolated native lesson runner. */
const encoder=new TextEncoder(),decoder=new TextDecoder();
const defaults={ready:30000,result:240000,reconcile:15000,operation:5000,poll:600};
// Only the four fixed 17-TU local service routes have a larger result window.
// The guest independently checks the exact immutable manifest digest before
// giving a bounded original or companion plan. This fixed mode-specific host window includes that plan, the unchanged
// 30s program cap and preparation/publication headroom. Neither the draft nor
// a timeout field in the packet can change it; startup and nonce caps do not move.
const heavyResultExamples=new Set(['local-db-service-1','local-db-service-2','local-db-service-3','local-db-service-4']);
export function companionNativeRequest(request){
 return heavyResultExamples.has(request?.example)&&request.file==='main.c'&&
  ['starter','current'].includes(request.mode)&&(request.action===undefined?'run':request.action)==='run'&&
  (request.compiler===undefined?'gcc':request.compiler)==='gcc';
}
export function nativeResultLimit(request){
 return companionNativeRequest(request)?(request.mode==='starter'?900000:420000):defaults.result;
}

// Polling remains the fallback. A request-owned write event can cancel only
// its current readiness sleep; ordinary result/cancellation polling is unchanged.
const sleep=(ms,signal)=>new Promise(resolve=>{
 const done=()=>{clearTimeout(timer);signal?.removeEventListener('abort',done);resolve();};
 const timer=setTimeout(done,ms);
 if(signal?.aborted)done();else signal?.addEventListener('abort',done,{once:true});
});
function bounded(action,delay){
 let timer;
 return Promise.race([
  Promise.resolve().then(action),
  new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Linux file exchange did not respond.')),delay);})
 ]).finally(()=>clearTimeout(timer));
}
// Initial worker startup is a one-time guest lifecycle, not a private
// request retry. The monitor starts when the independent shell is available.
// Its finite window does not extend the later source-free nonce deadline.
export const nativeStartupLimit=60000;
export async function waitNativeStartup({vm,launched,active,observeMarkerWrites=()=>()=>{},limits={},now=Date.now,pause=sleep}){
 const cap={startup:nativeStartupLimit,operation:defaults.operation,poll:defaults.poll,...limits};
 const name='foundry-native-example-v4.ready',hostStartedAt=now(),deadline=hostStartedAt+cap.startup;
 const record={kind:'native-startup',expectedVersion:'4',launched,available:false,reason:launched?'startup-timeout':'no-worker-launch',hostStartedAt,deadline,attempts:0,missingReads:0,readErrors:0,markerWriteHints:0,markerWakeReads:0,markerWakeWaits:0,lastMarker:null,observations:[]};
 const remaining=()=>Math.max(0,deadline-now());
 let wait=null,checkedHint=0,observing=true,finalPollUsed=false;
 const unsubscribe=launched?observeMarkerWrites(written=>{
  if(!observing||written!==name||!active()||remaining()<=0||record.markerWriteHints>=8)return;
  record.markerWriteHints++;
  if(wait&&!wait.signal.aborted){record.markerWakeWaits++;wait.abort();}
 }):()=>{};
 try{
  while(launched&&active()&&remaining()>0){
   const observed={hostAt:now(),marker:'not-read'};
   record.attempts++;
   if(record.markerWriteHints>checkedHint)record.markerWakeReads++;
   checkedHint=record.markerWriteHints;
   try{
    const raw=await bounded(()=>vm.read_file(name),Math.min(cap.operation,remaining()));
    const marker=decoder.decode(raw.subarray(0,32));record.lastMarker=marker;
    if(raw.byteLength===1&&marker==='4'&&remaining()>0&&active()){
     observed.marker='expected';record.available=true;record.reason='worker-marker-observed';
    }else if(raw.byteLength===0){observed.marker='empty';}
    else if(remaining()<=0||!active()){observed.marker='late';}
    else{observed.marker='unexpected';record.reason='unexpected-marker-value';}
   }catch(error){
    const message=String(error?.message??error);
    if(/file not found|no such file|ENOENT/i.test(message)){record.missingReads++;observed.marker='not-found';}
    else{record.readErrors++;observed.marker='error';}
   }
   observed.hostAfter=now();
   if(record.observations.length<128)record.observations.push(observed);
   if(record.available||record.reason==='unexpected-marker-value'||!active()||remaining()<=0)break;
   if(record.markerWriteHints>checkedHint)continue;
   const left=remaining(),controller=new AbortController();wait=controller;
   const finalPoll=!finalPollUsed&&left>1&&left<=cap.poll;
   const delay=finalPoll?left-Math.min(25,Math.max(1,Math.floor(left/2))):Math.min(cap.poll,left);
   try{
    await pause(delay,controller.signal);
    if(finalPoll&&!controller.signal.aborted)finalPollUsed=true;
   }finally{wait=null;controller.abort();}
  }
 }finally{observing=false;wait?.abort();unsubscribe();}
 const hostFinishedAt=now();
 if(!active()||hostFinishedAt>=deadline){
  record.available=false;record.reason=!active()?'session-ended':'startup-timeout';
 }
 return {...record,hostFinishedAt,elapsedMs:hostFinishedAt-hostStartedAt};
}

// Production entry point: a completed one-time startup observation only
// permits the existing source-free nonce exchange, never source by itself.
export async function runNativeAfterStartup({startup,beforeProbe=()=>{},...exchange}){
 const observed=await startup;
 if(!exchange.active()||exchange.aborted?.())throw Error('The private request is no longer owned by the lesson.');
 if(exchange.cancelled?.())throw Error('Private run cancelled before source submission. Your guest and draft are kept.');
 if(!observed?.available||observed.reason!=='worker-marker-observed'||observed.lastMarker!=='4'||observed.hostFinishedAt>=observed.deadline)
  throw Error('The worked-example runner did not initialize in this Linux guest. The shell remains available; keep your drafts and save your Linux work before restarting the guest.');
 beforeProbe();
 return runNativeExchange(exchange);
}

export async function runNativeExchange({vm,request,active,aborted=()=>false,cancelled=()=>false,decideResult=null,progress,diagnostic=()=>{},observeProbeWrites=()=>()=>{},limits={},now=Date.now,pause=sleep}){
 const cap={...defaults,result:nativeResultLimit(request),...limits},prefix='foundry-native-example-'+request.id;
 const read=name=>bounded(()=>vm.read_file(name),cap.operation);
 const write=(suffix,text)=>bounded(()=>vm.create_file(prefix+suffix,encoder.encode(text)),cap.operation);
 const ensureActive=()=>{if(!active())throw Error('Linux session ended before a result. Your browser draft is kept.');if(aborted())throw Error('The private request is no longer owned by the lesson.');};
 const ensureNotCancelled=()=>{if(cancelled())throw Error('Private run cancelled before source submission. Your guest and draft are kept.');};
 const scoped=companionNativeRequest(request);
 // A late actual capture is evidence, never an accepted source/program
 // result or successful cancellation unless the worker actually confirmed it.
 const unaccepted=(result,message)=>{
  if(result?.status==='cancelled'&&typeof result.message==='string')return result;
  const raw={};
  for(const key of ['build','run'])if(result?.[key]&&['stdout','stderr'].every(k=>typeof result[key][k]==='string'&&result[key][k].length<=65536))raw[key]=result[key];
  return {id:request.id,status:'failed',message,...raw};
 };
 const cancelledResult=result=>unaccepted(result,'Cancellation was requested before result acceptance. Linux returned a late result; its raw capture is unaccepted and cancellation was not confirmed. Your guest and draft are kept.');
 async function readJson(suffix){
  let bytes;
  try{bytes=await read(prefix+suffix);}catch{return null;}
  // Worker publishes complete result/progress atomically. Invalid data is a
  // transport failure, not a guest program result.
  if(bytes.byteLength>2*1024*1024)throw Error('Linux published an oversized worked-example response.');
  let data;
  try{data=JSON.parse(decoder.decode(bytes));}catch{throw Error('Linux published an unreadable worked-example response.');}
  if(data?.id!==request.id)throw Error('Linux published a mismatched worked-example response.');
  return data;
 }
 async function bestEffort(suffix,text){try{await write(suffix,text);return true;}catch{return false;}}
 let probeAttempted=false,attemptedData=false,published=false,settled=false,stopObserving=()=>{},wakeWait=null;
 try{
  ensureNotCancelled();progress('preparing');
  const readinessStarted=now(),readyDeadline=readinessStarted+cap.ready;let available=false;
  const readiness={probeWriteHints:0,probeWakeReads:0,probeWakeWaits:0,attempts:0,missingReads:0,timeoutReads:0,otherReadErrors:0,wrongVersionReads:0,lastMarker:null,lastError:null,probeCreated:false,probeReads:0,probeInvalidReads:0,probeReadErrors:0,probeReceipt:null,observations:[]};
  const remaining=()=>Math.max(0,readyDeadline-now());
  const timedRead=name=>bounded(()=>vm.read_file(name),Math.min(cap.operation,remaining()));
  const probeRequest={kind:'probe-request',id:request.id,version:'4',example:request.example,file:request.file,mode:request.mode,action:request.action===undefined?'run':request.action,compiler:request.compiler===undefined?'gcc':request.compiler};
  const mark=stamp=>stamp&&typeof stamp.monotonicNs==='string'&&typeof stamp.wallNs==='string'&&/^\d{1,24}$/.test(stamp.monotonicNs)&&/^\d{1,24}$/.test(stamp.wallNs);
  function validProbe(receipt){
   if(!receipt||receipt.kind!=='probe-receipt'||receipt.id!==probeRequest.id||receipt.version!=='4'||receipt.example!==probeRequest.example||receipt.file!==probeRequest.file||receipt.mode!==probeRequest.mode||receipt.action!==probeRequest.action||receipt.compiler!==probeRequest.compiler||receipt.marker!=='4')return false;
   if(!receipt.inode||typeof receipt.inode.device!=='string'||typeof receipt.inode.number!=='string'||!/^\d+$/.test(receipt.inode.device)||!/^\d+$/.test(receipt.inode.number))return false;
   const modules=['json','base64','hashlib','sys','os','selectors','signal','stat','re','shutil','subprocess','tempfile','pathlib'];
   const imports=receipt.startup?.moduleImports;
   if(!Array.isArray(imports)||imports.length!==modules.length||!imports.every((entry,i)=>entry?.module===modules[i]))return false;
   const stamps=[receipt.startup?.scriptEntry,...imports,receipt.startup?.importsComplete,receipt.startup?.started,receipt.startup?.markerBefore,receipt.startup?.markerPublished,receipt.ackBefore];
   return stamps.every(mark)&&stamps.every((stamp,index)=>!index||BigInt(stamp.monotonicNs)>=BigInt(stamps[index-1].monotonicNs));
  }
  // The guest's actual 9p-write-end event is only a hint to read the
  // host-created probe. It is not an ownership receipt. Register BEFORE the
  // host creates the inode and latch generations even during create/read.
  // Eight hints cover the bounded partial receipt write path without allowing
  // repeated events to turn the normal finite poll budget into a busy loop.
  let checkedHint=0,finalPollUsed=false,observing=true;
  const unsubscribe=observeProbeWrites(name=>{
   if(!observing||name!==prefix+'.probe'||remaining()<=0||!active()||aborted()||readiness.probeWriteHints>=8)return;
   readiness.probeWriteHints++;
   if(wakeWait&&!wakeWait.signal.aborted){readiness.probeWakeWaits++;wakeWait.abort();}
  });
  stopObserving=()=>{observing=false;unsubscribe();};
  probeAttempted=true;
  try{
   await bounded(()=>vm.create_file(prefix+'.probe',encoder.encode(JSON.stringify(probeRequest))),Math.min(cap.operation,remaining()));
   readiness.probeCreated=true;
  }catch(error){readiness.lastError=String(error?.message??error).slice(0,200);}
  // The ready budget includes the single initial probe write and both reads.
  // A nonce receipt on that same host-created inode is necessary; direct
  // marker reads are separately measured, never a substitute for ownership.
  while(readiness.probeCreated&&remaining()>0){
   ensureActive();ensureNotCancelled();
   const observed={hostAt:now(),marker:'not-read',probe:'not-read'};
   readiness.attempts++;
   try{
    const bytes=await timedRead('foundry-native-example-v4.ready');
    const marker=decoder.decode(bytes);
    readiness.lastMarker=marker.slice(0,32);
    observed.marker=marker==='4'?'expected':'unexpected';
    if(marker!=='4')readiness.wrongVersionReads++;
   }catch(error){
    const message=String(error?.message??error);
    readiness.lastError=message.slice(0,200);
    if(message==='Linux file exchange did not respond.'){readiness.timeoutReads++;observed.marker='timeout';}
    else if(/file not found|no such file|ENOENT/i.test(message)){readiness.missingReads++;observed.marker='not-found';}
    else{readiness.otherReadErrors++;observed.marker='error';}
   }
   if(remaining()>0){
    readiness.probeReads++;
    if(readiness.probeWriteHints>checkedHint)readiness.probeWakeReads++;
    checkedHint=readiness.probeWriteHints;
    try{
     const bytes=await timedRead(prefix+'.probe');
     if(bytes.byteLength>4096){readiness.probeInvalidReads++;observed.probe='oversized';}
     else{
      let receipt;
      try{receipt=JSON.parse(decoder.decode(bytes));}catch{}
      if(validProbe(receipt)&&remaining()>0){
       readiness.probeReceipt=receipt;observed.probe='matching-receipt';available=true;
      }else if(receipt?.kind==='probe-request'&&receipt.id===request.id){observed.probe='awaiting-worker';}
      else{readiness.probeInvalidReads++;observed.probe='invalid-receipt';}
     }
    }catch(error){readiness.probeReadErrors++;observed.probe='read-error';readiness.lastError=String(error?.message??error).slice(0,200);}
   }
   observed.hostAfter=now();
   if(readiness.observations.length<64)readiness.observations.push(observed);
   if(available||remaining()<=0)break;
   // A write during the asynchronous read may have happened after the data
   // it returned was sampled: re-read immediately if actual time remains.
   if(readiness.probeWriteHints>checkedHint)continue;
   const wait=new AbortController(),left=remaining();
   wakeWait=wait;
   // Even without a delivered event, leave a single short final observation
   // window rather than intentionally sleeping away all remaining time.
   // Scheduler delay may still exhaust the budget: never read/accept late.
   const finalPoll=!finalPollUsed&&left>1&&left<=cap.poll;
   const delay=finalPoll?left-Math.min(25,Math.max(1,Math.floor(left/2))):Math.min(cap.poll,left);
   try{
    await pause(delay,wait.signal);
    if(finalPoll&&!wait.signal.aborted)finalPollUsed=true;
   }finally{if(wakeWait===wait)wakeWait=null;wait.abort();}
  }
  stopObserving();stopObserving=()=>{};
  const readinessFinished=now();
  if(available&&readinessFinished>=readyDeadline){
   available=false;readiness.probeReceipt=null;readiness.probeInvalidReads++;
   const final=readiness.observations.at(-1);
   if(final?.probe==='matching-receipt')final.probe='invalid-receipt';
  }
  const reason=available?'matching-worker-receipt-observed':
    !readiness.probeCreated?'probe-write-failed':
    readiness.probeInvalidReads?'invalid-worker-receipt':
    readiness.wrongVersionReads?'unexpected-marker-value':
    readiness.timeoutReads?'read-operation-timeout':
    readiness.missingReads===readiness.attempts?'marker-not-found':
    'worker-receipt-not-confirmed';
  diagnostic({kind:'native-readiness',id:request.id,expectedVersion:'4',available,reason,hostStartedAt:readinessStarted,hostFinishedAt:readinessFinished,elapsedMs:readinessFinished-readinessStarted,...readiness});
  if(!available){
   const detail={
    'probe-write-failed':'The file-share ownership probe could not be written.',
    'invalid-worker-receipt':'No valid matching worker receipt arrived.',
    'unexpected-marker-value':'An unexpected ready marker value was observed.',
    'read-operation-timeout':'At least one file-share read timed out.',
    'marker-not-found':'The worker-ready marker was not found and ownership was not confirmed.',
    'worker-receipt-not-confirmed':'The live worker did not confirm this private request.'
   }[reason];
   throw Error('This Linux guest does not have a responding worked-example runner. '+detail+' Keep your drafts; check App status or retry.');
  }
  ensureActive();ensureNotCancelled();
  attemptedData=true;await write('.data',JSON.stringify(request));ensureNotCancelled();
  // The marker might become visible even if create_file reports failure.
  // Never resubmit its identity. Reconcile it with the guest instead.
  published=true;
  try{await write('.request','run');}catch{progress('waiting');}
  const deadline=now()+cap.result;let lastStage='';
  while(now()<deadline){
   ensureActive();if(cancelled())break;
   const result=await readJson('.result');
   ensureActive();
   // A user cancel can arrive while the file read itself is awaiting.
   if(cancelled()){
    if(scoped&&result)return cancelledResult(result);
    break;
   }
   if(result){
    if(!scoped){settled=true;await bestEffort('.ack','received');return result;}
    // Only the live parent can linearize acceptance against its own Cancel
    // action and validate the submitted source identity. A missing/failed
    // decision cannot activate a pending companion admission.
    if(now()>=deadline)return unaccepted(result,'Linux returned a result after the private request deadline. Its raw capture is unaccepted.');
    let decision='reject';
    try{if(decideResult)decision=await bounded(()=>decideResult(result),cap.operation);}catch{}
    ensureActive();
    if(cancelled())return cancelledResult(result);
    if(now()>=deadline)return unaccepted(result,'The parent acceptance decision did not arrive within the private request deadline. Its raw capture is unaccepted.');
    if(decision==='observe')return result; // raw failure/contradictory identity, never positive ACK
    if(decision!=='accept')return unaccepted(result,'The owning lesson did not accept this private result. Any raw capture is unassociated; your draft and guest are kept.');
    // Acceptance has already won atomically in the parent; the parent no
    // longer permits a Cancel action. Still fail closed on lost ownership.
    const acknowledged=await bestEffort('.ack','received');
    ensureActive();
    if(cancelled())return cancelledResult(result);
    settled=acknowledged;
    // If publication was not confirmed, abandon cleanup still runs. The
    // actual parent-accepted result is real; no admission promise is made.
    return result;
   }
   const state=await readJson('.progress');
   ensureActive();if(cancelled())break;
   if(state?.stage&&state.stage!==lastStage){lastStage=state.stage;progress(lastStage);}
   await pause(cap.poll);
  }
  // Automatic cancellation affects only the private request, not the terminal
  // or mutable learner project. Do not lock the lesson queue indefinitely.
  progress(cancelled()?'user-cancelling':'cancelling');
  await bestEffort('.cancel','cancel');
  const reconcileDeadline=now()+cap.reconcile;
  while(now()<reconcileDeadline){
   ensureActive();
   const result=await readJson('.result');
   ensureActive();
   if(result){
    if(scoped)return cancelled()?cancelledResult(result):unaccepted(result,'Linux returned a result after the private request deadline. Its raw capture is unaccepted.');
    settled=true;await bestEffort('.ack','received');return result;
   }
   await pause(cap.poll);
  }
  throw Error(cancelled()?'Cancellation was requested, but Linux did not confirm the private result. Your draft and mutable workspace are kept; wait for the runner before retrying.':'Linux did not confirm the private run. Its result is unavailable; your draft and mutable workspace are kept. Retry Run.');
 }finally{
  wakeWait?.abort();stopObserving();
  // Even a failed data/marker write may become visible later. A per-request
  // abandon marker requests cancellation and cleanup; stale IDs never finish
  // a newer run. Bounded file operations allow the UI queue to recover.
  if(probeAttempted&&active())await bestEffort('.probe-ack','done');
  if(attemptedData&&!settled&&active()){
   if(published)await bestEffort('.cancel','cancel');
   await bestEffort('.abandon','abandon');
  }
 }
}
