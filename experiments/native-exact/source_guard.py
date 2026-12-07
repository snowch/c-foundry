"""Exact direct public source guards, adapted from successful standalone qualification."""
import hashlib, os, re, stat, subprocess, json, urllib.request
from pathlib import Path,PurePosixPath
REPO='snowch/c-foundry'
ORIGIN='https://github.com/snowch/c-foundry.git'
# The read-only API credential is removed from process environment at import;
# no source subprocess, browser, git or helper receives it.
_PR_READ_TOKEN=os.environ.pop("NATIVE_PR_READ_TOKEN", None)
_FIRST_LAUNCHER={"sha":"f8b672f7f29458313ca00c4ba2a5cf24a7680e01","tree":"5e79484f63a6c3ff600deede22f7c08f2de35d2b","parent":"0b2326b73101fc212b8e712227f382c273fac711"}
_SECOND_LAUNCHER={"sha":"b5c5b5a8382fef05939bf3b4436149578b2a9b26","tree":"46ebdbd91763dfb36c362352166588363fe158c2","parent":_FIRST_LAUNCHER["sha"]}
_THIRD_LAUNCHER={"sha":"96853aa0860464229e2f1cb9fd518d18cd2a14fb","tree":"40a5a4c960a7bebc2ee3a7def9ac4f2d78d91404","parent":_SECOND_LAUNCHER["sha"]}
_FOURTH_LAUNCHER={"sha":"845a86412ab4caa60468e50fe0fda446efd84dc9","tree":"6f6b08dfc894ae7de458a56514a974edddf82577","parent":_THIRD_LAUNCHER["sha"]}
_FIFTH_LAUNCHER={"sha":"b3f942a09c586bf8f14f41b59b890269bbb1ea1d","tree":"857303d7df6eca5de9fe7d8cb45062c1e0b10e4c","parent":_FOURTH_LAUNCHER["sha"]}
_SIXTH_LAUNCHER={"sha":"46a6d6f24b8c8ba9684c9a00512bc6ff605b2c0d","tree":"ab9c678ab62caba4a1ae68404fb0f3ac8b45a717","parent":_FIFTH_LAUNCHER["sha"]}
_PREVIOUS_LAUNCHER={"sha":"31701793515ce6b633b702563205a503b9c9fbfb","tree":"a2af74dd493190f3e1ce6eb97daf712bd4098952","parent":_SIXTH_LAUNCHER["sha"]}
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


def ls_tree(repo, commit):
    result = {}
    for item in git(repo, "ls-tree", "-r", "-z", commit).split(b"\0"):
        if item:
            meta, path = item.decode().split("\t",1)
            result[path] = meta
    return result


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


def public_pull(lock):
    """Read exact ordinary public PR identity using only the hosted read-only API credential."""
    url="https://api.github.com/repos/"+REPO+"/pulls/"+str(lock["source_pr"])
    request=urllib.request.Request(url,headers={"User-Agent":"c-foundry-exact-functional-qualification",
                                               "Accept":"application/vnd.github+json"})
    if os.environ.get("GITHUB_ACTIONS")=="true":
        # GitHub tokens are opaque; do not assume legacy prefix/alphabet.
        # Enforce only safe bounded HTTP header content, never print the token.
        need(isinstance(_PR_READ_TOKEN,str) and 0<len(_PR_READ_TOKEN)<=8192 and all(33<=ord(c)<=126 for c in _PR_READ_TOKEN),"missing/invalid read-only PR API credential")
        # Nonredirecting header: never forwarded by urllib to another endpoint.
        request.add_unredirected_header("Authorization","Bearer "+_PR_READ_TOKEN)
    with urllib.request.urlopen(request,timeout=30) as response:
        need(response.geturl()==url and response.status==200,"ordinary public PR lookup did not return exact endpoint")
        raw=response.read(2*1024*1024+1)
    need(len(raw)<=2*1024*1024,"ordinary PR response exceeds bound")
    value=json.loads(raw)
    expected={"number":lock["source_pr"],"state":"open","merged":False,
              "head":{"ref":lock["source_ref"].removeprefix("refs/heads/"),"sha":lock["target"]["sha"],"repo":REPO},
              "base":{"ref":"main","sha":lock["base"]["sha"],"repo":REPO}}
    actual={"number":value["number"],"state":value["state"],"merged":value["merged"],
            "head":{"ref":value["head"]["ref"],"sha":value["head"]["sha"],"repo":value["head"]["repo"]["full_name"]},
            "base":{"ref":value["base"]["ref"],"sha":value["base"]["sha"],"repo":value["base"]["repo"]["full_name"]}}
    need(actual==expected,"ordinary PR head/base/repository changed")
    return actual


def public_refs(repo,lock):
    """Verify exact named refs independently of FETCH_HEAD and API metadata."""
    git(repo,"check-ref-format",lock["source_ref"])
    lines=text(repo,"ls-remote","--exit-code","origin","refs/heads/main",lock["source_ref"]).splitlines()
    need(len(lines)==2 and set(lines)=={lock["base"]["sha"]+"\trefs/heads/main",lock["target"]["sha"]+"\t"+lock["source_ref"]},
         "ordinary public source branch or actual main moved")
    return {"refs/heads/main":lock["base"]["sha"],lock["source_ref"]:lock["target"]["sha"]}



def check_launcher(launcher,lock):
    need(os.environ.get("GITHUB_ACTIONS")=="true" and os.environ.get("GITHUB_REPOSITORY")==REPO and os.environ.get("GITHUB_REF")==lock["trigger_ref"],"not actual isolated hosted optional branch")
    event=text(launcher,"rev-parse","HEAD")
    need(event==os.environ.get("GITHUB_SHA"),"wrong launcher event checkout")
    need(text(launcher,"remote","get-url","origin") in {ORIGIN,ORIGIN.removesuffix(".git")},"wrong launcher origin")
    need(_FIRST_LAUNCHER["parent"]==lock["base"]["sha"] and _SECOND_LAUNCHER["parent"]==_FIRST_LAUNCHER["sha"] and _THIRD_LAUNCHER["parent"]==_SECOND_LAUNCHER["sha"] and _FOURTH_LAUNCHER["parent"]==_THIRD_LAUNCHER["sha"] and _FIFTH_LAUNCHER["parent"]==_FOURTH_LAUNCHER["sha"] and _SIXTH_LAUNCHER["parent"]==_FIFTH_LAUNCHER["sha"] and _PREVIOUS_LAUNCHER["parent"]==_SIXTH_LAUNCHER["sha"],"wrong correction predecessor base")
    for row in (_FIRST_LAUNCHER,_SECOND_LAUNCHER,_THIRD_LAUNCHER,_FOURTH_LAUNCHER,_FIFTH_LAUNCHER,_SIXTH_LAUNCHER,_PREVIOUS_LAUNCHER):identity(launcher,row)
    detail={"sha":event,"tree":text(launcher,"rev-parse","HEAD^{tree}"),"parent":_PREVIOUS_LAUNCHER["sha"]}
    verify_checkout(launcher,detail);identity(launcher,lock["base"])
    a,b=ls_tree(launcher,lock["base"]["sha"]),ls_tree(launcher,event)
    need(set(a)<=set(b) and all(a[k]==b[k] for k in a) and sorted(set(b)-set(a))==sorted(lock["launcher_paths"]),"launcher has unexpected product/required paths")
    return detail

def fetch_source(launcher,source,lock):
    check_launcher(launcher,lock)
    need(not source.exists() and not source.is_symlink(),"fresh disposable source required")
    source.mkdir();git(source,"init");git(source,"remote","add","origin",ORIGIN)
    pr=public_pull(lock);refs=public_refs(source,lock)
    git(source,"fetch","--no-tags","--depth="+str(len(lock["chain"])+1),"origin",lock["source_ref"])
    need(text(source,"rev-parse","FETCH_HEAD")==lock["target"]["sha"],"ordinary public branch drift during fetch")
    identity(source,lock["base"])
    for detail in lock["chain"]:identity(source,detail)
    need(text(source,"rev-list","--reverse","--ancestry-path",lock["base"]["sha"]+".."+lock["target"]["sha"]).splitlines()==[x["sha"] for x in lock["chain"]],"wrong exact reviewed source chain")
    git(source,"checkout","--detach",lock["target"]["sha"])
    result=verify_checkout(source,lock["target"])
    need(public_pull(lock)==pr and public_refs(source,lock)==refs,"public source drift during checkout")
    return result

def check_source(source,lock):
    result=verify_checkout(source,lock["target"])
    public_pull(lock);public_refs(source,lock)
    for row in lock["inputs"]:
        name=str(safe_relative(row["path"]))
        data=(source/name).read_bytes()
        need(len(data)==row["size"] and sha(data)==row["sha256"] and blob(data)==row["blob"],"exact critical source changed: "+name)
    return result
