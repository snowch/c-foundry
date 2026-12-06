#!/usr/bin/env python3
"""Optional exact P2A/B qualification, no required gate, PR, push or deploy.

Run only in disposable checkout of actual F5. Fetch immutable public evidence
parts by exact commit; verify byte hashes, import exact A/B objects locally.
"""
import argparse
import hashlib
import json
import os
import re
from pathlib import Path
import subprocess
import urllib.request

BASE = "cda543055b36840c1630209bb026e9f912623132"
BASE_TREE = "4f363c7f7638aa261f6a720cbe11b42e52d1a96e"
A = "073be93af5e6465b1755a8ee9fcfd41a89762c0a"
A_TREE = "5adfbf08130913d78ddbe25699334cbd637fb4c8"
B = "22233d1a1723f38ce1ed54e285bb06baf736c623"
B_TREE = "a0cc42013032c8139873c9dec8681c4bcba254cc"
EVIDENCE = "6dc85b4b963e9919c1ca9c96af4f13b9e81fcf69"
URL = f"https://raw.githubusercontent.com/snowch/c-foundry/{EVIDENCE}/evidence/epoch-216-parallel/p2ab-actual159/"
MANIFEST_SHA = "303c8d89ee742880dec88800049f95d4d6b47920a799b48c24ee46cf30264ec7"
BUNDLE_SHA = "8020ff00cae1123f571d931015d8d67e1e898c07959cd38b2d69f198494203d1"
PARTS = [
 ("p2ab-actual159.bundle.part-001",1572864,"c93f0c380f1e4bdc3d121251898b45904722cfc7a633859ed192573ee6ba94cc","f7172cefff468d8952de729da0d1155bd70ab9c4"),
 ("p2ab-actual159.bundle.part-002",1572864,"a49108fc7d9f7e4f97834ab666c7791dcdc1ed6ed0c1938d66841516fdc5ffce","d833eb30a0637edbd6c822bd58170b1f60eb0835"),
 ("p2ab-actual159.bundle.part-003",878944,"36b20c7c02783a477fa332d7c22a6059dd4188623067591c84f2ace38b86d114","9cf1268093c4dbf2a34fcf7ec03968167f534554"),
]
HEAD = B + " refs/heads/prepared/epoch-222/p2ab-actual159"
MODES = ("simd-depth", "performance-depth", "learner-count-only")
LOCK = {
 "tests/self-hosted-linux.cjs":"4ec6a53864277deac5871b52762d606dcf9bdd2adc050f7169db01a53cb63d8f",
 "tests/tinydb-guest-evidence.cjs":"86f07333497dd52d9e0e331e11aafb18541b3fffc804227886b0269192a4e8e2",
 "tests/guest-journey-plan.cjs":"835c890575ed0cd804d5028dba9a482d03ce114332f09ad6a79f5020e600e2b2",
}

DERIVED = {"tests/.p2-qualification.cjs":"8c2137dc36e71634cda3e5c8e9d73717cfc63e64ea2124cd1d34c17b8bd337de",
           "tests/.p2-qualification-plan.cjs":"e8599c60d9304ac11d645a73da0fe01b1a2f8d87fc28570bbcd297cb7e8fb345"}
EDITED = {'table.c': '7357767cdd6146b7b65d041fb4da2705a6d57cac89fa86158e441404cb0525c5', 'query.c': '4e606e5fede75e82ea9dd54023356e6dc34b255061ba56cb5c2ded36e0d1624d', 'persistence.c': '2756e9ce9ae53b1f494ec2bb05005faaa9e504c99320b2b3e3a08273c442b012', 'pager.c': 'c50c68e134b1a932e1e3049cc73c3fd5c7e79e013dbd44b828c08bc61ee1fd98', 'index.c': '11d3a2e1b38f2ed6405d12cdb0453855aae29dfce35f63599d51638880d0269e', 'planner.c': 'cef4b0805bdd89a050a411a1f1959eb4cf4e20f1013447d95b9aab1163dac6a7', 'recovery.c': '5d85ca71fb6644e68ecaccef743b167eec24711ac24a26dfda4e56c4f0af34f4', 'app.c': 'e75bbdceec15703245e8ebd2f897ec805c30ee4990112345126a340a9ee9e3fd', 'column.c': '7a01e314e18232f7f4790a2f39e032164f76fa520318fa646a064f65c910afb1', 'analytics.c': '0b6771ba77e5e50a145ee86ad9a50ca1e98c0441b0296a2f01e9a971725f962b', 'operators.c': '061c1ff3097c493f7f0addffba5d4c5cd93e1d3e74bbc2fa444eeb3622a50236', 'transaction.c': '05d5e4a851ef04a69ae849c211638803bca08e270f97f7f99b8445ea5b391016', 'coordinator.c': '704c85fc35b63ec83cf86c43cde9617c24532b619dfefc20a739e13e6d0f1706'}

def sha(data): return hashlib.sha256(data).hexdigest()
def git(*argv): return subprocess.check_output(["git",*argv],text=True).strip()
def run(*argv,**kw):
 print("+",*argv,flush=True)
 return subprocess.run(argv,check=True,**kw)
def validate_commit(commit,tree,parent=None):
 assert git("cat-file","-t",commit)=="commit"
 assert git("rev-parse",commit+"^{tree}")==tree
 if parent is not None: assert git("show","-s","--format=%P",commit)==parent

def download(name,limit):
 with urllib.request.urlopen(URL+name,timeout=45) as response:
  data=response.read(limit+1)
 assert len(data)<=limit, name
 return data

def exact_import(dest,local_parts=None,existing=False):
 """Network is public fixed read-only; local_parts only offline fixture test."""
 def read(name,limit):
  data=(local_parts/name).read_bytes() if local_parts else download(name,limit)
  assert len(data)<=limit,name
  return data
 manifest=read("p2ab-evidence-manifest.json",1360)
 assert len(manifest)==1360 and sha(manifest)==MANIFEST_SHA
 m=json.loads(manifest)
 assert m["base"]==BASE and m["bytes"]==4024672 and m["sha256"]==BUNDLE_SHA
 assert m["commits"]==[dict(sha=A,tree=A_TREE,parent=BASE),dict(sha=B,tree=B_TREE,parent=A)]
 assert m["parts"]==[dict(name=n,bytes=s,sha256=h,gitBlob=g) for n,s,h,g in PARTS]
 pieces=[]
 for name,size,digest,blob in PARTS:
  data=read(name,size)
  assert len(data)==size and sha(data)==digest, name
  assert hashlib.sha1(f"blob {size}\0".encode()+data).hexdigest()==blob,name
  pieces.append(data)
 bundle=dest/"exact.bundle"
 data=b"".join(pieces)
 assert len(data)==4024672 and sha(data)==BUNDLE_SHA
 bundle.write_bytes(data)
 validate_commit(BASE,BASE_TREE)
 # The bundle is incremental; verify while anchored to actual base.
 run("git","bundle","verify",str(bundle))
 assert git("bundle","list-heads",str(bundle))==HEAD
 if not existing: assert git("bundle","unbundle",str(bundle))==HEAD
 validate_commit(A,A_TREE,BASE);validate_commit(B,B_TREE,A)
 assert git("rev-list","--reverse",BASE+".."+B).splitlines()==[A,B]
 receipt={"kind":"optional-qualification-not-required-CI","base":BASE,"baseTree":BASE_TREE,
          "evidenceCommit":EVIDENCE,"manifestSha256":MANIFEST_SHA,"bundleSha256":BUNDLE_SHA,
          "commits":m["commits"],"parts":m["parts"]}
 (dest/"exact-import.json").write_text(json.dumps(receipt,indent=2)+"\n")
 bundle.unlink()
 print("PASS exact evidence, A/B chain, trees and parent identities; local import only",flush=True)

def unique_slice(text,start,end):
 assert text.count(start)==1,repr(start)
 i=text.index(start);j=text.index(end,i)
 return text[i:j]

def derive(root,out):
 """Extract exact new callbacks, not whole historical required jobs.

 Reuses the exact B guest bootstrap (through journey.complete), fresh locked
 input check, local-only browser and matched framed commands. The generated
 source is an optional untracked harness, never substituted into required CI.
 """
 data={p:(root/p).read_bytes() for p in LOCK}
 for p,v in data.items():assert sha(v)==LOCK[p],p
 harness=data["tests/self-hosted-linux.cjs"].decode()
 plan=data["tests/guest-journey-plan.cjs"].decode()
 evidence=data["tests/tinydb-guest-evidence.cjs"].decode()
 # Exact bootstrap prefix: same original source edit, runtime, no off-origin
 # requests, lock input checks. Explicitly no claim of archive restore.
 marker="  journey.complete();\n"
 assert harness.count(marker)==1
 prefix=harness[:harness.index(marker)+len(marker)]
 assert prefix.count("require('./guest-journey-plan.cjs')")==1
 prefix=prefix.replace("require('./guest-journey-plan.cjs')","require('./.p2-qualification-plan.cjs')")
 # Exact independent P2 new GCC/Clang callback blocks, extracted intact.
 simd=unique_slice(harness,"    await runTinydbStage(send,frame,simdReport,'simd_depth_'+cc", "   }\n   console.log('PASS real guest GCC/Clang SIMD")
 perf=unique_slice(harness,"    await runTinydbStage(send,frame,perfReport,'performance_depth_'+cc","    await runTinydbStage(send,frame,perfReport,'advanced_c_'+cc")
 bench=unique_slice(evidence,"  if(project==='tinydb-coordinator')await runTinydbStage(send,frame,report,'restored_performance_depth'","  if(project==='tinydb-journal')await")
 # Only label/file are changed to describe scope truthfully; assertion body,
 # original exact command, time bound, fields and digest oracle stay identical.
 bench=bench.replace("'restored_performance_depth'","'qualification_performance_depth'")
 bench=bench.replace("this fresh restore's","this fresh guest's")
 assert bench.count("restoredEditDigests.get(source)")==1
 tail=r'''
  assert.equal(kind,'c');
  assert.ok(['simd-depth','performance-depth','learner-count-only'].includes(mode));
  const send=command=>page.evaluate(command=>document.querySelector('#linux-terminal iframe').contentWindow.postMessage({channel:'foundry-linux',type:'command',command},location.origin),command);
  const report={stages:[],lastCompleted:null};
  const file='test-results/qualification-'+mode+'-frames.json';
  await journey.run(mode,async()=>{
    if(mode==='simd-depth'){
      const simdReport=report;
      for(const cc of ['gcc','clang']){
__SIMD__
      }
    }else if(mode==='performance-depth'){
      const perfReport=report;
      for(const cc of ['gcc','clang']){
__PERF__
      }
    }else{
      const {createHash}=require('node:crypto');
      const restoredEditDigests=new Map();
      // Same literal reference-to-edit fixtures as existing actual learner
      // journey, on this new disposable guest. Compile edited files at the
      // ordinary student paths; no REFERENCE=1 or historical archive.
      for(const [project,source,edit] of restoredModules.slice(0,13)){
        const reference=source==='column.c'?'column-portable.c':source;
        const bytes=await fs.readFile('native/projects/tinydb/.reference/'+reference,'utf8');
        const digest=createHash('sha256').update(bytes+'\n/* '+edit+' */\n').digest('hex');
        restoredEditDigests.set(source,digest);
        await runTinydbStage(send,frame,report,'qualification_edit_'+project,
          `cp native/projects/tinydb/.reference/${reference} native/projects/tinydb/${source} && printf '\\n/* ${edit} */\\n' >> native/projects/tinydb/${source} && printf '%s  %s\\n' '${digest}' 'native/projects/tinydb/${source}' | sha256sum -c -`,
          30000,{project,phase:'qualification-edit'},file);
        const downloaded=page.waitForEvent('download',{timeout:90000});
        await send('export_file ~/work/c-foundry/native/projects/tinydb/'+source);
        const item=await downloaded;
        assert.equal(item.suggestedFilename(),source);
        const downloadedBytes=await fs.readFile(await item.path());
        assert.deepEqual(downloadedBytes,Buffer.from(bytes+'\n/* '+edit+' */\n'));
        await fs.mkdir('test-results/qualification-edited',{recursive:true});
        await fs.writeFile('test-results/qualification-edited/'+source,downloadedBytes);
      }
      const project='tinydb-coordinator';
__BENCH__
    }
  });
  journey.verify();
  assert.deepEqual(blocked,[],'No request may leave project');
  assert.deepEqual(failed,[],'All required local assets must load');
  assert.deepEqual(errors,[]);
  await fs.writeFile('test-results/qualification-'+mode+'-guest.json',JSON.stringify({scope:'optional current fresh guest; not full CI or archive restore',blocked,failed,errors,report},null,2));
 }catch(error){failure=error;throw error;}
 finally{
  try{
    await fs.mkdir('test-results',{recursive:true});
    await fs.writeFile('test-results/qualification-'+mode+'-journey.json',JSON.stringify(journey.report(failure),null,2));
  }finally{
    await browser?.close();await new Promise(r=>server.close(r));
  }
 }
})().catch(error=>{console.error(error);process.exitCode=1});
'''
 # Keep the actual original callback bytes; only report path made lane-specific.
 tail=tail.replace("__SIMD__",simd.replace("'test-results/simd-foundations-guest.json'","file"))
 tail=tail.replace("__PERF__",perf.replace("'test-results/performance-guest.json'","file"))
 tail=tail.replace("__BENCH__",bench)
 assert "__SIMD__" not in tail and "__PERF__" not in tail and "__BENCH__" not in tail
 anchor="  simd:Object.freeze(['bootstrap','simd-foundations']),"
 assert plan.count(anchor)==1
 plan=plan.replace(anchor,anchor+"\n"+ "\n".join(f"  '{mode}':Object.freeze(['bootstrap','{mode}'])," for mode in MODES))
 out.mkdir(parents=True,exist_ok=True)
 (out/".p2-qualification.cjs").write_text(prefix+tail)
 (out/".p2-qualification-plan.cjs").write_text(plan)
 print("PASS locked exact callback extraction and explicit optional-only plans",flush=True)

def verify_reports(path,mode):
 journey=json.loads((path/("qualification-"+mode+"-journey.json")).read_text())
 assert journey["kind"]=="c" and journey["mode"]==mode
 assert journey["expected"]==journey["completed"]==["bootstrap",mode]
 assert [(s["name"],s["status"]) for s in journey["stages"]]==[("bootstrap","success"),(mode,"success")]
 assert not journey.get("failure")
 frames=json.loads((path/("qualification-"+mode+"-frames.json")).read_text())
 labels=([("simd_depth_"+cc) for cc in ("gcc","clang")] if mode=="simd-depth" else
         [("performance_depth_"+cc) for cc in ("gcc","clang")] if mode=="performance-depth" else
         ["qualification_edit_"+p for p in ("tinydb","tinydb-query","tinydb-persistence","tinydb-pager","tinydb-index","tinydb-planner","tinydb-recovery","tinydb-app","tinydb-column","tinydb-analytics","tinydb-operators","tinydb-transaction","tinydb-coordinator")]+["qualification_performance_depth"])
 assert [f["label"] for f in frames["stages"]]==labels
 assert all(f["exitCode"]==f["capture"]["exitCode"]==0 and f["capture"]["lines"] and not f.get("failure") for f in frames["stages"])
 nonces=set()
 for f in frames["stages"]:
  match=re.fullmatch(r"__FOUNDRY_TINYDB_"+re.escape(f["label"])+r"_([a-f0-9]{32}):BEGIN",f["begin"])
  assert match and match[1] not in nonces
  nonces.add(match[1])
  assert f["end"]==f["begin"].removesuffix("BEGIN")+"EXIT:"
  raw=f["capture"]["raw"]
  assert raw.endswith("\n") and len(raw)<=65536
  lines=[line.removesuffix("\r") for line in raw[:-1].split("\n")]
  assert lines==[f["begin"],*f["capture"]["lines"],f["end"]+"0"]
 guest=json.loads((path/("qualification-"+mode+"-guest.json")).read_text())
 assert guest["report"]==frames and guest["blocked"]==guest["failed"]==guest["errors"]==[]
 assert guest["scope"]=="optional current fresh guest; not full CI or archive restore"
 if mode=="simd-depth":
  for f in frames["stages"]:
   lines=f["capture"]["lines"]
   required=["PASS independent original and edit: "+x for x in ("simd-compiler-3","simd-selection-3","simd-selection-4","simd-dispatch-4","simd-dispatch-5")]
   required += ["Mode: guest O2 portable/guarded correctness","Independent AVX512F runtime capability: False","SKIP AVX512F specialized execution and specialized mutants: unavailable","PASS exhaustive live mask, raw wide mask, permutation, exact bounds and mutation controls","PASS native separate architecture caller/callee at -O2 guest","SKIP native SVE runtime: requires compatible AArch64 Linux host and compiler","PASS recorded full listing source hashes and available browser mirror","PASS compiler/SIMD depth native correctness"]
   required += ["AVX512F limit="+str(n)+" capability=portable scalar packed-auto=0 packed-forced=0" for n in (0,1,-2147483648,2147483647)]
   assert all(lines.count(mark)==1 for mark in required)
 if mode=="performance-depth":
  for f in frames["stages"]:
   lines=f["capture"]["lines"]
   assert lines.count("PASS edited eight-stack, bounded look-ahead, positive denominator and strict raw-stack parser fixtures")==1
   assert lines.count("PASS wrong bank negative control; different seeded bank result rejected")==1
   assert "clock=none count-only" in lines and any("bank=1" in x and "checksum=" in x for x in lines)
   assert not any(x.startswith("clock=CLOCK_MONOTONIC") or " elapsed_ns=" in x or "useful requested B/s:" in x for x in lines)
 if mode=="learner-count-only":
  edited=path/"qualification-edited"
  assert set(p.name for p in edited.iterdir())==set(EDITED)
  bench=frames["stages"][-1]["capture"]["lines"]
  assert sum(x.startswith("Host: ") and x.endswith("reference=False") for x in bench)==1
  for name,digest in EDITED.items():
   assert sha((edited/name).read_bytes())==digest
   assert bench.count(name+" source SHA256: "+digest)==1
   assert sum(x.startswith(name+" source SHA256:") for x in bench)==1
  assert not any(x.startswith(".reference/") and "source SHA256:" in x for x in bench)
  assert not any("_cpu_s=" in x or " elapsed_ns=" in x for x in bench)
  assert bench.count("parallel_clock=none count-only")==1
  assert bench.count("PASS wrong reported fresh-copy payload rejected by independent parser")==1
  assert any(x.startswith("clock=none count-only sizeof_DbApp=") for x in bench)
  assert sum(x.startswith("corpus=") and "queries_per_method=256" in x for x in bench)==3
  assert sum(x.startswith("parallel_fixture_rows=9") and "method=parallel generation=7 repeats=4 two_jobs=4 count=5 sum=425 min=80 max=90" in x for x in bench)==4
  assert sum(x.startswith("parallel_fixture_rows=3") and "method=parallel generation=7 repeats=4 two_jobs=0 count=2 sum=170 min=80 max=90" in x for x in bench)==4
 return {"mode":mode,"frames":len(labels)}

def verify_union(root):
 sites=[];releases=[];proofs=[]
 for mode in MODES:
  lane=root/("p2ab-qualification-"+mode)
  proof=lane/"proof"
  sites.append((proof/"site-before.txt").read_text())
  assert len(sites[-1].strip())==69 and sites[-1].startswith("site=")
  assert json.loads((proof/"derived-shas.json").read_text())==DERIVED
  assert (proof/"site-after.txt").read_text()==sites[-1]
  release=(proof/"release.json").read_bytes()
  assert json.loads(release)["commit"]==B
  releases.append(sha(release))
  receipt=json.loads((proof/"exact-import.json").read_text())
  assert receipt["base"]==BASE and receipt["bundleSha256"]==BUNDLE_SHA and receipt["evidenceCommit"]==EVIDENCE
  assert receipt["baseTree"]==BASE_TREE and receipt["manifestSha256"]==MANIFEST_SHA
  assert receipt["parts"]==[dict(name=n,bytes=z,sha256=h,gitBlob=g) for n,z,h,g in PARTS]
  assert receipt["commits"]==[dict(sha=A,tree=A_TREE,parent=BASE),dict(sha=B,tree=B_TREE,parent=A)]
  proofs.append(verify_reports(lane/"test-results",mode))
 assert len(set(sites))==len(set(releases))==1
 print("PASS optional exact independent fresh guest scoped qualification (not CI/restore/deploy): "+json.dumps({"site":sites[0].strip(),"lanes":proofs}),flush=True)

def main():
 p=argparse.ArgumentParser()
 p.add_argument("action",choices=["import","derive","run","union"])
 p.add_argument("--evidence-dir",type=Path,required=True)
 p.add_argument("--local-parts",type=Path)
 p.add_argument("--existing",action="store_true",help="Local verification only: already imported objects")
 p.add_argument("--mode",choices=MODES)
 p.add_argument("--derive-root",type=Path,default=Path.cwd())
 p.add_argument("--derive-output",type=Path)
 args=p.parse_args()
 dest=args.evidence_dir.resolve();dest.mkdir(parents=True,exist_ok=True)
 if args.action=="union":
  verify_union(dest)
 elif args.action=="import":
  if not args.existing:
   assert git("rev-parse","HEAD")==BASE and git("status","--porcelain")==""
  exact_import(dest,args.local_parts,args.existing)
  if not args.existing:
   run("git","checkout","--detach",B)
   assert git("rev-parse","HEAD")==B and git("rev-parse","HEAD^{tree}")==B_TREE
 elif args.action=="derive":
  assert args.derive_output is not None
  derive(args.derive_root,args.derive_output)
 else:
  assert args.mode and git("rev-parse","HEAD")==B and git("rev-parse","HEAD^{tree}")==B_TREE
  assert git("status","--porcelain")=="" and not Path("test-results").exists()
  site=subprocess.check_output(["python3",".github/scripts/pages_ci.py","fingerprint"],text=True).strip()
  assert site.startswith("site=") and len(site)==69
  release=Path(".build/site/release.json").read_bytes()
  assert json.loads(release)["commit"]==B
  (dest/"release.json").write_bytes(release)
  (dest/"site-before.txt").write_text(site+"\n")
  out=Path("tests")
  generated=[out/".p2-qualification.cjs",out/".p2-qualification-plan.cjs"]
  assert not any(f.exists() for f in generated)
  try:
   derive(Path.cwd(),out)
   actual={str(f):sha(f.read_bytes()) for f in generated}
   assert actual==DERIVED
   (dest/"derived-shas.json").write_text(json.dumps(actual,indent=2)+"\n")
   run("node","--check",str(generated[0]))
   run("node","--check",str(generated[1]))
   run("node",str(generated[0]),"c",args.mode)
   print("Scoped raw evidence:",json.dumps(verify_reports(Path("test-results"),args.mode)),flush=True)
   after=subprocess.check_output(["python3",".github/scripts/pages_ci.py","verify-site"],text=True,env={**os.environ,"EXPECTED_SITE":site[5:]}).strip()
   assert after==site
   (dest/"site-after.txt").write_text(after+"\n")
  finally:
   for f in generated:f.unlink(missing_ok=True)
  assert git("status","--porcelain")==""
  print("PASS optional actual guest scope only; no deployment or comprehensive CI substitute",flush=True)

if __name__=="__main__":main()
