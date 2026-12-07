#!/usr/bin/env python3
"""Actual bounded NE5 host runs with independent literal expectations; no guest claim."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import platform
import shutil
import signal
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
EXAMPLES = ROOT / "native/examples"
CASES = json.loads((ROOT / "tests/native-ne5-cases.json").read_text())
MANIFEST = json.loads((EXAMPLES / "tests.json").read_text())
STRICT = ["-std=c17", "-Wall", "-Wextra", "-Wpedantic", "-Werror", "-O1", "-g"]
ROUTES = ("atomics/1", "atomics/2", "atomics/3", "atomics/4",
          "multi-client/1", "multi-client/3", "isolation/1")
ENV = {**os.environ, "LC_ALL": "C", "LANG": "C"}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def snapshot(directory):
    return {p.name: p.read_bytes() for p in directory.iterdir() if p.is_file()}


def capture(argv, cwd, stdin="", timeout=30):
    # All fixed runs own their process group. A timeout is failure.
    argv = [str(item) for item in argv]
    with subprocess.Popen(argv, cwd=cwd, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                          stderr=subprocess.PIPE, env=ENV, start_new_session=True) as proc:
        try:
            out, err = proc.communicate(stdin.encode(), timeout=timeout)
            timed_out = False
        except subprocess.TimeoutExpired:
            os.killpg(proc.pid, signal.SIGKILL)
            out, err = proc.communicate(timeout=3)
            timed_out = True
        # communicate drains both fixed fixture streams without clipping. These
        # flags describe retained output, not successful completion: timeout
        # remains separately recorded even when its streams are fully drained.
        return {"argv": argv, "exit": proc.returncode, "stdout": out.decode("utf-8"),
                "stderr": err.decode("utf-8"), "timedOut": timed_out, "cancelled": False,
                "stdoutTruncated": False, "stderrTruncated": False}


def edit_source(original, edits):
    for edit in edits:
        old, new = edit["from"], edit["to"]
        assert old != new and original.count(old) == 1, edit
        original = original.replace(old, new, 1)
    return original


def build(cc, root, entry):
    # Fresh link of every actual translation unit against its private headers.
    paths = ["native/examples/" + source for source in entry["sources"]]
    return capture([cc, *STRICT, *entry.get("flags", []), *paths, "-o", root/"example"],
                   root, timeout=60)


def run_variant(cc, case, variant):
    example = case["route"].replace("/", "-")
    original = snapshot(EXAMPLES / example)
    edited = edit_source(original[case["file"]].decode("utf-8"), variant["edits"]).encode()
    assert (edited == original[case["file"]]) == (variant["name"] == "starter")
    with tempfile.TemporaryDirectory(prefix="ne5-") as tmp:
        root = Path(tmp)
        private = root / "native/examples" / example
        shutil.copytree(EXAMPLES/example, private)
        if variant["edits"]:
            (private/case["file"]).write_bytes(edited)
        selected = snapshot(private)
        assert set(selected) == set(original)
        assert all(selected[f] == original[f] for f in selected if f != case["file"])
        assert selected[case["file"]] == edited
        entry, = MANIFEST[example]
        receipt = {"route": case["route"], "variant": variant["name"],
                   "file": case["file"], "sourceSha256": digest(edited),
                   "shippedSourceHashes": case["sourceFiles"],
                   "submittedSourceHashes": {f: digest(selected[f]) for f in case["sourceFiles"]},
                   "build": build(cc, root, entry)}
        compiled = receipt["build"]
        assert not compiled["timedOut"], receipt
        if variant["build"]:
            assert compiled["exit"] == 0 and compiled["stdout"] == compiled["stderr"] == "", receipt
            if case["file"] == "queue.h":
                # Compiler-generated dependencies demonstrate that each
                # translation unit uses the actual private draft header.
                dependencies = []
                for source in entry["sources"]:
                    path = "native/examples/" + source
                    dep = capture([cc, *STRICT, *entry["flags"], "-MM", path], root)
                    assert dep["exit"] == 0 and not dep["timedOut"] and not dep["stderr"], dep
                    words = dep["stdout"].replace("\\\n", " ").split()
                    assert str(private.relative_to(root) / "queue.h") in words, dep
                    dependencies.append(dep)
                receipt["headerDependencies"] = dependencies
            work = root/"run"
            work.mkdir()
            # Three bounded positive pair runs permit scheduler variation;
            # no fixed schedule is expected. Extra controls run once.
            repetitions = 3 if variant["name"] in ("starter", "edited") else 1
            receipt["runs"] = []
            for _ in range(repetitions):
                run = capture([root/"example"], work, entry["input"])
                assert run["exit"] == variant["exit"] and not run["timedOut"], run
                assert run["stdout"] == variant["stdout"] and run["stderr"] == "", run
                assert not list(work.iterdir()), "Unexpected retained artefact"
                if variant.get("mismatchAgainst"):
                    expected, = [v for v in case["variants"] if v["name"] == variant["mismatchAgainst"]]
                    assert run["stdout"] != expected["stdout"], "Independent edited oracle accepted wrong result"
                receipt["runs"].append(run)
            receipt["status"] = "ran" if variant["exit"] == 0 else "nonzero-exit"
        else:
            assert compiled["exit"] != 0 and variant["diagnostic"] in compiled["stderr"], receipt
            assert not (root/"example").exists(), receipt
            assert variant["exit"] is None and variant["stdout"] is None
            receipt["status"] = "build-failed"
        assert snapshot(private) == selected, "Execution changed private source"
    assert snapshot(EXAMPLES/example) == original, "Shipped source changed"
    print(f"PASS {Path(cc).name} {case['route']} {variant['name']}: "
          f"{receipt['status']}, source {digest(edited)[:12]}", flush=True)
    return receipt


def wrong_target_control(cc):
    # Both queues have the same basename and capacity anchor. A different
    # lesson's header draft must not become the selected example's input.
    target, sibling = "multi-client-3", "multi-client-1"
    with tempfile.TemporaryDirectory(prefix="ne5-target-") as tmp:
        root = Path(tmp)
        for name in (target, sibling):
            shutil.copytree(EXAMPLES/name, root/"native/examples"/name)
        sibling_header = root/"native/examples"/sibling/"queue.h"
        target_header = root/"native/examples"/target/"queue.h"
        target_before = target_header.read_bytes()
        sibling_before = sibling_header.read_bytes()
        sibling_header.write_bytes(edit_source(sibling_before.decode(), [
            {"from":"WORK_CAP = 4", "to":"WORK_CAP = 2"}]).encode())
        assert target_header.read_bytes() == target_before and sibling_header.read_bytes() != sibling_before
        entry, = MANIFEST[target]
        compiled = build(cc, root, entry)
        assert compiled["exit"] == 0 and not compiled["stderr"] and not compiled["timedOut"], compiled
        work = root/"run"
        work.mkdir()
        observed = capture([root/"example"], work)
        case, = [c for c in CASES if c["route"] == "multi-client/3"]
        assert observed["exit"] == 0 and not observed["timedOut"] and not observed["stderr"]
        assert observed["stdout"] == case["variants"][0]["stdout"]
        assert observed["stdout"] != case["variants"][1]["stdout"], "Wrong source accepted as edited target"
        print(f"PASS {Path(cc).name} wrong-target private header: target remains four slots", flush=True)
        return {"siblingSourceSha256": digest(sibling_header.read_bytes()),
                "targetSourceSha256": digest(target_header.read_bytes()), "build": compiled, "run": observed}


def regression_inline(cc):
    # Existing inline routes are not new or pthread-specific; compile
    # unchanged native counterparts only, not a claim of rendered regression.
    report = {}
    literals = {
        "multi-client-2": "zero_rejected=1 other_begin=1 other_set=1 other_commit=1 other_rollback=1\nowner_committed=1 value=42 active=0 owner=0\nnext_rollback=1 committed=42 working=42 active=0 owner=0\n",
        "isolation-2": "first=1 second_accepted=0 second_preserved=1 value=11 version=2\nsaturation_rejected=1 preserved=1\nrefreshed_stale=11@3 recomputed=12@3 accepted=1,1\n",
        "isolation-3": "statement_reads=10@1,20@2 same_value=0 same_version=0\nsnapshot_reads=10@1,10@1\n"
    }
    for example, literal in literals.items():
        entry, = MANIFEST[example]
        assert entry["expected"] + "\n" == literal
        with tempfile.TemporaryDirectory(prefix="ne5-regression-") as tmp:
            root = Path(tmp)
            shutil.copytree(EXAMPLES/example, root/"native/examples"/example)
            compiled = build(cc, root, entry)
            assert compiled["exit"] == 0 and not compiled["stderr"] and not compiled["timedOut"], compiled
            observed = capture([root/"example"], root, entry["input"])
            assert observed["exit"] == 0 and observed["stdout"] == literal
            assert observed["stderr"] == "" and not observed["timedOut"], observed
            report[example] = {"build":compiled, "run": observed}
        print(f"PASS {Path(cc).name} inline regression counterpart only {example}", flush=True)
    return report


def workspace_checks(cc):
    # Original accepted checkers, unmodified and default repetitions.
    # Future-deadline observer remains an optional native-host check only.
    report = {}
    for script in ("check_coordination.py", "check_admission.py"):
        result = capture([sys.executable, ROOT/"tools"/script, "--compiler", cc], ROOT, timeout=180)
        assert result["exit"] == 0 and not result["timedOut"] and result["stderr"] == "", result
        if script == "check_admission.py":
            lines = []
            for cap in (4,2,1):
                lines += [f"PASS capacity {cap}: 50 close and 50 available-space timed waits",
                          f"PASS injected non-timeout error: capacity {cap}"]
        else:
            lines = []
            for cap in (4,3,1):
                lines += [f"Capacity {cap}:", "PASS empty consumer wait: close",
                          "PASS empty consumer wait: predicate satisfied",
                          "PASS full producer wait: close", "PASS full producer wait: predicate satisfied"]
        assert result["stdout"].splitlines() == lines, result
        print(f"PASS {Path(cc).name} existing host-only {script} default checks", flush=True)
        report[script] = result
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--compiler", choices=("gcc", "clang"), action="append")
    parser.add_argument("--receipts", type=Path)
    args = parser.parse_args()
    assert tuple(c["route"] for c in CASES) == ROUTES
    for case in CASES:
        example = case["route"].replace("/", "-")
        entry, = MANIFEST[example]
        assert case["flags"] == entry["flags"] == ["-pthread"]
        assert case["sources"] == entry["sources"] and case["input"] == entry["input"]
        assert case["variants"][0]["stdout"] == entry["expected"] + "\n"
        actual = {name: digest(data) for name,data in snapshot(EXAMPLES/example).items()
                  if name.endswith((".c", ".h"))}
        assert actual == case["sourceFiles"], (example, actual)
        assert {example+"/"+name for name in actual if name.endswith(".c")} == set(entry["sources"])
    originals = {p: p.read_bytes() for d in (
        *(EXAMPLES/r.replace("/", "-") for r in ROUTES),
        *(EXAMPLES/r for r in ("multi-client-2", "isolation-2", "isolation-3", "coordination-2")),
        ROOT/"native/admission-checks", ROOT/"native/coordination-checks")
        for p in d.rglob("*") if p.is_file()}
    for name in ("check_admission.py", "check_coordination.py"):
        p = ROOT/"tools"/name
        originals[p] = p.read_bytes()
    originals[EXAMPLES/"tests.json"] = (EXAMPLES/"tests.json").read_bytes()
    report = {"kind":"host-native-only", "platform":platform.platform(),
              "strictFlags":STRICT, "compilers":{}}
    passed = 0
    for name in dict.fromkeys(args.compiler or ("gcc", "clang")):
        cc = shutil.which(name)
        if not cc:
            report["compilers"][name] = {"available":False}
            print(f"UNAVAILABLE {name}: no compiler substituted, no evidence claimed", flush=True)
            if args.compiler:
                raise SystemExit(f"Required compiler unavailable: {name}")
            continue
        version = capture([cc,"--version"], ROOT)
        target = capture([cc,"-dumpmachine"], ROOT)
        assert version["exit"] == target["exit"] == 0 and not version["timedOut"] and not target["timedOut"]
        info = {"available":True, "version":version["stdout"], "target":target["stdout"], "variants":[]}
        report["compilers"][name] = info
        for case in CASES:
            for variant in case["variants"]:
                info["variants"].append(run_variant(cc, case, variant))
        info["wrongTarget"] = wrong_target_control(cc)
        info["inlineRegressionNativeCounterparts"] = regression_inline(cc)
        info["optionalHostWorkspaceChecks"] = workspace_checks(cc)
        passed += 1
    assert passed, "No supported host compiler available"
    assert all(p.read_bytes() == data for p,data in originals.items()), "Accepted original modified"
    if args.receipts:
        args.receipts.write_text(json.dumps(report, indent=2)+"\n")
    print(f"PASS 7 real starter/edited pairs (three runs per source), auxiliary and negative controls, "
          f"three unchanged native regression counterparts, host-only optional checks; {passed} compiler(s), "
          "accepted originals unchanged. No Browser Linux or primary-editor evidence.", flush=True)


if __name__ == "__main__":
    main()
