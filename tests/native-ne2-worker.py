#!/usr/bin/env python3
"""Actual host v4 worker, GCC/Clang, private file snapshots and independent checker."""
import base64
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import tempfile
import sys

root=Path(__file__).resolve().parent.parent
spec=importlib.util.spec_from_file_location("worker",root/"tools/local-linux/native_example_worker.py")
worker=importlib.util.module_from_spec(spec);spec.loader.exec_module(worker)
manifest=json.loads((root/"native/examples/tests.json").read_text())
checker=root/"tools/check_checkpoint_fixture.py"
cases={
 "persistence-3":("page[7]=42","page[7]=17","pages=1 byte7=17 missing=1"),
 "persistence-4":("page[0]=9","page[0]=17","gap_rejected=1 after_gap=0 valid=1 pages=1 marker=17"),
 "persistence-6":("0x54,0x44,0x42,0x31,1,","0x54,0x44,0x42,0x31,2,","rejected=1 reason=bad header retained=1 count=1\n9 | Keep | 1"),
 "recovery-4":("SET_REC,1,42","SET_REC,1,17","sync_calls_succeeded readback=1 value=17"),
 "concurrent-storage-1":("return 42;","return 17;","joined_result=17"),
 "concurrent-storage-2":("caller = 9;","caller = 12;","capacity=4 caller=12 closed_rejected=1\ncopied=7 original_admitted=1\nremaining_ids=1,2,3\ndrained=4 closed_empty_preserved=1"),
 "concurrent-storage-3":("WORK_ITEMS = 8","WORK_ITEMS = 6","acks=1:ok:1,2:ok:3,3:ok:6,4:ok:10,5:ok:15,6:ok:21\nreject_id=0 writer_state=21 processed=6 applied=6 ack_ok=1\nacks=1:ok:1,2:ok:3,3:reject:3,4:ok:7,5:ok:12,6:ok:18\nreject_id=3 writer_state=18 processed=6 applied=5 ack_ok=1"),
 "concurrent-storage-4":("cycles = 20","cycles = 25","25 start-drain-join cycles passed"),
 "maintenance-2":("value=10","value=17","checkpoint=17 applied_lsn=3 wal_bytes=0 wal_truncated=1"),
}
sha=lambda b:hashlib.sha256(b).hexdigest()
original={}
for example in cases:
 for p in (root/"native/examples"/example).iterdir():
  if p.is_file():original[p]=p.read_bytes()

with tempfile.TemporaryDirectory(prefix="ne2-host-") as temporary:
 exchange=Path(temporary)
 marker=exchange/(worker.PREFIX+"v4.ready")
 startup={"started":worker.timestamp(),"markerBefore":worker.timestamp()};marker.write_bytes(b"4");startup["markerPublished"]=worker.timestamp()
 seq=100
 seen=set();retained_registry={}
 def call(example,mode="starter",file="main.c",source=None,compiler="gcc",action="run",probe_overrides=None,cancel_before=False,**extra):
  global seq
  seq+=1;id=f"{seq:032x}";assert id not in seen;seen.add(id)
  prefix=worker.PREFIX+id
  probe=exchange/(prefix+".probe");data=exchange/(prefix+".data");request=exchange/(prefix+".request")
  metadata={"example":example,"file":file,"mode":mode,"compiler":compiler,"action":action}
  packet={"id":id,**metadata,"source":source,**extra}
  probe.write_text(json.dumps({"kind":"probe-request","id":id,"version":"4",**metadata,**(probe_overrides or {})}))
  inode=probe.stat().st_ino
  ownership=worker.acknowledge_probe(probe,id,startup,exchange)
  if ownership:assert probe.stat().st_ino==inode and ownership["version"]=="4"
  data.write_text(json.dumps(packet));request.touch()
  if cancel_before:(exchange/(prefix+".cancel")).touch()
  worker.serve_request(exchange,request,id,root/"native",{id:ownership},checker=checker,retained=retained_registry)
  result=json.loads((exchange/(prefix+".result")).read_text());assert result["id"]==id
  assert not request.exists() and not data.exists() and not probe.exists()
  (exchange/(prefix+".ack")).touch();worker.cleanup(exchange,id,"ack")
  assert not list(exchange.glob(prefix+"*"))
  return result
 def source(example,file="main.c"):return original[root/"native/examples"/example/file].decode()
 def assert_run(r,want):
  assert r["status"]=="ran" and r["build"]["exit"]==0 and r["run"]["exit"]==0,r
  assert r["run"]["stdout"].strip()==want and r["run"]["stderr"]=="",r
  assert not r["run"]["timedOut"] and not r["run"]["cancelled"]
 def digest(r,text,starter=False):
  assert r["executedSourceSha256"]==sha(text.encode())
  assert r["submittedSourceSha256"]==(None if starter else sha(text.encode()))
 results={}
 for example,(old,new,want) in cases.items():
  initial=source(example);assert initial.count(old)==1
  edited=initial.replace(old,new)
  starter=call(example);assert_run(starter,manifest[example][0]["expected"]);digest(starter,initial,True)
  drafts={"main.c":edited,"queue.h":source(example,"queue.h")} if example=="concurrent-storage-2" else None
  current=call(example,"current",source=edited,**({"drafts":drafts} if drafts else {}));assert_run(current,want);digest(current,edited)
  results[example]=(starter,current)
  print("PASS actual host NE2",example,"starter/current",starter["run"]["stdout"].strip().splitlines()[0],"=>",current["run"]["stdout"].strip().splitlines()[0])
 # Both actual compiler paths, never silently substitute a compiler.
 ex="concurrent-storage-1";initial=source(ex);changed=initial.replace("return 42;","return 17;")
 for compiler in ("gcc","clang"):
  for mode,text,want in (("starter",initial,"joined_result=42"),("current",changed,"joined_result=17")):
   r=call(ex,mode,source=None if mode=="starter" else text,compiler=compiler)
   assert_run(r,want);assert r["compilerName"]==r["compiler"]["name"]==compiler and r["compiler"]["version"]
   assert compiler in r["compiler"]["version"].lower(),r
   print("PASS actual",mode,compiler,r["compiler"]["version"],want)
 assert call(ex,compiler="cc")["status"]=="failed"
 assert call(ex,compiler="clang",probe_overrides={"compiler":"gcc"})["status"]=="failed"
 assert call(ex,"current",source="not valid C",compiler="clang")["status"]=="build-failed"
 # Actual benign C variants independently demonstrate full-output and exit
 # boundaries. These are measured host runs, not fabricated success.
 counterexamples={}
 for label,tail,exit_code in (
     ("extra-nonzero",'puts("extra unexpected output"); return 7;',7),
     ("extra-zero",'puts("extra unexpected output"); return 0;',0),
     ("recognized-nonzero","return 7;",7)):
  edited=initial.replace("return 0;",tail)
  assert edited!=initial or label=="extra-zero"
  actual=call(ex,"current",source=edited)
  assert actual["status"]=="ran" and actual["build"]["exit"]==0 and actual["run"]["exit"]==exit_code
  expected="joined_result=42\n"+("extra unexpected output\n" if label.startswith("extra") else "")
  assert actual["run"]["stdout"]==expected and actual["run"]["stderr"]==""
  counterexamples[label]=actual
  print("PASS actual host raw-only variant",label,"exit",exit_code,repr(expected))

 # Both drafts applied together; companion queue.c unchanged, header capacity
 # 1 works; zero is a real compile failure, not a program output.
 ex="concurrent-storage-2";main=source(ex).replace("caller = 9;","caller = 12;");header=source(ex,"queue.h")
 for capacity in (3,1,0):
  h=header.replace("WORK_CAP = 4",f"WORK_CAP = {capacity}")
  r=call(ex,"current","queue.h",h,drafts={"main.c":main,"queue.h":h})
  if capacity==0:assert r["status"]=="build-failed" and not r.get("run")
  else:
   ids=",".join(str(n) for n in range(1,capacity))
   assert_run(r,f"capacity={capacity} caller=12 closed_rejected=1\ncopied=7 original_admitted=1\nremaining_ids={ids}\ndrained={capacity} closed_empty_preserved=1")
  assert {x["file"]:x["executedSourceSha256"] for x in r["sourceFiles"]}=={"main.c":sha(main.encode()),"queue.h":sha(h.encode())}
 assert call(ex,"current","queue.h",header,drafts={"main.c":main,"queue.h":header,"queue.c":"bad"})["status"]=="failed"
 assert call(ex,"current","queue.h",header,drafts={"main.c":main,"queue.h":"different"})["status"]=="failed"
 assert call(ex,"current","queue.h",header)["status"]=="failed"
 print("PASS actual two-file combined draft/zero capacity/wrong file/source selection controls")
 # Actual source artifacts retained by value and exact digest, not shared paths.
 ex="maintenance-2";a,b=results[ex]
 retained=call(ex,"current",source=source(ex).replace("value=10","value=17").replace("retain_log=false","retain_log=true"))
 assert_run(retained,"checkpoint=17 applied_lsn=3 wal_bytes=7 wal_truncated=0")
 def files(r,v,wal):
  a=r["artifacts"];assert a["absent"]==["checkpoint.tmp"] and not a["unavailable"]
  raw={f["name"]:base64.b64decode(f["base64"],validate=True) for f in a["files"]}
  assert raw=={"checkpoint.db":b"SNP1"+(3).to_bytes(8,"little")+v.to_bytes(4,"little"),"wal.log":b"old-log" if wal else b""}
  assert all(f["sha256"]==sha(raw[f["name"]]) and f["bytes"]==len(raw[f["name"]]) for f in a["files"])
  return a["files"]
 fa,fb,fc=files(a,10,0),files(b,17,0),files(retained,17,7)
 def verify(r,fs,value,wal,**extra):
  return call(ex,"verify",action="verify-checkpoint",receiptId=r["id"],expectedValue=value,expectedWalBytes=wal,files=fs,**extra)
 for r,fs,value,wal in ((a,fa,10,0),(b,fb,17,0),(retained,fc,17,7)):
  check=verify(r,fs,value,wal);assert check["status"]=="check-completed" and check["check"]["exit"]==0 and check["receiptId"]==r["id"]
  assert check["fileDigests"]=={f["name"]:f["sha256"] for f in fs}
 # Old snapshots still check after subsequent same-name runs; wrong prediction
 # is actual checker failure, not a transport error.
 wrong=verify(a,fa,17,0);assert wrong["status"]=="check-completed" and wrong["check"]["exit"]!=0
 wrong=verify(retained,fc,17,0);assert wrong["status"]=="check-completed" and wrong["check"]["exit"]!=0
 good_checker=verify(retained,fc,17,7)
 assert good_checker["status"]=="check-completed" and good_checker["check"]["exit"]==0
 cancelled_checker=verify(retained,fc,17,7,cancel_before=True)
 assert cancelled_checker["status"]=="check-cancelled" and cancelled_checker["check"]["cancelled"] is True and cancelled_checker["check"]["exit"] is None
 print("PASS actual cancelled independent checker retains bound raw capture and no exit")
 checker_evidence={"run":retained,"good":good_checker,"wrong":wrong,"cancelled":cancelled_checker,
                   "binding":{"requestId":good_checker["id"],"receiptId":retained["id"],"expectedValue":17,"expectedWalBytes":7,
                              "files":[{"name":f["name"],"sha256":f["sha256"]} for f in fc]}}

 assert verify(a,fa,10,0)["check"]["exit"]==0
 assert verify(a,fb,17,0)["status"]=="failed" # collision: valid bytes, wrong originating run ID
 assert verify({"id":"f"*32},fa,10,0)["status"]=="failed"
 assert len(retained_registry)==3
 assert verify(a,[fa[0],fa[0]],10,0)["status"]=="failed"
 assert verify(a,[{**fa[0],"sha256":"0"*64},fa[1]],10,0)["status"]=="failed"
 assert verify(a,[{**fa[0],"name":"../checkpoint.db"},fa[1]],10,0)["status"]=="failed"
 assert verify(a,[{**fa[0],"bytes":65537},fa[1]],10,0)["status"]=="failed"
 assert verify(a,fa,10,0,probe_overrides={"action":"run","mode":"starter"})["status"]=="failed"
 print("PASS actual independent checkpoint checker, immutable historical snapshots, wrong prediction/checker failure, malformed/collision/digest/action/size controls")
 # Artifact capture rejects symlinks, hardlinks, FIFOs and over-quota files.
 with tempfile.TemporaryDirectory() as d:
  p=Path(d);target=p/"unrelated";target.write_bytes(b"keep")
  (p/"checkpoint.db").symlink_to(target);os.mkfifo(p/"wal.log");(p/"checkpoint.tmp").write_bytes(b"x"*(worker.MAX_ARTIFACT+1))
  rejected=worker.retain_artifacts(p);assert rejected["files"]==[] and set(rejected["unavailable"])==set(worker.ARTIFACT_NAMES)
  (p/"checkpoint.db").unlink();os.link(target,p/"checkpoint.db")
  assert "checkpoint.db" in worker.retain_artifacts(p)["unavailable"] and target.read_bytes()==b"keep"
 print("PASS bounded retained file quota and no symlink/FIFO/hardlink capture")
 # A fifth retained run evicts only the oldest identity; browser downloads
 # remain byte copies, but the live checker no longer claims old ownership.
 for _ in range(2): call(ex)
 assert len(retained_registry)==4 and a["id"] not in retained_registry
 assert verify(a,fa,10,0)["status"]=="failed"
 print("PASS four-run live digest registry quota/oldest eviction and wrong run identity rejection")
for p,data in original.items(): assert p.read_bytes()==data,p
print("PASS original worked source and companion files byte-identical; no mutable workspace or archive was touched.")

if len(sys.argv)>1: Path(sys.argv[1]).write_text(json.dumps({"runs":results,"counterexamples":counterexamples,"checker":checker_evidence}),encoding="utf-8")
