"""Current CI mapping and negative controls for the release gate."""
import hashlib
import json
import re
import shlex
from pathlib import Path
import subprocess
import tempfile
import unittest

from pages_ci import (GUEST_LOCAL, GUEST_SHARDS, JOB_NAMES, SITE_JOBS, asset_paths,
                      command_plan, isolate_locked_inputs, run_checks, site_identity, verify_gate)


class PagesCI(unittest.TestCase):
    def test_package_mapping(self):
        scripts = json.loads(Path("package.json").read_text())["scripts"]
        plan = command_plan(scripts)
        old_browser = scripts["test:browser"].split(" && ")[1:]
        self.assertEqual(plan["browser-checks"][:-1], [part.split() for part in old_browser])
        self.assertEqual(plan["browser-checks"][-1], ["npm", "run", "test:hub"])
        self.assertEqual(plan["static-checks"], [["npm", "test"]])
        old_guest = tuple(tuple(shlex.split(part)) for part in scripts["test:linux"].split("&&"))
        self.assertEqual(old_guest, GUEST_LOCAL)
        self.assertEqual({name: plan[name] for name in GUEST_SHARDS}, {
            "guest-upload-checks": [["node", "tests/linux-upload-guest.cjs"]],
            "guest-simd-checks": [["node", "tests/self-hosted-linux.cjs", "c", "simd"]],
            "guest-performance-checks": [["node", "tests/self-hosted-linux.cjs", "c", "performance"]],
            "guest-architecture-checks": [["node", "tests/self-hosted-linux.cjs", "c", "machine"]],
            "guest-checks": [["node", "tests/self-hosted-linux.cjs", "c", "tinydb-learner"]],
            "guest-reference-checks": [["node", "tests/self-hosted-linux.cjs", "c", "tinydb-reference"]],
            "guest-help-checks": [["node", "tests/help-practice-browser.cjs"]],
        })
        self.assertEqual(set(plan), set(JOB_NAMES))
        self.assertEqual(len(set(GUEST_SHARDS.values())), len(GUEST_SHARDS))
        scripts["test:browser"] += " && node tests/future-chapter-browser.cjs"
        self.assertIn(["node", "tests/future-chapter-browser.cjs"], command_plan(scripts)["browser-checks"])
        scripts["test:browser"] += " && node tests/future-chapter-browser.cjs"
        with self.assertRaises(ValueError):
            command_plan(scripts)

    def test_advisory_feedback_selection(self):
        subprocess.run(["python3", ".github/scripts/test_quick_feedback.py"], check=True)

    def test_required_original_source_diagnostics(self):
        workflow = Path(".github/workflows/pages.yml").read_text()
        native = workflow.split("\n  native:", 1)[1].split("\n  portable:", 1)[0]
        self.assertIn("make check-projects SANITIZE=1 && python3 tests/project-profile-diagnostics.py && make check-structures", native)

    def test_unmapped_command(self):
        scripts = json.loads(Path("package.json").read_text())["scripts"]
        scripts["test:browser"] += " && npm run other"
        with self.assertRaises(ValueError):
            command_plan(scripts)

    def test_unmapped_guest_command_and_lifecycle(self):
        scripts = json.loads(Path("package.json").read_text())["scripts"]
        original = scripts["test:linux"]
        for changed in (original + " && node tests/new-guest.cjs",
                        original + " && node tests/help-practice-browser.cjs",
                        original.replace(" && node tests/help-practice-browser.cjs", ""),
                        " && ".join(reversed(original.split(" && "))),
                        original.replace("self-hosted-linux.cjs c", "self-hosted-linux.cjs c smoke")):
            with self.subTest(changed=changed), self.assertRaises(ValueError):
                command_plan({**scripts, "test:linux": changed})
        with self.assertRaises(ValueError):
            command_plan({**scripts, "pretest:linux": "node tests/new-guest.cjs"})

    def test_actual_runner_stage_plan(self):
        subprocess.run(["node", "tests/guest-journey-plan-test.cjs"], check=True)
        subprocess.run(["node", "tests/guest-os-phases-test.cjs"], check=True)
        subprocess.run(["node", "tests/guest-project-profile-test.cjs"], check=True)
        subprocess.run(["node", "tests/tinydb-guest-evidence-test.cjs"], check=True)
        subprocess.run(["node", "--check", "tests/self-hosted-linux.cjs"], check=True)
        runner = Path("tests/self-hosted-linux.cjs").read_text()
        self.assertEqual(re.findall(r"journey\.run\('([^']+)'", runner),
                         ["simd-foundations", "performance", "architecture", "tinydb", "tinydb-reference", "manual", "archive"])
        self.assertEqual(runner.count("journey.begin('bootstrap')"), 1)
        self.assertEqual(runner.count("journey.complete()"), 1)
        self.assertEqual(runner.count("journey.verify()"), 1)
        # The invoked JS test checks all these hosted modes for exactly-once
        # substantive coverage and repeated bootstrap.
        hosted_modes = [command[-1] for command in GUEST_SHARDS.values()
                        if command[:3] == GUEST_LOCAL[1]]
        self.assertCountEqual(hosted_modes, ["simd", "performance", "machine", "tinydb-learner", "tinydb-reference"])

    def test_same_ref_pr_only_cancellation(self):
        workflow = Path(".github/workflows/pages.yml").read_text()
        concurrency = workflow.split("\nconcurrency:\n", 1)[1].split("\njobs:\n", 1)[0]
        settings = re.findall(r"^  (group|cancel-in-progress): (.+)$", concurrency, re.M)
        self.assertEqual(settings, [
            ("group", "c-foundry-${{ github.ref }}"),
            ("cancel-in-progress", "${{ github.event_name == 'pull_request' && github.run_attempt == '1' }}"),
        ])
        # The exact expression must exclude non-PR events and all retries.
        # This checks the configuration, not GitHub's scheduling order: a stale
        # first-attempt PR event can still cancel a running same-ref run.
        # Keep main-only publication and the independent full PR workflow.
        self.assertIn("push:\n    branches: [main]", workflow)
        self.assertIn("pull_request:\n    branches: [main]", workflow)
        self.assertIn("workflow_dispatch:", workflow)
        self.assertIn("  deploy:\n    if: github.ref == 'refs/heads/main'", workflow)

    def test_actual_workflow_shards_and_gate(self):
        workflow = Path(".github/workflows/pages.yml").read_text()
        sections = dict(re.findall(r"^  ([a-z0-9-]+):\n(.*?)(?=^  [a-z0-9-]+:\n|\Z)", workflow, re.M | re.S))
        for name in JOB_NAMES:
            self.assertIn(name, sections)
            self.assertEqual(sections[name].count("pages_ci.py run " + name), 1)
        for name in SITE_JOBS:
            section = sections[name]
            self.assertEqual(section.count("run: npm run build"), 1)
            self.assertEqual(section.count("pages_ci.py fingerprint"), 1)
            self.assertEqual(section.count("pages_ci.py verify-site"), 1)
            self.assertIn("site: ${{ steps.verified-site.outputs.site }}", section)
            self.assertIn("EXPECTED_SITE: ${{ steps.original-site.outputs.site }}", section)
            self.assertIn("name: " + name + "-evidence", section)
        gate = sections["test-and-package"]
        needs = re.search(r"^    needs: \[([^]]+)\]", gate, re.M)
        self.assertIsNotNone(needs)
        actual = [name.strip() for name in needs.group(1).split(",")]
        self.assertEqual(set(actual), set(JOB_NAMES))
        self.assertEqual(len(actual), len(JOB_NAMES))
        self.assertIn("if: ${{ always() }}", gate)
        self.assertIn("pages_ci.py gate", gate)
        self.assertIn("needs: [test-and-package, native, portable-exchange]", sections["deploy"])

    def test_stops_on_failure(self):
        calls = []

        def fail(command, check):
            calls.append(command)
            self.assertTrue(check)
            raise subprocess.CalledProcessError(1, command)

        with self.assertRaises(subprocess.CalledProcessError):
            run_checks([["one"], ["two"]], fail)
        self.assertEqual(calls, [["one"]])

    def test_gate_rejects_missing_and_unsuccessful_results(self):
        needs = {name: {"result": "success"} for name in JOB_NAMES}
        for name in SITE_JOBS:
            needs[name]["outputs"] = {"site": "a" * 64}
        verify_gate(needs)
        for name in needs:
            for status in ("failure", "cancelled", "skipped", ""):
                with self.subTest(name=name, status=status):
                    changed = {**needs, name: {**needs[name], "result": status}}
                    with self.assertRaises(ValueError):
                        verify_gate(changed)
            with self.assertRaises(ValueError):
                verify_gate({key: value for key, value in needs.items() if key != name})
        for name in SITE_JOBS:
            for site in ("", "b" * 64, None):
                with self.subTest(name=name, site=site), self.assertRaises(ValueError):
                    verify_gate({**needs, name: {"result": "success", "outputs": {"site": site}}})
            with self.assertRaises(ValueError):
                verify_gate({**needs, name: {"result": "success"}})
        with self.assertRaises(ValueError):
            verify_gate({**needs, "unexpected": {"result": "success"}})

    def test_site_identity_detects_errors(self):
        with tempfile.TemporaryDirectory() as directory:
            site = Path(directory)
            identity = "c" * 64
            release_dir = site / "releases" / identity
            release_dir.mkdir(parents=True)
            body = b"example"
            release = {"schema": 1, "id": identity, "commit": "d" * 40,
                       "bytes": len(body), "files": [{"path": "index.html",
                       "bytes": len(body), "sha256": hashlib.sha256(body).hexdigest()}]}
            for folder in (site, release_dir):
                (folder / "index.html").write_bytes(body)
                (folder / "release.json").write_text(json.dumps(release))
            (site / "sw.js").write_text("worker")
            digest = site_identity(site, release["commit"])
            self.assertEqual(len(digest), 64)
            with self.assertRaises(ValueError):
                site_identity(site, "e" * 40)
            (release_dir / "index.html").write_bytes(b"changed")
            with self.assertRaises(ValueError):
                site_identity(site, release["commit"])
            (release_dir / "index.html").write_bytes(body)
            (site / "unexpected").touch()
            with self.assertRaises(ValueError):
                site_identity(site, release["commit"])

    def test_legacy_seed_only_keeps_hash_verified_inputs(self):
        with tempfile.TemporaryDirectory() as directory:
            cache = Path(directory) / "legacy"
            cache.mkdir()
            good = b"locked"
            digest = hashlib.sha256(good).hexdigest()
            assets = [{"name": name, "group": "base", "sha256": digest}
                      for name in ("valid.bin", "corrupt.bin", "absent.bin", "link.bin")]
            (cache / "valid.bin").write_bytes(good)
            (cache / "corrupt.bin").write_bytes(b"incorrect")
            (cache / "link.bin").symlink_to(cache / "valid.bin")
            (cache / "c-root").mkdir()
            (cache / "c-root" / "generated").write_text("discard")
            self.assertEqual(isolate_locked_inputs(cache, assets), 1)
            self.assertEqual(sorted(path.name for path in cache.iterdir()), ["valid.bin"])
            self.assertEqual((cache / "valid.bin").read_bytes(), good)

    def test_cache_contains_locked_inputs_only(self):
        assets = json.loads(Path("tools/local-linux/assets.json").read_text())
        paths = asset_paths(assets)
        self.assertEqual(len(paths), sum(item["group"] not in ("xterm", "build-only") for item in assets))
        self.assertTrue(all(path.startswith(".cache/local-linux/") for path in paths))
        self.assertFalse(any(path.endswith(("/c-root", "/c.cpio", "/c.lz4")) for path in paths))


if __name__ == "__main__":
    unittest.main()
