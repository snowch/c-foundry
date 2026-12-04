"""Private restored-GCC pilot: reuse only verified translation-unit objects."""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import stat
import subprocess
import sys
import tempfile
import time

ENV = "FOUNDRY_RESTORED_OBJECT_DIR"
BASE_FLAGS = ["-std=c17", "-Wall", "-Wextra", "-Wpedantic", "-Werror", "-g", "-O1"]
# GNU make's command-variable propagation is not a GCC input. All other
# environment entries (including PATH, CPATH, locale and loader settings) are
# hashed without publishing their values. Only the actual gcc driver is eligible.
MAKE_METADATA = {"MAKEFLAGS", "MFLAGS", "MAKEOVERRIDES", "MAKELEVEL", "PROJECT", "CC"}
PATH_TOKEN = re.compile(r"^/[A-Za-z0-9_./+@-]+$")
VOLATILE = re.compile(rb"\b__(?:DATE|TIME|TIMESTAMP)__\b")


def sha(data):
    return hashlib.sha256(data).hexdigest()


def digest(value):
    return sha(json.dumps(value, sort_keys=True, separators=(",", ":")).encode())


def file_sha(path):
    with Path(path).open("rb") as handle:
        h = hashlib.sha256()
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            h.update(chunk)
        return h.hexdigest()


def run_capture(command):
    result = subprocess.run(command, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                            check=True, timeout=60)
    if result.stderr:
        raise ValueError("candidate compiler emitted diagnostics")
    return result.stdout


def executable(name):
    located = shutil.which(name)
    if not located:
        raise ValueError("compiler component not resolved")
    path = Path(located).resolve(strict=True)
    if not path.is_file():
        raise ValueError("compiler component not regular")
    with path.open("rb") as handle:
        if handle.read(4) != b"\x7fELF":
            raise ValueError("unsupported compiler wrapper or object model")
    return [str(path), file_sha(path)]


def compiler_identity():
    driver = executable("gcc")
    cc = "gcc"
    tools = [driver]
    for program in ("cc1", "as"):
        name = run_capture([cc, "-print-prog-name=" + program]).decode().strip()
        tools.append(executable(name))
    target = run_capture([cc, "-dumpmachine"]).decode().strip()
    if not re.fullmatch(r"[a-zA-Z0-9_.-]+", target):
        raise ValueError("unknown compiler target")
    identity = digest({"tools": tools, "target": target,
                       "version": sha(run_capture([cc, "--version"])),
                       "specs": sha(run_capture([cc, "-dumpspecs"])),
                       "search": sha(run_capture([cc, "-print-search-dirs"]))})
    environment = digest({k: v for k, v in os.environ.items() if k not in MAKE_METADATA})
    return cc, {"target": target, "toolchain_sha256": identity,
                "environment_sha256": environment}


def cache_directory(value):
    path = Path(value)
    if (path.parent != Path("/tmp") or
            not re.fullmatch(r"foundry-restored-objects-[0-9a-f]{32}", path.name) or
            path.resolve(strict=True) != path):
        raise ValueError("not a private restored-phase directory")
    info = path.lstat()
    if not stat.S_ISDIR(info.st_mode) or info.st_uid != os.getuid() or stat.S_IMODE(info.st_mode) != 0o700:
        raise ValueError("restored-phase directory ownership/mode")
    return path


def eligible(compiler, flags, reference, sanitize, project):
    if not sys.platform.startswith("linux") or compiler != ["gcc"] or reference or sanitize or not project.startswith("tinydb"):
        return False
    if flags[:len(BASE_FLAGS)] != BASE_FLAGS:
        return False
    includes = flags[len(BASE_FLAGS):]
    return (len(includes) in (2, 4) and
            all(includes[i] == "-I" and PATH_TOKEN.fullmatch(includes[i + 1])
                for i in range(0, len(includes), 2)))


def dependency_snapshot(names):
    records = []
    for name in names:
        path = Path(name)
        resolved = path.resolve(strict=True)
        if not resolved.is_file():
            raise ValueError("non-regular dependency")
        content = resolved.read_bytes()
        # Avoid a preprocessor/codegen time race, even with SOURCE_DATE_EPOCH.
        if VOLATILE.search(content):
            raise ValueError("time-dependent macro in dependency")
        records.append([name, str(resolved), sha(content)])
    return records


def candidate(cc, identity, flags, source, work):
    started = time.monotonic_ns()
    if not PATH_TOKEN.fullmatch(source):
        raise ValueError("unsupported source path")
    dep = work / "deps"
    preprocessed = run_capture([cc] + flags + ["-Wdate-time", "-E", "-MD", "-MF", str(dep),
                                              "-MT", "foundry-deps", source])
    # GCC's complete dependency list includes system headers. Refuse escaped or
    # otherwise ambiguous Make syntax instead of guessing how a path parses.
    text = dep.read_text().replace("\\\n", " ")
    prefix = "foundry-deps:"
    if not text.startswith(prefix):
        raise ValueError("dependency rule missing")
    names = text[len(prefix):].split()
    if (source not in names or len(names) != len(set(names)) or
            not all(PATH_TOKEN.fullmatch(name) for name in names)):
        raise ValueError("ambiguous dependencies")
    snapshot = dependency_snapshot(names)
    detail = {"source": source, "flags": flags, "cwd": str(Path.cwd().resolve()),
              **identity, "dependencies": snapshot, "preprocessed_sha256": sha(preprocessed)}
    return detail, {
        "key": digest(detail), "dependency_count": len(snapshot),
        "dependency_sha256": digest(snapshot), "preprocessed_sha256": detail["preprocessed_sha256"],
        **identity, "preprocess_ms": (time.monotonic_ns() - started) / 1_000_000,
    }


def cached_object(cache, key):
    obj, metadata = cache / (key + ".o"), cache / (key + ".json")
    try:
        if (obj.is_symlink() or metadata.is_symlink() or not obj.is_file() or not metadata.is_file()):
            return None
        record = json.loads(metadata.read_text())
        actual = file_sha(obj)
        if obj.stat().st_size and record == {"key": key, "sha256": actual}:
            return obj, actual
    except (OSError, ValueError):
        pass
    return None


def compile_project(command, binary, *, project, reference, sanitize, compiler, flags,
                    inputs, source_paths, evidence):
    """Only opt-in restored runs call this. Never reuse the linked test binary."""
    evidence.update(schema=1, mode="fallback", units=[], linked=False, link_ms=None, preprocess_attempts=0, identity_ms=None)
    try:
        if not eligible(compiler, flags, reference, sanitize, project):
            raise ValueError("unsupported invocation")
        cache = cache_directory(os.environ[ENV])
        evidence["scope"] = cache.name
        started = time.monotonic_ns()
        cc, identity = compiler_identity()
        evidence["identity_ms"] = (time.monotonic_ns()-started)/1_000_000
        with tempfile.TemporaryDirectory(prefix="probe-", dir=cache) as tmp:
            work = Path(tmp)
            candidates = []
            for source in source_paths:
                evidence["preprocess_attempts"] += 1
                candidates.append(candidate(cc, identity, flags, source, work))
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        # Original strict compiler still runs and reports its own diagnostics.
        # No partially selected or cached result is used on an ambiguous key.
        evidence["reason"] = type(error).__name__
        evidence["units"] = [{"input": name, "status": "fallback"} for name in inputs]
        started = time.monotonic_ns()
        result = subprocess.run(command, check=True)
        evidence.update(linked=True, fallback_compile_link_ms=(time.monotonic_ns()-started)/1_000_000)
        return result

    evidence["mode"] = "objects"
    with tempfile.TemporaryDirectory(prefix="link-", dir=cache) as tmp:
        work = Path(tmp)
        objects = []
        for index, (name, source, (detail, record)) in enumerate(zip(inputs, source_paths, candidates)):
            record.update(input=name, status="miss", compile_ms=0, admitted=False)
            evidence["units"].append(record)
            key = record["key"]
            existing = cached_object(cache, key)
            if existing:
                obj, actual = existing
                record.update(status="hit", admitted=True)
            else:
                # Compile original C, not preprocessed text. Replay actual
                # diagnostics and admit only a silent successful compilation.
                output = work / (str(index) + ".o")
                started = time.monotonic_ns()
                compiled = subprocess.run([cc] + flags + ["-c", source, "-o", str(output)],
                                          stdout=subprocess.PIPE, stderr=subprocess.PIPE)
                if compiled.stdout:
                    sys.stdout.buffer.write(compiled.stdout)
                    sys.stdout.buffer.flush()
                if compiled.stderr:
                    sys.stderr.buffer.write(compiled.stderr)
                    sys.stderr.buffer.flush()
                record["compile_ms"] = (time.monotonic_ns()-started)/1_000_000
                compiled.check_returncode()
                if dependency_snapshot([r[0] for r in detail["dependencies"]]) != detail["dependencies"]:
                    raise ValueError("dependency changed during compilation")
                actual = file_sha(output)
                if not output.stat().st_size:
                    raise ValueError("empty compiled object")
                obj = output
                if not compiled.stdout and not compiled.stderr:
                    obj = cache / (key + ".o")
                    metadata = work / (str(index) + ".json")
                    metadata.write_text(json.dumps({"key": key, "sha256": actual}))
                    os.replace(output, obj)
                    os.replace(metadata, cache / (key + ".json"))
                    record["admitted"] = True
            record["object_sha256"] = actual
            objects.append(str(obj))
        started = time.monotonic_ns()
        result = subprocess.run([cc] + flags + objects + ["-o", str(binary)], check=True)
        evidence.update(linked=True, link_ms=(time.monotonic_ns()-started)/1_000_000)
        return result
