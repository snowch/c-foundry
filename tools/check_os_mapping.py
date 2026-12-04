#!/usr/bin/env python3
"""Actual bounded POSIX mappings and independent file readback; scratch only."""
import argparse
import pathlib
import shlex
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


if __name__ == "__main__":
    main()
