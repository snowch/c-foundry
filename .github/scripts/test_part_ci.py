"""Independent part mapping, immutable build transfer and aggregate negative controls."""
import copy
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import tarfile
import tempfile
import unittest
from unittest import mock

import part_ci as p
from pages_ci import command_plan

SCRIPTS = json.loads(Path("package.json").read_text())["scripts"]


class PlanTests(unittest.TestCase):
    def test_exact_current_union_and_owner(self):
        plan = p.part_plan(SCRIPTS)
        reviewed = p.read_manifest()
        baseline = reviewed["lanes"]
        self.assertEqual(reviewed["hub_children"], [
            ["node", "tests/hub-selection.cjs"],
            ["node", "tests/lab-hub.cjs"],
            ["node", "tests/navigation.cjs"],
            ["node", "tests/learning-paths-browser.cjs"],
        ])
        self.assertEqual(sum(len(v["source"]) for v in baseline.values()), 76)
        self.assertEqual(sum(len(v["browser"]) for v in baseline.values()), 49)
        for name, counts in zip(p.LANES, ((2, 2), (11, 11), (1, 10), (62, 26))):
            self.assertEqual(tuple(len(baseline[name][k]) for k in ("source", "browser")), counts)
        self.assertCountEqual([cmd for lane in plan.values() for cmd in lane["source"]],
                              p.literal_commands(SCRIPTS["test"]))
        self.assertCountEqual([cmd for lane in plan.values() for cmd in lane["browser"]],
                              command_plan(SCRIPTS)["browser-checks"])
        self.assertIn(["node", "tests/course-contents-default-browser.cjs"], plan[p.LANES[-1]]["browser"])
        self.assertIn(["npm", "run", "test:hub"], plan[p.LANES[-1]]["browser"])
        self.assertEqual(sum(l["browser"].count(["npm", "run", "test:hub"]) for l in plan.values()), 1)
        self.assertEqual(p.literal_commands(SCRIPTS["test:hub"]), reviewed["hub_children"])

    def test_new_literal_commands_covered_in_shared_lane(self):
        added = {**SCRIPTS, "test": SCRIPTS["test"] + " && node tests/new-source.cjs",
                 "test:browser": SCRIPTS["test:browser"] + " && node tests/new-browser.cjs"}
        plan = p.part_plan(added)
        self.assertIn(["node", "tests/new-source.cjs"], plan[p.LANES[-1]]["source"])
        self.assertIn(["node", "tests/new-browser.cjs"], plan[p.LANES[-1]]["browser"])
        self.assertNotEqual(p.digest_json(p.execution_plan(added)), p.digest_json(p.execution_plan(SCRIPTS)))

    def test_missing_duplicate_and_unmapped_commands(self):
        mutants = [
            {**SCRIPTS, "test": SCRIPTS["test"].replace(" && node tests/part2.cjs", "")},
            {**SCRIPTS, "test:browser": SCRIPTS["test:browser"].replace(" && node tests/course-contents-default-browser.cjs", "")},
            {**SCRIPTS, "test": SCRIPTS["test"] + " && node tests/part1.cjs"},
            {**SCRIPTS, "test:browser": SCRIPTS["test:browser"] + " && node tests/shared-browser.cjs"},
            {**SCRIPTS, "test": SCRIPTS["test"].replace("architecture-audit.cjs --check", "architecture-audit.cjs")},
            {**SCRIPTS, "test": SCRIPTS["test"] + " && echo skip"},
            {**SCRIPTS, "test:browser": SCRIPTS["test:browser"] + " && npm run other"},
            {**SCRIPTS, "test:hub": SCRIPTS["test:hub"] + " && node tests/part1.cjs"},
            {**SCRIPTS, "test:hub": SCRIPTS["test:hub"] + " && node tests/new-hub.cjs"},
            {**SCRIPTS, "test:hub": SCRIPTS["test:hub"].split(" && ")[0]},
            {**SCRIPTS, "test:hub": SCRIPTS["test:hub"].replace(" && node tests/lab-hub.cjs", "")},
            {**SCRIPTS, "test:hub": SCRIPTS["test:hub"].replace("tests/lab-hub.cjs", "tests/new-hub.cjs")},
            {**SCRIPTS, "test:hub": " && ".join(reversed(SCRIPTS["test:hub"].split(" && ")))},
            {**SCRIPTS, "pretest:hub": "node tests/skip.cjs"},
            {**SCRIPTS, "posttest": "node tests/skip.cjs"},
            {**SCRIPTS, "test:linux": "node tests/self-hosted-linux.cjs c tinydb-learner"},
        ]
        for scripts in mutants:
            self.assertNotEqual(scripts, SCRIPTS)
            with self.assertRaises(ValueError):
                p.part_plan(scripts)

    def test_expanded_hub_identity_bound_to_plan_and_shared_coverage(self):
        plan = p.execution_plan(SCRIPTS)
        changed = copy.deepcopy(plan)
        changed["hub_children"][1] = ["node", "tests/new-hub.cjs"]
        self.assertNotEqual(p.digest_json(plan), p.digest_json(changed))
        self.assertNotEqual(p.coverage(plan, p.LANES[-1]), p.coverage(changed, p.LANES[-1]))
        for lane in p.LANES[:-1]:
            self.assertEqual(p.coverage(plan, lane), p.coverage(changed, lane))

    def test_manifest_missing_duplicate_wrong_category_and_hash(self):
        for mutation in ("missing", "duplicate", "category", "lane"):
            baseline = copy.deepcopy(p.read_manifest())
            lanes = baseline["lanes"]
            if mutation == "missing":
                lanes[p.LANES[-1]]["browser"].pop()
            elif mutation == "duplicate":
                lanes[p.LANES[0]]["source"].append(lanes[p.LANES[0]]["source"][0])
            elif mutation == "category":
                lanes[p.LANES[0]]["extra"] = []
            else:
                lanes.pop(p.LANES[0])
            with self.assertRaises(ValueError):
                p.part_plan(SCRIPTS, baseline)
        for child_change in ("missing", "reordered", "substituted"):
            baseline = copy.deepcopy(p.read_manifest())
            if child_change == "missing":
                baseline["hub_children"].pop()
            elif child_change == "reordered":
                baseline["hub_children"].reverse()
            else:
                baseline["hub_children"][1] = ["node", "tests/other-hub.cjs"]
            with self.assertRaises(ValueError):
                p.part_plan(SCRIPTS, baseline)
        with tempfile.TemporaryDirectory() as d:
            altered = Path(d) / "manifest.json"
            altered.write_text(p.PLAN_FILE.read_text() + "\n")
            with self.assertRaisesRegex(ValueError, "assignment changed"):
                p.read_manifest(altered)


class GateTests(unittest.TestCase):
    def setUp(self):
        self.plan = p.execution_plan(SCRIPTS)
        self.id = {"commit": "a"*40, "tree": "b"*40, "plan": p.digest_json(self.plan)}
        self.outputs = {"commit": self.id["commit"], "plan": self.id["plan"],
                        "site": "c"*64, "receipt": "d"*64, "artifact": p.artifact_name("123", 1)}
        self.needs = {p.BUILDER: {"result": "success", "outputs": self.outputs}}
        for lane in p.LANES:
            self.needs[lane] = {"result": "success", "outputs": {**self.outputs, "coverage": p.coverage(self.plan, lane)}}

    def verify(self, needs=None, *, static=False, run="123", attempt=1):
        return p.verify_part_gate(self.needs if needs is None else needs, self.id, self.plan,
                                  run, attempt, static=static)

    def test_success_browser_static_and_same_run_failed_job_retry(self):
        self.assertEqual(self.verify(), self.outputs)
        # Same-run immutable site can serve a failed-job-only rerun; GitHub's
        # own already-successful job results are not a separate outcome cache.
        self.assertEqual(self.verify(attempt=2), self.outputs)
        static = {**self.needs, p.POLICY: {"result": "success", "outputs": {}}}
        self.assertEqual(self.verify(static, static=True), self.outputs)

    def test_missing_extra_cancelled_skipped_and_failed_dependency(self):
        for name in self.needs:
            with self.assertRaises(ValueError):
                self.verify({k:v for k,v in self.needs.items() if k != name})
            for result in ("failure", "cancelled", "skipped", ""):
                with self.assertRaises(ValueError):
                    self.verify({**self.needs, name: {**self.needs[name], "result": result}})
        with self.assertRaises(ValueError):
            self.verify({**self.needs, "extra": {"result": "success"}})
        with self.assertRaises(ValueError):
            self.verify(static=True)
        with self.assertRaises(ValueError):
            self.verify({**self.needs, p.POLICY: {"result": "failure"}}, static=True)

    def test_wrong_site_receipt_plan_commit_artifact_or_coverage(self):
        name = p.LANES[0]
        for key in (*p.OUTPUT_FIELDS, "coverage"):
            changed = copy.deepcopy(self.needs)
            changed[name]["outputs"][key] = "wrong"
            with self.assertRaises(ValueError):
                self.verify(changed)
            changed = copy.deepcopy(self.needs)
            del changed[name]["outputs"][key]
            with self.assertRaises(ValueError):
                self.verify(changed)
        changed = copy.deepcopy(self.needs)
        changed[name]["outputs"]["coverage"] = changed[p.LANES[1]]["outputs"]["coverage"]
        with self.assertRaises(ValueError):
            self.verify(changed)
        with self.assertRaisesRegex(ValueError, "workflow run"):
            self.verify(run="456")
        changed = copy.deepcopy(self.needs)
        changed[p.BUILDER]["outputs"]["artifact"] = p.artifact_name("123", 2)
        with self.assertRaises(ValueError):
            self.verify(changed, attempt=1)


class SourceTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.repo = Path(self.temp.name)
        self.git("init", "-q")
        self.git("config", "user.name", "Fixture")
        self.git("config", "user.email", "fixture@example.invalid")
        (self.repo / "tracked.txt").write_text("exact bytes\n")
        (self.repo / ".gitignore").write_text(".build/\n*.log\n")
        self.git("add", ".")
        self.git("commit", "-qm", "exact source fixture")
        self.commit = self.git("rev-parse", "HEAD").strip()
        self.tree = self.git("rev-parse", "HEAD^{tree}").strip()

    def git(self, *args):
        return subprocess.check_output(["git", "-C", str(self.repo), *args], text=True)

    def verify(self):
        return p.check_source(self.repo, self.commit)

    def test_exact_source_then_untracked(self):
        self.assertEqual(self.verify(), self.tree)
        (self.repo / "new.c").write_text("not tracked")
        with self.assertRaisesRegex(ValueError, "Unexpected untracked"):
            self.verify()

    def test_dirty_bytes_even_assume_unchanged(self):
        self.git("update-index", "--assume-unchanged", "tracked.txt")
        (self.repo / "tracked.txt").write_text("other bytes\n")
        with self.assertRaisesRegex(ValueError, "Tracked bytes differ"):
            self.verify()

    def test_staged_wrong_bytes(self):
        (self.repo / "tracked.txt").write_text("different")
        self.git("add", "tracked.txt")
        (self.repo / "tracked.txt").write_text("exact bytes\n")
        with self.assertRaisesRegex(ValueError, "Index differs"):
            self.verify()

    def test_wrong_commit_mode_and_link(self):
        with self.assertRaisesRegex(ValueError, "Wrong exact workflow checkout"):
            p.check_source(self.repo, "0"*40)
        path = self.repo / "tracked.txt"
        path.chmod(0o755)
        with self.assertRaisesRegex(ValueError, "Tracked mode mismatch"):
            self.verify()
        path.chmod(0o644)
        copy = self.repo / "copy"; copy.write_text("exact bytes\n")
        path.unlink(); path.symlink_to(copy)
        with self.assertRaisesRegex(ValueError, "Missing/linked tracked"):
            self.verify()

    def test_ignored_dist_extra_rejected(self):
        (self.repo / "dist").mkdir()
        (self.repo / "dist/extra.log").write_text("ignored but copied")
        with self.assertRaisesRegex(ValueError, "Unexpected ignored source"):
            self.verify()


class ArtifactTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.plan = p.execution_plan(SCRIPTS)
        self.identity = {"commit": "a"*40, "tree": "b"*40, "plan": p.digest_json(self.plan)}
        self.commit = self.identity["commit"]
        self.site = self.root / "site"; self.site.mkdir()
        (self.site / "index.html").write_bytes(b"test")
        (self.site / "sw.js").write_text("worker")
        release_id = "e"*64
        nested = self.site / "releases" / release_id; nested.mkdir(parents=True)
        (nested / "index.html").write_bytes(b"test")
        release = {"schema": 1, "id": release_id, "commit": self.commit, "bytes": 4,
                   "files": [{"path":"index.html","bytes":4,"sha256":hashlib.sha256(b"test").hexdigest()}]}
        p.write_json(self.site/"release.json",release)
        (nested/"release.json").write_bytes((self.site/"release.json").read_bytes())
        self.digest = p.fingerprint(self.site, self.commit)
        self.archive = self.root / "site.tar"; p.pack_site(self.site, self.archive)
        self.receipt = self.root / "build.json"
        self.data = {**self.identity,"schema":1,"site":self.digest,"tar_sha256":p.file_sha(self.archive),
                     "nonce":"a"*64,"run_id":"123","producer_attempt":1,
                     "artifact":p.artifact_name("123",1)}
        p.write_json(self.receipt,self.data)
        self.outputs = {"site":self.digest,"receipt":p.file_sha(self.receipt),"plan":self.identity["plan"],
                        "commit":self.commit,"artifact":self.data["artifact"]}

    def test_deterministic_transfer_and_wrong_run(self):
        duplicate = self.root/"copy.tar"; p.pack_site(self.site, duplicate)
        self.assertEqual(p.file_sha(duplicate),p.file_sha(self.archive))
        self.assertEqual(p.trusted_build(self.receipt,self.outputs,self.identity,"123",2),self.data)
        with self.assertRaises(ValueError):
            p.trusted_build(self.receipt,self.outputs,self.identity,"456",1)
        wrong = {**self.outputs,"receipt":"0"*64}
        with self.assertRaisesRegex(ValueError, "receipt differs"):
            p.trusted_build(self.receipt,wrong,self.identity,"123",1)

    def test_restore_exact_site_and_pages_gate(self):
        repo=self.root/"worker";repo.mkdir()
        with mock.patch("part_ci.context",return_value=(self.identity,self.plan)):
            with self.assertRaisesRegex(ValueError,"successful browser union"):
                p.restore_site(repo,self.commit,self.archive,self.receipt,self.outputs,"123",1,expected_site="0"*64)
            p.restore_site(repo,self.commit,self.archive,self.receipt,self.outputs,"123",1,expected_site=self.digest)
        self.assertEqual(p.fingerprint(repo/".build/site",self.commit),self.digest)
        with self.assertRaisesRegex(ValueError,"fresh site"):
            p.unpack_site(self.archive,repo/".build/site")

    def test_bad_archive_before_unpack(self):
        with self.archive.open("ab") as f:f.write(b"wrong")
        repo=self.root/"worker";repo.mkdir()
        with mock.patch("part_ci.context",return_value=(self.identity,self.plan)):
            with self.assertRaisesRegex(ValueError,"Artifact hash mismatch"):
                p.restore_site(repo,self.commit,self.archive,self.receipt,self.outputs,"123",1)
        self.assertFalse((repo/".build/site").exists())

    def test_bad_site_member_and_worker_digest(self):
        (self.site/"sw.js").write_text("changed")
        self.assertNotEqual(p.fingerprint(self.site,self.commit),self.digest)
        (self.site/"index.html").write_bytes(b"bad")
        with self.assertRaises(ValueError):
            p.fingerprint(self.site,self.commit)

    def test_tar_traversal_and_duplicates(self):
        for index, names in enumerate((("../wrong",),("same","same"))):
            archive=self.root/f"bad{index}.tar"
            with tarfile.open(archive,"x") as tar:
                for name in names:tar.addfile(tarfile.TarInfo(name))
            with self.assertRaisesRegex(ValueError,"Invalid or duplicate"):
                p.unpack_site(archive,self.root/f"unpack{index}")
        self.assertFalse((self.root/"wrong").exists())

    def test_one_real_build_dispatch_fresh_nonce_and_predecessor_binding(self):
        repo=self.root/"builder";repo.mkdir()
        archive=self.root/"second.tar";receipt=self.root/"second.json"
        def fake_build(cmd,**kw):
            self.assertEqual(cmd,["npm","run","build"])
            shutil.copytree(self.site,repo/".build/site")
        with mock.patch("part_ci.context",return_value=(self.identity,self.plan)), \
             mock.patch("part_ci.subprocess.run",side_effect=fake_build) as runner:
            result=p.build_site(repo,self.commit,archive,receipt,"123",2)
        runner.assert_called_once()
        data=p.trusted_build(receipt,result,self.identity,"123",2)
        self.assertNotEqual(data["nonce"],self.data["nonce"])
        self.assertEqual(data["site"],self.digest)
        self.assertEqual(result["artifact"],p.artifact_name("123",2))
        with self.assertRaises(ValueError):
            p.trusted_build(receipt,result,self.identity,"123",1)

    def test_lane_actual_order_and_no_success_on_failure_or_mutated_site(self):
        name=p.LANES[0]
        for variant in ("success","failure","mutation"):
            repo=self.root/variant;repo.mkdir()
            calls=[]
            def fake_run(cmd,**kwargs):
                calls.append(cmd)
                if variant=="failure":
                    raise subprocess.CalledProcessError(1,cmd)
                if variant=="mutation":
                    (repo/".build/site/sw.js").write_text("changed")
            with mock.patch("part_ci.context",return_value=(self.identity,self.plan)), \
                 mock.patch("part_ci.subprocess.run",side_effect=fake_run):
                if variant=="success":
                    result=p.run_lane(repo,self.commit,name,self.archive,self.receipt,self.outputs,"123",1)
                    self.assertEqual(result,{**self.outputs,"coverage":p.coverage(self.plan,name)})
                else:
                    with self.assertRaises((ValueError,subprocess.CalledProcessError)):
                        p.run_lane(repo,self.commit,name,self.archive,self.receipt,self.outputs,"123",1)
            expected=self.plan["lanes"][name]["source"]+self.plan["lanes"][name]["browser"]
            self.assertEqual(calls,expected[:1] if variant=="failure" else expected)
            self.assertEqual((repo/"test-results/part-receipt.json").exists(),variant=="success")


if __name__ == "__main__":
    unittest.main(verbosity=2)
