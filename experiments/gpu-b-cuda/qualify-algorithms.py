#!/usr/bin/env python3
"""Isolated actual external CUDA GPU-B algorithm qualification, not ordinary CI or browser GPU."""
import argparse,hashlib,importlib.util,json,os,platform,re,shutil,stat,subprocess,sys
from pathlib import Path
sys.dont_write_bytecode=True
REPO="snowch/c-foundry"
BASE="0b2326b73101fc212b8e712227f382c273fac711"
BASE_TREE="6c929ee808db5d9b1b14de1dfee0afb773839d3d"
TRIGGER="refs/heads/experiment/218-gpu-b-cuda-algorithm-qualifier"
FOLDER=Path(__file__).resolve().parent
MAX_ARTIFACT=128*1024**2;MAX_FILE=64*1024**2
FILE_NAMES=("algorithms.cu","lesson-fixtures.json","run-algorithms.sh","in-container-algorithms.sh","verify-algorithms.py","qualify-algorithms.py")
LAUNCHER_PATHS=sorted([".github/workflows/gpu-b-cuda-qualifier.yml",*["experiments/gpu-b-cuda/"+x for x in (*FILE_NAMES,"README.md","lock.json")]])
ORIGINAL_INPUTS={"optional/tinydb-gpu/source/tools/run_tinydb_gpu_sim.sh","optional/tinydb-gpu/source/tools/gpu-sim/Dockerfile"}
def need(x,message):
    if not x:raise RuntimeError(message)
def sha(b):return hashlib.sha256(b).hexdigest()
def blob(b):return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def git_env():
    env={k:v for k,v in os.environ.items() if not k.startswith("GIT_") and k not in {"GH_TOKEN","GITHUB_TOKEN","GPU_PR_READ_TOKEN"}}
    env.update(GIT_TERMINAL_PROMPT="0",GIT_ASKPASS="/bin/false",SSH_ASKPASS="/bin/false",GIT_CONFIG_GLOBAL="/dev/null",GIT_CONFIG_SYSTEM="/dev/null",GIT_CONFIG_NOSYSTEM="1",GIT_NO_REPLACE_OBJECTS="1",GIT_NO_LAZY_FETCH="1")
    return env
def git(root,*args):return subprocess.check_output(["git","-c","credential.helper=","-c","http.extraHeader=","-C",str(root),*args],env=git_env(),timeout=120)
def txt(root,*args):return git(root,*args).decode().strip()
def jsonwrite(path,data):
    with path.open("x",encoding="utf-8") as f:json.dump(data,f,indent=2);f.write("\n")
def replace_once(raw,old,new):
    need(raw.count(old)==1,"Exact algorithm edit marker changed");return raw.replace(old,new,1)
def variants(source):
    wrong_scan=replace_once(source,b"if (i<n) out[i] = prefix[i] + offsets[i/W];",b"if (i<n) out[i] = prefix[i];")
    wrong_compact=replace_once(source,b"if (mask[i]) out[1u+scan[i]]=i;",b"if (mask[i]) out[1u+scan[i]]=n-1-i;")
    return {"starter":source,"wrong-scan-offset":wrong_scan,"wrong-compact-index":wrong_compact}
def load_verifier():
    spec=importlib.util.spec_from_file_location("algorithm_verifier",FOLDER/"verify-algorithms.py")
    v=importlib.util.module_from_spec(spec);spec.loader.exec_module(v);return v
def fixture_argv(row):
    prefix=[row["op"]]
    if row["op"] in ("transpose","tiled-transpose"):prefix.extend([str(row["rows"]),str(row["cols"])])
    return prefix+list(map(str,row["words"]))
def case_matrix(source,fixtures):
    v=load_verifier();srcs=variants(source);rows=[]
    need(isinstance(fixtures,list) and len(fixtures)==18 and len({x["id"] for x in fixtures})==18,"Wrong exact lesson fixture inventory")
    need({x["op"] for x in fixtures}==set(v.OPS),"All ten actual CLI operations must be covered")
    def add(name,argv,variant="starter",literal=None):
        expected=v.expected_case(argv,variant)
        if literal is not None:need(expected["correct"]==literal and expected["expected_readback"]==literal,"Independent oracle differs from exact literal lesson fixture "+name)
        rows.append(dict(name=name,variant=variant,argv=argv,sha256=sha(srcs[variant]),**expected))
    byid={x["id"]:x for x in fixtures}
    for row in fixtures:add(row["id"],fixture_argv(row),literal=row["expected"])
    max_words=[4294967295,2,*range(1,256)]
    add("reduce-max-257",["reduce",*map(str,max_words)])
    add("scan-max-257",["scan",*map(str,max_words)])
    add("tile-cross-grid",["tiled-transpose","9","9",*map(str,range(1,82))])
    add("wrong-scan-offset-tail",fixture_argv(byid["scan-tail"]),"wrong-scan-offset")
    add("wrong-compaction-index",fixture_argv(byid["compact-duplicates"]),"wrong-compact-index")
    add("invalid-u32-overflow",["reduce","4294967296"])
    add("invalid-matrix-shape",["transpose","2","3","1","2"])
    need(len({r["name"] for r in rows})==len(rows) and all(re.fullmatch(r"[a-z0-9-]+",r["name"]) for r in rows),"Duplicate/invalid exact case names")
    return rows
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
    candidates=[work/"lock.json",work/"lesson-fixtures.json",work/"actual-case-summary.json"]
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
    need(len(paths)<=800 and total<=MAX_ARTIFACT,"Evidence budget exceeded")
    items=[]
    for p,rel in paths:
        data=p.read_bytes();dst=upload/rel;dst.parent.mkdir(parents=True,exist_ok=True)
        with dst.open("xb") as f:f.write(data)
        items.append(dict(path=rel.as_posix(),bytes=len(data),sha256=sha(data)))
    manifest=dict(scope="Bounded raw current GPU-B algorithm evidence; no binaries/image",files=items,bytes=sum(x["bytes"] for x in items))
    summary.update(raw_evidence_files=len(items),raw_evidence_bytes=manifest["bytes"])
    manifest_bytes=(json.dumps(manifest,indent=2)+"\n").encode();summary_bytes=(json.dumps(summary,indent=2)+"\n").encode()
    need(manifest["bytes"]+len(manifest_bytes)+len(summary_bytes)<=MAX_ARTIFACT,"Aggregate evidence with manifests exceeds bound")
    (upload/"artifact-manifest.json").write_bytes(manifest_bytes);(upload/"qualification-summary.json").write_bytes(summary_bytes)

def main():
    ap=argparse.ArgumentParser();ap.add_argument("--execute-hosted",action="store_true");ap.add_argument("--lock-sha256",required=True);ap.add_argument("--checkout",required=True,type=Path);ap.add_argument("--work",required=True,type=Path);ap.add_argument("--upload",required=True,type=Path);a=ap.parse_args()
    need(a.execute_hosted and os.environ.get("GITHUB_ACTIONS")=="true" and os.environ.get("GITHUB_REPOSITORY")==REPO and os.environ.get("GITHUB_REF")==TRIGGER,"Not actual authorized isolated hosted GPU-B algorithm experiment")
    root=a.checkout.resolve(strict=True);work=a.work.absolute();upload=a.upload.absolute();runner=Path(os.environ["RUNNER_TEMP"]).resolve(strict=True)
    need(work.parent.resolve(strict=True)==runner and upload.parent.resolve(strict=True)==runner and work!=upload and not work.exists() and not work.is_symlink() and not upload.exists() and not upload.is_symlink(),"Require fresh separate runner-temp work/upload")
    raw=(FOLDER/"lock.json").read_bytes();need(sha(raw)==a.lock_sha256 and re.fullmatch(r"[0-9a-f]{64}",a.lock_sha256),"Exact lock hash mismatch")
    lock=json.loads(raw)
    need(set(lock)=={"schema","scope","base","trigger","lesson_source","lesson_fixtures","files","original_inputs","simulator","cases","case_graph_sha256","launcher_paths"} and lock["schema"]==1,"Wrong exact lock schema")
    need(lock["base"]=={"commit":BASE,"tree":BASE_TREE} and lock["trigger"]==TRIGGER and lock["launcher_paths"]==LAUNCHER_PATHS and set(lock["files"])==set(FILE_NAMES) and set(lock["original_inputs"])==ORIGINAL_INPUTS,"Wrong exact base/trigger/file inventory lock")
    head=txt(root,"rev-parse","HEAD");need(head==os.environ.get("GITHUB_SHA") and txt(root,"rev-parse","HEAD^")==BASE and txt(root,"rev-parse",BASE+"^{tree}")==BASE_TREE,"Wrong actual isolated launcher ancestry")
    need(txt(root,"remote","get-url","origin") in {"https://github.com/snowch/c-foundry.git","https://github.com/snowch/c-foundry"},"Wrong actual origin")
    need(not txt(root,"status","--porcelain","--untracked-files=all"),"Dirty isolated launcher checkout")
    need(txt(root,"diff","--name-status",BASE,head).splitlines()==["A\t"+p for p in sorted(lock["launcher_paths"])],"Unexpected ordinary source/CI modification")
    for name,digest in lock["files"].items():
        p=FOLDER/name;need(p.is_file() and not p.is_symlink() and sha(p.read_bytes())==digest,"Wrong current exact experiment file "+name)
    for name,item in lock["original_inputs"].items():
        p=root/name;data=p.read_bytes();need(sha(data)==item["sha256"] and blob(data)==item["blob"] and len(data)==item["bytes"] and txt(root,"rev-parse",BASE+":"+name)==item["blob"],"Wrong exact original pinned build input")
    source=(FOLDER/"algorithms.cu").read_bytes();need(len(source)==lock["lesson_source"]["bytes"] and sha(source)==lock["lesson_source"]["sha256"] and blob(source)==lock["lesson_source"]["blob"],"Wrong exact local candidate lesson source")
    fixture_bytes=(FOLDER/"lesson-fixtures.json").read_bytes();need(len(fixture_bytes)==lock["lesson_fixtures"]["bytes"] and sha(fixture_bytes)==lock["lesson_fixtures"]["sha256"] and blob(fixture_bytes)==lock["lesson_fixtures"]["blob"],"Wrong exact local candidate lesson fixtures")
    cases=case_matrix(source,json.loads(fixture_bytes));need(cases==lock["cases"] and sha(json.dumps(cases,sort_keys=True,separators=(",",":")).encode())==lock["case_graph_sha256"] and len(cases)==25 and sum(c["expected_launches"] for c in cases)==46,"Wrong exact algorithm variant graph")
    need(sum(c["semantic_match"] is False for c in cases)==2 and sum(c["status"]==2 for c in cases)==2,"Wrong semantic/input negative graph")
    need(platform.system()=="Linux" and platform.machine()=="x86_64" and os.geteuid()!=0,"Requires ordinary non-root x86_64 Linux")
    verify_main(root);work.mkdir(mode=0o700);upload.mkdir(mode=0o700)
    summary=dict(schema=1,status="FAIL_NOT_QUALIFIED",scope="Actual external CPU-hosted GPGPU-Sim GPU-B algorithm functional evidence only; no browser/physical GPU, no ordinary course qualification",launcher_commit=head,launcher_tree=txt(root,"rev-parse","HEAD^{tree}"),workflow_run=os.environ.get("GITHUB_RUN_ID"),lesson_source=lock["lesson_source"],lesson_fixtures=lock["lesson_fixtures"],expected_cases=25,expected_named_launches=46)
    failure=None
    try:
        need(shutil.disk_usage(runner).free>=30*1024**3,"Insufficient actual simulator build capacity")
        env=clean_env(work);(work/"lock.json").write_bytes(raw);(work/"lesson-fixtures.json").write_bytes(fixture_bytes)
        build=work/"image-build"
        runner_script=root/"optional/tinydb-gpu/source/tools/run_tinydb_gpu_sim.sh"
        result=subprocess.run(["bash",str(runner_script),"build",str(build)],cwd=work,env=env,timeout=1860)
        need(result.returncode==0,"Actual pinned image build failed")
        image=(build/"image.id").read_text().strip();need(re.fullmatch(r"sha256:[0-9a-f]{64}",image),"Wrong actual image receipt")
        v=load_verifier()
        srcs=work/"variants";srcs.mkdir(); outcomes=[]
        for name,data in variants(source).items():(srcs/(name+".cu")).write_bytes(data)
        outroot=work/"cases";outroot.mkdir()
        for case in cases:
            out=outroot/case["name"]
            result=subprocess.run(["bash",str(FOLDER/"run-algorithms.sh"),str(build/"image.id"),str(srcs/(case["variant"]+".cu")),str(out),*case["argv"]],cwd=work,env=env,timeout=1260)
            need(result.returncode==case["status"],"Actual GPU-B algorithm case exit differs: "+case["name"])
            outcomes.append(v.verify_case(out,case,lock,image))
        need(sum(x["named_functional_launches"] for x in outcomes)==sum(x["named_executions"] for x in outcomes)==sum(x["completions"] for x in outcomes)==46,"Wrong combined actual named functional counts")
        need(sum(x["semantic_match"] is False for x in outcomes)==2 and sum(x["program_status"]==2 for x in outcomes)==2,"Actual semantic/input negative outcome count wrong")
        need(not txt(root,"status","--porcelain","--untracked-files=all"),"Isolated source changed during execution")
        verify_main(root);summary.update(status="PASS_CURRENT_GPU_B_ALGORITHMS_FUNCTIONAL_SIMULATOR",image_id=image,actual_semantic_rejections=2,actual_invalid_input_rejections=2,cases=outcomes)
        jsonwrite(work/"actual-case-summary.json",summary)
    except Exception as error:
        failure=error;summary["qualification_failure"]=str(error)
    try:stage(work,upload,summary)
    except Exception as error:
        # Retain original raw local evidence; remove only own failed upload staging.
        shutil.rmtree(upload);upload.mkdir();summary["status"]="FAIL_NOT_QUALIFIED";summary["capture_failure"]=str(error);jsonwrite(upload/"qualification-summary.json",summary)
        if failure is None:failure=error
    if failure is not None:raise RuntimeError("Actual GPU-B algorithm qualification not accepted: "+str(failure)) from failure
    print("PASS all25 actual GPU-B algorithm cases, 46 named functional launches/executions/completions; no physical GPU claim")
if __name__=="__main__":main()
