"""Independent required reference artifact, same-run lineage and exact raw schema controls."""
import copy
import json
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest import mock

import reference_ci as r
from part_ci import artifact_name
from pages_ci import JOB_NAMES, SITE_JOBS, file_sha

ROOT = Path.cwd()
LOCK = r.load_lock(ROOT)
RUN, ATTEMPT = "123", 2


class PlanTests(unittest.TestCase):
    def test_exact_original_source_and_plan(self):
        self.assertEqual(tuple(LOCK["groups"]), r.GROUPS)
        self.assertEqual(sum(len(g["stages"]) for g in LOCK["groups"].values()), 34)
        self.assertEqual(sum(g["translation_units"] for g in LOCK["groups"].values()), 332)
        self.assertEqual([g["translation_units"] for g in LOCK["groups"].values()], [88, 92, 56, 96])
        stages = [s for g in LOCK["groups"].values() for s in g["stages"]]
        self.assertEqual(len({s["label"] for s in stages}), 34)
        self.assertEqual([s["label"] for s in stages if s["timeout"] == 360000],
                         ["checkpoint11_reference_gcc", "checkpoint11_reference_clang", "checkpoint13_reference_gcc", "checkpoint13_reference_clang", "checkpoint15_reference_clang", "journal_owner_reference_gcc", "journal_owner_reference_clang", "checkpoint16_reference_gcc"])
        self.assertEqual([s["label"] for s in stages if s["timeout"] == 480000], ["checkpoint16_reference_clang"])
        self.assertTrue(all(s["phase"] == "reference" for s in stages))
        self.assertEqual(len({r.coverage(LOCK, g) for g in r.GROUPS}), 4)
        # The current original full reference command/runner stays available;
        # groups are validated against its original full-prefix expected plan.
        subprocess.run(["node", "-e", '''
const a=require('./.github/scripts/reference_ci.cjs');
const l=a.loadLock(process.argv[1],process.argv[2]);
const {evidence,profile}=a.modules(process.cwd(),l,true);
a.validatePlan(l,evidence,profile);
''', str(r.LOCK), r.LOCK_SHA256], check=True)

    def test_exact_named_reference_watchdog_raw_frame_controls(self):
        # Synthetic raw frames only; the production validator must reject a
        # stale cap or contradictory identity, not infer timing from the guest.
        subprocess.run(['node','-e',r'''
const a=require('node:assert/strict'),ref=require('./.github/scripts/reference_ci.cjs'),{framedCommand,captureStage}=require('./tests/cache-geometry-guest-evidence.cjs');
const lock=ref.loadLock(process.argv[1],process.argv[2]), group='advanced-journal-service';
const rows=lock.groups[group].stages;
a.deepEqual(rows.map(x=>[x.label,x.timeout]),[['checkpoint15_reference_gcc',240000],['checkpoint15_reference_clang',360000],['journal_owner_reference_gcc',360000],['journal_owner_reference_clang',360000],['checkpoint16_reference_gcc',360000],['checkpoint16_reference_clang',480000]]);
const frames=rows.map((x,i)=>framedCommand('TINYDB_'+x.label,String(i+1).repeat(32),'true'));
const stages=rows.map((x,i)=>{const f=frames[i];return {...x,begin:f.begin,end:f.end,exitCode:0,elapsedMs:1,transcriptTail:'unit',capture:captureStage({begin:f.begin,end:f.end,limit:65536,transcript:f.begin+'\r\nEXPECTED\r\n'+f.end+'0\r\n'})};});
const last=stages.at(-1),report={stages,lastCompleted:{project:last.project,phase:last.phase,compiler:last.compiler,label:last.label,exitCode:0}},commands=frames.map(f=>({command:f.command}));
a.equal(ref.verifyFrames(lock,group,report,commands,captureStage).length,6);
const old={'checkpoint15_reference_clang':240000,'journal_owner_reference_gcc':240000,'checkpoint16_reference_gcc':240000,'checkpoint16_reference_clang':360000};
for(let i=0;i<stages.length;i++){const stage=stages[i];for(const mutant of [{timeout:old[stage.label]??(stage.timeout===240000?360000:480000)},{label:stage.label+'_wrong'},{project:'tinydb-versions'},{phase:'edited'},{compiler:stage.compiler==='gcc'?'clang':'gcc'}]){
 const wrong=structuredClone(report);Object.assign(wrong.stages[i],mutant);a.throws(()=>ref.verifyFrames(lock,group,wrong,commands,captureStage));
}}
console.log('PASS exact reference raw named watchdogs and stale cap/label/project/phase/compiler negative controls (unit only)');
const coordination='advanced-coordination-versions', coordinator=lock.groups[coordination].stages;
a.deepEqual(coordinator.map(x=>[x.label,x.timeout]),[['checkpoint13_reference_gcc',360000],['checkpoint13_reference_clang',360000],['checkpoint14_reference_gcc',240000],['checkpoint14_reference_clang',240000]]);
const coordinationFrames=coordinator.map((x,i)=>framedCommand('TINYDB_'+x.label,(i+7).toString(16).repeat(32),'true'));
const coordinationStages=coordinator.map((x,i)=>{const f=coordinationFrames[i];return {...x,begin:f.begin,end:f.end,exitCode:0,elapsedMs:1,transcriptTail:'unit',capture:captureStage({begin:f.begin,end:f.end,limit:65536,transcript:f.begin+'\r\nEXPECTED\r\n'+f.end+'0\r\n'})};});
const lastCoordination=coordinationStages.at(-1), coordinationReport={stages:coordinationStages,lastCompleted:{project:lastCoordination.project,phase:lastCoordination.phase,compiler:lastCoordination.compiler,label:lastCoordination.label,exitCode:0}},coordinationCommands=coordinationFrames.map(f=>({command:f.command}));
a.equal(ref.verifyFrames(lock,coordination,coordinationReport,coordinationCommands,captureStage).length,4);
for(const mutant of [{timeout:240000},{label:'checkpoint13_edited_gcc'},{project:'tinydb-versions'},{phase:'edited'},{compiler:'clang'},{exitCode:null},{capture:null},{capture:{...coordinationStages[0].capture,raw:coordinationStages[0].begin+'\r\nPASS TinyDB checkpoint 13: bounded copied queue, single writer, coherent snapshots and joined analytics\r\n'}}]){
 const wrong=structuredClone(coordinationReport);Object.assign(wrong.stages[0],mutant);a.throws(()=>ref.verifyFrames(lock,coordination,wrong,coordinationCommands,captureStage));
}
console.log('PASS exact CP13 reference GCC raw frame cap and unrelated CP14 caps; missing complete exit/footer remains rejected (unit only)');
''',str(r.LOCK),r.LOCK_SHA256],check=True)

    def test_exact_lock_mutation_fails_closed(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "lock.json"
            path.write_text(r.LOCK.read_text() + "\n")
            with mock.patch.object(r, "LOCK", path):
                with self.assertRaisesRegex(ValueError, "independent exact review"):
                    r.load_lock(ROOT)

    def test_exact_raw_schema(self):
        # Controlled synthetic record only; actual raw evidence is validated
        # in real lane/union, not cached in the source or used to pass a gate.
        subprocess.run(["node", "-e", r'''
const assert=require('node:assert/strict'),a=require('./.github/scripts/reference_ci.cjs');
const row={compile_exit:0,compile_link_ms:1,compiler:['gcc'],flags:['-std=c17'],
 input_sha256:{'x.c':'a'.repeat(64)},inputs:['x.c'],project:'tinydb',
 project_header_sha256:{'x.h':'b'.repeat(64)},reference:true,sanitize:false,schema:1,test_exit:0,test_run_ms:0};
const raw=x=>JSON.stringify(x)+'\n';
a.verifyRawReferenceSchema(raw(row));
for(const mutation of [
 x=>x.learner_object_trial={schema:1,mode:'objects',linked:true},
 x=>x.object_reuse={schema:1}, x=>x.unknown='extension',
 x=>delete x.sanitize, x=>x.reference=false, x=>x.sanitize=true,
 x=>x.compile_link_ms='1', x=>x.test_exit=1, x=>x.compiler=['wrong'],
 x=>x.input_sha256={'x.c':'wrong'}
]){
 const copy=structuredClone(row);mutation(copy);
 assert.throws(()=>a.verifyRawReferenceSchema(raw(copy)));
}
console.log('PASS exact current reference raw schema negative controls');
'''], check=True)


class ReceiptTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name) / "ranges"
        self.root.mkdir()
        self.identity = {"commit": "a"*40, "tree": "b"*40, "plan": "c"*64}
        self.producer = {**self.identity, "schema": 1, "site": "d"*64, "tar_sha256": "e"*64,
                         "nonce": "f"*64, "run_id": RUN, "producer_attempt": ATTEMPT,
                         "artifact": artifact_name(RUN, ATTEMPT)}
        self.needs = {r.BUILDER: {"result": "success", "outputs": {}}}
        self.dirs = {}
        for group in r.GROUPS:
            d = self.root / r.evidence_name(group, RUN, ATTEMPT)
            d.mkdir()
            self.dirs[group] = d
            for name in r.RAW_FILES:
                if name == "reference-build.json":
                    r.write_json(d/name, self.producer)
                else:
                    # Synthetic transport identity only; actual Node oracle is
                    # deliberately not bypassed by this fixture in production.
                    (d/name).write_text(group+" "+name)
        self.builder = {"site": self.producer["site"], "receipt": file_sha(self.dirs[r.GROUPS[0]]/"reference-build.json"),
                        "plan": self.identity["plan"], "commit": self.identity["commit"], "artifact": self.producer["artifact"]}
        self.needs[r.BUILDER]["outputs"] = self.builder
        for group, d in self.dirs.items():
            r.write_json(d/r.RECEIPT, r.raw_receipt(d, self.producer, self.builder, group, LOCK))
            self.needs[r.JOBS[group]] = {"result": "success", "outputs": {**self.builder,
                "coverage": r.coverage(LOCK, group), "evidence": file_sha(d/r.RECEIPT)}}

    def verify(self, needs=None, run=RUN, attempt=ATTEMPT, root=None):
        return r.verify_receipts(root or self.root, self.needs if needs is None else needs,
                                 self.identity, LOCK, run, attempt)

    def test_exact_current_attempt_receipts(self):
        builder, dirs = self.verify()
        self.assertEqual(builder, self.builder)
        self.assertEqual(dirs, self.dirs)
        # An actual newly executing reference role cannot use an inherited
        # producer even if the old site bytes and all raw artifacts match.
        with self.assertRaisesRegex(ValueError, "current attempt producer"):
            self.verify(attempt=ATTEMPT+1)
        with self.assertRaises(ValueError):
            self.verify(run="456")
        with self.assertRaises(ValueError):
            self.verify(attempt=ATTEMPT-1)

    def test_missing_extra_failed_skipped_cancelled_dependency(self):
        for name in self.needs:
            with self.assertRaises(ValueError):
                self.verify({k:v for k,v in self.needs.items() if k != name})
            for result in ("failure", "cancelled", "skipped", ""):
                with self.assertRaises(ValueError):
                    self.verify({**self.needs, name: {**self.needs[name], "result": result}})
        with self.assertRaises(ValueError):
            self.verify({**self.needs, "unreviewed": {"result":"success"}})

    def test_wrong_lane_site_coverage_evidence_or_producer(self):
        name = r.JOBS[r.GROUPS[0]]
        for key in ("site", "receipt", "plan", "commit", "artifact", "coverage", "evidence"):
            changed = copy.deepcopy(self.needs)
            changed[name]["outputs"][key] = "wrong"
            with self.assertRaises(ValueError):
                self.verify(changed)
        changed = copy.deepcopy(self.needs)
        changed[name]["outputs"] = changed[r.JOBS[r.GROUPS[1]]]["outputs"]
        with self.assertRaises(ValueError):
            self.verify(changed)

    def test_raw_tamper_extra_directory_and_symlink(self):
        extra = self.root/"unknown";extra.mkdir()
        with self.assertRaisesRegex(ValueError, "unexpected reference artifact"):
            self.verify()
        extra.rmdir()
        group = r.GROUPS[0]; d = self.dirs[group]; raw = d/r.RAW_FILES[0]
        original = raw.read_bytes();raw.write_bytes(b"tampered")
        with self.assertRaisesRegex(ValueError, "receipt/raw evidence"):
            self.verify()
        raw.unlink(); target=d/"other";target.write_bytes(original);raw.symlink_to(target)
        with self.assertRaisesRegex(ValueError, "linked reference evidence"):
            self.verify()
        alias=self.root.parent/"linked-root";alias.symlink_to(self.root)
        with self.assertRaisesRegex(ValueError, "linked reference artifact root"):
            self.verify(root=alias)
        parent_alias=self.root.parent/"linked-parent";parent_alias.symlink_to(self.root.parent)
        with self.assertRaisesRegex(ValueError, "linked reference artifact root"):
            self.verify(root=parent_alias/self.root.name)

    def test_coherent_wrong_producer_receipt_rejected(self):
        group=r.GROUPS[0]; d=self.dirs[group]; producer=d/"reference-build.json"
        producer.unlink(); evil={**self.producer,"nonce":"0"*64};r.write_json(producer,evil)
        receipt=d/r.RECEIPT;receipt.unlink();r.write_json(receipt,r.raw_receipt(d,evil,self.builder,group,LOCK))
        changed=copy.deepcopy(self.needs)
        changed[r.JOBS[group]]["outputs"]["evidence"]=file_sha(receipt)
        with self.assertRaisesRegex(ValueError, "trusted producer output"):
            self.verify(changed)

    def test_failed_actual_process_preserves_raw_log(self):
        adapter=self.root.parent/"failure.cjs";adapter.write_text('console.log("partial process fixture");process.exitCode=3;')
        log=self.root.parent/"actual.log"
        with mock.patch.object(r,"ADAPTER",adapter):
            with self.assertRaises(subprocess.CalledProcessError):
                r.actual_runner(self.root.parent,r.GROUPS[0],log)
        self.assertEqual(log.read_text(),"partial process fixture\n")


class PackageLineageTests(unittest.TestCase):
    def setUp(self):
        self.identity={"commit":"a"*40,"tree":"b"*40,"plan":"c"*64}
        self.builder={"site":"d"*64,"receipt":"e"*64,"commit":self.identity["commit"],
                      "plan":self.identity["plan"],"artifact":artifact_name(RUN,ATTEMPT)}
        self.needs={name:{"result":"success"} for name in JOB_NAMES}
        for name in SITE_JOBS:
            self.needs[name]["outputs"]={"site":self.builder["site"]}
        self.needs["browser-checks"]["outputs"]=self.builder
        self.needs["guest-reference-checks"]["outputs"]={**self.builder,"coverage":r.coverage(LOCK)}

    def verify(self, needs=None, run=RUN, attempt=ATTEMPT):
        r.verify_package_lineage(self.needs if needs is None else needs,self.identity,LOCK,run,attempt)

    def test_current_and_unrelated_same_run_failed_only_retry(self):
        self.verify()
        # Already successful aggregate contexts can be inherited by GitHub
        # when an unrelated job fails, only with the SAME producer lineage.
        self.verify(attempt=ATTEMPT+1)

    def test_mixed_producer_coverage_and_wrong_run_rejected(self):
        for field in ("receipt","plan","commit","artifact","coverage"):
            changed=copy.deepcopy(self.needs)
            changed["guest-reference-checks"]["outputs"][field]="wrong"
            with self.assertRaises(ValueError):
                self.verify(changed)
        changed=copy.deepcopy(self.needs)
        changed["browser-checks"]["outputs"]["receipt"]="0"*64
        changed["browser-checks"]["outputs"]["artifact"]=artifact_name(RUN,ATTEMPT+1)
        with self.assertRaises(ValueError):
            self.verify(changed,attempt=ATTEMPT+1)
        with self.assertRaises(ValueError):
            self.verify(run="999")

    def test_original_ten_context_nine_site_gate_retained(self):
        changed=copy.deepcopy(self.needs)
        changed["guest-checks"]["result"]="skipped"
        with self.assertRaises(ValueError):self.verify(changed)
        changed=copy.deepcopy(self.needs)
        changed["guest-os-gcc-checks"]["outputs"]["site"]="0"*64
        with self.assertRaises(ValueError):self.verify(changed)
        changed=copy.deepcopy(self.needs);del changed["static-checks"]
        with self.assertRaises(ValueError):self.verify(changed)


if __name__ == "__main__":
    unittest.main(verbosity=2)
