// Independent raw oracle controls consume actual local GCC worker receipts
// produced by native-companion-worker.py. No guest success is simulated.
const assert=require('node:assert/strict'),fs=require('node:fs'),oracle=require('./native-companion-receipt.cjs');
const input=JSON.parse(fs.readFileSync(0,'utf8'));
assert.equal(input.scope,'actual host compiler only');const {expected,lines}=input;
const actual=oracle.verifyCompanionReceipts(expected,lines);assert.equal(actual.companion.length,12);assert.equal(actual.original.length,0);
const mutate=(label,fn)=>{const copy=structuredClone(lines);const index=copy.findIndex(x=>x.startsWith(oracle.execution)&&JSON.parse(x.slice(oracle.execution.length)).strategy==='warm');const r=JSON.parse(copy[index].slice(oracle.execution.length));fn(r,copy,index);if(copy[index]?.startsWith(oracle.execution))copy[index]=oracle.execution+JSON.stringify(r);assert.throws(()=>oracle.verifyCompanionReceipts(expected,copy),undefined,label);};
for(const [label,fn] of [
 ['wrong source',r=>r.sourceSha256='0'.repeat(64)],['wrong route',r=>r.example='local-db-service-4'],['wrong session',r=>r.sessionId='0'.repeat(64)],
 ['wrong admission',r=>r.admittedNs='1'],['wrong keys',r=>r.companionKeysSha256='0'.repeat(64)],['wrong actual hits',r=>r.cacheHits=15],
 ['wrong physical compile',r=>r.physicalCompanionCompiles=1],['missing fresh selected',r=>r.selectedFresh=false],
 ['unexpected reference claim',r=>r.referenceVerified=true],['wrong actual status',r=>r.status='build-failed'],
 ['missing measured stage',r=>r.stages.pop()],['wrong stage order',r=>r.stages.reverse()],['impossible measured duration',r=>r.stages[0].elapsedNs='999999999999999999'],
 ['contradictory timed out stage',r=>r.stages.find(x=>x.stage==='compile-selected').timedOut=true],['impossible serial time',r=>r.startedNs='1'],
 ['missing admission acknowledgement', (r,a)=>a.splice(a.findIndex(x=>x.startsWith(oracle.ackPrefix)&&JSON.parse(x.slice(oracle.ackPrefix.length)).id===r.id),1)],
 ['wrong ack route',(r,a)=>{const i=a.findIndex(x=>x.startsWith(oracle.ackPrefix)&&JSON.parse(x.slice(oracle.ackPrefix.length)).id===r.id);const x=JSON.parse(a[i].slice(oracle.ackPrefix.length));x.example='foreign';a[i]=oracle.ackPrefix+JSON.stringify(x);}],
])mutate(label,fn);
assert.throws(()=>oracle.verifyCompanionReceipts(expected,[...lines,lines[0]]));
assert.throws(()=>oracle.verifyCompanionReceipts(expected,lines.slice(1)));
// Exact equality/late admission and session boundary mutations on the
// genuine final actual receipt (no following request can mask the defect).
const final=actual.companion.at(-1).receipt;
for(const time of [BigInt(final.admittedNs)+1800n*1000000000n,BigInt(final.admittedNs)+1800n*1000000000n+1n,BigInt(final.sessionCreatedNs)+3600n*1000000000n]){
 const changed=structuredClone(lines),i=changed.findIndex(x=>x.startsWith(oracle.ackPrefix)&&JSON.parse(x.slice(oracle.ackPrefix.length)).id===final.id);
 const ack=JSON.parse(changed[i].slice(oracle.ackPrefix.length));ack.monotonicNs=String(time);changed[i]=oracle.ackPrefix+JSON.stringify(ack);
 assert.throws(()=>oracle.verifyCompanionReceipts(expected,changed));
}
// Cross-route acknowledgement chronology cannot overlap a later owned
// probe even when both individual route receipts remain live.
const earlier=actual.companion[2].receipt,later=expected[3];assert.notEqual(earlier.example,later.example);
const changed=structuredClone(lines),i=changed.findIndex(x=>x.startsWith(oracle.ackPrefix)&&JSON.parse(x.slice(oracle.ackPrefix.length)).id===earlier.id);
const ack=JSON.parse(changed[i].slice(oracle.ackPrefix.length));ack.monotonicNs=String(BigInt(later.ackBefore)+1n);changed[i]=oracle.ackPrefix+JSON.stringify(ack);
assert.throws(()=>oracle.verifyCompanionReceipts(expected,changed));
console.log('PASS actual host worker receipt oracle 12 qualified acquisitions/reuses and 23 independent malformed/identity/expiry/serial-stage/ack/duplicate controls; no guest claim');
