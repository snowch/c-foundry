"""Separate optional current F5 learner reuse qualification; private receipts and first-current-key shadow, no outcome cache."""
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

"""Candidate private current-guest compiler admission receipts, not test outcomes.

The exact CI-only disposable guest is trusted (no external writers or untrusted
learner programs). Object + cache sidecar alone is never sufficient; require
a separate earlier actual compiler/link profile record. No test_exit read.
"""
import os,json,hashlib,re,stat
from pathlib import Path
def receipt_digest(value):
    return hashlib.sha256(json.dumps(value,sort_keys=True,separators=(",",":")).encode()).hexdigest()
def validated_identity(role,name,input_sha,flags,unit,cwd):
    return {"role":role,"input":name,"input_sha256":input_sha,"flags":flags,"cwd":cwd,
            **{k:unit[k] for k in ("target","toolchain_sha256","dependency_count","dependency_sha256","preprocessed_sha256")}}
def admitted_receipt(scope,role,name,input_sha,flags,unit,object_sha,cwd):
    return {**validated_identity(role,name,input_sha,flags,unit,cwd),
            "scope":scope,"key":unit["key"],"environment_sha256":unit["environment_sha256"],"object_sha256":object_sha,
            "guest_sha256":unit["guest_sha256"],"guest_lock_sha256":unit["guest_lock_sha256"],
            "site_sha256":unit["site_sha256"],"toolchain_runtime_sha256":unit["toolchain_runtime_sha256"]}
def read_admitted_profile(path,scope,cwd):
    path=Path(path)
    if path.parent!=Path("/tmp") or not re.fullmatch(r"foundry-project-profile-[0-9a-f]{32}\.jsonl",path.name) or path.resolve(strict=True)!=path:
        raise ValueError("not a fresh private independent compiler profile")
    # Open without following a symlink and bind the actual private inode.
    fd=os.open(path,os.O_RDONLY|os.O_NOFOLLOW)
    try:
        s=os.fstat(fd)
        if not stat.S_ISREG(s.st_mode) or stat.S_IMODE(s.st_mode)!=0o600 or s.st_uid!=os.getuid() or s.st_nlink!=1:
            raise ValueError("independent compiler profile ownership/mode")
        with os.fdopen(fd,"rb",closefd=False) as stream:raw=stream.read(8*1024*1024+1)
    finally:os.close(fd)
    if len(raw)>8*1024*1024 or (raw and not raw.endswith(b"\n")):
        raise ValueError("incomplete independent compiler profile")
    admitted={};shadowed=set()
    for line in raw.splitlines():
        record=json.loads(line)
        p=record["learner_object_trial"]
        if record["schema"]!=1 or record["compile_exit"]!=0 or p["linked"] is not True or p["scope"]!=scope or p["trial_only"] is not True or p["role"] not in {"starter","edited"}:
            raise ValueError("wrong earlier compiler admission profile identity")
        # Explicitly do not read test_exit, any output or any prior test result.
        if p["mode"]=="fallback":continue
        if p["mode"]!="objects" or record["compiler"]!=["gcc"] or record["reference"] or record["sanitize"]:
            raise ValueError("wrong earlier compiler admission role")
        if [u["input"] for u in p["units"]]!=record["inputs"]:
            raise ValueError("wrong earlier compiler admission input order")
        for u in p["units"]:
            key=u["key"];role=p["role"];name=u["input"]
            receipt=admitted_receipt(scope,role,name,record["input_sha256"][name],record["flags"],u,u["object_sha256"],cwd)
            if u["status"]=="miss":
                if u["admitted"] is True:
                    proof=receipt_digest(validated_identity(role,name,record["input_sha256"][name],record["flags"],u,cwd))
                    if proof not in APPROVED:raise ValueError("earlier admitted miss outside prior verified input scope")
                    if u["admission_identity_sha256"]!=receipt_digest(receipt):
                        raise ValueError("wrong earlier independently recorded admission digest")
                    if key in admitted and admitted[key]!=receipt:
                        raise ValueError("earlier same-key compiler receipt changed")
                    admitted[key]=receipt
                elif u["admitted"] is False:admitted.pop(key,None);shadowed.discard(key)
                else:raise ValueError("invalid admission status")
            elif u["status"] in {"hit","shadow"}:
                if u["admitted"] is not True or admitted.get(key)!=receipt or u["admission_identity_sha256"]!=receipt_digest(receipt):
                    raise ValueError("earlier hit without independent same-role compiler admission")
                proof=receipt_digest(validated_identity(role,name,record["input_sha256"][name],record["flags"],u,cwd))
                if u["validated_identity_sha256"]!=proof or proof not in APPROVED:
                    raise ValueError("earlier hit outside prior verified input scope")
                if u["status"]=="shadow":
                    if key in shadowed or u["fresh_shadow_sha256"]!=u["object_sha256"]:
                        raise ValueError("wrong current-key shadow receipt")
                    shadowed.add(key)
                elif key not in shadowed or "fresh_shadow_sha256" in u:
                    raise ValueError("reuse before current fresh shadow")
            else:raise ValueError("unknown compiler receipt status")
    return admitted,shadowed

APPROVED = frozenset(['12d6aede36bdfb5746a95a31b4ddbfed46c6e461052861ba96451f1693e26391', '17ed8109ebf3e7dbd1c11a37e97d39534ba6d5f354f1f125173a2ae424ab6f03', '19e395493495e57f1b867041bf23269450dad51bfe0829473dc22ba5c2f6850d', '2abedbe2865c404d7280748067bad601f568c22455204fdcf3eeb8d6953efb1e', '2d3a0c051ab054b832fd43192701107051fed3717ad56d7389f9bcb21b35c299', '31454e5bfd6d8a18dabf8cd03dcb07be95827073fd9467de5e62dcb307ca7b22', '38351e6191e2ac24dac911c04b187edfb7b5a0c6c6e3c9964d636a758689e626', '3ff3bca42d33d7264e23c2b69e1da900df4233305e7be021737f7e03c0af2d3f', '4054a256daa153964680850fe66c377c4a9326c56c32a75d19d8fbb46e87bf67', '457d9543d8c2d1b75355bb4d08f675a6d536c808335cd2a4910d0a1422ae1e5d', '49299df5e0a9c5a099cffae0bf491abcea5d91d09e91c23777acf8cb741d1023', '55664a39dfd3b735de422c0dc2345daffabb178574e4a0239956b2025fa0ede6', '5cd20166402340aa7c89267ab33b61c0217337ae95a7aa36edacccdc31515f6e', '62202e2766b173f8152076a566b27f95baa304bd206bb3d5914e3bfaf298720f', '62721382986d12103b850b207e947cfa27113be8f3df1ffc7f0e3e3183018f1a', '6385ca6de9bd0b57638867f786068c59d4e318551c321f7d96f45a1332f40e3c', '689423e34e0d870c2d19d1ff752faed7e549c9c720b4a3b16b2cbb73fad71c97', '6fa26ef976c2c44bb788e6bad3a5d827e0100250a439fae0f85a6166aa8f7afe', '7383ecd7f1f07811c0e17447bff72905bfd0d65ced63c1aaa1e20c6c0b4609cf', '75be84fe35df472bdb4e1d2eb8b7a0f831dbb8cbe14567f37653c1764f2ce7f2', '7baa206e1b67436acf93a539da15833cc768df18912400e45175ab499126479c', '813b16a55eb8f7a00c7c1fdc2a4bd4b4b4c693a7984ba5724c24b7746f75faea', '81b1d91da295bfb555fd8ab190f9e8687da269c6d28fc7a95ce8238b0e941c75', '846117e26f6367b5f9975b6a747e7e1e659cd193602dc339a6740f994c2ae3ce', '909a51fc00b19e7772861eb18708291a0c0af24f72f80bd093401fb0a627451e', '90eb9e98b6e3290ff0d7c9aca2e10b6786d8a09f8421a73c2a995c8ba711a076', '9a62a91faa375a17b6ce25025dc20dcc0a7b9b1361fafd470f4e6d2e670b68fe', '9bb076edba7f8659cdfa3c052ceb1b7be817169c1320130b5d3c10cb9f8008ef', 'a67ae99b2c8e64bf829d25e414225381ca4d580ce950753810a2fc63619a8ab3', 'a699b6d1081b6dab5ee9e5d85e9c36eb936c31e42b8f42bc71a556e3d182d8eb', 'b949946182eeadaa9ea5c0982e7917ec1caa5b6da55d3ff8fd80a0488ee48463', 'b94f640ebd2a69ab9c9f147588505342f01a0e311836879b3fc88412bd409b7c', 'bc9d909b54b08cc406b623633228eede551d35eef789fe827dff9e2fc5c87b1c', 'c0266971604ce5af3750efb934e7828c1e736b81a4bb817f7c8c786efaff8c60', 'c6a9cc0df767d33918c79de3e281cab59bcd985e15f9d651e50835ab071e3dec', 'd083ec76b2b37a5fe998c3962b7eae6c31a3c88074f946a6795a9e808147f88b', 'd5a6fdd113c5ec89abdbf14390328fd0427975fba42877909907e5d32d1bc2f3', 'd5a8e077458fc90adee4722a3c107eb1f883c09d84b1f06cc5a88821ce6c957d', 'd6463c2b966ffa710b95e1e5140ae535e1618b66b284619c4a8e7869ac4b650d', 'e6b59bce6b5bd2d3a3de7045553870354a5b81790c76f43d8e589d9ff9889211', 'e9b38300605bc3f995c2e41b4af15bb1818a80d0511f1105bf157ddb45545f39', 'eaa6105f31d491470ba10c9729f0dc954264ce669926352c14dd92aa55ecd531', 'f87051efe1fd0cb9294338d1d4bfd44e9ee39e6049b35a47d7fd79366d0e27b1'])
ENV = "FOUNDRY_LEARNER_OBJECT_TRIAL_DIR"
ROLE = "FOUNDRY_LEARNER_OBJECT_TRIAL_ROLE"
ALLOWED = {"tinydb", *("tinydb-"+name for name in "query persistence pager index planner recovery app column analytics operators transaction versions journal".split())}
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


GUEST_LOCK = "ebfaad8e21e05c33cd79469a5f0dbd80ca70ca8865be8b25b7790933a4cfbc4e"
def current_guest_identity():
    lock=os.environ.get("FOUNDRY_LEARNER_GUEST_LOCK")
    site=os.environ.get("FOUNDRY_LEARNER_SITE")
    if lock!=GUEST_LOCK or not re.fullmatch(r"[a-f0-9]{64}",site or ""):
        raise ValueError("unknown current locked guest/site identity")
    paths=["/etc/os-release","/proc/version"]
    guest=digest({"lock":lock,"site":site,"uname":list(os.uname()),
                  "guest_inputs":[[name,file_sha(name)] for name in paths]})
    return {"guest_sha256":guest,"guest_lock_sha256":lock,"site_sha256":site}

def toolchain_runtime_identity(tools):
    # Only the already verified trusted actual compiler components are queried.
    # Refuse ambiguous/unsupported loader reports, do not infer missing libs.
    name=shutil.which("ldd")
    if not name:raise ValueError("missing dynamic loader identity")
    ldd=Path(name).resolve(strict=True)
    if not ldd.is_file():raise ValueError("invalid loader identity")
    records=[]
    for tool,_ in tools:
        lines=run_capture([name,tool]).decode().splitlines()
        deps=[]
        for line in lines:
            line=line.strip()
            if not line:continue
            if re.fullmatch(r"linux-(?:gate|vdso)\.so\.1\s+\(0x[0-9a-fA-F]+\)",line):
                continue  # kernel-provided virtual object; guest identity above
            match=re.fullmatch(r"(?:(?:[A-Za-z0-9_+.-]+)\s+=>\s+)?(/[A-Za-z0-9_./+@-]+) \(0x[0-9a-fA-F]+\)",line)
            if not match:raise ValueError("ambiguous dynamic loader output")
            path=Path(match[1]).resolve(strict=True)
            if not path.is_file():raise ValueError("missing dynamic compiler dependency")
            deps.append([match[1],str(path),file_sha(path)])
        if not deps:raise ValueError("no verifiable dynamic compiler dependency")
        records.append([tool,deps])
    return digest({"loader":[str(ldd),file_sha(ldd)],"dependencies":records})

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
                "environment_sha256": environment, "toolchain_runtime_sha256": toolchain_runtime_identity(tools),
                **current_guest_identity()}


def cache_directory(value):
    path = Path(value)
    if (path.parent != Path("/tmp") or
            not re.fullmatch(r"foundry-learner-trial-[0-9a-f]{32}", path.name) or
            path.resolve(strict=True) != path):
        raise ValueError("not a private learner-proof-phase directory")
    info = path.lstat()
    if not stat.S_ISDIR(info.st_mode) or info.st_uid != os.getuid() or stat.S_IMODE(info.st_mode) != 0o700:
        raise ValueError("learner-proof-phase directory ownership/mode")
    return path


def eligible(compiler, flags, reference, sanitize, project):
    if not sys.platform.startswith("linux") or compiler != ["gcc"] or reference or sanitize or project not in ALLOWED or os.environ.get(ROLE) not in {"starter","edited"}:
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
    """Explicit scratch experiment only; never reuse any linked test or test outcome."""
    evidence.update(schema=1, mode="fallback", units=[], linked=False, link_ms=None, preprocess_attempts=0, identity_ms=None)
    try:
        cache = cache_directory(os.environ[ENV])
        evidence["scope"] = cache.name
        evidence["role"] = os.environ.get(ROLE)
        evidence["trial_only"] = True
        if not eligible(compiler, flags, reference, sanitize, project):
            raise ValueError("unsupported invocation")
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

    # Read ONLY current private earlier compiler/link admission evidence. The
    # profile file is independently written by the actual project runner.
    started = time.monotonic_ns()
    current_cwd = str(Path.cwd().resolve())
    if current_cwd != "/root/work/c-foundry":
        raise ValueError("wrong exact actual guest compiler cwd")
    admitted,shadowed = read_admitted_profile(os.environ["FOUNDRY_PROJECT_PROFILE_FILE"], cache.name, current_cwd)
    evidence["receipt_read_ms"] = (time.monotonic_ns()-started)/1_000_000
    evidence["mode"] = "objects"
    with tempfile.TemporaryDirectory(prefix="link-", dir=cache) as tmp:
        work = Path(tmp)
        objects = []
        for index, (name, source, (detail, record)) in enumerate(zip(inputs, source_paths, candidates)):
            record.update(input=name, status="miss", compile_ms=0, admitted=False)
            evidence["units"].append(record)
            key = record["key"]
            source_digest = file_sha(source)
            proof_identity = receipt_digest(validated_identity(evidence["role"], name, source_digest, flags, record, current_cwd))
            prior = admitted.get(key)
            existing = cached_object(cache, key)
            if existing:
                obj, actual = existing
                current = admitted_receipt(cache.name, evidence["role"], name, source_digest, flags, record, actual, current_cwd)
                # A coherent corrupt object plus matching sidecar is NOT a
                # valid hit unless independently recorded in an earlier
                # actual current-run silent admission. Fail closed.
                if prior != current:
                    raise ValueError("private object/sidecar disagrees with independent current compiler admission")
                if proof_identity not in APPROVED:
                    # Not actually shadow-proven for this exact input/compiler
                    # identity in the prior validation run: compile original C.
                    existing = None
                    record["unproved_prior_identity"] = True
            if existing:
                status="hit"
                if key not in shadowed:
                    shadow=work / (str(index)+".shadow.o")
                    started=time.monotonic_ns()
                    compiled=subprocess.run([cc]+flags+["-c",source,"-o",str(shadow)],stdout=subprocess.PIPE,stderr=subprocess.PIPE)
                    if compiled.stdout or compiled.stderr:raise ValueError("current shadow compiler emitted diagnostics")
                    compiled.check_returncode()
                    record["compile_ms"]=(time.monotonic_ns()-started)/1_000_000
                    if dependency_snapshot([r[0] for r in detail["dependencies"]])!=detail["dependencies"] or file_sha(shadow)!=actual:
                        raise ValueError("current original-source shadow differs from admitted object")
                    record["fresh_shadow_sha256"]=file_sha(shadow)
                    status="shadow"
                record.update(status=status, admitted=True)
                record["admission_identity_sha256"] = receipt_digest(prior)
                record["validated_identity_sha256"] = proof_identity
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
                current = admitted_receipt(cache.name, evidence["role"], name, source_digest, flags, record, actual, current_cwd)
                if prior is not None and prior != current:
                    raise ValueError("fresh recompile differs from independent earlier same-key admission")
                if not output.stat().st_size:
                    raise ValueError("empty compiled object")
                obj = output
                if not compiled.stdout and not compiled.stderr and proof_identity in APPROVED:
                    obj = cache / (key + ".o")
                    metadata = work / (str(index) + ".json")
                    metadata.write_text(json.dumps({"key": key, "sha256": actual}))
                    os.replace(output, obj)
                    os.replace(metadata, cache / (key + ".json"))
                    record["admitted"] = True
                    record["admission_identity_sha256"] = receipt_digest(current)
            record["object_sha256"] = actual
            # Recheck selected dependencies and bytes immediately before adding object.
            if dependency_snapshot([r[0] for r in detail["dependencies"]]) != detail["dependencies"]:
                raise ValueError("dependency changed before fresh linking")
            if file_sha(obj) != actual:
                raise ValueError("object changed before fresh linking")
            objects.append(str(obj))
        started = time.monotonic_ns()
        result = subprocess.run([cc] + flags + objects + ["-o", str(binary)], check=True)
        evidence.update(linked=True, link_ms=(time.monotonic_ns()-started)/1_000_000)
        return result
