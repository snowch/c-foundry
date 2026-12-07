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
const APPROVED=new Set(["12d6aede36bdfb5746a95a31b4ddbfed46c6e461052861ba96451f1693e26391","17ed8109ebf3e7dbd1c11a37e97d39534ba6d5f354f1f125173a2ae424ab6f03","19e395493495e57f1b867041bf23269450dad51bfe0829473dc22ba5c2f6850d","2abedbe2865c404d7280748067bad601f568c22455204fdcf3eeb8d6953efb1e","2d3a0c051ab054b832fd43192701107051fed3717ad56d7389f9bcb21b35c299","31454e5bfd6d8a18dabf8cd03dcb07be95827073fd9467de5e62dcb307ca7b22","38351e6191e2ac24dac911c04b187edfb7b5a0c6c6e3c9964d636a758689e626","3ff3bca42d33d7264e23c2b69e1da900df4233305e7be021737f7e03c0af2d3f","4054a256daa153964680850fe66c377c4a9326c56c32a75d19d8fbb46e87bf67","457d9543d8c2d1b75355bb4d08f675a6d536c808335cd2a4910d0a1422ae1e5d","49299df5e0a9c5a099cffae0bf491abcea5d91d09e91c23777acf8cb741d1023","55664a39dfd3b735de422c0dc2345daffabb178574e4a0239956b2025fa0ede6","5cd20166402340aa7c89267ab33b61c0217337ae95a7aa36edacccdc31515f6e","62202e2766b173f8152076a566b27f95baa304bd206bb3d5914e3bfaf298720f","62721382986d12103b850b207e947cfa27113be8f3df1ffc7f0e3e3183018f1a","6385ca6de9bd0b57638867f786068c59d4e318551c321f7d96f45a1332f40e3c","689423e34e0d870c2d19d1ff752faed7e549c9c720b4a3b16b2cbb73fad71c97","6fa26ef976c2c44bb788e6bad3a5d827e0100250a439fae0f85a6166aa8f7afe","7383ecd7f1f07811c0e17447bff72905bfd0d65ced63c1aaa1e20c6c0b4609cf","75be84fe35df472bdb4e1d2eb8b7a0f831dbb8cbe14567f37653c1764f2ce7f2","7baa206e1b67436acf93a539da15833cc768df18912400e45175ab499126479c","813b16a55eb8f7a00c7c1fdc2a4bd4b4b4c693a7984ba5724c24b7746f75faea","81b1d91da295bfb555fd8ab190f9e8687da269c6d28fc7a95ce8238b0e941c75","846117e26f6367b5f9975b6a747e7e1e659cd193602dc339a6740f994c2ae3ce","909a51fc00b19e7772861eb18708291a0c0af24f72f80bd093401fb0a627451e","90eb9e98b6e3290ff0d7c9aca2e10b6786d8a09f8421a73c2a995c8ba711a076","9a62a91faa375a17b6ce25025dc20dcc0a7b9b1361fafd470f4e6d2e670b68fe","9bb076edba7f8659cdfa3c052ceb1b7be817169c1320130b5d3c10cb9f8008ef","a67ae99b2c8e64bf829d25e414225381ca4d580ce950753810a2fc63619a8ab3","a699b6d1081b6dab5ee9e5d85e9c36eb936c31e42b8f42bc71a556e3d182d8eb","b949946182eeadaa9ea5c0982e7917ec1caa5b6da55d3ff8fd80a0488ee48463","b94f640ebd2a69ab9c9f147588505342f01a0e311836879b3fc88412bd409b7c","bc9d909b54b08cc406b623633228eede551d35eef789fe827dff9e2fc5c87b1c","c0266971604ce5af3750efb934e7828c1e736b81a4bb817f7c8c786efaff8c60","c6a9cc0df767d33918c79de3e281cab59bcd985e15f9d651e50835ab071e3dec","d083ec76b2b37a5fe998c3962b7eae6c31a3c88074f946a6795a9e808147f88b","d5a6fdd113c5ec89abdbf14390328fd0427975fba42877909907e5d32d1bc2f3","d5a8e077458fc90adee4722a3c107eb1f883c09d84b1f06cc5a88821ce6c957d","d6463c2b966ffa710b95e1e5140ae535e1618b66b284619c4a8e7869ac4b650d","e6b59bce6b5bd2d3a3de7045553870354a5b81790c76f43d8e589d9ff9889211","e9b38300605bc3f995c2e41b4af15bb1818a80d0511f1105bf157ddb45545f39","eaa6105f31d491470ba10c9729f0dc954264ce669926352c14dd92aa55ecd531","f87051efe1fd0cb9294338d1d4bfd44e9ee39e6049b35a47d7fd79366d0e27b1"]);
const digest=x=>sha(JSON.stringify(sorted(x)));
function validatedIdentity(role,r,u){
 return {role,input:u.input,input_sha256:r.input_sha256[u.input],flags:r.flags,cwd:'/root/work/c-foundry',
         target:u.target,toolchain_sha256:u.toolchain_sha256,dependency_count:u.dependency_count,
         dependency_sha256:u.dependency_sha256,preprocessed_sha256:u.preprocessed_sha256};
}
function currentReceipt(scope,role,r,u){
 return {...validatedIdentity(role,r,u),scope,key:u.key,environment_sha256:u.environment_sha256,object_sha256:u.object_sha256,
         guest_sha256:u.guest_sha256,guest_lock_sha256:u.guest_lock_sha256,site_sha256:u.site_sha256,toolchain_runtime_sha256:u.toolchain_runtime_sha256};
}
function verifyLane(report,historical,lane,scope){
 assert.ok(['uncached','reuse'].includes(lane));
 assert.equal(report.phase,'learner');assert.equal(historical.phase,'learner');
 // The supplied aggregate is evidence, not authority: recompute every
 // field from actual current records and reject any mismatch (also history).
 const historicalVerified=verifyProfile(jsonl(historical.records),restoredModules,'learner');
 const currentVerified=verifyProfile(jsonl(report.records),restoredModules,'learner');
 assert.deepEqual(historical,historicalVerified,'Historical raw profile aggregate differs from recomputed records');
 assert.deepEqual(report,currentVerified,'Actual current raw profile aggregate differs from recomputed records');
 assert.equal(report.records.length,60);assert.equal(report.totals.linkedInvocations,60);assert.equal(report.totals.translationUnits,605);
 assert.deepEqual(report.records.map(exactRecord),historical.records.map(exactRecord),'Actual exact source/role/path/flag/exit differs from verified historical learner profile');
 const signature=sha(JSON.stringify(report.records.map(exactRecord)));
 const totals={links:0,logical:0,misses:0,hits:0,shadows:0,fallback:0,starterHits:0,editedHits:0,strictClang:0,strictPthread:0};
 const admitted=new Map(),shadowed=new Set();
 let guestIdentity,toolchainRuntimeIdentity;
 if(lane==='reuse')assert.match(scope,/^foundry-learner-trial-[0-9a-f]{32}$/);else assert.equal(scope,null);
 for(const r of report.records){
  totals.links++;totals.logical+=r.inputs.length;
  assert.equal(r.object_reuse,undefined,'Restored cache may not participate in learner proof');
  assert.equal(r.reference,false);assert.equal(r.sanitize,false);
  const p=r.learner_object_trial;
  if(lane==='uncached'){assert.equal(p,undefined);continue;}
  const role=r.test_exit===0?'edited':'starter';
  assert.equal(p.schema,1);assert.equal(p.scope,scope);assert.equal(p.role,role);assert.equal(p.trial_only,true);
  assert.equal(p.linked,true);assert.equal(p.units.length,r.inputs.length);
  const clang=r.compiler[0]==='clang',pthread=['tinydb-coordinator','tinydb-journal-owner','tinydb-service'].includes(r.project);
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
  assert.ok(Number.isFinite(p.receipt_read_ms)&&p.receipt_read_ms>=0);
  for(const [i,u] of p.units.entries()){
   assert.equal(u.input,r.inputs[i]);
   for(const key of ['key','dependency_sha256','preprocessed_sha256','toolchain_sha256','environment_sha256','object_sha256','guest_sha256','guest_lock_sha256','site_sha256','toolchain_runtime_sha256'])hex(u[key]);
   assert.equal(u.guest_lock_sha256,'ebfaad8e21e05c33cd79469a5f0dbd80ca70ca8865be8b25b7790933a4cfbc4e');
   assert.equal(u.site_sha256,process.env.LEARNER_104_SITE);
   guestIdentity??=u.guest_sha256;toolchainRuntimeIdentity??=u.toolchain_runtime_sha256;
   assert.equal(u.guest_sha256,guestIdentity);assert.equal(u.toolchain_runtime_sha256,toolchainRuntimeIdentity);
   assert.ok(Number.isInteger(u.dependency_count)&&u.dependency_count>0);
   assert.match(u.target,/^[a-zA-Z0-9_.-]+$/);
   assert.ok(Number.isFinite(u.preprocess_ms)&&u.preprocess_ms>=0);
   assert.ok(Number.isFinite(u.compile_ms)&&u.compile_ms>=0);
   const identity=digest(currentReceipt(scope,role,r,u));
   if(['hit','shadow'].includes(u.status)){
    assert.equal(u.admitted,true);
    assert.equal(admitted.get(u.key),identity,'No prior exact same-role admitted miss');
    if(u.status==='shadow'){
     assert.ok(!shadowed.has(u.key),'Duplicate current first-hit shadow');
     hex(u.fresh_shadow_sha256);assert.equal(u.fresh_shadow_sha256,u.object_sha256);
     shadowed.add(u.key);totals.shadows++;
    }else{
     assert.equal(u.compile_ms,0);assert.equal(u.fresh_shadow_sha256,undefined);
     assert.ok(shadowed.has(u.key),'Current key not freshly shadow-proven');
    }
    hex(u.admission_identity_sha256);assert.equal(u.admission_identity_sha256,identity,'Independent current compiler admission digest differs');
    hex(u.validated_identity_sha256);assert.equal(u.validated_identity_sha256,digest(validatedIdentity(role,r,u)));
    assert.ok(APPROVED.has(u.validated_identity_sha256),'Hit not in prior actual validated exact input identity scope');
    if(u.status==='hit'){totals.hits++;if(role==='starter')totals.starterHits++;else totals.editedHits++;}
   }else{
    assert.equal(u.status,'miss');assert.equal(typeof u.admitted,'boolean');
    assert.equal(u.fresh_shadow_sha256,undefined);
    assert.equal(u.validated_identity_sha256,undefined);
    if(u.admitted){
     assert.ok(APPROVED.has(digest(validatedIdentity(role,r,u))),'Admitted miss outside prior approved input identity');
     hex(u.admission_identity_sha256);assert.equal(u.admission_identity_sha256,identity);
     if(admitted.has(u.key))assert.equal(admitted.get(u.key),identity,'Recompiled same-key object differs');
     admitted.set(u.key,identity);
    }else{assert.equal(u.admission_identity_sha256,undefined);admitted.delete(u.key);shadowed.delete(u.key);}

    totals.misses++;
   }
  }
 }
 if(lane==='reuse'){
  assert.equal(totals.hits+totals.shadows+totals.misses+totals.fallback,605);
  assert.ok(totals.shadows>0,'No current fresh byte-shadow evidence');
  assert.equal(totals.strictClang,289);assert.equal(totals.strictPthread,78);
  assert.ok(totals.starterHits>0&&totals.editedHits>0,'Actual approved current reuse is absent from a role');
 }
 totals.physicalCompilations=lane==='uncached'?605:totals.shadows+totals.misses+totals.fallback;
 totals.preprocessAttempts=report.records.reduce((n,r)=>n+(r.learner_object_trial?.preprocess_attempts||0),0);
 totals.profileCompileLinkMs=currentVerified.totals.compileLinkMs;
 totals.profileTestRunMs=currentVerified.totals.testRunMs;
 assert.ok(Number.isFinite(totals.profileCompileLinkMs)&&totals.profileCompileLinkMs>=0);
 assert.ok(Number.isFinite(totals.profileTestRunMs)&&totals.profileTestRunMs>=0);
 return {signature,totals};
}
module.exports={verifyLane,exactRecord,sha};
