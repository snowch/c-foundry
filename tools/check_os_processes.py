#!/usr/bin/env python3
"""Actual bounded POSIX process checks; no shell or external target."""
import argparse
import pathlib
import shlex
import subprocess
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
FLAGS = ["-std=c17", "-Wall", "-Wextra", "-Wpedantic", "-Werror", "-O2"]

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--compiler", default="gcc")
    args = parser.parse_args()
    cc = shlex.split(args.compiler)
    with tempfile.TemporaryDirectory(prefix="foundry-processes-") as folder:
        folder = pathlib.Path(folder)
        source, exe = folder / "main.c", folder / "example"
        def check(code, expected, status=0):
            source.write_text(code)
            subprocess.run(cc + FLAGS + [str(source), "-o", str(exe)], check=True, timeout=60)
            result = subprocess.run([str(exe)], capture_output=True, text=True, timeout=15)
            assert (result.returncode, result.stdout.rstrip("\n"), result.stderr) == (status, expected, "")
        first = (ROOT / "native/examples/os-processes-1/main.c").read_text()
        second = (ROOT / "native/examples/os-processes-2/main.c").read_text()
        check(first, "parent=3 bytes=4 message=C17! child_status=7")
        check(first.replace('"C17!"', '"C23?"').replace("? 7 : 4", "? 9 : 4"), "parent=3 bytes=4 message=C23? child_status=9")
        print("PASS E2 independent original/edit: os-processes-1")
        check(second, "child_status=9 exec_demo_ok=1")
        check(second.replace("return 9;", "return 6;").replace("result == 9", "result == 6"), "child_status=6 exec_demo_ok=1")
        print("PASS E2 independent original/edit: os-processes-2")
        # Actual failure: a directory is not an executable program.
        check(second.replace('execl(argv[0],', 'execl("/",'), "child_status=127 exec_demo_ok=0", 5)
        # Controlled fork failure: no child exists; both descriptors close in topic 1.
        check(first.replace("pid_t child = fork();", "pid_t child = -1;"), "", 2)
        check(second.replace("pid_t child = fork();", "pid_t child = -1;"), "", 3)
        # EOF before the expected four bytes is a failure, not a valid partial result.
        check(first.replace("sizeof payload - 1", "2"), "", 4)
        print("PASS E2 controlled fork/exec failure and truncated pipe rejection")

if __name__ == "__main__":
    main()
