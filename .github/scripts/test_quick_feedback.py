"""Real local Git controls for the advisory-only feedback contract."""
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch
from quick_feedback import classify, guest_commands, plan, SMOKE, EXTRA, verify
from pages_ci import GUEST_SHARDS, JOB_NAMES, run_checks

ROOT = Path(__file__).resolve().parents[2]
NOTE = "docs/ci/project-profile.md"
UPLOAD = "tests/linux-upload-guest.cjs"
SHARED = "tests/tinydb-guest-evidence.cjs"
REF = "refs/heads/feedback/test"
FULL = ("package.json", ".github/workflows/pages.yml", "tools/project.py",
        "dist/part1.js", "dist/assets/c-foundry-browser.tar.gz",
        "native/projects/tinydb/table.c", "tests/self-hosted-linux.cjs",
        "tests/server.cjs", "docs/ci/unknown.md", "tests/guest-os-phases.cjs",
        "tests/guest-journey-plan.cjs", "tools/check_os_processes.py",
        "tools/check_os_fd_io.py", "tools/check_os_mapping.py", "tools/check_os_e24.py",
        "tools/check_os_loopback.py", "docs/ci/os-guest-shard.md")


class Selection(unittest.TestCase):
    def test_explicit_only(self):
        self.assertEqual(classify([("M", NOTE)])["selected"], list(SMOKE))
        self.assertEqual(classify([("M", UPLOAD)])["selected"], [*SMOKE, "guest-upload-checks"])
        self.assertEqual(classify([("M", SHARED), ("M", UPLOAD)])["selected"],
                         [*SMOKE, "guest-upload-checks", "guest-simd-checks", "guest-performance-checks", "guest-os-gcc-checks", "guest-os-clang-checks",
                          "guest-architecture-checks", "guest-checks", "guest-reference-checks"])
        for shared in (SHARED, "tests/guest-project-profile.cjs",
                       "tests/cache-geometry-guest-evidence.cjs", "tests/tlb-guest-evidence.cjs"):
            with self.subTest(shared=shared):
                self.assertEqual(classify([("M", shared)])["selected"],
                                 [*SMOKE, "guest-simd-checks", "guest-performance-checks", "guest-os-gcc-checks", "guest-os-clang-checks",
                                  "guest-architecture-checks", "guest-checks", "guest-reference-checks"])
        self.assertEqual(classify([("M", "tests/help-practice-browser.cjs")])["selected"],
                         [*SMOKE, "guest-help-checks"])
        for path in FULL:
            with self.subTest(path=path):
                self.assertEqual(classify([("M", NOTE), ("M", path)])["mode"], "full-required")
        for status in ("A", "D", "T", "R100", "U"):
            self.assertEqual(classify([(status, NOTE)])["mode"], "full-required")
        self.assertEqual(classify([])["mode"], "full-required")

    def test_exact_affected_commands_and_failure(self):
        decision = classify([("M", SHARED), ("M", UPLOAD)])
        commands = guest_commands(decision)
        self.assertEqual(commands, [
            ["node", "tests/linux-upload-guest.cjs"],
            ["node", "tests/self-hosted-linux.cjs", "c", "simd"],
            ["node", "tests/self-hosted-linux.cjs", "c", "performance"],
            ["node", "tests/self-hosted-linux.cjs", "c", "os-gcc"],
            ["node", "tests/self-hosted-linux.cjs", "c", "os-clang"],
            ["node", "tests/self-hosted-linux.cjs", "c", "machine"],
            ["node", "tests/self-hosted-linux.cjs", "c", "tinydb-learner"],
            ["node", "tests/self-hosted-linux.cjs", "c", "tinydb-reference"]])
        self.assertEqual(guest_commands(classify([("M", NOTE)])), [])
        executed = []
        def fail(command, check):
            self.assertTrue(check)
            executed.append(command)
            raise subprocess.CalledProcessError(17, command)
        with self.assertRaises(subprocess.CalledProcessError):
            run_checks(commands, fail)
        self.assertEqual(executed, commands[:1])

    def test_workflow_boundary(self):
        workflow = (ROOT / ".github/workflows/quick-feedback.yml").read_text()
        self.assertIn("branches: ['feedback/**']", workflow)
        self.assertNotIn("pull_request:", workflow)
        self.assertNotIn("workflow_dispatch:", workflow)
        self.assertNotIn("pages: write", workflow)
        self.assertNotIn("id-token:", workflow)
        self.assertNotIn("deploy-pages", workflow)
        self.assertNotIn("upload-pages-artifact", workflow)
        self.assertNotIn("continue-on-error", workflow)
        self.assertIn("name: advisory-pre-pr", workflow)
        for name in (*JOB_NAMES, "native", "portable", "portable-exchange", "test-and-package"):
            self.assertNotIn("\n  " + name + ":", workflow)
            self.assertNotIn("name: " + name + "\n", workflow)
        self.assertIn("python3 .github/scripts/quick_feedback.py plan", workflow)
        self.assertIn("python3 .github/scripts/quick_feedback.py verify", workflow)
        self.assertIn("python3 .github/scripts/quick_feedback.py guest-groups", workflow)
        self.assertIn("python3 .github/scripts/pages_ci.py verify-site", workflow)
        self.assertIn("node tests/quick-feedback-guest.cjs", workflow)
        self.assertIn("cancel-in-progress: true", workflow)
        self.assertEqual(set(GUEST_SHARDS),
                         {"guest-upload-checks", "guest-help-checks", "guest-checks", "guest-architecture-checks",
                          "guest-simd-checks", "guest-performance-checks", "guest-os-gcc-checks", "guest-os-clang-checks", "guest-reference-checks"})
        self.assertCountEqual(EXTRA, GUEST_SHARDS)


class ActualGit(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.repo = self.root / "repo"
        self.repo.mkdir()
        self.old = Path.cwd()
        os.chdir(self.repo)
        self.addCleanup(os.chdir, self.old)
        self.git("init", "-q", "-b", "main")
        self.git("config", "user.name", "Fixture")
        self.git("config", "user.email", "fixture@example.invalid")
        for name in (NOTE, UPLOAD, SHARED, *FULL):
            path = Path(name)
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text("original\n")
        self.git("add", ".")
        self.git("commit", "-qm", "base")
        self.base = self.head()
        self.git("init", "-q", "--bare", str(self.root / "origin.git"))
        self.git("remote", "add", "origin", str(self.root / "origin.git"))
        self.git("push", "-q", "origin", "HEAD:refs/heads/main")
        self.git("checkout", "-qb", "feedback/test")

    def git(self, *args):
        return subprocess.check_output(["git", *args], stderr=subprocess.PIPE).decode().strip()

    def head(self):
        return self.git("rev-parse", "HEAD")

    def publish(self):
        self.git("add", "-A")
        self.git("commit", "-qm", "edit")
        self.git("push", "-q", "origin", "HEAD:" + REF)
        return self.head()

    def test_actual_plan_and_stale_tip(self):
        Path(NOTE).write_text("edit\n")
        head = self.publish()
        result = plan(REF, head)
        self.assertEqual(result["mode"], "quick")
        self.assertEqual(result["base"], self.base)
        self.assertEqual(result["changes"], [("M", NOTE)])
        file = self.root / "plan.json"
        file.write_text(json.dumps(result))
        with patch.dict(os.environ, {"GITHUB_SHA": head, "GITHUB_REF": REF}):
            self.assertEqual(verify(file)["selected"], list(SMOKE))
            Path(NOTE).write_text("newer\n")
            self.publish()
            with self.assertRaises(ValueError):
                verify(file)
        self.assertEqual(plan(REF, head)["mode"], "full-required")
        self.assertEqual(plan("refs/heads/main", self.head())["mode"], "full-required")

    def test_actual_base_advanced(self):
        Path(UPLOAD).write_text("edit\n")
        head = self.publish()
        self.assertEqual(plan(REF, head)["mode"], "quick")
        self.git("checkout", "-q", "main")
        Path(NOTE).write_text("main advanced\n")
        self.git("add", ".")
        self.git("commit", "-qm", "new main")
        self.git("push", "-q", "origin", "HEAD:refs/heads/main")
        self.git("checkout", "-q", "feedback/test")
        self.assertEqual(plan(REF, head)["mode"], "full-required")

    def test_real_delete_rename_mode_unknown(self):
        Path(NOTE).rename("docs/ci/renamed.md")
        head = self.publish()
        self.assertEqual(plan(REF, head)["mode"], "full-required")

    def test_real_type_change(self):
        Path(NOTE).unlink()
        Path(NOTE).symlink_to("../README.md")
        self.assertEqual(plan(REF, self.publish())["mode"], "full-required")

    def test_real_mode_change(self):
        Path(NOTE).chmod(0o755)
        self.assertEqual(plan(REF, self.publish())["mode"], "full-required")

    def test_real_shared_change(self):
        Path("package.json").write_text("edit")
        self.assertEqual(plan(REF, self.publish())["mode"], "full-required")


if __name__ == "__main__":
    unittest.main()
