#!/usr/bin/env python3
"""Check actual RV64 listings from the two C files exported by the browser test.
External prerequisite: native Clang with RISC-V backend; no sysroot required.
Optional independent check, not a requirement to run C Foundry or its normal CI.
"""
import argparse
import hashlib
from pathlib import Path
import re
import subprocess
import tempfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("export_dir", type=Path, help="RISCV_EXPORT_DIR from the browser test")
parser.add_argument("--compiler", default="clang")
args = parser.parse_args()
base = b"""unsigned long lesson(unsigned long a, unsigned long b) {
    unsigned long adjusted = b * 2;
    return a + adjusted + 3;
}
"""
expected = {"original": base, "edited": base.replace(b"b * 2", b"b * 3")}
flags = ["--target=riscv64-unknown-elf", "-march=rv64gc", "-mabi=lp64d",
         "-std=c17", "-ffreestanding", "-Wall", "-Wextra", "-Werror"]
print(subprocess.check_output([args.compiler, "--version"], text=True))
listings = {}
with tempfile.TemporaryDirectory(prefix="foundry-riscv-listing-") as folder:
    work = Path(folder)
    for name, source in expected.items():
        file = args.export_dir / (name + ".c")
        assert file.read_bytes() == source, f"{name} must be the exact exported file"
        print(name, hashlib.sha256(source).hexdigest())
        for opt in ["-O0", "-O2"]:
            asm, obj = work / (name + opt + ".s"), work / (name + opt + ".o")
            command = [args.compiler, *flags, opt]
            print("Listing:", " ".join(command + ["-S", str(file), "-o", str(asm)]))
            subprocess.run(command + ["-S", str(file), "-o", str(asm)], check=True)
            subprocess.run(command + ["-c", str(file), "-o", str(obj)], check=True)
            elf = obj.read_bytes()
            assert elf[:6] == b"\x7fELF\x02\x01", "must be little-endian ELF64"
            assert int.from_bytes(elf[18:20], "little") == 243, "ELF e_machine must be RISC-V"
            assert int.from_bytes(elf[48:52], "little") & 6 == 4, "ELF float ABI must be double"
            text = asm.read_text()
            # Only inspect the actual function body, not metadata/comments.
            body = text.split("lesson:", 1)[1].split(".Lfunc_end", 1)[0]
            ops = re.findall(r"^\s+([a-z][a-z0-9.]*)\s", body, re.M)
            assert "slli" in ops and "add" in ops and "addi" in ops and "ret" in ops
            if opt == "-O0":
                assert "sd" in ops and "ld" in ops, "unoptimized function must access stack"
            else:
                assert "sd" not in ops and "ld" not in ops
            listings[name, opt] = ops
            print(body)
    assert listings["original", "-O2"] != listings["edited", "-O2"]
    assert listings["edited", "-O2"].count("add") > listings["original", "-O2"].count("add")
    assert len(listings["original", "-O0"]) > len(listings["original", "-O2"])
    invalid = work / "invalid.c"
    invalid.write_bytes(expected["edited"].replace(b"adjusted + 3;", b"adjusted + 3"))
    bad_listing = work / "invalid.s"
    bad = subprocess.run([args.compiler, *flags, "-O2", "-S", str(invalid), "-o", str(bad_listing)],
                         capture_output=True, text=True)
    assert bad.returncode != 0 and not bad_listing.exists() and "error:" in bad.stderr
    print("Negative control:", bad.stderr)
assert all((args.export_dir / (name + ".c")).read_bytes() == source for name, source in expected.items())
print("PASS actual exported C, RV64GC LP64D assembly and object target, distinct optimization and changed expression, invalid source rejected; exports unchanged")
