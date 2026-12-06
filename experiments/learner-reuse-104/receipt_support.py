"""Candidate private current-guest compiler admission receipts, not test outcomes.

The exact CI-only disposable guest is trusted (no external writers or untrusted
learner programs). Object + cache sidecar alone is never sufficient; require
a separate earlier actual compiler/link profile record. No test_exit read.
"""
import os,json,hashlib,re,stat
from pathlib import Path
def receipt_digest(value):
    return hashlib.sha256(json.dumps(value,sort_keys=True,separators=(",",":")).encode()).hexdigest()
def validated_identity(role,name,input_sha,flags,unit,cwd):
    return {"role":role,"input":name,"input_sha256":input_sha,"flags":flags,"cwd":cwd,
            **{k:unit[k] for k in ("target","toolchain_sha256","dependency_count","dependency_sha256","preprocessed_sha256")}}
def admitted_receipt(scope,role,name,input_sha,flags,unit,object_sha,cwd):
    return {**validated_identity(role,name,input_sha,flags,unit,cwd),
            "scope":scope,"key":unit["key"],"environment_sha256":unit["environment_sha256"],"object_sha256":object_sha}
def read_admitted_profile(path,scope,cwd):
    path=Path(path)
    if path.parent!=Path("/tmp") or not re.fullmatch(r"foundry-project-profile-[0-9a-f]{32}\.jsonl",path.name) or path.resolve(strict=True)!=path:
        raise ValueError("not a fresh private independent compiler profile")
    # Open without following a symlink and bind the actual private inode.
    fd=os.open(path,os.O_RDONLY|os.O_NOFOLLOW)
    try:
        s=os.fstat(fd)
        if not stat.S_ISREG(s.st_mode) or stat.S_IMODE(s.st_mode)!=0o600 or s.st_uid!=os.getuid() or s.st_nlink!=1:
            raise ValueError("independent compiler profile ownership/mode")
        with os.fdopen(fd,"rb",closefd=False) as stream:raw=stream.read(8*1024*1024+1)
    finally:os.close(fd)
    if len(raw)>8*1024*1024 or (raw and not raw.endswith(b"\n")):
        raise ValueError("incomplete independent compiler profile")
    admitted={}
    for line in raw.splitlines():
        record=json.loads(line)
        p=record["learner_object_trial"]
        if record["schema"]!=1 or record["compile_exit"]!=0 or p["linked"] is not True or p["scope"]!=scope or p["trial_only"] is not True or p["role"] not in {"starter","edited"}:
            raise ValueError("wrong earlier compiler admission profile identity")
        # Explicitly do not read test_exit, any output or any prior test result.
        if p["mode"]=="fallback":continue
        if p["mode"]!="objects" or record["compiler"]!=["gcc"] or record["reference"] or record["sanitize"]:
            raise ValueError("wrong earlier compiler admission role")
        if [u["input"] for u in p["units"]]!=record["inputs"]:
            raise ValueError("wrong earlier compiler admission input order")
        for u in p["units"]:
            key=u["key"];role=p["role"];name=u["input"]
            receipt=admitted_receipt(scope,role,name,record["input_sha256"][name],record["flags"],u,u["object_sha256"],cwd)
            if u["status"]=="miss":
                if u["admitted"] is True:
                    if u["admission_identity_sha256"]!=receipt_digest(receipt):
                        raise ValueError("wrong earlier independently recorded admission digest")
                    if key in admitted and admitted[key]!=receipt:
                        raise ValueError("earlier same-key compiler receipt changed")
                    admitted[key]=receipt
                elif u["admitted"] is False:admitted.pop(key,None)
                else:raise ValueError("invalid admission status")
            elif u["status"]=="hit":
                if u["admitted"] is not True or admitted.get(key)!=receipt or u["admission_identity_sha256"]!=receipt_digest(receipt):
                    raise ValueError("earlier hit without independent same-role compiler admission")
            else:raise ValueError("unknown compiler receipt status")
    return admitted
