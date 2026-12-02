"""Conservative disposable GCC object reuse for the TinyDB CI journey only."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import time

BASE_FLAGS = ["-std=c17", "-Wall", "-Wextra", "-Wpedantic", "-Werror", "-g", "-O1"]
CACHE_ENV = "FOUNDRY_PROJECT_OBJECT_DIR"
# A measured small-guest pair showed identity costs dominate early projects.
# Limit the first package to later, same-include-order module-heavy builds.
CACHE_PROJECTS = {"tinydb-pager", "tinydb-index", "tinydb-recovery", "tinydb-app"}


def milliseconds(started):
    return (time.monotonic_ns() - started) / 1_000_000


def digest(path):
    h = hashlib.sha256()
    with Path(path).open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            h.update(block)
    return h.hexdigest()


def identity(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def executable(name):
    path = shutil.which(name)
    if not path:
        raise ValueError("Compiler tool not resolved")
    return Path(path).resolve(strict=True)


def effective_environment():
    # The variables below are orchestration only, not GCC inputs. Explicitly
    # remove them from *every* opted-in tool invocation and the fingerprint.
    ignored = {"MAKEFLAGS", "MFLAGS", "MAKEOVERRIDES", "MAKELEVEL", "MAKE_TERMOUT",
               "MAKE_TERMERR", "PROJECT", "REFERENCE", "SANITIZE", "CC", "_", CACHE_ENV, "FOUNDRY_PROJECT_PROFILE_FILE"}
    return {name: value for name, value in os.environ.items() if name not in ignored}


def output(argv, env):
    return subprocess.check_output(argv, env=env, text=True, stderr=subprocess.STDOUT).strip()


def toolchain(compiler, env):
    # A single known GCC driver only. Hash the actual driver and the compiler
    # and assembler backends, including dynamically loaded dependencies.
    driver = executable(compiler[0])
    version = output([str(driver), "--version"], env)
    if "gcc" not in version.lower() or "clang" in version.lower():
        raise ValueError("Not the supported GCC driver")
    programs = {driver}
    for name in ("cc1", "as", "collect2", "ld"):
        resolved = output([str(driver), "-print-prog-name=" + name], env)
        programs.add(executable(resolved))
    # ldd is only run on the explicitly resolved trusted toolchain binaries.
    # Any unusual/unresolved dependency means no cache; link is always fresh.
    files = set(programs)
    for program in programs:
        info = output(["ldd", str(program)], env)
        for line in info.splitlines():
            fields = line.strip().split()
            if "not found" in line:
                raise ValueError("Unresolved toolchain library")
            if "=>" in fields:
                library = fields[fields.index("=>") + 1]
            elif fields and fields[0].startswith("/"):
                library = fields[0]
            elif not fields or fields[0].startswith(("linux-vdso", "linux-gate")):
                continue
            else:
                raise ValueError("Unknown toolchain dependency")
            files.add(Path(library).resolve(strict=True))
    return {"driver": str(driver), "version": version, "target": output([str(driver), "-dumpmachine"], env),
            "files": {str(path): digest(path) for path in sorted(files)}}


def supported(compiler, flags, sanitize):
    if sanitize or len(compiler) != 1 or Path(compiler[0]).name != "gcc":
        return False
    if flags[:len(BASE_FLAGS)] != BASE_FLAGS:
        return False
    includes = flags[len(BASE_FLAGS):]
    return len(includes) in (2, 4) and all(includes[i] == "-I" and Path(includes[i + 1]).is_absolute()
                                          for i in range(0, len(includes), 2))


def cache_path(destination):
    path = Path(destination)
    # Restrict to a private disposable /tmp directory, never course storage.
    if not path.is_absolute() or not path.name.startswith("foundry-object-") or path.parent.resolve() != Path("/tmp").resolve():
        raise ValueError("Object cache must be a private /tmp/foundry-object-* directory")
    path.mkdir(mode=0o700, exist_ok=True)
    if path.is_symlink() or not path.is_dir() or path.stat().st_uid != os.getuid() or path.stat().st_mode & 0o077:
        raise ValueError("Object cache is not private")
    return path


def choose_object(cache, fingerprint, source, flags, compiler, variant, scratch, count, env):
    # A fresh preprocessor invocation resolves the *current* include-search
    # namespace (including new shadowing headers, system headers and textually
    # included C). Compile the exact bytes hashed, not a second source read.
    preprocessed = scratch / (str(count["units"]) + ".i")
    started = time.monotonic_ns()
    subprocess.run(compiler + flags + ["-E", source, "-o", str(preprocessed)], check=True, env=env)
    key = identity([fingerprint, variant, source, flags, digest(source), digest(preprocessed)])
    count["preprocess_ms"] += milliseconds(started)
    obj = cache / (key + ".o")
    meta = cache / (key + ".json")
    try:
        if obj.is_symlink() or meta.is_symlink() or not obj.is_file() or not meta.is_file():
            raise ValueError("Missing or nonregular cache entry")
        expected = json.loads(meta.read_text())
        selected = scratch / (str(count["units"]) + ".o")
        shutil.copyfile(obj, selected)
        if expected == {"key": key, "sha256": digest(selected)}:
            count["hits"] += 1
            return selected
        count["invalid"] += 1
    except (OSError, ValueError, TypeError):
        if obj.exists() or meta.exists():
            count["invalid"] += 1
    count["misses"] += 1
    candidate = scratch / (key + ".o")
    started = time.monotonic_ns()
    # Include flags already took effect in the real preprocessing stage.
    # Keep every effective code-generation flag; line markers retain original
    # source paths and expanded time/path macros in the hashed input.
    subprocess.run(compiler + BASE_FLAGS + ["-x", "cpp-output", "-c", str(preprocessed), "-o", str(candidate)], check=True, env=env)
    count["compile_ms"] += milliseconds(started)
    count["compiled"] += 1
    metadata = scratch / (key + ".json")
    metadata.write_text(json.dumps({"key": key, "sha256": digest(candidate)}))
    published = scratch / (key + ".publish")
    shutil.copyfile(candidate, published)
    os.replace(published, obj)
    os.replace(metadata, meta)
    return candidate


def build_objects(command, binary, compiler, flags, source_paths, variant, sanitize, destination, count):
    """Return None to use the unchanged monolithic subprocess path."""
    if not supported(compiler, flags, sanitize):
        count["bypass"] = "unsupported compiler/flags/sanitizer"
        return None
    started = time.monotonic_ns()
    try:
        cache = cache_path(destination)
        env = effective_environment()
        tools = toolchain(compiler, env)
        fingerprint = identity([tools, compiler, os.getcwd(), env])
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        count["bypass"] = "identity unavailable: " + type(error).__name__
        count["identity_ms"] += milliseconds(started)
        return None
    count["identity_ms"] += milliseconds(started)
    count["mode"] = "gcc-object"
    count["toolchain_sha256"] = identity(tools)
    count["target"] = tools["target"]
    with tempfile.TemporaryDirectory(prefix="build-", dir=cache) as work:
        scratch = Path(work)
        objects = []
        # Always compile the independent test caller afresh; only actual
        # learner/reference module objects are eligible for reuse.
        for source in source_paths[:-1]:
            count["units"] += 1
            objects.append(choose_object(cache, fingerprint, source, flags, compiler, variant, scratch, count, env))
        started = time.monotonic_ns()
        caller = scratch / "caller.o"
        subprocess.run(compiler + flags + ["-c", source_paths[-1], "-o", str(caller)], check=True, env=env)
        count["compile_ms"] += milliseconds(started)
        count["compiled"] += 1
        objects.append(caller)
        started = time.monotonic_ns()
        # A fresh complete ordered link, not a cached executable/result.
        result = subprocess.run(compiler + BASE_FLAGS + [str(obj) for obj in objects] + ["-o", str(binary)], check=True, env=env)
        count["link_ms"] += milliseconds(started)
        count["links"] += 1
        return result


def counters():
    return {"mode": "uncached", "units": 0, "hits": 0, "misses": 0, "invalid": 0,
            "compiled": 0, "links": 0, "identity_ms": 0, "preprocess_ms": 0,
            "compile_ms": 0, "link_ms": 0}
