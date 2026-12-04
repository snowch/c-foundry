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
        def run(code):
            source.write_text(code)
            subprocess.run(cc + FLAGS + [str(source), "-o", str(exe)], check=True, timeout=60)
            result = subprocess.run([str(exe)], capture_output=True, text=True, timeout=15)
            return result.returncode, result.stdout.rstrip("\n"), result.stderr
        def check(code, expected, status=0):
            assert run(code) == (status, expected, "")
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
        # Terminate only the fixture's own child, after a complete pipe write
        # in topic 1. SIGKILL avoids inherited handlers and core dumps.
        # The unchanged parent must reject without any normal-exit output.
        def replace_once(code, old, new):
            assert code.count(old) == 1, old
            return code.replace(old, new)
        first_signal = replace_once(first, "#include <errno.h>", "#include <errno.h>\n#include <signal.h>")
        first_signal = replace_once(first_signal, "        _exit(ok && private_value == 8 ? 7 : 4);",
                                    "        if (ok) { raise(SIGKILL); _exit(99); }\n        _exit(4);")
        second_signal = replace_once(second, "#include <errno.h>", "#include <errno.h>\n#include <signal.h>")
        second_signal = replace_once(second_signal, "return 9;", "{ raise(SIGKILL); return 99; }")
        for id, fixture, rejected_status in ((1, first_signal, 3), (2, second_signal, 4)):
            contract = (rejected_status, "", "")
            assert run(fixture) == contract
            # Negative control: removing the normal-exit guard must fail the
            # contract. Do not depend on a decoded value for signal status.
            mutant = replace_once(fixture, " || !WIFEXITED(status)", "")
            assert run(mutant) != contract
            print(f"PASS E2 signal child rejection and removed WIFEXITED guard: os-processes-{id}")


if __name__ == "__main__":
    main()
