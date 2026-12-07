#!/usr/bin/env python3
"""Independently verify actual external GPU-B algorithm simulator evidence; no simulated outputs."""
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

WIDTH=8;CAP=257
SENTINEL="c-foundry GPU-B: writable evidence only\n"
OPS=("neighbor","group-sums","reduce","local-scan","scan","compact","gather","scatter","transpose","tiled-transpose")
KERNELS={
 "neighbor":"_Z8neighborPKjPjj","reduce":"_Z6reducePKjPjj",
 "scan8":"_Z10scan_localILj8EEvPKjPjS2_j","scan64":"_Z10scan_localILj64EEvPKjPjS2_j",
 "add_offset":"_Z10add_offsetPKjS0_Pjj","mask_even":"_Z9mask_evenPKjPjj","compact":"_Z7compactPKjS0_Pjj",
 "reverse_gather":"_Z14reverse_gatherPKjPjj","reverse_scatter":"_Z15reverse_scatterPKjPjj",
 "transpose":"_Z9transposePKjPjjj","tiled_transpose":"_Z15tiled_transposePKjPjjj"}
COMPILE_ARGV=["timeout","-k","10s","180s","nvcc","-std=c++17","-O2","--cudart","shared","-gencode","arch=compute_70,code=compute_70","/algorithm-source/algorithms.cu","-o","./algorithms"]
EMPTY_MARKER="Host-only empty input: no CUDA calls or launches."

def prefix(values):
    total=0;out=[]
    for v in values:out.append(total);total=(total+v)&MAX32
    return out

def decode_call(argv):
    need(isinstance(argv,list) and argv and len(argv)<=260 and argv[0] in OPS and all(isinstance(x,str) for x in argv),"Unsupported bounded operation")
    op=argv[0];rest=argv[1:];rows=cols=None
    if any(not re.fullmatch(r"[0-9]{1,10}",x) or int(x)>MAX32 for x in rest):return None
    arr=list(map(int,rest))
    if op in ("transpose","tiled-transpose"):
        if len(arr)<2:return None
        rows,cols,*arr=arr
        if rows>CAP or cols>CAP or rows*cols!=len(arr):return None
    if len(arr)>CAP:return None
    return op,arr,rows,cols

def correct_readback(call):
    op,a,rows,cols=call;n=len(a)
    if op=="neighbor":return [0 if i%WIDTH==0 else a[i-1] for i in range(n)]
    if op=="group-sums":return [sum(a[i:i+WIDTH])&MAX32 for i in range(0,n,WIDTH)]
    if op=="reduce":return [sum(a)&MAX32]
    if op=="local-scan":return [x for i in range(0,n,WIDTH) for x in prefix(a[i:i+WIDTH])]
    if op=="scan":return prefix(a)
    if op=="compact":
        selected=[i for i,x in enumerate(a) if x%2==0]
        return [len(selected),*selected,*([MAX32]*(n-len(selected)))]
    if op in ("gather","scatter"):return a[::-1]
    if op in ("transpose","tiled-transpose"):return [a[r*cols+c] for c in range(cols) for r in range(rows)]
    raise RuntimeError("Unsupported operation")

def wrong_readback(call,variant):
    op,a,rows,cols=call
    if variant=="starter":return correct_readback(call)
    if variant=="wrong-scan-offset":
        need(op=="scan","Wrong scan variant target")
        return [x for i in range(0,len(a),WIDTH) for x in prefix(a[i:i+WIDTH])]
    if variant=="wrong-compact-index":
        need(op=="compact","Wrong compaction variant target")
        selected=[len(a)-1-i for i,x in enumerate(a) if x%2==0]
        return [len(selected),*selected,*([MAX32]*(len(a)-len(selected)))]
    raise RuntimeError("Unknown controlled variant")

def kernel_graph(call):
    if call is None:return [],[]
    op,a,rows,cols=call;n=len(a)
    if n==0:return [],[]
    if op=="neighbor":names=["neighbor"];steps=["neighbor"]
    elif op=="group-sums":names=["reduce"];steps=["group-sums"]
    elif op=="reduce":
        passes=0;remaining=n
        while True:
            remaining=(remaining+WIDTH-1)//WIDTH;passes+=1
            if remaining==1:break
        names=["reduce"]*passes;steps=["reduce-pass"]*passes
    elif op=="local-scan":names=["scan8"];steps=["local-scan"]
    elif op=="scan":names=["scan8","scan64","add_offset"];steps=["scan-local","scan-group-totals","add-offset"]
    elif op=="compact":names=["mask_even","scan8","scan64","add_offset","compact"];steps=["mask-even","scan-local","scan-group-totals","add-offset","compact"]
    elif op=="gather":names=["reverse_gather"];steps=["reverse-gather"]
    elif op=="scatter":names=["reverse_scatter"];steps=["reverse-scatter"]
    elif op=="transpose":names=["transpose"];steps=["transpose"]
    elif op=="tiled-transpose":names=["tiled_transpose"];steps=["transpose"]
    else:raise RuntimeError("Unsupported kernel graph")
    return [KERNELS[x] for x in names],steps

def expected_case(argv,variant):
    call=decode_call(argv);kernels,steps=kernel_graph(call)
    if call is None:
        need(variant=="starter","Invalid controls use exact starter source")
        return {"status":2,"correct":None,"expected_readback":None,"semantic_match":None,"kernels":kernels,"steps":steps,"expected_launches":0}
    correct=correct_readback(call);actual=wrong_readback(call,variant);matches=actual==correct
    need(matches==(variant=="starter"),"Controlled semantic negative must differ from independent correct result")
    return {"status":0,"correct":correct,"expected_readback":actual,"semantic_match":matches,"kernels":kernels,"steps":steps,"expected_launches":len(kernels)}

def functional_events(log,expected,expected_steps):
    # One ordered graph: actual launch, named execution, actual completion,
    # then the corresponding source-level synchronized marker, before another
    # launch. Any apparent event family must be canonical even on zero/invalid
    # input; leading spaces cannot hide contradictory actual GPU evidence.
    events=[];synchronized=[]
    for index,line in enumerate(log.splitlines()):
        apparent=line.lstrip()
        if apparent.startswith("GPGPU-Sim PTX: cudaLaunch"):
            need(line==apparent and re.fullmatch(r"GPGPU-Sim PTX: cudaLaunch for 0x[^ ]+ \(mode=functional simulation\) on stream [0-9]+",line),"Noncanonical/nonfunctional launch")
            events.append(("launch",None))
        elif apparent.startswith("GPGPU-Sim: Performing Functional Simulation"):
            m=re.fullmatch(r"GPGPU-Sim: Performing Functional Simulation, executing kernel (_Z[A-Za-z0-9_]+)[.]{3}",line)
            need(line==apparent and m,"Malformed exact named kernel execution")
            events.append(("execute",m.group(1)))
        elif apparent.startswith("GPGPU-Sim: Done functional simulation"):
            need(line==apparent and re.fullmatch(r"GPGPU-Sim: Done functional simulation \([0-9]+ instructions simulated\)[.]",line),"Noncanonical functional completion")
            events.append(("complete",None))
        elif "CUDA completed:" in line:
            m=re.fullmatch(r"CUDA completed: ([a-z-]+)",line)
            need(m,"Malformed actual CUDA synchronized pass marker")
            events.append(("synchronized",m.group(1)));synchronized.append(index)
    need(len(expected)==len(expected_steps),"Wrong exact expected synchronized graph")
    wanted=[event for name,step in zip(expected,expected_steps) for event in (("launch",None),("execute",name),("complete",None),("synchronized",step))]
    need(events==wanted,"Wrong actual ordered launch/named execution/completion/synchronized marker graph")
    return synchronized

def exact_commands(compile_log,run_log,argv):
    need(commands(compile_log)==[COMPILE_ARGV],"Wrong exact actual nvcc source/flags/argv")
    need(commands(run_log)==[["env","PTX_SIM_MODE_FUNC=1","timeout","-k","10s","180s","stdbuf","-oL","-eL","./algorithms",*argv]],"Wrong exact actual runtime argv")

def parse_results(log,case):
    synchronized=functional_events(log,case["kernels"],case["steps"]);rows=[];positions=[];empty=[]
    for index,line in enumerate(log.splitlines()):
        if re.match(r"^\s*\[",line):
            need(re.fullmatch(r"\[(?:[0-9]+(?:,[0-9]+)*)?\]",line),"Malformed numeric-array readback family")
            data=json.loads(line);need(all(type(x) is int and 0<=x<=MAX32 for x in data) and json.dumps(data,separators=(",",":"))==line,"Invalid canonical u32 readback")
            rows.append(data);positions.append(index)
        if EMPTY_MARKER in line:
            need(line==EMPTY_MARKER,"Malformed empty-input marker");empty.append(index)
    if case["status"]==2:
        need(not rows and not empty and not synchronized,"Invalid input unexpectedly produced output or launch")
        return None
    need(len(rows)==1,"Missing/duplicate actual algorithm array")
    call=decode_call(case["argv"]);n=len(call[1])
    need((len(empty)==1 and empty[0]<positions[0]) if n==0 else not empty,"Wrong actual host-only empty disposition")
    need(not synchronized or positions[0]>synchronized[-1],"Actual readback preceded final synchronized CUDA pass marker")
    need(rows[0]==case["expected_readback"],"Actual algorithm array differs from independent expected variant")
    need((rows[0]==case["correct"]) is case["semantic_match"],"Actual semantic comparison outcome differs")
    return rows[0]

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

def verify_mounts(root,argv,lock,image):
    host=json.loads(text(root,"host-docker-command.json"));obs=json.loads(text(root,"container-mapping.json"));after=json.loads(text(root,"host-mapping-after.json"))
    uid,gid,name=host["uid"],host["gid"],host["name"]
    need(type(uid) is int and uid>0 and type(gid) is int and gid>=0 and re.fullmatch(r"cf-gpu-b-[A-Za-z0-9]+",name),"Wrong actual non-root host identity")
    need((obs["uid"],obs["euid"],obs["gid"],obs["egid"])==(uid,uid,gid,gid),"Wrong actual non-root container identity")
    h=host["host"];c=obs["container"];need(set(h)==set(c)=={"source","runner","evidence"},"Wrong exact mount set")
    source=Path(h["source"]["path"]);runner=Path(h["runner"]["path"]);evidence=Path(h["evidence"]["path"]);work=source.parent
    need(all(x.is_absolute() and ".." not in x.parts for x in (source,runner,evidence)) and source.name=="source" and runner==work/"in-container-algorithms.sh" and evidence!=work and not evidence.is_relative_to(work) and not work.is_relative_to(evidence),"Wrong isolated host mapping paths")
    expected=["timeout","-k","10s","1200s","docker","run","--rm","--pull=never","--platform","linux/amd64","--network","none","--cidfile",str(work/"container.id"),"--name",name,"--cpus","2","--memory","6g","--memory-swap","6g","--pids-limit","512","--cap-drop","ALL","--security-opt","no-new-privileges","--user",f"{uid}:{gid}","--env","HOME=/tmp","--env","NVIDIA_VISIBLE_DEVICES=void","--env","LC_ALL=C","--mount",f"type=bind,src={source},dst=/algorithm-source,readonly","--mount",f"type=bind,src={runner},dst=/run-algorithms.sh,readonly","--mount",f"type=bind,src={evidence},dst=/evidence","--entrypoint","bash",image,"/run-algorithms.sh",*argv]
    need(host["argv"]==expected,"Wrong actual exact Docker containment argv")
    raw=text(root,"mountinfo.txt");need(len(raw.encode())<=1024*1024,"Actual mountinfo exceeds bound");rows=parse_mountinfo(raw);dest={"source":"/algorithm-source","runner":"/run-algorithms.sh","evidence":"/evidence"}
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
    need(hf["path"]==str(source/"algorithms.cu") and cf["path"]=="/algorithm-source/algorithms.cu" and cf["readonly"] is True and (hf["device"],hf["inode"])==(cf["device"],cf["inode"]) and hf["mode"]==cf["mode"]==0o600 and hf["owner"]==cf["owner"]==uid,"Wrong captured source file mapping")
    need(obs["probes"]=={"source_create":errno.EROFS,"source_open_write":errno.EROFS,"runner_open_write":errno.EROFS},"Actual read-only write probes did not refuse EROFS")
    digest=lock["files"]["in-container-algorithms.sh"];sentinel=sha(SENTINEL.encode())
    need(host["runner_sha256"]==obs["runner_sha256"]==after["runner_sha256"]==digest,"Actual bound runner digest differs")
    need(obs["source_entries"]==after["source_entries"]==["algorithms.cu"] and obs["sentinel_sha256"]==after["sentinel_sha256"]==sentinel and text(root,"mount-evidence-sentinel.txt")==SENTINEL,"Wrong actual dedicated writable evidence sentinel/source absence")
    need(host["container_absent_before"] is True and after["container_absent_after"] is True and after["name"]==name,"Missing actual named container cleanup proof")

def verify_case(root,case,lock,image):
    root=Path(root);argv=case["argv"]
    expected=expected_case(argv,case["variant"])
    need(all(case[k]==v for k,v in expected.items()),"Locked expected graph/readback differs from independent oracle")
    source=root/"algorithms.cu";need(source.is_file() and not source.is_symlink() and source.stat().st_size<=16384,"Missing captured source")
    digest=sha(source.read_bytes());need(digest==case["sha256"],"Wrong actual captured source variant")
    receipt=digest+"  algorithms.cu\n"
    need(text(root,"source-before.sha256")==text(root,"source.sha256")==receipt,"Container/source identity mismatch")
    need(text(root,"source-after.txt")=="algorithms.cu: OK\n" and text(root,"source-attestation.txt")=="PASS: captured inputs match container inputs and post-run bytes\n","Post-run source attestation mismatch")
    host=text(root,"host-provenance.txt");prov=text(root,"provenance.txt")
    need("local image id from build receipt: "+image in host and "platform: linux/amd64 base="+BASE+" sim="+REV in host and lock["files"]["in-container-algorithms.sh"]+"  in-container-algorithms.sh" in host,"Wrong actual pinned image/runner identity")
    need([line.removeprefix("argument: ") for line in host.splitlines() if line.startswith("argument: ")]==argv,"Wrong actual CLI arguments")
    need("requested simulator mode: PTX functional (not physical performance)" in prov and "architecture: x86_64" in prov and "simulator revision: "+REV in prov and "stream ordering: line-buffered stdout and stderr" in prov and re.search(r"^stdbuf \(GNU coreutils\) [0-9.]+$",prov,re.M) and "V12.8.61" in prov and re.search(r"^cc .* 13[.]3[.]0$",prov,re.M),"Wrong actual compiler/simulator environment")
    verify_mounts(root,argv,lock,image)
    compile_log=text(root,"cuda-build.log")
    need(re.search(r"^\s*libcudart[.]so[.]12 => /opt/gpgpu-sim/lib/\S+/libcudart[.]so[.]12 \(",text(root,"ldd.txt"),re.M),"Wrong actual shared CUDA runtime")
    need(text(root,"config.sha256").splitlines()==lock["simulator"]["config_receipt"],"Wrong actual pinned simulator config")
    need(text(root,"program-exit.txt")==text(root,"container-exit.txt")==str(case["status"])+"\n","Wrong actual program/container exit; generic failure is not semantic proof")
    log=text(root,"simulator.log");exact_commands(compile_log,log,argv)
    actual=parse_results(log,case)
    return {"case":case["name"],"source_sha256":digest,"argv":argv,"program_status":case["status"],"named_functional_launches":len(case["kernels"]),"named_executions":len(case["kernels"]),"completions":len(case["kernels"]),"readback":actual,"independent_correct":case["correct"],"semantic_match":case["semantic_match"]}

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument("--evidence",required=True,type=Path);ap.add_argument("--image-id-receipt",required=True,type=Path);ap.add_argument("--source-sha256",required=True);ap.add_argument("--variant",choices=("starter","wrong-scan-offset","wrong-compact-index"),default="starter");ap.add_argument("argv",nargs=argparse.REMAINDER);a=ap.parse_args()
    argv=a.argv[1:] if a.argv and a.argv[0]=="--" else a.argv
    need(re.fullmatch(r"[0-9a-f]{64}",a.source_sha256),"Require exact captured source SHA")
    lock=json.loads((Path(__file__).parent/"lock.json").read_text());image=a.image_id_receipt.read_text().strip();need(re.fullmatch(r"sha256:[0-9a-f]{64}",image),"Invalid image receipt")
    case=dict(name="learner-algorithm",argv=argv,variant=a.variant,sha256=a.source_sha256,**expected_case(argv,a.variant))
    outcome=verify_case(a.evidence,case,lock,image);print(json.dumps(outcome,indent=2))
    # A real wrong readback returns program status 0 but the independent
    # semantic verifier explicitly rejects it (exit1 for learner).
    if outcome["semantic_match"] is False:raise SystemExit(1)
if __name__=="__main__":main()
