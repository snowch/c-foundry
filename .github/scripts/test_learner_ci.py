"""Required learner static/transport controls. Synthetic receipts are never guest proof."""
import copy
import hashlib
import os
import shutil
import subprocess
import json
from pathlib import Path, PurePosixPath
import tempfile
import tarfile
import unittest
from unittest.mock import patch
import learner_ci as ci
from pages_ci import JOB_NAMES,SITE_JOBS,file_sha

class LearnerCI(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.repo=Path.cwd();cls.value=ci.lock(cls.repo)
        cls.identity={"commit":"a"*40,"tree":"b"*40,"plan":"c"*64}
        cls.run_id="123";cls.attempt=2

    def builder(self,attempt=None,run=None):
        a=attempt or self.attempt;r=run or self.run_id
        return {"site":"d"*64,"receipt":"e"*64,"plan":self.identity["plan"],"commit":self.identity["commit"],"artifact":ci.artifact_name(r,a)}

    def needs(self):
        b=self.builder();d={ci.BUILDER:{"result":"success","outputs":b}}
        for r,j in ci.JOBS.items():d[j]={"result":"success","outputs":{**b,"coverage":ci.coverage(self.value,r),"evidence":"f"*64}}
        return d

    def test_exact_reviewed_source_inventory_and_plan(self):
        self.assertEqual(self.value["full"],ci.FULL)
        self.assertEqual(len(set(ci.ROLES)),11)
        self.assertEqual(ci.ROLES[7:],("continuity","restored1","restored2","restored3"))
        self.assertEqual(ci.PREDECESSOR,{**{r:"prepare" for r in ("part6","part11a","part11b","part11c","part11d")},
                                         **{r:"continuity" for r in ("restored1","restored2","restored3")}})
        shards=json.loads(subprocess.check_output(["node","-e","const c=require('./.github/scripts/learner/continuity-runtime.cjs');c.verifyShards();console.log(JSON.stringify(c.restoredShards))"],cwd=self.repo))
        self.assertEqual([(s["name"],s["projects"]) for s in shards],[(r,self.value["roles"][r]["projects"]) for r in ("restored1","restored2","restored3")])
        self.assertEqual(sum(self.value["roles"][r]["links"] for r in ("restored1","restored2","restored3")),17)
        self.assertEqual(sum(self.value["roles"][r]["tus"] for r in ("restored1","restored2","restored3")),166)
        self.assertEqual(ci.ROLES[1:7],("part5","part6","part11a","part11b","part11c","part11d"))
        self.assertEqual(sum(self.value["roles"][r]["links"] for r in ci.ROLES[1:7]),60)
        self.assertEqual(sum(self.value["roles"][r]["tus"] for r in ci.ROLES[1:7]),605)
        lanes=[self.value["roles"][r] for r in ci.ROLES[1:7]]
        self.assertEqual([(x["start"],x["end"]) for x in lanes],[(0,3),(3,8),(8,11),(11,13),(13,15),(15,16)])
        self.assertEqual(self.value["roles"]["prepare"]["prefixes"],[x["start"] for x in lanes[1:]])
        owner="part11c/tinydb-journal-owner-framed-guest.json"
        self.assertEqual([r for r in ci.ROLES[1:7] if owner.replace("part11c",r) in ci.role_files(r,self.value)],["part11c"])
        with patch.object(ci,"LOCK_SHA256","0"*64),self.assertRaises(ValueError):ci.lock(self.repo)
        original=ci.file_sha
        with patch.object(ci,"file_sha",side_effect=lambda p:"0"*64 if str(p).endswith("tests/self-hosted-linux.cjs") else original(p)):
            with self.assertRaises(ValueError):ci.lock(self.repo)
        self.assertEqual(self.value["inventory"]["files"],1532)

    def test_continuity_exact_current_whole_work_shape_and_raw_markers(self):
        bundle=self.repo/ci.SOURCE_ARCHIVE
        identity={"bundle_sha256":file_sha(bundle),"inventory_sha256":self.value["inventory"]["sha256"]}
        env=ci.environment(self.repo,identity)
        # Independently enumerate canonical names and the fixed generated paths, not guest observations.
        with tarfile.open(bundle,'r:gz') as t:
            source={m.name.removeprefix('c-foundry/') for m in t if m.isfile()}
        projects=('tinydb','tinydb-query','tinydb-persistence','tinydb-pager','tinydb-index','tinydb-planner',
                  'tinydb-recovery','tinydb-app','tinydb-column','tinydb-analytics','tinydb-operators',
                  'tinydb-transaction','tinydb-coordinator','tinydb-versions','tinydb-journal','tinydb-journal-owner','tinydb-service')
        generated={f'.build/projects/{project}/student/tests' for project in projects}|{
            '.build/native/counter','.build/clang-bridge/counter','tools/__pycache__/project_profile.cpython-312.pyc'}
        self.assertEqual(len(generated),20)
        self.assertFalse(source&generated)
        self.assertEqual(len(source),self.value['inventory']['files'])
        dirs={p for name in source|generated for p in PurePosixPath(name).parents}
        script=r'''const a=require('node:assert/strict'), c=require('./.github/scripts/learner/continuity-runtime.cjs');
const n=Number(process.argv[1]), d=Number(process.argv[2]), digest='a'.repeat(64), m={fullState:digest,archive:'b'.repeat(64)};
const good='CONTINUITY_FULL '+digest+' '+n+' '+d;
a.deepEqual(c.expectedFullShape(),{files:n,dirs:d});
a.deepEqual(c.verifyFullState([good],digest),{state:digest,files:n,dirs:d});
const bad=['CONTINUITY_FULL '+digest+' 1485 297','CONTINUITY_FULL '+digest+' '+(n-1)+' '+d,'CONTINUITY_FULL '+digest+' '+(n+1)+' '+d,'CONTINUITY_FULL '+digest+' '+n+' '+(d-1),'CONTINUITY_FULL '+digest+' '+n+' '+(d+1),'CONTINUITY_FULL '+'c'.repeat(64)+' '+n+' '+d];
for(const [label,,marker] of c.continuityControls(m).filter(x=>x[0]==='continuity_before_export'||x[0]==='continuity_after_restore')){
 a.equal(marker,good);c.verifyContinuityMarker(label,[good],marker);
 for(const lines of [[],[good,good],[good,'CONTINUITY_FULL malformed'],...bad.map(x=>[x])]){
  a.throws(()=>c.verifyFullState(lines,digest));a.throws(()=>c.verifyContinuityMarker(label,lines,marker));
 }
}'''
        subprocess.run(['node','-e',script,str(len(source|generated)),str(len(dirs))],env=env,check=True)
        # Refuse stale/unbound current canonical identity before deriving any expectation.
        for key in identity:
            wrong={**identity,key:'0'*64}
            result=subprocess.run(['python3','-B','.github/scripts/learner/full_archive.py',str(bundle),'--expected-shape'],
                                  env=ci.environment(self.repo,wrong),capture_output=True)
            self.assertNotEqual(result.returncode,0)
            self.assertEqual(result.stdout,b'')

    def test_exact_checkpoint_margin_in_live_generated_and_raw_roles(self):
        identity={'bundle_sha256':file_sha(self.repo/ci.SOURCE_ARCHIVE),'inventory_sha256':self.value['inventory']['sha256']}
        env=ci.environment(self.repo,identity)
        script=r'''const a=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const range=require('./.github/scripts/learner/range-runtime.cjs'),continuity=require('./.github/scripts/learner/continuity-runtime.cjs'),raw=require('./.github/scripts/learner/raw-integrity.cjs');
const live=require('./tests/local-continuity-evidence.generated.cjs'),{framedCommand,captureStage}=require('./tests/cache-geometry-guest-evidence.cjs');
const plans=range.lanePlans.flatMap(p=>range.laterFramePlans(p)).flatMap(x=>x.stages), selected=continuity.plans().flatMap(x=>x.stages);
a.deepEqual(plans.filter(x=>x[1]===360000).map(x=>x[0]).sort(),['checkpoint7_edited','checkpoint11_edited_clang','checkpoint13_starter_clang','checkpoint13_edited_clang','checkpoint14_starter_clang','checkpoint14_edited_clang','checkpoint15_starter_clang','checkpoint15_edited_clang','journal_owner_edited_clang','checkpoint16_starter_gcc','checkpoint16_edited_gcc'].sort());
a.deepEqual(selected.filter(x=>x[1]===360000).map(x=>x[0]).sort(),['checkpoint11_edited_clang','checkpoint13_edited_clang','checkpoint14_edited_clang','checkpoint15_edited_clang','journal_owner_edited_clang'].sort());
a.deepEqual(plans.filter(x=>x[1]===480000).map(x=>x[0]).sort(),['checkpoint16_edited_clang','checkpoint16_starter_clang']);
a.deepEqual(selected.filter(x=>x[1]===480000).map(x=>x[0]),['checkpoint16_edited_clang']);
a.deepEqual(raw.restoredPlan().filter(x=>x.timeout!==30000&&x.timeout!==240000).map(x=>[x.label,x.timeout,x.fields]),[['restored_contract_tinydb-service',360000,{project:'tinydb-service',phase:'contract'}]]);
const wanted=(rows,label,t,continuity=false)=>{const row=rows.find(x=>x[0]===label);a.equal(row[1],t);return raw.entry(label,row[1],raw.lateFields(label,continuity));};
const combined=wanted(plans,'checkpoint7_edited',360000),single=wanted(selected,'checkpoint7_edited',240000,true);
a.deepEqual(combined.fields,{project:'tinydb-recovery',phase:'edited'});a.deepEqual(single.fields,{project:'tinydb-recovery',phase:'edited',compiler:'clang'});
const checks=[combined,single,wanted(plans,'checkpoint7_clang',240000),wanted(plans,'checkpoint15_starter_clang',360000),wanted(plans,'checkpoint15_edited_clang',360000),wanted(selected,'checkpoint15_edited_clang',360000,true),wanted(plans,'checkpoint15_starter_gcc',240000),wanted(plans,'checkpoint15_edited_gcc',240000),wanted(plans,'checkpoint14_edited_clang',360000),wanted(plans,'checkpoint14_starter_clang',360000),wanted(plans,'checkpoint11_edited_clang',360000),wanted(plans,'checkpoint11_starter_clang',240000),wanted(plans,'checkpoint16_starter_gcc',360000),wanted(plans,'checkpoint16_edited_gcc',360000),wanted(plans,'checkpoint16_starter_clang',480000),wanted(plans,'checkpoint16_edited_clang',480000),wanted(selected,'checkpoint16_edited_clang',480000,true),wanted(selected,'checkpoint14_edited_clang',360000,true),wanted(selected,'checkpoint11_edited_clang',360000,true)];
for(const expect of checks){const {label,timeout,fields}=expect,f=framedCommand('TINYDB_'+label,'a'.repeat(32),'true'),capture=captureStage({begin:f.begin,end:f.end,limit:65536,transcript:f.begin+'\r\nEXPECTED\r\n'+f.end+'0\r\n'});const stage={...fields,label,timeout,begin:f.begin,end:f.end,exitCode:0,elapsedMs:1,capture,transcriptTail:'unit'};a.deepEqual(raw.verifyFrame(stage,expect,new Set()),['EXPECTED']);
 for(const bad of [{...stage,timeout:timeout===240000?360000:timeout===480000?360000:240000},{...stage,label:label+'_wrong'},{...stage,phase:'wrong'},{...stage,compiler:'wrong'},{...stage,project:'wrong'}])a.throws(()=>raw.verifyFrame(bad,expect,new Set()));
}
(async()=>{const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'foundry-checkpoint-margin-'));try{
 const report={stages:[],lastCompleted:null};let sends=0,waits=0;
 const frame={async waitForFunction(fn,markers,options){waits++;a.equal(options.timeout,240000);const text='PASS TinyDB checkpoint 7: all replay prefixes, atomic rejection and new snapshot',transcript=markers.begin+'\r\n'+text+'\r\n'+markers.end+'0\r\n';return {jsonValue:async()=>fn({...markers,transcript}),dispose:async()=>{}};},async evaluate(){return 'unit';}};
 await live.verifyCheckpoint7(async command=>{sends++;a.match(command,/make project PROJECT=tinydb-recovery CC=clang/);a.doesNotMatch(command,/CC=gcc/);},frame,report,path.join(tmp,'unit.json'),'continuity');
 a.equal(sends,1);a.equal(waits,1);a.equal(report.stages[0].timeout,240000);a.equal(report.stages[0].compiler,'clang');
 await a.rejects(live.runTinydbStage(async()=>a.fail('wrong identity must not send'),{}, {stages:[]},'checkpoint7_edited','true',240000,{project:'tinydb-recovery',phase:'edited'},path.join(tmp,'bad.json')),/single-Clang continuity recovery frame identity/);
 console.log('PASS exact named checkpoint margins, generated single CP7 remains240, raw stale/label/phase/compiler/project negative controls (unit)');
 }finally{await fs.rm(tmp,{recursive:true,force:true});}})().catch(e=>{console.error(e);process.exitCode=1});'''
        with ci.generated(self.repo,env):
            subprocess.run(['node','-e',script],env=env,check=True)

    def test_generated_exact_helpers_cleanup_and_dynamic_bundle(self):
        bundle=self.repo/ci.SOURCE_ARCHIVE
        identity={"bundle_sha256":file_sha(bundle),"inventory_sha256":self.value["inventory"]["sha256"]}
        before={name:file_sha(self.repo/name) for name in self.value["sources"]}
        with ci.generated(self.repo,ci.environment(self.repo,identity)):
            self.assertTrue(all((self.repo/"tests"/n).is_file() for n in ci.GENERATED))
        self.assertTrue(all(not (self.repo/"tests"/n).exists() for n in ci.GENERATED))
        with self.assertRaises(RuntimeError):
            with ci.generated(self.repo,ci.environment(self.repo,identity)):raise RuntimeError("unit failure")
        self.assertTrue(all(not (self.repo/"tests"/n).exists() for n in ci.GENERATED))
        self.assertEqual(before,{name:file_sha(self.repo/name) for name in self.value["sources"]})

    def test_sidecar_exact_site_bundle_and_producer_nonce(self):
        # Tiny synthetic release for original independent site oracle, not a
        # real course or guest build. Actual canonical bundle bytes are copied.
        with tempfile.TemporaryDirectory() as tmp:
            repo=Path(tmp);bundle=repo/ci.SOURCE_ARCHIVE;bundle.parent.mkdir(parents=True)
            shutil.copyfile(self.repo/ci.SOURCE_ARCHIVE,bundle)
            site=repo/".build/site";site.mkdir(parents=True)
            release_id="8"*64;name="assets/c-foundry-browser.tar.gz";data=bundle.read_bytes()
            for relative in (name,"releases/"+release_id+"/"+name):
                p=site/relative;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(data)
            m={"schema":1,"id":release_id,"commit":self.identity["commit"],"bytes":len(data),
                "files":[{"path":name,"bytes":len(data),"sha256":hashlib.sha256(data).hexdigest()}]}
            text=json.dumps(m)
            (site/"release.json").write_text(text);(site/"releases"/release_id/"release.json").write_text(text)
            (site/"sw.js").write_text("// unit only")
            archive=repo/"unit.tar";archive.write_text("unit")
            outputs=self.builder();outputs["site"]=ci.fingerprint(site,self.identity["commit"])
            producer={**self.identity,"schema":1,"site":outputs["site"],"run_id":self.run_id,
                "producer_attempt":self.attempt,"artifact":outputs["artifact"],"tar_sha256":file_sha(archive),"nonce":"1"*64}
            side=ci.sidecar(repo,self.value,self.identity,producer,outputs,archive)
            self.assertEqual(side["bundle_sha256"],file_sha(bundle));self.assertEqual(side["tar_bytes"],archive.stat().st_size)
            self.assertEqual(side["release_sha256"],file_sha(site/"release.json"))
            self.assertEqual(side["worker_sha256"],file_sha(site/"sw.js"))
            self.assertNotEqual(side["nonce"],ci.sidecar(repo,self.value,self.identity,{**producer,"nonce":"2"*64},outputs,archive)["nonce"])
            with self.assertRaises(ValueError):ci.sidecar(repo,self.value,self.identity,producer,{**outputs,"site":"0"*64},archive)
            bundle.write_bytes(data+b"changed")
            with self.assertRaises(ValueError):ci.sidecar(repo,self.value,self.identity,producer,outputs,archive)

    def test_exact_raw_profile_keys_types_roles(self):
        subprocess.run(["node",".github/scripts/learner/profile-schema-test.cjs"],check=True)

    def test_current_dependencies_fail_closed(self):
        good=self.needs();self.assertEqual(ci.verify_dependencies(good,self.identity,self.value,self.run_id,self.attempt),self.builder())
        for key in good:
            bad=copy.deepcopy(good);bad.pop(key)
            with self.assertRaises(ValueError):ci.verify_dependencies(bad,self.identity,self.value,self.run_id,self.attempt)
        for status in ("failure","cancelled","skipped"):
            for key in good:
                bad=copy.deepcopy(good);bad[key]["result"]=status
                with self.assertRaises(ValueError):ci.verify_dependencies(bad,self.identity,self.value,self.run_id,self.attempt)
        bad=copy.deepcopy(good);bad["unexpected"]={"result":"success"}
        with self.assertRaises(ValueError):ci.verify_dependencies(bad,self.identity,self.value,self.run_id,self.attempt)
        for outputs in (self.builder(1),self.builder(2,"124")):
            bad=copy.deepcopy(good);bad[ci.BUILDER]["outputs"]=outputs
            with self.assertRaises(ValueError):ci.verify_dependencies(bad,self.identity,self.value,self.run_id,self.attempt)

    def test_same_run_package_lineage_and_retry(self):
        def make(b):
            n={k:{"result":"success","outputs":{"site":b["site"]} if k in SITE_JOBS else {}} for k in JOB_NAMES}
            n["browser-checks"]["outputs"]=b
            n["guest-checks"]["outputs"]={**b,"coverage":ci.coverage(self.value)}
            return n
        for b in (self.builder(),self.builder(1)):
            good=make(b);ci.package_lineage(good,self.identity,self.value,self.run_id,self.attempt)
            for key,value in (("receipt","0"*64),("coverage","0"*64),("site","0"*64),("artifact",ci.artifact_name("999",1))):
                bad=copy.deepcopy(good);bad["guest-checks"]["outputs"][key]=value
                with self.assertRaises(ValueError):ci.package_lineage(bad,self.identity,self.value,self.run_id,self.attempt)
        bad=make(self.builder());bad["guest-checks"]["result"]="skipped"
        with self.assertRaises(ValueError):ci.package_lineage(bad,self.identity,self.value,self.run_id,self.attempt)

    def test_exact_raw_role_inventory_and_coherent_wrong_identity(self):
        # Tiny structural fixtures only: no actual browser/guest or outcomes.
        for role in ci.ROLES:
            with tempfile.TemporaryDirectory() as tmp:
                d=Path(tmp);builder=self.builder()
                producer={**self.identity,"schema":1,"site":builder["site"],"run_id":self.run_id,
                    "producer_attempt":self.attempt,"artifact":builder["artifact"],"tar_sha256":"1"*64,"nonce":"2"*64}
                for name in ci.role_files(role,self.value):
                    p=d/name;p.parent.mkdir(parents=True,exist_ok=True);p.write_text("synthetic control only")
                (d/"build.json").write_text(json.dumps(producer))
                builder["receipt"]=file_sha(d/"build.json")
                identity={"commit":builder["commit"],"site":builder["site"],"nonce":"3"*32,"unit_only":True}
                (d/"learner.json").write_text(json.dumps(identity))
                actual=d/role/"receipt.json";actual.write_text(json.dumps({"commit":identity["commit"],"site":identity["site"],"run":identity["nonce"]}))
                def reseal():
                    file=d/ci.RECEIPT
                    if file.exists():file.unlink()
                    file.write_text(json.dumps(ci.receipt_data(d,role,self.value,identity,builder,receipt_present=False)))
                    return {**builder,"coverage":ci.coverage(self.value,role),"evidence":file_sha(file)}
                outputs=reseal()
                def check(out=outputs):ci.verify_role(d,role,self.value,identity,builder,out,self.identity,self.run_id,self.attempt)
                check()
                bad={**outputs,"coverage":"0"*64}
                with self.assertRaises(ValueError):check(bad)
                old=(d/"runner.log").read_bytes();(d/"runner.log").write_bytes(b"tampered")
                with self.assertRaises(ValueError):check()
                (d/"runner.log").write_bytes(old)
                extra=d/"unexpected";extra.write_text("wrong")
                with self.assertRaises(ValueError):check()
                extra.unlink()
                (d/"runner.log").unlink();(d/"runner.log").symlink_to("build.json")
                with self.assertRaises(ValueError):check()
                (d/"runner.log").unlink();(d/"runner.log").write_bytes(old)
                actual.write_text(json.dumps({"commit":identity["commit"],"site":identity["site"],"run":"9"*32}))
                new=reseal()
                with self.assertRaises(ValueError):check(new)

if __name__=="__main__":unittest.main()
