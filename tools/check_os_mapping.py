#!/usr/bin/env python3
"""Actual bounded POSIX mappings and independent file readback; scratch only."""
import argparse
import os
import pathlib
import shlex
import shutil
import sys
import subprocess
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
FLAGS = ["-std=c17", "-Wall", "-Wextra", "-Wpedantic", "-Werror", "-O2"]


def replace_once(code, old, new):
    assert code.count(old) == 1, old
    return code.replace(old, new)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--compiler", default="gcc")
    parser.add_argument("--learner-edited", action="store_true",
                        help="Verify the two documented X-to-Y edits without modifying source files")
    args = parser.parse_args()
    cc = shlex.split(args.compiler)
    with tempfile.TemporaryDirectory(prefix="foundry-mapping-") as name:
        folder = pathlib.Path(name)
        source, exe = folder / "main.c", folder / "example"

        def run(code):
            source.write_text(code)
            subprocess.run(cc + FLAGS + [str(source), "-o", str(exe)], check=True, timeout=60)
            proc = subprocess.run([str(exe)], cwd=folder, capture_output=True, text=True, timeout=15)
            assert sorted(p.name for p in folder.iterdir()) == ["example", "main.c"]
            return proc.returncode, proc.stdout.rstrip("\n"), proc.stderr

        def check(code, expected, status=0):
            assert run(code) == (status, expected, "")

        shared = (ROOT / "native/examples/os-mapping-1/main.c").read_text()
        private = (ROOT / "native/examples/os-mapping-2/main.c").read_text()
        original = "bytes=AXCD zero_rejected=1 end_rejected=1 oversize_rejected=1 sync_ok=1"
        changed = "bytes=AYCD zero_rejected=1 end_rejected=1 oversize_rejected=1 sync_ok=1"
        if args.learner_edited:
            # Compile copies of the current files, not generated mutations.
            # This mode is meaningful after the two documented edits.
            for label, code, expected in [
                ("os-mapping-1", shared, changed),
                ("os-mapping-2", private, "private=AYCD file=ABCD"),
            ]:
                actual = run(code)
                if actual != (0, expected, ""):
                    raise SystemExit(f"{label}: expected {expected!r}, observed {actual!r}. "
                                     "Check your X-to-Y edit. Your source files were not changed.")
            print("PASS E2.3 documented learner edits; sources unchanged")
            return

        # Maintainer audit: expects pristine lesson sources.
        check(shared, original)
        check(replace_once(shared, "edit(fd, length, 1, 'X')", "edit(fd, length, 1, 'Y')"), changed)
        # Instrument the actual mmap call site: rejected lengths and indices
        # must never reach it. Only the valid edit maps.
        counted = replace_once(shared, "static int edit(", "static unsigned maps;\nstatic int edit(")
        counted = replace_once(counted, "char *bytes = mmap(", "++maps;\n    char *bytes = mmap(")
        counted = replace_once(counted, "if (!zero && !outside && !oversize && ok &&",
                               "if (maps == 1 && !zero && !outside && !oversize && ok &&")
        check(counted, original)
        # Valid first and last index, independent readback rather than trusting edit().
        check(replace_once(shared, "edit(fd, length, 1, 'X')", "edit(fd, length, 0, 'X')"),
              "bytes=XBCD zero_rejected=1 end_rejected=1 oversize_rejected=1 sync_ok=1")
        check(replace_once(shared, "edit(fd, length, 1, 'X')", "edit(fd, length, length - 1, 'X')"),
              "bytes=ABCX zero_rejected=1 end_rejected=1 oversize_rejected=1 sync_ok=1")
        # Wrong but in-range store; no access outside mappings.
        assert run(replace_once(shared, "bytes[index] = value;", "bytes[0] = value;")) != (0, original, "")
        print("PASS E2.3 shared mapping original/edit and bounded rejections")

        # Invalid descriptor fails fstat, and a valid descriptor with an
        # unaligned offset fails mmap before any pointer is accessed.
        check(replace_once(shared, "edit(fd, length, 1, 'X')", "edit(-1, length, 1, 'X')"), "", 3)
        check(replace_once(shared, "MAP_SHARED, fd, 0);", "MAP_SHARED, fd, 1);"), "", 3)
        # POSIX rejects combining synchronous and asynchronous modes.
        sync_fail = replace_once(shared, "MS_SYNC) == 0;", "MS_SYNC | MS_ASYNC) == 0;")
        check(sync_fail, "", 3)
        # Don't convert failure into success. Use an explicit failure oracle.
        masked = replace_once(sync_fail, "return synced && unmapped;", "(void)synced; return unmapped;")
        assert run(masked)[0] == 0
        print("PASS E2.3 actual mapping and synchronization failures")

        check(private, "private=AXCD file=ABCD")
        check(replace_once(private, "view[1] = 'X';", "view[1] = 'Y';"), "private=AYCD file=ABCD")
        shared_view = replace_once(private, "MAP_PRIVATE", "MAP_SHARED")
        shared_view = replace_once(shared_view, "int unmapped = munmap(view, length) == 0;",
                                   "int synced = msync(view, length, MS_SYNC) == 0;\n"
                                   "            int unmapped = munmap(view, length) == 0;\n"
                                   "            if (!synced) unmapped = 0;")
        check(shared_view, "private=AXCD file=AXCD")
        print("PASS E2.3 private original/edit and shared discriminator")

        # Execute the learner's actual documented post-edit command from a
        # disposable copy of the workspace; this tests the separate CLI mode.
        workspace = folder / "learner"
        tool = workspace / "tools/check_os_mapping.py"
        tool.parent.mkdir(parents=True)
        shutil.copyfile(__file__, tool)
        sources = [
            (workspace / "native/examples/os-mapping-1/main.c",
             replace_once(shared, "edit(fd, length, 1, 'X')", "edit(fd, length, 1, 'Y')")),
            (workspace / "native/examples/os-mapping-2/main.c",
             replace_once(private, "view[1] = 'X';", "view[1] = 'Y';")),
        ]
        for path, code in sources:
            path.parent.mkdir(parents=True)
            path.write_text(code)
        for relative in ("Makefile", "tools/lab.py", "native/course.json", "native/examples/tests.json"):
            shutil.copyfile(ROOT / relative, workspace / relative)
        # Follow the same two Run Only commands from the practice, using
        # the requested compiler in the disposable learner tree.
        # The audit itself may run under make check-examples. Do not
        # inherit its jobserver, print-directory flags or target overrides.
        make_env = os.environ.copy()
        for key in ("MAKEFLAGS", "MFLAGS", "MAKELEVEL", "MAKEOVERRIDES", "SANITIZE", "KEEP_FILES"):
            make_env.pop(key, None)
        for example, expected in (("os-mapping-1", changed),
                                  ("os-mapping-2", "private=AYCD file=ABCD")):
            made = subprocess.run(["make", "example", "EXAMPLE=" + example,
                                   "RUN_ONLY=1", "CC=" + args.compiler],
                                  cwd=workspace, env=make_env, capture_output=True, text=True, timeout=90)
            assert made.returncode == 0 and made.stdout.splitlines()[-1] == expected and not made.stderr
        assert all(path.read_text() == code for path, code in sources)
        command = [sys.executable, str(tool), "--compiler", args.compiler, "--learner-edited"]
        verified = subprocess.run(command, cwd=workspace, capture_output=True, text=True, timeout=150)
        assert (verified.returncode, verified.stdout.strip(), verified.stderr) == (
            0, "PASS E2.3 documented learner edits; sources unchanged", "")
        assert all(path.read_text() == code for path, code in sources)
        # A wrong but in-bounds learner value must not be accepted or replaced.
        wrong = replace_once(sources[0][1], "edit(fd, length, 1, 'Y')",
                             "edit(fd, length, 1, 'Z')")
        sources[0][0].write_text(wrong)
        rejected = subprocess.run(command, cwd=workspace, capture_output=True, text=True, timeout=150)
        assert rejected.returncode == 1 and "Check your X-to-Y edit" in rejected.stderr
        assert sources[0][0].read_text() == wrong and sources[1][0].read_text() == sources[1][1]
        print("PASS E2.3 actual learner CLI accepts both edits, rejects wrong bytes, preserves sources")


if __name__ == "__main__":
    main()
