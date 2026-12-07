// Scope-limited actual guest worker log oracle. No execution or output
// generated here; the actual guest test passes independently observed
// ownership/source IDs and raw read-only worker log lines.
const assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const routes=new Set(['local-db-service-1','local-db-service-2','local-db-service-3','local-db-service-4']);
const isCapacityRoute=id=>routes.has(id);
const sha=text=>createHash('sha256').update(text).digest('hex');
const prefix='Native worked-example build capacity ';
function expectation(owned,c,v,source,test){
 assert.ok(isCapacityRoute(c.id)&&c.file==='main.c');
 const mode=v.name==='starter'?'starter':'current';
 assert.ok(owned?.kind==='native-readiness'&&owned.expectedVersion==='4'&&owned.probeCreated===true&&owned.available===true&&
  owned.reason==='matching-worker-receipt-observed');
 assert.equal(owned.example,c.id);assert.equal(owned.mode,mode);
 const ack=owned.probeReceipt;
 assert.equal(owned.id,ack.id);assert.match(ack.id,/^[0-9a-f]{32}$/);
 assert.equal(ack.example,c.id);assert.equal(ack.file,c.file);assert.equal(ack.mode,mode);
 assert.equal(ack.kind,'probe-receipt');assert.equal(ack.marker,'4');
 assert.deepEqual(Object.keys(ack.inode).sort(),['device','number']);
 assert.ok(decimal(ack.inode.device)&&decimal(ack.inode.number));
 assert.equal(ack.action,'run');assert.equal(ack.compiler,'gcc');assert.equal(ack.version,'4');
 stamp(ack.ackBefore);
 assert.equal(test.sources.length,17);
 const flags=['-std=c17','-Wall','-Wextra','-Wpedantic','-Werror','-O1','-g',...(test.flags||[])];
 const command=['gcc',...flags.filter(f=>!f.startsWith('-l')),...test.sources.map(p=>'native/examples/'+p),...flags.filter(f=>f.startsWith('-l')),'-o','example'];
 return {id:ack.id,example:c.id,file:c.file,mode,compiler:'gcc',sourceSha256:sha(source),
  manifestSha256:sha(JSON.stringify(Object.fromEntries(Object.keys(test).sort().map(k=>[k,test[k]])))),
  commandSha256:sha(JSON.stringify(command)),translationUnits:17,budgetMaxSeconds:360,ackBefore:ack.ackBefore.monotonicNs};
}
const decimal=x=>typeof x==='string'&&/^(0|[1-9][0-9]{0,23})$/.test(x);
function stamp(x){
 assert.deepEqual(Object.keys(x).sort(),['monotonicNs','wallNs']);
 assert.ok(decimal(x.monotonicNs)&&decimal(x.wallNs));return BigInt(x.monotonicNs);
}
function verifyCapacityReceipts(expected,lines){
 assert.ok(Array.isArray(expected)&&expected.length>0&&Array.isArray(lines)&&lines.length===2*expected.length);
 const ids=new Set(),records=[];let previousFinish=null;
 for(const [i,entry] of expected.entries()){
  const {ackBefore,budgetMaxSeconds,...base}=entry;
  assert.ok(isCapacityRoute(base.example)&&base.file==='main.c'&&base.compiler==='gcc'&&
   ['starter','current'].includes(base.mode)&&base.translationUnits===17&&budgetMaxSeconds===360&&
   ['sourceSha256','manifestSha256','commandSha256'].every(k=>typeof base[k]==='string'&&/^[0-9a-f]{64}$/.test(base[k]))&&
   /^[0-9a-f]{32}$/.test(base.id)&&!ids.has(base.id)&&decimal(ackBefore));
  ids.add(base.id);
  const startPrefix=prefix+'start ',finishPrefix=prefix+'finish ';
  assert.ok(lines[2*i].startsWith(startPrefix)&&lines[2*i+1].startsWith(finishPrefix));
  const start=JSON.parse(lines[2*i].slice(startPrefix.length)),finish=JSON.parse(lines[2*i+1].slice(finishPrefix.length));
  assert.ok(Number.isInteger(start.budgetSeconds)&&start.budgetSeconds>0&&start.budgetSeconds<=budgetMaxSeconds);
  assert.deepEqual(start,{...base,budgetSeconds:start.budgetSeconds,started:start.started});
  const first=stamp(start.started),last=stamp(finish.finished);
  const ownedAt=BigInt(ackBefore);
  assert.ok((previousFinish===null||previousFinish<=ownedAt)&&ownedAt<=first&&last>first&&decimal(finish.elapsedNs));
  assert.equal(BigInt(finish.elapsedNs),last-first);
  // Capture includes bounded process-group cleanup; report it separately
  // from the fixed bounded compiler deadline. A successful observation beyond the
  // finite cleanup allowance is not accepted as a measured capacity pass.
  assert.ok(last-first<=BigInt(start.budgetSeconds+2)*1000000000n);
  assert.deepEqual(finish,{...start,finished:finish.finished,elapsedNs:finish.elapsedNs,
   exit:0,timedOut:false,cancelled:false});
  previousFinish=last;records.push({ackBefore,start,finish});
 }
 return records;
}
module.exports={isCapacityRoute,expectation,verifyCapacityReceipts,prefix};
