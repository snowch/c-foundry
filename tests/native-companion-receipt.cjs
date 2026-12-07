// Independent actual worker log oracle for the four trusted local-service
// default paths. No output generated here; actual UI captures are checked by
// the guest journey, and this validates route/source/ownership/stage evidence.
const assert=require('node:assert/strict');
const capacity=require('./native-build-capacity-receipt.cjs');
const hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const decimal=x=>typeof x==='string'&&/^[1-9][0-9]{0,23}$/.test(x);
const ns=x=>{assert.ok(decimal(x));return BigInt(x);};
const execution='Native companion execution ',ackPrefix='Native companion ownership ack ',abandonPrefix='Native companion ownership abandon ';
const phases=(kind,selectedError=false)=>{
 const rows=[],identity=phase=>{rows.push(['toolchain-identity',phase]);for(let i=1;i<=16;i++)rows.push(['preprocess-companion '+i+'/16',phase]);};
 identity('initial');
 if(kind==='cold'){for(let i=1;i<=16;i++)rows.push(['compile-companion '+i+'/16',null]);identity('post-companions');}
 rows.push(['compile-selected',null]);
 if(selectedError){identity('post-selected-error');return rows;}
 identity('pre-link');rows.push(['fresh-link',null],['fresh-program',null]);
 if(kind==='cold'){rows.push(['original-shadow-compile',null],['original-shadow-program',null]);identity('post-shadow');}
 return rows;
};
function verifyCompanionReceipts(expected,lines,{requireAccelerated=true}={}){
 assert.ok(Array.isArray(expected)&&Array.isArray(lines)&&expected.length>0);
 const known=new Map(expected.map(e=>[e.id,e]));assert.equal(known.size,expected.length);
 const records=new Map(),acks=new Map(),abandoned=new Set(),unavailable=new Set(),ordinary=[];
 for(const line of lines){
  if(line.startsWith(execution)){
   const r=JSON.parse(line.slice(execution.length));assert.ok(known.has(r.id)&&!records.has(r.id));records.set(r.id,r);
  }else if(line.startsWith(ackPrefix)){
   const a=JSON.parse(line.slice(ackPrefix.length));assert.ok(known.has(a.id)&&!acks.has(a.id)&&!abandoned.has(a.id)&&decimal(a.monotonicNs));acks.set(a.id,a);
  }else if(line.startsWith(abandonPrefix)){
   const a=JSON.parse(line.slice(abandonPrefix.length));assert.ok(known.has(a.id)&&!abandoned.has(a.id)&&!acks.has(a.id)&&decimal(a.monotonicNs));abandoned.add(a.id);
  }else if(line.startsWith(capacity.prefix))ordinary.push(line);
  else if(line.startsWith('Native companion unavailable ')){const r=JSON.parse(line.slice('Native companion unavailable '.length));assert.ok(known.has(r.id)&&!unavailable.has(r.id)&&typeof r.reason==='string');unavailable.add(r.id);}
  else assert.fail('Foreign raw companion worker log line');
 }
 const admitted=new Map(),fallback=[],results=[];let previous=0n;
 for(const want of expected){
  const r=records.get(want.id),prior=admitted.get(want.example),status=want.expectedStatus||'ran';
  if(!r){
   assert.ok(!requireAccelerated||want.strategy==='original','Expected actual companion route did not execute its qualified path');
   // These two fields describe companion-oracle expectations, not the
   // original GCC worker receipt. Validate before removing only those fields.
   const {strategy,expectedStatus,...originalWant}=want;
   assert.ok(strategy===undefined||['original','eligible','cold','warm'].includes(strategy));
   assert.ok(expectedStatus===undefined||expectedStatus==='ran','Original capacity receipt requires a successful run');
   assert.equal(acks.has(want.id),false);fallback.push(originalWant);admitted.delete(want.example);continue;
  }
  assert.notEqual(want.strategy,'original');assert.ok(!unavailable.has(want.id));assert.equal(r.example,want.example);assert.equal(r.mode,want.mode);assert.equal(r.sourceSha256,want.sourceSha256);
  assert.equal(r.status,status);assert.ok(['cold','warm'].includes(r.strategy));if(want.strategy&&want.strategy!=='eligible')assert.equal(r.strategy,want.strategy);
  const start=ns(r.startedNs),finish=ns(r.finishedNs),session=ns(r.sessionCreatedNs);
  assert.ok(previous<=ns(want.ackBefore)&&ns(want.ackBefore)<=start&&start<finish&&finish-start===ns(r.elapsedNs));
  assert.ok(finish-start<=(r.strategy==='cold'?840n:390n)*1000000000n);previous=finish;
  assert.ok(hex(r.sessionId)&&session<=finish&&finish<session+3600n*1000000000n);if(r.strategy==='warm')assert.ok(session<=start);
  const failed=status==='build-failed';
  assert.equal(r.selectedFresh,true);assert.equal(r.selectedErrorVerified,failed);assert.equal(r.referenceVerified,r.strategy==='cold');
  assert.equal(r.physicalCompanionCompiles,r.strategy==='cold'?16:0);assert.equal(r.cacheHits,r.strategy==='warm'?16:0);
  assert.ok(hex(r.companionKeysSha256)&&hex(r.toolchainSha256));assert.equal(r.admissionPendingAck,true);
  if(failed){assert.equal(r.strategy,'warm');assert.equal(r.binarySha256,null);assert.equal(r.referenceBinarySha256,null);}
  else{assert.ok(hex(r.binarySha256));assert.equal(r.referenceBinarySha256,r.strategy==='cold'?r.binarySha256:null);}
  const expectedStages=phases(r.strategy,failed);assert.equal(r.stageCount,expectedStages.length);assert.equal(r.stages.length,expectedStages.length);
  // Recorded operation time excludes caller gaps. The successful runtime
  // rechecks the absolute split/shadow Budget, so their measured sums must
  // independently fit. For an individual subprocess recording only, allow
  // the bounded 1s post-exit drain + 2s wait cleanup (never a phase allowance).
  // A preprocess-companion record also includes dependency-byte hashing;
  // its complete row is not the separately bounded 20s GCC subprocess.
  const second=1000000000n,cleanup=3n*second;
  let split=0n,shadow=0n;
  for(const [i,s] of r.stages.entries()){
   const [name,phase]=expectedStages[i];assert.equal(s.stage,name);assert.equal(s.phase??null,phase);const elapsed=ns(s.elapsedNs);
   if(phase==='post-shadow'||name.startsWith('original-shadow-'))shadow+=elapsed;else split+=elapsed;
   const cap=name==='toolchain-identity'?60n:name.startsWith('compile-')?45n:
    name==='fresh-link'||name==='fresh-program'||name==='original-shadow-program'?30n:name==='original-shadow-compile'?360n:null;
   if(cap!==null)assert.ok(elapsed<=cap*second+cleanup,'Measured companion operation exceeded its bounded limit: '+name);
   if(!phase){assert.equal(s.timedOut,false);assert.equal(s.cancelled,false);assert.ok(Number.isInteger(s.exit));if(failed&&name==='compile-selected')assert.notEqual(s.exit,0);else assert.equal(s.exit,0);}
  }
  assert.ok(split<=(r.strategy==='cold'?480n:360n)*second,'Measured companion split exceeded its bounded phase');
  assert.ok(shadow<=(r.strategy==='cold'?360n:0n)*second,'Measured companion shadow exceeded its bounded phase');
  assert.ok(split+shadow<=finish-start);
  const admission=ns(r.admittedNs);assert.ok(session<=admission&&admission<=finish&&finish<admission+1800n*1000000000n);
  if(r.strategy==='cold'){
   assert.equal(want.mode,'starter');assert.ok(start<=admission);
   if(prior)assert.ok(start>=prior.admission+1800n*1000000000n||r.sessionId!==prior.sessionId,'unexpected repeated cold shadow on a live identical route');
  }else{
   assert.ok(prior,'warm route has no actual earlier acknowledged exact cold shadow');
   assert.equal(r.sessionId,prior.sessionId);assert.equal(admission,prior.admission);
   assert.equal(r.companionKeysSha256,prior.keys);assert.equal(r.toolchainSha256,prior.tool);assert.ok(prior.ack<=ns(want.ackBefore));
  }
  const a=acks.get(want.id);assert.ok(a&&!abandoned.has(want.id)&&a.example===want.example&&ns(a.monotonicNs)>=finish);
  const ack=ns(a.monotonicNs);assert.ok(ack<admission+1800n*1000000000n&&ack<session+3600n*1000000000n,'actual acknowledgement expired');
  admitted.set(want.example,{admission,sessionId:r.sessionId,keys:r.companionKeysSha256,tool:r.toolchainSha256,ack:ns(a.monotonicNs)});
  results.push({receipt:r,ack:a});
 }
 let original=[];if(fallback.length){
  // Ordinary source requests still need their independent exact full GCC
  // command/source/raw bounded receipt, never a claimed cache hit.
  const filtered=ordinary.filter(line=>fallback.some(w=>JSON.parse(line.slice(line.indexOf(' ',capacity.prefix.length)+1)).id===w.id));
  assert.equal(filtered.length,ordinary.length);original=capacity.verifyCapacityReceipts(fallback,filtered);
 }else assert.equal(ordinary.length,0);
 assert.equal(results.length+fallback.length,expected.length);
 let previousFinish=0n,previousAcceptedAck=0n;
 for(const want of expected){
  const r=records.get(want.id),o=original.find(x=>x.start.id===want.id);
  const start=r?ns(r.startedNs):ns(o.start.started.monotonicNs),finish=r?ns(r.finishedNs):ns(o.finish.finished.monotonicNs);
  assert.ok(previousFinish<=ns(want.ackBefore)&&previousAcceptedAck<=ns(want.ackBefore)&&ns(want.ackBefore)<=start&&start<finish);previousFinish=finish;if(r)previousAcceptedAck=ns(acks.get(want.id).monotonicNs);
 }
 return {companion:results,original};
}
module.exports={verifyCompanionReceipts,phases,execution,ackPrefix,abandonPrefix};
