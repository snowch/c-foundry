"""Derive optional reuse-trial scratch files from exact validated shadow experiment.

No tracked baseline/previous experiment changes. Only the per-hit operation and
supplemental receipts/measurement differ; original genuine guest work remains.
"""
from pathlib import Path
import sys,subprocess,json,hashlib,re
from verify_validation import exact_old,LOCK
HERE=Path(__file__).resolve().parent
def once(s,a,b):
    assert s.count(a)==1,(s.count(a),a[:120])
    return s.replace(a,b)
def trial_modes(s):
    return (s.replace("foundry-learner-proof-","foundry-learner-trial-")
            .replace("FOUNDRY_LEARNER_OBJECT_EXPERIMENT_DIR","FOUNDRY_LEARNER_OBJECT_TRIAL_DIR")
            .replace("FOUNDRY_LEARNER_OBJECT_EXPERIMENT_ROLE","FOUNDRY_LEARNER_OBJECT_TRIAL_ROLE")
            .replace("learner_object_proof","learner_object_trial"))
def helpers(old,baseline,out,approved):
    subprocess.run([sys.executable,str(old/"build_helpers.py"),str(baseline),str(out)],check=True)
    original=out/"learner_object_proof.py"
    s=trial_modes(original.read_text())
    # Original generated helper filename/import renamed, but source C unchanged.
    s=once(s,'"""LOCAL validation-only experiment; separate learner scope, fresh shadow compile each hit."""','"""Separate optional exact learner reuse trial; private current compiler receipts, no shadow compile or outcome cache."""')
    s=once(s,'ENV = "FOUNDRY_LEARNER_OBJECT_TRIAL_DIR"',(HERE/"receipt_support.py").read_text()+'\nAPPROVED = frozenset('+repr(approved)+')\nENV = "FOUNDRY_LEARNER_OBJECT_TRIAL_DIR"')
    s=once(s,'evidence["validation_only"] = True','evidence["trial_only"] = True')
    s=once(s,'    evidence["mode"] = "objects"','''    # Read ONLY current private earlier compiler/link admission evidence. The
    # profile file is independently written by the actual project runner.
    started = time.monotonic_ns()
    current_cwd = str(Path.cwd().resolve())
    if current_cwd != "/root/work/c-foundry":
        raise ValueError("wrong exact actual guest compiler cwd")
    admitted = read_admitted_profile(os.environ["FOUNDRY_PROJECT_PROFILE_FILE"], cache.name, current_cwd)
    evidence["receipt_read_ms"] = (time.monotonic_ns()-started)/1_000_000
    evidence["mode"] = "objects"''')
    start=s.index('            existing = cached_object(cache, key)')
    end=s.index('            else:\n                # Compile original C',start)
    s=s[:start]+'''            source_digest = file_sha(source)
            proof_identity = receipt_digest(validated_identity(evidence["role"], name, source_digest, flags, record, current_cwd))
            prior = admitted.get(key)
            existing = cached_object(cache, key)
            if existing:
                obj, actual = existing
                current = admitted_receipt(cache.name, evidence["role"], name, source_digest, flags, record, actual, current_cwd)
                # A coherent corrupt object plus matching sidecar is NOT a
                # valid hit unless independently recorded in an earlier
                # actual current-run silent admission. Fail closed.
                if prior != current:
                    raise ValueError("private object/sidecar disagrees with independent current compiler admission")
                if proof_identity not in APPROVED:
                    # Not actually shadow-proven for this exact input/compiler
                    # identity in the prior validation run: compile original C.
                    existing = None
                    record["unproved_prior_identity"] = True
            if existing:
                record.update(status="hit", admitted=True)
                record["admission_identity_sha256"] = receipt_digest(prior)
                record["validated_identity_sha256"] = proof_identity
''' +s[end:]
    s=once(s,'                actual = file_sha(output)\n                if not output.stat().st_size:', '''                actual = file_sha(output)
                current = admitted_receipt(cache.name, evidence["role"], name, source_digest, flags, record, actual, current_cwd)
                if prior is not None and prior != current:
                    raise ValueError("fresh recompile differs from independent earlier same-key admission")
                if not output.stat().st_size:''')
    s=once(s,'                    record["admitted"] = True\n            record["object_sha256"] = actual','''                    record["admitted"] = True
                    record["admission_identity_sha256"] = receipt_digest(current)
            record["object_sha256"] = actual''')
    (out/"learner_object_trial.py").write_text(s)
    original.unlink()
    p=out/"scratch_project_profile.py";s=trial_modes(p.read_text())
    s=once(s,'if os.environ.get("FOUNDRY_RESTORED_OBJECT_DIR"):','if os.environ.get("FOUNDRY_RESTORED_OBJECT_DIR") or os.environ.get("FOUNDRY_LEARNER_OBJECT_EXPERIMENT_DIR"):')
    p.write_text(s)
def runner(old,baseline,approved):
    subprocess.run([sys.executable,str(old/"generate.py"),str(baseline)],check=True)
    tests=baseline/"tests"
    p=tests/"learner-104-run.cjs";s=trial_modes(p.read_text())
    s=once(s,"   cumulativeProfile=await startProjectProfile(send,frame);","   cumulativeProfile=await startProjectProfile(send,frame);\n   await experiment.bindProfile(cumulativeProfile);")
    # Same bounded learner wait budget in BOTH optional lanes; original fresh
    # restored contracts unchanged. No timing result implied by capacity.
    s,n=re.subn(r"timeout:\(process\.env\.LEARNER_104_LANE==='shadow'\?(\d+):\d+\)",r"timeout:\1",s);assert n>0
    p.write_text(s)
    p=tests/"learner-104-evidence.cjs";s=p.read_text();s=once(s,"if(process.env.LEARNER_104_LANE==='shadow'&&fields.project","if(fields.project");p.write_text(s)
    p=tests/"learner-104-transport.cjs";s=trial_modes(p.read_text()).replace("'shadow'","'reuse'")
    s=once(s," async function send(command){",''' async function bindProfile(file){
  assert.equal(active,true);
  assert.match(file,/^\\/tmp\\/foundry-project-profile-[a-f0-9]{32}\\.jsonl$/);
  // Both lanes create the original current profile privately before first
  // make invocation; candidate uses only earlier compiler receipt fields.
  await controls('private_admission_profile',`test "$FOUNDRY_PROJECT_PROFILE_FILE" = '${file}' && python3 -c 'import os,sys,stat; p=sys.argv[1]; fd=os.open(p,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600); os.close(fd); s=os.lstat(p); assert stat.S_ISREG(s.st_mode) and stat.S_IMODE(s.st_mode)==0o600 and s.st_uid==os.getuid() and s.st_nlink==1' '${file}'`);
 }
 async function send(command){''')
    s=once(s," return {begin,send,finish};"," return {begin,bindProfile,send,finish};")
    s=once(s,"console.log('Learner validation-only proof completed all actual fresh learner links/tests '","console.log('Optional learner reuse trial completed all actual fresh learner links/tests '")
    p.write_text(s)
    p=tests/"learner-104-verify-profile.cjs";s=trial_modes(p.read_text()).replace("'shadow'","'reuse'")
    s=once(s,"const exactRecord=r=>sorted(Object.fromEntries(fields.map(f=>[f,r[f]])));",'''const exactRecord=r=>sorted(Object.fromEntries(fields.map(f=>[f,r[f]])));
const APPROVED=new Set('''+json.dumps(approved,separators=(",",":"))+''');
const digest=x=>sha(JSON.stringify(sorted(x)));
function validatedIdentity(role,r,u){
 return {role,input:u.input,input_sha256:r.input_sha256[u.input],flags:r.flags,cwd:'/root/work/c-foundry',
         target:u.target,toolchain_sha256:u.toolchain_sha256,dependency_count:u.dependency_count,
         dependency_sha256:u.dependency_sha256,preprocessed_sha256:u.preprocessed_sha256};
}
function currentReceipt(scope,role,r,u){
 return {...validatedIdentity(role,r,u),scope,key:u.key,environment_sha256:u.environment_sha256,object_sha256:u.object_sha256};
}''')
    s=once(s,"assert.equal(p.validation_only,true);","assert.equal(p.trial_only,true);")
    s=once(s,"  assert.ok(Number.isFinite(p.link_ms)&&p.link_ms>=0);","  assert.ok(Number.isFinite(p.link_ms)&&p.link_ms>=0);\n  assert.ok(Number.isFinite(p.receipt_read_ms)&&p.receipt_read_ms>=0);")
    a="""   const identity=JSON.stringify([scope,role,u.input,r.input_sha256[u.input],r.flags,u.target,u.toolchain_sha256,u.environment_sha256,u.dependency_count,u.dependency_sha256,u.preprocessed_sha256,u.object_sha256]);"""
    s=once(s,a,"   const identity=digest(currentReceipt(scope,role,r,u));")
    a='''    hex(u.fresh_shadow_sha256);assert.equal(u.fresh_shadow_sha256,u.object_sha256,'Fresh independently compiled original C object differs');
    totals.hits++;totals.shadows++;if(role==='starter')totals.starterHits++;else totals.editedHits++;'''
    b='''    assert.equal(u.fresh_shadow_sha256,undefined,'Performance trial must not claim shadow compile');
    hex(u.admission_identity_sha256);assert.equal(u.admission_identity_sha256,identity,'Independent current compiler admission digest differs');
    hex(u.validated_identity_sha256);assert.equal(u.validated_identity_sha256,digest(validatedIdentity(role,r,u)));
    assert.ok(APPROVED.has(u.validated_identity_sha256),'Hit not in prior actual validated exact input identity scope');
    totals.hits++;if(role==='starter')totals.starterHits++;else totals.editedHits++;'''
    s=once(s,a,b)
    a='''    if(u.admitted)admitted.set(u.key,identity);else admitted.delete(u.key);'''
    b='''    assert.equal(u.validated_identity_sha256,undefined);
    if(u.admitted){
     hex(u.admission_identity_sha256);assert.equal(u.admission_identity_sha256,identity);
     if(admitted.has(u.key))assert.equal(admitted.get(u.key),identity,'Recompiled same-key object differs');
     admitted.set(u.key,identity);
    }else{assert.equal(u.admission_identity_sha256,undefined);admitted.delete(u.key);}
'''
    s=once(s,a,b)
    s=once(s,"assert.equal(totals.shadows,totals.hits);","assert.equal(totals.shadows,0);")
    s=once(s,"'Actual shadow validation is absent from a role'","'Actual approved current reuse is absent from a role'")
    # Additional measurement only; original current compiler and runtime counts
    # continue to be verified independently by original profile verifier.
    s=once(s," return {signature,totals};",''' totals.physicalCompilations=lane==='uncached'?537:totals.misses+totals.fallback;
 totals.preprocessAttempts=report.records.reduce((n,r)=>n+(r.learner_object_trial?.preprocess_attempts||0),0);
 totals.profileCompileLinkMs=report.totals.compileLinkMs;
 totals.profileTestRunMs=report.totals.testRunMs;
 assert.ok(Number.isFinite(totals.profileCompileLinkMs)&&totals.profileCompileLinkMs>=0);
 assert.ok(Number.isFinite(totals.profileTestRunMs)&&totals.profileTestRunMs>=0);
 return {signature,totals};''')
    p.write_text(s)
def analyzer(old,out):
    out.mkdir(parents=True,exist_ok=True)
    for f in ["prepare.py","lock.json"]:(out/f).write_bytes((old/f).read_bytes())
    (out/"validation-lock.json").write_bytes((HERE/"validation-lock.json").read_bytes())
    s=trial_modes((old/"analyze.py").read_text()).replace('"shadow"','"reuse"')
    s=once(s,'from prepare import LOCK,PROJECTS,need,digest','from prepare import LOCK,PROJECTS,need,digest\nimport math\nVALIDATION=json.loads((Path(__file__).resolve().parent/"validation-lock.json").read_text())')
    s=once(s,'need(profile["totals"]["hits"]==profile["totals"]["shadows"] and profile["totals"]["starterHits"]>0 and profile["totals"]["editedHits"]>0,','need(profile["totals"]["shadows"]==0 and profile["totals"]["starterHits"]>0 and profile["totals"]["editedHits"]>0,')
    s=once(s,'"missing validation-only actual shadows"','"missing actual approved current reuse evidence"')
    s=once(s,'"learner_object_trial" not in record,','"learner_object_trial" not in record and "learner_object_proof" not in record,')
    s=once(s,'controls+=["original_archive_helpers"]','controls+=["private_admission_profile","original_archive_helpers"] if expected_lane=="uncached" else ["original_archive_helpers"]')
    s=once(s,'controls+=["install_experimental_helpers","private_learner_scope","restore_original_helpers"]','controls+=["install_experimental_helpers","private_learner_scope","private_admission_profile","restore_original_helpers"]')
    s=once(s,'    need(re.fullmatch(r"[0-9a-f]{64}",site),"bad actual site fingerprint")','''    need(site==VALIDATION["site"] and profile["signature"]==VALIDATION["profile_signature"],"current exact actual site/profile differs from validated prior scope")
    stages={s["name"]:s["elapsedMs"] for s in journey["stages"]}
    need(all(type(v) is int and v>=0 for v in stages.values()),"invalid real actual stage wall measurements")
    host_wall=read(exp/"host-wall.json")
    need(host_wall["exit"]==0 and type(host_wall["elapsed_ms"]) is int and host_wall["elapsed_ms"]>=sum(stages.values()),
         "invalid complete actual guest host wall measurement")
    measurements={"stage_ms":stages,"journey_ms":sum(stages.values()),"host_wall_ms":host_wall["elapsed_ms"],
                  "physical_learner_tus":profile["totals"]["physicalCompilations"],
                  "learner_compile_link_ms":profile["totals"]["profileCompileLinkMs"],
                  "learner_test_ms":profile["totals"]["profileTestRunMs"],
                  "preprocess_attempts":profile["totals"]["preprocessAttempts"]}
''')
    s=once(s,'"restored_contracts":16,"restored_logical":149,"restored_links":16,"offline":True}', '"restored_contracts":16,"restored_logical":149,"restored_links":16,"offline":True,"validation_run":VALIDATION["run"],"measurements":measurements}')
    s=once(s,'need(shadow["hits"]+shadow["misses"]+shadow["fallback"]==537 and shadow["hits"]==shadow["shadows"]>0','need(shadow["hits"]+shadow["misses"]+shadow["fallback"]==537 and shadow["hits"]>0 and shadow["shadows"]==0')
    s=once(s,'         "inconsistent actual shadow/miss/strict fallback or role counts")','''         "inconsistent actual hit/miss/strict fallback or role counts")
    for report in (a,b):
        t=report["learner_totals"];m=report["measurements"]
        need(report["validation_run"]==VALIDATION["run"] and report["site"]==VALIDATION["site"] and
             report["learner_profile_signature"]==VALIDATION["profile_signature"],"wrong prior validated exact scope binding")
        need(type(t["physicalCompilations"]) is int and type(t["preprocessAttempts"]) is int and t["preprocessAttempts"]>=0,
             "invalid physical compile/preprocess counts")
        expected_physical=537 if report["identity"]["lane"]=="uncached" else t["misses"]+t["fallback"]
        need(t["physicalCompilations"]==m["physical_learner_tus"]==expected_physical and m["preprocess_attempts"]==t["preprocessAttempts"],
             "inconsistent actual physical compilation count")
        need(set(m["stage_ms"])=={"bootstrap","tinydb","archive"} and all(type(v) is int and v>=0 for v in m["stage_ms"].values()) and
             m["journey_ms"]==sum(m["stage_ms"].values()) and type(m["host_wall_ms"]) is int and m["host_wall_ms"]>=m["journey_ms"],
             "invalid actual stage/complete host wall measurements")
        for measured,expected in [("learner_compile_link_ms","profileCompileLinkMs"),("learner_test_ms","profileTestRunMs")]:
            v=m[measured]
            need(type(v) in (int,float) and math.isfinite(v) and v>=0 and v==t[expected],"invalid actual compiler/test measurement")''')
    s=once(s,'root/f"learner-104-pass-{name}-{identity[\'attempt\']}"','root/f"learner-104-reuse-pass-{name}-{identity[\'attempt\']}"')
    s=once(s,'        verify_union(read_lane("uncached"),read_lane("reuse"),identity,os.environ["MATRIX_RESULT"])','''        a,b=read_lane("uncached"),read_lane("reuse")
        verify_union(a,b,identity,os.environ["MATRIX_RESULT"])
        print("ACTUAL separate runner measurements (descriptive, not causal):",json.dumps({"uncached":a["measurements"],"reuse":b["measurements"]},sort_keys=True))''')
    s=once(s,'        print("PASS two independent actual guest learners: exact 56/537 each, shadow byte-equivalence and fresh original restore; no speed/adoption claim.")','        print("PASS optional actual reuse trial equivalence and complete original fresh restores; one separate-runner sample is not causal or adoption evidence.")')
    (out/"analyze.py").write_text(s)
def main():
    old=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]).resolve();exact_old(old)
    analyzer(old,out)
    if len(sys.argv)>3:
        baseline=Path(sys.argv[3]).resolve();approved_file=Path(sys.argv[4]);approved=json.loads(approved_file.read_text())
        assert len(approved)==LOCK["approved_count"] and hashlib.sha256(approved_file.read_bytes()).hexdigest()==LOCK["approved_sha256"]
        helpers(old,baseline,out/"helpers",approved);runner(old,baseline,approved)
if __name__=="__main__":main()
