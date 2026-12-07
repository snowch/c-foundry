#!/usr/bin/env python3
"""Browser-local worked-example runner. Never sends commands to the shell console.

Each request builds a private copy of the shipped native files with the one
explicit editor draft. The mutable guest project and its backups are untouched.
"""
# Python's built-in time module is the earliest script-entry clock. The
# launcher separately records process launch and interpreter import timing;
# reaching here does not mean that the worker has initialized.
import time


def timestamp():
    # Keep nanoseconds as exact decimal strings, not lossy JS numbers.
    return {"monotonicNs": str(time.monotonic_ns()), "wallNs": str(time.time_ns())}


SCRIPT_ENTRY = timestamp()
MODULE_IMPORTS = []


def import_completed(name):
    stamp = timestamp()
    MODULE_IMPORTS.append({"module": name, **stamp})
    if __name__ == "__main__":
        print("Native worked-example worker v4 import=" + name + " monotonicNs=" + stamp["monotonicNs"]
              + " wallNs=" + stamp["wallNs"], flush=True)


if __name__ == "__main__":
    print("Native worked-example worker v4 script-entry monotonicNs=" + SCRIPT_ENTRY["monotonicNs"]
          + " wallNs=" + SCRIPT_ENTRY["wallNs"], flush=True)
import json
import_completed("json")
import base64
import_completed("base64")
import hashlib
import_completed("hashlib")
import sys
import_completed("sys")
import os
import_completed("os")
import selectors
import_completed("selectors")
import signal
import_completed("signal")
import stat
import_completed("stat")
import re
import_completed("re")
import shutil
import_completed("shutil")
import subprocess
import_completed("subprocess")
import tempfile
import_completed("tempfile")
from pathlib import Path
import_completed("pathlib")
IMPORTS_COMPLETE = timestamp()
if __name__ == "__main__":
    print("Native worked-example worker v4 imports-complete " + json.dumps(IMPORTS_COMPLETE), flush=True)


EDIT_FILES = {
    "files-bytes-1": "main.c", "typed-transactions-2": "main.c", "reliability-1": "main.c",
    "os-mapping-1": "main.c", "os-mapping-2": "main.c",
    "threads-1": "main.c", "threads-2": "main.c", "threads-3": "main.c",
    "coordination-1": "main.c", "coordination-2": "queue.h", "coordination-3": "main.c",
    "persistence-3": "main.c", "persistence-4": "main.c", "persistence-6": "main.c",
    "recovery-4": "main.c",
    "concurrent-storage-1": "main.c", "concurrent-storage-2": ("main.c", "queue.h"),
    "concurrent-storage-3": "main.c", "concurrent-storage-4": "main.c",
    "maintenance-2": "main.c",
    # NE3 exact reviewed worked routes
    "ship-5": "main.c",
    "ship-6": "main.c",
    "ship-7": "main.c",
    "c-guarantees-8": "main.c",
    "c-guarantees-9": "main.c",
    "c-guarantees-10": "main.c",
    "portable-c-1": "main.c",
    "portable-c-4": "main.c",
    "portable-c-9": "main.c",
    "hardening-tinydb-2": "main.c",
    # NE4 exact reviewed worked routes
    "os-processes-1": "main.c",
    "os-processes-2": "main.c",
    "os-fd-io-1": "main.c",
    "os-fd-io-2": "main.c",
    "os-readiness-1": "main.c",
    "os-readiness-2": "main.c",
    "os-readiness-3": "main.c",
    "os-ipc-2": "main.c",
    "os-ipc-3": "main.c",
    "os-loopback-1": "main.c",
    "os-loopback-2": "main.c",
    "os-loopback-3": "main.c",
    # NE5 exact reviewed worked routes
    "atomics-1": "main.c",
    "atomics-2": "main.c",
    "atomics-3": "main.c",
    "atomics-4": "main.c",
    "multi-client-1": "main.c",
    "multi-client-3": "queue.h",
    "isolation-1": "main.c",
    # NE6 exact reviewed worked routes
    "typed-transactions-1": "main.c",
    "typed-transactions-3": "main.c",
    "bounded-coordinator-1": "main.c",
    "bounded-coordinator-2": "main.c",
    "bounded-coordinator-3": "main.c",
    "snapshot-workers-1": "main.c",
    "snapshot-workers-2": "main.c",
    # NE7 exact reviewed worked routes
    "service-frames-1": "main.c",
    "service-frames-2": "main.c",
    "service-frames-3": "main.c",
    "local-db-service-1": "main.c",
    "local-db-service-2": "main.c",
    "local-db-service-3": "main.c",
    "local-db-service-4": "main.c",
}
EXCHANGE = Path("/exchange")
STARTER = Path("/usr/local/lib/foundry/native-example-starter")
PREFIX = "foundry-native-example-"
REQUEST = re.compile(PREFIX + r"([0-9a-f]{32})\.request")
PROBE = re.compile(PREFIX + r"([0-9a-f]{32})\.probe")
MAX_SOURCE = 1024 * 1024
MAX_OUTPUT = 64 * 1024
MAX_ARTIFACT = 64 * 1024
ARTIFACT_NAMES = ("checkpoint.db", "wal.log", "checkpoint.tmp")
CHECKER = Path("/usr/local/lib/foundry/check_checkpoint_fixture.py")

# Actual NE7 offline evidence: 17-TU local service builds took approximately
# 170–179s request-to-next; one full fresh GCC build exhausted the former
# 180s cap. Only these exact immutable manifest records have build headroom.
# No learner source/packet field can select or enlarge either budget.
DEFAULT_BUILD_SECONDS = 180
HEAVY_BUILD_SECONDS = 360
COMPANION_CURRENT_SECONDS = 390
COMPANION_STARTER_SECONDS = 840
HEAVY_BUILD_MANIFESTS = {
    "local-db-service-1": "b738708c64d833d4833e5876754b84194319cb3e02f1b36c9cb73f3a13e1e302",
    "local-db-service-2": "ce0e0583a013331313683d60699d76a6a1fdb083dfbbe6d32093d38cbedf94f0",
    "local-db-service-3": "9007e31b9994bfde875204d1487dc60111b6af54f9e821cc4e2f2fc477f08ba2",
    "local-db-service-4": "9791a276fe9c14e9fbfd9aad7072d2cb9534e537fc9839599ce3263db8c69ac9",
}


def build_capacity(example, file, compiler, test):
    expected = HEAVY_BUILD_MANIFESTS.get(example)
    if expected is None:
        return DEFAULT_BUILD_SECONDS, None
    digest = source_digest(json.dumps(test, sort_keys=True, separators=(",", ":")).encode("utf-8"))
    if file != "main.c" or compiler != "gcc" or len(test.get("sources", [])) != 17 or digest != expected:
        raise ValueError("Local service build manifest does not match the fixed 17-unit capacity scope")
    return HEAVY_BUILD_SECONDS, digest


def capacity_log(phase, receipt):
    # Bounded metadata only; never source, stdout/stderr or a pretend outcome.
    print("Native worked-example build capacity " + phase + " " + json.dumps(receipt, ensure_ascii=True), flush=True)


def publish(path, value):
    temporary = path.with_name(path.name + ".tmp")
    temporary.write_text(json.dumps(value, ensure_ascii=True), encoding="utf-8")
    temporary.replace(path)


def capture(argv, cwd, timeout, input_text=None, cancelled=lambda: False):
    """Drain both streams continuously, retaining only bounded prefixes.

    Captured stdout/stderr cannot grow guest storage without bound. Every build/run
    owns a process group so timeout, cancellation and orphaned descendants are
    cleaned up without affecting the learner's separate mutable workspace.
    """
    buffers = {"stdout": bytearray(), "stderr": bytearray()}
    truncated = dict.fromkeys(buffers, False)
    timed_out = was_cancelled = False
    deadline = time.monotonic() + timeout
    with tempfile.TemporaryFile() as input_file, selectors.DefaultSelector() as selector:
        input_file.write(input_text.encode() if input_text is not None else b"")
        input_file.seek(0)
        process = subprocess.Popen(
            argv, cwd=cwd, stdin=input_file, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
            start_new_session=True,
        )
        draining_until = None

        def kill_group():
            try:
                os.killpg(process.pid, signal.SIGKILL)
            except ProcessLookupError:
                pass

        try:
            for name, pipe in (("stdout", process.stdout), ("stderr", process.stderr)):
                os.set_blocking(pipe.fileno(), False)
                selector.register(pipe, selectors.EVENT_READ, name)
            while True:
                now = time.monotonic()
                if draining_until is None:
                    if cancelled():
                        was_cancelled = True
                    elif now >= deadline:
                        timed_out = True
                    if was_cancelled or timed_out or process.poll() is not None:
                        # Even a normally exited parent may have children
                        # keeping its pipes open. End that private group too.
                        kill_group()
                        draining_until = now + 1
                if draining_until is not None and (not selector.get_map() or now >= draining_until):
                    break
                for key, _ in selector.select(0.05):
                    try:
                        chunk = os.read(key.fd, 65536)
                    except BlockingIOError:
                        continue
                    if not chunk:
                        selector.unregister(key.fileobj)
                        continue
                    name = key.data
                    keep = min(len(chunk), MAX_OUTPUT - len(buffers[name]))
                    buffers[name].extend(chunk[:keep])
                    truncated[name] |= keep < len(chunk)
            result = {
                "exit": None if timed_out or was_cancelled else process.wait(timeout=2),
                "timedOut": timed_out,
                "cancelled": was_cancelled,
            }
        finally:
            kill_group()
            process.stdout.close()
            process.stderr.close()
            # Never wait indefinitely on an unresponsive process.
            process.wait(timeout=2)
    for name, data in buffers.items():
        result[name] = data.decode("utf-8", errors="replace")
        result[name + "Truncated"] = truncated[name]
    return result


def selected_file(example, file):
    allowed = EDIT_FILES.get(example)
    return file in allowed if isinstance(allowed, tuple) else allowed is not None and file == allowed


def artifact_bytes(path):
    # Only fixed teaching filenames and bounded regular file bytes. Never
    # follow a learner-created symlink or block on a special file.
    descriptor = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    try:
        info = os.fstat(descriptor)
        if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1 or info.st_size > MAX_ARTIFACT:
            raise ValueError("Retained artifact is not a bounded regular file")
        with os.fdopen(descriptor, "rb", closefd=False) as stream:
            data = stream.read(MAX_ARTIFACT + 1)
        final = os.fstat(descriptor)
        if (len(data) != info.st_size or len(data) > MAX_ARTIFACT or
                (final.st_dev, final.st_ino, final.st_size, final.st_mtime_ns) !=
                (info.st_dev, info.st_ino, info.st_size, info.st_mtime_ns)):
            raise ValueError("Retained artifact bytes changed or exceed the limit")
    finally:
        os.close(descriptor)
    return data


def retain_artifacts(work):
    files, unavailable, absent = [], [], []
    for name in ARTIFACT_NAMES:
        try:
            data = artifact_bytes(work / name)
        except FileNotFoundError:
            absent.append(name)
            continue
        except (OSError, ValueError):
            unavailable.append(name)
            continue
        files.append({"name": name, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(),
                      "base64": base64.b64encode(data).decode("ascii")})
    return {"files": files, "unavailable": unavailable, "absent": absent}


def verify_checkpoint(request, progress, cancelled, checker):
    # Verify exact retained copies from one browser-owned run, never derive
    # expectations from observed bytes or accept arbitrary file names.
    receipt = request.get("receiptId")
    value, wal = request.get("expectedValue"), request.get("expectedWalBytes")
    files = request.get("files")
    if (request.get("example") != "maintenance-2" or not isinstance(receipt, str)
            or not re.fullmatch(r"[0-9a-f]{32}", receipt)
            or type(value) is not int or not 0 <= value <= 0xffffffff
            or type(wal) is not int or wal not in (0, 7)
            or not isinstance(files, list) or len(files) != 2):
        raise ValueError("Invalid independent checkpoint verification request")
    with tempfile.TemporaryDirectory(prefix="foundry-native-verify-") as temporary:
        work = Path(temporary)
        seen = set()
        digests = {}
        for item in files:
            if not isinstance(item, dict) or item.get("name") not in ("checkpoint.db", "wal.log") or item["name"] in seen:
                raise ValueError("Invalid checkpoint verification file selection")
            size = item.get("bytes")
            encoded = item.get("base64")
            if type(size) is not int or not 0 <= size <= MAX_ARTIFACT or not isinstance(encoded, str) or len(encoded) > 4*((MAX_ARTIFACT+2)//3):
                raise ValueError("Invalid retained file size")
            data = base64.b64decode(encoded, validate=True)
            if len(data) != size or hashlib.sha256(data).hexdigest() != item.get("sha256"):
                raise ValueError("Retained checkpoint bytes do not match their receipt")
            (work / item["name"]).write_bytes(data)
            seen.add(item["name"])
            digests[item["name"]] = item["sha256"]
        if seen != {"checkpoint.db", "wal.log"}:
            raise ValueError("Both retained checkpoint files are required")
        progress("checking")
        checked = capture([sys.executable, str(checker), str(work), "--value", str(value), "--wal-bytes", str(wal)], work, 15, cancelled=cancelled)
        return {"status": "check-cancelled" if checked["cancelled"] else "check-timeout" if checked["timedOut"] else "check-completed",
                "receiptId": receipt, "expectedValue": value, "expectedWalBytes": wal, "fileDigests": digests, "check": checked}


def metadata_valid(example, file, mode, action="run", compiler="gcc"):
    if not isinstance(example, str) or not selected_file(example, file):
        return False
    if action == "verify-checkpoint":
        return example == "maintenance-2" and file == "main.c" and mode == "verify" and compiler == "gcc"
    return (action == "run" and mode in ("starter", "current") and
            compiler in (("gcc", "clang") if example == "concurrent-storage-1" else ("gcc",)))


def source_digest(data):
    return hashlib.sha256(data).hexdigest()


def companion_capture(raw):
    """Convert actual bounded byte captures to the existing worker wire format."""
    if not isinstance(raw, dict):
        return None
    return {**raw, "stdout": raw["stdout"].decode("utf-8", errors="replace"),
            "stderr": raw["stderr"].decode("utf-8", errors="replace")}


class CompanionManager:
    """One serial live worker owns bounded route-private admissions.

    Import/create lazily only after the nonce-owned request has passed the
    fixed metadata/manifest guard. No shared mutable guest or browser cache.
    """
    def __init__(self, starter=STARTER):
        self.starter = Path(starter)
        self.helper = None
        self.trial = None
        self.pending = {}
        self.accepted = {}

    def close(self):
        if self.trial is not None:
            self.trial.close()
        self.trial = None
        self.pending.clear()
        self.accepted.clear()

    def revoke(self, route):
        self.pending.pop(route, None)
        self.accepted.pop(route, None)
        if self.trial is not None:
            self.trial._revoke(route)

    def expire_pending(self, route, transfer):
        if self.pending.get(route) != transfer:
            return False
        trial = self.trial
        receipt = trial.admissions.get(route) if trial is not None else None
        now = time.monotonic_ns()
        if (trial is None or not isinstance(receipt, tuple) or len(receipt) != 4 or type(receipt[0]) is not int
                or now >= trial.created + self.helper.SESSION_SECONDS * 1_000_000_000
                or now >= receipt[0] + self.helper.ENTRY_SECONDS * 1_000_000_000):
            self.revoke(route)
            return True
        return False

    def reconcile(self, transfer, kind):
        for route, owned in list(self.pending.items()):
            if owned == transfer:
                if kind == "ack":
                    if self.expire_pending(route, transfer):
                        continue
                    self.pending.pop(route, None)
                    self.accepted[route] = transfer
                    print("Native companion ownership ack " + json.dumps({"id": transfer, "example": route, "monotonicNs": str(time.monotonic_ns())}), flush=True)
                elif kind == "abandon":
                    self.revoke(route)
                    print("Native companion ownership abandon " + json.dumps({"id": transfer, "example": route, "monotonicNs": str(time.monotonic_ns())}), flush=True)
        # A lost ACK publication or parent ownership teardown may deliver
        # abandon after the worker already consumed ACK. Retain only the
        # latest accepted request ID per route, never a result/output, so the
        # matching late abandon still revokes the live admission.
        if kind == "abandon":
            for route, owned in list(self.accepted.items()):
                if owned == transfer:
                    self.revoke(route)
                    print("Native companion ownership abandon " + json.dumps({"id": transfer, "example": route, "monotonicNs": str(time.monotonic_ns())}), flush=True)

    def _load(self):
        if self.helper is None:
            # Do not extend worker startup import telemetry/readiness.
            import importlib.util
            helper_path = Path(__file__).with_name("native_companion.py")
            spec = importlib.util.spec_from_file_location("foundry_native_companion", helper_path)
            module = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(module)
            self.helper = module
        return self.helper

    def _new(self):
        h = self._load()
        # Local, live-process scope only. Actual full immutable route inputs,
        # GCC/component/loader/system dependencies, OS, environment and cwd
        # are separately measured in every helper identity pass.
        context = h.digest({"scope": "foundry-native-live-worker-v1", "pid": os.getpid(),
                            "scriptEntry": SCRIPT_ENTRY, "workerSha256": source_digest(Path(__file__).read_bytes()),
                            "helperSha256": source_digest(Path(h.__file__).read_bytes()),
                            "starter": str(self.starter.resolve())})
        self.trial = h.CompanionTrial(self.starter, context)
        return self.trial

    def _eligible(self, route):
        if self.trial is None:
            return False
        h = self.helper
        now = time.monotonic_ns()
        if type(self.trial.created) is not int or not 0 < self.trial.created <= now or now >= self.trial.created + h.SESSION_SECONDS * 1_000_000_000:
            self.close()
            return False
        if route in self.pending:
            # A published result must be actually acknowledged by the host
            # before a newer request can use its prior/new admission.
            self.revoke(route)
            return False
        receipt = self.trial.admissions.get(route)
        if (not isinstance(receipt, tuple) or len(receipt) != 4 or type(receipt[0]) is not int or not 0 < receipt[0] <= now or
                route not in self.trial.cache or now >= receipt[0] + h.ENTRY_SECONDS * 1_000_000_000):
            self.revoke(route)
            return False
        return True

    def try_run(self, request, progress, cancelled, deadline_ns):
        route, mode, source = request["example"], request["mode"], request.get("source")
        transfer = request.get("id")
        if not isinstance(transfer, str) or not re.fullmatch(r"[0-9a-f]{32}", transfer):
            return None  # Only actual owned worker requests can admit objects.
        warm = self._eligible(route)
        if not warm and mode != "starter":
            return None
        if not warm and self.trial is not None and self.trial.created + self.helper.SESSION_SECONDS * 1_000_000_000 < deadline_ns:
            # A cold qualification needs a full finite proof envelope. Start
            # a new private scope rather than begin a dual shadow just before
            # an old live-session deadline; no old admission survives.
            self.close()
        meaningful = False
        last = ""
        started = time.monotonic_ns()
        strategy = "warm" if warm else "cold"

        def phase(stage):
            nonlocal meaningful, last
            last = stage
            if stage.startswith("compile-") or stage.startswith("fresh-") or stage.startswith("original-shadow-"):
                meaningful = True
            if stage == "prepare-private-source":
                progress("companion-cold" if strategy == "cold" else "companion-warm")
            elif stage == "toolchain-identity" or stage.startswith("preprocess-companion "):
                progress("companion-check")
            elif stage.startswith("compile-companion "):
                progress("companion-part-" + stage.split()[1].split("/")[0])
            elif stage == "compile-selected":
                progress("companion-selected")
            elif stage == "fresh-link":
                progress("companion-link")
            elif stage == "fresh-program":
                progress("running" if strategy == "warm" else "companion-starter-run")
            elif stage == "original-shadow-compile":
                progress("companion-reference")
            elif stage == "original-shadow-program":
                progress("companion-reference-run")

        def failure(message, raw=None):
            self.revoke(route)
            aborted = cancelled()
            result = {"status": "cancelled" if aborted else "failed",
                      "message": "Private run cancelled; your guest and draft are kept." if aborted else message}
            if raw is not None:
                result["run" if last in ("fresh-program", "original-shadow-program") else "build"] = companion_capture(raw)
            print("Native companion stopped " + json.dumps({"id": transfer, "example": route, "mode": mode, "strategy": strategy,
                  "stage": last, "meaningful": meaningful, "status": result["status"], "admissionRevoked": True,
                  "capture": {k: raw[k] for k in ("exit", "timedOut", "cancelled", "stdoutTruncated", "stderrTruncated")} if isinstance(raw, dict) else None,
                  "startedNs": str(started), "finishedNs": str(time.monotonic_ns())}, ensure_ascii=True), flush=True)
            return result

        progress("companion-warm" if warm else "companion-cold")
        try:
            if cancelled():
                return failure("Private run cancelled before build.")
            trial = self.trial or self._new()
            trial.progress, trial.cancelled = phase, cancelled
            actual = trial.run(route, mode, source, shadow=not warm, request_deadline_ns=deadline_ns)
            if cancelled() or time.monotonic_ns() >= deadline_ns:
                return failure("Private request ended before result publication.", actual.get("referenceRun") or actual.get("run") or actual.get("referenceBuild") or actual.get("build"))
            status = actual["status"]
            expected_data = source.encode("utf-8") if mode == "current" else (self.starter / "examples" / route / "main.c").read_bytes()
            expected = source_digest(expected_data)
            if actual.get("sourceSha256") != expected:
                return failure("The private selected source was not verified; no companion result is associated.", actual.get("build"))
            file_record = {"file": "main.c", "sourcePath": "native/examples/" + route + "/main.c",
                           "submittedSourceSha256": expected if mode == "current" else None,
                           "executedSourceSha256": expected}
            identity = {"example": route, "mode": mode, "compilerName": "gcc", **file_record, "sourceFiles": [file_record]}
            build = actual.get("referenceBuild") if not warm and "referenceBuild" in actual else actual.get("build")
            run = actual.get("referenceRun") if not warm and "referenceRun" in actual else actual.get("run")
            # Cold output qualifies only after a genuine current exact starter
            # reference executable + raw program shadow. A failed shadow is
            # never represented by the earlier split output.
            normal_selected_error = (warm and status == "build-failed" and actual.get("selectedErrorVerified") is True
                                     and isinstance(build, dict) and self.helper.complete(build) and build["exit"] != 0)
            keep = False
            if status == "ran" and (warm or actual.get("currentReferenceVerified") is True and actual.get("shadowVerified") is True):
                result = {"status": "ran", "build": companion_capture(build), "run": companion_capture(run), **identity}
                keep = True
            elif status in ("build-failed", "shadow-build-unqualified") and isinstance(build, dict) and (build["timedOut"] or type(build["exit"]) is int and build["exit"] != 0):
                result = {"status": "build-failed", "build": companion_capture(build), **identity}
                keep = normal_selected_error
            elif status in ("run-incomplete", "shadow-run-unqualified") and (warm or "referenceRun" in actual) and isinstance(run, dict) and isinstance(build, dict) and run["timedOut"]:
                result = {"status": "run-timeout", "build": companion_capture(build), "run": companion_capture(run), **identity}
            elif warm and status == "run-incomplete" and isinstance(run, dict) and type(run["exit"]) is int:
                result = {"status": "ran", "build": companion_capture(build), "run": companion_capture(run), **identity}
            else:
                result = failure("Private companion verification did not complete; no reusable result was admitted.")
                # Preserve only corresponding actual reference evidence for a
                # failed cold comparison, or actual current warm capture.
                if build is not None and (warm or "referenceBuild" in actual or status == "build-failed"):
                    result["build"] = companion_capture(build)
                if run is not None and (warm or "referenceRun" in actual):
                    result["run"] = companion_capture(run)
            if keep and route in trial.admissions:
                self.pending[route] = transfer
                if self.expire_pending(route, transfer):
                    keep = False
            else:
                self.revoke(route)
            finished = time.monotonic_ns()
            keys = actual.get("companionKeys")
            live_admission = trial.admissions.get(route)
            session_id = source_digest((str(trial.session) + ":" + str(trial.created)).encode("utf-8"))
            compact_stages = [{k: stage[k] for k in ("stage", "phase", "elapsedNs", "exit", "timedOut", "cancelled") if k in stage}
                              for stage in actual.get("stages", [])]
            receipt = {"id": transfer, "example": route, "mode": mode, "strategy": strategy, "sourceSha256": expected,
                       "cacheHits": actual.get("cacheHits", 0), "physicalCompanionCompiles": actual.get("physicalCompanionCompiles", 0),
                       "selectedFresh": actual.get("selectedFresh") is True, "referenceVerified": actual.get("currentReferenceVerified") is True,
                       "admissionPendingAck": keep and route in self.pending,
                       "binarySha256": actual.get("binarySha256"), "referenceBinarySha256": actual.get("referenceBinarySha256"),
                       "sessionId": session_id, "sessionCreatedNs": str(trial.created),
                       "admittedNs": str(live_admission[0]) if live_admission else None,
                       "selectedErrorVerified": actual.get("selectedErrorVerified") is True,
                       "companionKeysSha256": self.helper.digest(keys) if keys else None,
                       "toolchainSha256": keys[0]["toolchainSha256"] if keys else None,
                       "stageCount": len(compact_stages), "stages": compact_stages,
                       "startedNs": str(started), "finishedNs": str(finished),
                       "elapsedNs": str(finished - started), "status": result["status"]}
            print("Native companion execution " + json.dumps(receipt, ensure_ascii=True), flush=True)
            result["companion"] = {k: receipt[k] for k in ("strategy", "cacheHits", "physicalCompanionCompiles", "selectedFresh", "referenceVerified")}
            return result
        except Exception as error:
            self.revoke(route)
            if not meaningful and not cancelled() and time.monotonic_ns() < deadline_ns:
                # Unsupported/changed identity before any actual compile or
                # learner program: one ordinary fresh fallback, never retry a
                # selected action or a completed program.
                print("Native companion unavailable " + json.dumps({"id": transfer, "example": route, "mode": mode,
                      "reason": str(error)[:240]}, ensure_ascii=True), flush=True)
                return None
            return failure("Private companion run could not complete: " + str(error)[:300], getattr(error, "capture", None))
        finally:
            if self.trial is not None:
                self.trial.progress = lambda stage: None
                self.trial.cancelled = lambda: False


def execute(request, starter=STARTER, progress=lambda stage: None, cancelled=lambda: False, checker=CHECKER, companions=None):
    started_ns = time.monotonic_ns()
    action = request.get("action", "run")
    compiler = request.get("compiler", "gcc")
    if not metadata_valid(request.get("example"), request.get("file"), request.get("mode"), action, compiler):
        raise ValueError("Unsupported worked example, source selection, action or compiler")
    if action == "verify-checkpoint":
        if request.get("source") is not None or request.get("drafts") is not None:
            raise ValueError("Checkpoint verification does not accept C source drafts")
        return verify_checkpoint(request, progress, cancelled, checker)
    example = request.get("example")
    mode = request.get("mode")
    source = request.get("source")
    file = request.get("file")
    if mode == "current" and (not isinstance(source, str) or len(source.encode("utf-8")) > MAX_SOURCE):
        raise ValueError("Source must be UTF-8 within 1 MiB")
    if mode == "starter" and source is not None:
        raise ValueError("A starter run cannot contain draft changes")
    drafts = request.get("drafts")
    allowed = EDIT_FILES[example]
    selected = (allowed,) if isinstance(allowed, str) else allowed
    if example == "concurrent-storage-2" and mode == "current" and drafts is None:
        raise ValueError("Both editable file drafts are required for this current run")
    if drafts is not None:
        if (mode != "current" or example != "concurrent-storage-2" or not isinstance(drafts, dict)
                or set(drafts) != set(selected) or drafts.get(file) != source
                or any(not isinstance(value, str) or len(value.encode("utf-8")) > MAX_SOURCE for value in drafts.values())):
            raise ValueError("Invalid multi-file selected drafts")
    if cancelled():
        return {"status": "cancelled", "message": "Private run cancelled before build; mutable workspace unchanged."}
    trusted = example in HEAVY_BUILD_MANIFESTS
    request_deadline = None
    if trusted:
        test = json.loads((Path(starter) / "examples/tests.json").read_bytes())[example]
        if len(test) != 1:
            raise ValueError("Invalid fixed local-service manifest")
        build_capacity(example, file, compiler, test[0])
        request_deadline = started_ns + (COMPANION_STARTER_SECONDS if mode == "starter" else COMPANION_CURRENT_SECONDS) * 1_000_000_000
        if companions is not None:
            accelerated = companions.try_run(request, progress, cancelled, request_deadline)
            if accelerated is not None:
                return accelerated
        if cancelled():
            return {"status": "cancelled", "message": "Private run cancelled before build; mutable workspace unchanged."}
        progress("companion-original")
    # Copy the entire native reference tree: typed-transactions uses the actual
    # thirteen translation units and their shared reference headers/sources.
    with tempfile.TemporaryDirectory(prefix="foundry-native-example-") as temp:
        root = Path(temp)
        shutil.copytree(starter, root / "native")
        manifest = json.loads((root / "native/examples/tests.json").read_text())
        tests = manifest[example]
        if len(tests) != 1:
            raise ValueError("This worked-example pilot requires one input case")
        test = tests[0]
        build_seconds, capacity_manifest = build_capacity(example, file, compiler, test)
        path_prefix = "native/examples/" + example + "/"
        actual_drafts = drafts if drafts is not None else ({file: source} if mode == "current" else {})
        for name, text in actual_drafts.items():
            (root / "native/examples" / example / name).write_bytes(text.encode("utf-8"))
        source_files = []
        for name in selected:
            data = (root / "native/examples" / example / name).read_bytes()
            source_files.append({"file": name, "sourcePath": path_prefix + name,
                                 "submittedSourceSha256": source_digest(actual_drafts[name].encode("utf-8")) if name in actual_drafts else None,
                                 "executedSourceSha256": source_digest(data)})
        chosen = next(item for item in source_files if item["file"] == file)
        identity = {"example": example, "mode": mode, "compilerName": compiler, **chosen, "sourceFiles": source_files}
        flags = ["-std=c17", "-Wall", "-Wextra", "-Wpedantic", "-Werror", "-O1", "-g"]
        flags += test.get("flags", [])
        libraries = [flag for flag in flags if flag.startswith("-l")]
        compile_flags = [flag for flag in flags if not flag.startswith("-l")]
        paths = ["native/examples/" + path for path in test["sources"]]
        if example == "concurrent-storage-1":
            progress("compiler")
            version = capture([compiler, "--version"], root, 15, cancelled=cancelled)
            if version["cancelled"]:
                return {"status": "cancelled", "message": "Compiler identification cancelled; mutable workspace unchanged."}
            lines = version["stdout"].splitlines()
            if version["exit"] != 0 or not lines:
                return {"status": "failed", "message": "Selected compiler did not report its version."}
            identity["compiler"] = {"name": compiler, "version": lines[0][:240]}
        if trusted:
            # Shared absolute request budget after any attempted identity
            # work. The fallback never gets an extra fresh deadline.
            build_seconds = min(build_seconds, max(0, int((request_deadline - time.monotonic_ns()) / 1_000_000_000 - 30)))
            if build_seconds <= 0:
                return {"status": "failed", "message": "Private original build budget expired before compilation."}
        progress("companion-original" if trusted else "building")
        command = [compiler, *compile_flags, *paths, *libraries, "-o", "example"]
        build_record = None
        request_id = request.get("id")
        if capacity_manifest is not None and isinstance(request_id, str) and re.fullmatch(r"[0-9a-f]{32}", request_id):
            build_record = {"id": request_id, "example": example, "file": file, "mode": mode, "compiler": compiler,
                            "sourceSha256": chosen["executedSourceSha256"], "manifestSha256": capacity_manifest,
                            "commandSha256": source_digest(json.dumps(command, separators=(",", ":")).encode("utf-8")),
                            "translationUnits": len(paths), "budgetSeconds": build_seconds, "started": timestamp()}
            capacity_log("start", build_record)
        # The ordinary fresh full command, all flags, companion TUs, selected
        # source, private directory and 30-second program cap remain unchanged.
        build = capture(command, root, build_seconds, cancelled=cancelled)
        if build_record is not None:
            finished = timestamp()
            capacity_log("finish", {**build_record, "finished": finished,
                         "elapsedNs": str(int(finished["monotonicNs"]) - int(build_record["started"]["monotonicNs"])),
                         "exit": build["exit"], "timedOut": build["timedOut"], "cancelled": build["cancelled"]})
        if build["cancelled"]:
            return {"status": "cancelled", "message": "Private build cancelled; mutable workspace unchanged.", "build": build}
        if build["exit"] != 0 or build["timedOut"]:
            return {"status": "build-failed", "build": build, **identity}
        if cancelled():
            return {"status": "cancelled", "message": "Private run cancelled after build; mutable workspace unchanged.", "build": build}
        work = root / "run"
        work.mkdir()
        progress("running")
        run_seconds = 30 if not trusted else min(30, max(0, (request_deadline - time.monotonic_ns()) / 1_000_000_000))
        if run_seconds <= 0:
            return {"status": "failed", "message": "Private original program budget expired before execution.", "build": build}
        run = capture([str(root / "example")], work, run_seconds, test["input"], cancelled=cancelled)
        if run["cancelled"]:
            return {"status": "cancelled", "message": "Private program cancelled; mutable workspace unchanged.", "build": build, "run": run}
        result = {"status": "run-timeout" if run["timedOut"] else "ran", "build": build, "run": run, **identity}
        if example == "maintenance-2" and not run["timedOut"]:
            result["artifacts"] = retain_artifacts(work)
        return result


def serve_request(exchange, path, request_id, starter=STARTER, ownership=None, checker=CHECKER, retained=None, companions=None):
    prefix = PREFIX + request_id
    claimed = exchange / (prefix + ".claimed")
    data = exchange / (prefix + ".data")
    report = exchange / (prefix + ".result")
    progress_path = exchange / (prefix + ".progress")
    cancel_path = exchange / (prefix + ".cancel")
    abandon_path = exchange / (prefix + ".abandon")
    probe_path = exchange / (prefix + ".probe")
    path.replace(claimed)
    payload = None
    owned_request = False
    try:
        if data.stat().st_size > 7 * MAX_SOURCE:
            raise ValueError("Request exceeds the transfer limit")
        payload = json.loads(data.read_text(encoding="utf-8"))
        if not isinstance(payload, dict) or payload.get("id") != request_id:
            raise ValueError("Invalid request identity")
        if not metadata_valid(payload.get("example"), payload.get("file"), payload.get("mode"),
                              payload.get("action", "run"), payload.get("compiler", "gcc")):
            raise ValueError("Unsupported worked example or selected source file")
        payload.setdefault("action", "run")
        payload.setdefault("compiler", "gcc")
        owned = ownership.pop(request_id, None) if ownership is not None else None
        # Source is accepted only for the same receipt produced by this live
        # worker process, not any arbitrarily created probe-shaped file.
        if (not owned or any(owned.get(key) != payload.get(key) for key in ("id", "example", "file", "mode", "action", "compiler"))):
            raise ValueError("No matching live worker ownership receipt for this request")
        with os.fdopen(os.open(probe_path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK), "rb") as stream:
            info = os.fstat(stream.fileno())
            if (not stat.S_ISREG(info.st_mode) or info.st_size > 4096
                    or owned.get("inode") != {"device": str(info.st_dev), "number": str(info.st_ino)}
                    or json.loads(stream.read(4096).decode("utf-8")) != owned):
                raise ValueError("Worker ownership receipt or inode changed before source submission")
        owned_request = True
        if payload["action"] == "verify-checkpoint":
            receipt_id, files = payload.get("receiptId"), payload.get("files")
            if not isinstance(receipt_id, str) or retained is None or receipt_id not in retained:
                raise ValueError("This retained run is not owned by the current guest; download its saved files for independent checking.")
            if (not isinstance(files, list) or len(files) != 2 or
                    any(not isinstance(item, dict) or item.get("name") not in ("checkpoint.db", "wal.log") for item in files) or
                    {item["name"]: item.get("sha256") for item in files} != retained[receipt_id]):
                raise ValueError("Retained file digests do not match the original run receipt in this guest.")
        elif payload["example"] == "maintenance-2" and retained is not None and request_id in retained:
            raise ValueError("Retained run identity has already been used.")
        result = execute(payload, starter, lambda stage: publish(progress_path, {"id": request_id, "stage": stage}),
                         lambda: cancel_path.exists() or abandon_path.exists(), checker, companions)
    except (OSError, ValueError, TypeError, KeyError, subprocess.SubprocessError) as error:
        result = {"status": "failed", "message": str(error)}
    finally:
        claimed.unlink(missing_ok=True)
        data.unlink(missing_ok=True)
        try:
            probe_path.unlink(missing_ok=True)
        except OSError as error:
            print("Native probe cleanup: " + str(error), flush=True)
    if companions is not None and owned_request and isinstance(payload, dict) and payload.get("example") in HEAVY_BUILD_MANIFESTS:
        if cancel_path.exists() or abandon_path.exists():
            companions.revoke(payload["example"])
            if not abandon_path.exists() and result.get("status") != "cancelled":
                result = {"status": "cancelled", "message": "Private request cancelled before result publication; any completed raw capture below is not an accepted result. Your guest and draft are kept.", **{key: result[key] for key in ("build", "run") if key in result}}
        else:
            companions.expire_pending(payload["example"], request_id)
    # If the browser already abandoned ownership, no late result can replace
    # a newer request. The next worker scan removes the per-request files.
    if not abandon_path.exists():
        publish(report, {"id": request_id, **result})
        # Only bounded digest identities, never mutable directories or file
        # bytes, survive in the live worker. Browser snapshots hold actual
        # immutable copies. The same run ID cannot be relabeled or rehashed.
        if retained is not None and result.get("status") == "ran" and "artifacts" in result:
            retained[request_id] = {item["name"]: item["sha256"] for item in result["artifacts"]["files"]
                                    if item["name"] in ("checkpoint.db", "wal.log")}
            while len(retained) > 4:
                retained.pop(next(iter(retained)))
    progress_path.unlink(missing_ok=True)
    # The matching cancellation can arrive during/after result publication.
    # Keep it until parent-owned ACK or abandon reconciliation for this
    # scoped owned route; otherwise a late cancel could disappear.
    if not (companions is not None and owned_request and isinstance(payload, dict) and payload.get("example") in HEAVY_BUILD_MANIFESTS):
        cancel_path.unlink(missing_ok=True)


def acknowledge_probe(path, transfer, startup, exchange=EXCHANGE):
    """Prove the live worker can read/write the same host-created probe inode."""
    with os.fdopen(os.open(path, os.O_RDWR | os.O_NOFOLLOW | os.O_NONBLOCK), "r+b") as stream:
        info = os.fstat(stream.fileno())
        if not stat.S_ISREG(info.st_mode) or info.st_size > 4096:
            return
        try:
            request = json.loads(stream.read(4096).decode("utf-8"))
        except (ValueError, UnicodeError):
            return
        if not isinstance(request, dict):
            return
        if request.get("kind") == "probe-receipt":
            # Only expire our own old receipts. The browser's 30s handshake
            # cannot be awaiting a receipt older than five guest minutes.
            try:
                expired = time.monotonic_ns() - int(request["ackBefore"]["monotonicNs"]) > 300_000_000_000
            except (KeyError, TypeError, ValueError):
                expired = False
            if expired:
                path.unlink(missing_ok=True)
            return
        example, file, mode = request.get("example"), request.get("file"), request.get("mode")
        action, compiler = request.get("action"), request.get("compiler")
        if (request.get("kind") != "probe-request" or request.get("id") != transfer
                or request.get("version") != "4"
                or not metadata_valid(example, file, mode, action, compiler)):
            return
        with os.fdopen(os.open(exchange / (PREFIX + "v4.ready"), os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK), "rb") as ready:
            info_marker = os.fstat(ready.fileno())
            marker = ready.read(2) if stat.S_ISREG(info_marker.st_mode) and info_marker.st_size == 1 else b""
        if marker != b"4":
            return
        ack = {"kind": "probe-receipt", "id": transfer, "version": "4",
               "example": example, "file": file, "mode": mode, "action": action, "compiler": compiler,
               "marker": marker.decode("ascii"), "inode": {"device": str(info.st_dev), "number": str(info.st_ino)}, "startup": startup,
               "ackBefore": timestamp()}
        # Do not rename or create another inode. The host polls this exact
        # inode it created. Partial writes are never valid receipts.
        stream.seek(0)
        stream.truncate(0)
        stream.write(json.dumps(ack, ensure_ascii=True).encode("utf-8"))
        stream.flush()
    print("Native worked-example probe acknowledged " + transfer + " " + json.dumps(timestamp()), flush=True)
    return ack


def cleanup(exchange, transfer, kind):
    prefix = PREFIX + transfer
    # Abandon cancels any not-yet-claimed request and discards late receipts.
    # Acknowledgement only releases an already received result.
    if kind == "abandon":
        for suffix in (".request", ".data", ".claimed", ".progress", ".result", ".cancel", ".ack", ".probe", ".probe-ack"):
            (exchange / (prefix + suffix)).unlink(missing_ok=True)
    elif kind == "probe-ack":
        (exchange / (prefix + ".probe")).unlink(missing_ok=True)
    else:
        (exchange / (prefix + ".probe")).unlink(missing_ok=True)
        (exchange / (prefix + ".result")).unlink(missing_ok=True)
        (exchange / (prefix + ".cancel")).unlink(missing_ok=True)
    (exchange / (prefix + "." + kind)).unlink(missing_ok=True)


def reconcile_companion_marker(exchange, transfer, kind, companions):
    late_cancel = kind == "ack" and (exchange / (PREFIX + transfer + ".cancel")).exists()
    companions.reconcile(transfer, "abandon" if late_cancel else kind)
    cleanup(exchange, transfer, kind)


def main():
    startup = {"scriptEntry": SCRIPT_ENTRY, "moduleImports": MODULE_IMPORTS,
               "importsComplete": IMPORTS_COMPLETE, "started": timestamp()}
    print("Native worked-example worker v4 starting " + json.dumps(startup["started"]), flush=True)
    startup["markerBefore"] = timestamp()
    (EXCHANGE / (PREFIX + "v4.ready")).write_text("4", encoding="utf-8")
    startup["markerPublished"] = timestamp()
    print("Native worked-example worker v4 ready marker published " + json.dumps(startup), flush=True)
    probe_seen, ownership, retained = {}, {}, {}
    companions = CompanionManager()
    def terminate(*_):
        raise SystemExit(0)
    signal.signal(signal.SIGTERM, terminate)
    try:
        worker_loop(probe_seen, ownership, retained, companions, startup)
    finally:
        companions.close()


def worker_loop(probe_seen, ownership, retained, companions, startup):
    while True:
        try:
            # Reconcile abandons before claiming newly queued requests.
            for kind in ("abandon", "ack", "probe-ack"):
                for marker in EXCHANGE.glob(PREFIX + "*." + kind):
                    match = re.fullmatch(PREFIX + r"([0-9a-f]{32})\." + kind, marker.name)
                    if match:
                        reconcile_companion_marker(EXCHANGE, match[1], kind, companions)
            present = set()
            for path in EXCHANGE.glob(PREFIX + "*.probe"):
                match = PROBE.fullmatch(path.name)
                if match:
                    present.add(path.name)
                    first = probe_seen.setdefault(path.name, time.monotonic_ns())
                    if time.monotonic_ns() - first > 300_000_000_000:
                        path.unlink(missing_ok=True)
                    else:
                        try:
                            acknowledged = acknowledge_probe(path, match[1], startup, EXCHANGE)
                            if acknowledged is not None:
                                ownership[match[1]] = acknowledged
                        except OSError:
                            # A missing/replaced/unsupported probe is never
                            # acknowledged and cannot starve other requests.
                            continue
            probe_seen = {name: first for name, first in probe_seen.items() if name in present}
            ownership = {transfer: receipt for transfer, receipt in ownership.items()
                         if PREFIX + transfer + ".probe" in present}
            for path in EXCHANGE.glob(PREFIX + "*.request"):
                match = REQUEST.fullmatch(path.name)
                if match:
                    serve_request(EXCHANGE, path, match[1], ownership=ownership, retained=retained, companions=companions)
        except OSError as error:
            print(f"Worked-example exchange: {error}", flush=True)
        time.sleep(0.2)


if __name__ == "__main__":
    main()
