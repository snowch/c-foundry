"""Inspect exact prior UI archive, do not execute or extract any archive member on host."""
import argparse, hashlib, json, subprocess, pathlib, tarfile, zipfile, io
P=pathlib.Path
HERE=P(__file__).resolve().parent
LOCK=json.loads((HERE/"lock.json").read_text())
MODULES="table query persistence pager index planner recovery app column analytics operators transaction coordinator versions journal service".split()
PROJECTS=["tinydb"]+["tinydb-"+m for m in MODULES[1:-1]]+["tinydb-journal-owner","tinydb-service"]
MARKER=('#include <stdio.h>\n/* café 漢字 $(touch /tmp/SHOULD_NOT_EXIST) */\n'
        'int main(void) { puts("C self-hosted source!"); return 0; }\n').encode()
def need(value,error):
    if not value: raise ValueError(error)
def digest(data): return hashlib.sha256(data).hexdigest()
def git(checkout,*args): return subprocess.check_output(["git","-C",str(checkout),*args]).decode().strip()
def metadata(run,job,artifact):
    need(run["id"]==LOCK["run"] and run["run_attempt"]==LOCK["attempt"] and run["head_sha"]==LOCK["head"]
         and run["head_commit"]["tree_id"]==LOCK["tree"] and run["repository"]["id"]==LOCK["repository_id"]
         and run["path"]==".github/workflows/pages.yml" and run["conclusion"]=="success", "wrong source run")
    need(job["id"]==LOCK["job"] and job["run_id"]==LOCK["run"] and job["run_attempt"]==LOCK["attempt"]
         and job["head_sha"]==LOCK["head"] and job["name"]=="guest-checks" and job["conclusion"]=="success"
         and any(s["name"]=="Save browser verification screenshots and logs" and s["conclusion"]=="success" for s in job["steps"]), "wrong source job")
    a=artifact
    need(a["id"]==LOCK["artifact"] and a["name"]==LOCK["artifact_name"] and a["size_in_bytes"]==LOCK["zip_bytes"]
         and a["digest"]=="sha256:"+LOCK["zip_sha256"] and not a["expired"]
         and a["workflow_run"]["id"]==LOCK["run"] and a["workflow_run"]["head_sha"]==LOCK["head"]
         and a["workflow_run"]["repository_id"]==LOCK["repository_id"],"wrong source artifact")
def checkout_read(checkout,ref,p):
    return subprocess.check_output(["git","-C",str(checkout),"show",ref+":"+p])
def inspect(checkout,ref,zipped):
    need(git(checkout,"rev-parse",ref+"^{tree}")==LOCK["tree"],"wrong exact source tree")
    need(len(zipped)==LOCK["zip_bytes"] and digest(zipped)==LOCK["zip_sha256"],"wrong artifact ZIP identity")
    with zipfile.ZipFile(io.BytesIO(zipped)) as z:
        names=z.namelist(); need(len(names)==len(set(names)),"duplicate artifact member")
        archive=z.read("c-work.tar.gz")
        profile=json.loads(z.read("tinydb-project-profile-learner.json"))
        partial=json.loads(z.read("tinydb-restored-framed-guest.json"))
    need(len(archive)==LOCK["archive_bytes"] and digest(archive)==LOCK["archive_sha256"],"wrong original archive bytes")
    need(profile["phase"]=="learner" and len(profile["records"])==60
         and profile["totals"]["translationUnits"]==605 and profile["totals"]["linkedInvocations"]==60,"wrong historical source profile")
    expected_partial=["restored_edit_"+p for p in PROJECTS if p!="tinydb-journal-owner"]+["restored_contract_"+p for p in PROJECTS]
    need([(s["label"],s["exitCode"]) for s in partial["stages"]]==[(p,0) for p in expected_partial],"wrong historical complete restore scope")
    # Historical status only establishes archive provenance; never contributes to experimental result.
    read=lambda p: checkout_read(checkout,ref,p)
    canonical=json.loads(read("dist/assets/c-foundry-browser-manifest.json"))
    want={v["path"]:{"bytes":v["bytes"],"sha256":v["sha256"]} for v in canonical["files"]}
    need(canonical["root"]=="c-foundry" and len(want)==LOCK["canonical_source_files"],"wrong exact source manifest")
    edits={"native/demos/counter.c":MARKER}
    for module in MODULES:
        name="column-portable" if module=="column" else module
        edit="checkpoint" if module=="table" else module
        edits["native/projects/tinydb/"+module+".c"]=read("native/projects/tinydb/.reference/"+name+".c")+("\n/* "+edit+" verification edit */\n").encode()
    expected_extra={".build/native/counter",".build/clang-bridge/counter","tools/__pycache__/project_profile.cpython-312.pyc"}
    expected_extra|={".build/projects/"+p+"/student/tests" for p in PROJECTS}
    for path,value in edits.items(): want[path]={"bytes":len(value),"sha256":digest(value)}
    actual={};seen=set()
    with tarfile.open(fileobj=io.BytesIO(archive),mode="r:gz") as t:
        for member in t:
            path=pathlib.PurePosixPath(member.name)
            need(path.parts and path.parts[0]=="c-foundry" and not path.is_absolute() and ".." not in path.parts
                 and path.as_posix()==member.name.rstrip("/") and path.as_posix() not in seen
                 and (member.isfile() or member.isdir()),"unexpected tar path/type")
            seen.add(path.as_posix())
            if member.isfile():
                content=t.extractfile(member).read()
                actual[path.relative_to("c-foundry").as_posix()]={"bytes":len(content),"sha256":digest(content)}
    need(set(actual)==set(want)|expected_extra,"wrong complete archive member identity")
    need(all(actual[p]==want[p] for p in want),"original archive differs from exact source manifest + edits")
    return archive,{"lock":LOCK,"source_files":want,"archive_member_count":len(seen),
                    "archived_generated":sorted(expected_extra),"projects":PROJECTS}
def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("checkout",type=P);ap.add_argument("zip",type=P);ap.add_argument("output",type=P)
    ap.add_argument("--local-tree-ref",help="LOCAL proof only, not accepted by hosted workflow")
    ap.add_argument("--metadata",type=P)
    args=ap.parse_args()
    ref=args.local_tree_ref or "HEAD"
    if not args.local_tree_ref:
        need(git(args.checkout,"rev-parse","HEAD")==LOCK["checkout"],"wrong actual integration checkout")
        need(args.metadata is not None,"metadata required")
        metadata(*(json.loads((args.metadata/(name+".json")).read_text()) for name in ["run","job","artifact"]))
    archive,report=inspect(args.checkout,ref,args.zip.read_bytes())
    args.output.mkdir(parents=True,exist_ok=True)
    # Prior artifact is read-only provenance; no historical archive is staged for guest upload.
    (args.output/"exact-source.json").write_text(json.dumps(report,sort_keys=True))
    with zipfile.ZipFile(args.zip) as previous:
        (args.output/"historical-profile.json").write_bytes(previous.read("tinydb-project-profile-learner.json"))
    print(f"PASS original artifact ZIP / UI archive and all {len(report['source_files'])} exact source file identities; 17 edits; historical provenance only, no old archive staged for guest upload")
if __name__=="__main__": main()
