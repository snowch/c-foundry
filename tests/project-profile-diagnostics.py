"""Real GCC warning-as-error acceptance in the unchanged profiled project runner."""
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile

sys.path.insert(0, str(Path.cwd() / "tools"))
from project_profile import execute_project

FLAGS = ["-std=c17", "-Wall", "-Wextra", "-Wpedantic", "-Werror", "-g", "-O1"]

# These header variants have the same expanded C tokens but different
# diagnostic provenance: the second macro expands to two statements.
GOOD = "#define DO(x) x++;\n#define NEXT(x) x++\n"
BAD = "#define DO(x) x++; x++\n#define NEXT(x)\n"
WIDTH = max(len(GOOD), len(BAD)) + 1
GOOD = GOOD.ljust(WIDTH - 1) + "\n"
BAD = BAD.ljust(WIDTH - 1) + "\n"
MACRO_SOURCE = '#include "macro.h"\nint f(int x){ if(x) DO(x) NEXT(x); return x; }\n'
PLAIN_SOURCE = 'int f(int x){ if(x) x++; x++; return x; }\n'


def check(root, sequence):
    source, header, caller, binary = (root / name for name in ("unit.c", "macro.h", "caller.c", "test"))
    marker, profile = (root / name for name in ("ran", "profile.jsonl"))
    cache = tempfile.TemporaryDirectory(prefix="foundry-object-diagnostics-")
    retired_cache = Path(cache.name)
    caller.write_text(
        '#include <stdio.h>\nint f(int);\n'
        'int main(void){FILE *out=fopen(' + json.dumps(str(marker)) +
        ',"w"); if(!out)return 2; fprintf(out,"%d %d\\n",f(0),f(2)); return fclose(out)!=0;}\n'
    )
    inputs = [str(source), str(caller)]
    flags = FLAGS + ["-I", str(root)]
    command = ["gcc"] + flags + inputs + ["-o", str(binary)]
    canonical = re.sub(rb"\s+", b"", PLAIN_SOURCE.encode())
    original_env = os.environ.copy()
    try:
        for index, (text, definition, expected) in enumerate(sequence):
            source.write_text(text)
            before = header.stat() if header.exists() else None
            header.write_text(definition)
            if before:
                os.utime(header, ns=(before.st_atime_ns, before.st_mtime_ns))
                assert header.stat().st_size == before.st_size
                assert header.stat().st_mtime_ns == before.st_mtime_ns
            actual = subprocess.check_output(["gcc"] + flags + ["-E", "-P", str(source)])
            assert re.sub(rb"\s+", b"", actual) == canonical, actual
            # Independent oracle: direct monolithic original-source GCC.
            direct = subprocess.run(command, capture_output=True)
            assert (direct.returncode == 0) == expected, direct.stderr
            if expected:
                subprocess.run([binary], check=True)
                assert marker.read_text() == "1 4\n"
                marker.unlink()
            else:
                assert b"multistatement-macros" in direct.stderr
                assert not marker.exists()
            # Same original project path, opt in to profiling; formerly
            # proposed cache env is deliberately irrelevant and must stay so.
            os.environ["FOUNDRY_PROJECT_PROFILE_FILE"] = str(profile)
            os.environ["FOUNDRY_PROJECT_OBJECT_DIR"] = str(retired_cache)
            try:
                result = execute_project(command, binary, project="tinydb-app",
                    reference=False, compiler=["gcc"], inputs=["unit.c", "caller.c"],
                    source_paths=inputs, flags=flags, sanitize=False,
                    root=root, project_folder=root)
                assert expected and result.returncode == 0
                assert marker.read_text() == "1 4\n"
                marker.unlink()
            except subprocess.CalledProcessError as error:
                assert not expected and error.returncode == direct.returncode
                assert not marker.exists(), "Rejected compile executed an old binary"
            records = [json.loads(line) for line in profile.read_text().splitlines()]
            assert len(records) == index + 1
            record = records[-1]
            assert record["compile_exit"] == direct.returncode
            assert record["test_exit"] == (0 if expected else None)
            assert (record["test_run_ms"] is not None) == expected
            assert "object_cache" not in record and not any(retired_cache.iterdir())
    finally:
        os.environ.clear()
        os.environ.update(original_env)
        cache.cleanup()


with tempfile.TemporaryDirectory(prefix="foundry-diagnostics-") as temp:
    root = Path(temp)
    cold, repeated = root / "cold", root / "repeated"
    cold.mkdir()
    repeated.mkdir()
    check(cold, [(MACRO_SOURCE, BAD, False)])
    check(repeated, [(PLAIN_SOURCE, GOOD, True), (MACRO_SOURCE, GOOD, True),
                     (MACRO_SOURCE, BAD, False), (MACRO_SOURCE, BAD, False),
                     (MACRO_SOURCE, GOOD, True)])
print("PASS original-source GCC diagnostics: cold rejection, same-token nonmacro, header-only same-size/same-mtime rejection, repeated rejection, restored acceptance; no rejected test execution or object publication")

# The original-source checks above remain uncached; the explicit restored-only
# pilot has its own independent compiler and failure controls.
subprocess.run([sys.executable, "tools/check_project_object_reuse.py"], check=True)
