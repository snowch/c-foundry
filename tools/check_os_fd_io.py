#!/usr/bin/env python3
"""Actual POSIX pipe and finite scripted I/O checks in disposable scratch."""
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
    with tempfile.TemporaryDirectory(prefix="foundry-fd-io-") as name:
        folder = pathlib.Path(name)
        source, exe = folder / "main.c", folder / "example"
        def run(code):
            source.write_text(code)
            subprocess.run(cc + FLAGS + [str(source), "-o", str(exe)], check=True, timeout=60)
            result = subprocess.run([str(exe)], capture_output=True, text=True, timeout=15)
            return result.returncode, result.stdout.rstrip("\n"), result.stderr
        def check(code, expected, status=0):
            assert run(code) == (status, expected, "")
        first = (ROOT / "native/examples/os-fd-io-1/main.c").read_text()
        second = (ROOT / "native/examples/os-fd-io-2/main.c").read_text()
        original = "bytes=4 message=C17! at_least_two_reads=1 eof=1"
        check(first, original)
        check(replace_once(first, '"C17!"', '"C23?"'),
              "bytes=4 message=C23? at_least_two_reads=1 eof=1")
        # Limit the actual request to one byte; still the same four-byte frame.
        check(replace_once(first, "remaining < 2 ? remaining : 2", "remaining < 1 ? remaining : 1"), original)
        # Short EOF and actual invalid-descriptor failure. The owned read end
        # is still closed by the error branch.
        check(replace_once(first, "sizeof payload - 1", "2"), "", 4)
        # A fifth byte is not EOF after the expected four-byte frame.
        check(replace_once(first, "sizeof payload - 1", "sizeof payload"), "", 5)
        check(replace_once(first, "read(ends[0], received + done, request)",
                           "read(-1, received + done, request)"), "", 3)
        # Safe mutant: wrong minimum predicate is false for the bounded reads.
        assert run(replace_once(first, "calls >= 2", "calls < 2")) != (0, original, "")
        print("PASS E2.2 actual pipe original/edit, short reads, EOF and invalid descriptor")

        original = ("interrupted done=4 bytes=C17! failed=0 calls=4\n"
                    "partial done=2 bytes=C1 failed=1 calls=2\n"
                    "zero done=0 bytes= failed=1 calls=1")
        edited = ("interrupted done=4 bytes=C23? failed=0 calls=4\n"
                  "partial done=2 bytes=C2 failed=1 calls=2\n"
                  "zero done=0 bytes= failed=1 calls=1")
        check(second, original)
        check(replace_once(second, '"C17!"', '"C23?"'), edited)
        print("PASS E2.2 scripted write original/edit and literal accepted bytes")
        mutants = [
            ("restart", "sink(context, data + done, size - done)", "sink(context, data, size - done)"),
            ("interrupt", "if (error == EINTR) continue;", "if (error == EINTR) return (struct Result){done, error};"),
            ("partial", "return (struct Result){done, error};", "return (struct Result){0, error};"),
            ("false success", "return (struct Result){done, error};", "return (struct Result){done, 0};"),
            ("zero progress", "if (n == 0 || (size_t)n > size - done)", "if ((size_t)n > size - done)")
        ]
        # The finite adapter returns EIO after its script is exhausted; even
        # the zero-progress mutant terminates, with a wrong call count.
        for label, old, new in mutants:
            assert run(replace_once(second, old, new)) != (0, original, ""), label
        print("PASS E2.2 five safe wrong-offset/interruption/partial/status/zero mutations rejected")

if __name__ == "__main__":
    main()
