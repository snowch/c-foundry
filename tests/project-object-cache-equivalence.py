"""Compare actual uncached and optional object-path outcomes across all eight modules."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
PROJECTS = ("tinydb", "tinydb-query", "tinydb-persistence", "tinydb-pager", "tinydb-index",
            "tinydb-planner", "tinydb-recovery", "tinydb-app")
MODULES = ("table", "query", "persistence", "pager", "index", "planner", "recovery", "app")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--clang", default="clang")
    args = parser.parse_args()
    clang = shutil.which(args.clang)
    if not clang or not shutil.which("gcc"):
        raise RuntimeError("Actual GCC and Clang are required")
    with tempfile.TemporaryDirectory(prefix="foundry-object-equivalence-") as tmp, \
         tempfile.TemporaryDirectory(prefix="foundry-object-cumulative-", dir="/tmp") as cumulative, \
         tempfile.TemporaryDirectory(prefix="foundry-object-restored-", dir="/tmp") as restored:
        root = Path(tmp)
        (root/"tools").mkdir()
        (root/"bin").mkdir()
        (root/"bin/clang").symlink_to(Path(clang).resolve())
        for name in ("project.py", "project_profile.py", "project_object_cache.py"):
            shutil.copy2(ROOT/"tools"/name, root/"tools"/name)
        mod = root/"native/projects/tinydb"
        shutil.copytree(ROOT/"native/projects/tinydb", mod)
        env = dict(os.environ, PATH=str(root/"bin")+os.pathsep+os.environ["PATH"])
        for name in ("FOUNDRY_PROJECT_OBJECT_DIR", "FOUNDRY_PROJECT_PROFILE_FILE"):
            env.pop(name, None)
        reports = {"cumulative": [], "restored": []}

        def run(project, cc, ref, success, phase):
            profile = root/(phase+".jsonl")
            baseline_profile = root/(phase+"-baseline.jsonl")
            opts = ["--reference"] if ref else []
            command = [os.sys.executable, str(root/"tools/project.py"), project, "--compiler", cc]+opts
            a = subprocess.run(command, capture_output=True, cwd=root,
                               env=dict(env, FOUNDRY_PROJECT_PROFILE_FILE=str(baseline_profile)))
            b = subprocess.run(command, capture_output=True, cwd=root,
                               env=dict(env, FOUNDRY_PROJECT_PROFILE_FILE=str(profile),
                                        FOUNDRY_PROJECT_OBJECT_DIR=cumulative if phase=="cumulative" else restored))
            assert (a.returncode, a.stdout, a.stderr)==(b.returncode, b.stdout, b.stderr), (project, cc, ref, a.stderr, b.stderr)
            assert (b.returncode==0)==success, (project, cc, ref, b.stderr)
            r = json.loads(profile.read_text().splitlines()[-1])
            assert r["compile_exit"]==0 and (r["test_exit"]==0)==success
            for path, digest in {**r["input_sha256"], **r["project_header_sha256"]}.items():
                assert hashlib.sha256((root/path).read_bytes()).hexdigest()==digest
            c = r["object_cache"]
            if cc=="gcc" and project in ("tinydb-pager","tinydb-index","tinydb-recovery","tinydb-app"):
                assert c["mode"]=="gcc-object" and c["hits"]+c["misses"]==len(r["inputs"])-1
                assert c["compiled"]==c["misses"]+1 and c["links"]==1
            else:
                assert c["mode"]=="uncached" and c["hits"]==0
            reports[phase].append(r)
        for i,(project,module) in enumerate(zip(PROJECTS,MODULES)):
            for cc in ("gcc","clang"):
                run(project,cc,False,False,"cumulative")
                run(project,cc,True,True,"cumulative")
            (mod/(module+".c")).write_bytes((mod/".reference"/(module+".c")).read_bytes()+b"\n/* isolated verification edit */\n")
            run(project,"gcc",False,True,"cumulative")
            if i>=6:
                run(project,"clang",False,True,"cumulative")
        for project in PROJECTS:
            run(project,"gcc",False,True,"restored")
        for phase,expected in (("cumulative",42),("restored",8)):
            rows=reports[phase]
            assert len(rows)==expected and next(r for r in rows if r["object_cache"]["mode"]=="gcc-object")["object_cache"]["hits"]==0
            hits=sum(r["object_cache"]["hits"] for r in rows)
            assert hits>0
            print("PASS actual "+phase+" paired cached/uncached GCC/Clang outcomes; "+str(expected)+" invocations, "+str(hits)+" module hits")


if __name__ == "__main__":
    main()
