/* Supplemental validation-only exact learner evidence; original verifier stays unchanged. */
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {verifyProfile}=require('./guest-project-profile.cjs');
const {restoredModules}=require('./tinydb-guest-evidence.cjs');
const sha=x=>createHash('sha256').update(x).digest('hex');
const hex=x=>assert.match(x,/^[0-9a-f]{64}$/);
const jsonl=records=>records.map(JSON.stringify).join('\n')+'\n';
const fields=['schema','project','compiler','reference','sanitize','inputs','input_sha256','project_header_sha256','flags','compile_exit','test_exit'];
const sorted=x=>Array.isArray(x)?x.map(sorted):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,sorted(x[k])])):x;
const exactRecord=r=>sorted(Object.fromEntries(fields.map(f=>[f,r[f]])));
function verifyLane(report,historical,lane,scope){
 assert.ok(['uncached','shadow'].includes(lane));
 assert.equal(report.phase,'learner');assert.equal(historical.phase,'learner');
 verifyProfile(jsonl(historical.records),restoredModules,'learner');
 verifyProfile(jsonl(report.records),restoredModules,'learner');
 assert.equal(report.records.length,56);assert.equal(report.totals.linkedInvocations,56);assert.equal(report.totals.translationUnits,537);
 assert.deepEqual(report.records.map(exactRecord),historical.records.map(exactRecord),'Actual exact source/role/path/flag/exit differs from verified historical learner profile');
 const signature=sha(JSON.stringify(report.records.map(exactRecord)));
 const totals={links:0,logical:0,misses:0,hits:0,shadows:0,fallback:0,starterHits:0,editedHits:0,strictClang:0,strictPthread:0};
 const admitted=new Map();
 if(lane==='shadow')assert.match(scope,/^foundry-learner-proof-[0-9a-f]{32}$/);else assert.equal(scope,null);
 for(const r of report.records){
  totals.links++;totals.logical+=r.inputs.length;
  assert.equal(r.object_reuse,undefined,'Restored cache may not participate in learner proof');
  assert.equal(r.reference,false);assert.equal(r.sanitize,false);
  const p=r.learner_object_proof;
  if(lane==='uncached'){assert.equal(p,undefined);continue;}
  const role=r.test_exit===0?'edited':'starter';
  assert.equal(p.schema,1);assert.equal(p.scope,scope);assert.equal(p.role,role);assert.equal(p.validation_only,true);
  assert.equal(p.linked,true);assert.equal(p.units.length,r.inputs.length);
  const clang=r.compiler[0]==='clang',pthread=['tinydb-coordinator','tinydb-journal-owner'].includes(r.project);
  if(clang||pthread){
   assert.equal(p.mode,'fallback');assert.equal(p.preprocess_attempts,0);
   assert.equal(p.reason,'ValueError');
   if(clang)totals.strictClang+=r.inputs.length;else totals.strictPthread+=r.inputs.length;
  }
  if(p.mode==='fallback'){
   assert.ok(Number.isInteger(p.preprocess_attempts)&&p.preprocess_attempts>=0&&p.preprocess_attempts<=r.inputs.length);
   assert.equal(p.link_ms,null);assert.ok(Number.isFinite(p.fallback_compile_link_ms)&&p.fallback_compile_link_ms>=0);
   assert.deepEqual(p.units,r.inputs.map(input=>({input,status:'fallback'})));
   totals.fallback+=r.inputs.length;continue;
  }
  assert.equal(p.mode,'objects');assert.equal(r.compiler[0],'gcc');assert.ok(!pthread);assert.equal(p.preprocess_attempts,r.inputs.length);
  assert.ok(Number.isFinite(p.link_ms)&&p.link_ms>=0);
  for(const [i,u] of p.units.entries()){
   assert.equal(u.input,r.inputs[i]);
   for(const key of ['key','dependency_sha256','preprocessed_sha256','toolchain_sha256','environment_sha256','object_sha256'])hex(u[key]);
   assert.ok(Number.isInteger(u.dependency_count)&&u.dependency_count>0);
   assert.match(u.target,/^[a-zA-Z0-9_.-]+$/);
   assert.ok(Number.isFinite(u.preprocess_ms)&&u.preprocess_ms>=0);
   assert.ok(Number.isFinite(u.compile_ms)&&u.compile_ms>=0);
   const identity=JSON.stringify([scope,role,u.input,r.input_sha256[u.input],r.flags,u.target,u.toolchain_sha256,u.environment_sha256,u.dependency_count,u.dependency_sha256,u.preprocessed_sha256,u.object_sha256]);
   if(u.status==='hit'){
    assert.equal(u.admitted,true);assert.equal(u.compile_ms,0);
    assert.equal(admitted.get(u.key),identity,'No prior exact same-role admitted miss');
    hex(u.fresh_shadow_sha256);assert.equal(u.fresh_shadow_sha256,u.object_sha256,'Fresh independently compiled original C object differs');
    totals.hits++;totals.shadows++;if(role==='starter')totals.starterHits++;else totals.editedHits++;
   }else{
    assert.equal(u.status,'miss');assert.equal(typeof u.admitted,'boolean');
    assert.equal(u.fresh_shadow_sha256,undefined);
    if(u.admitted)admitted.set(u.key,identity);else admitted.delete(u.key);
    totals.misses++;
   }
  }
 }
 if(lane==='shadow'){
  assert.equal(totals.hits+totals.misses+totals.fallback,537);
  assert.equal(totals.shadows,totals.hits);
  assert.equal(totals.strictClang,255);assert.equal(totals.strictPthread,44);
  assert.ok(totals.starterHits>0&&totals.editedHits>0,'Actual shadow validation is absent from a role');
 }
 return {signature,totals};
}
module.exports={verifyLane,exactRecord,sha};
