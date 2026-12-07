#!/usr/bin/env python3
"""Isolated exact-source current TinyDB GPGPU-Sim functional qualification.

Only the explicitly guarded hosted experiment is allowed to build/run Docker.
No target branch push, deployment, ordinary required CI, guest or hardware claim.
"""
import argparse
import errno
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import platform
import re
import shlex
import shutil
import stat
import subprocess
import sys
import urllib.error
import urllib.request
from contextlib import contextmanager

REPO = "snowch/c-foundry"
ORIGIN = "https://github.com/snowch/c-foundry.git"
# Step-local Actions token is consumed before any child command is created.
# It is retained only for exact read-only PR metadata requests in this process.
_PR_READ_TOKEN = os.environ.pop("GPU_PR_READ_TOKEN", None)
TRIGGER = 'refs/heads/experiment/218-tinydb-gpu-native160-165-26a'
BASE = '0b2326b73101fc212b8e712227f382c273fac711'
BASE_TREE = '6c929ee808db5d9b1b14de1dfee0afb773839d3d'
# Historical successful run is preserved as scoped provenance only, never evidence reused.
PRIOR_ACTUAL_SIMULATOR = {'run': 47844357844, 'sha': '5a0f1de1b631a531e6acb311e5578351b5fda8fa', 'tree': '813fca11645e91a50d35a90fcc931da9d9d7d4b0', 'prior_target': 'a935d3971e03c0040465e8eb3a38bc417a365c04', 'scope': 'Historical only, not imported as current qualification'}
TARGET = '26a7ac7ec622b8d3c09faf9c47f68a15a1a0f477'
TARGET_TREE = 'fbb2b614d1e4ac905f49aa4a866a67b4781edfc6'
CHAIN = [{'sha': '0d5e39223dd981a88609943100e535731a25bbac', 'tree': '4ae53e235be35a9b924a5eb47e5beb32a86974cd', 'parent': '0b2326b73101fc212b8e712227f382c273fac711'}, {'sha': '15b2f539af50d711e9a010363622b06e248af497', 'tree': 'e1df7faeb77c7573ced9daec82c04dc412a2c745', 'parent': '0d5e39223dd981a88609943100e535731a25bbac'}, {'sha': '6b77fe53a31c332c937c8720e4952f9d1d0d91a3', 'tree': 'cc6ee3c5dd84d65818475b2ceb05ff0e10902d0c', 'parent': '15b2f539af50d711e9a010363622b06e248af497'}, {'sha': '182e1cfb640a2f43042626adfdfe67e80e918e77', 'tree': '5e8deb1a46d2a3b21ecb13c6533c4d9333705016', 'parent': '6b77fe53a31c332c937c8720e4952f9d1d0d91a3'}, {'sha': '17a8454eacf58c0af98182f06201f14e110ac624', 'tree': '732c1ebc878f9fa5fdffb8edf3d735b8cbcb0729', 'parent': '182e1cfb640a2f43042626adfdfe67e80e918e77'}, {'sha': '0b33b49fa2ff3e1f4e0f276002ec72327548a276', 'tree': '112503d076ec144024e2e4ccec22bde9fb27d20a', 'parent': '17a8454eacf58c0af98182f06201f14e110ac624'}, {'sha': '2aaa410d74f1f049037dc401e078c09330a94a96', 'tree': 'a774b0c05814035067b20e1eecfdf3331fdbd7ea', 'parent': '0b33b49fa2ff3e1f4e0f276002ec72327548a276'}, {'sha': 'dcfd63e15f2ac5a459a15a18839d60cf0ade5c3a', 'tree': 'ccde5b014a372058261637c4de650ad2ecb4b497', 'parent': '2aaa410d74f1f049037dc401e078c09330a94a96'}, {'sha': '7e4867437f5e9c93f28448ea9667ce2d9260d4ab', 'tree': 'e591820ea629cbbf0419412a1a1b8d22c0041493', 'parent': 'dcfd63e15f2ac5a459a15a18839d60cf0ade5c3a'}, {'sha': 'c2afb952ef38aceb6656852ce2fabc48428c9e6e', 'tree': '3a105888f09a1d6d441626d6b49baa2e60bbb72c', 'parent': '7e4867437f5e9c93f28448ea9667ce2d9260d4ab'}, {'sha': '5ac23687d55bd7a5abb23e7e0b88cedf6d0ee91b', 'tree': '7e997ccdb2895a8c15e3ddc5f46a3fe60acf8640', 'parent': 'c2afb952ef38aceb6656852ce2fabc48428c9e6e'}, {'sha': 'e6d16bb6154fae9f4f40489253e6c6dca503966c', 'tree': '81517c1ed96d9b441c4ed3df867850009eea5009', 'parent': '5ac23687d55bd7a5abb23e7e0b88cedf6d0ee91b'}, {'sha': '738a49e07fe3019a214dbc558a40838fbae1cad6', 'tree': '727385aee779126aa0bf4a5f7115b1e164943348', 'parent': 'e6d16bb6154fae9f4f40489253e6c6dca503966c'}, {'sha': 'ce648fcb6eac25b60a86c4da4def1b66f8aaafa1', 'tree': '2de6e73d388dd703f7ac31bdda0340f0960ff890', 'parent': '738a49e07fe3019a214dbc558a40838fbae1cad6'}, {'sha': '9fccd57858f85bd6f85b9a7e2c2ba1010336e6f9', 'tree': '0defb4310be2262e98f4c99e91ddd3fbdf4427be', 'parent': 'ce648fcb6eac25b60a86c4da4def1b66f8aaafa1'}, {'sha': '57d1da977b97e2f23ae221876b65237d48c0f27b', 'tree': '5094b3413ee95c4e488f5e0938994e39f8d5bdfb', 'parent': '9fccd57858f85bd6f85b9a7e2c2ba1010336e6f9'}, {'sha': '061256b5066f3839a76de95d23aaf85a64963f96', 'tree': '7c0094d45ed32a3c8d23ecd52523807dee6e418d', 'parent': '57d1da977b97e2f23ae221876b65237d48c0f27b'}, {'sha': 'aaba94a95761d77ffa49753a65cd5e9452e754fc', 'tree': '707d8956a4e63d626d81c050150f8d7f7946c137', 'parent': '061256b5066f3839a76de95d23aaf85a64963f96'}, {'sha': 'd308e30f7bfa2714afe974a10b1c6eb34b0aa128', 'tree': '2fe8902ce0b881b99b8227a881e336fbe1ef4f5b', 'parent': 'aaba94a95761d77ffa49753a65cd5e9452e754fc'}, {'sha': 'fcebc043e20f1448e39e853001dcd176bf732ab4', 'tree': '5daf27984b523e16fdcc12586dbfd86aeb4b7996', 'parent': 'd308e30f7bfa2714afe974a10b1c6eb34b0aa128'}, {'sha': '5b3b1dbaf07c99e2f6179231259e14d054eb3ae6', 'tree': 'b17ee7c28db7fdaf53b290c88bc4842806ed6d17', 'parent': 'fcebc043e20f1448e39e853001dcd176bf732ab4'}, {'sha': '42abc2f92f05cc6d6da35b63831761a26ab1571c', 'tree': 'e5a1bc0cdcaea3aa549010933d380962ffc003ea', 'parent': '5b3b1dbaf07c99e2f6179231259e14d054eb3ae6'}, {'sha': '4bd95d23f05e21aae81ba57415f5cf66ba3c0ceb', 'tree': 'cb390b5f98ff279eb1fc6f14d2833e64ac04094b', 'parent': '42abc2f92f05cc6d6da35b63831761a26ab1571c'}, {'sha': 'a935d3971e03c0040465e8eb3a38bc417a365c04', 'tree': '8a0749a9a368c32689f7d3feef674589c8ce89ee', 'parent': '4bd95d23f05e21aae81ba57415f5cf66ba3c0ceb'}, {'sha': '26a7ac7ec622b8d3c09faf9c47f68a15a1a0f477', 'tree': 'fbb2b614d1e4ac905f49aa4a866a67b4781edfc6', 'parent': 'a935d3971e03c0040465e8eb3a38bc417a365c04'}]
SOURCE_REF = 'refs/heads/feature/160-native-lesson-editors'
SOURCE_PR = 165
SOURCE_ONLY = {'commit': '26a7ac7ec622b8d3c09faf9c47f68a15a1a0f477', 'date': '2026-12-07', 'id': 'd4454360dccae5cfb076ed4a34beb4817f748e75eaa266c7fc81b2440f06af20', 'bytes': 28294236, 'files': 235, 'receipt_sha256': '24c5bc47c34716859098186ff4f213bfd8f38fc268af42846322386e7a8b5ce4'}
CASE_GRAPH = {'files_sha256': 'f2db6394597a35cc5238fdb3fcd357f5d72ccbfd1a9bdec97f8c02f55ed16c27', 'cases': 13, 'expected_named_launches': 214, 'per_case_launches': {'reference': 36, 'starter': 0, 'edited-positive': 36, 'edited-negative': 2, 'phase0-regression': 36, 'group/reference': 42, 'group/starter': 0, 'group/edited-positive': 42, 'group/edited-negative': 3, 'join/reference': 8, 'join/starter': 0, 'join/edited-positive': 8, 'join/edited-negative': 1}}
BASE_DIGEST = "sha256:1ae7da75d01d7b1317621c7a8f8b0f507a6e26182232f0ebfc38beb45ed3362d"
SIM_REV = "c3eeb6d19016960ab66789efdd8a3200cc30222a"
MAX_ARTIFACT = 128 * 1024**2
MAX_FILE = 64 * 1024**2
MAX_FILES = 800
ARCHIVE = "optional-tinydb-gpu-source.tar.gz"
MANIFEST = "optional-tinydb-gpu-source-manifest.json"
HELPER = "optional-tinydb-gpu-unpack.py"
CORE = "c-foundry-browser.tar.gz"
LAUNCHER_PATHS = ['.github/workflows/tinydb-gpu-standalone-simulator-experiment.yml', 'experiments/tinydb-gpu-standalone/README.md', 'experiments/tinydb-gpu-standalone/lock.json', 'experiments/tinydb-gpu-standalone/run.py']

def need(ok, message):
    if not ok:
        raise RuntimeError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def blob(data):
    return hashlib.sha1(b"blob " + str(len(data)).encode("ascii") + b"\0" + data).hexdigest()


def safe_relative(name):
    need(isinstance(name, str) and 0 < len(name) <= 400, "invalid relative path")
    p = PurePosixPath(name)
    need(not p.is_absolute() and p.as_posix() == name and
         all(x not in (".", "..") and x and "\\" not in x and
             not any(ord(c) < 32 or ord(c) == 127 for c in x) for x in p.parts), "unsafe relative path")
    return p


def git_env():
    env = dict(os.environ)
    # Do not inherit unrelated checkout config, alternate credentials, replacement
    # objects, or a lazy fetch. The only hosted remote is the public pinned repo.
    for key in list(env):
        if key.startswith("GIT_"):
            env.pop(key)
    env.update(GIT_TERMINAL_PROMPT="0", GIT_ASKPASS="/bin/false", SSH_ASKPASS="/bin/false",
               GIT_CONFIG_GLOBAL="/dev/null", GIT_CONFIG_SYSTEM="/dev/null",
               GIT_CONFIG_NOSYSTEM="1", GIT_NO_REPLACE_OBJECTS="1", GIT_NO_LAZY_FETCH="1")
    return env


def git(repo, *args, data=None):
    result = subprocess.run(["git", "-c", "credential.helper=", "-c", "http.extraHeader=",
                             "-C", str(repo), *map(str, args)], input=data,
                            stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=git_env(), timeout=300)
    need(result.returncode == 0, "Read-only/local Git " + str(args[0]) +
         " failed; stop without alternate authentication: " + result.stderr.decode(errors="replace")[-500:])
    return result.stdout


def text(repo, *args):
    return git(repo, *args).decode().strip()


def identity(repo, detail):
    commit = detail["sha"]
    need(re.fullmatch(r"[0-9a-f]{40}", commit), "invalid pinned commit")
    raw = git(repo, "cat-file", "commit", commit)
    need(hashlib.sha1(b"commit " + str(len(raw)).encode() + b"\0" + raw).hexdigest() == commit,
         "commit object identity mismatch: " + commit)
    need(text(repo, "rev-parse", commit + "^{tree}") == detail["tree"], "tree mismatch: " + commit)
    if "parent" in detail:
        parents = [line[7:].decode() for line in raw.split(b"\n\n", 1)[0].splitlines() if line.startswith(b"parent ")]
        need(parents == [detail["parent"]], "sole parent mismatch: " + commit)


def write_json(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("x", encoding="utf-8") as file:
        json.dump(obj, file, indent=2)
        file.write("\n")


def validate_lock(lock):
    need(set(lock) == {"schema", "repository", "origin", "trigger_ref", "scope", "base", "target",
                       "source_pr", "source_ref", "chain", "critical_inputs", "source_only", "simulator",
                       "launcher_paths", "prepared", "prior_actual_simulator", "case_graph"},
         "wrong exact standalone lock field inventory")
    need(lock["schema"] == 2 and lock["repository"] == REPO and lock["origin"] == ORIGIN
         and lock["trigger_ref"] == TRIGGER and lock["launcher_paths"] == LAUNCHER_PATHS, "experiment scope mismatch")
    need(lock["base"] == {"sha":BASE,"tree":BASE_TREE,"parent":"c8eb26a04f93f8a173ffcb13c6e69baf27f72109"},
         "base pin mismatch")
    need(lock["chain"] == CHAIN and len(CHAIN)==25 and lock["target"] == CHAIN[-1] and
         CHAIN[-1]["sha"]==TARGET and CHAIN[-1]["tree"]==TARGET_TREE, "target exact ordered ordinary successor chain mismatch")
    previous=BASE
    for detail in CHAIN:
        need(set(detail)=={"sha","tree","parent"} and detail["parent"]==previous and
             re.fullmatch(r"[0-9a-f]{40}",detail["sha"]) and re.fullmatch(r"[0-9a-f]{40}",detail["tree"]),
             "invalid exact ordered source commit/tree/parent")
        previous=detail["sha"]
    need(type(SOURCE_PR) is int and SOURCE_PR > 0 and lock["source_pr"] == SOURCE_PR and
         isinstance(SOURCE_REF,str) and SOURCE_REF.startswith("refs/heads/") and SOURCE_REF not in (TRIGGER,"refs/heads/main") and
         lock["source_ref"] == SOURCE_REF, "ordinary exact public source branch/PR pin mismatch")
    need(isinstance(SOURCE_ONLY,dict) and lock["source_only"] == SOURCE_ONLY and
         lock["source_only"]["commit"] == TARGET and lock["prepared"]["receipt_files"] == 154
         and lock["prepared"]["receipt_sha256"] == "921864179e516799bbc6d2c304a1ba2103b62977deca0af2ee23c542a6a35cd4",
         "source/qualification receipt lock mismatch")
    need(lock["simulator"]["base_digest"] == BASE_DIGEST and lock["simulator"]["revision"] == SIM_REV
         and lock["simulator"]["cuda_release"] == "12.8.61" and lock["simulator"]["c_compiler_version"] == "13.3.0"
         and len(lock["simulator"]["config_receipt"]) == 8 and lock["simulator"]["min_free_bytes"] == 30*1024**3,
         "pinned simulator/environment scope mismatch")
    need(lock["prior_actual_simulator"] == PRIOR_ACTUAL_SIMULATOR and lock["case_graph"] == CASE_GRAPH,
         "historical provenance/current expected graph mismatch")
    need(len(lock["critical_inputs"]) == 17 and len({x["path"] for x in lock["critical_inputs"]}) == 17,
         "missing or extra locked current critical sources")
    for item in lock["critical_inputs"]:
        need(set(item)=={"path","size","sha256","blob"} and type(item["size"]) is int and item["size"] >= 0
             and re.fullmatch(r"[0-9a-f]{64}",item["sha256"]) and re.fullmatch(r"[0-9a-f]{40}",item["blob"]),
             "invalid current critical source pin")
        safe_relative(item["path"])



def verify_blob(repo, commit, item):
    path = str(safe_relative(item["path"]))
    expected = item["blob"]
    need(text(repo, "rev-parse", commit + ":" + path) == expected, "immutable path changed: " + path)
    need(text(repo, "cat-file", "-t", expected) == "blob", "immutable path is not blob")
    data = git(repo, "cat-file", "blob", expected)
    verify_piece(data, item)
    return data


def verify_piece(data, item):
    need(len(data) == item["size"] and sha(data) == item["sha256"] and blob(data) == item["blob"],
         "locked piece/blob/hash size mismatch: " + item["path"])



def ls_tree(repo, commit):
    result = {}
    for item in git(repo, "ls-tree", "-r", "-z", commit).split(b"\0"):
        if item:
            meta, path = item.decode().split("\t",1)
            result[path] = meta
    return result


class NoPRRedirect(urllib.request.HTTPRedirectHandler):
    """Never follow a redirection for the exact GitHub PR metadata endpoint."""
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def public_pull(lock):
    """Exact public PR identity; scoped hosted read-only API credential only."""
    need(lock["source_pr"]==SOURCE_PR,"wrong exact PR metadata endpoint")
    url="https://api.github.com/repos/"+REPO+"/pulls/"+str(SOURCE_PR)
    request=urllib.request.Request(url,headers={"User-Agent":"c-foundry-exact-functional-qualification",
                                               "Accept":"application/vnd.github+json"},method="GET")
    if os.environ.get("GITHUB_ACTIONS")=="true":
        # Actions tokens are opaque; enforce only bounded safe HTTP-header bytes.
        need(isinstance(_PR_READ_TOKEN,str) and 0<len(_PR_READ_TOKEN)<=8192 and all(33<=ord(c)<=126 for c in _PR_READ_TOKEN),"missing/invalid read-only PR API credential")
        request.add_unredirected_header("Authorization","Bearer "+_PR_READ_TOKEN)
    opener=urllib.request.build_opener(NoPRRedirect())
    try:
        with opener.open(request,timeout=30) as response:
            need(response.geturl()==url and response.status==200,"ordinary public PR lookup did not return exact endpoint")
            raw=response.read(2*1024*1024+1)
    except urllib.error.HTTPError as error:
        # Never serialize headers, response body or request/credential data.
        raise RuntimeError("ordinary PR API HTTP failure: "+str(error.code)) from None
    except (urllib.error.URLError,TimeoutError,OSError):
        raise RuntimeError("ordinary PR API transport failure") from None
    need(len(raw)<=2*1024*1024,"ordinary PR response exceeds bound")
    value=json.loads(raw)
    expected={"number":lock["source_pr"],"state":"open","merged":False,
              "head":{"ref":lock["source_ref"].removeprefix("refs/heads/"),"sha":TARGET,"repo":REPO},
              "base":{"ref":"main","sha":BASE,"repo":REPO}}
    actual={"number":value["number"],"state":value["state"],"merged":value["merged"],
            "head":{"ref":value["head"]["ref"],"sha":value["head"]["sha"],"repo":value["head"]["repo"]["full_name"]},
            "base":{"ref":value["base"]["ref"],"sha":value["base"]["sha"],"repo":value["base"]["repo"]["full_name"]}}
    need(actual==expected,"ordinary PR head/base/repository changed")
    return actual


def public_refs(repo,lock):
    """Verify exact named refs independently of FETCH_HEAD and API metadata."""
    git(repo,"check-ref-format",lock["source_ref"])
    lines=text(repo,"ls-remote","--exit-code","origin","refs/heads/main",lock["source_ref"]).splitlines()
    need(len(lines)==2 and set(lines)=={BASE+"\trefs/heads/main",TARGET+"\t"+lock["source_ref"]},
         "ordinary public source branch or actual main moved")
    return {"refs/heads/main":BASE,lock["source_ref"]:TARGET}


def verify_checkout(repo,detail):
    """Read all exact tracked source bytes, modes and index against pinned tree."""
    identity(repo,detail)
    commit=detail["sha"]
    need(text(repo,"rev-parse","HEAD")==commit and text(repo,"rev-parse","HEAD^{tree}")==detail["tree"],
         "actual detached checkout wrong source identity")
    need(not text(repo,"status","--porcelain","--untracked-files=all"),"actual detached checkout dirty")
    need(not git(repo,"ls-files","--others","--ignored","--exclude-standard","-z","--","dist"),
         "unexpected ignored source under copied dist")
    leaves=ls_tree(repo,commit)
    index={}
    for item in git(repo,"ls-files","--stage","-z").split(b"\0"):
        if not item:continue
        meta,name=item.decode().split("\t",1)
        need(name not in index,"duplicate tracked index path")
        index[name]=meta
    need(set(leaves)==set(index),"exact tracked path/index inventory differs")
    entries=hashlib.sha256();total=0;checked_dirs=set()
    for name,meta in sorted(leaves.items()):
        safe_relative(name)
        mode,typ,oid=meta.split()
        need(mode in ("100644","100755") and typ=="blob" and index[name]==mode+" "+oid+" 0",
             "unsupported source mode or exact index mismatch: "+name)
        path=repo/name
        for parent in path.parents:
            if parent==repo or parent in checked_dirs:break
            need(stat.S_ISDIR(parent.lstat().st_mode),"linked/nonregular tracked source parent: "+name)
            checked_dirs.add(parent)
        info=path.lstat();need(stat.S_ISREG(info.st_mode) and bool(info.st_mode & stat.S_IXUSR)==(mode=="100755"),
                              "linked/nonregular or wrong executable source mode: "+name)
        h=hashlib.sha1(("blob %d\0"%info.st_size).encode());n=0
        with path.open("rb") as file:
            while chunk:=file.read(1024*1024):
                h.update(chunk);n+=len(chunk)
        need(n==info.st_size and h.hexdigest()==oid,"actual tracked source bytes differ: "+name)
        total+=n;entries.update((name+"\0"+mode+"\0"+oid+"\n").encode())
    return {"commit":commit,"tree":detail["tree"],"files":len(leaves),"bytes":total,"tracked_inventory_sha256":entries.hexdigest()}


def hosted_import(launcher, work, logs, lock):
    need(os.environ.get("GITHUB_REPOSITORY") == REPO and os.environ.get("GITHUB_REF") == TRIGGER,
         "not the isolated authorized branch")
    need(text(launcher,"rev-parse","HEAD")==os.environ.get("GITHUB_SHA"),"event checkout identity mismatch")
    need(text(launcher,"remote","get-url","origin") in {ORIGIN,ORIGIN.removesuffix(".git")},"unexpected launcher origin")
    event=text(launcher,"rev-parse","HEAD")
    event_detail={"sha":event,"tree":text(launcher,"rev-parse","HEAD^{tree}"),"parent":BASE}
    launcher_inventory=verify_checkout(launcher,event_detail)
    identity(launcher,lock["base"])
    need(os.geteuid()!=0,"host qualification must run as ordinary non-root user")
    repo=work/"import-repo"
    repo.mkdir();git(repo,"init");git(repo,"remote","add","origin",ORIGIN)
    pr=public_pull(lock);refs=public_refs(repo,lock)
    # Fetch exact public branch head, explicitly limited to the exact reviewed
    # successors and accepted base. No old bundle, alternate objects, candidate artifact, or credentials.
    git(repo,"fetch","--no-tags","--depth="+str(len(lock["chain"])+1),"origin",lock["source_ref"])
    need(text(repo,"rev-parse","FETCH_HEAD")==TARGET,"ordinary branch fetch returned wrong exact target")
    identity(repo,lock["base"])
    for detail in lock["chain"]:identity(repo,detail)
    need(text(repo,"rev-list","--reverse","--ancestry-path",BASE+".."+TARGET).splitlines()==[x["sha"] for x in lock["chain"]],"wrong exact ordinary source ancestry")
    a,b=ls_tree(repo,BASE),ls_tree(launcher,event)
    need(not (set(a)-set(b)) and all(a[k]==b[k] for k in a) and
         sorted(set(b)-set(a))==sorted(LAUNCHER_PATHS),"launcher has unexpected product/required paths")
    git(repo,"checkout","--detach",TARGET)
    inventory=verify_checkout(repo,lock["target"])
    need(public_pull(lock)==pr and public_refs(repo,lock)==refs,"ordinary source drifted during direct checkout")
    write_json(logs/"exact-import.json",{"launcher_commit":event,"launcher_tree":event_detail["tree"],
               "launcher_inventory":launcher_inventory,"base":lock["base"],"prior_actual_simulator":PRIOR_ACTUAL_SIMULATOR,
               "current":lock["target"],"chain":lock["chain"],"ordinary_pr":pr,"public_refs":refs,"source_checkout":inventory})
    print("PASS exact current public ordinary PR branch checkout, full source/index bytes, exact reviewed ancestry from accepted base",flush=True)
    return repo


def logged(logs, name, cmd, cwd, timeout=120):
    """Bound host preparation log; never ask a later successful step to mask failure."""
    print("+", *map(str,cmd), flush=True)
    with (logs/(name+".log")).open("xb") as file:
        result=subprocess.run(list(map(str,cmd)),cwd=cwd,stdout=file,stderr=subprocess.STDOUT,timeout=timeout,
                              env={**os.environ,"PYTHONDONTWRITEBYTECODE":"1"})
    need((logs/(name+".log")).stat().st_size<=MAX_FILE,"preparation log exceeds bound")
    need(result.returncode==0,name+" failed; current simulator qualification is not accepted")


def exact_source_only(repo,lock,site,logs):
    javascript = """
import {cp} from 'node:fs/promises';
import {buildOffline} from './tools/offline.mjs';
const [dest,commit,date]=process.argv.slice(1);
await cp('dist',dest,{recursive:true});
await buildOffline(dest,{commit,date});
"""
    logged(logs,"source-only-build",["node","--input-type=module","-e",javascript,site,TARGET,lock["source_only"]["date"]],repo)
    raw=(site/"release.json").read_bytes()
    release=json.loads(raw)
    expected=lock["source_only"]
    need(sha(raw)==expected["receipt_sha256"] and release["id"]==expected["id"]
         and release["commit"]==TARGET and release["date"]==expected["date"]
         and len(release["files"])==expected["files"] and release["bytes"]==expected["bytes"],
         "exact reviewed current source-only release receipt mismatch")
    seen=set();total=0
    for f in release["files"]:
        name=str(safe_relative(f["path"]))
        need(name not in seen,"duplicate release asset")
        seen.add(name);total+=f["bytes"]
        for p in (site/name,site/"releases"/release["id"]/name):
            need(p.is_file() and not p.is_symlink(),"missing exact root/immutable release asset")
            data=p.read_bytes()
            need(len(data)==f["bytes"] and sha(data)==f["sha256"],"release asset byte mismatch "+name)
    need(total==expected["bytes"],"actual release bytes mismatch")
    (logs/"source-only-release.json").write_bytes(raw)
    print("PASS reviewed exact current source-only receipt and all root/immutable asset bytes, not a guest")
    return site/"releases"/release["id"]/"assets"


def tree_inventory(root, exclude_test_results=False):
    """Fail-closed complete regular file SHA/mode inventory, no symlinks."""
    files={};directories=set();count=0
    def onerror(error):raise error
    for folder,dirs,names in os.walk(root,topdown=True,onerror=onerror,followlinks=False):
        for name in list(dirs):
            p=Path(folder)/name;rel=p.relative_to(root).as_posix()
            safe_relative(rel);need(stat.S_ISDIR(p.lstat().st_mode),"unexpected symlink/nonregular directory: "+rel)
            if exclude_test_results and rel=="test-results":
                dirs.remove(name)
                continue
            directories.add(rel)
        for name in names:
            p=Path(folder)/name;rel=p.relative_to(root).as_posix()
            safe_relative(rel);st=p.lstat();need(stat.S_ISREG(st.st_mode),"nonregular source: "+rel)
            need(st.st_size<=2*1024**2,"prepared source exceeds per-file bound")
            data=p.read_bytes();need(len(data)==st.st_size,"prepared file read mismatch")
            files[rel]={"bytes":len(data),"sha256":sha(data),"mode":stat.S_IMODE(st.st_mode)}
            count+=len(data)
            need(len(files)<=200 and count<=4*1024**2,"prepared source scope exceeded")
    return {"files":files,"directories":sorted(directories)}


def verify_prepared(prepared,lock):
    raw=(prepared/"qualification-preparation.json").read_bytes()
    need(sha(raw)==lock["prepared"]["receipt_sha256"],"exact qualification preparation receipt mismatch")
    receipt=json.loads(raw)
    expected={}
    for field in receipt["files"]:
        path=str(safe_relative(field["path"]))
        need(path not in expected,"duplicate prepared receipt path")
        expected[path]={k:field[k] for k in ("bytes","sha256","mode")}
    need(len(expected)==154,"unexpected prepared source count")
    expected["qualification-preparation.json"]={"bytes":len(raw),"sha256":sha(raw),"mode":0o644}
    def parent_dirs(paths):
        return sorted({x.as_posix() for p in paths for x in PurePosixPath(p).parents if x.parts})
    actual=tree_inventory(prepared)
    need(actual=={"files":expected,"directories":parent_dirs(expected)},"actual complete prepared inventory differs")
    source_raw=(prepared/"source-provenance.json").read_bytes()
    need(sha(source_raw)==receipt["source_provenance_sha256"],"source preparation provenance mismatch")
    provenance=json.loads(source_raw)
    need(len(provenance["historical_files"])==54 and len(provenance["required_cp16_inputs"])==50,
         "historical/selected source scope mismatch")
    for row in provenance["historical_files"]:
        name=row["export_path"];data=(prepared/safe_relative(name)).read_bytes()
        need(len(data)==row["bytes"] and sha(data)==row["sha256"] and blob(data)==row["git_blob"]
             and stat.S_IMODE((prepared/name).stat().st_mode)==row["mode"],"exact historical source mismatch "+name)
    project=prepared/"native/projects/tinydb"
    for row in provenance["required_cp16_inputs"]:
        name=row["path"];data=(project/safe_relative(name)).read_bytes()
        need(len(data)==row["starter_bytes"] and sha(data)==row["starter_sha256"] and blob(data)==row["starter_git_blob"],
             "exact canonical CP16 source mismatch "+name)
    need(sha((prepared/"tools/gpu-sim/Dockerfile").read_bytes())==lock["simulator"]["dockerfile_sha256"],
         "pinned simulator Dockerfile mismatch")
    return actual


def prepare_exact(repo,work,logs,lock,run_native=True):
    need(text(repo,"rev-parse","HEAD")==TARGET and text(repo,"rev-parse","HEAD^{tree}")==TARGET_TREE
         and not text(repo,"status","--porcelain"),"wrong/dirty actual target worktree")
    for item in lock["critical_inputs"]:
        expected=verify_blob(repo,TARGET,item)
        need((repo/item["path"]).read_bytes()==expected,"actual checked-out locked input differs")
    write_json(logs/"locked-inputs.json",lock["critical_inputs"])
    logged(logs,"ordinary-source-archive-check",["python3","tools/build_browser_linux.py","--check"],repo)
    logged(logs,"optional-source-export-check",["python3","optional/tinydb-gpu/build_export.py","--check"],repo)
    if run_native:
        logged(logs,"native-extracted-source-oracles",["python3","tests/optional-gpu-export.py"],repo,timeout=300)
    assets=exact_source_only(repo,lock,work/"source-only-site",logs)
    for name in (ARCHIVE,MANIFEST,HELPER,CORE):
        need((assets/name).read_bytes()==(repo/"dist/assets"/name).read_bytes(),"actual release source asset differs from locked tree")
    package=work/"optional-package"
    logged(logs,"verify-unpack-export",["python3",assets/HELPER,assets/ARCHIVE,assets/MANIFEST,package],work)
    prepared=work/"prepared-root"
    logged(logs,"prepare-qualification",["python3",package/"prepare_qualification.py","--core-archive",assets/CORE,
                                         "--destination",prepared],work)
    inventory=verify_prepared(prepared,lock)
    (logs/"qualification-preparation.json").write_bytes((prepared/"qualification-preparation.json").read_bytes())
    write_json(logs/"prepared-before.json",inventory)
    need(not text(repo,"status","--porcelain"),"source preparation modified actual target worktree")
    # Prepared root is intentionally outside any enclosing Git checkout.
    # Historical host provenance optionally probes Git HEAD; do not let that
    # accidentally describe the launcher/import worktree.
    probe=subprocess.run(["git","-C",str(prepared),"rev-parse","--is-inside-work-tree"],env=git_env(),
                         stdout=subprocess.PIPE,stderr=subprocess.PIPE)
    need(probe.returncode != 0,"prepared simulator root is inside an unrelated Git worktree")
    print("PASS actual current export unpack and full prepared source root identity; no simulator yet",flush=True)
    return prepared,inventory


WORKLOADS = {
    "filter": {"modules":"table column analytics gpu".split(),"module":"gpu","tests":"gpu-tests.c",
               "kernel":"filter_batches","positive_launch":36,"negative_launch":2,
               "macro":"DB_GPU_HAVE_CUDA",
               "cpu_pass":"PASS TinyDB optional GPU milestone: CPU + explicit unavailable",
               "cuda_pass":"PASS TinyDB optional GPU milestone: CPU + CUDA",
               "starter_fail":r"^FAIL TinyDB optional GPU milestone:[0-9]+: compare\(&result.analytics, &want\)$",
               "cuda_fail":r"^FAIL TinyDB optional GPU milestone:[0-9]+: compare\(&result.analytics, &want\)$",
               "host_edit":("if (0) {","if (lo <= score && score <= hi) {"),
               "cuda_edit":("if (false) {","if (!(score < lo || score > hi)) {"),
               "cuda_bad":("if (!(score < lo || score > hi))","if (lo < score && score <= hi)")},
    "group": {"modules":"table column analytics gpu-group".split(),"module":"gpu-group","tests":"gpu-group-tests.c",
              "kernel":"group_batches","positive_launch":42,"negative_launch":3,
              "macro":"DB_GPU_GROUP_HAVE_CUDA",
              "cpu_pass":"PASS TinyDB grouped GPU: CPU + explicit unavailable",
              "cuda_pass":"PASS TinyDB grouped GPU: CPU + CUDA",
              "starter_fail":r"^GROUP FAIL:[0-9]+: got->count == want->count$",
              "cuda_fail":r"^GROUP FAIL:[0-9]+: got->sum == want->sum && got->min == want->min && got->max == want->max$",
              "host_edit":("return DB_GPU_GROUP_LOW;",
                           "return score <= 49u ? DB_GPU_GROUP_LOW : (score <= 79u ? DB_GPU_GROUP_MIDDLE : DB_GPU_GROUP_HIGH);"),
              "cuda_edit":("uint32_t key = 0u;","uint32_t key = score <= 49u ? 0u : (score <= 79u ? 1u : 2u);"),
              "cuda_bad":("sum += score;","sum += (members && score == 79u) ? score - 1u : score;")},
    "join": {"modules":"table column analytics query persistence pager index planner recovery app operators gpu-join".split(),
             "module":"gpu-join","tests":"gpu-join-tests.c","kernel":"join_masks","positive_launch":8,"negative_launch":1,
             "macro":"DB_GPU_HAVE_CUDA",
             "cpu_pass":"PASS TinyDB GPU join exact pairs, independent oracle, real F2 oracle; dispatches=0",
             "cuda_pass":"PASS TinyDB GPU join exact pairs, independent oracle, real F2 oracle; dispatches=8",
             "starter_fail":r"^JOIN FAIL:[0-9]+: got->count == want->count && got->left_count == want->left_count && got->right_count == want->right_count$",
             "cuda_fail":r"^JOIN FAIL:[0-9]+: got->count == want->count && got->left_count == want->left_count && got->right_count == want->right_count$",
             "host_edit":("if (false) masks[i]","if (right->scores[j] == left->scores[i]) masks[i]"),
             "cuda_edit":("if (false) mask","if (right[j] == left[i]) mask"),
             "cuda_bad":("if (right[j] == left[i]) mask","if (right[j] == left[i] && right[j] != 0) mask")},
}


def edit_once(data,pair):
    a,b=(x.encode("ascii") for x in pair)
    need(data.count(a)==1,"pinned actual learner TODO/negative edit mismatch")
    return data.replace(a,b)


def expected_cases(prepared):
    """Derive the complete expected **current** input receipts, not historic results."""
    project=prepared/"native/projects/tinydb"
    headers=sorted(p.name for p in project.iterdir() if p.suffix==".h" and p.is_file() and not p.is_symlink())
    result={}
    for kind,w in WORKLOADS.items():
        mod=w["module"];cuda=mod+"-cuda.cu";host=mod+".c"
        common={name:(project/name).read_bytes() for name in [w["tests"],*headers]}
        reference={**common,**{".reference/"+m+".c":(project/".reference"/(m+".c")).read_bytes() for m in w["modules"]},
                   ".reference/"+cuda:(project/".reference"/cuda).read_bytes()}
        starter={**common,**{m+".c":(project/(m+".c") if m==mod else project/".reference"/(m+".c")).read_bytes()
                              for m in w["modules"]},cuda:(project/cuda).read_bytes()}
        edited={**starter,host:edit_once(starter[host],w["host_edit"]),cuda:edit_once(starter[cuda],w["cuda_edit"])}
        wrong={**edited,cuda:edit_once(edited[cuda],w["cuda_bad"])}
        prior="" if kind=="filter" else kind+"/"
        for case,mode,data in [("reference","reference",reference),("starter","learner",starter),
                               ("edited-positive","learner",edited),("edited-negative","learner",wrong)]:
            result[prior+case]={"kind":kind,"case":case,"mode":mode,"files":data}
        if kind=="filter":
            result["phase0-regression"]={"kind":kind,"case":"reference","mode":"reference","files":reference}
    need(len(result)==13,"current gate case inventory mismatch")
    return result


def receipt_text(files):
    return "".join(sha(data)+"  "+name+"\n" for name,data in files.items())


def expected_digests(cases):
    return {name:{"mode":case["mode"],"kind":case["kind"],"case":case["case"],
                  "inputs":[{"path":p,"sha256":sha(data),"bytes":len(data)} for p,data in case["files"].items()]}
            for name,case in cases.items()}


def read_text(path):
    need(path.is_file() and not path.is_symlink() and path.stat().st_size<=MAX_FILE,
         "missing/oversized named current evidence: "+str(path))
    return path.read_text(encoding="utf-8",errors="strict")


def commands(log):
    return [shlex.split(line[2:]) for line in log.splitlines() if line.startswith("+ ")]


def verify_compile(case, cpu, cuda=None):
    w=WORKLOADS[case["kind"]]
    prefix=".reference/" if case["mode"]=="reference" else ""
    expected=["/tinydb/"+prefix+m+".c" for m in w["modules"]]+["/tinydb/"+w["tests"]]
    cpu_commands=commands(cpu)
    compile=[c for c in cpu_commands if "cc" in c]
    need(len(compile)==1 and "-std=c17" in compile[0] and "-DDB_COLUMN_FORCE_PORTABLE" in compile[0]
         and [x for x in compile[0] if x.startswith("/tinydb/") and x.endswith(".c")]==expected,
         "actual CPU compiler source/mode/contract mismatch")
    need(any("./gpu-tests" in c and "--expect-unavailable" in c for c in cpu_commands),
         "actual CPU independent caller command missing")
    if cuda is not None:
        cc=[c for c in commands(cuda) if "cc" in c]
        need(len(cc)==len(expected),"actual CUDA host C compilation count mismatch")
        for cmd,path in zip(cc,expected):
            need("-std=c17" in cmd and "-D"+w["macro"] in cmd and "-DDB_COLUMN_FORCE_PORTABLE" in cmd
                 and "-c" in cmd and cmd[cmd.index("-c")+1]==path,"actual selected CUDA host C input mismatch")
        nvcc=[c for c in commands(cuda) if "nvcc" in c]
        cuda_path="/tinydb/"+prefix+w["module"]+"-cuda.cu"
        need(len(nvcc)==1 and "-std=c++17" in nvcc[0] and "--cudart" in nvcc[0] and "shared" in nvcc[0]
             and "arch=compute_70,code=compute_70" in nvcc[0] and cuda_path in nvcc[0],
             "actual pinned CUDA PTX compile/source/mode mismatch")


def launch_counts(log,kernel,expected):
    lines=log.splitlines()
    launches=[line for line in lines if line.startswith("GPGPU-Sim PTX: cudaLaunch")]
    executions=[line for line in lines if line.startswith("GPGPU-Sim: Performing Functional Simulation, executing kernel ")]
    completions=[line for line in lines if re.fullmatch(r"GPGPU-Sim: Done functional simulation \([0-9]+ instructions simulated\)[.]",line)]
    need(len(launches)==len(executions)==len(completions)==expected,
         f"actual functional launch/execution/completion count mismatch ({kernel})")
    need(all(re.fullmatch(r"GPGPU-Sim PTX: cudaLaunch for 0x[^ ]+ \(mode=functional simulation\) on stream [0-9]+",line)
             for line in launches),"nonfunctional/performance launch")
    need(all(re.fullmatch(r"GPGPU-Sim: Performing Functional Simulation, executing kernel [A-Za-z0-9_]*"+
                          re.escape(kernel)+r"[A-Za-z0-9_]*[.]{3}",line) for line in executions),
         "actual wrong/unexpected named kernel")
    return {"functional_launches":len(launches),"named_executions":len(executions),"completions":len(completions)}


def verify_case(path,case,lock,prepared,image):
    w=WORKLOADS[case["kind"]]
    expected=receipt_text(case["files"])
    need(read_text(path/"source-before.sha256")==read_text(path/"source.sha256")==expected,
         "actual host/container compiler inputs differ from expected current bytes: "+str(path))
    need(read_text(path/"source-after.txt")=="".join(name+": OK\n" for name in case["files"]),
         "actual complete post-run source input attestation mismatch")
    need(read_text(path/"source-attestation.txt")=="PASS: captured inputs match container inputs and post-run bytes\n",
         "missing exact source-attestation success")
    provenance=read_text(path/"provenance.txt")
    mode_line="source mode: "+case["mode"]
    if case["kind"]!="filter":mode_line="workload: "+case["kind"]+"; "+mode_line
    need(mode_line in provenance.splitlines()
         and "requested simulator mode: PTX functional (not physical performance)" in provenance.splitlines()
         and "architecture: x86_64" in provenance.splitlines()
         and "simulator revision: "+SIM_REV in provenance.splitlines()
         and re.search(r"^Cuda compilation tools, release 12[.]8, V12[.]8[.]61$",provenance,re.M)
         and re.search(r"^cc .* 13[.]3[.]0$",provenance,re.M),"actual compiler/simulator/platform provenance mismatch")
    hp=read_text(path/"host-provenance.txt")
    need("local image id from build receipt: "+image in hp.splitlines()
         and "platform: linux/amd64 base="+BASE_DIGEST+" sim="+SIM_REV in hp.splitlines(),
         "actual current immutable image receipt mismatch")
    # Root is deliberately outside Git. Hosted current validation may not
    # silently attribute this prepared source to an enclosing stale checkout.
    need(not re.search(r"^[0-9a-f]{40}$",hp,re.M),"unexpected enclosing Git checkout provenance")
    names={"in-container.sh":"in-container.sh","check-launch.sh":"check-launch.sh"}
    if case["kind"]!="filter":
        names.update({"in-container.sh":"part12-in-container.sh","part12-case.sh":"part12-case.sh",
                      "part12-launch.sh":"part12-launch.sh"})
    for label,source in names.items():
        expected_hash=sha((prepared/"tools/gpu-sim"/source).read_bytes())
        need(expected_hash+"  "+label in hp.splitlines(),"actual runtime script identity mismatch")
    read_text(path/"setup.log")
    read_text(path/"container.log")
    cpu=read_text(path/"cpu.log")
    if case["case"]=="starter":
        verify_compile(case,cpu)
        need(re.search(w["starter_fail"],cpu,re.M) and w["cpu_pass"] not in cpu.splitlines(),
             "starter did not independently reach intended CPU semantic failure")
        need(not (path/"simulator.log").exists() and not (path/"cuda-build.log").exists(),
             "starter improperly reached CUDA")
        return {"mode":case["mode"],"cpu_semantic_starter_rejected":True,"gpu_launches":0,
                "source_receipt_sha256":sha(expected.encode())}
    need(w["cpu_pass"] in cpu.splitlines(),"actual independent CPU explicit-unavailable pass missing")
    cuda=read_text(path/"cuda-build.log")
    verify_compile(case,cpu,cuda)
    ldd=read_text(path/"ldd.txt")
    need(re.search(r"^\s*libcudart[.]so[.]12 => /opt/gpgpu-sim/lib/\S+/libcudart[.]so[.]12 \(",ldd,re.M)
         is not None,"actual linked simulator CUDA runtime mismatch")
    need(read_text(path/"config.sha256").splitlines()==lock["simulator"]["config_receipt"],
         "actual pinned simulator configuration receipt differs")
    sim=read_text(path/"simulator.log")
    need(any("PTX_SIM_MODE_FUNC=1" in cmd and "--require-cuda" in cmd and "./gpu-tests" in cmd
             for cmd in commands(sim)),"actual strict external functional command missing")
    if case["case"]=="edited-negative":
        counts=launch_counts(sim,w["kernel"],w["negative_launch"])
        need(re.search(w["cuda_fail"],sim,re.M) is not None and w["cuda_pass"] not in sim.splitlines(),
             "wrong CUDA-only variant did not reach exact independent semantic rejection")
        disposition="actual_cuda_only_semantic_rejected"
    else:
        counts=launch_counts(sim,w["kernel"],w["positive_launch"])
        need(w["cuda_pass"] in sim.splitlines(),"actual independent strict CUDA result PASS missing")
        disposition="actual_cpu_and_cuda_result_pass"
    return {"mode":case["mode"],"disposition":disposition,**counts,
            "source_receipt_sha256":sha(expected.encode())}


def verify_build_and_cases(raw,expected,prepared,lock):
    build=raw/"build"
    image=read_text(build/"image.id").strip()
    need(re.fullmatch(r"sha256:[0-9a-f]{64}",image) and read_text(build/"build-intermediate.id").strip()==image,
         "actual current image build identity mismatch")
    need(read_text(build/"image.txt").strip()==image+" linux/amd64 base="+BASE_DIGEST+" sim="+SIM_REV,
         "actual pinned current image label receipt mismatch")
    need(any(line.startswith(lock["simulator"]["dockerfile_sha256"]+"  ") for line in
             read_text(build/"build-inputs.txt").splitlines()),"actual pinned Dockerfile hash missing from build")
    need(len(read_text(build/"build.log"))>0,"missing actual Docker build log")
    expected_dirs={"build","starter","reference","edited-positive","edited-negative","phase0-regression","group","join"}
    need({p.name for p in raw.iterdir() if p.is_dir()}==expected_dirs,"unexpected/missing current case directories")
    for kind in ("group","join"):
        need({p.name for p in (raw/kind).iterdir() if p.is_dir()}==
             {"starter","reference","edited-positive","edited-negative"},"missing/extra current per-kind cases")
    reports={}
    for name,case in expected.items():
        reports[name]=verify_case(raw/name,case,lock,prepared,image)
    for kind,w in WORKLOADS.items():
        prefix=raw if kind=="filter" else raw/kind
        case_prefix="" if kind=="filter" else kind+"/"
        positive=expected[case_prefix+"edited-positive"]["files"]
        negative=expected[case_prefix+"edited-negative"]["files"]
        host=w["module"]+".c";cuda=w["module"]+"-cuda.cu"
        need((prefix/"edited-host.txt").read_bytes()==positive[host] and
             (prefix/"edited-positive.cu").read_bytes()==positive[cuda] and
             (prefix/"edited-negative.cu").read_bytes()==negative[cuda],
             "actual edited learner C/CUDA receipt byte mismatch")
        need([p for p in positive if positive[p]!=negative[p]]==[cuda],"negative changes more than CUDA source")
    return {"image_id":image,"cases":reports,"scope":"current external CPU-hosted CUDA functional simulation only"}


MOUNT_SENTINEL = "mount-proof.txt"
MOUNT_SENTINEL_BYTES = b"writable evidence mount only\n"
READONLY_PROBE = "mount-readonly-refusal-probe"


def mount_unescape(field):
    # Linux mountinfo encodes literal spaces, tabs, newlines and backslashes.
    # Decode exactly these escapes only; unsupported fields fail closed.
    need(not re.search(r"\\(?!040|011|012|134)",field),"invalid mountinfo escape")
    return re.sub(r"\\(040|011|012|134)",lambda m:chr(int(m[1],8)),field)


def parse_mountinfo(raw):
    """Parse actual Linux mountinfo; no propagation inference from findmnt."""
    result=[]
    ids=set()
    for line in raw.splitlines():
        before,separator,after=line.partition(" - ")
        need(separator==" - ","malformed mountinfo separator")
        a,b=before.split(),after.split()
        need(len(a)>=6 and len(b)==3 and a[0].isdigit() and a[1].isdigit() and
             re.fullmatch(r"[0-9]+:[0-9]+",a[2]) and a[0] not in ids,"malformed or duplicate mountinfo record")
        ids.add(a[0])
        optional=a[6:]
        result.append({"mount_id":int(a[0]),"parent_id":int(a[1]),"device":a[2],
                       "root":mount_unescape(a[3]),"mount_point":mount_unescape(a[4]),
                       "options":a[5].split(","),"optional_fields":optional,
                       "private":not optional,
                       "filesystem":b[0],"source":mount_unescape(b[1]),"super_options":b[2].split(",")})
    need(result,"actual mountinfo empty")
    return result


def actual_mountinfo():
    raw=Path("/proc/self/mountinfo").read_text(encoding="utf-8",errors="strict")
    need(len(raw)<=8*1024**2,"actual mountinfo exceeds bound")
    return parse_mountinfo(raw)


def exact_mount_rows(rows,path):
    return [row for row in rows if row["mount_point"]==str(path)]


def nested_mount_rows(rows,path):
    return [row for row in rows if Path(row["mount_point"])!=path and Path(row["mount_point"]).is_relative_to(path)]


def scoped_mountinfo(paths,rows=None):
    rows=actual_mountinfo() if rows is None else rows
    observed={name:exact_mount_rows(rows,path) for name,path in paths.items()}
    observed["backing_nested"]=nested_mount_rows(rows,paths["backing"])
    observed["view_nested"]=nested_mount_rows(rows,paths["view"])
    observed["evidence_nested"]=nested_mount_rows(rows,paths["evidence_source"])
    return observed


def require_private_mount(row):
    # shared, master, propagate_from and unbindable all have optional fields.
    # Unknown future propagation metadata also refuses instead of guessing.
    need(row["private"] and not row["optional_fields"],
         "owned mount propagation is not private: "+row["mount_point"])


def inspect_mount(path,expected_readonly,owned_id=None,rows=None):
    rows=actual_mountinfo() if rows is None else rows
    exact=exact_mount_rows(rows,path)
    need(len(exact)==1,"not a unique exact mountpoint: "+str(path))
    row=exact[0]
    if owned_id is not None:
        need(row["mount_id"]==owned_id,"owned mount identity changed: "+str(path))
    require_private_mount(row)
    raw=subprocess.check_output(["findmnt","--json","--output","TARGET,OPTIONS","--target",str(path)],text=True,timeout=30)
    entries=json.loads(raw)["filesystems"]
    need(len(entries)==1 and Path(entries[0]["target"])==path,"findmnt exact mountpoint mismatch: "+str(path))
    options=set(entries[0]["options"].split(","))
    want,other=("ro","rw") if expected_readonly else ("rw","ro")
    need(want in options and other not in options and want in row["options"] and other not in row["options"],
         "wrong actual mount permission: "+str(path))
    actual_readonly=bool(os.statvfs(path).f_flag & os.ST_RDONLY)
    need(actual_readonly==expected_readonly,"effective statvfs read-only mismatch: "+str(path))
    return {"findmnt":entries[0],"mountinfo":row,"statvfs_readonly":actual_readonly}


def directory_identity(path):
    st=path.lstat()
    need(stat.S_ISDIR(st.st_mode),"expected real directory: "+str(path))
    names=sorted(p.name for p in path.iterdir())
    need(len(names)<=MAX_FILES,"mount mapping directory listing exceeds bound")
    sentinel=path/MOUNT_SENTINEL
    value=None
    if MOUNT_SENTINEL in names:
        info=sentinel.lstat()
        need(stat.S_ISREG(info.st_mode) and info.st_size<=4096,"nonregular/oversized mount mapping sentinel")
        data=sentinel.read_bytes()
        value={"device":info.st_dev,"inode":info.st_ino,"bytes":len(data),"sha256":sha(data),
               "exact_payload":data==MOUNT_SENTINEL_BYTES}
    return {"device":st.st_dev,"inode":st.st_ino,"entries":names,"sentinel":value,
            "statvfs_readonly":bool(os.statvfs(path).f_flag & os.ST_RDONLY)}


def mapping_snapshot(paths):
    """Capture every independent mapping subcondition, even if one fails."""
    result={}
    for name,path in paths.items():
        try:result[name]=directory_identity(path)
        except Exception as error:result[name]={"capture_error":str(error)}
    return result


def mapping_conditions(observed,after_sentinel,fresh):
    """Compare actual directory identities/listings and exact proof bytes."""
    backing=observed["backing"]
    view=observed["view"]
    source=observed["evidence_source"]
    output=observed["evidence_view"]
    placeholder=observed["backing_placeholder"]
    def identity(value):return (value.get("device"),value.get("inode"))
    expected_sha=sha(MOUNT_SENTINEL_BYTES)
    source_proof=source.get("sentinel")
    output_proof=output.get("sentinel")
    proof_ok=(isinstance(source_proof,dict) and isinstance(output_proof,dict) and
              source_proof==output_proof and source_proof.get("bytes")==len(MOUNT_SENTINEL_BYTES) and
              source_proof.get("sha256")==expected_sha and source_proof.get("exact_payload") is True)
    no_errors=all("capture_error" not in item and isinstance(item.get("device"),int) and
                  isinstance(item.get("inode"),int) and isinstance(item.get("entries"),list) and
                  isinstance(item.get("statvfs_readonly"),bool) for item in observed.values())
    return {
        "all_direct_observations_present":no_errors,
        "same_backing_and_view_directory":no_errors and identity(backing)==identity(view),
        "same_evidence_directory":no_errors and identity(source)==identity(output),
        "distinct_backing_placeholder_directory":no_errors and identity(placeholder)!=identity(output),
        "backing_and_view_readonly":backing.get("statvfs_readonly") is True and view.get("statvfs_readonly") is True,
        "backing_placeholder_readonly":placeholder.get("statvfs_readonly") is True,
        "evidence_source_and_view_writable":source.get("statvfs_readonly") is False and output.get("statvfs_readonly") is False,
        "backing_placeholder_empty":placeholder.get("entries")==[],
        "backing_sentinel_invisible":placeholder.get("entries") is not None and
                                     MOUNT_SENTINEL not in placeholder["entries"] and placeholder.get("sentinel") is None,
        "evidence_listings_identical":source.get("entries") is not None and source.get("entries")==output.get("entries"),
        "fresh_evidence_exact_listing":not fresh or source.get("entries")==([MOUNT_SENTINEL] if after_sentinel else []),
        "exact_evidence_sentinel_mapping":proof_ok if after_sentinel else
                                          source_proof is None and output_proof is None,
    }


def require_mapping(logs,name,paths,after_sentinel,fresh):
    observed=mapping_snapshot(paths)
    conditions=mapping_conditions(observed,after_sentinel,fresh)
    write_json(logs/(name+".json"),{"observed":observed,"conditions":conditions,"after_sentinel":after_sentinel})
    failed=[key for key,value in conditions.items() if not value]
    need(not failed,"evidence/source mapping subcondition failure: "+", ".join(failed))


def readonly_probe(placeholder,logs,name):
    """Ordinary-user controlled new-file refusal at a verified RO placeholder.
    Never write existing source bytes or change source modes. If an unexpected
    writable mount permits creation, retain the empty probe as failure evidence.
    """
    path=placeholder/READONLY_PROBE
    status={"uid":os.geteuid(),"path":str(path),"errno":None,"created":False,
            "effective_readonly":bool(os.statvfs(placeholder).f_flag & os.ST_RDONLY),
            "exists_before":path.exists() or path.is_symlink()}
    if not status["effective_readonly"] or status["exists_before"]:
        write_json(logs/(name+".json"),status)
        raise RuntimeError("readonly probe requires actual RO placeholder and new path")
    try:
        fd=os.open(path,os.O_WRONLY|os.O_CREAT|os.O_EXCL|os.O_NOFOLLOW,0o600)
    except OSError as error:
        status["errno"]=error.errno
        status["error"]=str(error)
    else:
        os.close(fd);status["created"]=True
    status["exists_after"]=path.exists() or path.is_symlink()
    status["refused_erofs"]=status["errno"]==errno.EROFS and not status["created"] and not status["exists_after"]
    write_json(logs/(name+".json"),status)
    need(status["refused_erofs"],"actual backing placeholder did not refuse new file with EROFS")


def bind_owned(source,target,mounts,logs,name,paths,readonly):
    """Only a new exact owned temporary mount. Nonrecursive private propagation."""
    before=actual_mountinfo()
    write_json(logs/(name+"-before-bind.json"),scoped_mountinfo(paths,before))
    need(not exact_mount_rows(before,target),"refuse to bind an existing mountpoint: "+str(target))
    # The command is only for these fresh invocation-owned paths. Record the
    # resulting new exact mount ID even if its later validation fails.
    failure=None
    try:
        subprocess.run(["sudo","-n","mount","--bind",str(source),str(target)],check=True,timeout=30)
    except BaseException as error:
        failure=error
    try:
        rows=actual_mountinfo()
        exact=exact_mount_rows(rows,target)
        if len(exact)==1:
            mounts.append((target,exact[0]["mount_id"]))
        write_json(logs/(name+"-after-bind.json"),scoped_mountinfo(paths,rows))
    except Exception as error:
        if failure is not None:
            failure.add_note("Separate bind receipt failure: "+str(error))
            raise failure
        raise
    if failure is not None:raise failure
    need(len(exact)==1,"new bind mount not a unique exact mountpoint: "+str(target))
    ident=exact[0]["mount_id"]
    # Isolate the new bind only, BEFORE any child bind or simulator action.
    # No rprivate, unshare, host/root propagation modification or fallback.
    subprocess.run(["sudo","-n","mount","--make-private",str(target)],check=True,timeout=30)
    private_rows=actual_mountinfo()
    current=exact_mount_rows(private_rows,target)
    write_json(logs/(name+"-private.json"),scoped_mountinfo(paths,private_rows))
    need(len(current)==1 and current[0]["mount_id"]==ident,"new owned mount identity changed")
    require_private_mount(current[0])
    if readonly:
        subprocess.run(["sudo","-n","mount","-o","remount,bind,ro",str(target)],check=True,timeout=30)
    return inspect_mount(target,readonly,ident)


def verify_mount_layout(paths,mounts,logs,name):
    rows=actual_mountinfo()
    scoped=scoped_mountinfo(paths,rows)
    write_json(logs/(name+"-mountinfo.json"),scoped)
    owned=dict(mounts)
    need(len(owned)==3,"exactly three owned bind mounts required")
    backing=inspect_mount(paths["backing"],True,owned[paths["backing"]],rows)
    view=inspect_mount(paths["view"],True,owned[paths["view"]],rows)
    output=inspect_mount(paths["evidence_view"],False,owned[paths["evidence_view"]],rows)
    checks={"distinct_owned_mount_ids":len(set(owned.values()))==3,
            "evidence_child_of_view":output["mountinfo"]["parent_id"]==view["mountinfo"]["mount_id"],
            "no_backing_placeholder_submount":not scoped["backing_placeholder"],
            "no_evidence_source_submount":not scoped["evidence_source"],
            "no_backing_nested_mounts":not scoped["backing_nested"],
            "only_owned_evidence_child_under_view":scoped["view_nested"]==[output["mountinfo"]],
            "no_nested_evidence_source_mounts":not scoped["evidence_nested"]}
    # Direct findmnt target for the placeholder must resolve to the actual
    # readonly backing mount, independently of exact-mountpoint enumeration.
    raw=subprocess.check_output(["findmnt","--json","--output","TARGET,OPTIONS","--target",str(paths["backing_placeholder"])],
                                text=True,timeout=30)
    entries=json.loads(raw)["filesystems"]
    checks["placeholder_resolves_to_backing"]=len(entries)==1 and Path(entries[0]["target"])==paths["backing"]
    checks["placeholder_effective_readonly"]=bool(os.statvfs(paths["backing_placeholder"]).f_flag & os.ST_RDONLY)
    write_json(logs/(name+".json"),{"backing":backing,"source":view,"evidence":output,
                                   "placeholder_findmnt":entries,"conditions":checks})
    need(all(checks.values()),"mount layout subcondition failure: "+", ".join(k for k,v in checks.items() if not v))


def host_preflight(work,lock,logs,env):
    need(platform.system()=="Linux" and platform.machine()=="x86_64" and os.geteuid()!=0,
         "requires dedicated x86-64 Linux non-root host")
    need(os.environ.get("DOCKER_HOST","") in ("","unix:///var/run/docker.sock"),"remote Docker daemon not permitted")
    need(subprocess.check_output(["docker","context","show"],env=env,text=True,timeout=30).strip()=="default",
         "requires local default Docker context")
    info=subprocess.check_output(["docker","info","--format","{{.OSType}}/{{.Architecture}} {{.DockerRootDir}}"],
                                 env=env,text=True,timeout=30).strip()
    arch,docker_root=info.split(" ",1)
    need(arch in ("linux/x86_64","linux/amd64") and docker_root.startswith("/"),"actual Docker platform mismatch")
    # Read-only capacity probe for the actual daemon filesystem; no pruning,
    # cleanup of unrelated images, or alternate escalation on refusal.
    df=subprocess.check_output(["sudo","-n","df","-PB1",docker_root],text=True,timeout=30).splitlines()
    need(len(df)>=2,"Docker capacity probe missing")
    docker_free=int(df[-1].split()[3]);temp_free=shutil.disk_usage(work).free
    need(min(docker_free,temp_free)>=lock["simulator"]["min_free_bytes"],
         "insufficient current host/Docker capacity for pinned >7.84 GB compressed base; do not build")
    write_json(logs/"host-preflight.json",{"uid":os.geteuid(),"platform":platform.platform(),"docker_platform":arch,
               "docker_root":docker_root,"docker_free":docker_free,"work_free":temp_free,
               "minimum_free":lock["simulator"]["min_free_bytes"]})


@contextmanager
def readonly_view(prepared,locked,evidence,inventory,logs):
    """Actual separate private RO source mounts + separate private RW evidence.
    Only newly owned exact bind paths may be changed; never system propagation,
    source modes, unrelated mounts or privileges. Gates remain ordinary user.
    """
    locked.mkdir()
    evidence.mkdir()
    (prepared/"test-results").mkdir()
    output=locked/"test-results"
    paths={"backing":prepared,"view":locked,"evidence_source":evidence,
           "evidence_view":output,"backing_placeholder":prepared/"test-results"}
    mounts=[]
    original_error=None
    sentinel_written=False
    try:
        initial=scoped_mountinfo(paths)
        write_json(logs/"readonly-initial-mountinfo.json",initial)
        need(not any(initial.values()),"fresh temporary mount paths must initially have no exact mounts")
        bind_owned(prepared,prepared,mounts,logs,"backing",paths,True)
        bind_owned(prepared,locked,mounts,logs,"runner-view",paths,True)
        bind_owned(evidence,output,mounts,logs,"evidence-view",paths,False)
        # Capture individual mapping observations before requiring the layout.
        # Even a propagated child bind or wrong mapping retains diagnostics.
        require_mapping(logs,"readonly-mapping-before-sentinel",paths,False,True)
        verify_mount_layout(paths,mounts,logs,"readonly-mount-before")
        need(tree_inventory(prepared,exclude_test_results=True)==inventory and
             tree_inventory(locked,exclude_test_results=True)==inventory,"pre-run readonly source inventory changed")
        readonly_probe(paths["backing_placeholder"],logs,"readonly-backing-probe-before")
        with (output/MOUNT_SENTINEL).open("xb") as file:file.write(MOUNT_SENTINEL_BYTES)
        sentinel_written=True
        require_mapping(logs,"readonly-mapping-after-sentinel",paths,True,True)
        verify_mount_layout(paths,mounts,logs,"readonly-mount-after-sentinel")
        print("PASS actual private readonly source and isolated writable evidence mapping",flush=True)
        yield locked
    except BaseException as error:
        original_error=error
        raise
    finally:
        failures=[]
        def checked(fn):
            try:fn()
            except Exception as error:failures.append(str(error))
        # Independent observations after attempt, even if the gate or a
        # different mapping assertion failed. Never replace first failure.
        if len(mounts)==3:
            checked(lambda:require_mapping(logs,"readonly-mapping-after-attempt",paths,sentinel_written,False))
            checked(lambda:verify_mount_layout(paths,mounts,logs,"readonly-mount-after"))
            def source_postcondition():
                a=tree_inventory(prepared,exclude_test_results=True)
                b=tree_inventory(locked,exclude_test_results=True)
                status={"backing_inventory_equal":a==inventory,"view_inventory_equal":b==inventory}
                write_json(logs/"readonly-source-after.json",status)
                need(all(status.values()),"actual readonly supported source inventory changed after attempt")
            checked(source_postcondition)
            # Verify the direct placeholder still refuses writes after the
            # entire gate, only if the currently observed mount is RO.
            checked(lambda:readonly_probe(paths["backing_placeholder"],logs,"readonly-backing-probe-after"))
        cleanup=[]
        for path,ident in reversed(mounts):
            item={"path":str(path),"owned_mount_id":ident}
            try:
                rows=actual_mountinfo()
                existing=exact_mount_rows(rows,path)
                item["before"]=existing
                item["nested_before"]=nested_mount_rows(rows,path)
                need(len(existing)==1 and existing[0]["mount_id"]==ident,
                     "refuse cleanup of changed/unowned mountpoint: "+str(path))
                need(not item["nested_before"],"refuse parent cleanup with mounted descendants: "+str(path))
                subprocess.run(["sudo","-n","umount",str(path)],check=True,timeout=30)
                item["after"]=exact_mount_rows(actual_mountinfo(),path)
                need(not item["after"],"owned mountpoint still mounted after cleanup: "+str(path))
            except Exception as error:
                item["error"]=str(error)
                failures.append("owned mount cleanup failure: "+str(error))
            cleanup.append(item)
        def final_postcondition():
            final=scoped_mountinfo(paths)
            observed=mapping_snapshot({"backing":prepared,"backing_placeholder":paths["backing_placeholder"],
                                       "view":locked,"evidence_source":evidence})
            status={"all_scoped_mountpoints_unmounted":not any(final.values()),
                    "prepared_inventory_equal":tree_inventory(prepared,exclude_test_results=True)==inventory,
                    "backing_placeholder_empty":observed["backing_placeholder"].get("entries")==[],
                    "view_empty":observed["view"].get("entries")==[]}
            write_json(logs/"readonly-cleanup.json",{"owned_cleanup":cleanup,"final_mountinfo":final,
                                                    "observed":observed,"conditions":status})
            need(all(status.values()),"prepared source or owned mount cleanup postcondition failed")
        checked(final_postcondition)
        if failures:
            try:write_json(logs/"readonly-cleanup-failures.json",failures)
            except Exception as error:failures.append("could not write cleanup failure receipt: "+str(error))
            if original_error is not None:
                original_error.add_note("Separate source/mount postcondition failure(s): "+"; ".join(failures))
            else:
                raise RuntimeError("; ".join(failures))


def simulator_environment(work):
    """No hidden registry credentials or inherited image/receipt override."""
    tmp=work/"runtime-tmp";tmp.mkdir()
    docker_config=work/"docker-config";docker_config.mkdir()
    return {k:os.environ[k] for k in ("PATH","HOME","USER","LOGNAME") if k in os.environ} | {
        "LC_ALL":"C","LANG":"C","TMPDIR":str(tmp),"DOCKER_CONFIG":str(docker_config),
        "GIT_TERMINAL_PROMPT":"0","GIT_ASKPASS":"/bin/false","PYTHONDONTWRITEBYTECODE":"1",
    }


def gate_command(logs,name,cmd,cwd,env,timeout):
    """Actual gate subprocess. Raw case stdout is already preserved by locked runners."""
    from datetime import datetime, timezone
    started=datetime.now(timezone.utc).isoformat()
    print("+ actual current",name,*cmd,flush=True)
    status=None
    try:
        result=subprocess.run(cmd,cwd=cwd,env=env,timeout=timeout)
        status=result.returncode
        need(status==0,"actual current "+name+" failed; not qualified")
    finally:
        write_json(logs/(name+"-command.json"),{"name":name,"argv":cmd,"started_utc":started,
                   "finished_utc":datetime.now(timezone.utc).isoformat(),"exit_code":status})


def execute_current(work,logs,raw_evidence,prepared,inventory,lock):
    env=simulator_environment(work)
    host_preflight(work,lock,logs,env)
    expected=expected_cases(prepared)
    write_json(logs/"expected-case-digests.json",expected_digests(expected))
    need(sha((logs/"expected-case-digests.json").read_bytes()) == lock["case_graph"]["files_sha256"],
         "actual current prepared input graph differs from pinned expected graph")
    with readonly_view(prepared,work/"locked-root",raw_evidence,inventory,logs) as locked:
        gate_command(logs,"build-pinned-image",["bash","tools/run_tinydb_gpu_sim.sh","build"],locked,env,1860)
        raw=raw_evidence/"tinydb-gpu-sim"
        image=read_text(raw/"build/image.id").strip()
        need(re.fullmatch(r"sha256:[0-9a-f]{64}",image),"invalid actual current image id")
        description=subprocess.check_output(["docker","image","inspect","--format",
            '{{.Id}} {{.Os}}/{{.Architecture}} base={{index .Config.Labels "org.c-foundry.gpu.base"}} sim={{index .Config.Labels "org.c-foundry.gpu.sim-revision"}}',
            image],env=env,text=True,timeout=30).strip()
        need(description==image+" linux/amd64 base="+BASE_DIGEST+" sim="+SIM_REV,
             "actual current inspected immutable image labels mismatch")
        (logs/"actual-current-image.txt").write_text(description+"\n")
        gate_command(logs,"phase0-current",["bash","tools/gpu-sim/phase0.sh"],locked,env,3600)
        gate_command(logs,"part12-current",["bash","tools/gpu-sim/part12.sh"],locked,env,3600)
        gate_command(logs,"original-artifact-budget",["python3","tools/gpu-sim/artifact-budget.py"],locked,env,60)
        report=verify_build_and_cases(raw,expected,locked,lock)
        need(report["image_id"]==image,"actual case image differs from inspected image")
        actual_counts = {name: case.get("functional_launches", case.get("gpu_launches")) for name,case in report["cases"].items()}
        need(actual_counts == lock["case_graph"]["per_case_launches"] and sum(actual_counts.values()) == lock["case_graph"]["expected_named_launches"],
             "actual current combined named functional launch count differs")
        write_json(logs/"actual-current-cases.json",report)
        print("PASS all 13 actual current source-attested native/functional cases, named kernel counts and independent semantic negatives",flush=True)
    return report


def evidence_selection(logs,raw_evidence):
    """Bound selected logs/receipts only; never upload compiled objects or Docker image."""
    selected=[]
    for root,prefix,allowed in [
        (logs,"launcher",{".json",".txt",".log",".sha256"}),
        (raw_evidence,"simulator",{".txt",".log",".sha256",".cu",".id"}),
    ]:
        if not root.exists():continue
        def onerror(error):raise error
        for folder,dirs,files in os.walk(root,topdown=True,onerror=onerror,followlinks=False):
            for name in dirs:
                need(stat.S_ISDIR((Path(folder)/name).lstat().st_mode),"nonregular evidence directory")
            for name in files:
                p=Path(folder)/name
                # Reject symlink/special entries even when not uploaded.
                info=p.lstat()
                need(stat.S_ISREG(info.st_mode),"nonregular evidence file")
                if p.suffix not in allowed:continue
                rel=p.relative_to(root).as_posix()
                safe_relative(rel)
                need(info.st_size<=MAX_FILE,"current evidence file exceeds bound")
                selected.append((p,prefix+"/"+rel,info.st_size))
                need(len(selected)<=MAX_FILES and sum(x[2] for x in selected)<=MAX_ARTIFACT,
                     "current evidence selection exceeds count/aggregate bound")
    return sorted(selected,key=lambda x:x[1])


def stage_upload(logs,raw_evidence,upload,summary):
    """Fresh bounded upload directory, summary-only on any evidence budget failure."""
    upload.mkdir(exist_ok=False)
    try:
        selected=evidence_selection(logs,raw_evidence)
        items=[]
        for path,name,size in selected:
            data=path.read_bytes()
            need(len(data)==size,"selected evidence changed during capture")
            target=upload/name;target.parent.mkdir(parents=True,exist_ok=True)
            with target.open("xb") as file:file.write(data)
            items.append({"path":name,"bytes":len(data),"sha256":sha(data)})
        manifest={"schema":1,"scope":"bounded current raw logs/receipts only","files":items,
                  "bytes":sum(x["bytes"] for x in items)}
        rendered=(json.dumps(manifest,indent=2)+"\n").encode()
        summary["raw_evidence_files"]=len(items);summary["raw_evidence_bytes"]=manifest["bytes"]
        summary_bytes=(json.dumps(summary,indent=2)+"\n").encode()
        need(manifest["bytes"]+len(rendered)+len(summary_bytes)<=MAX_ARTIFACT,"aggregate including manifests exceeded")
        (upload/"artifact-manifest.json").write_bytes(rendered)
        (upload/"qualification-summary.json").write_bytes(summary_bytes)
        return True
    except Exception as error:
        # Only this invocation's newly created upload staging is discarded;
        # original raw local evidence remains in the work directory.
        shutil.rmtree(upload)
        upload.mkdir()
        summary["status"]="FAIL_NOT_QUALIFIED"
        summary["artifact_budget_or_capture_failure"]=str(error)
        write_json(upload/"qualification-summary.json",summary)
        return False


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--lock",required=True,type=Path)
    parser.add_argument("--lock-sha256",required=True)
    parser.add_argument("--launcher-checkout",required=True,type=Path)
    parser.add_argument("--work",required=True,type=Path)
    parser.add_argument("--upload",required=True,type=Path)
    parser.add_argument("--execute-hosted",action="store_true")
    args=parser.parse_args()
    # There is intentionally no CLI option to submit prior/fabricated evidence
    # or force a local Docker run. Local tests invoke preparation and validation
    # functions directly; the executable hosted path requires the real event.
    need(args.execute_hosted and os.environ.get("GITHUB_ACTIONS")=="true" and
         os.environ.get("GITHUB_REPOSITORY")==REPO and os.environ.get("GITHUB_REF")==TRIGGER,
         "not the actual isolated hosted optional simulator experiment")
    raw=args.lock.read_bytes()
    need(re.fullmatch(r"[0-9a-f]{64}",args.lock_sha256) and sha(raw)==args.lock_sha256,"exact launcher lock SHA mismatch")
    lock=json.loads(raw);validate_lock(lock)
    runner_temp=Path(os.environ["RUNNER_TEMP"]).resolve(strict=True)
    work=args.work.absolute();upload=args.upload.absolute()
    need(work.parent.resolve(strict=True)==runner_temp and upload.parent.resolve(strict=True)==runner_temp
         and work!=upload and not work.exists() and not work.is_symlink() and
         not upload.exists() and not upload.is_symlink(),"requires new separate runner-temp work/evidence staging")
    work.mkdir(mode=0o700);logs=work/"launcher-evidence";logs.mkdir()
    raw_evidence=work/"external-simulator-evidence"
    summary={"schema":1,"status":"FAIL_NOT_QUALIFIED","target":lock["target"],"source_only":lock["source_only"],
             "lock_sha256":args.lock_sha256,"workflow_run":os.environ.get("GITHUB_RUN_ID"),
             "workflow_job":os.environ.get("GITHUB_JOB"),"launcher_sha":os.environ.get("GITHUB_SHA"),
             "scope":"current external CPU-hosted GPGPU-Sim functional evidence only; no physical GPU, guest, WebGPU, required CI or deploy"}
    failure=None
    try:
        (logs/"lock.json").write_bytes(raw)
        repo=hosted_import(args.launcher_checkout.resolve(strict=True),work,logs,lock)
        checked_before=verify_checkout(repo,lock["target"])
        prepared,inventory=prepare_exact(repo,work,logs,lock)
        checked_prepared=verify_checkout(repo,lock["target"])
        need(checked_prepared==checked_before,"actual source inventory changed during preparation")
        report=execute_current(work,logs,raw_evidence,prepared,inventory,lock)
        checked_after=verify_checkout(repo,lock["target"])
        need(checked_after==checked_before,"actual source inventory changed during simulator")
        write_json(logs/"final-source-and-pr.json",{"source_checkout":checked_after,"ordinary_pr":public_pull(lock),"public_refs":public_refs(repo,lock)})
        summary["status"]="PASS_CURRENT_FUNCTIONAL_SIMULATOR"
        summary["image_id"]=report["image_id"]
        summary["cases"]=report["cases"]
    except Exception as error:
        failure=error
        summary["qualification_failure"]=str(error)
        if getattr(error,"__notes__",None):summary["postcondition_notes"]=error.__notes__
    staged=stage_upload(logs,raw_evidence,upload,summary)
    if failure is not None:
        raise RuntimeError("actual qualification failed; retained bounded available evidence: "+str(failure)) from failure
    need(staged,"actual qualification evidence packaging failed")
    print("PASS current external functional simulator qualification; no physical GPU/WebGPU/guest/release acceptance",flush=True)


if __name__=="__main__":
    main()
