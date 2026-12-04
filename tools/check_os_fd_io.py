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
        # With exactly three bytes already written, at least one positive
        # read is shorter than its two-byte request. Initialize scratch
        # receive storage so the wrong-advance variant cannot read indeterminate bytes.
        short = replace_once(first, "sizeof payload - 1", "3")
        short = replace_once(short, "char received[4], extra;", "char received[4] = {0}, extra;")
        short = replace_once(short, "ssize_t n = read(ends[0], received + done, request);",
                             'ssize_t n = read(ends[0], received + done, request);\n'
                             '        if (n > 0 && (size_t)n < request) fputs("short-positive\\n", stderr);')
        def short_contract(result):
            status, stdout, stderr = result
            return status == 4 and stdout == "" and set(stderr.splitlines()) == {"short-positive"}
        assert short_contract(run(short))
        wrong_advance = replace_once(short, "done += (size_t)n;\n        ++calls;",
                                     "done += request;\n        ++calls;")
        assert not short_contract(run(wrong_advance))
        print("PASS E2.2 actual short-positive truncated frame and wrong-read-advance rejection")


        original = ("interrupted done=4 bytes=C17! failed=0 calls=4\n"
                    "partial done=2 bytes=C1 failed=1 calls=2\n"
                    "zero done=0 bytes= failed=1 calls=1")
        edited = ("interrupted done=4 bytes=C23? failed=0 calls=4\n"
                  "partial done=2 bytes=C2 failed=1 calls=2\n"
                  "zero done=0 bytes= failed=1 calls=1")
        check(second, original)
        check(replace_once(second, '"C17!"', '"C23?"'), edited)
        print("PASS E2.2 scripted write original/edit and literal accepted bytes")
        # Independent symbolic error oracle: the output boolean alone
        # cannot distinguish EIO from a different errno. Add a scratch-only
        # assertion to the real example after write_all returns.
        error_oracle = replace_once(second, "#include <stdio.h>", "#include <stdio.h>\n#include <stdlib.h>")
        anchor = "struct Result r = write_all(scripted_write, &s, payload, sizeof payload - 1);"
        expected = 'int want = strcmp(label, "interrupted") == 0 ? 0 : EIO;'
        error_oracle = replace_once(error_oracle, anchor, anchor + "\n    " + expected +
                                    "\n    if (r.error != want) exit(7);")
        check(error_oracle, original)
        wrong_error = replace_once(error_oracle, "int error = errno;",
                                   "int error = errno == EINTR ? EINTR : EINVAL;")
        assert run(wrong_error)[0] == 7
        # A distinct non-EINTR result must propagate EAGAIN rather than
        # assuming all failures are EIO. Zero progress still maps to EIO.
        distinct = replace_once(error_oracle, "errno = step == -1 ? EINTR : EIO;",
                                "errno = step == -1 ? EINTR : EAGAIN;")
        distinct = replace_once(distinct, expected,
                                'int want = strcmp(label, "interrupted") == 0 ? 0 : '
                                'strcmp(label, "partial") == 0 ? EAGAIN : EIO;')
        check(distinct, original)
        hardcoded = replace_once(distinct, "int error = errno;",
                                 "int error = errno == EINTR ? EINTR : EIO;")
        assert run(hardcoded)[0] == 7
        print("PASS E2.2 exact symbolic success/EIO/EAGAIN result and wrong-error rejection")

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
