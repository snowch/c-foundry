"""Local proof fixtures only, not actual guest or result evidence."""
from prepare import *
import sys
from union import verify
from copy import deepcopy
def reject(call):
    try: call()
    except (ValueError,KeyError,TypeError): return
    raise AssertionError("negative control unexpectedly passed")
def report(shard):
    selected=PROJECTS[:11] if shard=="early" else PROJECTS[11:]
    tus=77 if shard=="early" else 72
    scope="foundry-restored-objects-"+("a" if shard=="early" else "b")*32
    phases=["Before offline transition","Browser offline emulation before origin disconnect","After offline reload","Fresh guest ready","Before restored contracts","After restored contracts"]
    checkpoints=[dict(phase=phase,probe=f"/__offline-probe/{i}/release.json",error="TypeError") for i,phase in enumerate(phases)]
    checkpoints[0].update(status=200,body=checkpoints[0]["probe"])
    return dict(identity=dict(run="fixture",attempt="1",shard=shard),source=LOCK,archive=LOCK["archive_sha256"],
                projects=selected,stages=["fresh_starter","uploaded_archive_sha","fresh_marker_build"]+["restored_edit_"+p for p in PROJECTS[:-1]]+["restored_contract_"+p for p in selected],
                scope=scope,site="1"*64,offline=dict(active=True,responsesServed=[],requestsRejected=["/__offline-probe/host-origin/refused"],checkpoints=checkpoints),
                totals=dict(translationUnits=tus,linkedInvocations=len(selected),objectReuse=dict(scope=scope,freshLinks=len(selected),logicalUnits=tus,
                fallbackUnits=0 if shard=="early" else 30,physicalCompiledUnits=tus,hits=0,misses=tus-(0 if shard=="early" else 30))))
early,late=report("early"),report("late")
verify(early,late,"fixture","1","success")
for result in ["failure","cancelled","skipped"]: reject(lambda:verify(early,late,"fixture","1",result))
for field,value in [
    ("archive","0"*64),("site","2"*64),("scope",early["scope"]),("identity",early["identity"]),
    ("projects",late["projects"][:-1]),("stages",late["stages"][:-1]),("source",{}),
    ("offline",dict(active=True,responsesServed=["response"],requestsRejected=[],checkpoints=[])),
    ("totals",dict(translationUnits=71))]:
    wrong=deepcopy(late);wrong[field]=value
    reject(lambda:verify(early,wrong,"fixture","1","success"))
reject(lambda:verify(early,late,"wrong","1","success"))
reject(lambda:verify(early,late,"fixture","2","success"))
print("PASS synthetic aggregate fixture only: exact union and failure/identity/archive/site/scope/network/coverage mutations rejected")
if len(sys.argv)>1:
    checkout,ref,zipped=P(sys.argv[1]),sys.argv[2],P(sys.argv[3]).read_bytes()
    inspect(checkout,ref,zipped)
    reject(lambda:inspect(checkout,ref,zipped[:-1]))
    bad=bytearray(zipped);bad[500]^=1
    reject(lambda:inspect(checkout,ref,bytes(bad)))
    print("PASS actual immutable artifact checked; truncated and changed artifact rejected")
