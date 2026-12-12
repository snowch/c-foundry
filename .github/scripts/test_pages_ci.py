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
from part_ci import BUILDER, LANES, OUTPUT_FIELDS, POLICY
from reference_ci import JOBS as REF_JOBS
from learner_ci import JOBS as LEARNER_JOBS, LATER as LEARNER_LATER, CAPS as LEARNER_CAPS, PREDECESSOR as LEARNER_PREDECESSOR
LEARNER_DOWNLOAD = {"prepare": "Download exact current preparation source and proof",
                    "continuity": "Download exact current continuity whole-work export and proof"}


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
            "guest-os-gcc-checks": [["node", "tests/self-hosted-linux.cjs", "c", "os-gcc"]],
            "guest-os-clang-checks": [["node", "tests/self-hosted-linux.cjs", "c", "os-clang"]],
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

    def assert_required_part_workflow(self, sections):
        # Independent configuration oracle, including complete step bodies
        # and allowed conditions rather than only abstract job names.
        def job(name, cap, dependencies=(), aggregate=False):
            self.assertIn(name, sections)
            section = sections[name]
            head = section.split("\n    steps:\n", 1)[0]
            self.assertEqual(re.findall(r"(?m)^    (?:timeout-minutes): (.+)$", head), [str(cap)])
            self.assertEqual(re.findall(r"(?m)^    if: (.+)$", head), ["${{ always() }}"] if aggregate else [])
            self.assertEqual(re.findall(r"(?m)^    needs: \[([^]]+)\]$", head),
                             [", ".join(dependencies)] if dependencies else [])
            keys = ["runs-on", "timeout-minutes"]
            if dependencies:
                keys.append("needs")
            if aggregate:
                keys.append("if")
            if name in (BUILDER, *LANES, "browser-checks", *REF_JOBS.values(), "guest-reference-checks", *LEARNER_JOBS.values(), "guest-checks"):
                keys.append("outputs")
            self.assertCountEqual(re.findall(r"(?m)^    ([a-z-]+):", head), keys)
            self.assertEqual(re.findall(r"(?m)^    runs-on: (.+)$", head), ["ubuntu-latest"])
            self.assertNotIn("continue-on-error:", section)
            entries = re.findall(r"^      - name: ([^\n]+)\n(.*?)(?=^      - name: |\Z)",
                                 section, re.M | re.S)
            steps = dict(entries)
            self.assertEqual(len(entries), len(steps))
            self.assertEqual(len(re.findall(r"(?m)^      - ", section)), len(entries))
            self.assertIn("Check out source", steps)
            self.assertEqual(steps["Check out source"].strip(), "uses: actions/checkout@v4")
            return section, steps

        def conditions(steps, allowed):
            self.assertTrue(set(allowed) <= set(steps))
            for name, body in steps.items():
                self.assertEqual(re.findall(r"(?m)^        if:[ \t]*(.*)$", body),
                                 [allowed[name]] if name in allowed else [],
                                 "Wrong step condition: " + name)

        def outputs(section, step, fields):
            header = section.split("\n    steps:\n", 1)[0]
            actual = re.findall(r"(?m)^      ([a-z]+): \$\{\{ steps\.([^ ]+)\.outputs\.([^ ]+) \}\}$", header)
            self.assertCountEqual(actual, [(key, step, key) for key in fields])
            self.assertCountEqual(re.findall(r"(?m)^      ([a-z]+):", header), fields)

        def exact_run(body, command):
            self.assertEqual(re.findall(r"(?m)^        run: (.+)$", body), [command])

        def shell_lines(body, lines):
            result = re.search(r"(?m)^        run: \|\n((?:^          [^\n]*\n)+)", body)
            self.assertIsNotNone(result)
            self.assertEqual([line[10:] for line in result.group(1).splitlines()], lines)

        def setup(steps):
            self.assertEqual(steps["Set up Node"].strip(),
                             "uses: actions/setup-node@v4\n        with:\n          node-version: '24'\n          cache: npm")
            self.assertEqual(steps["Install test dependencies"].strip(), "run: npm ci")

        policy, steps = job(POLICY, 15)
        self.assertEqual(list(steps), ["Check out source", "Set up Node", "Install test dependencies",
            "Verify CI check mapping and failure propagation",
            "Verify deterministic derived artifacts and negative controls"])
        conditions(steps, {})
        setup(steps)
        self.assertEqual(steps["Verify CI check mapping and failure propagation"].strip(),
                         "run: python3 .github/scripts/test_pages_ci.py")
        self.assertEqual(steps["Verify deterministic derived artifacts and negative controls"].strip(),
                         "run: python3 .github/scripts/test_derived_artifacts.py")
        self.assertNotIn("outputs:", policy)

        producer, steps = job(BUILDER, 45)
        self.assertEqual(list(steps), ["Check out source", "Set up Node", "Install test dependencies",
            "Select locked Linux inputs for cache", "Cache validated immutable Linux inputs",
            "Restore predecessor cache for locked inputs only", "Discard generated state and verify locked inputs",
            "Build one exact site and seal transfer artifact", "Seal exact current learner producer identity", "Upload immutable same-run tested-site input",
            "Save builder logs"])
        conditions(steps, {
            "Restore predecessor cache for locked inputs only": "steps.locked-input-cache.outputs.cache-hit != 'true'",
            "Discard generated state and verify locked inputs": "steps.locked-input-cache.outputs.cache-hit != 'true'",
            "Save builder logs": "always()",
        })
        setup(steps)
        outputs(producer, "sealed", OUTPUT_FIELDS)
        self.assertIn('run: python3 .github/scripts/pages_ci.py cache-paths >> "$GITHUB_OUTPUT"', steps["Select locked Linux inputs for cache"])
        self.assertIn("id: inputs", steps["Select locked Linux inputs for cache"])
        cache = steps["Cache validated immutable Linux inputs"]
        self.assertIn("id: locked-input-cache", cache)
        self.assertIn("uses: actions/cache@v4", cache)
        self.assertIn("path: ${{ steps.inputs.outputs.paths }}", cache)
        self.assertIn("key: c-linux-input-v2-${{ runner.os }}-${{ runner.arch }}-${{ hashFiles('tools/local-linux/**') }}", cache)
        self.assertIn("uses: actions/cache/restore@v4", steps["Restore predecessor cache for locked inputs only"])
        self.assertIn("path: .cache/local-linux", steps["Restore predecessor cache for locked inputs only"])
        self.assertIn("run: python3 .github/scripts/pages_ci.py seed-cache", steps["Discard generated state and verify locked inputs"])
        seal = steps["Build one exact site and seal transfer artifact"]
        self.assertIn("id: sealed", seal)
        self.assertIn("set -euo pipefail", seal)
        self.assertIn("python3 .github/scripts/part_ci.py build ", seal)
        self.assertIn('--archive "$RUNNER_TEMP/required-part-site/site.tar"', seal)
        self.assertIn('--receipt "$RUNNER_TEMP/required-part-site/build.json"', seal)
        shell_lines(seal, ["set -euo pipefail",
            'mkdir -p "$RUNNER_TEMP/required-part-site" test-results',
            "python3 .github/scripts/part_ci.py build " + chr(92),
            '  --archive "$RUNNER_TEMP/required-part-site/site.tar" ' + chr(92),
            '  --receipt "$RUNNER_TEMP/required-part-site/build.json" 2>&1 | tee test-results/site-build.log'])
        shell_lines(steps["Seal exact current learner producer identity"], [
            "python3 .github/scripts/learner_ci.py seal "+chr(92),
            '  --archive "$RUNNER_TEMP/required-part-site/site.tar" '+chr(92),
            '  --receipt "$RUNNER_TEMP/required-part-site/build.json" '+chr(92),
            '  --sealed "$RUNNER_TEMP/required-part-site/learner.json"'])
        transfer = steps["Upload immutable same-run tested-site input"]
        self.assertIn("uses: actions/upload-artifact@v4", transfer)
        self.assertIn("name: ${{ steps.sealed.outputs.artifact }}", transfer)
        self.assertIn("            ${{ runner.temp }}/required-part-site/site.tar\n", transfer)
        self.assertIn("            ${{ runner.temp }}/required-part-site/build.json\n", transfer)
        self.assertIn("compression-level: 0", transfer)
        self.assertIn("retention-days: 30", transfer)
        self.assertIn("if-no-files-found: error", transfer)
        self.assertEqual(transfer.strip(), "uses: actions/upload-artifact@v4\n        with:\n"
            "          name: ${{ steps.sealed.outputs.artifact }}\n          path: |\n"
            "            ${{ runner.temp }}/required-part-site/site.tar\n"
            "            ${{ runner.temp }}/required-part-site/build.json\n"
            "            ${{ runner.temp }}/required-part-site/learner.json\n"
            "          compression-level: 0\n          retention-days: 30\n          if-no-files-found: error")
        self.assertIn("name: site-build-evidence-${{ github.run_attempt }}", steps["Save builder logs"])

        for lane in LANES:
            section, steps = job(lane, 60, [BUILDER])
            self.assertEqual(list(steps), ["Check out source", "Set up Node", "Install test dependencies",
                "Install Chromium for course journeys", "Download exact producer site artifact",
                "Verify immutable site and run exact part commands", "Save part verification screenshots and logs"])
            conditions(steps, {"Save part verification screenshots and logs": "always()"})
            setup(steps)
            outputs(section, "checked", OUTPUT_FIELDS | {"coverage"})
            self.assertEqual(steps["Install Chromium for course journeys"].strip(), "uses: ./.github/actions/install-chromium")
            download = steps["Download exact producer site artifact"]
            self.assertIn("uses: actions/download-artifact@v4", download)
            self.assertIn("name: ${{ needs.site-build.outputs.artifact }}", download)
            self.assertIn("path: ${{ runner.temp }}/required-part-site", download)
            run = steps["Verify immutable site and run exact part commands"]
            self.assertIn("id: checked", run)
            self.assertIn("BUILD_OUTPUTS_JSON: ${{ toJSON(needs.site-build.outputs) }}", run)
            self.assertIn("set -euo pipefail", run)
            self.assertIn("python3 .github/scripts/part_ci.py run " + lane + " ", run)
            self.assertIn('--archive "$RUNNER_TEMP/required-part-site/site.tar"', run)
            self.assertIn('--receipt "$RUNNER_TEMP/required-part-site/build.json"', run)
            shell_lines(run, ["set -euo pipefail", "mkdir -p test-results",
                "python3 .github/scripts/part_ci.py run " + lane + " " + chr(92),
                '  --archive "$RUNNER_TEMP/required-part-site/site.tar" ' + chr(92),
                '  --receipt "$RUNNER_TEMP/required-part-site/build.json" 2>&1 | tee test-results/part-lane.log'])
            evidence = steps["Save part verification screenshots and logs"]
            self.assertIn("uses: actions/upload-artifact@v4", evidence)
            self.assertIn("name: " + lane + "-evidence-${{ github.run_attempt }}", evidence)
            self.assertIn("path: test-results/", evidence)
            self.assertNotIn("npm run build", section)
            self.assertNotIn("actions/cache@", section)

        static, steps = job("static-checks", 15, [BUILDER, *LANES, POLICY], True)
        self.assertEqual(list(steps), ["Check out source", "Require every part and original static policy check"])
        conditions(steps, {})
        self.assertNotIn("outputs:", static)
        self.assertIn("NEEDS_JSON: ${{ toJSON(needs) }}", steps["Require every part and original static policy check"])
        exact_run(steps["Require every part and original static policy check"], "python3 .github/scripts/part_ci.py gate static")

        browser, steps = job("browser-checks", 60, [BUILDER, *LANES], True)
        self.assertEqual(list(steps), ["Check out source", "Require every part to pass with identical tested site and exact coverage",
            "Collect raw part verification screenshots and logs", "Save browser verification screenshots and logs",
            "Download current tested site for Pages", "Restore and verify exact successful browser site for Pages",
            "Configure GitHub Pages", "Upload current tested site"])
        conditions(steps, {
            "Collect raw part verification screenshots and logs": "always()",
            "Save browser verification screenshots and logs": "always()",
            **{name: "github.ref == 'refs/heads/main'" for name in list(steps)[4:]},
        })
        outputs(browser, "checked-parts", OUTPUT_FIELDS)
        gate = steps["Require every part to pass with identical tested site and exact coverage"]
        self.assertIn("id: checked-parts", gate)
        self.assertIn("NEEDS_JSON: ${{ toJSON(needs) }}", gate)
        exact_run(gate, "python3 .github/scripts/part_ci.py gate browser")
        self.assertIn("pattern: part-*-evidence-*", steps["Collect raw part verification screenshots and logs"])
        self.assertIn("'browser-checks-evidence'", steps["Save browser verification screenshots and logs"])
        download = steps["Download current tested site for Pages"]
        self.assertIn("uses: actions/download-artifact@v4", download)
        self.assertIn("name: ${{ needs.site-build.outputs.artifact }}", download)
        self.assertIn("path: ${{ runner.temp }}/required-part-site", download)
        restore = steps["Restore and verify exact successful browser site for Pages"]
        self.assertIn("BUILD_OUTPUTS_JSON: ${{ toJSON(needs.site-build.outputs) }}", restore)
        self.assertIn("EXPECTED_SITE: ${{ steps.checked-parts.outputs.site }}", restore)
        self.assertIn("python3 .github/scripts/part_ci.py restore-pages ", restore)
        self.assertIn('--archive "$RUNNER_TEMP/required-part-site/site.tar"', restore)
        self.assertIn('--receipt "$RUNNER_TEMP/required-part-site/build.json"', restore)
        shell_lines(restore, ["python3 .github/scripts/part_ci.py restore-pages " + chr(92),
            '  --archive "$RUNNER_TEMP/required-part-site/site.tar" ' + chr(92),
            '  --receipt "$RUNNER_TEMP/required-part-site/build.json"'])
        self.assertIn("uses: actions/configure-pages@v5", steps["Configure GitHub Pages"])
        self.assertIn("uses: actions/upload-pages-artifact@v3", steps["Upload current tested site"])
        self.assertIn("path: .build/site", steps["Upload current tested site"])

        # The reference role consumes exactly the same immutable producer;
        # explicit jobs give the stable aggregate a complete dependency set.
        for group, role in REF_JOBS.items():
            section, steps = job(role, 90, [BUILDER])
            self.assertEqual(list(steps), ["Check out source", "Set up Node", "Install test dependencies",
                "Install Chromium for course journeys", "Download exact producer site artifact",
                "Verify immutable site and execute real reference range",
                "Save actual reference range raw evidence and logs"])
            conditions(steps, {"Save actual reference range raw evidence and logs": "always()"})
            setup(steps)
            outputs(section, "checked", OUTPUT_FIELDS | {"coverage", "evidence"})
            self.assertEqual(steps["Install Chromium for course journeys"].strip(),
                             "uses: ./.github/actions/install-chromium")
            download = steps["Download exact producer site artifact"]
            self.assertEqual(download.strip(), "uses: actions/download-artifact@v4\n        with:\n"
                "          name: ${{ needs.site-build.outputs.artifact }}\n          path: ${{ runner.temp }}/required-part-site")
            run = steps["Verify immutable site and execute real reference range"]
            self.assertIn("id: checked", run)
            self.assertIn("BUILD_OUTPUTS_JSON: ${{ toJSON(needs.site-build.outputs) }}", run)
            self.assertIn("shell: bash", run)
            shell_lines(run, ["set -euo pipefail", "mkdir -p test-results",
                "python3 .github/scripts/reference_ci.py run " + group + " " + chr(92),
                '  --archive "$RUNNER_TEMP/required-part-site/site.tar" ' + chr(92),
                '  --receipt "$RUNNER_TEMP/required-part-site/build.json" 2>&1 | tee test-results/reference-lane.log'])
            evidence = steps["Save actual reference range raw evidence and logs"]
            self.assertIn("uses: actions/upload-artifact@v4", evidence)
            self.assertIn("name: required-reference-" + group + "-${{ github.run_id }}-${{ github.run_attempt }}", evidence)
            self.assertIn("path: test-results/", evidence)
            self.assertIn("if-no-files-found: error", evidence)
            self.assertNotIn("npm run build", section)
            self.assertNotIn("actions/cache@", section)
        reference, steps = job("guest-reference-checks", 90, [BUILDER, *REF_JOBS.values()], True)
        self.assertEqual(list(steps), ["Check out source", "Set up Node for original reference oracle replay",
            "Download all exact current-attempt raw reference artifacts",
            "Require all real reference ranges and original full callback profile oracle",
            "Save original reference evidence context with raw range logs"])
        conditions(steps, {name: "always()" for name in list(steps)[2:]})
        outputs(reference, "checked-reference", OUTPUT_FIELDS | {"coverage"})
        self.assertEqual(steps["Set up Node for original reference oracle replay"].strip(),
                         "uses: actions/setup-node@v4\n        with:\n          node-version: '24'")
        download = steps["Download all exact current-attempt raw reference artifacts"]
        self.assertIn("uses: actions/download-artifact@v4", download)
        self.assertIn("pattern: required-reference-*-${{ github.run_id }}-${{ github.run_attempt }}", download)
        self.assertIn("path: test-results/reference-evidence", download)
        self.assertIn("merge-multiple: false", download)
        union = steps["Require all real reference ranges and original full callback profile oracle"]
        self.assertIn("id: checked-reference", union)
        self.assertIn("NEEDS_JSON: ${{ toJSON(needs) }}", union)
        self.assertIn("shell: bash", union)
        shell_lines(union, ["set -euo pipefail", "mkdir -p test-results",
            "python3 .github/scripts/reference_ci.py gate " + chr(92),
            "  --lane-root test-results/reference-evidence 2>&1 | tee test-results/reference-union.log"])
        self.assertIn("'guest-reference-checks-evidence'", steps["Save original reference evidence context with raw range logs"])
        self.assertNotIn("npm run build", reference)
        self.assertNotIn("actions/cache@", reference)
        # Exact current learner graph; each role is required via the stable
        # guest-checks aggregate. Continuity and Part5 cannot wait for prep.
        for role, name in LEARNER_JOBS.items():
            before = LEARNER_PREDECESSOR.get(role)
            deps = [BUILDER, LEARNER_JOBS[before]] if before else [BUILDER]
            section, steps = job(name, LEARNER_CAPS[role], deps)
            names = ["Check out source", "Set up Node", "Install test dependencies",
                "Install Chromium for course journeys", "Download exact producer site artifact"]
            if before: names.append(LEARNER_DOWNLOAD[before])
            names += ["Verify immutable site and execute real learner role",
                      "Upload successful actual learner role proof", "Save raw learner failure diagnostics"]
            self.assertEqual(list(steps), names)
            conditions(steps, {"Save raw learner failure diagnostics": "${{ always() && !success() }}"})
            setup(steps)
            outputs(section, "checked", OUTPUT_FIELDS | {"coverage","evidence"})
            self.assertEqual(steps["Install Chromium for course journeys"].strip(), "uses: ./.github/actions/install-chromium")
            self.assertEqual(steps["Download exact producer site artifact"].strip(),
                "uses: actions/download-artifact@v4\n        with:\n"
                "          name: ${{ needs.site-build.outputs.artifact }}\n          path: ${{ runner.temp }}/required-part-site")
            if before:
                self.assertEqual(steps[LEARNER_DOWNLOAD[before]].strip(),
                    "uses: actions/download-artifact@v4\n        with:\n"
                    "          name: required-learner-"+before+"-${{ github.run_id }}-${{ github.run_attempt }}\n"
                    "          path: ${{ runner.temp }}/learner-predecessor")
            run=steps["Verify immutable site and execute real learner role"]
            self.assertIn("id: checked",run)
            self.assertIn("BUILD_OUTPUTS_JSON: ${{ toJSON(needs.site-build.outputs) }}",run)
            if before:self.assertIn("PREP_OUTPUTS_JSON: ${{ toJSON(needs."+LEARNER_JOBS[before]+".outputs) }}",run)
            else:self.assertNotIn("PREP_OUTPUTS_JSON",run)
            self.assertIn("shell: bash",run)
            lines=["set -euo pipefail","mkdir -p test-results",
                "python3 .github/scripts/learner_ci.py run "+role+" "+chr(92),
                '  --archive "$RUNNER_TEMP/required-part-site/site.tar" '+chr(92),
                '  --receipt "$RUNNER_TEMP/required-part-site/build.json" '+chr(92),
                '  --sealed "$RUNNER_TEMP/required-part-site/learner.json" '+chr(92),
                '  --work "$RUNNER_TEMP/learner-work" '+chr(92)]
            if before:lines+=['  --proof "$RUNNER_TEMP/learner-proof" '+chr(92),
                '  --prep "$RUNNER_TEMP/learner-predecessor" 2>&1 | tee test-results/learner-role.log']
            else:lines+=['  --proof "$RUNNER_TEMP/learner-proof" 2>&1 | tee test-results/learner-role.log']
            shell_lines(run,lines)
            proof=steps["Upload successful actual learner role proof"]
            self.assertEqual(proof.strip(),"uses: actions/upload-artifact@v4\n        with:\n"
                "          name: required-learner-"+role+"-${{ github.run_id }}-${{ github.run_attempt }}\n"
                "          path: ${{ runner.temp }}/learner-proof/\n          if-no-files-found: error")
            diag=steps["Save raw learner failure diagnostics"]
            self.assertIn("name: learner-diagnostic-"+role+"-${{ github.run_id }}-${{ github.run_attempt }}",diag)
            self.assertIn("if-no-files-found: ignore",diag)
            self.assertNotIn("npm run build",section);self.assertNotIn("actions/cache@",section)
        learner,steps=job("guest-checks",30,[BUILDER,*LEARNER_JOBS.values()],True)
        self.assertEqual(list(steps),["Check out source","Set up Node for complete learner oracle replay",
            "Download all exact current-attempt raw learner artifacts","Download exact producer site for independent binding",
            "Require complete actual learner ranges and genuine whole-work continuity restore",
            "Save learner union and actual raw role evidence"])
        conditions(steps,{name:"always()" for name in list(steps)[2:]})
        outputs(learner,"checked-learner",OUTPUT_FIELDS|{"coverage"})
        self.assertEqual(steps["Set up Node for complete learner oracle replay"].strip(),
            "uses: actions/setup-node@v4\n        with:\n          node-version: '24'")
        download=steps["Download all exact current-attempt raw learner artifacts"]
        self.assertIn("pattern: required-learner-*-${{ github.run_id }}-${{ github.run_attempt }}",download)
        self.assertIn("path: test-results/learner-evidence",download);self.assertIn("merge-multiple: false",download)
        site=steps["Download exact producer site for independent binding"]
        self.assertIn("name: ${{ needs.site-build.outputs.artifact }}",site)
        self.assertIn("path: ${{ runner.temp }}/required-part-site",site)
        union=steps["Require complete actual learner ranges and genuine whole-work continuity restore"]
        self.assertIn("id: checked-learner",union);self.assertIn("NEEDS_JSON: ${{ toJSON(needs) }}",union)
        self.assertIn("shell: bash",union)
        shell_lines(union,["set -euo pipefail","mkdir -p test-results",
            "python3 .github/scripts/learner_ci.py gate "+chr(92),
            "  --root test-results/learner-evidence "+chr(92),
            '  --archive "$RUNNER_TEMP/required-part-site/site.tar" '+chr(92),
            '  --receipt "$RUNNER_TEMP/required-part-site/build.json" '+chr(92),
            '  --sealed "$RUNNER_TEMP/required-part-site/learner.json" '+chr(92),
            '  --work "$RUNNER_TEMP/learner-union" '+chr(92),
            "  --evidence test-results/learner-union.json 2>&1 | tee test-results/learner-union.log"])
        self.assertIn("'guest-checks-evidence'",steps["Save learner union and actual raw role evidence"])
        self.assertNotIn("npm run build",learner);self.assertNotIn("actions/cache@",learner)
        package_needs = ("static-checks", "browser-checks", "guest-checks", "guest-reference-checks",
                         "guest-upload-checks", "guest-simd-checks", "guest-performance-checks",
                         "guest-os-gcc-checks", "guest-os-clang-checks", "guest-architecture-checks", "guest-help-checks")
        self.assertCountEqual(package_needs, JOB_NAMES)
        package, steps = job("test-and-package", 5, package_needs, True)
        self.assertEqual(list(steps), ["Check out source", "Require every shard to succeed with identical tested site",
            "Require browser and reference aggregate same immutable producer lineage",
            "Require learner aggregate same immutable producer lineage"])
        conditions(steps, {})
        self.assertNotIn("outputs:", package)
        original = steps["Require every shard to succeed with identical tested site"]
        self.assertIn("NEEDS_JSON: ${{ toJSON(needs) }}", original)
        exact_run(original, "python3 .github/scripts/pages_ci.py gate")
        lineage = steps["Require browser and reference aggregate same immutable producer lineage"]
        self.assertIn("NEEDS_JSON: ${{ toJSON(needs) }}", lineage)
        exact_run(lineage, "python3 .github/scripts/reference_ci.py package-lineage")
        learner_lineage=steps["Require learner aggregate same immutable producer lineage"]
        self.assertIn("NEEDS_JSON: ${{ toJSON(needs) }}",learner_lineage)
        exact_run(learner_lineage,"python3 .github/scripts/learner_ci.py package-lineage")


    def test_required_learner_controls(self):
        subprocess.run(["python3",".github/scripts/test_learner_ci.py"],check=True)

    def test_learner_workflow_negative_controls(self):
        workflow=Path(".github/workflows/pages.yml").read_text()
        def check(value):
            sections=dict(re.findall(r"^  ([a-z0-9-]+):\n(.*?)(?=^  [a-z0-9-]+:\n|\Z)",value,re.M|re.S))
            self.assert_required_part_workflow(sections)
        check(workflow)
        def mutate(old,new):
            self.assertIn(old,workflow)
            changed=workflow.replace(old,new,1)
            self.assertNotEqual(changed,workflow)
            with self.assertRaises(AssertionError):check(changed)
        for role,name in LEARNER_JOBS.items():
            mutate("  "+name+":\n","  "+name+":\n    if: false\n")
            mutate("  "+name+":\n","  "+name+":\n    continue-on-error: true\n")
            deps="site-build, "+LEARNER_JOBS[LEARNER_PREDECESSOR[role]] if role in LEARNER_PREDECESSOR else "site-build"
            mutate("  "+name+":\n    needs: ["+deps+"]","  "+name+":\n    needs: []")
            mutate("learner_ci.py run "+role+" ","learner_ci.py run "+("part5" if role!="part5" else "continuity")+" ")
            mutate("name: required-learner-"+role+"-","name: stale-learner-")
        mutate("  learner-continuity:\n    needs: [site-build]","  learner-continuity:\n    needs: [site-build, learner-prefix-prepare]")
        mutate("  learner-range-part5:\n    needs: [site-build]","  learner-range-part5:\n    needs: [site-build, learner-prefix-prepare]")
        mutate("name: required-learner-prepare-${{ github.run_id }}-${{ github.run_attempt }}","name: required-learner-prepare-${{ github.run_id }}-1")
        mutate("      - name: Upload successful actual learner role proof\n","      - name: Upload successful actual learner role proof\n        if: false\n")
        mutate("pattern: required-learner-*-${{ github.run_id }}-${{ github.run_attempt }}","pattern: required-learner-*-${{ github.run_id }}-1")
        mutate("learner_ci.py gate ","learner_ci.py run part5 ")
        mutate("2>&1 | tee test-results/learner-role.log","2>&1 | tee test-results/learner-role.log || true")
        mutate("2>&1 | tee test-results/learner-union.log","2>&1 | tee test-results/learner-union.log || true")
        mutate("learner_ci.py seal ","learner_ci.py package-lineage ")
        mutate("run: python3 .github/scripts/learner_ci.py package-lineage","run: true")
        mutate("site: ${{ steps.checked-learner.outputs.site }}","site: ${{ steps.checked-learner.outputs.receipt }}")
        mutate("learner-continuity, learner-restored-1, learner-restored-2, learner-restored-3]","learner-continuity]")
        mutate("learner-restored-2, learner-restored-3]","learner-restored-2]")
        mutate("  learner-restored-1:\n    needs: [site-build, learner-continuity]","  learner-restored-1:\n    needs: [site-build, learner-prefix-prepare]")
        mutate("name: required-learner-continuity-${{ github.run_id }}-${{ github.run_attempt }}\n          path: ${{ runner.temp }}/learner-predecessor","name: required-learner-continuity-${{ github.run_id }}-1\n          path: ${{ runner.temp }}/learner-predecessor")
        mutate("learner-range-part11c, learner-range-part11d,","learner-range-part11c,")
        mutate("      - name: Require complete actual learner ranges and genuine whole-work continuity restore\n","      - name: Require complete actual learner ranges and genuine whole-work continuity restore\n        if: false\n")

    def test_required_reference_controls(self):
        subprocess.run(["python3", ".github/scripts/test_reference_ci.py"], check=True)

    def test_reference_workflow_negative_controls(self):
        workflow = Path(".github/workflows/pages.yml").read_text()
        def check(value):
            sections = dict(re.findall(r"^  ([a-z0-9-]+):\n(.*?)(?=^  [a-z0-9-]+:\n|\Z)", value, re.M | re.S))
            self.assert_required_part_workflow(sections)
        check(workflow)

        def mutate(old, new):
            self.assertIn(old, workflow)
            changed = workflow.replace(old, new, 1)
            self.assertNotEqual(changed, workflow)
            with self.assertRaises(AssertionError):
                check(changed)

        # Allowed condition key order remains independent of action key order.
        original = "      - name: Save actual reference range raw evidence and logs\n        if: always()\n        uses: actions/upload-artifact@v4"
        reordered = workflow.replace(original, "      - name: Save actual reference range raw evidence and logs\n        uses: actions/upload-artifact@v4\n        if: always()")
        self.assertNotEqual(reordered, workflow)
        check(reordered)
        for group, role in REF_JOBS.items():
            mutate("  " + role + ":\n", "  " + role + ":\n    if: false\n")
            mutate("  " + role + ":\n", "  " + role + ":\n    continue-on-error: true\n")
            mutate("  " + role + ":\n    needs: [site-build]", "  " + role + ":\n    needs: []")
            mutate("  " + role + ":\n    needs: [site-build]\n    runs-on: ubuntu-latest\n    timeout-minutes: 90",
                   "  " + role + ":\n    needs: [site-build]\n    runs-on: ubuntu-latest\n    timeout-minutes: 160")
            mutate("reference_ci.py run " + group + " ", "reference_ci.py run " + ("advanced-journal-service" if group != "advanced-journal-service" else "core-parts5-6") + " ")
            mutate("name: required-reference-" + group + "-", "name: wrong-reference-")
        mutate("    needs: [site-build, guest-reference-core, guest-reference-query, guest-reference-coordination, guest-reference-journal]",
               "    needs: [site-build, guest-reference-core, guest-reference-query, guest-reference-coordination]")
        mutate("  guest-reference-checks:\n    # Stable required reference context; no optional proof or prior raw lane.\n    if: ${{ always() }}",
               "  guest-reference-checks:\n    # Stable required reference context; no optional proof or prior raw lane.\n    if: false")
        mutate("evidence: ${{ steps.checked.outputs.evidence }}", "evidence: ${{ steps.checked.outputs.site }}")
        mutate("site: ${{ steps.checked-reference.outputs.site }}", "site: ${{ steps.checked-reference.outputs.receipt }}")
        mutate("pattern: required-reference-*-${{ github.run_id }}-${{ github.run_attempt }}",
               "pattern: required-reference-*-${{ github.run_id }}-1")
        mutate("reference_ci.py gate ", "reference_ci.py run core-parts5-6 ")
        mutate("2>&1 | tee test-results/reference-lane.log", "2>&1 | tee test-results/reference-lane.log || true")
        mutate("2>&1 | tee test-results/reference-union.log", "2>&1 | tee test-results/reference-union.log || true")
        mutate("run: python3 .github/scripts/reference_ci.py package-lineage", "run: true")
        mutate("      - name: Require browser and reference aggregate same immutable producer lineage\n",
               "      - name: Require browser and reference aggregate same immutable producer lineage\n        if: false\n")
        mutate("run: python3 .github/scripts/pages_ci.py gate", "run: true")

    def test_required_part_controls(self):
        subprocess.run(["python3", ".github/scripts/test_part_ci.py"], check=True)

    def test_part_workflow_negative_controls(self):
        workflow = Path(".github/workflows/pages.yml").read_text()
        def check(value):
            sections = dict(re.findall(r"^  ([a-z0-9-]+):\n(.*?)(?=^  [a-z0-9-]+:\n|\Z)", value, re.M | re.S))
            self.assert_required_part_workflow(sections)
        check(workflow)
        def mutate(old, new):
            self.assertIn(old, workflow)
            changed = workflow.replace(old, new, 1)
            self.assertNotEqual(changed, workflow)
            with self.assertRaises(AssertionError):
                check(changed)
        for lane in LANES:
            mutate("  " + lane + ":\n", "  " + lane + ":\n    if: false\n")
            mutate("  " + lane + ":\n", "  " + lane + ":\n    continue-on-error: true\n")
            mutate("part_ci.py run " + lane + " ", "part_ci.py run part-shared-companion " if lane != LANES[-1] else "part_ci.py run part-foundations ")
            mutate("name: " + lane + "-evidence-", "name: wrong-evidence-")
        mutate("    needs: [site-build, part-foundations, part-tinydb-content, part-systems-performance, part-shared-companion, static-policy-checks]",
               "    needs: [site-build, part-foundations, part-tinydb-content, part-systems-performance, part-shared-companion]")
        mutate("    needs: [site-build, part-foundations, part-tinydb-content, part-systems-performance, part-shared-companion]",
               "    needs: [site-build, part-foundations, part-tinydb-content, part-systems-performance]")
        mutate("    needs: [site-build]\n", "    needs: []\n")
        mutate("  site-build:\n", "  site-build:\n    if: false\n")
        mutate("  static-policy-checks:\n", "  static-policy-checks:\n    if: false\n")
        mutate("run: python3 .github/scripts/test_pages_ci.py", "run: true")
        mutate("run: python3 .github/scripts/test_derived_artifacts.py", "run: true")
        mutate("part_ci.py build ", "part_ci.py gate browser ")
        mutate("if-no-files-found: error", "if-no-files-found: ignore")
        mutate("name: ${{ needs.site-build.outputs.artifact }}", "name: wrong")
        mutate("BUILD_OUTPUTS_JSON: ${{ toJSON(needs.site-build.outputs) }}", "BUILD_OUTPUTS_JSON: wrong")
        mutate("coverage: ${{ steps.checked.outputs.coverage }}", "coverage: ${{ steps.checked.outputs.site }}")
        mutate("run: python3 .github/scripts/part_ci.py gate static", "run: true")
        mutate("run: python3 .github/scripts/part_ci.py gate browser", "run: true")
        mutate("site: ${{ steps.checked-parts.outputs.site }}", "site: ${{ steps.checked-parts.outputs.receipt }}")
        mutate("EXPECTED_SITE: ${{ steps.checked-parts.outputs.site }}", "EXPECTED_SITE: wrong")
        mutate("part_ci.py restore-pages ", "part_ci.py run part-foundations ")
        mutate("          path: .build/site\n", "          path: dist\n")
        mutate("      - name: Upload current tested site\n        if: github.ref == 'refs/heads/main'",
               "      - name: Upload current tested site\n        if: false")
        mutate("    if: ${{ always() }}\n", "    if: false\n")
        mutate("python3 .github/scripts/part_ci.py gate browser", "python3 .github/scripts/part_ci.py gate browser || true")
        mutate("2>&1 | tee test-results/part-lane.log", "2>&1 | tee test-results/part-lane.log || true")
        mutate("2>&1 | tee test-results/site-build.log", "2>&1 | tee test-results/site-build.log || true")
        mutate("    timeout-minutes: 45\n", "    timeout-minutes: 90\n")
        mutate("  site-build:\n", "  site-build:\n    needs: static-policy-checks\n")
        mutate("  part-foundations:\n", "  part-foundations:\n    strategy: {}\n")
        mutate("      - name: Save builder logs", "      - run: true\n      - name: Save builder logs")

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
                             ["30"] if job == "guest-checks" else ["90"])
        self.assertNotRegex(native, r"(?m)^ +if:")
        self.assertNotRegex(native, r"(?m)^    (needs|strategy):")
        self.assertNotIn("continue-on-error:", native)
        self.assertEqual(native.count("docker build -f .github/native/Dockerfile -t c-foundry-native ."), 1)
        self.assertEqual(native.count("c-foundry-native sh -c '"), 1)
        # The dedicated library contract is now mandatory in both real native compiler paths.
        self.assertEqual(native.count("make check-libraries "), 2)
        self.assertEqual(native.count("make check-libraries CC=gcc"), 1)
        self.assertEqual(native.count("make check-libraries CC=clang"), 1)
        self.assertIn("make sanitize && make check-libraries CC=gcc && make check-libraries CC=clang && make check-examples", native)
        self.assertIn("make check-projects && make check-projects CC=clang && make check-projects SANITIZE=1 && python3 tests/project-profile-diagnostics.py", native)
        self.assert_required_part_workflow(sections)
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
        learner_cap = "    timeout-minutes: 30\n    outputs:\n      site: ${{ steps.checked-learner.outputs.site }}\n"

        def change_learner(old, new):
            # Modify only the required learner job, not peer fingerprints.
            before, rest = workflow.split("\n  guest-checks:\n", 1)
            learner, after = rest.split("\n  guest-reference-core:\n", 1)
            self.assertEqual(learner.count(old), 1)
            return before + "\n  guest-checks:\n" + learner.replace(old, new) + "\n  guest-reference-core:\n" + after

        # The legitimate evidence condition may come after its action.
        reordered_learner = change_learner("      - name: Save learner union and actual raw role evidence\n        if: always()\n        uses: actions/upload-artifact@v4\n",
                                           "      - name: Save learner union and actual raw role evidence\n        uses: actions/upload-artifact@v4\n        if: always()\n")
        self.assert_bounded_capacity_preserves_required_gate(reordered_learner)
        for changed in (
            workflow.replace(native_cap, native_cap.replace("25", "15")),
            workflow.replace(native_cap, native_cap.replace("25", "90")),
            workflow.replace(native_cap, native_cap.replace("    timeout-minutes: 25\n", "")),
            workflow.replace("  native:\n", "  native:\n    if: false\n"),
            workflow.replace("  native:\n", "  native:\n    continue-on-error: true\n"),
            workflow.replace("      - name: Test native foundations with GCC, Clang, and sanitizers\n", "      - name: Test native foundations with GCC, Clang, and sanitizers\n        if: false\n"),
            workflow.replace("make check-projects CC=clang && ", ""),
            workflow.replace("make check-libraries CC=gcc && ", ""),
            workflow.replace("make check-libraries CC=clang && ", ""),
            workflow.replace("make check-libraries CC=gcc && make check-libraries CC=clang", "true"),
            workflow.replace("make check-libraries CC=gcc && make check-libraries CC=clang",
                             "make check-libraries CC=clang && make check-libraries CC=gcc"),
            workflow.replace("make check-libraries CC=clang", "make check-libraries CC=gcc"),
            workflow.replace(learner_cap, learner_cap.replace("30", "90")),
            workflow.replace(learner_cap, learner_cap.replace("30", "120")),
            workflow.replace(learner_cap, learner_cap.replace("30", "240")),
            workflow.replace(learner_cap, learner_cap.replace("    timeout-minutes: 30\n", "")),
            workflow.replace("  guest-checks:\n", "  guest-checks:\n    if: false\n"),
            workflow.replace("  guest-checks:\n", "  guest-checks:\n    continue-on-error: true\n"),
            change_learner("      - name: Require complete actual learner ranges and genuine whole-work continuity restore\n",
                "      - name: Require complete actual learner ranges and genuine whole-work continuity restore\n        if: false\n"),
            change_learner("python3 .github/scripts/learner_ci.py gate ", "python3 .github/scripts/learner_ci.py run part5 "),
            change_learner("2>&1 | tee test-results/learner-union.log", "2>&1 | tee test-results/learner-union.log || true"),
            change_learner("pattern: required-learner-*-${{ github.run_id }}-${{ github.run_attempt }}", "pattern: required-learner-*-old"),
            change_learner("'guest-checks-evidence'", "'guest-reference-checks-evidence'"),
            workflow.replace("run: python3 .github/scripts/learner_ci.py package-lineage","run: true"),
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
        # The original full local/diagnostic role mapping remains exact.
        # Hosted learner dependencies are independently verified above.
        original_modes = [command[-1] for command in GUEST_SHARDS.values()
                        if command[:3] == GUEST_LOCAL[1]]
        self.assertCountEqual(original_modes, ["simd", "performance", "os-gcc", "os-clang", "machine", "tinydb-learner", "tinydb-reference"])

    def assert_independent_simd_application_watchdog(self, runner):
        block = runner.split("await journey.run('simd-foundations',async()=>{", 1)[1].split(
            "await journey.run('performance',async()=>{", 1)[0]
        self.assertEqual(block.count("for(const cc of ['gcc','clang']){"), 1)
        # Two actual compiler callbacks, unchanged commands, output and checker fields;
        # only the measured GCC/Clang applications outer frames receive added margin.
        self.assertEqual(re.findall(
            r"runTinydbStage\(send,frame,simdReport,([^\n]+)", block), [
            "'simd_foundations_'+cc,'python3 -u tools/check_simd_foundations.py --guest --compiler '+cc,420000,{compiler:cc},'test-results/simd-foundations-guest.json',lines=>{",
            "'simd_applications_'+cc,'python3 -u tools/check_simd_applications.py --guest --compiler '+cc,600000,{compiler:cc},'test-results/simd-foundations-guest.json',lines=>{",
        ])

    def test_independent_simd_application_watchdog(self):
        runner = Path("tests/self-hosted-linux.cjs").read_text()
        self.assert_independent_simd_application_watchdog(runner)
        margin = "check_simd_applications.py --guest --compiler '+cc,600000"
        for changed in (
            runner.replace(margin, margin.replace("600000", "420000")),
            runner.replace(margin, margin.replace("600000", "cc==='clang'?600000:420000")),
            runner.replace(margin, margin.replace("600000", "cc==='gcc'?600000:420000")),
            runner.replace("check_simd_foundations.py --guest --compiler '+cc,420000", "check_simd_foundations.py --guest --compiler '+cc,600000"),
            runner.replace("check_simd_applications.py --guest --compiler", "check_simd_foundations.py --guest --compiler"),
        ):
            self.assertNotEqual(changed, runner)
            with self.assertRaises(AssertionError):
                self.assert_independent_simd_application_watchdog(changed)

    def assert_independent_performance_os_mapping(self, runner):
        # Validate the actual runner callbacks, not only the abstract plan:
        # both compiler loops stay intact, and the restored-object control
        # runs once, outside the performance compiler loop.
        perf, remainder = runner.split("await journey.run('performance',async()=>{", 1)[1].split(
            "await journey.run('os',async()=>{", 1)
        os = remainder.split("await journey.run('architecture',async()=>{", 1)[0]
        compiler_loop = "for(const cc of ['gcc','clang']){"
        self.assertEqual(perf.count(compiler_loop), 1)
        os_loop = "for(const cc of mode==='os-gcc'?['gcc']:mode==='os-clang'?['clang']:['gcc','clang']){"
        self.assertEqual(os.count(os_loop), 1)
        self.assertNotIn(compiler_loop, os)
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
        self.assertIn(os_loop + "\n    await verifyGuestOsChecks(send,frame,osReport,cc);\n   }", os)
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
            # Each hosted OS compiler job must run exactly its own compiler.
            runner.replace("mode==='os-clang'?['clang']", "mode==='os-clang'?['gcc']"),
            runner.replace("mode==='os-gcc'?['gcc']", "mode==='os-gcc'?['gcc','clang']"),
            runner.replace(":['gcc','clang']){\n    await verifyGuestOsChecks", ":['gcc']){\n    await verifyGuestOsChecks"),
        ):
            self.assertNotEqual(changed, runner)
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
        self.assert_required_part_workflow(sections)
        for name in GUEST_SHARDS:
            # These stable names have separately verified exact role graphs.
            if name in ("guest-reference-checks", "guest-checks"):
                continue
            self.assertIn(name, sections)
            self.assertEqual(re.findall(r"^        run: python3 \.github/scripts/pages_ci\.py run (.+)$",
                                        sections[name], re.M), [name])
            self.assertNotIn("continue-on-error:", sections[name])
            self.assertNotRegex(sections[name], r"(?m)^    if:")
        for name in GUEST_SHARDS:
            # These stable names have separately verified exact role graphs.
            if name in ("guest-reference-checks", "guest-checks"):
                continue
            section = sections[name]
            self.assertEqual(section.count("run: npm run build"), 1)
            self.assertEqual(section.count("pages_ci.py fingerprint"), 1)
            self.assertEqual(section.count("pages_ci.py verify-site"), 1)
            self.assertIn("site: ${{ steps.verified-site.outputs.site }}", section)
            self.assertIn("EXPECTED_SITE: ${{ steps.original-site.outputs.site }}", section)
            self.assertIn("name: " + name + "-evidence", section)
        for name in ("guest-performance-checks", "guest-os-gcc-checks", "guest-os-clang-checks"):
            section = sections[name]
            self.assertIn("timeout-minutes: 90", section)
            # OS and performance are peers, not sequential needs or an
            # optional/matrix-filtered job. Their test step itself is mandatory.
            self.assertNotRegex(section, r"(?m)^    (needs|strategy):")
            self.assertRegex(section, r"(?m)^      - name: Verify real [^\n]+\n        run: python3 \.github/scripts/pages_ci\.py run " + name + "$")
        self.assertEqual(len(JOB_NAMES), 11)
        self.assertEqual(len(SITE_JOBS), 10)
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
        swapped = workflow.replace("pages_ci.py run guest-os-gcc-checks", "pages_ci.py run SWAPPED_OS")
        swapped = swapped.replace("pages_ci.py run guest-os-clang-checks", "pages_ci.py run guest-os-gcc-checks")
        swapped = swapped.replace("pages_ci.py run SWAPPED_OS", "pages_ci.py run guest-os-clang-checks")
        for changed in (
            swapped,
            workflow.replace("pages_ci.py run guest-os-clang-checks", "pages_ci.py run guest-os-gcc-checks"),
            workflow.replace("pages_ci.py run guest-os-gcc-checks", "pages_ci.py run guest-performance-checks"),
            workflow.replace("guest-os-gcc-checks, guest-os-clang-checks,", "guest-os-gcc-checks,"),
            workflow.replace("guest-os-gcc-checks, guest-os-clang-checks,", "guest-os-clang-checks,"),
            workflow.replace("  guest-os-clang-checks:\n", "  guest-os-clang-checks:\n    if: false\n"),
            workflow.replace("        run: python3 .github/scripts/pages_ci.py run guest-os-gcc-checks",
                             "        if: false\n        run: python3 .github/scripts/pages_ci.py run guest-os-gcc-checks"),
            workflow.replace("name: guest-os-clang-checks-evidence", "name: guest-os-gcc-checks-evidence"),
        ):
            with self.assertRaises(AssertionError):
                self.assert_workflow_shards_and_gate(changed)

    def test_chromium_install_caches_only_apt_package_inputs(self):
        # Every job installs the same pinned Playwright Chromium through one
        # local action. The action may cache only downloaded Ubuntu .deb files
        # (apt re-verifies them against the signed index); no browser, guest,
        # build, site or test state, and the install command is unchanged.
        workflow = Path(".github/workflows/pages.yml").read_text()
        self.assertNotIn("playwright install", workflow)
        self.assertEqual(workflow.count("      - name: Install Chromium for course journeys\n"
                                        "        uses: ./.github/actions/install-chromium\n"), 26)
        text = Path(".github/actions/install-chromium/action.yml").read_text()
        self.assertIn("  using: composite\n", text)
        self.assertEqual(re.findall(r"(?m)^    - name: (.+)$", text), [
            "Identify runner image for the package cache", "Restore cached Ubuntu packages for Chromium",
            "Seed apt download cache", "Set aside the Microsoft apt source Chromium does not use",
            "Install Chromium and its system packages", "Keep downloaded packages for the cache"])
        # Only sources naming packages.microsoft.com are renamed, never removed.
        self.assertIn("if grep -q 'packages\\.microsoft\\.com' \"$f\"; then sudo mv \"$f\" \"$f.disabled\"", text)
        self.assertNotIn("rm ", text)
        self.assertEqual(re.findall(r"(?m)^      uses: (.+)$", text), ["actions/cache@v4"])
        self.assertEqual(re.findall(r"(?m)^        path: (.+)$", text), ["~/.cache/c-foundry-chromium-debs"])
        self.assertIn("        key: ${{ steps.image.outputs.key }}-${{ hashFiles('package-lock.json') }}\n", text)
        self.assertIn("      run: npx playwright install --with-deps chromium\n", text)
        self.assertEqual(text.count("playwright install"), 1)
        self.assertIn("sudo cp -n \"${debs[@]}\" /var/cache/apt/archives/", text)
        self.assertIn("debs=(/var/cache/apt/archives/*.deb)", text)
        self.assertIn("      if: steps.debs.outputs.cache-hit != 'true'\n", text)
        self.assertNotIn("continue-on-error", text)
        self.assertNotIn("ms-playwright", text)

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
