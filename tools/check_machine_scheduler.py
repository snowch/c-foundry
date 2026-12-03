#!/usr/bin/env python3
"""Actual valid C results and compiler listings, not processor issue timing."""
import argparse
import hashlib
import json
from pathlib import Path
import shlex
import subprocess
import tempfile

root = Path(__file__).resolve().parent.parent
source = root / "native/architecture"
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--compiler", default="gcc")
parser.add_argument("--record", action="store_true")
args = parser.parse_args()
cc = shlex.split(args.compiler)
strict = ["-std=c17", "-Wall", "-Wextra", "-Wpedantic", "-Werror"]
version = subprocess.check_output(cc + ["--version"], text=True).splitlines()[0]
target = subprocess.check_output(cc + ["-dumpmachine"], text=True).strip()
expected = {"7": "selected=18\nzero=2\nwrap=10\n",
            "20": "selected=31\nzero=2\nwrap=10\n",
            "0": "selected=11\nzero=2\nwrap=10\n",
            "4294967295": "selected=10\nzero=2\nwrap=10\n"}
levels = {}
with tempfile.TemporaryDirectory(prefix="foundry-scheduler-") as tmp:
    build = Path(tmp)
    for level in ("-O0", "-O2"):
        asm, obj, exe = (build / name for name in ("scheduler.s", "scheduler.o", "scheduler"))
        subprocess.run(cc + strict + [level, "-S", "scheduler.c", "-o", str(asm)], cwd=source, check=True)
        subprocess.run(cc + strict + [level, "-c", "scheduler.c", "-o", str(obj)], cwd=source, check=True)
        outputs = {}
        for first, want in expected.items():
            subprocess.run(cc + strict + [level, "-DFIRST=" + first + "u", "scheduler-driver.c", str(obj), "-o", str(exe)], cwd=source, check=True)
            observed = subprocess.check_output([str(exe)], text=True)
            assert observed == want, (level, first, observed)
            outputs[first] = observed
        # The literal source edit shown to the learner, not just a flag.
        raw = (source / "scheduler-driver.c").read_text()
        assert raw.count("#define FIRST UINT32_C(7)") == 1
        edit = build / "driver.c"
        edit.write_text(raw.replace("#define FIRST UINT32_C(7)", "#define FIRST UINT32_C(20)"))
        subprocess.run(cc + strict + [level, "-I", str(source), str(edit), str(obj), "-o", str(exe)], check=True)
        assert subprocess.check_output([str(exe)], text=True) == expected["20"]
        # Mutate independent source arithmetic: wrong array index and missing +2
        # must fail literal expected output, not a model's computed answer.
        original = (source / "scheduler.c").read_text()
        for old, new in (("values[1]", "values[0]"), ("a + 2", "a + 0")):
            assert original.count(old) == 1
            changed = build / "mutant.c"
            changed.write_text(original.replace(old, new))
            subprocess.run(cc + strict + [level, "-I", str(source), str(changed),
                                          str(source / "scheduler-driver.c"), "-o", str(exe)], check=True)
            assert subprocess.check_output([str(exe)], text=True) != expected["7"], old
        levels[level] = {"assembly": asm.read_text(), "outputs": outputs}
        print(version, target, level, "PASS original, literal edit, zero, wrap and two independent wrong-result controls", sep="\n")
        print(asm.read_text())
if args.record:
    assert target == "x86_64-linux-gnu" and "gcc" in version.lower()
    names = ["scheduler.h", "scheduler.c", "scheduler-driver.c"]
    sources = [{"path": "native/architecture/" + p, "text": (source / p).read_text(),
                "sha256": hashlib.sha256((source / p).read_bytes()).hexdigest()} for p in names]
    data = {"target": target, "version": version, "abi": "System V AMD64", "flags": " ".join(strict), "sources": sources, "levels": levels}
    (root / "dist/scheduler-evidence.js").write_text("window.SCHEDULER_EVIDENCE = " + json.dumps(data, indent=2) + ";\n")
