#!/usr/bin/env python3
"""Optional native advisory-prefetch experiment; no hardware-speed assertion."""
import argparse
import pathlib
import platform
import re
import shlex
import shutil
import statistics
import subprocess
import tempfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
SRC = ROOT / "native" / "performance-checks"
FLAGS = ("-std=c17", "-O2", "-Wall", "-Wextra", "-Wpedantic", "-Werror")
# Match actual instruction lines, not symbol/file names or comments.
OPCODE = r"(?:prefetch(?:nta|t[012]|w|wt1)?|prfm)"
HINT = re.compile(r"^\s+" + OPCODE + r"\s+", re.M | re.I)
LINKED_HINT = re.compile(r"^\s*[0-9a-f]+:\s+(?:[0-9a-f]{2,8}\s+)+" + OPCODE + r"\s+", re.M | re.I)


def call(*args):
    result = subprocess.run(args, check=True, text=True, capture_output=True, timeout=120)
    return result.stdout


def require(ok, reason):
    if not ok:
        raise AssertionError(reason)


def check_report(report, n, seed, repetitions, measured):
    # Independent closed-form oracle: each full 97-element period is 0..96.
    periods, remainder = divmod(n, 97)
    expected = periods * (96 * 97 // 2) + sum((seed + i) % 97 for i in range(remainder))
    lines = report.splitlines()
    require(len(lines) == 2 + 2 * repetitions, "missing, duplicate or extraneous records")
    for k, name in enumerate(("none", "hint")):
        require(lines[k] == f"warm={name} visits={n} sum={expected}", "warm-up mismatch")
    samples = {"none": [], "hint": []}
    for trial in range(repetitions):
        for pos in range(2):
            name = ("none", "hint")[(trial + pos) % 2]
            prefix = f"trial={trial} variant={name} visits={n} sum={expected}"
            line = lines[2 + 2 * trial + pos]
            if measured:
                m = re.fullmatch(re.escape(prefix) + r" elapsed_ns=(\d+)", line)
                require(m is not None, "trial result or elapsed record mismatch")
                samples[name].append(int(m[1]))
            else:
                require(line == prefix, "trial result mismatch")
    return samples


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--compiler", default="gcc")
    ap.add_argument("--measure", action="store_true", help="optional actual host monotonic intervals")
    ap.add_argument("--elements", type=int, default=1048576)
    ap.add_argument("--distance", type=int, default=32)
    ap.add_argument("--seed", type=int, default=5)
    ap.add_argument("--repetitions", type=int, default=6)
    ap.add_argument("--evidence-dir", type=pathlib.Path)
    ap.add_argument("--require-instruction", action="store_true", help="require qualified linked native hint evidence")
    args = ap.parse_args()
    require(0 <= args.elements <= 1048576 and 1 <= args.distance <= 1048576 and
            0 <= args.seed <= 96 and 1 <= args.repetitions <= 20, "invalid bounded arguments")
    cc = shutil.which(args.compiler)
    if not cc:
        ap.error("compiler unavailable")
    with tempfile.TemporaryDirectory(prefix="foundry-prefetch-") as tmp:
        work = pathlib.Path(tmp)
        parts = [cc, *FLAGS, "-I", str(SRC)]
        definitions = ["-DPREFETCH_NAME=scan_without_hint", "-DPREFETCH_NAME=scan_with_hint"]
        def build_kernel(name, source, hinted):
            definition = [definitions[hinted]] + (["-DPREFETCH_HINT"] if hinted else [])
            asm, obj = work / f"{name}.s", work / f"{name}.o"
            call(*parts, *definition, "-S", str(source), "-o", str(asm))
            call(*parts, *definition, "-c", str(source), "-o", str(obj))
            return asm, obj
        normal_asm, normal_obj = build_kernel("without", SRC / "prefetch.c", 0)
        hint_asm, hint_obj = build_kernel("with", SRC / "prefetch.c", 1)
        target = call(cc, "-dumpmachine").strip()
        found = bool(HINT.search(hint_asm.read_text()))
        require(not HINT.search(normal_asm.read_text()), "baseline contains an actual hint")
        if not found:
            print(f"UNQUALIFIED target={target}: no recognized native hint in compiler listing; correctness only")
        else:
            print(f"QUALIFIED listing target={target}: advisory hint present only in explicit hint variant")
        exe = work / "compare"
        measure = ["-DPREFETCH_MEASURE"] if args.measure else []
        def link(out, hint):
            call(*parts, *measure, str(SRC / "prefetch_driver.c"), str(normal_obj), str(hint), "-o", str(out))
        link(exe, hint_obj)
        disassemblies = {}
        objdump = shutil.which("objdump")
        if objdump:
            try:
                for name, symbol in (("without", "scan_without_hint"), ("with", "scan_with_hint")):
                    disassemblies[name] = call(objdump, "-d", f"--disassemble={symbol}", str(exe))
            except subprocess.CalledProcessError:
                disassemblies.clear()
        linked = (len(disassemblies) == 2 and found and
                  bool(LINKED_HINT.search(disassemblies["with"])))
        if disassemblies:
            require(not LINKED_HINT.search(disassemblies["without"]), "linked baseline contains an actual hint")
        if linked:
            print("QUALIFIED linked object: actual advisory instruction in executed hint variant")
        else:
            print("UNQUALIFIED linked instruction evidence (objdump or recognizable instruction unavailable)")
        if args.require_instruction:
            require(linked, "required native linked advisory instruction not qualified")
        # Exact-sized allocation, empty, distance==extent, distance>extent, odd tails,
        # edited seed/count and an extent requiring multiple full input periods.
        for n, distance, seed in ((0, 1, 0), (1, 1, 96), (3, 9, 2), (4, 4, 3), (5, 4, 7), (99, 7, 95), (257, 32, 11)):
            report = call(str(exe), str(n), str(distance), str(seed), "2")
            check_report(report, n, seed, 2, args.measure)
        # Same legal memory accesses, deliberately wrong arithmetic; reject this output.
        source = (SRC / "prefetch.c").read_text()
        old = "result.sum += a[i];"
        require(source.count(old) == 1, "mutation site changed")
        mutant = work / "mutant.c"
        mutant.write_text(source.replace(old, "result.sum += a[i] + (n == 5 ? UINT64_C(1) : UINT64_C(0));"))
        _, mutant_obj = build_kernel("mutant", mutant, 1)
        bad = work / "bad"
        link(bad, mutant_obj)
        try:
            check_report(call(str(bad), "5", "4", "7", "2"), 5, 7, 2, args.measure)
        except AssertionError:
            print("PASS wrong-result negative control")
        else:
            raise AssertionError("wrong result escaped independent oracle")
        # Ensure admission and full-width result checks are genuinely independent.
        # Both mutants remain defined: small valid arrays, no invalid pointer formed.
        for name, marker, replacement, diagnostic in (
            ("distance", " || distance > PREFETCH_LIMIT", "", "contract failure"),
            ("narrow", old, old + " result.sum = (uint32_t)result.sum;", "wide checksum failure"),
        ):
            require(source.count(marker) == 1, "boundary mutation site changed")
            mutant_file = work / f"{name}.c"
            mutant_file.write_text(source.replace(marker, replacement))
            _, control_obj = build_kernel(name, mutant_file, 1)
            control = work / f"control-{name}"
            link(control, control_obj)
            rejected = subprocess.run([str(control), "5", "4", "7", "2"], text=True,
                                      capture_output=True, timeout=120)
            require(rejected.returncode == 1 and rejected.stderr.strip() == diagnostic,
                    f"{name} control escaped expected independent diagnostic")
            print(f"PASS {name} negative control")
        report = call(str(exe), str(args.elements), str(args.distance), str(args.seed), str(args.repetitions))
        samples = check_report(report, args.elements, args.seed, args.repetitions, args.measure)
        print(f"host={platform.platform()} machine={platform.machine()} target={target}")
        print(f"compiler={call(cc, '--version').splitlines()[0]} flags={shlex.join(FLAGS)} no LTO")
        print(f"elements={args.elements} bytes={args.elements * 4} distance={args.distance} seed={args.seed} repetitions={args.repetitions}")
        print(report, end="")
        if args.measure:
            for name, values in samples.items():
                print(f"{name} median_ns={statistics.median(values)} range_ns={min(values)}..{max(values)}")
            print("Host monotonic intervals only; virtual/emulated host is not physical hardware evidence.")
        if args.evidence_dir:
            args.evidence_dir.mkdir(parents=True, exist_ok=False)
            for p in (normal_asm, hint_asm):
                shutil.copyfile(p, args.evidence_dir / p.name)
            for name, disasm in disassemblies.items():
                (args.evidence_dir / f"{name}.linked.txt").write_text(disasm)
            (args.evidence_dir / "report.txt").write_text(report)
        print("PASS independent exact sums, visit counts, contract probes and edited/partial inputs")
        print("Linked instruction evidence plus actual validated execution establishes the hint variant on a qualified target, not cache residency or speedup." if linked
              else "No actual instruction claim on this unqualified target.")


if __name__ == "__main__":
    main()
