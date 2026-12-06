#!/usr/bin/env python3
"""Run source (never a shipped binary) against independent results on qualified targets."""
import argparse
import hashlib
import os
from pathlib import Path
import platform
import re
import shlex
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
DEFAULT = ROOT / "native/qualified-execution"
PATTERN = (-7, 0, 8, -1, 3, 0, -4, 5, 8)
LIMITS = (-8, 0, 4, 9)
FLAGS = "-std=c17 -Wall -Wextra -Werror".split()


def run(cmd, *, code=0, env=None, display=False):
    result = subprocess.run([str(x) for x in cmd], text=True, capture_output=True,
                            timeout=60, env=env)
    if display:
        print("+", shlex.join([str(x) for x in cmd]))
    if result.returncode != code:
        raise RuntimeError(f"{shlex.join([str(x) for x in cmd])}: "
                           f"expected exit {code}, got {result.returncode}\n"
                           f"{result.stdout}\n{result.stderr}")
    return result


def require(condition, message):
    if not condition:
        raise ValueError(message)


def change(path, old, new):
    source = path.read_text()
    require(source.count(old) == 1, f"expected a unique edit in {path.name}: {old}")
    path.write_text(source.replace(old, new))


def verify(text, route, lanes, edited):
    lines = text.splitlines()
    require(lines[0] == f"route={route} runtime_lanes={lanes}", lines[0])
    keys = [(place, n, limit) for place in range(2) for n in range(132) for limit in LIMITS]
    require(len(lines) == 1 + len(keys), "missing or extra results")
    pattern = (0,) + PATTERN[1:] if edited else PATTERN
    for row, (place, n, limit) in zip(lines[1:], keys):
        expected = sum(value >= limit for value in (pattern * 15)[:n])
        alignment = 0 if place else (-n * 4) % 16
        vectors = (n // 4 if route == "neon" else (n + lanes - 1) // lanes if route == "sve" else 0)
        want = [place, n, alignment, limit, expected, expected, vectors, lanes]
        require(list(map(int, row.split())) == want, f"wrong result: {row}; expected {want}")


def check_route(prefix, binary, route, lanes, edited):
    execution = run([*prefix, binary, route])
    verify(execution.stdout, route, lanes, edited)
    print(f"PASS {route} lanes={lanes} edited={int(edited)} cases=1056 "
          "all/none/equal, guarded tail + aligned, scalar oracle & vector entries")


def negative(prefix, binary, route, lanes, edited):
    result = run([*prefix, binary, route])
    try:
        verify(result.stdout, route, lanes, edited)
    except ValueError as error:
        print("PASS independent oracle rejects defined wrong comparison:", error)
    else:
        raise RuntimeError("wrong comparison accepted")


def scalar(src, work, cc, edited, controls):
    binary = work / "scalar"
    run([cc, *FLAGS, "-O2", "-fno-tree-vectorize", "-DCF_SCALAR_ONLY", src / "driver.c", "-o", binary])
    check_route([], binary, "scalar", 0, edited)
    for route in ("neon", "sve"):
        result = run([binary, route], code=77)
        require(result.stdout == f"unsupported route={route}\n", "incorrect fallback message")
    print("PASS portable-only build explicitly refuses packed routes")
    if controls:
        path = src / "driver.c"
        original = path.read_text()
        try:
            change(path, "total += p[i] >= limit;", "total += p[i] > limit;")
            run([cc, *FLAGS, "-O2", "-fno-tree-vectorize", "-DCF_SCALAR_ONLY",
                 path, "-o", binary])
            negative([], binary, "scalar", 0, edited)
        finally:
            path.write_text(original)


def arm(src, work, args, edited, controls):
    tc = args.arm_toolchain.resolve()
    sysroot = tc / "usr/aarch64-linux-gnu"
    bindir = tc / "usr/bin"
    clang, linker, objdump, qemu = args.clang, *(bindir / name for name in
        ("aarch64-linux-gnu-ld", "aarch64-linux-gnu-objdump", "qemu-aarch64"))
    base = [clang, "--target=aarch64-linux-gnu", f"--sysroot={sysroot}"]
    flags = [*FLAGS, "-O2", "-fno-vectorize", "-fno-slp-vectorize"]
    print(run([clang, "--version"]).stdout.splitlines()[0])
    print(run([linker, "--version"]).stdout.splitlines()[0])
    print(run([qemu, "--version"]).stdout.splitlines()[0])

    def build(name):
        objects = []
        for unit in ("driver", "neon", "sve"):
            obj = work / (unit + ".o")
            cpu = ["-march=armv8-a+sve", "-msve-vector-bits=scalable"] if unit == "sve" else ["-march=armv8-a"]
            if unit == "driver":
                cpu.append("-mgeneral-regs-only")
            run([*base, *flags, *cpu, "-c", src / (unit + ".c"), "-o", obj], display=True)
            objects.append(obj)
        binary = work / name
        run([*base, f"--gcc-toolchain={tc / 'usr'}", f"-fuse-ld={linker}",
             "-static", *objects, "-o", binary], display=True)
        return binary

    binary = build("packed")
    for unit, mnemonics in (("neon", (r"cmge\s+v", r"addv\s+s")),
                             ("sve", (r"cntw\s+", r"whilelo\s+", r"ld1w\s+", r"cmpge\s+p", r"cntp\s+"))):
        listing = run([objdump, "-d", work / (unit + ".o")]).stdout
        require("elf64-littleaarch64" in listing, "incorrect object ISA")
        for mnemonic in mnemonics:
            matched = next((line.strip() for line in listing.splitlines() if re.search(mnemonic, line)), None)
            require(matched, f"missing actual {unit} instruction {mnemonic}")
            print(f"{unit} actual instruction: {matched}")
        print(f"PASS actual {unit} object instructions")
    base_cpu = [qemu, "-cpu", "cortex-a53"]
    check_route(base_cpu, binary, "scalar", 0, edited)
    check_route(base_cpu, binary, "neon", 4, edited)
    require(run([*base_cpu, binary, "sve"], code=77).stdout == "unsupported route=sve\n",
            "missing hardware capability refusal")
    print("PASS cortex-a53 refuses unavailable SVE")
    for vq in (1, 2, 3, 4, 8, 16):
        # Linux-user QEMU defaults to at most 64 bytes; explicitly request
        # all tested lengths, then independently verify PR_SVE_GET_VL.
        cpu = f"max,sve-max-vq={vq},sve-default-vector-length={16*vq}"
        check_route([qemu, "-cpu", cpu], binary, "sve", 4*vq, edited)
    if controls:
        for unit, old, new, cpu, lanes in (
                ("neon", "vcgeq_s32", "vcgtq_s32", base_cpu, 4),
                ("sve", "svcmpge_n_s32", "svcmpgt_n_s32",
                 [qemu, "-cpu", "max,sve-max-vq=2"], 8)):
            path = src / (unit + ".c")
            original = path.read_text()
            try:
                change(path, old, new)
                negative(cpu, build("wrong"), unit, lanes, edited)
            finally:
                path.write_text(original)


def diagnostics(src, work, cc, repaired, tsan):
    print(run([cc, "--version"]).stdout.splitlines()[0], platform.system(), platform.machine())
    require(platform.system() == "Linux" and platform.architecture()[0] == "64bit",
            "unsupported diagnostic target: use a qualified external 64-bit Linux host")
    address = work / "leak"
    undefined = work / "arithmetic"
    sync = work / "sync"
    common = [cc, *FLAGS, "-O0", "-g", "-fno-omit-frame-pointer", "-no-pie"]
    run([*common, "-fsanitize=address", src / "leak.c", "-o", address], display=True)
    run([*common, "-fsanitize=undefined", "-fno-sanitize-recover=undefined",
         src / "arithmetic.c", "-o", undefined], display=True)
    env = {**os.environ, "ASAN_OPTIONS": "detect_leaks=1:exitcode=42"}
    a = run([address], env=env, code=0 if repaired else 42)
    u = run([undefined], code=0 if repaired else 1)
    require(a.stdout == "total=31\n", "incorrect live-object total")
    if repaired:
        require(not a.stderr and not u.stderr and u.stdout == "normal=8\nmaximum=rejected\n",
                "wrong repair result or unexpected diagnostic")
        print("PASS repaired ASan/LSan and UBSan runs: total=31; normal=8; maximum=rejected; no report")
    else:
        require("LeakSanitizer: detected memory leaks" in a.stderr and
                "12 byte(s) leaked in 1 allocation(s)" in a.stderr and "report_total" in a.stderr,
                "missing bounded leak evidence")
        require(u.stdout == "normal=8\n" and "runtime error: signed integer overflow" in u.stderr,
                "missing numeric diagnostic")
        print(next(line for line in a.stderr.splitlines() if "ERROR: LeakSanitizer" in line).split("ERROR: ")[1])
        print(next(line for line in a.stderr.splitlines() if "SUMMARY: AddressSanitizer" in line))
        print("PASS starter LeakSanitizer: 12 bytes, one allocation, exit=42")
        print(u.stderr.split("runtime error:", 1)[1].strip())
        print("PASS starter UBSan: signed integer overflow, no boundary result, exit=1")
    run([cc, *FLAGS, "-O2", "-pthread", src / "sync.c", "-o", sync], display=True)
    total = 80 if repaired else 100
    expected_sync = f"count=20 total={total}\n"
    for _ in range(5):
        require(run([sync]).stdout == expected_sync, "wrong synchronized result")
    print(f"PASS synchronized result count=20 total={total}, five runs")
    if tsan:
        run([*common, "-fsanitize=thread", "-pthread", src / "sync.c", "-o", sync], display=True)
        result = run([sync])
        require(result.stdout == expected_sync and not result.stderr,
                "wrong synchronized TSan output")
        print("PASS optional clean TSan synchronized run (does not establish race freedom)")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=("scalar", "arm", "diagnostics"))
    parser.add_argument("--source-dir", type=Path, default=DEFAULT)
    parser.add_argument("--variant", choices=("both", "original", "edited"), default="both",
                        help="both applies documented edits in a temporary workspace; edited checks your saved edits")
    parser.add_argument("--cc", default="gcc")
    parser.add_argument("--clang", default="clang")
    parser.add_argument("--arm-toolchain", type=Path)
    parser.add_argument("--tsan", action="store_true")
    args = parser.parse_args()
    if args.mode == "arm" and not args.arm_toolchain:
        parser.error("arm requires --arm-toolchain; see docs/qualified-execution.md")
    if args.mode == "diagnostics" and (platform.system() != "Linux" or platform.architecture()[0] != "64bit"):
        print("UNSUPPORTED: diagnostic experiment needs a qualified external 64-bit Linux runtime.")
        return 77
    try:
        with tempfile.TemporaryDirectory(prefix="cf-qualified-") as name:
            work = Path(name)
            src = work / "source"
            src.mkdir()
            for path in args.source_dir.glob("*"):
                if path.suffix in (".c", ".h"):
                    shutil.copyfile(path, src / path.name)
            for edited in ({"both": [False, True], "original": [False], "edited": [True]}[args.variant]):
                if edited and args.variant == "both":
                    if args.mode == "diagnostics":
                        change(src / "leak.c", "/* Repair: release the owned allocation here, after its last use. */",
                               "free(values);")
                        change(src / "arithmetic.c", "return value + 1; /* Repair: reject INT_MAX before adding. */",
                               "if (value == INT_MAX) return 0;\n    *result = value + 1;\n    return 1;")
                        change(src / "arithmetic.c", "int add_one(int value)", "int add_one(int value, int *result)")
                        change(src / "arithmetic.c", 'printf("normal=%d\\n", add_one(7));',
                               'int result;\n    if (!add_one(7, &result)) return 1;\n    printf("normal=%d\\n", result);')
                        change(src / "arithmetic.c", 'printf("maximum=%d\\n", add_one(INT_MAX));',
                               'if (add_one(INT_MAX, &result)) printf("maximum=%d\\n", result);\n    else puts("maximum=rejected");')
                        change(src / "sync.c", "second = 7", "second = 5")
                    else:
                        change(src / "driver.c", "{-7, 0, 8, -1, 3, 0, -4, 5, 8}",
                               "{0, 0, 8, -1, 3, 0, -4, 5, 8}")
                names = ("leak.c", "arithmetic.c", "sync.c") if args.mode == "diagnostics" else ("driver.c", "packed.h", "neon.c", "sve.c")
                print("Source SHA-256 (edited=%d):" % int(edited))
                for name in names:
                    print(hashlib.sha256((src / name).read_bytes()).hexdigest(), name)
                if args.mode == "scalar":
                    scalar(src, work, args.cc, edited, not edited)
                elif args.mode == "arm":
                    arm(src, work, args, edited, not edited)
                else:
                    diagnostics(src, work, args.cc, edited, args.tsan)
    except (ValueError, RuntimeError, OSError, subprocess.TimeoutExpired) as error:
        print("FAIL (no qualified result):", error)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
