#!/usr/bin/env python3
"""NE4 actual host POSIX source/oracle checks (not a browser/guest worker test)."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import signal
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent.parent
FLAGS = ["-std=c17", "-Wall", "-Wextra", "-Wpedantic", "-Werror", "-O1", "-g"]
ROUTES = (
    "os-processes/1", "os-processes/2", "os-fd-io/1", "os-fd-io/2",
    "os-readiness/1", "os-readiness/2", "os-readiness/3", "os-ipc/2",
    "os-ipc/3", "os-loopback/1", "os-loopback/2", "os-loopback/3",
)


def replace_once(source, old, new):
    assert source.count(old) == 1, old
    assert old != new
    return source.replace(old, new, 1)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def snapshot(directory):
    return {str(p.relative_to(directory)): p.read_bytes()
            for p in sorted(directory.rglob("*")) if p.is_file()}


def bounded(argv, cwd, data=b"", timeout=15, *, stdout_limit=None, stderr_limit=None):
    """Only our own newly created process group; no shell or external target."""
    with subprocess.Popen(argv, cwd=cwd, stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                          start_new_session=True) as proc:
        try:
            stdout, stderr = proc.communicate(data, timeout=timeout)
            timed_out = False
        except subprocess.TimeoutExpired:
            os.killpg(proc.pid, signal.SIGKILL)
            stdout, stderr = proc.communicate(timeout=5)
            timed_out = True
        # The fixed host programs have bounded output. Optional *post-capture*
        # test caps exercise receipt semantics, not guest worker buffer behavior.
        result = {"exit": proc.returncode, "timedOut": timed_out}
        for name, stream, limit in (("stdout", stdout, stdout_limit),
                                    ("stderr", stderr, stderr_limit)):
            result[name + "Truncated"] = limit is not None and len(stream) > limit
            result[name] = stream[:limit].decode("utf-8")
        return result


def run_case(cc, version, lesson, test, original, draft, label, timeout=15, **run_caps):
    directory = ROOT / "native/examples" / lesson["example"]
    # Each actual build starts with a new private copy of all shipped files for
    # this example. NE4 has no cross-directory source/header dependencies.
    with tempfile.TemporaryDirectory(prefix="foundry-ne4-") as temp:
        root = Path(temp)
        relative_directory = directory.relative_to(ROOT)
        private = root / relative_directory
        shutil.copytree(directory, private)
        if draft is not None:
            (root / lesson["sourcePath"]).write_bytes(draft.encode("utf-8"))
        selected = snapshot(private)
        assert set(selected) == set(original)
        assert all(selected[f] == original[f] for f in selected if f != lesson["file"])
        assert selected[lesson["file"]] == (original[lesson["file"]] if draft is None
                                             else draft.encode("utf-8"))
        flags = FLAGS + test.get("flags", [])
        sources = ["native/examples/" + source for source in test["sources"]]
        build = bounded([cc, *[f for f in flags if not f.startswith("-l")],
                         *sources, *[f for f in flags if f.startswith("-l")],
                         "-o", "example"], root, timeout=60)
        assert not build["timedOut"], build
        receipt = {
            "route": lesson["route"], "case": label, "compiler": version,
            "flags": flags, "sources": sources,
            "sourceSha256": sha(selected[lesson["file"]]),
            "shippedSha256": {name: sha(data) for name, data in original.items()},
            "build": build,
        }
        if build["exit"] == 0:
            assert build["stdout"] == build["stderr"] == "", build
            work = root / "run"
            work.mkdir()
            receipt["run"] = bounded([str(root / "example")], work,
                                     test["input"].encode(), timeout, **run_caps)
            # The fixed NE4 examples create no retained filesystem artifact.
            assert not list(work.iterdir())
        assert snapshot(private) == selected, "Private source altered by execution"
    assert snapshot(directory) == original, "Shipped source altered"
    return receipt


def check_run(receipt, exit_code, text):
    for stage in ("build", "run"):
        result = receipt[stage]
        assert result["stdoutTruncated"] is False and result["stderrTruncated"] is False, (
            f"{stage}: truncated output is incomplete, not an exact result", result)
    assert receipt["build"]["exit"] == 0, receipt
    expected = {"exit": exit_code, "stdout": text + "\n" if text else "",
                "stderr": "", "timedOut": False,
                "stdoutTruncated": False, "stderrTruncated": False}
    assert receipt["run"] == expected, (receipt, expected)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--compiler", action="append", choices=("gcc", "clang"),
                        help="Repeat for both compilers; default uses available GCC and Clang")
    parser.add_argument("--receipts", type=Path,
                        help="Write raw host-only build/run receipts as JSON")
    args = parser.parse_args()
    requested = args.compiler or [name for name in ("gcc", "clang") if shutil.which(name)]
    if not requested:
        raise SystemExit("No supported host compiler available")
    for name in requested:
        if not shutil.which(name):
            raise SystemExit(f"Requested compiler unavailable: {name}")
    absent = [name for name in ("gcc", "clang") if not shutil.which(name)]
    if absent:
        print("UNAVAILABLE host compiler, no substitute:", ", ".join(absent))

    # Check identical serialized metadata through both CommonJS and browser
    # global loading, without running a browser or implying a rendered test.
    module = ROOT / "dist/native-editor-ne4.js"
    js = """const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const file=process.argv[1], data=require(file), context={};
vm.runInNewContext(fs.readFileSync(file,'utf8'),context);
assert.equal(JSON.stringify(context.FoundryNativeEditorNE4),JSON.stringify(data));
const courseContext={window:{}};
for(const file of ['dist/course.js','dist/part8.js'])
    vm.runInNewContext(fs.readFileSync(file,'utf8'),courseContext);
const {COURSE,PART_EIGHT}=courseContext.window;
const chapters=new Set(['os-processes','os-fd-io','os-readiness','os-ipc','os-loopback']);
const routes=COURSE.chapters.filter(c=>chapters.has(c.id)&&c.status==='ready').flatMap(c=>
    c.topics.filter(topic=>{
        const t=PART_EIGHT[c.id].topics[topic.id];
        return topic.status==='ready'&&t.runtime==='native'&&!t.browser;
    }).map(t=>c.id+'/'+t.id));
assert.ok(PART_EIGHT['os-ipc'].topics['1'].browser);
assert.equal(JSON.stringify(routes),JSON.stringify(Object.values(data).map(lesson=>lesson.route)));
process.stdout.write(JSON.stringify(data));"""
    lessons = json.loads(subprocess.check_output(["node", "-e", js, str(module)],
                                                 cwd=ROOT, timeout=15))
    oracle = json.loads((ROOT / "tests/native-ne4-cases.json").read_text())
    manifest_path = ROOT / "native/examples/tests.json"
    manifest_original = manifest_path.read_bytes()
    manifest = json.loads(manifest_original)
    assert tuple(x["route"] for x in oracle["pairs"]) == ROUTES
    assert tuple(x["route"] for x in lessons.values()) == ROUTES
    original_sources = {}
    for lesson in lessons.values():
        example = lesson["example"]
        directory = ROOT / "native/examples" / example
        original = snapshot(directory)
        assert lesson["route"].replace("/", "-") == example
        assert lesson["file"] == "main.c"
        assert lesson["sourcePath"] == f"native/examples/{example}/main.c"
        assert len(manifest[example]) == 1
        test = manifest[example][0]
        assert lesson["sources"] == ["native/examples/" + f for f in test["sources"]]
        assert set(lesson["companions"]) == {
            f"native/examples/{example}/{f}" for f in original
            if f != "main.c" and Path(f).suffix in {".c", ".h"}
        }
        assert test["input"] == ""
        for key in ("prediction", "edit", "review", "evidence", "audit"):
            assert lesson[key].strip()
        original_sources[example] = original

    receipts = []
    for name in requested:
        cc = shutil.which(name)
        version = subprocess.check_output([cc, "--version"], text=True, timeout=15).splitlines()[0]
        for pair in oracle["pairs"]:
            example = pair["route"].replace("/", "-")
            lesson, test = lessons[example], manifest[example][0]
            original = original_sources[example]
            source = original["main.c"].decode("utf-8")
            edited = source
            for anchor in lesson["edits"]:
                assert anchor["selection"] in anchor["from"]
                edited = replace_once(edited, anchor["from"], anchor["to"])
            assert edited != source
            assert test["expected"] == pair["starter"]
            assert pair["starter"] != pair["edited"]
            starter = run_case(cc, version, lesson, test, original, None, "starter")
            changed = run_case(cc, version, lesson, test, original, edited, "edited")
            check_run(starter, 0, pair["starter"])
            check_run(changed, 0, pair["edited"])
            assert starter["sourceSha256"] != changed["sourceSha256"]
            # Starter is rebuilt from immutable original, not edited bytes.
            again = run_case(cc, version, lesson, test, original, None, "starter-after-edit")
            check_run(again, 0, pair["starter"])
            assert again["sourceSha256"] == starter["sourceSha256"]
            assert changed["sourceSha256"] == sha(edited.encode())
            receipts.extend((starter, changed, again))
            print(f"PASS actual host {name}: {pair['route']} starter / edited / original replay")
        for control in oracle["controls"]:
            example = control["route"].replace("/", "-")
            lesson, test, original = lessons[example], manifest[example][0], original_sources[example]
            source = original["main.c"].decode()
            edited = replace_once(source, control["from"], control["to"])
            receipt = run_case(cc, version, lesson, test, original, edited, control["name"])
            check_run(receipt, control["exit"], control["stdout"])
            receipts.append(receipt)
            print(f"PASS actual host {name} controlled result: {control['name']}")

        example = "os-readiness-1"
        lesson, test, original = lessons[example], manifest[example][0], original_sources[example]
        source = original["main.c"].decode()
        # Two actual short programs intentionally emit extra bytes after the
        # valid-looking literal output. Cap their respective streams only in
        # this host oracle. The retained text and exit are indistinguishable
        # from success; independent truncation flags alone must reject both.
        expected_text = next(p["starter"] for p in oracle["pairs"] if p["route"] == lesson["route"])
        for stream, caps in (("stdout", {"stdout_limit": len((expected_text + "\n").encode())}),
                             ("stderr", {"stderr_limit": 0})):
            noisy = replace_once(source, "    rc = 0;",
                                 f'    fputs("NE4 extra output\\n", {stream});\n    rc = 0;')
            truncated = run_case(cc, version, lesson, test, original, noisy,
                                 f"host-{stream}-truncated", **caps)
            assert truncated["run"] == {
                "exit": 0, "stdout": expected_text + "\n", "stderr": "",
                "timedOut": False, "stdoutTruncated": stream == "stdout",
                "stderrTruncated": stream == "stderr",
            }, truncated
            try:
                check_run(truncated, 0, expected_text)
            except AssertionError as error:
                assert "truncated output is incomplete" in str(error), error
            else:
                raise AssertionError(f"Exact-looking truncated {stream} incorrectly accepted")
            receipts.append(truncated)
            print(f"PASS actual host {name}: exact-looking truncated {stream} rejected")
        bad = run_case(cc, version, lesson, test, original,
                       "#error NE4 controlled compiler failure\n" + source, "compile-error")
        assert bad["build"]["exit"] != 0 and "NE4 controlled compiler failure" in bad["build"]["stderr"]
        assert "run" not in bad, bad
        receipts.append(bad)
        # Bounded timeout/cancellation control on this single-process fixture
        # only. No injected signal to any unrelated process or real service.
        delayed = replace_once(source, "int main(void) {", "int main(void) {\n    sleep(2);")
        timed = run_case(cc, version, lesson, test, original, delayed, "host-timeout", timeout=0.2)
        assert timed["run"] == {"exit": -signal.SIGKILL, "stdout": "",
                                "stderr": "", "timedOut": True,
                                "stdoutTruncated": False, "stderrTruncated": False}, timed
        receipts.append(timed)
        recovered = run_case(cc, version, lesson, test, original, source, "recovered-current")
        check_run(recovered, 0, "empty_timeout=1 ready=1 drained=C17! eof=1")
        receipts.append(recovered)
        print(f"PASS actual host {name}: compiler error, bounded own process cleanup, recovered build/run")
    assert manifest_path.read_bytes() == manifest_original
    if args.receipts:
        args.receipts.write_text(json.dumps({"scope": "actual-host-only", "records": receipts},
                                            indent=2, ensure_ascii=False) + "\n")
    print(f"PASS {len(ROUTES)} distinct NE4 actual host pairs per compiler; original sources unchanged")


if __name__ == "__main__":
    main()
