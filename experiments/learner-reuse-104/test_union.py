"""Local fixture only, using actual prior proof identity but synthetic trial counts/times."""
import sys,json,zipfile,importlib,math
from pathlib import Path
from copy import deepcopy
sys.path.insert(0,sys.argv[1])
from analyze import verify_union,VALIDATION
def reject(fn):
    try:fn()
    except (ValueError,KeyError,TypeError):return
    raise AssertionError("negative control accepted")
root=Path(sys.argv[2])
def read(key):
    with zipfile.ZipFile(root/(key+".zip")) as z:return json.loads(z.read("passed.json"))
a,b=read("uncached-pass"),read("shadow-pass")
identity={"run":"local-fixture","attempt":"1"}
for report,lane in [(a,"uncached"),(b,"reuse")]:
    report["identity"]={**identity,"lane":lane};report["validation_run"]=VALIDATION["run"]
    t=report["learner_totals"];t["shadows"]=0
    t["physicalCompilations"]=537 if lane=="uncached" else t["misses"]+t["fallback"]
    t["preprocessAttempts"]=0 if lane=="uncached" else 238
    t["profileCompileLinkMs"]=100;t["profileTestRunMs"]=1
    report["measurements"]={"stage_ms":{"bootstrap":10,"tinydb":20,"archive":30},"journey_ms":60,"host_wall_ms":70,
      "physical_learner_tus":t["physicalCompilations"],"learner_compile_link_ms":100,"learner_test_ms":1,"preprocess_attempts":t["preprocessAttempts"]}
b["learner_scope"]="foundry-learner-trial-"+"a"*32
verify_union(a,b,identity,"success")
for mutation in [
    lambda p:p["learner_totals"].update(shadows=134),
    lambda p:p["learner_totals"].update(physicalCompilations=402),
    lambda p:p["measurements"].update(physical_learner_tus=402),
    lambda p:p["measurements"].update(host_wall_ms=59),
    lambda p:p["measurements"].update(journey_ms=59),
    lambda p:p["measurements"].update(learner_compile_link_ms=float("nan")),
    lambda p:p["measurements"].update(learner_test_ms=-1),
    lambda p:p.update(validation_run=0),
    lambda p:p["archive"].update(source_sha256="0"*64),
    lambda p:p["archive"].update(sha256="0"*64),
    lambda p:p["learner_totals"].update(strictClang=254),
    lambda p:p["learner_totals"].update(starterHits=60)
]:
    bad=deepcopy(b);mutation(bad);reject(lambda:verify_union(a,bad,identity,"success"))
for result in ["failure","skipped","cancelled"]:reject(lambda:verify_union(a,b,identity,result))
print("PASS local synthetic trial union fixture rejects false physical/shadow/role counts, malformed current stage/host/compile/test measurements, prior binding and archive mismatch; NOT performance evidence")
