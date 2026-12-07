#!/usr/bin/env python3
"""Current native optional qualification only: exact public source, fresh shared site, raw union."""
import argparse, hashlib, importlib, json, os, pathlib, re, secrets, shutil, subprocess, sys, tempfile, time
from pathlib import Path,PurePosixPath
import source_guard as guard
from source_guard import need,sha
import oracle

ROOT=Path(__file__).resolve().parent
FIXTURES=ROOT/"oracle-fixtures.json"
BASE_FAMILIES=("pilot","rollout","ne2","ne3","ne4","ne5")
HEAVY_FAMILIES=("ne6","ne7")
ROUTES=tuple("local-db-service-"+str(i) for i in range(1,5))
MODES=("online","offline")
DEFAULTS=tuple("default-"+str(i)+"-"+m+"-"+v for i in range(1,5) for m in MODES for v in ("cancel","expiry"))
LANES=(*BASE_FAMILIES,*(f+"-"+m for f in HEAVY_FAMILIES for m in MODES),*DEFAULTS)
MAX_LOG=64*1024**2
MAX_EVIDENCE=256*1024**2
NOTICES=("assets.json","packages.tsv","rebuild.sh","init","newc.py","lz4-legacy.py","split-image.py","export_file",
 "upload_worker.py","native_example_worker.py","native_companion.py","support.py","build.py","fetch-and-build-seabios.sh","seabios.config","seabios-debug.config","COPYING.LESSER","SOURCES.md")
PREVIEW_JS="""import {cp} from 'node:fs/promises';import {buildOffline} from './tools/offline.mjs';const [dest,commit,date]=process.argv.slice(1);await cp('dist',dest,{recursive:true});const r=await buildOffline(dest,{commit,date});console.log("CURRENT_SOURCE_ONLY "+JSON.stringify({id:r.id,commit:r.commit,files:r.files.length,bytes:r.bytes}));"""
RUNTIME=("libv86.mjs","v86.wasm","v86-LICENSE.txt","seabios.bin","vgabios.bin","vmlinuz-virt","COPYING.LESSER","parts.json","image.json")

def canonical(obj):return (json.dumps(obj,sort_keys=True,separators=(",",":"))+"\n").encode()
def put(path,obj):
    path.parent.mkdir(parents=True,exist_ok=True)
    with path.open("xb") as f:f.write(canonical(obj))
def digest(path):
    h=hashlib.sha256()
    with path.open("rb") as f:
        while chunk:=f.read(1024*1024):h.update(chunk)
    return h.hexdigest()
def read(path):
    need(path.is_file() and not path.is_symlink(),"missing/linked exact receipt "+str(path))
    def unique(items):
        obj={}
        for key,value in items:
            need(key not in obj,"duplicate raw JSON field "+key);obj[key]=value
        return obj
    return json.loads(path.read_bytes(),object_pairs_hook=unique)
def execution():
    run=os.environ["GITHUB_RUN_ID"];attempt=os.environ["GITHUB_RUN_ATTEMPT"]
    need(re.fullmatch("[1-9][0-9]*",run) and re.fullmatch("[1-9][0-9]*",attempt),"wrong exact workflow run/attempt")
    return {"run":run,"attempt":int(attempt)}
def artifact(kind,role=None):
    e=execution();return "native-exact-"+kind+("-"+role if role else "")+"-"+e["run"]+"-"+str(e["attempt"])
def load_lock(file,want):
    need(re.fullmatch("[0-9a-f]{64}",want) and digest(file)==want,"wrong exact launcher lock SHA")
    l=read(file)
    need(set(l)=={"schema","repository","origin","trigger_ref","base","target","chain","source_pr","source_ref","source_only","core_bundle","runtime_pins","inputs","fixtures_sha256","launcher_paths"} and l["schema"]==1,"wrong exact lock inventory")
    need(l["repository"]==guard.REPO and l["origin"]==guard.ORIGIN and l["trigger_ref"]=="refs/heads/experiment/epoch220-library164-native-exact-v2","wrong isolated scope")
    need(type(l["source_pr"]) is int and l["source_pr"]>0 and l["source_ref"].startswith("refs/heads/") and l["source_ref"] not in (l["trigger_ref"],"refs/heads/main"),"wrong ordinary PR pin")
    prev=l["base"]["sha"]
    for row in l["chain"]:
        need(set(row)=={"sha","tree","parent"} and row["parent"]==prev and all(re.fullmatch("[0-9a-f]{40}",row[k]) for k in ("sha","tree","parent")),"wrong ordered exact source ancestry")
        prev=row["sha"]
    need(len(l["chain"])==14 and l["target"]==l["chain"][-1],"wrong exact target")
    need(l["source_only"]["commit"]==l["target"]["sha"] and l["fixtures_sha256"]==digest(FIXTURES),"wrong current release/independent oracle fixture")
    need(set(l["runtime_pins"])=={"fixed","history","lockedBaseBytes"} and len(l["runtime_pins"]["fixed"])==25 and [v["guestBytes"] for v in l["runtime_pins"]["history"]]==[213039550,213042587] and l["runtime_pins"]["lockedBaseBytes"]==130532223,"wrong actual prior generator envelope/locked base pins")
    need(len(l["inputs"])==len({x["path"] for x in l["inputs"]}) and len(l["inputs"])==469,"incomplete current critical input locks")
    fixtures=read(FIXTURES)
    need(set(fixtures)=={"groups","prior_cards","host_variants"} and len(fixtures["prior_cards"])==40 and len(fixtures["host_variants"])==129,"wrong independent expected card/variant inventory")
    l.update(fixtures);l["_lockSha"]=want
    l["_planSha"]=sha(canonical({"lanes":list(LANES),"groups":l["groups"],"fixture":l["fixtures_sha256"]}))
    return l

def checked(source,l):
    return guard.check_source(source,l)
def helper(source):
    sys.path.insert(0,str(source/".github/scripts"))
    return importlib.import_module("part_ci")
def fresh_env(source):
    env=os.environ.copy()
    for k in ("SITE_ROOT","PRACTICE_SITE","CONCEPT_SITE_ROOT","HUB_SITE","NAV_SITE","NODE_OPTIONS","NODE_PATH","FOUNDRY_RESTORED_OBJECT_DIR","FOUNDRY_PROJECT_PROFILE_FILE"):
        env.pop(k,None)
    env.update(GITHUB_SHA=guard.text(source,"rev-parse","HEAD"),PYTHONDONTWRITEBYTECODE="1")
    env["PATH"]=str(source/"node_modules/.bin")+os.pathsep+env.get("PATH","")
    return env
def logged(source,raw,name,argv):
    need(re.fullmatch("[a-z0-9-]+",name),"wrong evidence log name")
    log=raw/(name+".log");start=time.monotonic();n=0
    with log.open("xb") as file:
        with subprocess.Popen(argv,cwd=source,env=fresh_env(source),stdout=subprocess.PIPE,stderr=subprocess.STDOUT) as proc:
            for chunk in iter(lambda:proc.stdout.read1(65536),b""):
                n+=len(chunk)
                if n>MAX_LOG:
                    proc.terminate();raise RuntimeError("actual evidence log exceeds bound")
                file.write(chunk);file.flush();sys.stdout.buffer.write(chunk);sys.stdout.buffer.flush()
            code=proc.wait()
    put(raw/(name+"-command.json"),{"argv":list(map(str,argv)),"exit":code,"elapsedMs":round((time.monotonic()-start)*1000),"bytes":n,"sha256":digest(log)})
    need(code==0 and n>0,"actual command failed: "+name)
def release_paths(doc):
    need(set(doc)=={"schema","id","commit","date","bytes","files"} and type(doc.get("schema")) is int and doc["schema"]==1 and isinstance(doc.get("files"),list),"bad exact release schema")
    paths={}
    for x in doc["files"]:
        need(set(x)=={"path","bytes","sha256"},"wrong exact release asset field inventory")
        name=str(guard.safe_relative(x["path"]))
        need(re.fullmatch(r"(?:[a-zA-Z0-9_-]+/)*[a-zA-Z0-9_.-]+",name) and name not in ("release.json","sw.js","releases") and not name.startswith("releases/") and name not in paths,"bad/duplicate release path")
        need(type(x["bytes"]) is int and 0<=x["bytes"]<=9007199254740991 and re.fullmatch("[0-9a-f]{64}",x["sha256"]),"bad release bytes/digest")
        paths[name]=x
    need(all(not any(str(p) in paths for p in PurePosixPath(x).parents if str(p)!=".") for x in paths),"contradictory release file parent")
    need(sum(x["bytes"] for x in paths.values())==doc["bytes"] and "index.html" in paths,"wrong release total")
    return paths
def source_receipt(path,l):
    d=read(path);s=l["source_only"];paths=release_paths(d)
    need(digest(path)==s["receiptSha256"] and d["id"]==s["id"] and d["commit"]==s["commit"] and d["date"]==s["date"] and d["bytes"]==s["bytes"] and len(paths)==s["files"],"wrong exact current source-only release")
    return d
def file_matches(path,row):
    need(path.is_file() and not path.is_symlink() and path.stat().st_size==row["bytes"] and digest(path)==row["sha256"],"actual release asset bytes differ: "+str(path))

def verify_site_assets(site,doc):
    for name,row in release_paths(doc).items():
        for p in (site/name,site/"releases"/doc["id"]/name):file_matches(p,row)

def release_evidence_names(source):
    html=[n for n in release_paths(source) if n.endswith(".html") and n!="linux/index.html"]
    return {"image.json","parts.json",*("html/"+role+"/"+n for n in html for role in ("source","full"))}

def full_receipt(path,source_path,l,evidence):
    d=read(path);s=source_receipt(source_path,l);p=release_paths(d);q=release_paths(s)
    need(d["commit"]==s["commit"] and d["date"]==s["date"] and re.fullmatch("[0-9a-f]{64}",d["id"]) and d["id"]!=s["id"] and set(q)<=set(p) and d["bytes"]>s["bytes"],"wrong full guest release")
    need(set(raw_hashes(evidence))==release_evidence_names(s),"missing/extra exact release raw HTML/runtime metadata evidence")
    for name,row in q.items():
        if not name.endswith(".html") or name=="linux/index.html":
            need(p[name]==row,"common source asset changed: "+name)
        else:
            a=evidence/"html/source"/name;b=evidence/"html/full"/name
            file_matches(a,row);file_matches(b,p[name])
            old,new=a.read_bytes(),b.read_bytes();sid=s["id"].encode();fid=d["id"].encode()
            need(old.count(sid)>0 and old.count(sid)==new.count(fid) and old.replace(sid,b"__BUILD_ID__")==new.replace(fid,b"__BUILD_ID__"),"common HTML differs beyond exact release ID: "+name)
    extras=set(p)-set(q);fixed={"linux/notices/"+n for n in NOTICES}|{"linux/runtime/"+n for n in RUNTIME}
    need(fixed<=extras and all(p[n]["bytes"]>0 for n in fixed),"missing exact actual runtime/notices")
    pins=l["runtime_pins"];exact=pins["fixed"]
    need(set(exact)==fixed-{"linux/runtime/image.json","linux/runtime/parts.json"},"wrong exact fixed runtime source/locked asset pins")
    for n,w in exact.items():need(p[n]=={"path":n,**w},"changed exact source/locked runtime/notice asset: "+n)
    chunks={}
    for n in extras-fixed:
        m=re.fullmatch(r"linux/runtime/guest-([0-9]{2,})\.bin",n);need(m is not None,"foreign generated guest path")
        x=int(m[1]);need(n==f"linux/runtime/guest-{x:02d}.bin" and x not in chunks,"wrong canonical guest chunk");chunks[x]=n
    need(chunks and sorted(chunks)==list(range(len(chunks))) and all(p[chunks[i]]["bytes"]==16*1024**2 for i in range(len(chunks)-1)) and 0<p[chunks[len(chunks)-1]]["bytes"]<=16*1024**2,"incomplete actual guest chunk inventory")
    total=sum(p[n]["bytes"] for n in chunks.values())
    # Conservative actual observed generator envelope, not a fixed chunk count.
    history=pins["history"];observed=[v["guestBytes"] for v in history]
    need(len(observed)==2 and min(observed)-16*1024**2<=total<=max(observed)+16*1024**2 and total>=pins["lockedBaseBytes"],"generated guest outside measured conservative byte envelope; independent review required")
    verify_runtime_metadata(p,chunks,evidence)
    return d

def verify_runtime_metadata(p,chunks,evidence):
    fixed={"linux/runtime/"+n for n in RUNTIME}
    total=sum(p[n]["bytes"] for n in chunks.values())
    for name in ("image.json","parts.json"):file_matches(evidence/name,p["linux/runtime/"+name])
    parts=read(evidence/"parts.json");image=read(evidence/"image.json")
    want={"parts":[Path(chunks[i]).name for i in sorted(chunks)],"bytes":total,"memory_mib":1024}
    need(parts==want,"actual parts metadata/chunk bytes mismatch")
    rows=[{"path":n.removeprefix("linux/runtime/"),"sha256":p[n]["sha256"],"bytes":p[n]["bytes"]} for n in sorted(fixed|set(chunks.values())) if n.startswith("linux/runtime/") and n!="linux/runtime/image.json"]
    want_image={"id":sha(json.dumps(rows,sort_keys=True).encode()),"format":"v86-initramfs-v1","go_version":None,"bytes":sum(x["bytes"] for x in rows),"memory_mib":1024,"files":rows}
    need(image==want_image,"actual image metadata/runtime hash/size/chunk identity mismatch")
    return {"guestBytes":total,"runtimeBytes":image["bytes"],"imageId":image["id"],"parts":len(chunks)}

def collect_release_evidence(source_site,full_site,source_doc,destination):
    destination.mkdir()
    for name in ("image.json","parts.json"):shutil.copyfile(full_site/"linux/runtime"/name,destination/name)
    for name in release_paths(source_doc):
        if not name.endswith(".html") or name=="linux/index.html":continue
        for role,site in (("source",source_site),("full",full_site)):
            p=destination/"html"/role/name;p.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(site/name,p)

def preview(source,l,site,raw,name):
    logged(source,raw,name,["node","--input-type=module","-e",PREVIEW_JS,str(site),l["target"]["sha"],l["source_only"]["date"]])
    s=source_receipt(site/"release.json",l)
    for x in s["files"]:
        for p in (site/x["path"],site/"releases"/s["id"]/x["path"]):
            need(p.is_file() and not p.is_symlink() and p.stat().st_size==x["bytes"] and digest(p)==x["sha256"],"source-only asset byte mismatch")
    fp=helper(source).fingerprint(site,l["target"]["sha"])
    need(fp==l["source_only"]["siteFingerprint"],"source-only current site fingerprint differs")
    return fp
def emit(obj):
    with open(os.environ["GITHUB_OUTPUT"],"a") as f:
        for k,v in obj.items():
            need(re.fullmatch("[a-z]+",k) and isinstance(v,str) and re.fullmatch("[a-zA-Z0-9-]+",v),"invalid exact output")
            print(k+"="+v,file=f)
def build(source,l,transfer,raw):
    initial=checked(source,l);raw.mkdir();transfer.mkdir()
    logged(source,raw,"source-bundle",["python3","tools/build_browser_linux.py","--check"])
    logged(source,raw,"optional-source-export",["python3","optional/tinydb-gpu/build_export.py","--check"])
    source_only=transfer.parent/"native-exact-source-only"
    preview(source,l,source_only,raw,"source-only-build")
    shutil.copyfile(source_only/"release.json",transfer/"source-only-release.json")
    logged(source,raw,"build-full",["npm","run","build"])
    site=source/".build/site";part=helper(source)
    source_doc=source_receipt(transfer/"source-only-release.json",l)
    collect_release_evidence(source_only,site,source_doc,transfer/"release-evidence")
    full=full_receipt(site/"release.json",transfer/"source-only-release.json",l,transfer/"release-evidence")
    verify_site_assets(site,full)
    fp=part.fingerprint(site,l["target"]["sha"]);need(fp!=l["source_only"]["siteFingerprint"],"full site equals source-only")
    shutil.copyfile(site/"release.json",transfer/"full-release.json")
    part.pack_site(site,transfer/"site.tar")
    need(part.fingerprint(site,l["target"]["sha"])==fp and checked(source,l)==initial,"source/site changed by build")
    rec={"schema":1,**execution(),"source":initial,"target":l["target"],"artifact":artifact("site"),"nonce":secrets.token_hex(32),"site":fp,"lockSha256":l["_lockSha"],"planSha256":l["_planSha"],
         "sourceOnlySha256":digest(transfer/"source-only-release.json"),"releaseSha256":digest(transfer/"full-release.json"),"tarSha256":digest(transfer/"site.tar"),"tarBytes":(transfer/"site.tar").stat().st_size}
    put(transfer/"build.json",rec);shutil.copyfile(transfer/"build.json",raw/"build.json")
    shutil.copyfile(transfer/"source-only-release.json",raw/"source-only-release.json");shutil.copyfile(transfer/"full-release.json",raw/"full-release.json")
    shutil.copytree(transfer/"release-evidence",raw/"release-evidence")
    emit({"artifact":rec["artifact"],"receipt":digest(transfer/"build.json"),"site":fp,"nonce":rec["nonce"],"target":l["target"]["sha"],"lock":l["_lockSha"],"plan":l["_planSha"]})
def preview_command_receipt(raw,l,kind):
    r=read(raw/"source-only-build-command.json");argv=r["argv"]
    need(len(argv)==7 and argv[:4]==["node","--input-type=module","-e",PREVIEW_JS] and argv[-2:]==[l["target"]["sha"],l["source_only"]["date"]],"wrong exact source-only command")
    p=PurePosixPath(argv[4]);need(p.is_absolute() and p.as_posix()==argv[4] and ".." not in p.parts and
         ((kind=="builder" and p.name=="native-exact-source-only") or (kind=="preflight" and tuple(p.parts[-3:])==("native-exact-source",".build","site"))),"wrong exact source-only scope")
    command_receipt(raw,"source-only-build",argv)
    expected={"id":l["source_only"]["id"],"commit":l["target"]["sha"],"files":l["source_only"]["files"],"bytes":l["source_only"]["bytes"]}
    lines=(raw/"source-only-build.log").read_text().splitlines()
    found=[json.loads(x[len("CURRENT_SOURCE_ONLY "):]) for x in lines if x.startswith("CURRENT_SOURCE_ONLY ")]
    need(found==[expected],"wrong actual exact source-only build log receipt")

def builder_outputs(l):
    out=json.loads(os.environ["BUILD_OUTPUTS"])
    need(set(out)=={"artifact","receipt","site","nonce","target","artifactid","lock","plan"} and out["artifact"]==artifact("site") and out["target"]==l["target"]["sha"] and out["lock"]==l["_lockSha"] and out["plan"]==l["_planSha"] and re.fullmatch("[1-9][0-9]*",out["artifactid"]) and all(re.fullmatch("[0-9a-f]{64}",out[k]) for k in ("receipt","site","nonce")),"wrong exact same-attempt producer outputs")
    return out
def verify_artifact_metadata(out):
    import urllib.request
    url="https://api.github.com/repos/"+guard.REPO+"/actions/artifacts/"+out["artifactid"]
    req=urllib.request.Request(url,headers={"User-Agent":"c-foundry-native-exact-qualification","Accept":"application/vnd.github+json"})
    with urllib.request.urlopen(req,timeout=30) as response:
        need(response.status==200 and response.geturl()==url,"wrong actual site artifact metadata endpoint")
        raw=response.read(1024*1024+1)
    need(len(raw)<=1024*1024,"actual artifact metadata exceeds bound")
    r=json.loads(raw);w=r["workflow_run"]
    need(str(r["id"])==out["artifactid"] and r["name"]==out["artifact"] and r["expired"] is False and str(w["id"])==execution()["run"] and w["head_sha"]==os.environ["GITHUB_SHA"] and r["size_in_bytes"]>0,"actual shared site artifact ID/run/source/name mismatch")

def verify_build(data,l,out,source_identity):
    rec=read(data/"build.json")
    need(set(rec)=={"schema","run","attempt","source","target","artifact","nonce","site","lockSha256","planSha256","sourceOnlySha256","releaseSha256","tarSha256","tarBytes"} and rec["schema"]==1 and all(rec[k]==v for k,v in execution().items()) and rec["target"]==l["target"] and rec["source"]==source_identity and rec["lockSha256"]==l["_lockSha"] and rec["planSha256"]==l["_planSha"],"wrong exact producer source/run")
    need(digest(data/"build.json")==out["receipt"] and all(rec[k]==out[k] for k in ("artifact","site","nonce")) and type(rec["tarBytes"]) is int and rec["tarBytes"]>0 and re.fullmatch("[0-9a-f]{64}",rec["tarSha256"]),"wrong immutable producer receipt")
    need(digest(data/"source-only-release.json")==rec["sourceOnlySha256"] and digest(data/"full-release.json")==rec["releaseSha256"],"wrong exact producer release receipts")
    full_receipt(data/"full-release.json",data/"source-only-release.json",l,data/"release-evidence")
    return rec
def restore(source,l,transfer,raw,out,initial):
    rec=verify_build(transfer,l,out,initial);tar=transfer/"site.tar"
    need(tar.is_file() and not tar.is_symlink() and tar.stat().st_size==rec["tarBytes"] and digest(tar)==rec["tarSha256"],"wrong exact current shared site tar")
    part=helper(source);site=source/".build/site";part.unpack_site(tar,site)
    need(part.fingerprint(site,l["target"]["sha"])==rec["site"] and digest(site/"release.json")==rec["releaseSha256"],"restored current full site differs")
    for f in ("build.json","source-only-release.json","full-release.json"):shutil.copyfile(transfer/f,raw/f)
    shutil.copytree(transfer/"release-evidence",raw/"release-evidence")
    verify_site_assets(site,read(raw/"full-release.json"))
    return rec
def suite_for(l,family):
    entries=[s for group in l["groups"].values() for s in group if s["key"]==family]
    need(len(entries)==1,"wrong exact suite")
    return entries[0]
def lane_plan(l,role):
    need(role in LANES,"unknown exact actual role")
    if role in DEFAULTS:
        _,i,m,v=role.split("-");return [("default",ROUTES[int(i)-1],m=="offline",v=="expiry")]
    if role in BASE_FAMILIES:return [("pair",role,m=="offline",False) for m in MODES]
    f,m=role.split("-");return [("pair",f,m=="offline",False)]
def suite_name(mode,which,offline,expiry):
    return "guest-"+which+("-offline" if offline else "-online")+("-expiry" if expiry else "-cancel" if mode=="default" else "")
def command_for(l,mode,which,offline,expiry):
    if mode=="default":args=["node","tests/native-companion-guest.cjs","--route="+which]
    else:
        s=suite_for(l,which);args=["node",s["script"],*s["args"]]
    if offline:args.append("--offline")
    if expiry:args.append("--expiry")
    return args
def replay(source,data,scope):
    with tempfile.TemporaryDirectory() as t:
        f=Path(t)/"raw.json";f.write_bytes(canonical(data))
        raw=subprocess.check_output(["node",str(ROOT/"replay.cjs"),str(f),json.dumps(scope)],cwd=source,env=fresh_env(source),timeout=180)
    return json.loads(raw)
def command_receipt(raw,name,argv):
    r=read(raw/(name+"-command.json"));p=raw/(name+".log")
    need(set(r)=={"argv","exit","elapsedMs","bytes","sha256"} and r["argv"]==list(map(str,argv)) and type(r["exit"]) is int and r["exit"]==0 and type(r["elapsedMs"]) is int and r["elapsedMs"]>=0 and r["bytes"]==p.stat().st_size and digest(p)==r["sha256"] and r["bytes"]>0,"wrong actual command/exit/raw receipt")
def verify_lane(source,l,role,raw,seen_first,seen_runs,seen_ids):
    reports=[]
    for mode,which,offline,expiry in lane_plan(l,role):
        name=suite_name(mode,which,offline,expiry);command_receipt(raw,name,command_for(l,mode,which,offline,expiry))
        if mode=="pair":
            result=oracle.check_cards(l,raw,name,suite_for(l,which),offline,seen_first,seen_runs,lambda d,s:replay(source,d,s))
            ids=result["ids"]
        else:
            result=oracle.check_default(raw/(name+".log"),which,offline,expiry,lambda d,s:replay(source,d,s))
            need(result["first"] not in seen_first,"duplicate first actual default ownership");seen_first.add(result["first"]);ids=result["ids"]
        for nonce in ids:
            need(nonce not in seen_ids,"duplicate actual full request ID across independent lanes");seen_ids.add(nonce)
        reports.append({"mode":mode,"which":which,"offline":offline,"expiry":expiry,"result":result})
    return reports
def raw_hashes(raw,exclude=None):
    need(raw.is_dir() and not raw.is_symlink() and not any(p.is_symlink() for p in raw.parents),"linked evidence root")
    items={};total=0
    for p in sorted(raw.rglob("*")):
        need(not p.is_symlink(),"linked evidence member")
        if p.is_dir():continue
        need(p.is_file(),"nonregular actual evidence member")
        n=str(guard.safe_relative(p.relative_to(raw).as_posix()))
        if n==exclude:continue
        total+=p.stat().st_size;need(p.stat().st_size<=MAX_LOG and total<=MAX_EVIDENCE and len(items)<256,"actual evidence bound exceeded")
        items[n]={"bytes":p.stat().st_size,"sha256":digest(p)}
    return items
def lane(source,l,role,transfer,raw):
    initial=checked(source,l);out=builder_outputs(l);raw.mkdir();rec=restore(source,l,transfer,raw,out,initial)
    for mode,which,offline,expiry in lane_plan(l,role):
        logged(source,raw,suite_name(mode,which,offline,expiry),command_for(l,mode,which,offline,expiry))
    actual=verify_lane(source,l,role,raw,set(),set(),set())
    need(helper(source).fingerprint(source/".build/site",l["target"]["sha"])==rec["site"] and checked(source,l)==initial,"actual lane mutated site/source")
    put(raw/"role-receipt.json",{"schema":1,**execution(),"role":role,"source":initial,"producer":out,"siteBefore":rec["site"],"siteAfter":helper(source).fingerprint(source/".build/site",l["target"]["sha"]),"coverage":actual,"files":raw_hashes(raw)})

def host_plan(raw):
    # Original independent host checks + current exact standalone archive,
    # companion/receipt controls and source-only browser presentation.
    plan=[
      ("host-native",["python3","tests/native-example-worker.py"]),
      ("controlled-exchange",["node","tests/native-exchange.cjs"]),
      ("host-rollout-summary",["node","tests/native-rollout-summary.cjs"]),
      ("host-ne2-summary",["node","tests/native-ne2-summary.cjs",str(raw/"ne2-host.json")]),
      ("host-advanced",["node","tests/native-advanced-host.cjs",str(raw/"advanced-host.json")]),
      ("host-companion",["python3","tests/native-companion-worker.py"]),
      ("controlled-companion-runtime",["node","tests/native-companion-runtime-fixtures.cjs"]),
      ("actual-host-transcript",["node","tests/native-guest-transcript-test.cjs"]),
      ("exact-standalone-enrollment",["node","tests/native-standalone-coverage.cjs"]),
      ("exact-runtime-audit",["node","tests/native-runtime-audit.cjs"]),
      ("host-manifest-extension",["python3","-c",'import runpy; runpy.run_path("tests/native-ne6-host.py")["audit"](); runpy.run_path("tests/native-ne7-host.py")["audit"](); print(\'PASS exact current NE6 and NE7 host audits: original312 plus eight library recipes; stale and coherently altered manifest controls rejected\')']),
      ("archive-gcc",["python3","tests/native-ne7-archive.py","--compiler","gcc","--output",str(raw/"archive-gcc.json")]),
      ("archive-clang",["python3","tests/native-ne7-archive.py","--compiler","clang","--output",str(raw/"archive-clang.json")])]
    for name,script in (("source-browser-pilot","tests/native-lesson-browser.cjs"),("source-browser-rollout","tests/native-rollout-browser.cjs"),
                       ("source-browser-ne2","tests/native-ne2-browser.cjs"),("source-browser-advanced","tests/native-advanced-browser.cjs")):
        plan.append((name,["node",script]))
    plan.extend([("source-presentation-ne2",["node","tests/native-ne2-presentation-browser.cjs",str(raw/"ne2-host.json")]),
                 ("source-presentation-advanced",["node","tests/native-advanced-presentation-browser.cjs",str(raw/"advanced-host.json")])])
    return plan

def check_host_raw(l,raw,source):
    expected={(x["example"],x["variant"]):x for x in l["host_variants"]};seen=set();ids=set()
    measured=read(raw/"advanced-host.json")
    need(isinstance(measured,list) and len(measured)==129,"wrong actual host variant count")
    def complete(c):
        return isinstance(c,dict) and all(c.get(k) is False for k in ("timedOut","cancelled","stdoutTruncated","stderrTruncated")) and type(c.get("exit")) is int and isinstance(c.get("stdout"),str) and isinstance(c.get("stderr"),str)
    for row in measured:
        key=(row["example"],row["variant"]);need(key in expected and key not in seen,"unexpected/duplicate exact host variant")
        seen.add(key);want=expected[key];r=row["result"]
        need(sha(row["source"].encode())==want["sourceSha256"] and row["package"]==want["package"] and row["mode"]==want["mode"],"wrong exact current host source/variant")
        nonce=r["id"];need(re.fullmatch("[0-9a-f]{32}",nonce) and nonce not in ids,"wrong duplicate host request ID");ids.add(nonce)
        selected={"file":want["file"],"sourcePath":"native/examples/"+want["example"]+"/"+want["file"],"submittedSourceSha256":None if want["mode"]=="starter" else want["sourceSha256"],"executedSourceSha256":want["sourceSha256"]}
        need(r["example"]==want["example"] and r["mode"]==want["mode"] and r["compilerName"]=="gcc" and all(r[k]==v for k,v in selected.items()) and r["sourceFiles"]==[selected] and complete(r["build"]),"wrong actual host capture identity")
        if want["build"]:
            need(r["status"]=="ran" and r["build"]["exit"]==0 and complete(r["run"]) and r["run"]["exit"]==want["exit"] and r["run"]["stdout"]==want["stdout"] and r["run"]["stderr"]=="","actual host positive/wrong variant disagrees")
        else:need(r["status"]=="build-failed" and r["build"]["exit"]!=0 and "run" not in r,"actual host negative did not fail")
    need(seen==set(expected),"actual host variant union incomplete")
    ne2=read(raw/"ne2-host.json");need(set(ne2["runs"])=={x["id"] for x in suite_for(l,"ne2")["routes"]} and isinstance(ne2["checker"],dict),"wrong actual NE2 host inventory")
    modules=("table","query","persistence","pager","index","planner","recovery","app","column","analytics","operators","transaction","coordinator","versions","journal","service")
    project=source/"native/projects/tinydb";expected_files={}
    for path in sorted(project.rglob("*")):
        if path.is_file():expected_files[path.relative_to(source).as_posix()]=digest(path)
    for name in ("Makefile","tools/project.py","tools/project_profile.py"):
        expected_files[name]=digest(source/name)
    expected_files["fixture-note.txt"]=sha(b"Distinct host-only restore fixture; all sixteen edited modules.\n")
    for i,name in enumerate(modules,1):
        ref="column-portable" if name=="column" else name
        raw_source=(project/".reference"/(ref+".c")).read_bytes()
        edited=(f"/* Disposable backup/restore fixture; checkpoint {i}, not actual learner work. */\n").encode()+raw_source
        expected_files["native/projects/tinydb/"+name+".c"]=sha(edited)
    expected_projects=["tinydb",*("tinydb-"+n for n in modules[1:-1]),"tinydb-journal-owner","tinydb-service"]
    expected_headers={k:v for k,v in expected_files.items() if k.startswith("native/projects/tinydb/") and k.endswith(".h")}
    profiles={}
    for cc in ("gcc","clang"):
        a=read(raw/("archive-"+cc+".json"));files=a["restoredFileSha256"]
        need(a["scope"].startswith("actual accepted whole-work tar host fixture only;") and len(a["profiles"])==len(a["checks"])==17 and files==expected_files and re.fullmatch("[0-9a-f]{64}",a["archiveSha256"]),"wrong actual whole-work host archive inventory")
        need(complete(a["save"]) and a["save"]["exit"]==0 and complete(a["restore"]) and a["restore"]["exit"]==0,"wrong actual host save/restore")
        projects=[]
        for r,c in zip(a["profiles"],a["checks"]):
            need(complete(c) and c["exit"]==0 and r["reference"] is False and r["compile_exit"]==r["test_exit"]==0 and "object_reuse" not in r and all(files[k]==v and "/.reference/" not in k for k,v in r["input_sha256"].items()) and r["project_header_sha256"]==expected_headers and len(r["compiler"])==1 and Path(r["compiler"][0]).name==cc,"wrong actual fresh host restored source/profile")
            projects.append(r["project"])
        need(projects==expected_projects,"wrong actual host restore targets")
        profiles[cc]=projects
    need(profiles["gcc"]==profiles["clang"],"cross-compiler actual archive scope differs")
    return {"actualHostVariants":129,"ne2Routes":9,"archiveFreshProfiles":34}

def verify_host_logs(l,raw,source):
    # Actual source-pinned host controls, never represented as guest evidence.
    markers={
      "host-manifest-extension":['PASS exact current NE6 and NE7 host audits: original312 plus eight library recipes; stale and coherently altered manifest controls rejected'],
      "archive-gcc":['PASS actual accepted whole-work tar backup/restore, identical full sixteen-module host fixture, all ordinary project targets and unchanged shipped sources'],
      "archive-clang":['PASS actual accepted whole-work tar backup/restore, identical full sixteen-module host fixture, all ordinary project targets and unchanged shipped sources'],
      "host-native":["PASS real host-native pilot compiler/output/exit and request isolation","PASS bounded continuous stdout/stderr drain and actual process-group timeout/cancel/exit cleanup","PASS exactly four fixed manifest capacities, 28 wrong manifest/file/compiler controls, actual compile failure, timeout/cancel not run, copied manifest mismatch rejected"],
      "controlled-exchange":["PASS exact four heavy GCC mode result windows (900/420s), ordinary240s, unchanged30s wrong ownership, single cancel/no retry","PASS 28 independent wrong/stale/malformed/late/cancelled/timeout stage receipt shape controls; no guest output simulated","PASS 25 independent serial chronology/positive-duration/expected metadata/raw ownership negatives; coherent overlapping stages rejected","PASS parent-owned companion acceptance/cancel races: awaited result, failed cancel, awaited decision, missing/observe-only decision, late/lost ACK; controlled packets only"],
      "actual-host-transcript":["PASS actual host terminal PTY echoed command, non-echoable framed 24 real SHA-256 rows, exact digest/path order","PASS 28 independent partial echo/missing/duplicate/reordered/malformed/mismatched checksum/raw frame controls and actual final-short/capacity PTY framing; no guest success simulated"],
      "host-companion":["PASS controlled exact NE7-online adjacent route/width companion inventory, old width-major/missing/duplicate/reordered refused; no guest claim","PASS independent cold split480/shadow360/warm360 aggregate and exact bounded operation controls, coherent outer/ACK retained (unit only)","PASS controlled actual cold split480/warm360/private840/current390, unchanged per-command/session/entry clamp and cancellation (no compiler/guest claim)","PASS actual first arbitrary current original GCC once; no starter prerequisite/lazy helper/cache",*("PASS actual cold exact original shadow and warm edited + warm starter fresh GCC "+r for r in ROUTES),"PASS exact four current route README pins reject stale ordinals; actual warm fallback revokes only changed route, exact restore requalifies cold","PASS actual ordinary selected compiler diagnostic preserves verified companions after ack; repaired fresh selected/link/program","PASS actual lost ack and late abandon revoke; next arbitrary current original once","PASS actual late cancel beats ack; wrong unowned cancellation cannot revoke another valid route","PASS actual accepted late abandon and cancellation marker arriving during real report publication revoke","PASS actual same-inode owned host worker request and acknowledged warm result","PASS expiry and actual changed immutable header fall back once, unrelated route admission retained","PASS actual warm private program cancellation revokes, no original retry/no mutable workspace changes","PASS live session expires and removes private state; no cross-session hits","PASS scoped actual host integration; actual Browser Linux guest/default qualification HOLD","PASS actual host worker receipt oracle 12 qualified acquisitions/reuses and 23 independent malformed/identity/expiry/serial-stage/ack/duplicate controls; no guest claim","PASS raw replay actual host compiler/ACK lines + actual host PTY frames + 42 separate controlled ownership/frame/source/card/offline negatives; browser packet fixture controlled only, no actual guest assertion","PASS explicit host-only replay separation and exact guest driver path/version/target/SHA negative controls; no current guest asserted","PASS 13 controlled default cancel/expiry tail negatives, actual host accepted clocks and harmless empty PTY frame; no actual guest cancellation/expiry asserted by this control","PASS actual first original GCC strict raw receipt + mixed companion sequence and five metadata/identity/raw negatives; host only","PASS actual loopback origin socket denial and controlled lifecycle-vs-runtime/metadata negatives; no actual browser offline claim","PASS controlled delayed actual-state predicate ordering before/after reload and never-offline refusal; no actual browser claim","PASS exact same-target post-reload CDP command order, metadata negatives and actual-state failure capture controls; no actual browser claim"]}
    for name,expected in markers.items():
        lines=(raw/(name+".log")).read_text().splitlines()
        need(all(lines.count(x)==1 for x in expected),"missing exact current host/control marker "+name)
    manifest=read(source/"native/examples/tests.json");variants={(x["example"],x["mode"]):x for x in l["host_variants"] if x["variant"] in ("starter","edited")}
    lines=(raw/"host-native.log").read_text().splitlines();prefix="HOST_NATIVE_BUILD_CAPACITY_RECEIPT "
    records=[json.loads(x[len(prefix):]) for x in lines if x.startswith(prefix)]
    expected=[(r,m) for r in ROUTES for m in ("starter","current")];seen=set()
    need(len(records)==len(expected)==8,"actual host full original capacity record count differs")
    js=lambda x:json.dumps(x,separators=(",",":"),ensure_ascii=False).encode()
    for (route,mode),r in zip(expected,records):
        test=manifest[route][0];flags=["-std=c17","-Wall","-Wextra","-Wpedantic","-Werror","-O1","-g",*test.get("flags",[])]
        command=["gcc",*(f for f in flags if not f.startswith("-l")),*("native/examples/"+x for x in test["sources"]),*(f for f in flags if f.startswith("-l")),"-o","example"]
        nonce=r["id"];need(re.fullmatch("[0-9a-f]{32}",nonce) and nonce not in seen,"wrong host capacity nonce");seen.add(nonce)
        want={"id":nonce,"example":route,"file":"main.c","mode":mode,"compiler":"gcc","sourceSha256":variants[(route,mode)]["sourceSha256"],"manifestSha256":sha(js(dict(sorted(test.items())))),"commandSha256":sha(js(command)),"translationUnits":17,"budgetSeconds":r["budgetSeconds"]}
        need(type(r["budgetSeconds"]) is int and 0<r["budgetSeconds"]<=360,"wrong finite host original capacity")
        def stamp(t):
            need(set(t)=={"monotonicNs","wallNs"} and all(re.fullmatch("[0-9]{1,24}",v) for v in t.values()),"wrong actual host stage timestamp");return int(t["monotonicNs"])
        start=stamp(r["started"]);end=stamp(r["finished"])
        need(r=={**want,"started":r["started"],"finished":r["finished"],"elapsedNs":r["elapsedNs"],"exit":0,"timedOut":False,"cancelled":False} and re.fullmatch("[0-9]{1,24}",r["elapsedNs"]) and 0<end-start==int(r["elapsedNs"])<=(r["budgetSeconds"]+2)*10**9,"wrong actual host original capacity receipt")
    return True

def preflight(source,l,raw):
    initial=checked(source,l);raw.mkdir()
    site=source/".build/site";fp=preview(source,l,site,raw,"source-only-build")
    shutil.copyfile(site/"release.json",raw/"source-only-release.json")
    for name,argv in host_plan(raw):logged(source,raw,name,argv)
    coverage=check_host_raw(l,raw,source);verify_host_logs(l,raw,source)
    need(helper(source).fingerprint(site,l["target"]["sha"])==fp and checked(source,l)==initial,"host preflight changed source/site")
    put(raw/"preflight-receipt.json",{"schema":1,**execution(),"source":initial,"site":fp,"coverage":coverage,"files":raw_hashes(raw)})

def actual_files_for_lane(l,role,raw):
    return {"build.json","source-only-release.json","full-release.json",*("release-evidence/"+n for n in release_evidence_names(read(raw/"source-only-release.json"))),*(suite_name(m,w,o,e)+suffix for m,w,o,e in lane_plan(l,role) for suffix in (".log","-command.json"))}

def verify_role_receipt(source,l,role,raw,out,initial,seen_first,seen_runs,seen_ids):
    r=read(raw/"role-receipt.json")
    need(set(r)=={"schema","run","attempt","role","source","producer","siteBefore","siteAfter","coverage","files"} and r["schema"]==1 and all(r[k]==v for k,v in execution().items()) and r["role"]==role and r["source"]==initial and r["producer"]==out and r["siteBefore"]==r["siteAfter"]==out["site"],"wrong exact actual lane provenance")
    files=raw_hashes(raw,"role-receipt.json")
    need(set(files)==actual_files_for_lane(l,role,raw) and r["files"]==files,"missing/extra/changed actual lane raw evidence")
    verify_build(raw,l,out,initial)
    recomputed=verify_lane(source,l,role,raw,seen_first,seen_runs,seen_ids)
    need(recomputed==r["coverage"],"actual lane claimed coverage differs from independent replay")
    return recomputed

def union(source,l,root,output):
    initial=checked(source,l);out=builder_outputs(l);verify_artifact_metadata(out)
    need(os.environ["BUILDER_RESULT"]==os.environ["PREFLIGHT_RESULT"]==os.environ["MATRIX_RESULT"]=="success","actual producer/preflight/guest matrix not all successful")
    expected={artifact("evidence",role) for role in LANES}|{artifact("evidence","builder"),artifact("evidence","preflight")}
    need(root.is_dir() and not root.is_symlink() and {p.name for p in root.iterdir()}==expected,"missing/extra actual current artifact lanes")
    builder=root/artifact("evidence","builder");rec=verify_build(builder,l,out,initial)
    want_builder={"build.json","source-only-release.json","full-release.json",*("release-evidence/"+n for n in release_evidence_names(read(builder/"source-only-release.json"))),*(n+s for n in ("source-bundle","optional-source-export","source-only-build","build-full") for s in (".log","-command.json"))}
    need(set(raw_hashes(builder))==want_builder,"wrong actual builder evidence inventory")
    for name in ("source-bundle","optional-source-export","source-only-build","build-full"):
        need((builder/(name+".log")).is_file() and (builder/(name+"-command.json")).is_file(),"missing actual build command evidence")
        r=read(builder/(name+"-command.json"));need(r["exit"]==0 and digest(builder/(name+".log"))==r["sha256"],"bad actual builder log receipt")
    for name,argv in (("source-bundle",["python3","tools/build_browser_linux.py","--check"]),("optional-source-export",["python3","optional/tinydb-gpu/build_export.py","--check"]),("build-full",["npm","run","build"])):
        command_receipt(builder,name,argv)
    preview_command_receipt(builder,l,"builder")
    bundle=l["core_bundle"];needle="PASS browser Linux bundle: "+str(bundle["files"])+" files, "+str(bundle["bytes"])+" bytes, reproducible and source-only"
    need((builder/"source-bundle.log").read_text().splitlines().count(needle)==1,"wrong exact actual canonical source bundle build receipt")
    full=full_receipt(builder/"full-release.json",builder/"source-only-release.json",l,builder/"release-evidence")
    count=[re.fullmatch(r"Built C Foundry: ([0-9]+) verified files, ([0-9]+\.[0-9]) MB\.",line) for line in (builder/"build-full.log").read_text().splitlines() if line.startswith("Built C Foundry:")]
    need(len(count)==1 and count[0] is not None and int(count[0][1])==len(full["files"]),"wrong actual full-site build raw count")
    p=root/artifact("evidence","preflight");r=read(p/"preflight-receipt.json")
    need(set(r)=={"schema","run","attempt","source","site","coverage","files"} and r["schema"]==1 and all(r[k]==v for k,v in execution().items()) and r["source"]==initial and r["site"]==l["source_only"]["siteFingerprint"],"wrong actual preflight source/site")
    want_preflight={"source-only-release.json","source-only-build.log","source-only-build-command.json","ne2-host.json","advanced-host.json","archive-gcc.json","archive-clang.json",*(n+s for n,_ in host_plan(p) for s in (".log","-command.json"))}
    need(set(r["files"])==want_preflight and r["files"]==raw_hashes(p,"preflight-receipt.json") and source_receipt(p/"source-only-release.json",l)==source_receipt(builder/"source-only-release.json",l),"actual preflight evidence/receipt changed")
    # Job paths are stable runner temp names but not shared filesystem paths.
    # Compare exact argv basenames for independently locked output destinations;
    # absolute current runner-temp prefix is transport, not arbitrary command.
    for name,argv in host_plan(p):
        actual=read(p/(name+"-command.json"))["argv"]
        expected_args=[]
        for arg in argv:
            if arg.startswith(str(p)+"/"):
                expected_args.append("$RAW/"+Path(arg).name)
            else:expected_args.append(arg)
        normalized=[("$RAW/"+Path(arg).name) if arg.startswith("/") and Path(arg).parent.name=="native-exact-evidence" else arg for arg in actual]
        need(normalized==expected_args,"wrong exact host preflight command argument")
        command_receipt(p,name,actual)
    preview_command_receipt(p,l,"preflight")
    hc=check_host_raw(l,p,source);verify_host_logs(l,p,source);need(hc==r["coverage"],"actual host coverage differs")
    first=set();runs=set();ids=set();pairs=set();default_first=set();default_ids=set();default_roles=set();mutable_rows=mutable_batches=default_rows=default_batches=companion=original=stopped=expired=0;report={}
    for role in LANES:
        raw=root/artifact("evidence",role);rows=verify_role_receipt(source,l,role,raw,out,initial,first,runs,ids);report[role]=rows
        for row in rows:
            v=row["result"]
            if row["mode"]=="pair":
                for pair in v["pairs"]:
                    key=(pair["example"],pair["width"],pair["offline"]);need(key not in pairs,"duplicate actual route/width/mode");pairs.add(key)
                mutable_rows+=v["mutableRows"];mutable_batches+=v["mutableBatches"]
            else:
                key=(row["which"],row["offline"],row["expiry"]);need(key not in default_roles,"duplicate actual default role");default_roles.add(key)
                default_first.add(v["first"]);default_ids.update(v["ids"]);default_rows+=v["mutableRows"];default_batches+=v["mutableBatches"]
                companion+=v["companion"];original+=v["original"];stopped+=v["stopped"];expired+=int(v["expiry"])
    target_pairs={(x["id"],w,o) for group in l["groups"].values() for s in group for x in s["routes"] for o in (False,True) for w in ((390,) if o else (390,768))}
    need(len(target_pairs)==189 and pairs==target_pairs and len({x[0] for x in pairs})==63 and len(runs)==312,"all63 exact raw card union incomplete")
    need(default_roles=={(r,o,e) for r in ROUTES for o in (False,True) for e in (False,True)} and len(first)==32 and len(ids)==144 and len(default_ids)==120 and first&ids==default_first and len(default_first)==16,"wrong all63/default unique actual ownership union")
    default_prefix={x[:12] for x in default_ids};need(len(default_prefix)==120 and not default_prefix&runs,"default full ID prefix reused by all63 cards")
    need((mutable_rows,mutable_batches,default_rows,default_batches,companion,original,stopped,expired)==(832,40,1840,80,80,32,8,8),"wrong exact actual mutable/default coverage")
    need(checked(source,l)==initial,"source drifted during actual raw union")
    coverage={"routes":63,"pairs":189,"v4DisplayPrefixes":312,"firstReady":32,"fullRequestIds":144,"advancedMutableRows":832,"advancedMutableBatches":40,"defaultInvocations":16,"defaultCompanion":80,"defaultOriginal":32,"defaultCancelled":8,"defaultExpired":8,"defaultMutableRows":1840,"defaultMutableBatches":80}
    output.mkdir();put(output/"union.json",{"scope":"fresh exact standalone native optional actual raw union; not ordinary required or deployment",**execution(),"target":l["target"],"producer":out,"coverage":coverage,"host":hc,"lanes":report})
    print("PASS actual exact all63 pairs and all four default current routes online/offline cancel/expiry, independent raw union",json.dumps(coverage),flush=True)

def main():
    a=argparse.ArgumentParser(description=__doc__)
    a.add_argument("action",choices=("fetch","build","preflight","lane","union"))
    a.add_argument("--lock",type=Path,required=True);a.add_argument("--lock-sha256",required=True)
    a.add_argument("--source",type=Path,required=True);a.add_argument("--launcher",type=Path,required=True)
    a.add_argument("--transfer",type=Path);a.add_argument("--raw",type=Path);a.add_argument("--role")
    a.add_argument("--artifact-root",type=Path);a.add_argument("--output",type=Path)
    args=a.parse_args()
    l=load_lock(args.lock,args.lock_sha256);guard.check_launcher(args.launcher,l)
    # Only explicit hosted temporary direct checkout and artifacts. No local or
    # inherited generated site or evidence can invoke this execution path.
    temp=Path(os.environ["RUNNER_TEMP"]).resolve(strict=True)
    for p in (args.source,args.transfer,args.raw,args.artifact_root,args.output):
        if p is not None:need(p.is_absolute() and p.parent.resolve(strict=True)==temp,"requires separate runner-temp scoped path")
    if args.action=="fetch":
        result=guard.fetch_source(args.launcher,args.source,l);print("PASS exact direct current ordinary source",json.dumps(result),flush=True)
    elif args.action=="build":build(args.source,l,args.transfer,args.raw)
    elif args.action=="preflight":preflight(args.source,l,args.raw)
    elif args.action=="lane":lane(args.source,l,args.role,args.transfer,args.raw)
    else:union(args.source,l,args.artifact_root,args.output)
if __name__=="__main__":main()
