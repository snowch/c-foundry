#!/usr/bin/env python3
"""Run the independent checkpoint-9 caller against isolated selected sources."""
import argparse
import shlex
import shutil
import subprocess
import tempfile
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--compiler", default="gcc")
parser.add_argument("--sanitize", action="store_true")
args = parser.parse_args()
root = Path(__file__).resolve().parent.parent
project = root / "native/projects/tinydb"
names = ("table", "query", "persistence", "pager", "index", "planner", "recovery", "app", "column")
starters = {n: (project / (n + ".c")).read_text() for n in names}
edited = {n: "/* isolated learner edit */\n" + (project / ".reference" / (n + ".c")).read_text() for n in names}
flags = ["-std=c17", "-Wall", "-Wextra", "-Wpedantic", "-Werror", "-g", "-O2"]
if args.sanitize:
    flags += ["-fno-omit-frame-pointer", "-fsanitize=address,undefined"]

with tempfile.TemporaryDirectory(prefix="c-foundry-column-") as tmp:
    work = Path(tmp)
    for header in project.glob("*.h"):
        shutil.copy2(header, work / header.name)
    shutil.copy2(project / "column-tests.c", work / "column-tests.c")

    def put(n, content):
        (work / (n + ".c")).write_text(content)

    def run(portable=False, strict=True):
        compiler = shlex.split(args.compiler)
        subprocess.run(compiler + flags + (["-DDB_COLUMN_REQUIRE_REFERENCE_PATH"] if strict else []) +
                       (["-DDB_COLUMN_FORCE_PORTABLE"] if portable else []) +
                       ["-I", str(work)] + [n + ".c" for n in names] +
                       ["column-tests.c", "-o", "column-test"], cwd=work, check=True, timeout=60)
        return subprocess.run([str(work / "column-test")], cwd=work, text=True,
                              stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=30)

    def passed(result):
        assert result.returncode == 0 and "PASS TinyDB checkpoint 9" in result.stdout, result.stdout

    def rejected(result):
        assert result.returncode != 0 and "FAIL line " in result.stdout, result.stdout

    for n, source in edited.items():
        put(n, source)
    passed(run())
    passed(run(portable=True))
    # These four modules are exercised by the column journey. The other five
    # have their own mandatory cumulative caller and restored guest contracts.
    for n in ("table", "query", "app", "column"):
        put(n, starters[n])
        rejected(run())
        print("PASS unfinished selected learner module:", n)
        put(n, edited[n])
    source = edited["column"]
    # A specializable compiled reference must not silently fall back, and
    # a portable result must never pretend that it used the SSE2 branch.
    macros = subprocess.run(shlex.split(args.compiler) + ["-dM", "-E", "-x", "c", "-"],
                            input="", text=True, capture_output=True, check=True).stdout
    if "#define __x86_64__ " in macros and "#define __SSE2__ " in macros:
        put("column", source.replace("#define COLUMN_SSE2 1", "#define COLUMN_SSE2 0"))
        rejected(run())
        print("PASS disabled specialization rejected by strict reference caller")
        put("column", source.replace("result.path = DB_COLUMN_SSE2;", "result.path = DB_COLUMN_SCALAR;"))
        rejected(run())
        print("PASS misreported reference path rejected")
    put("column", source.replace("result.path = DB_COLUMN_SCALAR;", "result.path = DB_COLUMN_SSE2;"))
    rejected(run(portable=True))
    print("PASS mislabeled portable path rejected")
    put("column", source.replace("result.path = DB_COLUMN_SCALAR;", "result.path = (DbColumnPath)99;"))
    rejected(run(portable=True, strict=False))
    print("PASS invalid path rejected by ordinary learner caller")
    controls = (
        ("strict instead of inclusive", "snapshot->scores[base + lane] >= threshold",
         "snapshot->scores[base + lane] > threshold"),
        ("drop partial batch", "unsigned mask = 0;", "if (lanes < DB_COLUMN_LANES) break;\n        unsigned mask = 0;"),
        ("forget batch base", "size_t index = base + lane;", "size_t index = lane;"),
        ("reorder IDs", "result.ids[result.count++] = snapshot->ids[index];",
         "result.ids[result.count++] = snapshot->ids[snapshot->count - 1 - index];"),
        ("reuse stale copy", "DbColumnSnapshot snapshot = {0};\n    DbStatus status = db_column_snapshot(&app->table, &snapshot);",
         "static DbColumnSnapshot snapshot;\n    static int saved;\n    DbStatus status = DB_OK;\n    if (!saved) { status = db_column_snapshot(&app->table, &snapshot); saved = 1; }"),
        ("publish invalid partial snapshot", "!end || end == row->name) return DB_INVALID;",
         "!end || end == row->name) { *out = temp; return DB_INVALID; }"),
    )
    for name, original, replacement in controls:
        assert source.count(original) == 1, name
        put("column", source.replace(original, replacement, 1))
        rejected(run(portable=True))
        print("PASS column wrong-result control:", name)
    put("column", source)
    passed(run())
    passed(run(portable=True))
    assert all((work / (n + ".c")).read_text() == edited[n] for n in names)
    assert all((project / (n + ".c")).read_text() == starters[n] for n in names)
# Exercise the real course learner command, with the scalar-only source
# and no force macro, in a disposable tree rather than editing user files.
with tempfile.TemporaryDirectory(prefix="c-foundry-column-learner-") as tmp:
    work = Path(tmp)
    shutil.copy2(root / "Makefile", work / "Makefile")
    (work / "tools").mkdir()
    for name in ("project.py", "project_profile.py"):
        shutil.copy2(root / "tools" / name, work / "tools" / name)
    folder = work / "native/projects/tinydb"
    shutil.copytree(project, folder)
    for name in names[:-1]:
        (folder / (name + ".c")).write_text(edited[name])
    pure_portable = (project / ".reference/column-portable.c").read_text()
    assert "DB_COLUMN_FORCE_PORTABLE" not in pure_portable and "emmintrin.h" not in pure_portable
    (folder / "column.c").write_text(pure_portable)
    command = ["make", "project", "PROJECT=tinydb-column", "CC=" + args.compiler]
    if args.sanitize:
        command.append("SANITIZE=1")
    learner = subprocess.run(command, cwd=work, text=True, stdout=subprocess.PIPE,
                             stderr=subprocess.STDOUT, timeout=120)
    assert learner.returncode == 0 and "column paths: auto=scalar portable=scalar" in learner.stdout, learner.stdout
    assert "PASS TinyDB checkpoint 9" in learner.stdout, learner.stdout
    assert (folder / "column.c").read_text() == pure_portable
    assert (project / "column.c").read_text() == starters["column"]
    print(learner.stdout.strip())
    print("PASS actual normal learner command without force macro, pure C implementation")
print("PASS column caller, actual auto/forced portable, scalar learner and independent controls")
