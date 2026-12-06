#!/usr/bin/env python3
"""Creation-only ordinary Git restore of exact immutable public evidence bundles.

No token handling here; official checkout supplies the repository-authorized
Git credential. No imported source is checked out or executed. Any failure
stops, including ordinary GitHub permission/branch-policy rejection.
"""
from pathlib import Path
from datetime import datetime,timezone,timedelta
import hashlib,json,os,re,subprocess,sys,tempfile,uuid
HERE=Path(__file__).resolve().parent
LOCK=json.loads((HERE/"lock.json").read_text())
REPO="snowch/c-foundry"
ORIGIN="https://github.com/snowch/c-foundry.git"
TRIGGER="refs/heads/experiment/216-restore-exact-bundles"
TARGET="refs/heads/prepared/epoch-216/p2-g-151153-exact-provisional"
MAIN="refs/heads/main"
MAIN_SHA="bc5474b17203b1c4c0d16d5b5a6a75750f0c5dd8"
COORD="refs/heads/coordination/c-foundry-turn"
LEASE_PATH=".agent-coordination/turn.json"
RUN_ID="implementation-2026-12-06T12:10:11.000Z"
BASE="4af7a6e0a6328408c1a9769479de5af68cc09005"
EVIDENCE="fbf51e92902bd132893683e111f0156afcc7fa4d"
HEAD="6f74af359e747880456e8e24aad6b166d435b505"
TREE="c8cd54e269bf442c0bbd3e22db24533300458c3a"
class Blocked(RuntimeError):pass
def need(ok,message):
    if not ok:raise Blocked(message)
def hex40(value):return isinstance(value,str) and re.fullmatch(r"[0-9a-f]{40}",value)
def hex64(value):return isinstance(value,str) and re.fullmatch(r"[0-9a-f]{64}",value)
def sha(data):return hashlib.sha256(data).hexdigest()
def git_blob(data):return hashlib.sha1(b"blob "+str(len(data)).encode()+b"\0"+data).hexdigest()
class Git:
    def __init__(self,root):self.root=Path(root).resolve()
    def call(self,*args,data=None):
        env={**os.environ,"GIT_TERMINAL_PROMPT":"0"}
        # Never print credential headers, URL credentials, or arbitrary Git
        # diagnostic text. Failure remains fatal with no alternate auth path.
        result=subprocess.run(["git","-C",str(self.root),*map(str,args)],input=data,
                              stdout=subprocess.PIPE,stderr=subprocess.PIPE,env=env)
        if result.returncode!=0 and args[0]=="push":
            # Classify standard refusal without exposing arbitrary diagnostics
            # (which could contain credential-related text).
            diagnostic=(result.stdout+result.stderr).lower()
            if any(word in diagnostic for word in (b"403",b"permission",b"denied",b"protected branch",b"repository rule",b"workflow",b"resource not accessible")):
                raise Blocked("Ordinary repository-authorized Git push denied by permissions or policy; stop, no alternative")
            if any(word in diagnostic for word in (b"stale info",b"non-fast-forward",b"already exists",b"fetch first")):
                raise Blocked("Expected-absent creation guard refused Git push; stop, no overwrite")
        need(result.returncode==0,"Ordinary git "+str(args[0])+" failed; stop without alternative or overwrite")
        return result.stdout
    def text(self,*args):return self.call(*args).decode("utf-8",errors="strict").strip()
    def config_values(self,key,*,boolean=False):
        # Git returns 1 for an absent optional config key. Never print the
        # values or diagnostics, and do not silently accept any other error.
        args=["config"]
        if boolean:args.append("--bool")
        args.extend(["--get-all",key])
        result=subprocess.run(["git","-C",str(self.root),*args],stdout=subprocess.PIPE,stderr=subprocess.PIPE,
                              env={**os.environ,"GIT_TERMINAL_PROMPT":"0"})
        if result.returncode==1 and not result.stdout and not result.stderr:return []
        need(result.returncode==0,"Unable to verify safe ordinary Git push config")
        return result.stdout.decode("utf-8",errors="strict").splitlines()
    def fetch_exact(self,commit):
        need(hex40(commit),"invalid pinned commit")
        self.call("fetch","--no-tags","origin",commit)
        need(self.text("rev-parse","FETCH_HEAD")==commit,"remote fetch did not return pinned commit")
    def commit(self,detail):
        c=detail["sha"]
        need(self.text("cat-file","-t",c)=="commit","missing expected original commit")
        raw=self.call("cat-file","commit",c)
        actual=self.call("hash-object","-t","commit","--stdin",data=raw).decode().strip()
        need(actual==c,"original commit object hash mismatch")
        need(self.text("rev-parse",c+"^{tree}")==detail["tree"],"exact original tree mismatch")
        need(self.text("show","-s","--format=%P",c)==detail["parent"],"exact original sole parent mismatch")
    def blob(self,commit,part):
        p=part["path"]; b=part["blob"]
        need(self.text("rev-parse",commit+":"+p)==b,"immutable evidence path/blob mismatch")
        need(self.text("cat-file","-t",b)=="blob","expected evidence is not a blob")
        data=self.call("cat-file","blob",b)
        check_part(data,part)
        return data

def check_part(data,part):
    need(len(data)==part["size"] and sha(data)==part["sha256"] and git_blob(data)==part["blob"],
         "exact evidence piece size/SHA256/Git blob mismatch: "+part["path"])
def reassemble(bundle,reader,destination):
    """Reader returns verified evidence bytes; validate independently and stream in exact order."""
    size=0; whole=hashlib.sha256()
    with Path(destination).open("xb") as out:
        for index,part in enumerate(bundle["parts"]):
            need(part["offset"]==size,"bundle part order/offset mismatch")
            # Correction-only single unsplit bundle is explicit, never guessed.
            expected=bundle["name"] if len(bundle["parts"])==1 else bundle["name"]+f".part-{index+1:03d}"
            need(part["name"]==expected and Path(part["path"]).name==expected,"wrong exact ordered part name")
            data=reader(part);check_part(data,part)
            out.write(data);whole.update(data);size+=len(data)
    need(size==bundle["size"] and whole.hexdigest()==bundle["sha256"],"whole exact bundle size or SHA256 mismatch")
def header(bundle_path,expected):
    """Check exact v2 advertised ref and prerequisite identities before import."""
    with Path(bundle_path).open("rb") as handle:
        need(handle.readline(512)==b"# v2 git bundle\n","unexpected exact bundle format")
        prerequisites=[];heads=[]
        for _ in range(128):
            line=handle.readline(16384)
            need(bool(line) and line.endswith(b"\n"),"incomplete bundle header")
            if line==b"\n":break
            tokens=line.rstrip(b"\n").split(b" ",1)
            need(len(tokens)==2,"invalid bundle header item")
            if tokens[0].startswith(b"-"):prerequisites.append(tokens[0][1:].decode("ascii"))
            else:heads.append((tokens[0].decode("ascii"),tokens[1].decode("ascii")))
        else:raise Blocked("oversized bundle header")
        need(handle.read(4)==b"PACK","missing Git pack body")
    need(prerequisites==[expected["prerequisite"]] and heads==[(expected["head"],expected["ref"])],
         "bundle advertised original prerequisite or head/ref differs")
def import_bundle(repo,bundle,bundle_path,index):
    header(bundle_path,bundle)
    need(repo.text("cat-file","-t",bundle["prerequisite"])=="commit","exact prerequisite unavailable")
    repo.call("bundle","verify",str(bundle_path))
    listed=repo.text("bundle","list-heads",str(bundle_path))
    need(listed==bundle["head"]+" "+bundle["ref"],"unexpected advertised exact bundle head")
    local=f"refs/restore-exact-bundles/{index}"
    # Local scratch ref only. Never checkout or execute imported files.
    repo.call("fetch","--no-tags",str(bundle_path),bundle["ref"]+":"+local)
    need(repo.text("rev-parse",local)==bundle["head"],"bundle import produced wrong exact commit")
def verify_chain(repo,base,head,expected):
    actual=repo.text("rev-list","--reverse",base+".."+head).splitlines()
    need(actual==[c["sha"] for c in expected],"original parent/history chain differs")
    parent=base
    for commit in expected:
        need(commit["parent"]==parent,"expected chain is not single exact ancestry")
        repo.commit(commit);parent=commit["sha"]
    need(parent==head,"unexpected final exact head")
def validate_lock(lock):
    for key,want in [
        ("schema",1),("repository",REPO),("origin",ORIGIN),("trigger_ref",TRIGGER),
        ("target_ref",TARGET),("main_ref",MAIN),("expected_main",MAIN_SHA),
        ("coordination_ref",COORD),("coordination_path",LEASE_PATH),("epoch",216),
        ("run_id",RUN_ID),("role","implementation")]:
        need(lock[key]==want,"wrong immutable destination or authorization lock: "+key)
    need(lock["base"]["sha"]==BASE and lock["evidence"]["sha"]==EVIDENCE and
         lock["target"]["sha"]==HEAD and lock["target"]["tree"]==TREE,"wrong immutable source/head lock")
    boundaries=[BASE,"1ac2ce74605510abb4608a243e4ecdb130b881db","23078203245f49fe8ac414e1afb64d2bf6675e38",
                "fdabb54a984b290089bf579bfdbc36c1166b808b","eb19249bc163d136fa53ef0f65c0a2164ec7b94c",HEAD]
    need([(b["prerequisite"],b["head"]) for b in lock["bundles"]]==list(zip(boundaries,boundaries[1:])),
         "wrong ordered exact bundle chain")
    need([len(b["parts"]) for b in lock["bundles"]]==[8,3,20,1,2],"wrong exact bundle part counts")
    need(len(lock["chain"])==20 and lock["chain"][-1]==lock["target"],"wrong pinned commit history")
    for detail in [lock["base"],lock["evidence"],*lock["chain"]]:
        need(all(hex40(detail[k]) for k in ("sha","tree","parent")),"malformed exact original Git identity")
    for item in lock["manifests"]+[p for b in lock["bundles"] for p in b["parts"]]:
        need(hex40(item["blob"]) and hex64(item["sha256"]) and type(item["size"]) is int and item["size"]>0,
             "malformed immutable evidence digest")
        need(re.fullmatch(r"evidence/epoch-(215-backup|216-parallel)/[A-Za-z0-9_.-]+",item["path"]),"unexpected evidence path")
def verify_remote_manifests(repo,lock):
    actual=[json.loads(repo.blob(lock["evidence"]["sha"],m)) for m in lock["manifests"]]
    rows=actual[0]["bundles"]+[actual[1],actual[2]]
    bundles=[lock["bundles"][i] for i in [0,1,2,4]]
    need(len(rows)==len(bundles)==4,"wrong immutable evidence manifest inventory")
    for row,bundle in zip(rows,bundles):
        need(all(row[k]==bundle[k] for k in ["name","prerequisite","head","size","sha256"]),
             "remote immutable manifest bundle differs from lock")
        need(len(row["parts"])==len(bundle["parts"]),"remote immutable manifest part count mismatch")
        for part,pin in zip(row["parts"],bundle["parts"]):
            need(all(part[k]==pin[k] for k in ["name","size","sha256"]) and part["git_blob"]==pin["blob"] and
                 part.get("offset",pin["offset"])==pin["offset"],"remote immutable manifest part differs from lock")
def utc(value):
    need(isinstance(value,str) and value.endswith("Z"),"lease timestamp missing UTC identity")
    return datetime.fromisoformat(value[:-1]+"+00:00")
def verify_lease(lease,now,*,minimum_slack=90):
    need(lease["schema"]==2 and lease["repository"]==REPO and type(lease["epoch"]) is int and lease["epoch"]==216
         and lease["status"]=="RUNNING" and lease["run_id"]==RUN_ID and lease["role"]=="implementation"
         and lease["started_at"]=="2026-12-06T12:10:11.000Z" and lease["finished_at"] is None,
         "wrong, competing or inactive authoritative lease")
    started,heartbeat,expiry=map(utc,[lease["started_at"],lease["heartbeat_at"],lease["expires_at"]])
    need(started<=heartbeat<=now and expiry>now+timedelta(seconds=minimum_slack),"expired, future or insufficient-slack authoritative lease")
    return lease["expires_at"]
def refs(repo,target=TARGET):
    lines=repo.text("ls-remote","--refs","origin",MAIN,COORD,target).splitlines()
    result={}
    for line in lines:
        fields=line.split("\t")
        need(len(fields)==2 and hex40(fields[0]) and fields[1] in {MAIN,COORD,target} and fields[1] not in result,
             "unexpected remote ref result")
        result[fields[1]]=fields[0]
    return result
def guard_refs(snapshot):
    need(snapshot.get(MAIN)==MAIN_SHA,"current main changed: stop, no push")
    need(COORD in snapshot and hex40(snapshot[COORD]),"authoritative coordination ref missing")
    need(TARGET not in snapshot,"target already exists: creation-only stop")
def guarded_lease(repo):
    first=refs(repo);guard_refs(first)
    local="refs/restore-exact-bundles/lease-"+uuid.uuid4().hex
    repo.call("fetch","--no-tags","origin",COORD+":"+local)
    need(repo.text("rev-parse",local)==first[COORD],"coordination changed during read: stop")
    data=repo.call("show",local+":"+LEASE_PATH)
    lease=json.loads(data)
    verify_lease(lease,datetime.now(timezone.utc))
    second=refs(repo);guard_refs(second)
    need(first==second,"main/coordination/target ref changed during read: stop")
    expiry=verify_lease(lease,datetime.now(timezone.utc))
    return {"coordination":second[COORD],"expiry":expiry,"main":second[MAIN]}
def verify_push_configuration(repo):
    need(repo.config_values("remote.origin.push")==[],"configured origin push refspec is not allowed")
    need(repo.config_values("remote.origin.mirror",boolean=True) in ([],["false"]),"configured origin mirror push is not allowed")
def verify_origin(repo):
    allowed={ORIGIN,ORIGIN[:-4]}
    fetch_urls=repo.text("remote","get-url","--all","origin").splitlines()
    push_urls=repo.text("remote","get-url","--push","--all","origin").splitlines()
    need(len(fetch_urls)==len(push_urls)==1 and fetch_urls[0] in allowed and push_urls[0] in allowed,
         "exact single ordinary own-repository fetch and push origin required")
    verify_push_configuration(repo)
def push_creation(repo,head,target):
    """Atomic expected-absent lease only for one explicit destination ref."""
    need(hex40(head),"invalid exact target commit")
    verify_push_configuration(repo)
    repo.call("check-ref-format",target)
    result=repo.text("push","--porcelain","--no-follow-tags","--recurse-submodules=no",
                     "--force-with-lease="+target+":","origin",head+":"+target)
    updates=[line.split("\t") for line in result.splitlines() if "\t" in line]
    need(len(updates)==1 and len(updates[0])==3 and updates[0][0]=="*" and
         updates[0][1].endswith(":"+target) and updates[0][2]=="[new branch]",
         "Git did not report exactly one new branch creation; no additional push")
def main():
    validate_lock(LOCK)
    need(os.environ.get("GITHUB_REPOSITORY")==REPO and os.environ.get("GITHUB_REF")==TRIGGER
         and os.environ.get("GITHUB_EVENT_NAME")=="push" and os.environ.get("GITHUB_RUN_ATTEMPT")=="1",
         "only the reviewed isolated first branch push may run")
    repo=Git(Path.cwd())
    verify_origin(repo)
    need(repo.text("rev-parse","HEAD")==os.environ.get("GITHUB_SHA") and repo.text("rev-parse","--is-shallow-repository")=="false",
         "exact reviewed workflow checkout/full history required")
    repo.call("diff","--exit-code","HEAD")
    print("Preflight authoritative lease:",json.dumps(guarded_lease(repo)),flush=True)
    repo.fetch_exact(BASE);repo.commit(LOCK["base"])
    repo.fetch_exact(EVIDENCE);repo.commit(LOCK["evidence"])
    verify_remote_manifests(repo,LOCK)
    with tempfile.TemporaryDirectory(prefix="exact-bundle-restore-",dir=os.environ["RUNNER_TEMP"]) as tmp:
        prior=BASE
        for i,bundle in enumerate(LOCK["bundles"]):
            need(bundle["prerequisite"]==prior,"ordered bundle prerequisite changed")
            file=Path(tmp)/bundle["name"]
            reassemble(bundle,lambda part:repo.blob(EVIDENCE,part),file)
            import_bundle(repo,bundle,file,i)
            upto=next(j+1 for j,c in enumerate(LOCK["chain"]) if c["sha"]==bundle["head"])
            verify_chain(repo,BASE,bundle["head"],LOCK["chain"][:upto])
            prior=bundle["head"]
            print("Verified and imported exact bundle",bundle["name"],bundle["head"],flush=True)
            file.unlink()
    need(prior==HEAD,"wrong final original commit")
    verify_chain(repo,BASE,HEAD,LOCK["chain"]);repo.commit(LOCK["target"])
    repo.call("fsck","--strict","--no-reflogs","--no-dangling",HEAD)
    # Immediate live readback before ordinary creation-only Git push. Target
    # absence protected atomically by explicit expected-absent lease.
    verify_origin(repo)
    guard=guarded_lease(repo)
    need(guard["main"]==MAIN_SHA,"current main changed before push")
    push_creation(repo,HEAD,TARGET)
    current=refs(repo)
    need(current.get(TARGET)==HEAD,"creation readback does not match exact commit; no follow-up mutation")
    receipt={"created":TARGET,"head":HEAD,"tree":TREE,"parent":LOCK["target"]["parent"],
             "evidence":EVIDENCE,"verified_commits":len(LOCK["chain"]),"guard":guard,
             "readback":current[TARGET],"provisional_only":True}
    print(json.dumps(receipt,sort_keys=True),flush=True)
    # Only report post-creation change, never try to undo or overwrite anyone.
    if current.get(MAIN)!=guard["main"] or current.get(COORD)!=guard["coordination"]:
        print("NOTICE: main/coordination changed after creation; no additional mutation",flush=True)
if __name__=="__main__":
    try:main()
    except Exception as exc:
        # Avoid unexpected secret/URL output in tool diagnostics.
        print("BLOCKED: "+str(exc) if isinstance(exc,Blocked) else "BLOCKED: "+type(exc).__name__+" during exact restore",file=sys.stderr)
        raise SystemExit(1)
