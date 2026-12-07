#!/usr/bin/env python3
"""Independently verify actual external vector simulator evidence; no simulated outputs."""
import argparse,errno,hashlib,json,os,re,shlex
from pathlib import Path

BASE="sha256:1ae7da75d01d7b1317621c7a8f8b0f507a6e26182232f0ebfc38beb45ed3362d"
REV="c3eeb6d19016960ab66789efdd8a3200cc30222a"
MAX32=(1<<32)-1

def need(condition,message):
    if not condition: raise RuntimeError(message)
def sha(data):return hashlib.sha256(data).hexdigest()
def text(root,name):
    p=root/name
    need(p.is_file() and not p.is_symlink() and p.stat().st_size<=64*1024**2,"Missing/oversize evidence: "+name)
    return p.read_text(encoding="utf-8",errors="strict")
def commands(log):return [shlex.split(line[2:]) for line in log.splitlines() if line.startswith("+ ")]

def oracle_rows(count,seed,kind):
    """Independent exact expected source-variant oracle; no device substitution."""
    rows=[]
    for i in range(count):
        a,b=(MAX32,2) if i==1 else ((seed+i)&MAX32,(2*i+1)&MAX32)
        add=(a+b)&MAX32
        actual=(a-b)&MAX32 if kind=="wrong-arithmetic" else 0 if kind=="wrong-tail" and i==count-1 else add
        rows.append((i,a,b,actual,add))
    return rows

COMPILE_ARGV=["timeout","-k","10s","180s","nvcc","-std=c++17","-O2","--cudart","shared","-gencode","arch=compute_70,code=compute_70","/vector/cuda-vector.cu","-o","./vector-add"]
MARKERS={
 "correct":"All CUDA readback values match independent CPU addition.",
 "mismatch":"Mismatch.",
 "zero":"Zero elements: no device allocation or launch.",
 "invalid":"count must be 0..257"}
VECTOR_KERNEL="_Z10vector_addPKjS0_Pjj"
SENTINEL="c-foundry vector: writable evidence only\n"

def functional_counts(log):
    events=[]
    for line in log.splitlines():
        apparent=line.lstrip()
        if apparent.startswith("GPGPU-Sim PTX: cudaLaunch"):
            need(line==apparent and re.fullmatch(r"GPGPU-Sim PTX: cudaLaunch for 0x[^ ]+ \(mode=functional simulation\) on stream [0-9]+",line),"Nonfunctional/unrecognized launch")
            events.append("launch")
        elif apparent.startswith("GPGPU-Sim: Performing Functional Simulation"):
            need(line==apparent and re.fullmatch(r"GPGPU-Sim: Performing Functional Simulation, executing kernel (?:"+VECTOR_KERNEL+r"|vector_add)[.]{3}",line),"Wrong exact named kernel execution")
            events.append("execute")
        elif apparent.startswith("GPGPU-Sim: Done functional simulation"):
            need(line==apparent and re.fullmatch(r"GPGPU-Sim: Done functional simulation \([0-9]+ instructions simulated\)[.]",line),"Unrecognized functional completion")
            events.append("complete")
    need(events==["launch","execute","complete"]*(len(events)//3),"Wrong functional event order")
    return (events.count("launch"),events.count("execute"),events.count("complete"))

def exact_commands(compile_log,run_log,count):
    need(commands(compile_log)==[COMPILE_ARGV],"Wrong exact actual nvcc source/flags/argv")
    need(commands(run_log)==[["env","PTX_SIM_MODE_FUNC=1","timeout","-k","10s","180s","./vector-add",str(count)]],"Wrong exact actual runtime argv")

def parse_results(log,count,expected_status):
    parsed=[]; dispositions=[]; row_indices=[]; completions=[]
    for index,line in enumerate(log.splitlines()):
        if re.fullmatch(r"GPGPU-Sim: Done functional simulation \([0-9]+ instructions simulated\)[.]",line):completions.append(index)
        # All row-family records must be completely recognized, not silently
        # ignored because a contradictory/malformed suffix was added.
        if re.match(r"^\s*[0-9]+\s*:",line) or (" -> " in line and "(expected" in line):
            match=re.fullmatch(r"([0-9]+): ([0-9]+) \+ ([0-9]+) -> ([0-9]+) \(expected ([0-9]+)\)",line)
            need(match,"Malformed vector-family output row")
            parsed.append(tuple(int(v) for v in match.groups()));row_indices.append(index)
        for kind,marker in MARKERS.items():
            if marker in line:
                need(line==marker,"Malformed disposition marker")
                dispositions.append((index,kind))
    wanted="invalid" if count<0 or count>257 else "zero" if count==0 else "correct" if expected_status==0 else "mismatch"
    need(len(dispositions)==1 and dispositions[0][1]==wanted,"Missing/duplicate/contradictory disposition marker")
    need(len(parsed)==(count if 0<count<=257 else 0),"Wrong exact vector row count")
    need(not row_indices or dispositions[0][0]>row_indices[-1],"Disposition preceded actual output rows")
    need(not completions or (row_indices and row_indices[0]>completions[-1]),"Actual vector readback preceded functional completion")
    return parsed

def mount_unescape(field):
    need(not re.search(r"\\(?!040|011|012|134)",field),"Malformed mountinfo escape")
    return re.sub(r"\\(040|011|012|134)",lambda m:{"040":" ","011":"\t","012":"\n","134":"\\"}[m.group(1)],field)

def parse_mountinfo(raw):
    rows=[];ids=set()
    for line in raw.splitlines():
        a,separator,b=line.partition(" - ");a=a.split();b=b.split()
        need(separator==" - " and len(a)>=6 and len(b)==3 and a[0].isdigit() and a[1].isdigit() and a[0] not in ids and re.fullmatch(r"[0-9]+:[0-9]+",a[2]),"Malformed mountinfo record")
        ids.add(a[0]);rows.append(dict(id=a[0],device=a[2],root=mount_unescape(a[3]),path=mount_unescape(a[4]),options=a[5].split(","),optional=a[6:]))
    need(rows,"Missing actual mountinfo")
    return rows

def verify_mounts(root,count,lock,image):
    host=json.loads(text(root,"host-docker-command.json"));obs=json.loads(text(root,"container-mapping.json"));after=json.loads(text(root,"host-mapping-after.json"))
    uid,gid,name=host["uid"],host["gid"],host["name"]
    need(type(uid) is int and uid>0 and type(gid) is int and gid>=0 and re.fullmatch(r"cf-vector-[A-Za-z0-9]+",name),"Wrong actual non-root host identity")
    need((obs["uid"],obs["euid"],obs["gid"],obs["egid"])==(uid,uid,gid,gid),"Wrong actual non-root container identity")
    h=host["host"];c=obs["container"];need(set(h)==set(c)=={"source","runner","evidence"},"Wrong exact mount set")
    source=Path(h["source"]["path"]);runner=Path(h["runner"]["path"]);evidence=Path(h["evidence"]["path"]);work=source.parent
    need(all(x.is_absolute() and ".." not in x.parts for x in (source,runner,evidence)) and source.name=="source" and runner==work/"in-container-vector.sh" and evidence!=work and not evidence.is_relative_to(work) and not work.is_relative_to(evidence),"Wrong isolated host mapping paths")
    expected=["timeout","-k","10s","1200s","docker","run","--rm","--pull=never","--platform","linux/amd64","--network","none","--cidfile",str(work/"container.id"),"--name",name,"--cpus","2","--memory","6g","--memory-swap","6g","--pids-limit","512","--cap-drop","ALL","--security-opt","no-new-privileges","--user",f"{uid}:{gid}","--env","HOME=/tmp","--env","NVIDIA_VISIBLE_DEVICES=void","--env","LC_ALL=C","--mount",f"type=bind,src={source},dst=/vector,readonly","--mount",f"type=bind,src={runner},dst=/run-vector.sh,readonly","--mount",f"type=bind,src={evidence},dst=/evidence","--entrypoint","bash",image,"/run-vector.sh",str(count)]
    need(host["argv"]==expected,"Wrong actual exact Docker containment argv")
    raw=text(root,"mountinfo.txt");need(len(raw.encode())<=1024*1024,"Actual mountinfo exceeds bound");rows=parse_mountinfo(raw);dest={"source":"/vector","runner":"/run-vector.sh","evidence":"/evidence"}
    for key,path in dest.items():
        hp,cp=h[key],c[key];ro=key!="evidence"
        need(cp["path"]==path and cp["readonly"] is ro and (cp["device"],cp["inode"],cp["mode"],cp["owner"])==(hp["device"],hp["inode"],hp["mode"],uid) and hp["owner"]==uid,"Wrong actual bind source identity/mode/owner")
        need((key=="source" and hp["mode"]==0o700) or (key=="runner" and hp["mode"]==0o600) or (key=="evidence" and hp["mode"]&0o200),"Backing owner write permission missing; EROFS must be mount-level")
        matches=[r for r in rows if r["path"]==path]
        need(len(matches)==1,"Missing/nonunique actual exact mountpoint")
        row=matches[0];need(type(hp["device"]) is int and hp["device"]>=0 and type(hp["inode"]) is int and hp["inode"]>0 and row["device"]==f'{os.major(hp["device"])}:{os.minor(hp["device"])}',"Wrong actual mountinfo backing device")
        need(("ro" in row["options"]) is ro and ("rw" in row["options"]) is not ro and not any(x.startswith(("shared:","master:","propagate_from:")) or x=="unbindable" for x in row["optional"]),"Wrong actual mountinfo mode/propagation")
        need(not any(r["path"].startswith(path+"/") for r in rows),"Unexpected nested bind mount")
    need(len({(h[k]["device"],h[k]["inode"]) for k in h})==3,"Mount identities not distinct")
    hf,cf=host["source_file"],obs["source_file"]
    need(hf["path"]==str(source/"cuda-vector.cu") and cf["path"]=="/vector/cuda-vector.cu" and cf["readonly"] is True and (hf["device"],hf["inode"])==(cf["device"],cf["inode"]) and hf["mode"]==cf["mode"]==0o600 and hf["owner"]==cf["owner"]==uid,"Wrong captured source file mapping")
    need(obs["probes"]=={"source_create":errno.EROFS,"source_open_write":errno.EROFS,"runner_open_write":errno.EROFS},"Actual read-only write probes did not refuse EROFS")
    digest=lock["files"]["in-container-vector.sh"];sentinel=sha(SENTINEL.encode())
    need(host["runner_sha256"]==obs["runner_sha256"]==after["runner_sha256"]==digest,"Actual bound runner digest differs")
    need(obs["source_entries"]==after["source_entries"]==["cuda-vector.cu"] and obs["sentinel_sha256"]==after["sentinel_sha256"]==sentinel and text(root,"mount-evidence-sentinel.txt")==SENTINEL,"Wrong actual dedicated writable evidence sentinel/source absence")
    need(host["container_absent_before"] is True and after["container_absent_after"] is True and after["name"]==name,"Missing actual named container cleanup proof")

def verify_case(root,case,lock,image):
    root=Path(root); count=case["count"]; seed=case["seed"]; kind=case["kind"]; expected_status=case["status"]
    source=root/"cuda-vector.cu";need(source.is_file() and not source.is_symlink() and source.stat().st_size<=16384,"Missing captured source")
    digest=sha(source.read_bytes());need(digest==case["sha256"],"Wrong actual captured source variant")
    receipt=digest+"  cuda-vector.cu\n"
    need(text(root,"source-before.sha256")==text(root,"source.sha256")==receipt,"Container/source identity mismatch")
    need(text(root,"source-after.txt")=="cuda-vector.cu: OK\n" and text(root,"source-attestation.txt")=="PASS: captured inputs match container inputs and post-run bytes\n","Post-run source attestation mismatch")
    host=text(root,"host-provenance.txt");prov=text(root,"provenance.txt")
    need("local image id from build receipt: "+image in host and "platform: linux/amd64 base="+BASE+" sim="+REV in host and lock["files"]["in-container-vector.sh"]+"  in-container-vector.sh" in host,"Wrong actual pinned image/runner identity")
    need("count argument: "+str(count)+"\n" in host,"Wrong actual count argument")
    need("requested simulator mode: PTX functional (not physical performance)" in prov and "architecture: x86_64" in prov and "simulator revision: "+REV in prov and "V12.8.61" in prov and re.search(r"^cc .* 13[.]3[.]0$",prov,re.M),"Wrong actual compiler/simulator environment")
    verify_mounts(root,count,lock,image)
    compile_log=text(root,"cuda-build.log")
    need(re.search(r"^\s*libcudart[.]so[.]12 => /opt/gpgpu-sim/lib/\S+/libcudart[.]so[.]12 \(",text(root,"ldd.txt"),re.M),"Wrong actual shared CUDA runtime")
    need(text(root,"config.sha256").splitlines()==lock["simulator"]["config_receipt"],"Wrong actual pinned simulator config")
    need(text(root,"program-exit.txt")==text(root,"container-exit.txt")==str(expected_status)+"\n","Wrong actual program/container exit; generic error is not a negative pass")
    log=text(root,"simulator.log");exact_commands(compile_log,log,count)
    launches,execs,done=functional_counts(log)
    expected_launches=1 if 0<count<=257 else 0
    need((launches,execs,done)==(expected_launches,)*3,"Actual named launch/execution/completion count mismatch")
    parsed=parse_results(log,count,expected_status)
    if count<0 or count>257:
        need(expected_status==2 and not parsed and "count must be 0..257" in log.splitlines(),"Invalid count did not reach explicit input refusal")
    elif count==0:
        need(expected_status==0 and not parsed and "Zero elements: no device allocation or launch." in log.splitlines(),"Zero case wrong host-only result")
    else:
        wanted=oracle_rows(count,seed,kind)
        need(parsed==wanted,"Actual readback/input/oracle rows differ from independent vector oracle")
        mismatches=[row[0] for row in parsed if row[3]!=row[4]]
        if kind=="wrong-tail":
            need(expected_status==1 and mismatches==[count-1] and "Mismatch." in log.splitlines(),"Wrong tail did not reach deterministic final-element semantic rejection")
        elif kind=="wrong-arithmetic":
            need(expected_status==1 and len(mismatches)>0 and "Mismatch." in log.splitlines(),"Wrong arithmetic did not reach semantic rejection")
        else:
            need(expected_status==0 and not mismatches and "All CUDA readback values match independent CPU addition." in log.splitlines(),"Correct vector lacked actual independent result")
    return {"case":case["name"],"source_sha256":digest,"status":expected_status,"count":count,"kind":kind,"named_functional_launches":launches,"named_executions":execs,"completions":done,"actual_rows":len(parsed)}

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument("--evidence",required=True,type=Path);ap.add_argument("--image-id-receipt",required=True,type=Path);ap.add_argument("--count",required=True,type=int);ap.add_argument("--seed",required=True,type=int);ap.add_argument("--kind",choices=("add","wrong-arithmetic","wrong-tail"),default="add");ap.add_argument("--source-sha256",required=True);a=ap.parse_args()
    if not re.fullmatch(r"[0-9a-f]{64}",a.source_sha256):raise SystemExit("Require exact captured source SHA")
    lock=json.loads((Path(__file__).parent/"lock.json").read_text()); image=a.image_id_receipt.read_text().strip();need(re.fullmatch(r"sha256:[0-9a-f]{64}",image),"Invalid image receipt")
    status=2 if a.count<0 or a.count>257 else 1 if a.kind!="add" and a.count>0 else 0
    case=dict(name="learner-vector",count=a.count,seed=a.seed,kind=a.kind,status=status,sha256=a.source_sha256)
    print(json.dumps(verify_case(a.evidence,case,lock,image),indent=2))
if __name__=="__main__":main()
