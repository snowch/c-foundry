// Synthetic current profile mutation fixture. Uses actual historical input
// records for shapes only; never represents a new guest run or measurement.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const [verifier,currentPath,priorPath,approvedPath]=process.argv.slice(2);
const {verifyLane}=require(path.resolve(verifier));
const current=JSON.parse(fs.readFileSync(currentPath)),prior=JSON.parse(fs.readFileSync(priorPath));
const approved=new Set(JSON.parse(fs.readFileSync(approvedPath)));
// Real retained F5 aggregate-only mutation: every actual record unchanged.
verifyLane(current,current,'uncached',null);
const aggregateOnly=structuredClone(current);
aggregateOnly.totals.compileLinkMs+=1234567;
aggregateOnly.totals.testRunMs+=7654321;
assert.deepEqual(aggregateOnly.records,current.records);
assert.throws(()=>verifyLane(aggregateOnly,current,'uncached',null),/Actual current raw profile aggregate differs/);
assert.throws(()=>verifyLane(current,aggregateOnly,'uncached',null),/Historical raw profile aggregate differs/);
for(const field of Object.keys(current.totals)){
 const changed=structuredClone(current);changed.totals[field]++;
 assert.throws(()=>verifyLane(changed,current,'uncached',null),/Actual current raw profile aggregate differs/);
 assert.throws(()=>verifyLane(current,changed,'uncached',null),/Historical raw profile aggregate differs/);
}
console.log('PASS actual retained F5 record-invariant current and historical aggregate-only timing/count mutations rejected');

const sha=x=>createHash('sha256').update(x).digest('hex');
const sorted=x=>Array.isArray(x)?x.map(sorted):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,sorted(x[k])])):x;
const digest=x=>sha(JSON.stringify(sorted(x)));
const scope='foundry-learner-trial-'+ '1'.repeat(32);
process.env.LEARNER_104_SITE='2'.repeat(64);
const out=structuredClone(current),shadowed=new Set(),admitted=new Map();
const k=r=>JSON.stringify([r.project,r.compiler,r.test_exit===0]);
const old=new Map(prior.records.map(r=>[k(r),r]));
for(const r of out.records){
 const previous=old.get(k(r));
 const role=r.test_exit===0?'edited':'starter';
 if(!previous){
  assert.equal(r.project,'tinydb-service');
  r.learner_object_trial={schema:1,mode:'fallback',units:r.inputs.map(input=>({input,status:'fallback'})),linked:true,link_ms:null,preprocess_attempts:0,identity_ms:null,scope,role,trial_only:true,reason:'ValueError',fallback_compile_link_ms:r.compile_link_ms};
  continue;
 }
 assert.deepEqual(r.input_sha256,previous.input_sha256);assert.deepEqual(r.flags,previous.flags);
 const p=structuredClone(previous.learner_object_trial);r.learner_object_trial=p;p.scope=scope;
 if(p.mode==='fallback')continue;
 for(const u of p.units){
  u.key=sha(u.key+'current synthetic');
  u.guest_sha256='3'.repeat(64);u.guest_lock_sha256='ebfaad8e21e05c33cd79469a5f0dbd80ca70ca8865be8b25b7790933a4cfbc4e';
  u.site_sha256=process.env.LEARNER_104_SITE;u.toolchain_runtime_sha256='4'.repeat(64);
  const identity={role,input:u.input,input_sha256:r.input_sha256[u.input],flags:r.flags,cwd:'/root/work/c-foundry',
    target:u.target,toolchain_sha256:u.toolchain_sha256,dependency_count:u.dependency_count,dependency_sha256:u.dependency_sha256,preprocessed_sha256:u.preprocessed_sha256};
  const receipt={...identity,scope,key:u.key,environment_sha256:u.environment_sha256,object_sha256:u.object_sha256,
    guest_sha256:u.guest_sha256,guest_lock_sha256:u.guest_lock_sha256,site_sha256:u.site_sha256,toolchain_runtime_sha256:u.toolchain_runtime_sha256};
  const allowed=approved.has(digest(identity));
  delete u.admission_identity_sha256;delete u.validated_identity_sha256;
  if(u.status==='miss'){
   u.admitted=u.admitted&&allowed;
   if(u.admitted){u.admission_identity_sha256=digest(receipt);admitted.set(u.key,digest(receipt));}
   else admitted.delete(u.key);
  }else{
   assert.equal(u.status,'hit');assert.ok(allowed);assert.equal(admitted.get(u.key),digest(receipt));
   u.admission_identity_sha256=digest(receipt);u.validated_identity_sha256=digest(identity);
   if(!shadowed.has(u.key)){u.status='shadow';u.fresh_shadow_sha256=u.object_sha256;u.compile_ms=1;shadowed.add(u.key);}
  }
 }
}
const result=verifyLane(out,current,'reuse',scope);
assert.equal(result.totals.links,60);assert.equal(result.totals.logical,605);
assert.equal(result.totals.shadows,43);assert.equal(result.totals.hits,91);assert.equal(result.totals.physicalCompilations,514);
assert.equal(result.totals.strictClang,289);assert.equal(result.totals.strictPthread,78);
function mutated(change){const x=structuredClone(out);change(x);assert.throws(()=>verifyLane(x,current,'reuse',scope));}
const first=(x,status)=>x.records.flatMap(r=>r.learner_object_trial.units).find(u=>u.status===status);
mutated(x=>{const s=first(x,'shadow');s.status='hit';s.compile_ms=0;delete s.fresh_shadow_sha256;});
mutated(x=>{first(x,'shadow').fresh_shadow_sha256='0'.repeat(64);});
mutated(x=>{first(x,'hit').admission_identity_sha256='0'.repeat(64);});
mutated(x=>{first(x,'hit').guest_sha256='0'.repeat(64);});
mutated(x=>{first(x,'hit').toolchain_runtime_sha256='0'.repeat(64);});
mutated(x=>{first(x,'hit').site_sha256='0'.repeat(64);});
mutated(x=>{x.records.find(r=>r.project==='tinydb-service').learner_object_trial.preprocess_attempts=1;});
mutated(x=>{x.records[0].test_exit=0;});
mutated(x=>{x.records.pop();});
mutated(x=>{x.records[0].input_sha256[x.records[0].inputs[0]]='0'.repeat(64);});
console.log('PASS SYNTHETIC current F5 60/605 profile, current shadow-before-hit/guest/runtime/source/role/missing/exit controls. Counts are fixture only:',result.totals);
