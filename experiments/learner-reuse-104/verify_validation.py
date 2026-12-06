"""Bind trial to completed actual shadow validation; export only proven identity digests."""
from pathlib import Path
import hashlib,json,zipfile,sys,subprocess
from receipt_support import receipt_digest,validated_identity,admitted_receipt
HERE=Path(__file__).resolve().parent
LOCK=json.loads((HERE/"validation-lock.json").read_text())
def need(ok,error):
    if not ok:raise ValueError(error)
def read(p):return json.loads(Path(p).read_text())
def exact_old(old):
    for name,blob in LOCK["old_files"].items():
        raw=(Path(old)/name).read_bytes()
        actual=hashlib.sha1(b"blob "+str(len(raw)).encode()+b"\0"+raw).hexdigest()
        need(actual==blob,"inherited exact validated experiment file changed: "+name)
def metadata(root):
    run=read(root/"validation-run.json")
    need(run["id"]==LOCK["run"] and run["run_attempt"]==LOCK["attempt"] and run["head_sha"]==LOCK["head"]
         and run["head_commit"]["tree_id"]==LOCK["tree"] and run["conclusion"]=="success" and run["status"]=="completed"
         and run["repository"]["id"]==1449892187 and run["path"]==".github/workflows/learner-shadow-104-experiment.yml","wrong actual validated prior run")
    jobs=read(root/"validation-jobs.json")["jobs"]
    need({str(j["id"]):j["name"] for j in jobs}==LOCK["jobs"] and all(j["conclusion"]=="success" and j["head_sha"]==LOCK["head"] and j["run_attempt"]==1 for j in jobs),"wrong actual validated prior job union")
    for key,pin in LOCK["artifacts"].items():
        a=read(root/(key+".json"))
        need(a["id"]==pin["id"] and a["name"]==pin["name"] and a["size_in_bytes"]==pin["bytes"] and a["digest"]=="sha256:"+pin["sha256"] and not a["expired"]
             and a["workflow_run"]["id"]==LOCK["run"] and a["workflow_run"]["head_sha"]==LOCK["head"] and a["workflow_run"]["repository_id"]==1449892187,"wrong actual validated prior artifact identity")
def read_zip(root,key):
    pin=LOCK["artifacts"][key];raw=(root/(key+".zip")).read_bytes()
    need(len(raw)==pin["bytes"] and hashlib.sha256(raw).hexdigest()==pin["sha256"],"wrong actual validated prior artifact bytes")
    with zipfile.ZipFile(root/(key+".zip")) as z:
        need(len(z.namelist())==len(set(z.namelist())),"duplicate prior evidence member")
        if key.endswith("-pass"):return json.loads(z.read("passed.json"))
        return json.loads(z.read("learner-104/passed.json")),json.loads(z.read("tinydb-project-profile-learner.json"))
def inspect(root,old):
    exact_old(old);sys.path.insert(0,str(old))
    from analyze import verify_union
    uc=read_zip(root,"uncached-pass");sh=read_zip(root,"shadow-pass")
    verify_union(uc,sh,{"run":str(LOCK["run"]),"attempt":"1"},"success")
    for p in [uc,sh]:
        need(p["site"]==LOCK["site"] and p["archive"]["source_sha256"]==LOCK["source_sha256"] and p["learner_profile_signature"]==LOCK["profile_signature"],"wrong actual prior exact site/source/profile")
    uc_copy,uc_raw=read_zip(root,"uncached-evidence");sh_copy,sh_raw=read_zip(root,"shadow-evidence")
    need(uc==uc_copy and sh==sh_copy,"actual prior proof/diagnostic disagree")
    fields=["schema","project","compiler","reference","sanitize","inputs","input_sha256","project_header_sha256","flags","compile_exit","test_exit"]
    sig=lambda profile:receipt_digest([{f:r[f] for f in fields} for r in profile["records"]])
    need(sig(uc_raw)==sig(sh_raw)==LOCK["profile_signature"],"actual prior raw learner identity mismatch")
    need(len(uc_raw["records"])==len(sh_raw["records"])==56,"prior actual learner records missing")
    need(all("learner_object_proof" not in r and "object_reuse" not in r for r in uc_raw["records"]),"prior uncached lane not original")
    allowed=set();admitted={};hits=starter=edited=0
    scope=sh["learner_scope"]
    for r in sh_raw["records"]:
        p=r["learner_object_proof"];role=p["role"]
        need(p["scope"]==scope and p["validation_only"] is True and r["compile_exit"]==0 and p["linked"],"prior actual shadow scope/link evidence missing")
        if p["mode"]=="fallback":continue
        for u in p["units"]:
            name=u["input"]
            receipt=admitted_receipt(scope,role,name,r["input_sha256"][name],r["flags"],u,u["object_sha256"],"/root/work/c-foundry")
            if u["status"]=="miss":
                if u["admitted"]:admitted[u["key"]]=receipt
                else:admitted.pop(u["key"],None)
            elif u["status"]=="hit":
                need(u["admitted"] and admitted.get(u["key"])==receipt and u["fresh_shadow_sha256"]==u["object_sha256"],"prior actual shadow object equality not proven")
                # Only the input identity is authorized; no prior object or
                # result, no prior cache key/scope/environment or object SHA.
                allowed.add(receipt_digest(validated_identity(role,name,r["input_sha256"][name],r["flags"],u,"/root/work/c-foundry")))
                hits+=1;starter+=role=="starter";edited+=role=="edited"
            else:raise ValueError("unknown actual prior shadow status")
    need((hits,starter,edited)==(134,61,73),"prior actual shadow coverage differs")
    return sorted(allowed)
def main():
    root=Path(sys.argv[1]);old=Path(sys.argv[2]);mode=sys.argv[3] if len(sys.argv)>3 else ""
    if mode!="--local-artifact-check":metadata(root)
    allowed=inspect(root,old)
    identity_bytes=(json.dumps(allowed,separators=(",",":"))+"\n").encode()
    need(len(allowed)==LOCK["approved_count"] and hashlib.sha256(identity_bytes).hexdigest()==LOCK["approved_sha256"],
         "validated prior identity-only inventory changed")
    (root/"approved-identities.json").write_bytes(identity_bytes)
    print("PASS actual prior complete validated run identity-only authorization",len(allowed),"unique input identities; no historical objects/outcomes staged")
if __name__=="__main__":main()
