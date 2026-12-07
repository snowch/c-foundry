#!/usr/bin/env python3
"""Independent NE3 source/oracle qualification; real compilers, not worker/UI evidence."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import platform
import re
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent.parent
EXAMPLES = ROOT / "native/examples"
CASES = json.loads((ROOT / "tests/native-ne3-cases.json").read_text())
MANIFEST = json.loads((EXAMPLES / "tests.json").read_text())
STRICT = ["-std=c17", "-Wall", "-Wextra", "-Wpedantic", "-Werror", "-O1", "-g"]
ENV = {**os.environ, "LC_ALL": "C", "LANG": "C"}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def capture(argv, cwd, stdin="", timeout=30):
    result = subprocess.run(argv, cwd=cwd, input=stdin, text=True, encoding="utf-8",
                            capture_output=True, timeout=timeout, env=ENV)
    return {"command": [str(x) for x in argv], "exit": result.returncode,
            "stdout": result.stdout, "stderr": result.stderr}


def apply_edits(source, edits):
    for edit in edits:
        assert source.count(edit["from"]) == 1, edit
        source = source.replace(edit["from"], edit["to"], 1)
    return source


def literal_c_bytes(source):
    # Only the designated initializer of this accepted source, not an
    # implementation-derived writer or generated expected output.
    match = re.search(r"const unsigned char expected_bytes\[(\d+)\]=\{([^}]+)\};", source)
    assert match, "missing independent C byte fixture"
    data = bytearray(int(match[1]))
    items = re.findall(r"\[(\d+)\]=(0x[0-9a-fA-F]+|\d+)", match[2])
    assert items and re.fullmatch(r"[\s,]*", re.sub(r"\[\d+\]=(0x[0-9a-fA-F]+|\d+)", "", match[2]))
    seen = set()
    for index, value in items:
        index = int(index)
        assert index not in seen
        seen.add(index)
        data[index] = int(value, 0)
    return bytes(data)


def build_case(compiler, root, case, entry):
    # Preserve exactly the existing manifest flags and translation unit order;
    # link libraries after the sources as the actual native worker does.
    flags = STRICT + entry.get("flags", [])
    libraries = [flag for flag in flags if flag.startswith("-l")]
    flags = [flag for flag in flags if not flag.startswith("-l")]
    paths = ["native/examples/" + source for source in entry["sources"]]
    return capture([compiler, *flags, *paths, *libraries, "-o", "example"], root, timeout=180)


def run_variant(compiler, case, variant, original, entry):
    example = case["route"].replace("/", "-")
    source = apply_edits(original, variant["edits"])
    assert (source == original) == (variant["name"] == "starter")
    receipt = {"route": case["route"], "variant": variant["name"], "file": case["file"],
               "sourceSha256": digest(source.encode()), "sourceFiles": case["sourceFiles"]}
    if variant["name"] in case.get("independentBytes", {}):
        expected = bytes.fromhex(case["independentBytes"][variant["name"]])
        assert literal_c_bytes(source) == expected
        receipt["independentFixture"] = {"bytes": len(expected), "sha256": digest(expected)}
    with tempfile.TemporaryDirectory(prefix="ne3-") as temporary:
        root = Path(temporary)
        destination = root / "native/examples" / example
        shutil.copytree(EXAMPLES / example, destination)
        edited_file = destination / case["file"]
        if variant["edits"]:
            edited_file.write_bytes(source.encode())
        assert edited_file.read_bytes() == source.encode()
        for file, sha in case["sourceFiles"].items():
            if file != case["file"]:
                assert digest((destination / file).read_bytes()) == sha
        build = build_case(compiler, root, case, entry)
        receipt["build"] = build
        if not variant["build"]:
            assert build["exit"] != 0 and build["stderr"] and not (root / "example").exists(), receipt
            assert variant["exit"] is None
            receipt["status"] = "build-failed"
        else:
            assert build["exit"] == 0 and not build["stdout"] and not build["stderr"], receipt
            run_dir = root / "run"
            run_dir.mkdir()
            run = capture([root / "example"], run_dir, entry["input"])
            receipt["run"] = run
            receipt["status"] = "ran"
            assert run["exit"] == variant["exit"], receipt
            assert run["stdout"] == variant["stdout"] and not run["stderr"], receipt
        print(f"PASS {Path(compiler).name} {case['route']} {variant['name']}: "
              f"{receipt['status']}, source {receipt['sourceSha256'][:12]}, "
              f"exit {receipt.get('run', {}).get('exit', 'not run')}")
        return receipt


def verify_workspace_controls(compiler):
    # Re-run the already accepted real two-row persistence example in a fresh
    # workspace; this deliberately does NOT pretend ship-7 exports a file.
    example = "persistence-5"
    entry = MANIFEST[example][0]
    with tempfile.TemporaryDirectory(prefix="ne3-release-") as temporary:
        root = Path(temporary)
        shutil.copytree(EXAMPLES / example, root / "native/examples" / example)
        build = build_case(compiler, root, {"route": "persistence/5"}, entry)
        assert build["exit"] == 0 and not build["stderr"], build
        run_dir = root / "run"
        run_dir.mkdir()
        artifact = run_dir / "people.tdb"
        assert not artifact.exists()
        run = capture([root / "example"], run_dir, entry["input"])
        assert run["exit"] == 0 and run["stdout"] == entry["expected"] + "\n" and not run["stderr"], run
        before = artifact.read_bytes()
        check = capture([sys.executable, ROOT / "tools/check_release_fixture.py", artifact], run_dir)
        assert check["exit"] == 0 and check["stdout"] == "PASS original TDB1 fixture: 88 bytes; ID1 Ada90; ID2 Grace80\n", check
        assert artifact.read_bytes() == before == bytes.fromhex(CASES[2]["independentBytes"]["starter"])
        print(f"PASS {Path(compiler).name} actual separate persistence-5 artifact and independent existing release checker")
        release = {"build": build, "run": run, "check": check, "actualArtifactHex": before.hex(), "sha256": digest(before)}
    readers = capture([sys.executable, ROOT / "tools/check_reader_compatibility.py", "--compiler", compiler], ROOT, timeout=180)
    assert readers["exit"] == 0 and not readers["stderr"], readers
    expected = [
        "PASS canonical-empty: CLI accept; audit accept",
        "PASS canonical-one: CLI accept; audit accept",
        "PASS canonical-eight: CLI accept; audit accept",
        "PASS canonical-nine: CLI accept; audit reject/preserve",
        "PASS canonical-128: CLI accept; audit reject/preserve",
        "PASS noncanonical-padding: CLI accept; audit reject/preserve",
        "PASS malformed-utf8: CLI reject; audit reject/preserve",
        "PASS unknown-version: CLI reject; audit reject/preserve",
    ]
    assert readers["stdout"].splitlines() == expected, readers
    print(f"PASS {Path(compiler).name} actual two-reader compatibility on eight existing independent fixtures")
    return {"release": release, "readerCompatibility": readers}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--compiler", choices=("gcc", "clang"), action="append",
                        help="Require this compiler; absent default compiler is reported, not counted.")
    parser.add_argument("--receipts", type=Path, help="Write actual build/run receipts.")
    args = parser.parse_args()
    assert len(CASES) == 10 and len({c["route"] for c in CASES}) == 10
    verify = {}
    originals = {EXAMPLES / "tests.json": (EXAMPLES / "tests.json").read_bytes()}
    for case in CASES:
        example = case["route"].replace("/", "-")
        folder = EXAMPLES / example
        entry, = MANIFEST[example]
        assert entry["sources"] == case["sources"] and entry.get("flags", []) == case["flags"]
        assert entry["input"] == case["input"] and entry["expected"] + "\n" == case["variants"][0]["stdout"]
        actual = {path.name: digest(path.read_bytes()) for path in folder.iterdir()
                  if path.is_file() and path.suffix in (".c", ".h")}
        assert actual == case["sourceFiles"], (example, actual)
        assert set(entry["sources"]) == {example + "/" + name for name in actual if name.endswith(".c")}
        originals.update({p: p.read_bytes() for p in folder.iterdir() if p.is_file()})
        verify[case["route"]] = (folder.joinpath(case["file"]).read_text(encoding="utf-8"), entry)
    for folder in [EXAMPLES / "persistence-5", ROOT / "native/portability", ROOT / "native/cli"]:
        originals.update({p: p.read_bytes() for p in folder.rglob("*") if p.is_file()})
    for tool in ("check_release_fixture.py", "check_reader_compatibility.py"):
        path = ROOT / "tools" / tool
        originals[path] = path.read_bytes()

    report = {"kind": "host-native-only", "platform": platform.platform(), "strictFlags": STRICT,
              "compilers": {}}
    passed = 0
    for name in dict.fromkeys(args.compiler or ["gcc", "clang"]):
        compiler = shutil.which(name)
        if not compiler:
            report["compilers"][name] = {"available": False}
            print(f"UNAVAILABLE {name}: not installed; no evidence for this compiler")
            if args.compiler:
                raise SystemExit(f"Required compiler unavailable: {name}")
            continue
        version = capture([compiler, "--version"], ROOT)
        assert version["exit"] == 0
        compiler_report = {"available": True, "version": version["stdout"], "variants": []}
        report["compilers"][name] = compiler_report
        for case in CASES:
            original, entry = verify[case["route"]]
            for variant in case["variants"]:
                compiler_report["variants"].append(run_variant(compiler, case, variant, original, entry))
        compiler_report["workspaceControls"] = verify_workspace_controls(compiler)
        passed += 1
    assert passed, "No supported compiler available"
    assert all(path.read_bytes() == data for path, data in originals.items()), "original changed"
    if args.receipts:
        args.receipts.write_text(json.dumps(report, indent=2) + "\n")
    print(f"PASS ten real starter/edited pairs and {sum(len(c['variants'])-2 for c in CASES)} controls per available compiler; immutable originals. Host-only, not Browser Linux acceptance.")


if __name__ == "__main__":
    main()
