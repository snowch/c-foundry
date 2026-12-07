"""Inspect actual freshly exported UI archive and exact original restore evidence."""
from pathlib import Path
import hashlib,tarfile,io,json,os,re,sys
from prepare import LOCK,PROJECTS,need,digest
import math
VALIDATION=json.loads((Path(__file__).resolve().parent/"validation-lock.json").read_text())
# Independently read back from the exact historical artifact plus canonical
# checkout manifest. Both fresh lane source inventories must match this value.
EXACT_SOURCE_SHA256="9408868fa994c9907548d58de29d053184e4734435d9f4b466adab8d8f6e9159"
def canonical(data):
    return json.dumps(data,sort_keys=True,separators=(",",":")).encode()
def read(path):return json.loads(Path(path).read_text())
def check_archive(archive,source):
    need(100<len(archive)<=32*1024*1024,"wrong genuine UI archive size")
    expected=source["source_files"];seen=set();actual={}
    with tarfile.open(fileobj=io.BytesIO(archive),mode="r:gz") as tar:
        for member in tar:
            path=Path(member.name)
            need(path.parts and path.parts[0]=="c-foundry" and not path.is_absolute() and ".." not in path.parts
                 and path.as_posix()==member.name.rstrip("/") and path.as_posix() not in seen
                 and (member.isfile() or member.isdir()),"unexpected original work member/path type")
            seen.add(path.as_posix())
            if member.isfile():
                content=tar.extractfile(member).read()
                actual[path.relative_to("c-foundry").as_posix()]={"bytes":len(content),"sha256":digest(content)}
    expected_generated=set(source["archived_generated"]);pyc={p for p in expected_generated if p.startswith("tools/__pycache__/")}
    need(set(actual)==set(expected)|expected_generated or set(actual)==set(expected)|(expected_generated-pyc),
         "unexpected generated artifact or experimental helper/cache escaped into genuine learner archive")
    need(all(actual[p]==expected[p] for p in expected),"fresh learner archive source bytes differ from exact independently validated source + edits")
    source_sha256=digest(canonical(expected))
    need(source_sha256==EXACT_SOURCE_SHA256,"wrong independently verified full source inventory")
    return {"sha256":digest(archive),"bytes":len(archive),"source_sha256":source_sha256,"source_files":len(expected)}
def frame_identity(stage):
    return (stage.get("label"),stage.get("project"),stage.get("phase"),stage.get("compiler"))

def learner_frames(number):
    project={7:"tinydb-recovery",8:"tinydb-app",9:"tinydb-column",10:"tinydb-analytics",11:"tinydb-operators",
             12:"tinydb-transaction",13:"tinydb-coordinator",14:"tinydb-versions",15:"tinydb-journal",16:"tinydb-service"}[number]
    label="checkpoint"+str(number)
    if number==7:return [(label+"_gcc",project,"starter","gcc"),(label+"_clang",project,"starter","clang"),(label+"_edited",project,"edited",None)]
    return [(label+"_starter_"+cc,project,"starter",cc) for cc in ("gcc","clang")]+[(label+"_edit_source",project,"edit-source",None)]+[(label+"_edited_"+cc,project,"edited",cc) for cc in ("gcc","clang")]

def owner_frames():
    return [("journal_owner_edited_"+cc,"tinydb-journal-owner","edited",cc) for cc in ("gcc","clang")]

def restored_frames():
    return [("restored_edit_"+p,p,"edit",None) for p in PROJECTS if p!="tinydb-journal-owner"]+[("restored_contract_"+p,p,"contract",None) for p in PROJECTS]

def raw_frames(report,expected,seen):
    stages=report["stages"]
    need([frame_identity(stage) for stage in stages]==expected,"wrong exact ordered frame label/project/phase/compiler")
    need(bool(stages) and frame_identity(report["lastCompleted"])==expected[-1] and report["lastCompleted"]["exitCode"]==0,
         "wrong exact last completed frame identity")
    for stage in stages:
        begin,end=stage["begin"],stage["end"]
        match=re.fullmatch(r"__FOUNDRY_TINYDB_"+re.escape(stage["label"])+r"_([a-f0-9]{32}):BEGIN",begin)
        need(match and match[1] not in seen and end==begin.removesuffix("BEGIN")+"EXIT:","wrong current raw marker identity")
        seen.add(match[1])
        capture=stage["capture"];raw=capture["raw"]
        need(stage["exitCode"]==capture["exitCode"]==0 and not stage.get("failure") and raw.endswith("\n") and len(raw)<=65536,"incomplete or failing actual frame")
        lines=[line.removesuffix("\r") for line in raw[:-1].split("\n")]
        need(lines==[begin,*capture["lines"],end+"0"],"parsed current frame differs from raw transcript")
def lane(root,source,helper_dir,identity,site):
    exp=root/"learner-104"
    profile=read(exp/"profile-verified.json")
    expected_lane=identity["lane"]
    need(profile["lane"]==expected_lane,"wrong proof lane")
    need(re.fullmatch(r"[0-9a-f]{64}",profile["signature"]),"wrong exact profile signature")
    need(len(profile["ledger"])==60,"wrong actual learner call ledger")
    need(profile["totals"]["links"]==60 and profile["totals"]["logical"]==605,"wrong actual learner coverage")
    reread=read(exp/"raw-profile-verified.json")
    need(reread["signature"]==profile["signature"] and reread["totals"]==profile["totals"],"independent host reread omitted or differs")
    seen=set()  # One lane-wide nonce ledger; no cross-report replay.
    for n in range(7,17):
        raw_frames(read(root/("tinydb-checkpoint"+str(n)+"-framed-guest.json")),learner_frames(n),seen)
    raw_frames(read(root/"tinydb-journal-owner-framed-guest.json"),owner_frames(),seen)

    controls=["original_helpers"]
    if expected_lane=="reuse":
        controls+=["install_experimental_helpers","private_learner_scope","private_admission_profile","restore_original_helpers"]
        need(re.fullmatch(r"foundry-learner-trial-[0-9a-f]{32}",profile["scope"]),"bad learner-proof scope")
        helper_names=[("scratch_project_profile.py","tools/project_profile.py"),("learner_object_trial.py","tools/learner_object_trial.py")]
        need(len(profile["uploaded"])==2,"missing experimental helper uploads")
        for upload,(name,target) in zip(profile["uploaded"],helper_names):
            need(upload["digest"]==digest((helper_dir/name).read_bytes()) and upload["target"]==target,"wrong actual uploaded helper bytes")
        need(profile["totals"]["shadows"]>0 and profile["totals"]["starterHits"]>0 and profile["totals"]["editedHits"]>0,
             "missing actual approved current reuse evidence")
    else:
        need(profile["scope"] is None and profile["uploaded"]==[],"uncached lane did not remain original")
        need(profile["totals"]["hits"]==profile["totals"]["shadows"]==0,"uncached lane has experimental object use")
    controls+=["private_admission_profile","original_archive_helpers"] if expected_lane=="uncached" else ["original_archive_helpers"]
    need(profile["controls"]==[[p,0] for p in controls],"missing actual helper/role cleanup evidence")
    control_report=read(exp/"controls.json")
    raw_frames(control_report,[(label,None,None,None) for label in controls],seen)
    need([s["label"] for s in control_report["stages"]]==controls,"current raw helper controls differ from summary")
    need(read(exp/"release.json")["commit"]==LOCK["checkout"] and (exp/"site-before.txt").read_text()==(exp/"site-after.txt").read_text()=="site="+site+"\n","wrong current release/before-after site identity")

    need(profile["original"]==source["source_files"]["tools/project_profile.py"]["sha256"] and
         profile["restoredHelper"]==source["source_files"]["tools/project_object_reuse.py"]["sha256"],
         "original helper provenance missing")
    archive=check_archive((root/"c-work.tar.gz").read_bytes(),source)
    raw_frames(read(exp/"archive-sha.json"),[("learner_104_uploaded_archive_sha",None,None,None)],seen)
    stage=read(exp/"archive-sha.json")["stages"]
    need(len(stage)==1 and stage[0]["label"]=="learner_104_uploaded_archive_sha" and stage[0]["exitCode"]==0
         and stage[0]["archiveSha256"]==archive["sha256"]
         and "/root/c-foundry-work.tar.gz: OK" in stage[0]["capture"]["lines"],"fresh guest uploaded original archive SHA not proven")
    raw_frames(read(exp/"fresh-restored-helpers.json"),[("learner_104_fresh_restored_helpers",None,None,None)],seen)
    helper_stage=read(exp/"fresh-restored-helpers.json")["stages"]
    need(len(helper_stage)==1 and helper_stage[0]["label"]=="learner_104_fresh_restored_helpers" and helper_stage[0]["exitCode"]==0
         and helper_stage[0]["helper"]==profile["original"] and helper_stage[0]["restoredHelper"]==profile["restoredHelper"]
         and "tools/project_profile.py: OK" in helper_stage[0]["capture"]["lines"]
         and "tools/project_object_reuse.py: OK" in helper_stage[0]["capture"]["lines"],
         "original restored helper integrity/clean generated state not proven")
    journey=read(root/"c-tinydb-learner-journey.json")
    need("failure" not in journey and journey["mode"]=="tinydb-learner" and journey["kind"]=="c"
         and journey["expected"]==journey["completed"]==["bootstrap","tinydb","archive"]
         and [s["name"] for s in journey["stages"]]==["bootstrap","tinydb","archive"]
         and all(s["status"]=="success" for s in journey["stages"]),"original full journey incomplete")
    proof=read(root/"c-self-hosted.json")
    need(proof["kind"]=="c" and "failure" not in proof and proof["blocked"]==proof["failed"]==proof["errors"]==[],
         "blocked/failed browser or missing original restoration proof")
    offline=proof["offline"]
    need(offline["active"] and offline["responsesServed"]==[] and "/__offline-probe/host-origin/refused" in offline["requestsRejected"],
         "actual origin denial absent")
    samples=offline["checkpoints"]
    need([s["phase"] for s in samples]==["Before offline transition","Browser offline emulation before origin disconnect","After offline reload","Fresh guest ready","Before restored contracts","After restored contracts"],"incomplete original offline checkpoint list")
    need(samples[0].get("status")==200 and samples[0].get("body")==samples[0]["probe"] and
         all(s.get("error")=="TypeError" for s in samples[2:]),"incorrect original offline probes")
    expected_stages=["restored_edit_"+p for p in PROJECTS if p!="tinydb-journal-owner"]+["restored_contract_"+p for p in PROJECTS]
    need([(s["label"],s["exitCode"]) for s in proof["restoredTinydb"]["stages"]]==[(p,0) for p in expected_stages],
         "original whole restoration not complete")
    need(read(root/"tinydb-restored-framed-guest.json")==proof["restoredTinydb"],"standalone and embedded restored raw reports differ")
    raw_frames(proof["restoredTinydb"],restored_frames(),seen)
    restored=read(root/"tinydb-project-profile-restored.json")
    rt=restored["totals"];objects=rt["objectReuse"]
    need(restored["phase"]=="restored" and len(restored["records"])==17 and rt["translationUnits"]==166 and rt["linkedInvocations"]==objects["freshLinks"]==17,
         "original complete restored project/profile missing")
    need(re.fullmatch(r"foundry-restored-objects-[0-9a-f]{32}",objects["scope"]),"invalid original restored scope")
    need(reread["restoredScope"]==objects["scope"],"wrong independent restored scope reread")
    need(objects["fallbackUnits"]==47 and objects["freshLinks"]==17,"restored strict fallback/fresh link changed")
    for record in restored["records"]:
        need(record["compiler"]==["gcc"] and record["reference"] is False and record["sanitize"] is False
             and record["compile_exit"]==0 and record["test_exit"]==0 and "learner_object_trial" not in record and "learner_object_proof" not in record,
             "original restoration incorrectly used learner experiment")
        for name,sha in {**record["input_sha256"],**record["project_header_sha256"]}.items():
            need(source["source_files"][name]["sha256"]==sha,"original restored profile input digest changed")
    need(re.fullmatch(r"[0-9a-f]{64}",site) and profile["site"]==site and profile["guestLock"]==VALIDATION["guest_lock_sha256"] and profile["signature"]==VALIDATION["profile_signature"],"current exact actual site/profile/guest lock differs from expected scope")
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

    return {"identity":identity,"source":LOCK,"site":site,"learner_profile_signature":profile["signature"],"learner_scope":profile["scope"],
            "learner_totals":profile["totals"],"archive":archive,"uploaded_archive_sha256":stage[0]["archiveSha256"],"restored_scope":objects["scope"],
            "restored_contracts":17,"restored_logical":166,"restored_links":17,"offline":True,"validation_run":VALIDATION["run"],"measurements":measurements}
def verify_union(a,b,identity,result):
    need(result=="success","one or more actual guest lane failed/skipped/cancelled")
    for report,expected_lane in [(a,"uncached"),(b,"reuse")]:
        need(report["identity"]=={**identity,"lane":expected_lane},"wrong actual run/attempt/lane")
        need(report["source"]==LOCK and report["offline"] is True,"wrong historical binding or no actual offline evidence")
        need(report["learner_totals"]["links"]==60 and report["learner_totals"]["logical"]==605,
             "missing actual learner coverage")
        need(report["restored_contracts"]==17 and report["restored_logical"]==166 and report["restored_links"]==17,
             "missing complete original actual restoration")
        archive=report["archive"]
        need(set(archive)=={"sha256","bytes","source_sha256","source_files"} and archive["source_files"]==1465,
             "wrong full actual archive source identity or raw receipt")
        need(type(archive["bytes"]) is int and 100<archive["bytes"]<=32*1024*1024,"invalid current raw archive size")
        for sha in [report["site"],report["learner_profile_signature"],archive["source_sha256"],
                    archive["sha256"],report["uploaded_archive_sha256"]]:
            need(isinstance(sha,str) and re.fullmatch(r"[0-9a-f]{64}",sha),"malformed current exact identity")
        need(report["uploaded_archive_sha256"]==archive["sha256"],"current guest upload receipt does not match raw archive")
        need(archive["source_sha256"]==EXACT_SOURCE_SHA256,"current lane archive source inventory differs from exact historical source identities")
        need(re.fullmatch(r"foundry-restored-objects-[0-9a-f]{32}",report["restored_scope"]),"malformed fresh restored scope")
    need(a["learner_profile_signature"]==b["learner_profile_signature"] and a["site"]==b["site"] and
         a["archive"]["source_sha256"]==b["archive"]["source_sha256"],"actual learner/source/site equivalence differs")
    need(a["learner_scope"] is None and re.fullmatch(r"foundry-learner-trial-[0-9a-f]{32}",b["learner_scope"])
         and a["restored_scope"]!=b["restored_scope"],"wrong fresh independent experimental/restored scope")
    counters=("hits","misses","shadows","fallback","starterHits","editedHits","strictClang","strictPthread")
    for report in (a,b):
        t=report["learner_totals"]
        need(all(type(t[k]) is int and t[k]>=0 for k in counters),"missing or invalid actual object proof counts")
    uncached,shadow=a["learner_totals"],b["learner_totals"]
    need(all(uncached[k]==0 for k in counters),"uncached lane has experimental object proof counts")
    need(shadow["hits"]+shadow["shadows"]+shadow["misses"]+shadow["fallback"]==605 and shadow["hits"]>0 and shadow["shadows"]>0
         and shadow["starterHits"]+shadow["editedHits"]==shadow["hits"]
         and 0<shadow["starterHits"]<=119 and 0<shadow["editedHits"]<=119 and shadow["misses"]>=2
         and shadow["strictClang"]==289 and shadow["strictPthread"]==78
         and shadow["fallback"]>=shadow["strictClang"]+shadow["strictPthread"],
         "inconsistent actual hit/miss/strict fallback or role counts")
    for report in (a,b):
        t=report["learner_totals"];m=report["measurements"]
        need(report["validation_run"]==VALIDATION["run"] and
             report["learner_profile_signature"]==VALIDATION["profile_signature"],"wrong prior validated exact scope binding")
        need(type(t["physicalCompilations"]) is int and type(t["preprocessAttempts"]) is int and t["preprocessAttempts"]>=0,
             "invalid physical compile/preprocess counts")
        expected_physical=605 if report["identity"]["lane"]=="uncached" else t["shadows"]+t["misses"]+t["fallback"]
        need(t["physicalCompilations"]==m["physical_learner_tus"]==expected_physical and m["preprocess_attempts"]==t["preprocessAttempts"],
             "inconsistent actual physical compilation count")
        need(set(m["stage_ms"])=={"bootstrap","tinydb","archive"} and all(type(v) is int and v>=0 for v in m["stage_ms"].values()) and
             m["journey_ms"]==sum(m["stage_ms"].values()) and type(m["host_wall_ms"]) is int and m["host_wall_ms"]>=m["journey_ms"],
             "invalid actual stage/complete host wall measurements")
        for measured,expected in [("learner_compile_link_ms","profileCompileLinkMs"),("learner_test_ms","profileTestRunMs")]:
            v=m[measured]
            need(type(v) in (int,float) and math.isfinite(v) and v>=0 and v==t[expected],"invalid actual compiler/test measurement")
def main():
    identity={"run":os.environ["GITHUB_RUN_ID"],"attempt":os.environ["GITHUB_RUN_ATTEMPT"]}
    if sys.argv[1]=="lane":
        name=os.environ["LEARNER_104_LANE"]
        result=lane(Path(sys.argv[2]),read(sys.argv[3]),Path(sys.argv[4]),{**identity,"lane":name},os.environ["EXPECTED_SITE"])
        (Path(sys.argv[2])/"learner-104"/"passed.json").write_text(json.dumps(result,indent=2))
        print("PASS actual complete learner + original complete fresh offline restore, validation lane",name)
    else:
        need(sys.argv[1]=="union","unknown action")
        root=Path(sys.argv[2])
        read_lane=lambda name:read(root/f"learner-104-f5-pass-{name}-{identity['attempt']}"/"passed.json")
        a,b=read_lane("uncached"),read_lane("reuse")
        verify_union(a,b,identity,os.environ["MATRIX_RESULT"])
        print("ACTUAL separate runner measurements (descriptive, not causal):",json.dumps({"uncached":a["measurements"],"reuse":b["measurements"]},sort_keys=True))
        print("PASS optional actual reuse trial equivalence and complete original fresh restores; one separate-runner sample is not causal or adoption evidence.")
if __name__=="__main__":main()
