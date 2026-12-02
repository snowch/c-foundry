#!/usr/bin/env python3
"""Verify valid C17 row/column scans, actual target sizes and compiler listings."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import shlex
import subprocess
import tempfile

root = Path(__file__).resolve().parent.parent
source = root / "native/architecture"
build = root / ".build/machine-cache-geometry"
build.mkdir(parents=True, exist_ok=True)
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--compiler", default="gcc")
parser.add_argument("--record", action="store_true")
args = parser.parse_args()
cc = shlex.split(args.compiler)
strict = ["-std=c17", "-Wall", "-Wextra", "-Wpedantic", "-Werror"]
version = subprocess.check_output(cc + ["--version"], text=True).splitlines()[0]
target = subprocess.check_output(cc + ["-dumpmachine"], text=True).strip()
levels = {}
sizes = None
# Literal independently computed expectations, not the sum returned by a scan.
cases = [(24, 300), (40, 316), (0, 276), (1000, 1276)]
for level in ("-O0", "-O2"):
    asm = build / ("cache-geometry" + level + ".s")
    obj = build / ("cache-geometry" + level + ".o")
    exe = build / ("cache-geometry" + level)
    subprocess.run(cc + strict + [level, "-S", "cache-geometry.c", "-o", str(asm)],
                   cwd=source, check=True)
    subprocess.run(cc + strict + [level, "-c", "cache-geometry.c", "-o", str(obj)],
                   cwd=source, check=True)
    outputs = {}
    for last, total in cases:
        subprocess.run(cc + strict + [level, f"-DLAST={last}", "cache-geometry-driver.c",
                                     str(obj), "-o", str(exe)], cwd=source, check=True)
        output = subprocess.check_output([str(exe)], text=True)
        sizes_line, values = output.splitlines()
        match = re.fullmatch(r"int bytes=(\d+) row bytes=(\d+) matrix bytes=(\d+)", sizes_line)
        assert match, sizes_line
        cell, row, matrix = map(int, match.groups())
        assert cell > 0 and row == 4 * cell and matrix == 6 * row
        assert sizes is None or sizes == [cell, row, matrix]
        sizes = [cell, row, matrix]
        assert values == f"last={last} rows={total} visits=24 columns={total} visits=24", output
        outputs[str(last)] = output
        print(version, target, level, output, sep="\n")
    levels[level] = {"assembly": asm.read_text(), "outputs": outputs}
# Exercise a literal learner edit and an incorrect scan in independent scratch
# files; never replace any learner-owned source in the course tree.
with tempfile.TemporaryDirectory(prefix="foundry-cache-") as scratch:
    scratch = Path(scratch)
    driver = (source / "cache-geometry-driver.c").read_text()
    assert driver.count("#define LAST 24") == 1
    edited = scratch / "edited.c"
    edited.write_text(driver.replace("#define LAST 24", "#define LAST 40"))
    bad = scratch / "bad.c"
    scan = (source / "cache-geometry.c").read_text()
    assert scan.count("row < 6") == 2
    bad.write_text(scan.replace("row < 6", "row < 5", 1))
    for level in ("-O0", "-O2"):
        exe = scratch / "learner"
        subprocess.run(cc + strict + [level, "-I", str(source), str(source / "cache-geometry.c"),
                                     str(edited), "-o", str(exe)], check=True)
        result = subprocess.check_output([str(exe)], text=True)
        assert result.splitlines()[-1] == "last=40 rows=316 visits=24 columns=316 visits=24"
        subprocess.run(cc + strict + [level, "-I", str(source), str(bad),
                                     str(edited), "-o", str(exe)], check=True)
        wrong = subprocess.run([str(exe)], text=True, capture_output=True)
        assert wrong.returncode == 1, wrong
        assert wrong.stdout.splitlines()[-1] == "last=40 rows=210 visits=20 columns=316 visits=24", wrong
print("PASS literal edited source and controlled skipped-row wrong-result rejection")
print("PASS actual row/column sums, visits and sizes at both optimization levels")
if args.record:
    assert target == "x86_64-linux-gnu" and "gcc" in version.lower()
    assert sizes == [4, 16, 96], sizes
    paths = ["cache-geometry.h", "cache-geometry.c", "cache-geometry-driver.c"]
    sources = [{"path": "native/architecture/" + name,
                "text": (source / name).read_text(),
                "sha256": hashlib.sha256((source / name).read_bytes()).hexdigest()}
               for name in paths]
    data = {"target": target, "version": version, "flags": " ".join(strict),
            "sizes": sizes, "sources": sources, "levels": levels}
    (root / "dist/cache-geometry-evidence.js").write_text(
        "window.CACHE_GEOMETRY_EVIDENCE = " + json.dumps(data, indent=2) + ";\n")
