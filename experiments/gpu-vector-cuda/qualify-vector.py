#!/usr/bin/env python3
"""Isolated actual external CUDA vector qualification, not ordinary CI or browser GPU."""
import argparse,hashlib,importlib.util,json,os,platform,re,shutil,stat,subprocess,sys
from pathlib import Path
sys.dont_write_bytecode=True
REPO="snowch/c-foundry"
BASE="0b2326b73101fc212b8e712227f382c273fac711"
BASE_TREE="6c929ee808db5d9b1b14de1dfee0afb773839d3d"
TRIGGER="refs/heads/experiment/218-gpu-vector-cuda-only-qualifier"
FOLDER=Path(__file__).resolve().parent
MAX_ARTIFACT=128*1024**2;MAX_FILE=64*1024**2
def need(x,message):
    if not x:raise RuntimeError(message)
def sha(b):return hashlib.sha256(b).hexdigest()
def blob(b):return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def git(root,*args):return subprocess.check_output(["git","-C",str(root),*args])
def txt(root,*args):return git(root,*args).decode().strip()
def jsonwrite(path,data):
    with path.open("x",encoding="utf-8") as f:json.dump(data,f,indent=2);f.write("\n")
def replace_once(raw,old,new):
    need(raw.count(old)==1,"Exact vector edit marker changed");return raw.replace(old,new,1)
def variants(source):
    edited=replace_once(source,b"constexpr uint32_t SEED = 3;",b"constexpr uint32_t SEED = 9;")
    wrong=replace_once(edited,b"if (i < count) output[i] = a[i] + b[i];",b"if (i < count) output[i] = a[i] - b[i];")
    tail=replace_once(edited,b"if (i < count) output[i] = a[i] + b[i];",b"if (i < count) output[i] = 0u;\n    if (i + 1u < count) output[i] = a[i] + b[i];")
    return {"starter":source,"edited":edited,"wrong-arithmetic":wrong,"wrong-tail":tail}
def case_matrix(source):
    v=variants(source); rows=[]
    for n in (0,1,3,9,32,257):rows.append((f"starter-{n}","starter",n,3,"add",0))
    for n in (9,257):rows.append((f"edited-{n}","edited",n,9,"add",0))
    rows += [("wrong-arithmetic-9","wrong-arithmetic",9,9,"wrong-arithmetic",1),("wrong-tail-9","wrong-tail",9,9,"wrong-tail",1),("invalid-258","starter",258,3,"add",2),("invalid-negative","starter",-1,3,"add",2)]
    return [dict(name=name,variant=variant,count=n,seed=seed,kind=kind,status=status,sha256=sha(v[variant]),expected_launches=1 if 0<n<=257 else 0) for name,variant,n,seed,kind,status in rows]
def verify_main(root):
    need(txt(root,"ls-remote","--exit-code","origin","refs/heads/main")==BASE+"\trefs/heads/main","Actual accepted main moved; reanchor isolated experiment")
def clean_env(work):
    (work/"runtime-tmp").mkdir();(work/"docker-config").mkdir()
    return {k:os.environ[k] for k in ("PATH","HOME","USER","LOGNAME") if k in os.environ}|{"LC_ALL":"C","LANG":"C","TMPDIR":str(work/"runtime-tmp"),"DOCKER_CONFIG":str(work/"docker-config"),"GIT_TERMINAL_PROMPT":"0","GIT_ASKPASS":"/bin/false","PYTHONDONTWRITEBYTECODE":"1"}
def stage(work,upload,summary):
    # Evidence only: never upload images, executable binaries, config binaries or unrelated checkout.
    paths=[];total=0
    # Only explicit evidence roots. Ignore compiler build outputs/config trees and
    # Docker private runtime/config directory entirely, never copy them.
    candidates=[work/"lock.json",work/"actual-case-summary.json"]
    for name in ("image-build","variants","cases"):
        base=work/name
        if not base.exists():continue
        need(base.is_dir() and not base.is_symlink(),"Invalid evidence root")
        for folder,dirs,files in os.walk(base,followlinks=False):
            for d in dirs:
                need(stat.S_ISDIR((Path(folder)/d).lstat().st_mode),"Linked/nonregular evidence directory")
            if name=="cases" and "build" in dirs:dirs.remove("build")
            for f in files:candidates.append(Path(folder)/f)
    for p in sorted(candidates):
        if not p.exists():continue
        need(stat.S_ISREG(p.lstat().st_mode),"Linked/nonregular evidence file")
        if p.suffix not in (".txt",".log",".sha256",".cu",".id",".json"):continue
        need(p.stat().st_size<=MAX_FILE,"Evidence file exceeds bound")
        rel=p.relative_to(work);paths.append((p,rel));total+=p.stat().st_size
    need(len(paths)<=500 and total<=MAX_ARTIFACT,"Evidence budget exceeded")
    items=[]
    for p,rel in paths:
        data=p.read_bytes();dst=upload/rel;dst.parent.mkdir(parents=True,exist_ok=True)
        with dst.open("xb") as f:f.write(data)
        items.append(dict(path=rel.as_posix(),bytes=len(data),sha256=sha(data)))
    manifest=dict(scope="Bounded raw current vector evidence; no binaries/image",files=items,bytes=sum(x["bytes"] for x in items))
    summary.update(raw_evidence_files=len(items),raw_evidence_bytes=manifest["bytes"])
    manifest_bytes=(json.dumps(manifest,indent=2)+"\n").encode();summary_bytes=(json.dumps(summary,indent=2)+"\n").encode()
    need(manifest["bytes"]+len(manifest_bytes)+len(summary_bytes)<=MAX_ARTIFACT,"Aggregate evidence with manifests exceeds bound")
    (upload/"artifact-manifest.json").write_bytes(manifest_bytes);(upload/"qualification-summary.json").write_bytes(summary_bytes)

def main():
    ap=argparse.ArgumentParser();ap.add_argument("--execute-hosted",action="store_true");ap.add_argument("--lock-sha256",required=True);ap.add_argument("--checkout",required=True,type=Path);ap.add_argument("--work",required=True,type=Path);ap.add_argument("--upload",required=True,type=Path);a=ap.parse_args()
    need(a.execute_hosted and os.environ.get("GITHUB_ACTIONS")=="true" and os.environ.get("GITHUB_REPOSITORY")==REPO and os.environ.get("GITHUB_REF")==TRIGGER,"Not actual authorized isolated hosted vector experiment")
    root=a.checkout.resolve(strict=True);work=a.work.absolute();upload=a.upload.absolute();runner=Path(os.environ["RUNNER_TEMP"]).resolve(strict=True)
    need(work.parent.resolve(strict=True)==runner and upload.parent.resolve(strict=True)==runner and work!=upload and not work.exists() and not work.is_symlink() and not upload.exists() and not upload.is_symlink(),"Require fresh separate runner-temp work/upload")
    raw=(FOLDER/"lock.json").read_bytes();need(sha(raw)==a.lock_sha256 and re.fullmatch(r"[0-9a-f]{64}",a.lock_sha256),"Exact lock hash mismatch")
    lock=json.loads(raw)
    need(lock["base"]=={"commit":BASE,"tree":BASE_TREE} and lock["trigger"]==TRIGGER,"Wrong exact base/trigger lock")
    head=txt(root,"rev-parse","HEAD");need(head==os.environ.get("GITHUB_SHA") and txt(root,"rev-parse","HEAD^")==BASE and txt(root,"rev-parse",BASE+"^{tree}")==BASE_TREE,"Wrong actual isolated launcher ancestry")
    need(txt(root,"remote","get-url","origin") in {"https://github.com/snowch/c-foundry.git","https://github.com/snowch/c-foundry"},"Wrong actual origin")
    need(not txt(root,"status","--porcelain","--untracked-files=all"),"Dirty isolated launcher checkout")
    need(txt(root,"diff","--name-status",BASE,head).splitlines()==["A\t"+p for p in sorted(lock["launcher_paths"])],"Unexpected ordinary source/CI modification")
    for name,digest in lock["files"].items():
        p=FOLDER/name;need(p.is_file() and not p.is_symlink() and sha(p.read_bytes())==digest,"Wrong current exact experiment file "+name)
    for name,item in lock["original_inputs"].items():
        p=root/name;data=p.read_bytes();need(sha(data)==item["sha256"] and blob(data)==item["blob"] and len(data)==item["bytes"] and txt(root,"rev-parse",BASE+":"+name)==item["blob"],"Wrong exact original pinned build input")
    source=(FOLDER/"cuda-vector.cu").read_bytes();need(sha(source)==lock["lesson_source"]["sha256"] and blob(source)==lock["lesson_source"]["blob"],"Wrong exact local candidate lesson source")
    cases=case_matrix(source);need(cases==lock["cases"] and len(cases)==12 and sum(c["expected_launches"] for c in cases)==9,"Wrong exact vector variant graph")
    need(platform.system()=="Linux" and platform.machine()=="x86_64" and os.geteuid()!=0,"Requires ordinary non-root x86_64 Linux")
    verify_main(root);work.mkdir(mode=0o700);upload.mkdir(mode=0o700)
    summary=dict(schema=1,status="FAIL_NOT_QUALIFIED",scope="Actual external CPU-hosted GPGPU-Sim vector functional evidence only; no browser/physical GPU, no ordinary course qualification",launcher_commit=head,launcher_tree=txt(root,"rev-parse","HEAD^{tree}"),workflow_run=os.environ.get("GITHUB_RUN_ID"),lesson_source=lock["lesson_source"],expected_cases=12,expected_named_launches=9)
    failure=None
    try:
        need(shutil.disk_usage(runner).free>=30*1024**3,"Insufficient actual simulator build capacity")
        env=clean_env(work);(work/"lock.json").write_bytes(raw)
        build=work/"image-build"
        runner_script=root/"optional/tinydb-gpu/source/tools/run_tinydb_gpu_sim.sh"
        result=subprocess.run(["bash",str(runner_script),"build",str(build)],cwd=work,env=env,timeout=1860)
        need(result.returncode==0,"Actual pinned image build failed")
        image=(build/"image.id").read_text().strip();need(re.fullmatch(r"sha256:[0-9a-f]{64}",image),"Wrong actual image receipt")
        spec=importlib.util.spec_from_file_location("vector_verifier",FOLDER/"verify-vector.py");v=importlib.util.module_from_spec(spec);spec.loader.exec_module(v)
        srcs=work/"variants";srcs.mkdir(); outcomes=[]
        for name,data in variants(source).items():(srcs/(name+".cu")).write_bytes(data)
        outroot=work/"cases";outroot.mkdir()
        for case in cases:
            out=outroot/case["name"]
            result=subprocess.run(["bash",str(FOLDER/"run-vector.sh"),str(build/"image.id"),str(srcs/(case["variant"]+".cu")),str(case["count"]),str(out)],cwd=work,env=env,timeout=1260)
            need(result.returncode==case["status"],"Actual vector case exit differs: "+case["name"])
            outcomes.append(v.verify_case(out,case,lock,image))
        need(sum(x["named_functional_launches"] for x in outcomes)==sum(x["named_executions"] for x in outcomes)==sum(x["completions"] for x in outcomes)==9,"Wrong combined actual named functional counts")
        need(not txt(root,"status","--porcelain","--untracked-files=all"),"Isolated source changed during execution")
        verify_main(root);summary.update(status="PASS_CURRENT_VECTOR_FUNCTIONAL_SIMULATOR",image_id=image,cases=outcomes)
        jsonwrite(work/"actual-case-summary.json",summary)
    except Exception as error:
        failure=error;summary["qualification_failure"]=str(error)
    try:stage(work,upload,summary)
    except Exception as error:
        # Retain original raw local evidence; remove only own failed upload staging.
        shutil.rmtree(upload);upload.mkdir();summary["status"]="FAIL_NOT_QUALIFIED";summary["capture_failure"]=str(error);jsonwrite(upload/"qualification-summary.json",summary)
        if failure is None:failure=error
    if failure is not None:raise RuntimeError("Actual vector qualification not accepted: "+str(failure)) from failure
    print("PASS all12 actual vector cases, 9 named functional launches/executions/completions; no physical GPU claim")
if __name__=="__main__":main()
