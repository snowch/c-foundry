"""Prospective required learner graph: exact current producer, genuine roles and raw union."""
import argparse
from contextlib import contextmanager
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tarfile

from part_ci import (BUILDER, OUTPUT_FIELDS, artifact_name, context, digest_json, emit,
                     fingerprint, fresh_env, restore_site, trusted_build,
                     validate_builder_outputs, write_json)
from pages_ci import JOB_NAMES, file_sha, require, verify_gate

ROLES=("prepare","part5","part6","part11a","part11b","part11c","part11d","continuity","restored1","restored2","restored3")
JOBS={"prepare":"learner-prefix-prepare","part5":"learner-range-part5","part6":"learner-range-part6",
      "part11a":"learner-range-part11a","part11b":"learner-range-part11b","part11c":"learner-range-part11c",
      "part11d":"learner-range-part11d","continuity":"learner-continuity","restored1":"learner-restored-1",
      "restored2":"learner-restored-2","restored3":"learner-restored-3"}
LATER={"part6","part11a","part11b","part11c","part11d"}
# Restored shards restore the actual current continuity export in fresh guests.
RESTORED={"restored1","restored2","restored3"}
PREDECESSOR={**{r:"prepare" for r in LATER},**{r:"continuity" for r in RESTORED}}
CAPS={"prepare":45,"part5":90,"part6":120,"part11a":120,"part11b":120,"part11c":120,"part11d":120,"continuity":160,"restored1":90,"restored2":90,"restored3":90}
PLAN=Path(__file__).resolve().with_name("learner_plan.json")
LOCK_SHA256="cfb186164364151f0dcdc3f7ec1389e1e4d6890faaee90508fa78fd78ca9c64a"
HELPERS=Path(__file__).resolve().with_name("learner")
GENERATED=("local-learner-range.generated.cjs","local-learner-range-profile.generated.cjs",
           "local-continuity.generated.cjs","local-continuity-evidence.generated.cjs","local-continuity-profile.generated.cjs",
           "local-restored.generated.cjs","local-restored-evidence.generated.cjs","local-restored-profile.generated.cjs")
SOURCE_ARCHIVE="dist/assets/c-foundry-browser.tar.gz"
RECEIPT="role-receipt.json"
FULL={"learner_links":60,"learner_tus":605,"learner_headers":1440,"continuity_links":17,"continuity_tus":166,
      "continuity_headers":408,"restored_links":17,"restored_tus":166,"restored_headers":408,"links":94,"tus":937,"raw_nonces":213}

def lock(repo):
    require(file_sha(PLAN)==LOCK_SHA256,"Learner command/source inventory changed: independent review required")
    value=json.loads(PLAN.read_text())
    require(set(value)=={"schema","sources","inventory","roles","full","modules"} and value["schema"]==1
            and tuple(value["roles"])==ROLES and value["full"]==FULL and len(value["modules"])==16,"Wrong reviewed learner plan")
    shards=[value["roles"][r] for r in sorted(RESTORED)]
    require(sum(s["links"] for s in shards)==FULL["restored_links"] and sum(s["tus"] for s in shards)==FULL["restored_tus"]
            and len({p for s in shards for p in s["projects"]})==sum(len(s["projects"]) for s in shards)==17,"Incomplete exact restored shard union")
    require(sum(value["roles"][r]["links"] for r in ROLES[1:7])==60 and
            sum(value["roles"][r]["tus"] for r in ROLES[1:7])==605,"Incomplete exact learner range union")
    for name,digest in value["sources"].items():
        require(file_sha(repo/name)==digest,"Reviewed learner helper changed: "+name)
    bundle=repo/SOURCE_ARCHIVE
    names=set()
    with tarfile.open(bundle,"r:gz") as tar:
        for m in tar:
            n=m.name
            require(m.isfile() and n.startswith("c-foundry/") and str(Path(n))==n and ".." not in Path(n).parts,
                    "Invalid canonical source inventory")
            n=n.removeprefix("c-foundry/")
            require(n not in names,"Repeated canonical source member")
            names.add(n)
    digest=hashlib.sha256(("\n".join(sorted(names))+"\n").encode()).hexdigest()
    require(value["inventory"]=={"files":len(names),"sha256":digest},"Unreviewed canonical source inventory")
    return value

def coverage(value,role=None):
    return digest_json({"lock":LOCK_SHA256,"full":value["full"],"roles":value["roles"]} if role is None
                       else {"lock":LOCK_SHA256,"role":role,"plan":value["roles"][role]})

def current_producer(outputs,identity,run_id,attempt):
    validate_builder_outputs(outputs,identity,run_id,attempt)
    require(outputs["artifact"]==artifact_name(run_id,attempt),"Learner role needs exact CURRENT attempt producer; rerun whole exact head if authorized")

def regular(file):
    require(file.is_file() and not file.is_symlink(),"Missing/linked evidence: "+str(file))

def fresh_dir(directory):
    require(not directory.exists() and not directory.is_symlink() and not any(p.is_symlink() for p in directory.parents),
            "Fresh unlinked evidence directory required")
    directory.mkdir(parents=True)

def sidecar(repo,value,identity,producer,outputs,archive):
    site=repo/".build/site"
    bundle=file_sha(repo/SOURCE_ARCHIVE)
    require(file_sha(site/"assets/c-foundry-browser.tar.gz")==bundle,"Site canonical bundle differs from exact current checkout")
    require(fingerprint(site,identity["commit"])==outputs["site"],"Wrong exact site")
    data={"schema":1,**identity,"run_id":producer["run_id"],"attempt":producer["producer_attempt"],
          "site":producer["site"],"producer_nonce":producer["nonce"],"artifact":producer["artifact"],
          "build_receipt":outputs["receipt"],"learner_plan":LOCK_SHA256,
          "bundle_sha256":bundle,"inventory_sha256":value["inventory"]["sha256"],
          "tar_sha256":producer["tar_sha256"],"tar_bytes":archive.stat().st_size,
          "release_sha256":file_sha(site/"release.json"),"worker_sha256":file_sha(site/"sw.js")}
    return {**data,"nonce":digest_json(data)[:32]}

def seal(repo,commit,run_id,attempt,archive,receipt,sealed):
    identity,_=context(repo,commit);value=lock(repo)
    regular(archive);regular(receipt)
    data=json.loads(receipt.read_text())
    outputs={"site":data["site"],"receipt":file_sha(receipt),"plan":identity["plan"],"commit":commit,"artifact":data["artifact"]}
    current_producer(outputs,identity,run_id,attempt)
    producer=trusted_build(receipt,outputs,identity,run_id,attempt)
    require(file_sha(archive)==producer["tar_sha256"],"Wrong producer tar bytes")
    result=sidecar(repo,value,identity,producer,outputs,archive)
    require(context(repo,commit)[0]==identity,"Source changed during learner producer sealing")
    write_json(sealed,result)

def restore_current(repo,commit,run_id,attempt,archive,receipt,sealed,outputs):
    identity,_=context(repo,commit);value=lock(repo)
    current_producer(outputs,identity,run_id,attempt)
    for f in (archive,receipt,sealed):regular(f)
    checked,_,producer=restore_site(repo,commit,archive,receipt,outputs,run_id,attempt)
    require(checked==identity,"Current checkout changed")
    want=sidecar(repo,value,identity,producer,outputs,archive)
    require(json.loads(sealed.read_text())==want,"Wrong current learner producer identity/nonce")
    return identity,value,want

def role_files(role,value):
    """Exact independent raw inventory, never artifact-defined by result."""
    common={"receipt.json","guest-input-libraries.json"}
    if role=="prepare":
        files=common|{"clean_bootstrap.json","initial_starter.json"}|{f"edit_{n}.json" for n in range(1,16)}
        files|={f"state_export_{n}.json" for n in (3,8,11,13,15)}|{f"prefix-{n}.tar.gz" for n in (3,8,11,13,15)}
    elif role=="continuity":
        files=common|{"c-work.tar.gz","continuity-profile.jsonl","continuity-early.txt"}|{x+".json" for x in ("continuity_initial","continuity_before_export")}
        files|={f"tinydb-checkpoint{n}-framed-guest.json" for n in range(7,17)}|{"tinydb-journal-owner-framed-guest.json"}
        files|={"module-downloads/"+m+".c" for m in value["modules"]}
    elif role in RESTORED:
        files=common|{"restored-offline.json","restored-frames.json","restored-profile.json"}|{x+".json" for x in (
            "continuity_fresh_pristine","continuity_uploaded_archive","continuity_after_restore")}
    else:
        r=value["roles"][role];start,end=r["start"],r["end"]
        files=common|{"clean_bootstrap.json","initial_starter.json","clean_after_actual_contracts.json",
            f"state_export_{end}.json",f"prefix-{end}.tar.gz","actual-profile.jsonl"}
        if start:files|={"uploaded_archive.json","actual_restored_predecessor.json"}
        if start<6:files.add("learner-transcript.txt")
        files|={f"tinydb-checkpoint{n}-framed-guest.json" for n in range(max(7,start+1),end+1)}
        if start<15<=end:files.add("tinydb-journal-owner-framed-guest.json")
        files|={"module-downloads/"+m+".c" for m in value["modules"][start:end]}
    return {role+"/"+x for x in files}|{"build.json","learner.json","runner.log"}

def hashes(directory,role,value,*,receipt_present):
    require(directory.is_dir() and not directory.is_symlink() and not any(p.is_symlink() for p in directory.parents),"Missing/linked raw role root")
    expected=role_files(role,value)|({RECEIPT} if receipt_present else set())
    files=set();dirs=set()
    for p in directory.rglob("*"):
        require(not p.is_symlink(),"Linked raw role member")
        rel=p.relative_to(directory).as_posix()
        if p.is_dir():dirs.add(rel);continue
        regular(p);files.add(rel)
    want_dirs=set()
    for n in expected:
        parent=Path(n).parent
        while parent!=Path("."):
            want_dirs.add(parent.as_posix());parent=parent.parent
    require(files==expected and dirs==want_dirs,"Missing/extra raw role artifact members: "+role)
    return {n:file_sha(directory/n) for n in sorted(files-{RECEIPT})}

def receipt_data(directory,role,value,identity,outputs,*,receipt_present):
    return {"schema":1,"role":role,"identity":identity,"build_receipt":outputs["receipt"],"coverage":coverage(value,role),
            "files":hashes(directory,role,value,receipt_present=receipt_present)}

def verify_role(directory,role,value,identity,outputs,role_outputs,source_identity,run_id,attempt):
    regular(directory/RECEIPT)
    require(role_outputs=={**outputs,"coverage":coverage(value,role),"evidence":file_sha(directory/RECEIPT)},
            "Role output differs from exact current evidence/source/coverage: "+role)
    require(json.loads((directory/RECEIPT).read_text())==receipt_data(directory,role,value,identity,outputs,receipt_present=True),
            "Wrong exact role raw evidence receipt: "+role)
    trusted_build(directory/"build.json",outputs,source_identity,run_id,attempt)
    require(json.loads((directory/"learner.json").read_text())==identity,"Wrong copied learner producer")
    actual=json.loads((directory/role/"receipt.json").read_text())
    require(all(actual[k]==v for k,v in {"commit":identity["commit"],"site":identity["site"],"run":identity["nonce"]}.items()),
            "Wrong actual guest receipt identity")

def evidence_name(role,run_id,attempt):
    require(role in ROLES,"Unknown learner role")
    artifact_name(run_id,attempt)
    return f"required-learner-{role}-{run_id}-{attempt}"

def environment(repo,identity):
    env=fresh_env(repo)
    for key in ("FOUNDRY_RESTORED_OBJECT_DIR","FOUNDRY_PROJECT_PROFILE_FILE"):
        env.pop(key,None)
    env["LEARNER_IDENTITY_JSON"]=json.dumps(identity,separators=(",",":"))
    return env

@contextmanager
def generated(repo,env):
    paths=[repo/"tests"/n for n in GENERATED]
    require(all(not p.exists() and not p.is_symlink() for p in paths),"Generated local adapter paths must be fresh")
    try:
        for script in ("range-generate.py","continuity-generate.py"):
            subprocess.run([sys.executable,str(HELPERS/script),str(repo)],cwd=repo,env=env,check=True)
        yield
    finally:
        for p in paths:
            if p.exists() or p.is_symlink():
                regular(p);p.unlink()

def runner(repo,role,work,identity,log):
    env=environment(repo,identity)
    range_script="tests/local-learner-range.generated.cjs"
    argv=[range_script,"prepare",str(work),identity["nonce"]] if role=="prepare" else (
        ["tests/local-continuity.generated.cjs",str(work/role),identity["nonce"]] if role=="continuity" else
        ["tests/local-restored.generated.cjs",str(work/role),role,identity["nonce"]] if role in RESTORED else
        [range_script,"lane",role,str(work),identity["nonce"]])
    with generated(repo,env):
        with log.open("xb") as out:
            with subprocess.Popen(["node",*argv],cwd=repo,env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT) as child:
                for line in child.stdout:
                    out.write(line);out.flush();sys.stdout.buffer.write(line);sys.stdout.buffer.flush()
                code=child.wait()
        if code:raise subprocess.CalledProcessError(code,argv)

def run_role(repo,commit,run_id,attempt,role,archive,receipt,sealed,outputs,work,proof,prep=None,prep_outputs=None):
    require(role in ROLES,"Unknown required learner role")
    source_identity,value,identity=restore_current(repo,commit,run_id,attempt,archive,receipt,sealed,outputs)
    fresh_dir(work);fresh_dir(proof)
    if role in PREDECESSOR:
        before=PREDECESSOR[role]
        require(prep is not None and prep_outputs is not None,"Missing actual current "+before+" dependency")
        verify_role(prep,before,value,identity,outputs,prep_outputs,source_identity,run_id,attempt)
        shutil.copytree(prep/before,work/before)
    else:require(prep is None and prep_outputs is None,"Unexpected preparation input to pristine learner role")
    shutil.copyfile(receipt,proof/"build.json");shutil.copyfile(sealed,proof/"learner.json")
    runner(repo,role,work,identity,proof/"runner.log")
    require(context(repo,commit)[0]==source_identity,"Source changed during actual learner role")
    require(fingerprint(repo/".build/site",commit)==outputs["site"],"Site changed during actual learner role")
    require(file_sha(repo/SOURCE_ARCHIVE)==identity["bundle_sha256"],"Canonical source changed")
    shutil.move(str(work/role),str(proof/role))
    write_json(proof/RECEIPT,receipt_data(proof,role,value,identity,outputs,receipt_present=False))
    return {**outputs,"coverage":coverage(value,role),"evidence":file_sha(proof/RECEIPT)}

def verify_dependencies(needs,source_identity,value,run_id,attempt):
    exact={BUILDER,*JOBS.values()}
    require(isinstance(needs,dict) and set(needs)==exact,"Missing/extra learner dependency")
    for name in exact:
        require(isinstance(needs[name],dict) and needs[name].get("result")=="success","Learner dependency failed: "+name)
    outputs=needs[BUILDER].get("outputs",{})
    current_producer(outputs,source_identity,run_id,attempt)
    return outputs

def gate(repo,commit,run_id,attempt,needs,root,archive,receipt,sealed,work,evidence):
    source_identity,_=context(repo,commit);value=lock(repo)
    outputs=verify_dependencies(needs,source_identity,value,run_id,attempt)
    checked,_,identity=restore_current(repo,commit,run_id,attempt,archive,receipt,sealed,outputs)
    require(checked==source_identity,"Current source changed")
    require(root.is_dir() and not root.is_symlink() and not any(p.is_symlink() for p in root.parents),"Missing/linked raw learner root")
    dirs={r:root/evidence_name(r,run_id,attempt) for r in ROLES}
    require({p.name for p in root.iterdir()}=={p.name for p in dirs.values()},"Missing/extra raw current learner artifacts")
    fresh_dir(work);(work/"ranges").mkdir();(work/"restored").mkdir()
    for role,directory in dirs.items():
        verify_role(directory,role,value,identity,outputs,needs[JOBS[role]].get("outputs",{}),source_identity,run_id,attempt)
        shutil.copytree(directory/role,work/("continuity" if role=="continuity" else "restored/"+role if role in RESTORED else "ranges/"+role))
    env=environment(repo,identity)
    with generated(repo,env):
        raw=subprocess.check_output(["node",str(HELPERS/"verify.cjs"),str(work)],cwd=repo,env=env)
    result=json.loads(raw)
    require(result["identity"]==identity and result["coverage"]=={"learnerLinks":60,"learnerTUs":605,
        "continuityLinks":17,"continuityTUs":166,"restoredLinks":17,"restoredTUs":166,
        "links":94,"translationUnits":937,"headerSnapshots":2256,"rawBareNonces":213},"Wrong complete current learner oracle coverage")
    require(context(repo,commit)[0]==source_identity,"Source changed during required learner union")
    require(fingerprint(repo/".build/site",commit)==outputs["site"],"Site changed during required learner union")
    write_json(evidence,result)
    return {**outputs,"coverage":coverage(value)}

def package_lineage(needs,identity,value,run_id,attempt):
    # Retain the original whole package gate. Unrelated failed-only retry may
    # inherit matching same-run immutable successful aggregate contexts.
    require(set(needs)==set(JOB_NAMES),"Missing/extra original required package dependencies")
    verify_gate(needs)
    browser=needs["browser-checks"].get("outputs",{})
    validate_builder_outputs(browser,identity,run_id,attempt)
    require(needs["guest-checks"].get("outputs",{})=={**browser,"coverage":coverage(value)},
            "Required learner and browser did not verify same immutable producer and exact learner union")

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("action",choices=("seal","run","gate","package-lineage"))
    p.add_argument("role",nargs="?")
    for name in ("archive","receipt","sealed","work","proof","prep","root","evidence"):p.add_argument("--"+name,type=Path)
    a=p.parse_args();repo=Path.cwd().resolve()
    commit,run_id,attempt=os.environ["GITHUB_SHA"],os.environ["GITHUB_RUN_ID"],int(os.environ["GITHUB_RUN_ATTEMPT"])
    if a.action=="seal":seal(repo,commit,run_id,attempt,a.archive,a.receipt,a.sealed)
    elif a.action=="run":
        emit(run_role(repo,commit,run_id,attempt,a.role,a.archive,a.receipt,a.sealed,json.loads(os.environ["BUILD_OUTPUTS_JSON"]),
            a.work,a.proof,a.prep,json.loads(os.environ["PREP_OUTPUTS_JSON"]) if a.prep else None))
    elif a.action=="gate":
        emit(gate(repo,commit,run_id,attempt,json.loads(os.environ["NEEDS_JSON"]),a.root,a.archive,a.receipt,a.sealed,a.work,a.evidence))
    else:package_lineage(json.loads(os.environ["NEEDS_JSON"]),context(repo,commit)[0],lock(repo),run_id,attempt)

if __name__=="__main__":main()
