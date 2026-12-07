#!/usr/bin/env python3
"""Actual host GCC shared v4 worker for all 43 new editor routes, not guest."""
import hashlib
import importlib.util
import json
import subprocess
import tempfile
from pathlib import Path
import sys

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("worker",ROOT/"tools/local-linux/native_example_worker.py")
worker=importlib.util.module_from_spec(spec);spec.loader.exec_module(worker)
cases=json.loads(subprocess.check_output(["node","-e","process.stdout.write(JSON.stringify(require('./tests/native-advanced-cases.cjs')))"],cwd=ROOT,text=True))
digest=lambda data:hashlib.sha256(data).hexdigest()
original={str(p.relative_to(ROOT)):digest(p.read_bytes()) for p in (ROOT/"native").rglob("*") if p.is_file()}
assert len(cases)==43
assert len(worker.EDIT_FILES)==63
assert all(worker.EDIT_FILES[c["id"]]==c["file"] for c in cases)
receipts=[]
with tempfile.TemporaryDirectory(prefix="foundry-advanced-host-") as temporary:
 exchange=Path(temporary);marker=exchange/(worker.PREFIX+"v4.ready")
 startup={"scriptEntry":worker.SCRIPT_ENTRY,"moduleImports":worker.MODULE_IMPORTS,"importsComplete":worker.IMPORTS_COMPLETE,"started":worker.timestamp(),"markerBefore":worker.timestamp()}
 marker.write_bytes(b"4");startup["markerPublished"]=worker.timestamp()
 serial=0
 def request(example,file,mode,source,compiler="gcc",action="run",probe_override=None):
  global serial
  serial+=1;nonce=f"{serial:032x}";prefix=worker.PREFIX+nonce
  probe=exchange/(prefix+".probe");data=exchange/(prefix+".data");marker=exchange/(prefix+".request")
  meta={"id":nonce,"example":example,"file":file,"mode":mode,"compiler":compiler,"action":action}
  probe.write_text(json.dumps({"kind":"probe-request","version":"4",**meta,**(probe_override or {})}))
  inode=probe.stat().st_ino;ownership=worker.acknowledge_probe(probe,nonce,startup,exchange)
  if ownership:assert probe.stat().st_ino==inode and ownership["version"]=="4" and ownership["id"]==nonce
  data.write_text(json.dumps({**meta,"source":source}));marker.touch()
  worker.serve_request(exchange,marker,nonce,ROOT/"native",{nonce:ownership})
  result=json.loads((exchange/(prefix+".result")).read_text())
  assert result["id"]==nonce
  (exchange/(prefix+".ack")).touch();worker.cleanup(exchange,nonce,"ack")
  assert not list(exchange.glob(prefix+"*"))
  return result
 for c in cases:
  example,file=c["id"],c["file"]
  path=ROOT/"native/examples"/example/file;initial=path.read_text()
  for variant in c["variants"]:
   source=initial
   for edit in variant["edits"]:
    assert source.count(edit["from"])==1
    source=source.replace(edit["from"],edit["to"],1)
   mode="starter" if variant["name"]=="starter" else "current"
   r=request(example,file,mode,None if mode=="starter" else source)
   assert r["example"]==example and r["file"]==file and r["mode"]==mode and r["compilerName"]=="gcc",r
   assert r["sourcePath"]==str(path.relative_to(ROOT))
   assert r["executedSourceSha256"]==digest(source.encode()) and r["submittedSourceSha256"]==(None if mode=="starter" else digest(source.encode()))
   assert r["sourceFiles"]==[{"file":file,"sourcePath":r["sourcePath"],"submittedSourceSha256":r["submittedSourceSha256"],"executedSourceSha256":r["executedSourceSha256"]}]
   build=r["build"];assert all(build[k] is False for k in ("timedOut","cancelled","stdoutTruncated","stderrTruncated"))
   if not variant["build"]:
    assert r["status"]=="build-failed" and build["exit"]!=0 and "run" not in r
    if variant.get("diagnostic"):assert variant["diagnostic"] in build["stderr"]
   else:
    run=r["run"];assert r["status"]=="ran" and build["exit"]==0 and run["exit"]==variant["exit"],(example,variant["name"],r)
    assert all(run[k] is False for k in ("timedOut","cancelled","stdoutTruncated","stderrTruncated"))
    assert run["stdout"]==variant["stdout"],(example,variant["name"],run["stdout"],variant["stdout"])
    assert run["stderr"]=="",(example,variant["name"],run["stderr"])
   receipts.append({"package":c["pkg"],"example":example,"variant":variant["name"],"mode":mode,"source":source,"result":r})
   print("PASS actual shared worker NE"+str(c["pkg"]),example,variant["name"],r["status"],r.get("run",{}).get("exit"),flush=True)
  # Every route rejects foreign source ownership even before source transfer.
  bad="queue.h" if file=="main.c" else "main.c"
  assert request(example,bad,"starter",None)["status"]=="failed"
 assert request("ship-5","main.c","starter",None,compiler="clang")["status"]=="failed"
 assert request("ship-5","main.c","starter",None,action="verify-checkpoint")["status"]=="failed"
 assert request("ship-5","main.c","starter",None,probe_override={"example":"ship-6"})["status"]=="failed"
 assert request("multi-client-2","main.c","starter",None)["status"]=="failed" # existing inline only
 assert request("files-bytes-7","main.c","starter",None)["status"]=="failed" # separate GDB
assert original=={str(p.relative_to(ROOT)):digest(p.read_bytes()) for p in (ROOT/"native").rglob("*") if p.is_file()}
print("PASS all 43 exact worker route pairs, independent variants, source receipt/cleanup and full original native tree",len(receipts),"actual runs")
if len(sys.argv)>1:Path(sys.argv[1]).write_text(json.dumps(receipts),encoding="utf-8")
