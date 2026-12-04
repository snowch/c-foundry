#!/usr/bin/env python3
"""Actual compiler/diagnostic and fresh-execution tests for the private pilot."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import uuid

from project_object_reuse import BASE_FLAGS, ENV, candidate, compiler_identity
from project_profile import execute_project


def private_cache():
    path = Path("/tmp/foundry-restored-objects-" + uuid.uuid4().hex)
    path.mkdir(mode=0o700)
    return path


def verify(root, caches):
    source, caller = root / "unit.c", root / "caller.c"
    header, system = root / "macro.h", root / "system"
    system.mkdir()
    fixture = system / "fixture.h"
    marker, runtime, profile = root / "ran", root / "runtime", root / "profile.jsonl"
    binary = root / "test"
    # C_INCLUDE_PATH is an actual GCC system-header search path.
    os.environ["C_INCLUDE_PATH"] = str(system)
    os.environ["FOUNDRY_PROJECT_PROFILE_FILE"] = str(profile)
    cache = private_cache()
    caches.append(cache)
    os.environ[ENV] = str(cache)
    flags = BASE_FLAGS + ["-I", str(root)]
    inputs = ["unit.c", "caller.c"]
    paths = [str(source), str(caller)]
    source.write_text('#include "macro.h"\nint f(void){return VALUE;}\n')
    header.write_text('#include <fixture.h>\n#define VALUE SYSTEM_VALUE\n')
    fixture.write_text("#define SYSTEM_VALUE 3\n")
    caller.write_text('#include <stdio.h>\nint f(void);\nint main(void){int n;FILE *in=fopen('+
        json.dumps(str(runtime))+',"r");if(!in)return 2;if(fscanf(in,"%d",&n)!=1){fclose(in);return 3;}fclose(in);'
        'FILE *out=fopen('+json.dumps(str(marker))+',"w");if(!out)return 4;fprintf(out,"%d\\n",f()+n);return fclose(out)!=0;}\n')

    def run(expect, statuses, *, chosen=flags, compiler="gcc", failure=False):
        if marker.exists():
            marker.unlink()
        command = [compiler] + chosen + paths + ["-o", str(binary)]
        try:
            result = execute_project(command, binary, project="tinydb-app", reference=False,
                compiler=[compiler], inputs=inputs, source_paths=paths, flags=chosen,
                sanitize=False, root=root, project_folder=root)
            assert not failure and result.returncode == 0
            assert marker.read_text() == str(expect) + "\n"
        except subprocess.CalledProcessError:
            assert failure and not marker.exists(), "failed compile ran stale test"
        record = json.loads(profile.read_text().splitlines()[-1])
        reuse = record["object_reuse"]
        assert [u["status"] for u in reuse["units"]] == statuses, reuse
        assert reuse["linked"] is not failure
        assert (record["test_exit"] == 0) is (not failure)
        if failure:
            assert record["test_exit"] is None and record["compile_exit"] != 0
            for unit in reuse["units"]:
                if unit.get("key") and not unit.get("admitted"):
                    assert not (Path(os.environ[ENV])/(unit["key"]+".o")).exists(), "failed object admitted"
        return reuse

    runtime.write_text("10")
    first = run(13, ["miss", "miss"])
    runtime.write_text("20")
    repeat = run(23, ["hit", "hit"])
    assert [u["key"] for u in first["units"]] == [u["key"] for u in repeat["units"]]
    # Dependency bytes, not mtime/size/preprocessed tokens alone, determine equality.
    old = fixture.stat()
    fixture.write_text("#define SYSTEM_VALUE 4\n")
    os.utime(fixture, ns=(old.st_atime_ns, old.st_mtime_ns))
    assert fixture.stat().st_size == old.st_size
    run(24, ["miss", "hit"])
    header.write_text(header.read_text()+"/* transitive project header edit */\n")
    run(24, ["miss", "hit"])
    source.write_text(source.read_text()+"/* source bytes changed */\n")
    record = run(24, ["miss", "hit"])
    corrupt = cache / (record["units"][0]["key"] + ".o")
    corrupt.write_bytes(b"not a compiled object")
    run(24, ["miss", "hit"])
    extra = root / "empty"
    extra.mkdir()
    run(24, ["miss", "miss"], chosen=flags+["-I", str(extra)])
    run(24, ["fallback", "fallback"], chosen=[*flags, "-O2"])
    # The actual compiler's environment affects search; cannot reuse a prior key.
    os.environ["C_INCLUDE_PATH"] = str(system)+":"+str(extra)
    run(24, ["miss", "miss"])

    # Missing dependency must not execute a cached or prior linked test.
    saved = fixture.read_text()
    fixture.unlink()
    run(None, ["fallback", "fallback"], failure=True)
    fixture.write_text(saved)

    # Coherent token-only preprocessing is insufficient for warning provenance.
    source.write_text('#include "macro.h"\nint f(void){int x=2;if(x) DO(x) NEXT(x);return x;}\n')
    good = "#define DO(x) x++;\n#define NEXT(x) x++\n"
    bad = "#define DO(x) x++; x++\n#define NEXT(x)\n"
    width = max(len(good), len(bad)) + 1
    good, bad = good.ljust(width-1)+"\n", bad.ljust(width-1)+"\n"
    header.write_text(good)
    run(24, ["miss", "hit"])
    before = header.stat()
    header.write_text(bad)
    os.utime(header, ns=(before.st_atime_ns, before.st_mtime_ns))
    # Failure can occur on the first miss; no linked binary/test is used.
    run(None, ["miss"], failure=True)
    run(None, ["miss"], failure=True)
    header.write_text(good)
    run(24, ["hit", "hit"])

    # Time-dependent inputs are deliberately never reused. The probe's
    # additional warning is not a change to the original compiler invocation.
    original_source = source.read_text()
    source.write_text('int f(void){return __TIME__[0] ? 4 : 0;}\n')
    run(24, ["fallback", "fallback"])
    source.write_text(original_source)

    # A different compiler identity must change the candidate key, even though
    # this bounded pilot will only use the actual resolved GCC identity.
    cc, identity = compiler_identity()
    with tempfile.TemporaryDirectory(dir=cache) as tmp:
        work = Path(tmp)
        _, original = candidate(cc, identity, flags, paths[0], work)
        _, changed = candidate(cc, {**identity, "toolchain_sha256": "a"*64}, flags, paths[0], work)
        assert original["key"] != changed["key"]
    if shutil.which("clang"):
        run(24, ["fallback", "fallback"], compiler="clang")
    else:
        print("Clang unavailable locally; hosted native/guest coverage remains required")
    fresh = private_cache()
    caches.append(fresh)
    os.environ[ENV] = str(fresh)
    run(24, ["miss", "miss"])
    assert not any(root.rglob("*.o")), "private cache leaked into learner fixture"
    print("PASS restored object pilot: exact hits, independent fresh runtime, source/transitive/system changes, flags/environment/toolchain, corrupt object, missing dependency, strict same-token warning rejection, fresh scope")


def main():
    original = os.environ.copy()
    caches = []
    try:
        with tempfile.TemporaryDirectory(prefix="foundry-reuse-fixture-") as temp:
            verify(Path(temp), caches)
    finally:
        os.environ.clear()
        os.environ.update(original)
        for cache in caches:
            shutil.rmtree(cache)


if __name__ == "__main__":
    main()
