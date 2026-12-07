"""Local actual C fixture for current independent receipt, never guest evidence."""
from pathlib import Path
import tempfile,os,stat,json,uuid,sys,shutil,importlib
from contextlib import contextmanager
import hashlib
def need(ok,msg):
    if not ok:raise AssertionError(msg)
def rejects(f,match):
    try:f()
    except (ValueError,KeyError,OSError) as e:
        need(match in str(e),f"wrong refusal: {e}")
    else:raise AssertionError("negative control passed")
@contextmanager
def scope():
    cache=Path("/tmp")/("foundry-learner-trial-"+uuid.uuid4().hex);cache.mkdir(mode=0o700)
    profile=Path("/tmp")/("foundry-project-profile-"+uuid.uuid4().hex+".jsonl")
    fd=os.open(profile,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600);os.close(fd)
    try:yield cache,profile
    finally:shutil.rmtree(cache);profile.unlink()
def local(helpers):
    saved=dict(os.environ);cwd=Path.cwd()
    with tempfile.TemporaryDirectory(prefix="actual-receipt-fixture-") as tmp:
        root=Path(tmp)
        # Only local fixture changes exact guest cwd guard and allowed input
        # identities to actual local fixture compiler observations. The real
        # trial helper still pins exact actual historical guest identity set.
        source=Path(helpers,"learner_object_trial.py").read_text()
        source=source.replace('if current_cwd != "/root/work/c-foundry":',f'if current_cwd != {str(root)!r}:')
        (root/"learner_object_trial.py").write_text(source)
        (root/"scratch_project_profile.py").write_bytes(Path(helpers,"scratch_project_profile.py").read_bytes())
        sys.path.insert(0,str(root));os.chdir(root)
        try:
            import learner_object_trial as helper
            from learner_object_trial import receipt_digest,validated_identity,read_admitted_profile
            from scratch_project_profile import execute_project
            a=root/"unit.c";b=root/"caller.c";marker=root/"ran";runtime=root/"value";binary=root/"binary"
            a.write_text("int f(void){return 11;}\n")
            b.write_text('#include <stdio.h>\nint f(void);\nint main(void){int n;FILE *in=fopen('+json.dumps(str(runtime))+', "r");if(!in)return 2;if(fscanf(in,"%d",&n)!=1){fclose(in);return 3;}fclose(in);FILE *out=fopen('+json.dumps(str(marker))+', "w");if(!out)return 4;fprintf(out,"%d\\n",f()+n);return fclose(out)!=0;}\n')
            flags=helper.BASE_FLAGS+["-I",str(root)];paths=[str(a),str(b)];inputs=["unit.c","caller.c"]
            def setup(cache,profile,role="starter"):
                os.environ["FOUNDRY_PROJECT_PROFILE_FILE"]=str(profile);os.environ[helper.ENV]=str(cache);os.environ[helper.ROLE]=role
                os.environ["FOUNDRY_LEARNER_GUEST_LOCK"]=helper.GUEST_LOCK;os.environ["FOUNDRY_LEARNER_SITE"]="a"*64
                os.environ.pop("FOUNDRY_RESTORED_OBJECT_DIR",None)
                helper.APPROVED=frozenset()
            def run(profile,expected,statuses,*,compiler="gcc",selected=flags,reference=False,sanitize=False,project="tinydb-app"):
                if marker.exists():marker.unlink()
                runtime.write_text(str(expected-11))
                result=execute_project([compiler]+selected+paths+["-o",str(binary)],binary,project=project,reference=reference,
                    compiler=[compiler],inputs=inputs,source_paths=paths,flags=selected,sanitize=sanitize,root=root,project_folder=root)
                need(result.returncode==0 and marker.read_text()==str(expected)+"\n","actual fresh link/runtime mismatch")
                r=json.loads(profile.read_text().splitlines()[-1]);p=r["learner_object_trial"]
                need([u["status"] for u in p["units"]]==statuses,"wrong actual current compiler hit/miss/fallback")
                need(r["compile_exit"]==0 and r["test_exit"]==0 and p["linked"],"missing current fresh link/test")
                return r
            def approve(r):
                p=r["learner_object_trial"]
                helper.APPROVED=frozenset(receipt_digest(validated_identity(p["role"],u["input"],r["input_sha256"][u["input"]],r["flags"],u,str(root))) for u in p["units"])
            with scope() as (cache,profile):
                setup(cache,profile)
                # An identity not actually previously approved always compiles.
                first=run(profile,12,["miss","miss"]);need(not list(cache.iterdir()),"unproved identity cached")
                second=run(profile,13,["miss","miss"])
                approve(second)
                third=run(profile,14,["miss","miss"])
                shadow=run(profile,15,["shadow","shadow"])
                need(all(u["fresh_shadow_sha256"]==u["object_sha256"] for u in shadow["learner_object_trial"]["units"]),"missing current fresh byte-shadow")
                hit0=run(profile,16,["hit","hit"])
                need(all("fresh_shadow_sha256" not in u for u in hit0["learner_object_trial"]["units"]),"subsequent hit unexpectedly shadow compiled")
                prior=profile.read_bytes();records=[json.loads(l) for l in prior.splitlines()]
                for r in records:
                    for u in r["learner_object_trial"]["units"]:
                        if u["status"]=="shadow":u["fresh_shadow_sha256"]="0"*64
                profile.write_text("".join(json.dumps(r)+"\n" for r in records))
                rejects(lambda:read_admitted_profile(profile,cache.name,str(root)),"wrong current-key shadow receipt")
                profile.write_bytes(prior)

                # Test outcome has no role in admission digest. Local fixture
                # intentionally changes only prior outcome field and ledger is identical.
                before=read_admitted_profile(profile,cache.name,str(root))
                records=[json.loads(l) for l in profile.read_text().splitlines()]
                for r in records:r["test_exit"]=99
                profile.write_text("".join(json.dumps(r)+"\n" for r in records))
                need(read_admitted_profile(profile,cache.name,str(root))==before,"test outcome was read as cache identity")
                fourth=run(profile,17,["hit","hit"])
                # Simple corrupt object bytes cause a fresh original-source miss,
                # which must still match the independently admitted earlier hash.
                key=fourth["learner_object_trial"]["units"][0]["key"]
                (cache/(key+".o")).write_bytes(b"ordinary corruption")
                current=run(profile,18,["miss","hit"])
                need(current["learner_object_trial"]["units"][0]["object_sha256"]==before[0][key]["object_sha256"],"fresh actual recompilation changed prior exact object")
                # Role remains part of env identity; no cross-role reuse.
                os.environ[helper.ROLE]="edited"
                run(profile,19,["miss","miss"])
                os.environ["FOUNDRY_LEARNER_GUEST_LOCK"]="0"*64
                changed=run(profile,20,["fallback","fallback"])
                need(changed["learner_object_trial"]["reason"]=="ValueError","wrong guest lock must be strict fallback")
            with scope() as (cache,profile):
                setup(cache,profile)
                first=run(profile,20,["miss","miss"]);approve(first)
                run(profile,21,["miss","miss"]);run(profile,22,["shadow","shadow"]);hit=run(profile,23,["hit","hit"])
                key=hit["learner_object_trial"]["units"][0]["key"]
                (cache/(key+".o")).write_bytes(b"coherent wrong private object")
                (cache/(key+".json")).write_text(json.dumps({"key":key,"sha256":hashlib.sha256(b"coherent wrong private object").hexdigest()}))
                marker.unlink()
                rejects(lambda:run(profile,22,["hit","hit"]),"disagrees with independent current compiler admission")
                need(not marker.exists(),"coherent corruption executed stale/new test")
            with scope() as (cache,profile):
                setup(cache,profile)
                first=run(profile,30,["miss","miss"]);approve(first)
                run(profile,31,["miss","miss"]);original=profile.read_bytes()
                profile.chmod(0o644)
                rejects(lambda:read_admitted_profile(profile,cache.name,str(root)),"ownership/mode")
                profile.chmod(0o600)
                profile.write_bytes(original[:-1]);rejects(lambda:read_admitted_profile(profile,cache.name,str(root)),"incomplete")
                records=[json.loads(l) for l in original.splitlines()];records[-1]["learner_object_trial"]["units"][0]["object_sha256"]="a"*64
                profile.write_text("".join(json.dumps(r)+"\n" for r in records))
                rejects(lambda:read_admitted_profile(profile,cache.name,str(root)),"admission digest")
            with scope() as (cache,profile):
                setup(cache,profile)
                # Ineligible actual strict calls never consult receipt or admit.
                first=run(profile,40,["fallback","fallback"],reference=True)
                need(first["learner_object_trial"]["preprocess_attempts"]==0 and not list(cache.iterdir()),"reference admitted")
                first=run(profile,41,["fallback","fallback"],selected=flags+["-fsanitize=undefined"],sanitize=True)
                first=run(profile,42,["fallback","fallback"],selected=flags+["-pthread"],project="tinydb-coordinator")
                if shutil.which("clang"):first=run(profile,43,["fallback","fallback"],compiler="clang")
                else:
                    need(not helper.eligible(["clang"],flags,False,False,"tinydb-app"),"Clang is eligible")
                    print("SKIP local actual Clang compiler unavailable; strict eligibility control checked")
                first=run(profile,44,["fallback","fallback"],selected=flags+["-pthread"],project="tinydb-service")
                need(not list(cache.iterdir()),"strict roles populated private cache")
            print("PASS actual local C fixture current independent admission/approved identity, fresh hit runtime, outcome ignored, ordinary corruption fresh recompile, coherent wrong object+sidecar fail before test, wrong private profile mode/content/receipt, role and actual strict GCC reference/sanitizer/pthread/service fallbacks; first current key byte shadow and later fresh hit; NOT guest/performance evidence")
        finally:
            os.chdir(cwd);os.environ.clear();os.environ.update(saved);sys.path.pop(0)
if __name__=="__main__":local(sys.argv[1])
