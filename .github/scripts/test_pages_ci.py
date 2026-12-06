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
            "guest-os-checks": [["node", "tests/self-hosted-linux.cjs", "c", "os"]],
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

    def assert_capacity_site_job_steps(self, section, role, workload, *, pages=False):
        self.assertNotRegex(section, r"(?m)^    (if|needs|strategy):")
        self.assertNotIn("continue-on-error:", section)
        # Inspect each complete step body, irrespective of YAML key order.
        # A false condition placed after a run key must not silently pass.
        entries = re.findall(r"^      - name: ([^\n]+)\n(.*?)(?=^      - name: |\Z)", section, re.M | re.S)
        steps = dict(entries)
        self.assertEqual(len(entries), len(steps))
        allowed_conditions = {
            "Restore predecessor cache for locked inputs only": "steps.locked-input-cache.outputs.cache-hit != 'true'",
            "Discard generated state and verify locked inputs": "steps.locked-input-cache.outputs.cache-hit != 'true'",
            "Save browser verification screenshots and logs": "always()",
        }
        if pages:
            allowed_conditions.update({
                "Configure GitHub Pages": "github.ref == 'refs/heads/main'",
                "Upload current tested site": "github.ref == 'refs/heads/main'",
            })
        self.assertTrue(set(allowed_conditions) <= set(steps))
        for name, body in steps.items():
            self.assertEqual(re.findall(r"(?m)^        if:[ \t]*(.*)$", body),
                             [allowed_conditions[name]] if name in allowed_conditions else [],
                             "Unexpected/missing " + role + " step condition: " + name)
        self.assertIn("        run: npm run build\n", steps["Build exact checkout"])
        self.assertIn("        run: python3 .github/scripts/pages_ci.py run " + role + "\n", steps[workload])
        before, after = steps["Verify site before testing"], steps["Verify site after testing"]
        self.assertIn("        id: original-site\n", before)
        self.assertIn('        run: python3 .github/scripts/pages_ci.py fingerprint >> "$GITHUB_OUTPUT"\n', before)
        self.assertIn("        id: verified-site\n", after)
        self.assertIn("          EXPECTED_SITE: ${{ steps.original-site.outputs.site }}\n", after)
        self.assertIn('        run: python3 .github/scripts/pages_ci.py verify-site >> "$GITHUB_OUTPUT"\n', after)
        self.assertIn("site: ${{ steps.verified-site.outputs.site }}", section)
        self.assertIn("name: " + role + "-evidence", steps["Save browser verification screenshots and logs"])
        if pages:
            upload = steps["Upload current tested site"]
            self.assertIn("        uses: actions/upload-pages-artifact@v3\n", upload)
            self.assertIn("          path: .build/site\n", upload)
        else:
            self.assertNotIn("Upload current tested site", steps)
            self.assertNotIn("Configure GitHub Pages", steps)
        order = list(steps)
        self.assertLess(order.index("Build exact checkout"), order.index("Verify site before testing"))
        self.assertLess(order.index("Verify site before testing"), order.index(workload))
        self.assertLess(order.index(workload), order.index("Verify site after testing"))
        if pages:
            self.assertLess(order.index("Verify site after testing"), order.index("Upload current tested site"))

    def assert_bounded_capacity_preserves_required_gate(self, workflow):
        sections = dict(re.findall(r"^  ([a-z0-9-]+):\n(.*?)(?=^  [a-z0-9-]+:\n|\Z)", workflow, re.M | re.S))
        native, browser = sections["native"], sections["browser-checks"]
        # Measured F3 capacity corrections, not permissive or unlimited jobs.
        # Static and independent guest peer caps remain unchanged.
        self.assertEqual(re.findall(r"(?m)^    timeout-minutes: (.+)$", native), ["25"])
        self.assertEqual(re.findall(r"(?m)^    timeout-minutes: (.+)$", sections["static-checks"]), ["15"])
        self.assertEqual(re.findall(r"(?m)^    timeout-minutes: (.+)$", browser), ["60"])
        for job in GUEST_SHARDS:
            self.assertEqual(re.findall(r"(?m)^    timeout-minutes: (.+)$", sections[job]),
                             ["160"] if job == "guest-checks" else ["90"])
        self.assertNotRegex(native, r"(?m)^ +if:")
        self.assertNotRegex(native, r"(?m)^    (needs|strategy):")
        self.assertNotIn("continue-on-error:", native)
        self.assertEqual(native.count("docker build -f .github/native/Dockerfile -t c-foundry-native ."), 1)
        self.assertEqual(native.count("c-foundry-native sh -c '"), 1)
        self.assertIn("make check-projects && make check-projects CC=clang && make check-projects SANITIZE=1 && python3 tests/project-profile-diagnostics.py", native)
        self.assert_capacity_site_job_steps(browser, "browser-checks",
            "Test shared controls, browser journeys and focused lab hubs", pages=True)
        self.assert_capacity_site_job_steps(sections["guest-checks"], "guest-checks",
            "Verify all cumulative learner TinyDB checkpoints and real fresh offline work recovery")
        self.assertEqual(GUEST_SHARDS["guest-checks"], ("node", "tests/self-hosted-linux.cjs", "c", "tinydb-learner"))
        self.assertIn("needs: [test-and-package, native, portable-exchange]", sections["deploy"])
        gate = sections["test-and-package"]
        self.assertIn("if: ${{ always() }}", gate)
        self.assertIn("pages_ci.py gate", gate)
        needs = re.search(r"^    needs: \[([^]]+)\]", gate, re.M)
        self.assertIsNotNone(needs)
        self.assertCountEqual([name.strip() for name in needs.group(1).split(",")], JOB_NAMES)

    def test_bounded_capacity_preserves_required_gate(self):
        workflow = Path(".github/workflows/pages.yml").read_text()
        self.assert_bounded_capacity_preserves_required_gate(workflow)
        # A real allowed condition remains valid when its mapping key follows
        # the action rather than preceding it. Only unexpected conditions fail.
        reordered = workflow.replace("      - name: Upload current tested site\n        if: github.ref == 'refs/heads/main'\n        uses: actions/upload-pages-artifact@v3\n",
                                     "      - name: Upload current tested site\n        uses: actions/upload-pages-artifact@v3\n        if: github.ref == 'refs/heads/main'\n")
        self.assertNotEqual(reordered, workflow)
        self.assert_bounded_capacity_preserves_required_gate(reordered)
        native_cap = "  native:\n    runs-on: ubuntu-latest\n    timeout-minutes: 25\n"
        browser_cap = "  browser-checks:\n    runs-on: ubuntu-latest\n    timeout-minutes: 60\n"
        learner_cap = "  guest-checks:\n    runs-on: ubuntu-latest\n    timeout-minutes: 160\n"

        def change_learner(old, new):
            # Modify only the required learner job, not peer fingerprints.
            before, rest = workflow.split("\n  guest-checks:\n", 1)
            learner, after = rest.split("\n  guest-reference-checks:\n", 1)
            self.assertEqual(learner.count(old), 1)
            return before + "\n  guest-checks:\n" + learner.replace(old, new) + "\n  guest-reference-checks:\n" + after

        # The legitimate evidence condition may come after its action.
        reordered_learner = change_learner("        if: always()\n        uses: actions/upload-artifact@v4\n",
                                           "        uses: actions/upload-artifact@v4\n        if: always()\n")
        self.assert_bounded_capacity_preserves_required_gate(reordered_learner)
        for changed in (
            workflow.replace(native_cap, native_cap.replace("25", "15")),
            workflow.replace(native_cap, native_cap.replace("25", "90")),
            workflow.replace(native_cap, native_cap.replace("    timeout-minutes: 25\n", "")),
            workflow.replace("  native:\n", "  native:\n    if: false\n"),
            workflow.replace("  native:\n", "  native:\n    continue-on-error: true\n"),
            workflow.replace("      - name: Test native foundations with GCC, Clang, and sanitizers\n", "      - name: Test native foundations with GCC, Clang, and sanitizers\n        if: false\n"),
            workflow.replace("make check-projects CC=clang && ", ""),
            workflow.replace(browser_cap, browser_cap.replace("60", "45")),
            workflow.replace(browser_cap, browser_cap.replace("60", "90")),
            workflow.replace(browser_cap, browser_cap.replace("    timeout-minutes: 60\n", "")),
            workflow.replace("  browser-checks:\n", "  browser-checks:\n    if: false\n"),
            workflow.replace("  browser-checks:\n", "  browser-checks:\n    continue-on-error: true\n"),
            workflow.replace("      - name: Test shared controls, browser journeys and focused lab hubs\n", "      - name: Test shared controls, browser journeys and focused lab hubs\n        if: false\n"),
            workflow.replace("        run: python3 .github/scripts/pages_ci.py run browser-checks\n", "        run: python3 .github/scripts/pages_ci.py run browser-checks\n        if: false\n"),
            workflow.replace('        run: python3 .github/scripts/pages_ci.py fingerprint >> "$GITHUB_OUTPUT"\n', '        run: python3 .github/scripts/pages_ci.py fingerprint >> "$GITHUB_OUTPUT"\n        if: false\n', 1),
            workflow.replace('        run: python3 .github/scripts/pages_ci.py verify-site >> "$GITHUB_OUTPUT"\n', '        run: python3 .github/scripts/pages_ci.py verify-site >> "$GITHUB_OUTPUT"\n        if: false\n', 1),
            workflow.replace("      - name: Upload current tested site\n        if: github.ref == 'refs/heads/main'\n", "      - name: Upload current tested site\n        if: false\n"),
            workflow.replace("        run: python3 .github/scripts/pages_ci.py run browser-checks", "        run: true"),
            workflow.replace("id: original-site\n        run: python3 .github/scripts/pages_ci.py fingerprint", "id: original-site\n        run: python3 .github/scripts/pages_ci.py verify-site"),
            workflow.replace("run: python3 .github/scripts/pages_ci.py verify-site", "run: true"),
            workflow.replace("          path: .build/site\n", "          path: dist\n"),
            workflow.replace(learner_cap, learner_cap.replace("160", "90")),
            workflow.replace(learner_cap, learner_cap.replace("160", "120")),
            workflow.replace(learner_cap, learner_cap.replace("160", "240")),
            workflow.replace(learner_cap, learner_cap.replace("    timeout-minutes: 160\n", "")),
            workflow.replace("  guest-reference-checks:\n    runs-on: ubuntu-latest\n    timeout-minutes: 90", "  guest-reference-checks:\n    runs-on: ubuntu-latest\n    timeout-minutes: 160"),
            workflow.replace("  guest-checks:\n", "  guest-checks:\n    if: false\n"),
            workflow.replace("  guest-checks:\n", "  guest-checks:\n    continue-on-error: true\n"),
            change_learner("      - name: Verify all cumulative learner TinyDB checkpoints and real fresh offline work recovery\n", "      - name: Verify all cumulative learner TinyDB checkpoints and real fresh offline work recovery\n        if: false\n"),
            change_learner("        run: python3 .github/scripts/pages_ci.py run guest-checks\n", "        run: python3 .github/scripts/pages_ci.py run guest-checks\n        if: false\n"),
            change_learner("        run: python3 .github/scripts/pages_ci.py run guest-checks\n", "        run: python3 .github/scripts/pages_ci.py run guest-reference-checks\n"),
            change_learner('        run: python3 .github/scripts/pages_ci.py fingerprint >> "$GITHUB_OUTPUT"\n', '        run: python3 .github/scripts/pages_ci.py fingerprint >> "$GITHUB_OUTPUT"\n        if: false\n'),
            change_learner('        run: python3 .github/scripts/pages_ci.py verify-site >> "$GITHUB_OUTPUT"\n', '        run: python3 .github/scripts/pages_ci.py verify-site >> "$GITHUB_OUTPUT"\n        if: false\n'),
            change_learner('          EXPECTED_SITE: ${{ steps.original-site.outputs.site }}\n', '          EXPECTED_SITE: wrong\n'),
            change_learner("          name: guest-checks-evidence\n", "          name: guest-reference-checks-evidence\n"),
            workflow.replace("browser-checks, guest-checks, guest-reference-checks,", "browser-checks, guest-reference-checks,"),
            workflow.replace("needs: [test-and-package, native, portable-exchange]", "needs: [test-and-package, portable-exchange]"),
        ):
            self.assertNotEqual(changed, workflow)
            with self.assertRaises(AssertionError):
                self.assert_bounded_capacity_preserves_required_gate(changed)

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
                         ["simd-foundations", "performance", "os", "architecture", "tinydb", "tinydb-reference", "manual", "archive"])
        self.assertEqual(runner.count("journey.begin('bootstrap')"), 1)
        self.assertEqual(runner.count("journey.complete()"), 1)
        self.assertEqual(runner.count("journey.verify()"), 1)
        # The invoked JS test checks all these hosted modes for exactly-once
        # substantive coverage and repeated bootstrap.
        hosted_modes = [command[-1] for command in GUEST_SHARDS.values()
                        if command[:3] == GUEST_LOCAL[1]]
        self.assertCountEqual(hosted_modes, ["simd", "performance", "os", "machine", "tinydb-learner", "tinydb-reference"])

    def assert_independent_performance_os_mapping(self, runner):
        # Validate the actual runner callbacks, not only the abstract plan:
        # both compiler loops stay intact, and the restored-object control
        # runs once, outside the performance compiler loop.
        perf, remainder = runner.split("await journey.run('performance',async()=>{", 1)[1].split(
            "await journey.run('os',async()=>{", 1)
        os = remainder.split("await journey.run('architecture',async()=>{", 1)[0]
        compiler_loop = "for(const cc of ['gcc','clang']){"
        self.assertEqual(perf.count(compiler_loop), 1)
        self.assertEqual(os.count(compiler_loop), 1)
        self.assertEqual(re.findall(
            r"runTinydbStage\(send,frame,perfReport,'([^']+)'(\+cc)?,'([^']+)'(\+cc)?,(\d+),([^\n]+)",
            perf), [
            ("performance_", "+cc", "python3 -u tools/check_performance.py --guest --compiler ", "+cc", "420000",
             "{compiler:cc},'test-results/performance-guest.json',lines=>{"),
            ("performance_d2_", "+cc", "python3 -u tools/check_performance_d2.py --guest --compiler ", "+cc", "420000",
             "{compiler:cc},'test-results/performance-guest.json',lines=>{"),
            ("advanced_c_", "+cc", "python3 -u tools/check_advanced_c.py --guest --compiler ", "+cc", "420000",
             "{compiler:cc},'test-results/performance-guest.json',lines=>{"),
            ("restored_object_pilot_controls", "", "python3 -u tools/check_project_object_reuse.py", "", "420000",
             "{compiler:'gcc',scope:'isolated-controls'},'test-results/performance-guest.json',lines=>{"),
        ])
        self.assertIn("\n   }\n   await runTinydbStage(send,frame,perfReport,'restored_object_pilot_controls'", perf)
        self.assertNotIn("tools/check_os_", runner)  # all delegated to one checked helper
        self.assertNotIn("verifyGuestOsChecks(", perf)
        self.assertIn(compiler_loop + "\n    await verifyGuestOsChecks(send,frame,osReport,cc);\n   }", os)
        self.assertEqual(runner.count("verifyGuestOsChecks("), 1)
        self.assertNotIn("runTinydbStage(", os)

    def test_independent_performance_os_mapping(self):
        runner = Path("tests/self-hosted-linux.cjs").read_text()
        self.assert_independent_performance_os_mapping(runner)
        for changed in (
            runner.replace("await verifyGuestOsChecks(send,frame,osReport,cc);", ""),
            runner.replace("await verifyGuestOsChecks(send,frame,osReport,cc);",
                           "await verifyGuestOsChecks(send,frame,osReport,'gcc');"),
            runner.replace("await verifyGuestOsChecks(send,frame,osReport,cc);",
                           "await verifyGuestOsChecks(send,frame,osReport,cc);\n    await verifyGuestOsChecks(send,frame,osReport,cc);"),
            runner.replace("tools/check_performance_d2.py", "tools/check_os_fd_io.py"),
        ):
            with self.assertRaises(AssertionError):
                self.assert_independent_performance_os_mapping(changed)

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

    def assert_workflow_shards_and_gate(self, workflow):
        sections = dict(re.findall(r"^  ([a-z0-9-]+):\n(.*?)(?=^  [a-z0-9-]+:\n|\Z)", workflow, re.M | re.S))
        for name in JOB_NAMES:
            self.assertIn(name, sections)
            self.assertEqual(re.findall(r"^        run: python3 \.github/scripts/pages_ci\.py run (.+)$",
                                        sections[name], re.M), [name])
            self.assertNotIn("continue-on-error:", sections[name])
            self.assertNotRegex(sections[name], r"(?m)^    if:")
        for name in SITE_JOBS:
            section = sections[name]
            self.assertEqual(section.count("run: npm run build"), 1)
            self.assertEqual(section.count("pages_ci.py fingerprint"), 1)
            self.assertEqual(section.count("pages_ci.py verify-site"), 1)
            self.assertIn("site: ${{ steps.verified-site.outputs.site }}", section)
            self.assertIn("EXPECTED_SITE: ${{ steps.original-site.outputs.site }}", section)
            self.assertIn("name: " + name + "-evidence", section)
        for name in ("guest-performance-checks", "guest-os-checks"):
            section = sections[name]
            self.assertIn("timeout-minutes: 90", section)
            # OS and performance are peers, not sequential needs or an
            # optional/matrix-filtered job. Their test step itself is mandatory.
            self.assertNotRegex(section, r"(?m)^    (needs|strategy):")
            self.assertRegex(section, r"(?m)^      - name: Verify real [^\n]+\n        run: python3 \.github/scripts/pages_ci\.py run " + name + "$")
        self.assertEqual(len(JOB_NAMES), 10)
        self.assertEqual(len(SITE_JOBS), 9)
        gate = sections["test-and-package"]
        needs = re.search(r"^    needs: \[([^]]+)\]", gate, re.M)
        self.assertIsNotNone(needs)
        actual = [name.strip() for name in needs.group(1).split(",")]
        self.assertEqual(set(actual), set(JOB_NAMES))
        self.assertEqual(len(actual), len(JOB_NAMES))
        self.assertIn("if: ${{ always() }}", gate)
        self.assertIn("pages_ci.py gate", gate)
        self.assertIn("needs: [test-and-package, native, portable-exchange]", sections["deploy"])

    def test_actual_workflow_shards_and_gate(self):
        workflow = Path(".github/workflows/pages.yml").read_text()
        self.assert_workflow_shards_and_gate(workflow)
        # A successful command on the wrong shard or two performance jobs
        # is not complete coverage, even if site fingerprints are identical.
        swapped = workflow.replace("pages_ci.py run guest-os-checks", "pages_ci.py run SWAPPED_OS")
        swapped = swapped.replace("pages_ci.py run guest-performance-checks", "pages_ci.py run guest-os-checks")
        swapped = swapped.replace("pages_ci.py run SWAPPED_OS", "pages_ci.py run guest-performance-checks")
        for changed in (
            swapped,
            workflow.replace("pages_ci.py run guest-os-checks", "pages_ci.py run guest-performance-checks"),
            workflow.replace("guest-performance-checks, guest-os-checks,", "guest-performance-checks,"),
            workflow.replace("  guest-os-checks:\n", "  guest-os-checks:\n    if: false\n"),
            workflow.replace("        run: python3 .github/scripts/pages_ci.py run guest-os-checks",
                             "        if: false\n        run: python3 .github/scripts/pages_ci.py run guest-os-checks"),
            workflow.replace("name: guest-os-checks-evidence", "name: guest-performance-checks-evidence"),
        ):
            with self.assertRaises(AssertionError):
                self.assert_workflow_shards_and_gate(changed)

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
