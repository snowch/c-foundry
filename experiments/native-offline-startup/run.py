#!/usr/bin/env python3
"""Read-only exact-source QA; no remote mutation, deployment or release claim."""
from pathlib import Path
import argparse
import hashlib
import importlib.util
import json
import os
import re
import subprocess
import tempfile

REPO = "snowch/c-foundry"
ORIGIN = "https://github.com/snowch/c-foundry.git"
TRIGGER = "refs/heads/experiment/216-native-offline-startup"
BASE = "cda543055b36840c1630209bb026e9f912623132"
BASE_TREE = "4f363c7f7638aa261f6a720cbe11b42e52d1a96e"
EVIDENCE = {
    "p2": {"sha": "6dc85b4b963e9919c1ca9c96af4f13b9e81fcf69", "tree": "8dd9669e788093dba798be8fd63d6041aa5f47ce"},
    "downstream": {"sha": "4253727f9f132bbe1ac46c47032240b7ad334b97", "tree": "617b1ae0e20ea38d7e31608990525ef83d1659cc"},
    "native": {"sha": "ae31cfde90182fcdc67580ba861acb4a5b578df7", "tree": "aefbd2c64767adfdbf786aae6bb20f7bcb460cb3"},
    "diagnostic": {"sha": "a49161d7a55771e3c9fe27cbc29dc32a25c3c4af", "tree": "29635ffc9a40884e6f9962ddf8f147c7a177e396"},
    "ownership": {"sha": "5737a0bd6836ff69dc3ce04d12a410e53693c8b8", "tree": "fe32740f3288ca4cc0c3e1513cf8879dec456963"},
    "event": {"sha": "ccf511af6048a9d5d39e053413fab1097a9d6fcb", "tree": "9189a96762590424d23b561784a8fcb5bfdd4034"},
    "event_audit": {"sha": "bd343fbe680bbf8919ded31f954f689ff7b3fbdd", "tree": "565950ec5256883eda3b7610c587b339baab0c09"},
    "startup": {"sha": "3ef774766013b7defb7e410a650560ad53333809", "tree": "4910cb9a8452d42b389f1111459681183713bca8"},
}
TARGET = "c10b97436b8d4c93c5fdb27ac05569354648e9e9"
TARGET_TREE = "0f3a094bba56bb922e57deff03c538f5c56425d4"
SOURCE_ONLY_ID = "64a5df5a273b2e3eea8d1214443d86c55d7b2d25106852fd04dc405e91a0f414"
SOURCE_ONLY_RECEIPT = "72ce82e621ed134f3ed601522ccb8b590ad0ef35e0270082a706ef532aa110d4"
SOURCE_ONLY_SITE = "6059d02aff9ac4710c221db12b749cd85ed779aaeb621f5d057d6ce5fcba2df1"

def need(ok, message):
    if not ok:
        raise RuntimeError(message)

def sha(data):
    return hashlib.sha256(data).hexdigest()

def blob_hash(data):
    return hashlib.sha1(b"blob " + str(len(data)).encode() + b"\0" + data).hexdigest()

def git(*args, data=None):
    # This experiment has no credential handling or remote write operation.
    result = subprocess.run(["git", *map(str, args)], input=data, stdout=subprocess.PIPE,
                            stderr=subprocess.PIPE, env={**os.environ, "GIT_TERMINAL_PROMPT": "0"})
    need(result.returncode == 0, "Read-only Git " + str(args[0]) + " failed; stop without alternate authentication.")
    return result.stdout

def text(*args):
    return git(*args).decode("utf-8", errors="strict").strip()

def identity(detail):
    commit = detail["sha"]
    need(text("cat-file", "-t", commit) == "commit", "missing pinned commit " + commit)
    raw = git("cat-file", "commit", commit)
    actual = git("hash-object", "-t", "commit", "--stdin", data=raw).decode().strip()
    need(actual == commit, "commit object hash mismatch " + commit)
    need(text("rev-parse", commit + "^{tree}") == detail["tree"], "exact tree mismatch " + commit)
    if "parent" in detail:
        need(text("show", "-s", "--format=%P", commit) == detail["parent"], "exact parent mismatch " + commit)

def fetch_exact(commit):
    need(re.fullmatch(r"[0-9a-f]{40}", commit), "invalid pinned commit")
    print("Read-only fetch", commit, flush=True)
    git("fetch", "--no-tags", "origin", commit)
    need(text("rev-parse", "FETCH_HEAD") == commit, "fetch did not return the pinned commit")

def verified_blob(commit, part):
    path, expected = part["path"], part["blob"]
    need(text("rev-parse", commit + ":" + path) == expected, "immutable evidence path changed: " + path)
    need(text("cat-file", "-t", expected) == "blob", "evidence is not a blob: " + path)
    data = git("cat-file", "blob", expected)
    need(len(data) == part["size"] and sha(data) == part["sha256"] and blob_hash(data) == expected,
         "piece hash/size mismatch: " + path)
    return data

def reassemble(bundle, reader, destination):
    size = 0
    whole = hashlib.sha256()
    with destination.open("xb") as out:
        for part in bundle["parts"]:
            need(part["offset"] == size and Path(part["path"]).name == part["name"], "part name or order mismatch")
            data = reader(part)
            # Independent byte validation, including the unsplit correction.
            need(len(data) == part["size"] and sha(data) == part["sha256"] and blob_hash(data) == part["blob"], "piece changed")
            out.write(data)
            whole.update(data)
            size += len(data)
    need(size == bundle["size"] and whole.hexdigest() == bundle["sha256"], "whole bundle mismatch: " + bundle["name"])

def header(path, bundle):
    prerequisites, heads = [], []
    with path.open("rb") as handle:
        need(handle.readline(512) == b"# v2 git bundle\n", "unexpected bundle format")
        for _ in range(128):
            line = handle.readline(16384)
            need(line and line.endswith(b"\n"), "incomplete bundle header")
            if line == b"\n":
                break
            code, description = line.rstrip(b"\n").split(b" ", 1)
            if code.startswith(b"-"):
                prerequisites.append(code[1:].decode("ascii"))
            else:
                heads.append((code.decode("ascii"), description.decode("ascii")))
        else:
            raise RuntimeError("bundle header exceeds the limit")
    need(prerequisites == [bundle["prerequisite"]] and heads == [(bundle["head"], bundle["ref"])],
         "bundle header does not match locked prerequisite/head/ref")

def validate_lock(lock):
    need(lock["schema"] == 1 and lock["repository"] == REPO and lock["origin"] == ORIGIN and lock["trigger_ref"] == TRIGGER,
         "experiment scope mismatch")
    need(lock["base"]["sha"] == BASE and lock["base"]["tree"] == BASE_TREE, "base lock mismatch")
    need(lock["evidence"] == EVIDENCE, "fixed evidence owner lock mismatch")
    need(lock["target"]["sha"] == TARGET and lock["target"]["tree"] == TARGET_TREE, "candidate lock mismatch")
    need(len(lock["bundles"]) == 8 and len(lock["chain"]) == 29 and len(lock["manifests"]) == 9, "missing or extra bundle/commit/manifest")
    need([b["evidence"] for b in lock["bundles"]] == ["p2","downstream","native","diagnostic","ownership","event","event_audit","startup"], "wrong bundle evidence provenance")
    need([m["evidence"] for m in lock["manifests"]] == ["p2","downstream","downstream","native","diagnostic","ownership","event","event_audit","startup"], "wrong manifest evidence provenance")
    need(lock["source_only"] == {"id": SOURCE_ONLY_ID, "receiptSha256": SOURCE_ONLY_RECEIPT, "files": 251, "bytes": 56542002, "commit": TARGET, "date": "2026-12-06", "siteFingerprint": SOURCE_ONLY_SITE}, "source-only receipt lock mismatch")
    need(len(lock["inputs"]) == 18, "missing immutable build/source inputs")
    previous = BASE
    for record in lock["chain"]:
        need(record["parent"] == previous, "chain is not the exact ordered sole-parent sequence")
        previous = record["sha"]
    need(previous == TARGET and lock["chain"][-1] == lock["target"], "candidate missing from ordered chain")
    previous = BASE
    for bundle in lock["bundles"]:
        need(bundle["prerequisite"] == previous, "bundle prerequisite order mismatch")
        previous = bundle["head"]
    need(previous == TARGET, "bundle sequence does not reach the candidate")

def import_exact(lock, location, evidence_location):
    need(os.environ.get("GITHUB_REPOSITORY") == REPO and os.environ.get("GITHUB_REF") == TRIGGER,
         "not the exact branch-only experiment")
    need(text("rev-parse", "HEAD") == os.environ.get("GITHUB_SHA"), "launcher checkout does not match event SHA")
    need(text("remote", "get-url", "origin") in {ORIGIN, ORIGIN.removesuffix(".git")}, "unexpected source origin")
    need(text("status", "--porcelain") == "", "launcher checkout is not clean")
    validate_lock(lock)
    fetch_exact(BASE)
    identity(lock["base"])
    for owner in ("p2","downstream","native","diagnostic","ownership","event","event_audit","startup"):
        detail=lock["evidence"][owner]
        fetch_exact(detail["sha"])
        identity(detail)
    for record in lock["manifests"]:
        verified_blob(lock["evidence"][record["evidence"]]["sha"], record)
    location.mkdir(parents=True, exist_ok=False)
    for bundle in lock["bundles"]:
        destination = location / bundle["name"]
        evidence_commit = lock["evidence"][bundle["evidence"]]["sha"]
        reassemble(bundle, lambda part: verified_blob(evidence_commit, part), destination)
        header(destination, bundle)
        need(text("cat-file", "-t", bundle["prerequisite"]) == "commit", "missing bundle prerequisite")
        git("bundle", "verify", destination)
        expected = bundle["head"] + " " + bundle["ref"]
        need(text("bundle", "list-heads", destination) == expected, "unlocked advertised ref")
        need(text("bundle", "unbundle", destination) == expected, "imported head mismatch")
        identity(next(record for record in lock["chain"] if record["sha"] == bundle["head"]))
    exact = text("rev-list", "--reverse", "--ancestry-path", BASE + ".." + TARGET).splitlines()
    need(exact == [record["sha"] for record in lock["chain"]], "exact ordered chain mismatch")
    for record in lock["chain"]:
        identity(record)
    identity(lock["target"])
    # Change the disposable local checkout only, not any repository ref.
    git("checkout", "--detach", TARGET)
    need(text("rev-parse", "HEAD") == TARGET and text("rev-parse", "HEAD^{tree}") == TARGET_TREE, "checkout identity mismatch")
    need(text("status", "--porcelain") == "", "candidate checkout is not clean")
    evidence_location.mkdir(parents=True, exist_ok=True)
    (evidence_location / "exact-import.json").write_text(json.dumps({
        "base": lock["base"], "evidence": lock["evidence"], "target": lock["target"],
        "chain": lock["chain"], "bundle_sha256": [bundle["sha256"] for bundle in lock["bundles"]]
    }, indent=2) + "\n")
    print("PASS eight immutable bundles, all locked pieces and twenty-nine exact successor commit/tree/parent identities. Local detached checkout only.", flush=True)

def logged(evidence_location, name, *command):
    print("+", *command, flush=True)
    with (evidence_location / (name + ".log")).open("w") as log:
        process = subprocess.Popen(command, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, bufsize=1)
        for line in process.stdout:
            print(line, end="", flush=True)
            log.write(line)
            log.flush()
        need(process.wait() == 0, name + " failed; experiment is not qualified")

def source_provenance(lock, evidence_location):
    """Verify exact source/build locks before constructing actual guest."""
    for record in lock["inputs"]:
        verified_blob(TARGET, record)
        data = Path(record["path"]).read_bytes()
        need(len(data) == record["size"] and sha(data) == record["sha256"] and blob_hash(data) == record["blob"],
             "checked out locked input/source changed: " + record["path"])
    (evidence_location / "locked-inputs.json").write_text(json.dumps(lock["inputs"], indent=2) + "\n")
    expected = lock["source_only"]
    with tempfile.TemporaryDirectory(prefix="native-offline-startup-source-only-") as temporary:
        site = Path(temporary) / "site"
        javascript = """
import {cp} from 'node:fs/promises';
import {buildOffline} from './tools/offline.mjs';
const [dest,commit,date]=process.argv.slice(1);
await cp('dist',dest,{recursive:true});
await buildOffline(dest,{commit,date});
"""
        subprocess.run(["node", "--input-type=module", "-e", javascript, str(site), TARGET, expected["date"]], check=True)
        receipt = (site / "release.json").read_bytes()
        release = json.loads(receipt)
        need(sha(receipt) == expected["receiptSha256"] and release["id"] == expected["id"] and
             release["commit"] == TARGET and release["date"] == expected["date"] and
             len(release["files"]) == expected["files"] and release["bytes"] == expected["bytes"],
             "source-only release did not reproduce exact reviewed receipt")
        # Existing actual site verifier checks all assets, root/release copies,
        # release identity, and worker bytes; source-only is not full guest.
        spec = importlib.util.spec_from_file_location("pages_ci", Path(".github/scripts/pages_ci.py"))
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        digest = module.site_identity(site, TARGET)
        need(digest == expected["siteFingerprint"], "source-only site identity differs from reviewed source-only fingerprint")
        (evidence_location / "source-only-release.json").write_bytes(receipt)
        (evidence_location / "source-only-site.txt").write_text("site=" + digest + "\n")
    print("PASS exact reviewed source-only receipt and all checked source assets (not a guest)", flush=True)

def require_ownership_receipt(evidence_location, name, example, seen_nonces):
    """Independently validate the actual first fresh guest ownership receipt."""
    log = evidence_location / (name + ".log")
    prefix = "NATIVE_GUEST_READY_RECEIPT "
    records = [json.loads(line[len(prefix):]) for line in log.read_text().splitlines() if line.startswith(prefix)]
    need(len(records) == 1, "Expected exactly one actual first-ready receipt for " + name)
    record = records[0]
    need(isinstance(record, dict), "first-ready record is not an object")
    route = example.rsplit("-", 1)
    need(len(route) == 2 and record.get("phase") == "/".join(route) + " width 390 starter",
         "not the exact first fresh guest starter phase")
    guest = record.get("guest")
    need(isinstance(guest, dict) and guest.get("commandReady") is True and
         isinstance(guest.get("transcript"), str) and "LAB_READY" in guest["transcript"] and
         "FOUNDRY_NATIVE_WORKER_LAUNCH_V3" in guest["transcript"], "missing actual retained guest transcript/ready control")
    diagnostics = guest.get("diagnostics")
    need(isinstance(diagnostics, dict) and diagnostics.get("ready") is True, "actual guest diagnostics missing")
    boot = diagnostics.get("boot")
    integer = lambda value: type(value) is int
    need(isinstance(boot, dict) and integer(boot.get("shellReadyAt")) and integer(boot.get("startedAt")) and
         0 <= boot["startedAt"] <= boot["shellReadyAt"] and boot.get("error") is None, "missing actual boot timing")
    lifecycle = diagnostics.get("startup")
    need(isinstance(lifecycle, dict) and lifecycle.get("kind") == "native-startup" and
         lifecycle.get("expectedVersion") == "3" and lifecycle.get("launched") is True and
         lifecycle.get("available") is True and lifecycle.get("reason") == "worker-marker-observed" and
         lifecycle.get("lastMarker") == "3", "actual one-time worker startup observation missing")
    init_started, init_finished, init_elapsed, init_deadline = (lifecycle.get(key) for key in
        ("hostStartedAt","hostFinishedAt","elapsedMs","deadline"))
    need(all(integer(value) for value in (init_started,init_finished,init_elapsed,init_deadline)) and
         boot["shellReadyAt"] <= init_started <= init_finished < init_deadline == init_started + 60000 and
         0 <= init_elapsed == init_finished-init_started < 60000 and init_finished < boot["shellReadyAt"] + 60000,
         "actual separate worker startup clock or finite maximum invalid")
    initial_observations = lifecycle.get("observations")
    init_attempts = lifecycle.get("attempts")
    need(isinstance(initial_observations, list) and integer(init_attempts) and
         1 <= init_attempts <= 128 and len(initial_observations) == init_attempts,
         "actual bounded startup observation count inconsistent")
    cursor = init_started
    for item in initial_observations:
        need(isinstance(item, dict) and integer(item.get("hostAt")) and integer(item.get("hostAfter")) and
             cursor <= item["hostAt"] <= item["hostAfter"] <= init_finished and
             item.get("marker") in ("expected","empty","not-found","error"),
             "actual startup marker observation impossible or outside bound")
        cursor = item["hostAfter"]
    initial_matching = [item for item in initial_observations if item["marker"] == "expected"]
    need(len(initial_matching) == 1 and initial_matching[0] is initial_observations[-1],
         "startup has no exact final marker observation")
    for key,marker_outcome in (("missingReads","not-found"),("readErrors","error")):
        need(integer(lifecycle.get(key)) and lifecycle[key] == sum(item["marker"] == marker_outcome for item in initial_observations),
             "actual startup marker count inconsistent")
    requests = diagnostics.get("requests")
    need(isinstance(requests, list) and len(requests) == 1 and isinstance(requests[0], dict),
         "expected one actual first-request observation in a fresh guest")
    observed = requests[0]
    receipt = observed.get("probeReceipt")
    nonce = observed.get("id")
    need(isinstance(nonce, str) and re.fullmatch(r"[0-9a-f]{32}", nonce) and nonce not in seen_nonces,
         "actual nonce malformed or reused across fresh guest logs")
    need(isinstance(receipt, dict) and observed.get("kind") == "native-readiness" and observed.get("available") is True and
         observed.get("reason") == "matching-worker-receipt-observed" and observed.get("example") == example and
         observed.get("mode") == "starter" and observed.get("expectedVersion") == "3" and
         observed.get("probeCreated") is True and receipt.get("kind") == "probe-receipt" and
         receipt.get("id") == nonce and receipt.get("example") == example and receipt.get("file") == "main.c" and
         receipt.get("mode") == observed["mode"] and receipt.get("version") == observed["expectedVersion"] and
         receipt.get("marker") == "3", "actual first guest did not confirm exact current starter ownership")
    inode = receipt.get("inode")
    need(isinstance(inode, dict) and all(isinstance(inode.get(key), str) and re.fullmatch(r"[0-9]{1,24}", inode[key]) for key in ("device","number")),
         "actual guest probe inode identity missing")
    startup = receipt.get("startup")
    need(isinstance(startup, dict), "actual guest startup timestamp missing")
    imports = startup.get("moduleImports")
    modules = ["json","os","selectors","signal","stat","re","shutil","subprocess","tempfile","pathlib"]
    need(isinstance(imports, list) and len(imports) == len(modules) and all(
         isinstance(item, dict) and item.get("module") == module for item,module in zip(imports,modules)),
         "actual interpreter stage receipt missing or reordered")
    stamps = [startup.get("scriptEntry"), *imports, startup.get("importsComplete"), startup.get("started"),
              startup.get("markerBefore"), startup.get("markerPublished"), receipt.get("ackBefore")]
    need(all(isinstance(stamp, dict) and all(isinstance(stamp.get(key), str) and re.fullmatch(r"[0-9]{1,24}", stamp[key]) for key in ("monotonicNs","wallNs")) for stamp in stamps),
         "actual guest startup/publication/ack timestamp missing")
    monotonic = [int(stamp["monotonicNs"]) for stamp in stamps]
    need(monotonic == sorted(monotonic), "actual guest monotonic receipt chronology invalid")
    started, finished, elapsed = (observed.get(key) for key in ("hostStartedAt","hostFinishedAt","elapsedMs"))
    need(all(integer(value) for value in (started,finished,elapsed)) and
         init_finished <= started <= finished and 0 <= finished-started == elapsed < 30000,
         "actual host chronology or unchanged 30-second readiness duration invalid")
    observations = observed.get("observations")
    attempts, probe_reads = observed.get("attempts"), observed.get("probeReads")
    need(isinstance(observations, list) and integer(attempts) and integer(probe_reads) and
         1 <= attempts <= 64 and len(observations) == attempts == probe_reads,
         "actual bounded per-attempt observation count inconsistent")
    previous = started
    marker_outcomes = ("expected","unexpected","not-found","timeout","error")
    probe_outcomes = ("matching-receipt","awaiting-worker","oversized","invalid-receipt","read-error")
    for item in observations:
        need(isinstance(item, dict) and integer(item.get("hostAt")) and integer(item.get("hostAfter")) and
             previous <= item["hostAt"] <= item["hostAfter"] <= finished and
             item.get("marker") in marker_outcomes and item.get("probe") in probe_outcomes,
             "actual host observation was out of the bounded request interval or impossible")
        previous = item["hostAfter"]
    matching = [item for item in observations if item["probe"] == "matching-receipt"]
    need(len(matching) == 1 and matching[0] is observations[-1], "actual matching receipt must complete the final observation")
    counts = {
        "missingReads": sum(item["marker"] == "not-found" for item in observations),
        "timeoutReads": sum(item["marker"] == "timeout" for item in observations),
        "otherReadErrors": sum(item["marker"] == "error" for item in observations),
        "wrongVersionReads": sum(item["marker"] == "unexpected" for item in observations),
        "probeInvalidReads": sum(item["probe"] in ("oversized","invalid-receipt") for item in observations),
        "probeReadErrors": sum(item["probe"] == "read-error" for item in observations),
    }
    need(all(integer(observed.get(key)) and observed[key] == value for key,value in counts.items()),
         "actual per-attempt outcome counters do not match observations")
    events = diagnostics.get("shareEvents")
    need(isinstance(events, list) and 3 <= len(events) <= 128, "actual host 9p event receipt unavailable")
    # The marker is guest-created; the probe is host-created, guest-written.
    # These clocks are exclusively the browser host clock. Guest monotonic
    # ordering above is checked independently, never cross-clock compared.
    marker = "foundry-native-example-v3.ready"
    probe = "foundry-native-example-" + nonce + ".probe"
    marker_create, marker_write, probe_write = [], [], []
    for index,event in enumerate(events):
        need(isinstance(event, dict) and integer(event.get("hostAt")) and integer(event.get("detail")) and
             boot["startedAt"] <= event["hostAt"] <= matching[0]["hostAfter"],
             "actual 9p event is outside boot-to-observed-ack chronology")
        kind,path = event.get("kind"),event.get("name")
        if kind == "9p-create" and path == marker:
            need(event["detail"] >= 0, "invalid marker parent inode event")
            marker_create.append((index,event["hostAt"]))
        elif kind == "9p-write-end" and path == marker:
            need(event["detail"] == 1, "actual v3 marker write was not one byte")
            marker_write.append((index,event["hostAt"]))
        elif kind == "9p-write-end" and path == probe:
            need(event["detail"] > 0 and started <= event["hostAt"] <= matching[0]["hostAfter"],
                 "actual nonce-specific probe write outside request ownership window")
            probe_write.append((index,event["hostAt"]))
        else:
            raise RuntimeError("unrelated or guest-created nonce probe event in first fresh guest")
    need(len(marker_create) == 1 and marker_write and probe_write, "actual marker/probe creation/write evidence not observed")
    # Compare both actual ordered event position and host callback timestamp.
    create_index, create_at = marker_create[0]
    need(all(index > create_index and at >= create_at for index,at in marker_write) and
         all(index > max(i for i,_ in marker_write) and at >= max(t for _,t in marker_write) for index,at in probe_write),
         "actual marker-create/marker-write/probe-write chronology reversed")
    need(all(at <= initial_matching[0]["hostAfter"] for _,at in marker_write) and
         all(at >= init_finished for _,at in probe_write),
         "worker marker was not actually published/observed before private nonce ownership")
    marker_hints, marker_reads, marker_waits = (lifecycle.get(key) for key in
        ("markerWriteHints","markerWakeReads","markerWakeWaits"))
    # Millisecond timestamps can tie at observer registration/disposal; only
    # the strictly interior callbacks are unambiguously in the lifecycle.
    interior = sum(init_started < at < init_finished for _,at in marker_write)
    inclusive = sum(init_started <= at <= init_finished for _,at in marker_write)
    need(all(integer(value) for value in (marker_hints,marker_reads,marker_waits)) and
         min(8,interior) <= marker_hints <= min(8,inclusive) and 0 <= marker_hints <= 8 and
         0 <= marker_reads <= min(marker_hints,init_attempts) and
         0 <= marker_waits <= min(marker_reads,init_attempts-1),
         "actual worker marker wake counters contradict raw lifecycle events")
    # This successor consumes the same actual write-end callbacks recorded in
    # shareEvents. A hint never substitutes for the read receipt above. Check the
    # bounded counters against the raw exact nonce events, not inferred startup.
    hints, wake_reads, wake_waits = (observed.get(key) for key in
                                     ("probeWriteHints", "probeWakeReads", "probeWakeWaits"))
    need(all(integer(value) for value in (hints, wake_reads, wake_waits)) and
         hints == min(8, len(probe_write)) and 1 <= hints <= 8 and
         0 <= wake_reads <= min(hints, probe_reads) and 0 <= wake_waits <= min(wake_reads, attempts-1),
         "actual event wake counters do not match bounded exact nonce writes/reads")
    seen_nonces.add(nonce)
    (evidence_location / (name + "-ownership-receipt.json")).write_text(json.dumps(record, indent=2) + "\n")
    print("PASS actual one-time startup, staged interpreter and independent live worker ownership/9p event receipts " + name, flush=True)


def qualify(lock, evidence_location):
    need(os.environ.get("GITHUB_REPOSITORY") == REPO and os.environ.get("GITHUB_REF") == TRIGGER, "wrong experiment branch")
    need(text("rev-parse", "HEAD") == TARGET and text("rev-parse", "HEAD^{tree}") == TARGET_TREE, "wrong exact candidate")
    need(text("status", "--porcelain") == "", "candidate checkout changed")
    evidence_location.mkdir(parents=True, exist_ok=True)
    logged(evidence_location, "source-bundle", "python3", "tools/build_browser_linux.py", "--check")
    source_provenance(lock, evidence_location)
    logged(evidence_location, "build-full-guest", "npm", "run", "build")
    need(text("diff", "--name-only") == "", "generated build changed tracked source")
    (evidence_location / "release.json").write_bytes(Path(".build/site/release.json").read_bytes())
    site = subprocess.check_output(["python3", ".github/scripts/pages_ci.py", "fingerprint"], text=True).strip()
    need(re.fullmatch(r"site=[0-9a-f]{64}", site), "invalid generated site receipt")
    (evidence_location / "site-before.txt").write_text(site + "\n")
    first_failure = None
    seen_nonces = set()
    try:
        logged(evidence_location, "host-native", "python3", "tests/native-example-worker.py")
        logged(evidence_location, "host-rollout-native", "python3", "tests/native-rollout-worker.py")
        logged(evidence_location, "controlled-exchange", "node", "tests/native-exchange.cjs")
        logged(evidence_location, "host-new-summary", "node", "tests/native-rollout-summary.cjs")
        logged(evidence_location, "exact-shared-runtime", "node", "tests/shared-runtime-audit.cjs")
        logged(evidence_location, "source-browser-pilot", "node", "tests/native-lesson-browser.cjs")
        logged(evidence_location, "source-browser-rollout", "node", "tests/native-rollout-browser.cjs")
        # Same sequential fresh guest order as the actual previous failed
        # diagnostic-less run. New candidate collects first-ready and failure
        # receipts, never retries a learner program after a failure.
        logged(evidence_location, "guest-online-pilot-v3", "node", "tests/native-lesson-guest.cjs")
        require_ownership_receipt(evidence_location, "guest-online-pilot-v3", "files-bytes-1", seen_nonces)
        logged(evidence_location, "guest-online-rollout-v3", "node", "tests/native-rollout-guest.cjs")
        require_ownership_receipt(evidence_location, "guest-online-rollout-v3", "os-mapping-1", seen_nonces)
        logged(evidence_location, "guest-offline-pilot-v3", "node", "tests/native-lesson-guest.cjs", "--offline")
        require_ownership_receipt(evidence_location, "guest-offline-pilot-v3", "files-bytes-1", seen_nonces)
        logged(evidence_location, "guest-offline-rollout-v3", "node", "tests/native-rollout-guest.cjs", "--offline")
        require_ownership_receipt(evidence_location, "guest-offline-rollout-v3", "os-mapping-1", seen_nonces)
    except Exception as failure:
        first_failure = failure
        (evidence_location / "first-test-failure.txt").write_text(str(failure) + "\n")
    finally:
        # The exact current site identity is a distinct check even if a guest
        # assertion fails. Do not hide the first failure with a cleanup error.
        try:
            after = subprocess.check_output(["python3", ".github/scripts/pages_ci.py", "verify-site"], text=True,
                                            env={**os.environ, "EXPECTED_SITE": site.removeprefix("site=")}).strip()
            need(after == site, "site changed during guest experiment")
            (evidence_location / "site-after.txt").write_text(after + "\n")
            need(text("diff", "--name-only") == "", "tracked source changed during experiment")
        except Exception as integrity_failure:
            (evidence_location / "site-after-failure.txt").write_text(str(integrity_failure) + "\n")
            print("Post-test site verification failed: " + str(integrity_failure), flush=True)
            if first_failure is None:
                first_failure = integrity_failure
    if first_failure is not None:
        raise first_failure
    print("PASS exact actual v3 full-site eleven native lesson routes online and fresh saved offline guest evidence. Not a deployment or canonical release gate.", flush=True)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=("import", "qualify"))
    parser.add_argument("--lock", type=Path, required=True)
    parser.add_argument("--lock-sha256", required=True)
    parser.add_argument("--staging", type=Path, required=True)
    parser.add_argument("--evidence-dir", type=Path, required=True)
    args = parser.parse_args()
    raw = args.lock.read_bytes()
    need(sha(raw) == args.lock_sha256, "locked input bytes changed")
    lock = json.loads(raw)
    validate_lock(lock)
    if args.action == "import":
        import_exact(lock, args.staging.resolve(), args.evidence_dir.resolve())
    else:
        qualify(lock, args.evidence_dir.resolve())

if __name__ == "__main__":
    main()
