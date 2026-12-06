"""Read-only original archive and synthetic aggregate negative controls, not guest evidence."""
from pathlib import Path
import sys,io,tarfile,json
from copy import deepcopy
from analyze import check_archive,verify_union,LOCK,EXACT_SOURCE_SHA256,need
def reject(call):
    try:call()
    except (ValueError,KeyError,TypeError):return
    raise AssertionError("negative control accepted")
def proof(lane):
    scope="foundry-learner-proof-"+"a"*32 if lane=="shadow" else None
    proposal={"hits":134,"misses":104,"shadows":134,"fallback":299,"starterHits":61,"editedHits":73,"strictClang":255,"strictPthread":44}
    totals={"links":56,"logical":537,**{k:v if lane=="shadow" else 0 for k,v in proposal.items()}}
    raw_sha=("a" if lane=="shadow" else "f")*64
    raw_bytes=2503426 if lane=="shadow" else 2506819
    return {"identity":{"run":"fixture","attempt":"1","lane":lane},"source":LOCK,"offline":True,"site":"b"*64,
            "learner_profile_signature":"d"*64,"learner_scope":scope,"restored_scope":"foundry-restored-objects-"+("c" if lane=="shadow" else "e")*32,
            "learner_totals":totals,"archive":{"source_sha256":EXACT_SOURCE_SHA256,"source_files":1373,"sha256":raw_sha,"bytes":raw_bytes},
            "uploaded_archive_sha256":raw_sha,
            "restored_contracts":16,"restored_logical":149,"restored_links":16}
a,b=proof("uncached"),proof("shadow")
identity={"run":"fixture","attempt":"1"}
verify_union(a,b,identity,"success")
for result in ["failure","cancelled","skipped"]:reject(lambda:verify_union(a,b,identity,result))
for key,value in [
    ("identity",a["identity"]),("source",{}),("offline",False),("site","0"*64),
    ("learner_profile_signature","0"*64),("restored_scope",a["restored_scope"]),
    ("learner_scope",None),("restored_links",15),("archive",{"source_sha256":"0"*64,"source_files":1373}),
    ("learner_totals",{**b["learner_totals"],"shadows":133}),("learner_totals",{**b["learner_totals"],"strictClang":0})
]:
    bad=deepcopy(b);bad[key]=value
    reject(lambda:verify_union(a,bad,identity,"success"))
# Two complete current raw archive receipts may differ but each must independently
# match its own actual upload, with the same full canonical source signature.
assert a["archive"]["sha256"]!=b["archive"]["sha256"] and a["archive"]["bytes"]!=b["archive"]["bytes"]
for lane in ("uncached","shadow"):
    for field in ("sha256","bytes","source_sha256","source_files"):
        bad=deepcopy(a if lane=="uncached" else b);del bad["archive"][field]
        reject(lambda:verify_union(bad,b,identity,"success") if lane=="uncached" else verify_union(a,bad,identity,"success"))
    for field,value in [
        ("sha256","not-a-digest"),("sha256","0"*64),("sha256",None),("bytes",0),("bytes",100),
        ("bytes",32*1024*1024+1),("bytes",True),("bytes",2503426.0),("bytes","2503426"),("source_sha256","not-a-digest")
    ]:
        bad=deepcopy(a if lane=="uncached" else b);bad["archive"][field]=value
        reject(lambda:verify_union(bad,b,identity,"success") if lane=="uncached" else verify_union(a,bad,identity,"success"))
    for value in [None,"invalid","0"*64]:
        bad=deepcopy(a if lane=="uncached" else b);bad["uploaded_archive_sha256"]=value
        reject(lambda:verify_union(bad,b,identity,"success") if lane=="uncached" else verify_union(a,bad,identity,"success"))
    bad=deepcopy(a if lane=="uncached" else b);del bad["uploaded_archive_sha256"]
    reject(lambda:verify_union(bad,b,identity,"success") if lane=="uncached" else verify_union(a,bad,identity,"success"))
both_a,both_b=deepcopy(a),deepcopy(b)
both_a["archive"]["source_sha256"]=both_b["archive"]["source_sha256"]="b"*64
reject(lambda:verify_union(both_a,both_b,identity,"success"))
for key,value in [("misses",103),("fallback",298),("starterHits",60),("editedHits",74),("hits",134.0),
                  ("shadows",False),("misses",-1),("strictPthread",43),("strictClang",254)]:
    bad=deepcopy(b);bad["learner_totals"][key]=value
    reject(lambda:verify_union(a,bad,identity,"success"))
for key in ("hits","misses","shadows","fallback","starterHits","editedHits","strictClang","strictPthread"):
    bad=deepcopy(b);del bad["learner_totals"][key]
    reject(lambda:verify_union(a,bad,identity,"success"))
bad=deepcopy(b);bad["learner_totals"].update(starterHits=120,editedHits=14)
reject(lambda:verify_union(a,bad,identity,"success"))
bad=deepcopy(b);bad["learner_totals"].update(fallback=298,misses=105)
reject(lambda:verify_union(a,bad,identity,"success"))
bad=deepcopy(a);bad["learner_totals"]["misses"]=1
reject(lambda:verify_union(bad,b,identity,"success"))
print("PASS local synthetic union fixtures reject missing/malformed independent raw archive receipts, missing/inconsistent proof counts, roles/offline/identity/site/source/scope mismatch")
if len(sys.argv)>1:
    archive=Path(sys.argv[1]).read_bytes()
    source=json.loads(Path(sys.argv[2]).read_text())
    check_archive(archive,source)
    def altered(mode):
        target=io.BytesIO()
        with tarfile.open(fileobj=io.BytesIO(archive),mode="r:gz") as src,tarfile.open(fileobj=target,mode="w:gz") as out:
            for entry in src:
                if mode=="no-pyc" and "/__pycache__/" in entry.name:continue
                if mode=="wrong-source" and entry.name=="c-foundry/tools/project_profile.py":
                    data=b"wrong"
                    entry.size=len(data);out.addfile(entry,io.BytesIO(data))
                elif entry.isfile():out.addfile(entry,src.extractfile(entry))
                else:out.addfile(entry)
            if mode=="leaked-helper":
                entry=tarfile.TarInfo("c-foundry/tools/learner_object_proof.py")
                entry.size=1;out.addfile(entry,io.BytesIO(b"x"))
        return target.getvalue()
    check_archive(altered("no-pyc"),source)
    reject(lambda:check_archive(altered("wrong-source"),source))
    reject(lambda:check_archive(altered("leaked-helper"),source))
    print("PASS actual historical original UI archive all 1373 source digests; local altered archive rejects wrong helper or leaked experimental file")
