"""Local isolated toy Git restoration and read-only actual evidence verification."""
from restore import *
from copy import deepcopy
def reject(fn):
    try:fn()
    except (Blocked,KeyError,ValueError):return
    raise AssertionError("negative control accepted")
def command(repo,*args,expected=0):
    result=subprocess.run(["git","-C",str(repo),*map(str,args)],stdout=subprocess.PIPE,stderr=subprocess.PIPE)
    assert result.returncode==expected,(args,result.returncode,result.stderr.decode(errors="replace"))
    return result.stdout.decode().strip()
def detail(repo,sha):
    h,t,p=command(repo,"show","-s","--format=%H %T %P",sha).split()
    return {"sha":h,"tree":t,"parent":p}
def fixture():
    now=datetime(2026,12,6,15,48,tzinfo=timezone.utc)
    lease={"schema":2,"repository":REPO,"epoch":216,"status":"RUNNING","run_id":RUN_ID,"role":"implementation",
           "started_at":"2026-12-06T12:10:11.000Z","heartbeat_at":"2026-12-06T15:44:53.000Z",
           "expires_at":"2026-12-06T16:14:53.000Z","finished_at":None}
    verify_lease(lease,now)
    for key,value in [("epoch",217),("status","DONE"),("run_id","competing"),("role","review"),("repository","other"),
                      ("finished_at","2026-12-06T15:47:00Z"),("expires_at","2026-12-06T15:47:00Z"),
                      ("expires_at","2026-12-06T15:48:30Z"),("heartbeat_at","2026-12-06T15:49:00Z")]:
        bad=deepcopy(lease);bad[key]=value;reject(lambda:verify_lease(bad,now))
    snapshot={MAIN:MAIN_SHA,COORD:"f"*40};guard_refs(snapshot)
    for bad in [{**snapshot,MAIN:"b"*40},{MAIN:MAIN_SHA},{**snapshot,TARGET:HEAD}]:reject(lambda:guard_refs(bad))
    validate_lock(LOCK)
    for key,value in [("target_ref",MAIN),("origin","https://github.com/other/repo.git"),("expected_main",HEAD),("run_id","competing")]:
        bad=deepcopy(LOCK);bad[key]=value;reject(lambda:validate_lock(bad))
    with tempfile.TemporaryDirectory(prefix="exact-bundle-toy-") as td:
        d=Path(td);src=d/"src";recipient=d/"recipient";remote=d/"remote"
        for p in [src,recipient,remote]:p.mkdir()
        command(src,"init","-q","-b","main");command(src,"config","user.name","Fixture")
        command(src,"config","user.email","fixture@example.invalid")
        def commit(v):
            (src/"source.txt").write_text(v);command(src,"add","source.txt");command(src,"commit","-qm",v)
            return command(src,"rev-parse","HEAD")
        base=commit("base");a=commit("one");command(src,"branch","bundle-a",a)
        b=commit("two");command(src,"branch","bundle-b",b)
        command(recipient,"init","-q","--bare");command(remote,"init","-q","--bare")
        command(recipient,"fetch","--no-tags",src,base+":refs/base")
        result=subprocess.run(["git","-C",str(recipient),"cat-file","-e",a],stdout=subprocess.PIPE,stderr=subprocess.PIPE)
        assert result.returncode!=0,"toy recipient must not already have candidate objects"
        repo=Git(recipient)
        for index,(prior,head,ref) in enumerate([(base,a,"refs/heads/bundle-a"),(a,b,"refs/heads/bundle-b")]):
            name=f"toy-{index}.bundle";bundle_file=d/name
            command(src,"bundle","create",bundle_file,ref,"^"+prior)
            raw=bundle_file.read_bytes();part={"path":name,"name":name,"offset":0,"size":len(raw),"sha256":sha(raw),"blob":git_blob(raw)}
            bundle={"name":name,"prerequisite":prior,"head":head,"size":len(raw),"sha256":sha(raw),"ref":ref,"parts":[part]}
            verified=d/("verified-"+name)
            reassemble(bundle,lambda p:raw,verified)
            for bad in [{**bundle,"head":"1"*40},{**bundle,"prerequisite":"2"*40},{**bundle,"ref":"refs/heads/wrong"}]:
                reject(lambda:header(verified,bad))
            wrong=d/("bad-"+name);reject(lambda:reassemble(bundle,lambda p:raw[:-1],wrong))
            wrong=d/("bad-offset-"+name);bad=deepcopy(bundle);bad["parts"][0]["offset"]=1
            reject(lambda:reassemble(bad,lambda p:raw,wrong))
            import_bundle(repo,bundle,verified,index)
        verify_chain(repo,base,b,[detail(src,a),detail(src,b)])
        repo.call("fsck","--strict","--no-reflogs","--no-dangling",b)
        command(recipient,"remote","add","origin",remote)
        command(recipient,"push","origin",base+":refs/heads/main")
        target="refs/heads/prepared/toy-creation"
        # Even an explicit destination must not inherit configured mirror or
        # push refspec effects. Fail before the first target mutation.
        command(recipient,"config","--add","remote.origin.push","refs/base:refs/heads/unexpected")
        reject(lambda:push_creation(repo,b,target))
        command(recipient,"config","--unset-all","remote.origin.push")
        command(recipient,"config","remote.origin.mirror","true")
        reject(lambda:push_creation(repo,b,target))
        command(recipient,"config","--unset-all","remote.origin.mirror")
        for ref in [target,"refs/heads/unexpected"]:
            assert subprocess.run(["git","-C",str(remote),"show-ref","--verify","--quiet",ref]).returncode!=0
        # A configured follow-tags default must not create an additional ref.
        command(recipient,"config","user.name","Fixture");command(recipient,"config","user.email","fixture@example.invalid")
        command(recipient,"tag","-a","-m","fixture","must-not-follow",b)
        command(recipient,"config","push.followTags","true")
        push_creation(repo,b,target)
        assert command(remote,"rev-parse",target)==b
        assert subprocess.run(["git","-C",str(remote),"show-ref","--verify","--quiet","refs/tags/must-not-follow"]).returncode!=0
        reject(lambda:push_creation(repo,a,target))
        reject(lambda:push_creation(repo,b,target))
        assert command(remote,"rev-parse",target)==b and command(remote,"rev-parse","refs/heads/main")==base
    # Origin URL checks operate on local Git config only (no network).
    with tempfile.TemporaryDirectory(prefix="exact-origin-config-") as td:
        d=Path(td);command(d,"init","-q");command(d,"remote","add","origin",ORIGIN)
        repo=Git(d);verify_origin(repo)
        command(d,"config","--add","remote.origin.pushurl","https://github.com/other/repo.git")
        reject(lambda:verify_origin(repo))
        command(d,"config","--unset-all","remote.origin.pushurl")
        command(d,"config","--add","remote.origin.pushurl",ORIGIN)
        verify_origin(repo)
        command(d,"config","--add","remote.origin.pushurl",ORIGIN)
        reject(lambda:verify_origin(repo))
        command(d,"config","--unset-all","remote.origin.pushurl")
        command(d,"config","--add","remote.origin.url",ORIGIN)
        reject(lambda:verify_origin(repo))
        command(d,"config","--unset-all","remote.origin.url")
        command(d,"config","--add","remote.origin.url","https://github.com/other/repo.git")
        reject(lambda:verify_origin(repo))
    print("PASS isolated toy incremental bundle imports from base-only repo; exact history; creation-only local Git race/overwrite, push URL/refspec/mirror/follow-tags negatives; active lease/main/target negatives")
def actual(scratch):
    # Read-only actual prior local evidence. Hosted only will fetch immutable
    # remote evidence and perform fresh imports into an ordinary checkout.
    validate_lock(LOCK)
    scratch=Path(scratch)
    local=Git(scratch/"sol217-151-on-p0")
    local_paths={
      "evidence/epoch-215-backup/manifest.json":scratch/"sol215-evidence-backup/manifest.json",
      "evidence/epoch-216-parallel/sol216-151-evidence-backup.json":scratch/"sol216-151-evidence-backup.json",
      "evidence/epoch-216-parallel/sol216-combined-evidence-backup.json":scratch/"sol216-combined-evidence-backup.json",
    }
    for part in LOCK["manifests"]:check_part(local_paths[part["path"]].read_bytes(),part)
    local.commit(LOCK["base"])
    with tempfile.TemporaryDirectory(prefix="exact-actual-bundles-") as tmp:
        for index,bundle in enumerate(LOCK["bundles"]):
            def read_part(part):
                if index in [0,1]:return (scratch/"sol215-evidence-backup"/part["name"]).read_bytes()
                source={2:"sol217-151-on-p0.bundle",3:"sol217-151-on-p0-focus-only.bundle",4:"sol217-151152153-on-p0.bundle"}[index]
                with (scratch/source).open("rb") as f:f.seek(part["offset"]);return f.read(part["size"])
            file=Path(tmp)/bundle["name"]
            reassemble(bundle,read_part,file);header(file,bundle)
            local.call("bundle","verify",file)
            assert local.text("bundle","list-heads",file)==bundle["head"]+" "+bundle["ref"]
            file.unlink()
            print("PASS actual prior exact bundle",bundle["name"],bundle["sha256"])
    verify_chain(local,BASE,HEAD,LOCK["chain"])
    print("PASS actual local prior all 34 piece sizes/SHA/Git blobs, five whole bundle SHA/header/prerequisites, all 20 exact original commit hashes/trees/parents; no remote mutation")
if __name__=="__main__":
    fixture()
    if len(sys.argv)>1:actual(sys.argv[1])
