"""Local deterministic contract/mutation fixtures, never actual guest evidence."""
import argparse
import json
from pathlib import Path
import subprocess
import tempfile
import unittest
import qualification as q

class QualificationTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory()
  self.root=Path(self.tmp.name)
 def tearDown(self):self.tmp.cleanup()

 def test_derive_and_source_lock(self):
  source=self.root/"src"
  for name in q.LOCK:
   dst=source/name;dst.parent.mkdir(parents=True,exist_ok=True)
   dst.write_bytes(subprocess.check_output(["git","show",q.B+":"+name],cwd=REPO))
  out=self.root/"tests"; q.derive(source,out)
  for name,digest in q.DERIVED.items():
   f=self.root/name; self.assertEqual(q.sha(f.read_bytes()),digest)
   subprocess.run(["node","--check",str(f)],check=True)
  original=source/"tests/self-hosted-linux.cjs"
  original.write_bytes(original.read_bytes()+b"\n")
  with self.assertRaises(AssertionError):q.derive(source,out)

 def test_union_negative_controls(self):
  def put(path,value):path.write_text(json.dumps(value))
  for mode in q.MODES:
   lane=self.root/("p2ab-qualification-"+mode)
   proof=lane/"proof";res=lane/"test-results";proof.mkdir(parents=True);res.mkdir()
   site="site="+"a"*64+"\n"
   (proof/"site-before.txt").write_text(site);(proof/"site-after.txt").write_text(site)
   put(proof/"release.json",{"commit":q.B});put(proof/"derived-shas.json",q.DERIVED)
   put(proof/"exact-import.json",{"base":q.BASE,"baseTree":q.BASE_TREE,"evidenceCommit":q.EVIDENCE,
      "manifestSha256":q.MANIFEST_SHA,"bundleSha256":q.BUNDLE_SHA,
      "parts":[dict(name=n,bytes=s,sha256=h,gitBlob=g) for n,s,h,g in q.PARTS],
      "commits":[dict(sha=q.A,tree=q.A_TREE,parent=q.BASE),dict(sha=q.B,tree=q.B_TREE,parent=q.A)]})
   put(res/f"qualification-{mode}-journey.json",{"kind":"c","mode":mode,"expected":["bootstrap",mode],
      "completed":["bootstrap",mode],"stages":[{"name":key,"status":"success"} for key in ["bootstrap",mode]]})
   if mode=="simd-depth":labels=["simd_depth_gcc","simd_depth_clang"]
   elif mode=="performance-depth":labels=["performance_depth_gcc","performance_depth_clang"]
   else:
    labels=["qualification_edit_"+p for p in ("tinydb","tinydb-query","tinydb-persistence","tinydb-pager","tinydb-index","tinydb-planner","tinydb-recovery","tinydb-app","tinydb-column","tinydb-analytics","tinydb-operators","tinydb-transaction","tinydb-coordinator")]+["qualification_performance_depth"]
   frames={"stages":[{"label":label,"exitCode":0,"capture":{"exitCode":0,"lines":["SYNTHETIC fixture"]}} for label in labels]}
   if mode=="simd-depth":
    lines=["PASS independent original and edit: "+x for x in ("simd-compiler-3","simd-selection-3","simd-selection-4","simd-dispatch-4","simd-dispatch-5")]
    lines+=["Mode: guest O2 portable/guarded correctness","Independent AVX512F runtime capability: False","SKIP AVX512F specialized execution and specialized mutants: unavailable","PASS exhaustive live mask, raw wide mask, permutation, exact bounds and mutation controls","PASS native separate architecture caller/callee at -O2 guest","SKIP native SVE runtime: requires compatible AArch64 Linux host and compiler","PASS recorded full listing source hashes and available browser mirror","PASS compiler/SIMD depth native correctness"]
    lines+=["AVX512F limit="+str(n)+" capability=portable scalar packed-auto=0 packed-forced=0" for n in (0,1,-2147483648,2147483647)]
    for frame in frames["stages"]:frame["capture"]["lines"]=lines
   if mode=="performance-depth":
    lines=["PASS edited eight-stack, bounded look-ahead, positive denominator and strict raw-stack parser fixtures","PASS wrong bank negative control; different seeded bank result rejected","clock=none count-only","bank=1 checksum=1"]
    for frame in frames["stages"]:frame["capture"]["lines"]=lines
   if mode=="learner-count-only":
    (res/"qualification-edited").mkdir()
    lines=["Host: synthetic reference=False"]
    for name,digest in q.EDITED.items():
     ref="column-portable.c" if name=="column.c" else name
     content=subprocess.check_output(["git","show",q.B+":native/projects/tinydb/.reference/"+ref],cwd=REPO)
     marker="checkpoint" if name=="table.c" else name[:-2]
     (res/"qualification-edited"/name).write_bytes(content+f"\n/* {marker} verification edit */\n".encode())
     lines.append(name+" source SHA256: "+digest)
    lines+=["parallel_clock=none count-only","PASS wrong reported fresh-copy payload rejected by independent parser","clock=none count-only sizeof_DbApp=1"]
    lines+=["corpus="+str(n)+" queries_per_method=256" for n in (1,16,256)]
    lines+=["parallel_fixture_rows=9 method=parallel generation=7 repeats=4 two_jobs=4 count=5 sum=425 min=80 max=90"]*4
    lines+=["parallel_fixture_rows=3 method=parallel generation=7 repeats=4 two_jobs=0 count=2 sum=170 min=80 max=90"]*4
    frames["stages"][-1]["capture"]["lines"]=lines
   for n,frame in enumerate(frames["stages"]):
    prefix=f'__FOUNDRY_TINYDB_{frame["label"]}_{n:032x}:'
    frame["begin"]=prefix+"BEGIN";frame["end"]=prefix+"EXIT:"
    frame["capture"]["raw"]="\r\n".join([frame["begin"],*frame["capture"]["lines"],frame["end"]+"0"])+"\r\n"
   put(res/f"qualification-{mode}-frames.json",frames)
   put(res/f"qualification-{mode}-guest.json",{"scope":"optional current fresh guest; not full CI or archive restore",
        "blocked":[],"failed":[],"errors":[],"report":frames})
  q.verify_union(self.root)
  learner=self.root/"p2ab-qualification-learner-count-only"/"test-results"
  bad=learner/"qualification-edited"/"table.c";old=bad.read_bytes();bad.write_bytes(old+b"\n")
  with self.assertRaises(AssertionError):q.verify_union(self.root)
  bad.write_bytes(old)
  f=learner/"qualification-learner-count-only-frames.json";old=f.read_text()
  x=json.loads(old);x["stages"].pop();put(f,x)
  with self.assertRaises(AssertionError):q.verify_union(self.root)
  f.write_text(old)
  x=json.loads(old);x["stages"][-1]["capture"]["lines"].append(".reference/table.c source SHA256: bad");put(f,x)
  g=learner/"qualification-learner-count-only-guest.json";oldg=g.read_text();y=json.loads(oldg);y["report"]=x;put(g,y)
  with self.assertRaises(AssertionError):q.verify_union(self.root)
  f.write_text(old);g.write_text(oldg)
  wrong=self.root/"p2ab-qualification-simd-depth"/"proof"/"site-after.txt";wrong.write_text("site="+"b"*64+"\n")
  with self.assertRaises(AssertionError):q.verify_union(self.root)

if __name__=="__main__":
 p=argparse.ArgumentParser();p.add_argument("--repo",type=Path,required=True);args=p.parse_args();REPO=args.repo.resolve()
 unittest.main(argv=[__file__])
