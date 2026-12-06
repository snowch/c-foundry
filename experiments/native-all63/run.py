#!/usr/bin/env python3
"""Read-only exact-source QA; no remote mutation, deployment or release claim."""
from pathlib import Path
import argparse
import hashlib
import importlib.util
import json
import os
import re
import shutil
import subprocess
import tempfile

REPO = "snowch/c-foundry"
ORIGIN = "https://github.com/snowch/c-foundry.git"
TRIGGER = 'refs/heads/experiment/216-native-all63'
BASE = 'cda543055b36840c1630209bb026e9f912623132'
BASE_TREE = '4f363c7f7638aa261f6a720cbe11b42e52d1a96e'
EVIDENCE = {'p2': {'sha': '6dc85b4b963e9919c1ca9c96af4f13b9e81fcf69', 'tree': '8dd9669e788093dba798be8fd63d6041aa5f47ce'}, 'downstream': {'sha': '4253727f9f132bbe1ac46c47032240b7ad334b97', 'tree': '617b1ae0e20ea38d7e31608990525ef83d1659cc'}, 'native': {'sha': 'ae31cfde90182fcdc67580ba861acb4a5b578df7', 'tree': 'aefbd2c64767adfdbf786aae6bb20f7bcb460cb3'}, 'diagnostic': {'sha': 'a49161d7a55771e3c9fe27cbc29dc32a25c3c4af', 'tree': '29635ffc9a40884e6f9962ddf8f147c7a177e396'}, 'ownership': {'sha': '5737a0bd6836ff69dc3ce04d12a410e53693c8b8', 'tree': 'fe32740f3288ca4cc0c3e1513cf8879dec456963'}, 'event': {'sha': 'ccf511af6048a9d5d39e053413fab1097a9d6fcb', 'tree': '9189a96762590424d23b561784a8fcb5bfdd4034'}, 'event_audit': {'sha': 'bd343fbe680bbf8919ded31f954f689ff7b3fbdd', 'tree': '565950ec5256883eda3b7610c587b339baab0c09'}, 'startup': {'sha': '3ef774766013b7defb7e410a650560ad53333809', 'tree': '4910cb9a8452d42b389f1111459681183713bca8'}, 'v4_prepared': {'sha': 'bb98c67369e1fbc2461a2cbc8660ac56e63ef923', 'tree': '4601b0a382852ac484a4bf66b98b6a673c70d68c'}, 'all63': {'sha': 'f387f40fa62e05c9deaa96726d905af03e6a8101', 'tree': '55731ccfd2dba46aaa18dfd91496e826df52cf44'}, 'all63_raw': {'sha': 'f573216ad7041c7ae9822deb8eb449cf2fe825c1', 'tree': '436c82d3d1b4119bf8d87887a51a3b132ae20233'}, 'all63_combined': {'sha': '853d330ca4dcd6cdfc39487d12f550b8963ef269', 'tree': '1bdce59742a91c462740e12aa1e65a7e6c97ca0d'}}
TARGET = 'fcf6bc3c6e6b2b522639fe79f6043afabc798715'
TARGET_TREE = '9a8f4756280b4322395e056bfb046c7840dca9bf'
SOURCE_ONLY_ID = '7939752848c1897a848880494b8188a9802be1ad59cb9abfee78ac6a7bd5ec4b'
SOURCE_ONLY_RECEIPT = '6d3ff5137ac960bbd59e2d14bf3974a299a106f17dba1c5fb72b9c62428b2aa5'
SOURCE_ONLY_SITE = '4015ce7498a023794dae539837bc04798bafbe91073dec854fc5158016021c94'
BUNDLE_OWNERS = ['p2', 'downstream', 'native', 'diagnostic', 'ownership', 'event', 'event_audit', 'startup', 'v4_prepared', 'v4_prepared', 'all63', 'all63_raw', 'all63_combined']
MANIFEST_OWNERS = ['p2', 'downstream', 'downstream', 'native', 'diagnostic', 'ownership', 'event', 'event_audit', 'startup', 'v4_prepared', 'v4_prepared', 'v4_prepared', 'all63', 'all63_raw', 'all63_combined']
GROUPS = {'prior20': [{'key': 'pilot', 'script': 'tests/native-lesson-guest.cjs', 'family': 'pilot', 'routes': [{'id': 'files-bytes-1', 'file': 'main.c'}, {'id': 'typed-transactions-2', 'file': 'main.c'}, {'id': 'reliability-1', 'file': 'main.c'}], 'args': []}, {'key': 'rollout', 'script': 'tests/native-rollout-guest.cjs', 'family': 'rollout', 'routes': [{'id': 'os-mapping-1', 'file': 'main.c'}, {'id': 'os-mapping-2', 'file': 'main.c'}, {'id': 'threads-1', 'file': 'main.c'}, {'id': 'threads-2', 'file': 'main.c'}, {'id': 'threads-3', 'file': 'main.c'}, {'id': 'coordination-1', 'file': 'main.c'}, {'id': 'coordination-2', 'file': 'queue.h'}, {'id': 'coordination-3', 'file': 'main.c'}], 'args': []}, {'key': 'ne2', 'script': 'tests/native-ne2-guest.cjs', 'family': 'ne2', 'routes': [{'id': 'persistence-3', 'file': 'main.c'}, {'id': 'persistence-4', 'file': 'main.c'}, {'id': 'persistence-6', 'file': 'main.c'}, {'id': 'recovery-4', 'file': 'main.c'}, {'id': 'concurrent-storage-1', 'file': 'main.c'}, {'id': 'concurrent-storage-2', 'file': 'main.c'}, {'id': 'concurrent-storage-3', 'file': 'main.c'}, {'id': 'concurrent-storage-4', 'file': 'main.c'}, {'id': 'maintenance-2', 'file': 'main.c'}], 'args': []}], 'ne3': [{'key': 'ne3', 'script': 'tests/native-advanced-guest.cjs', 'family': 'advanced', 'routes': [{'id': 'ship-5', 'file': 'main.c'}, {'id': 'ship-6', 'file': 'main.c'}, {'id': 'ship-7', 'file': 'main.c'}, {'id': 'c-guarantees-8', 'file': 'main.c'}, {'id': 'c-guarantees-9', 'file': 'main.c'}, {'id': 'c-guarantees-10', 'file': 'main.c'}, {'id': 'portable-c-1', 'file': 'main.c'}, {'id': 'portable-c-4', 'file': 'main.c'}, {'id': 'portable-c-9', 'file': 'main.c'}, {'id': 'hardening-tinydb-2', 'file': 'main.c'}], 'args': ['--package=3'], 'package': 3, 'mutablePaths': 15}], 'ne4': [{'key': 'ne4', 'script': 'tests/native-advanced-guest.cjs', 'family': 'advanced', 'routes': [{'id': 'os-processes-1', 'file': 'main.c'}, {'id': 'os-processes-2', 'file': 'main.c'}, {'id': 'os-fd-io-1', 'file': 'main.c'}, {'id': 'os-fd-io-2', 'file': 'main.c'}, {'id': 'os-readiness-1', 'file': 'main.c'}, {'id': 'os-readiness-2', 'file': 'main.c'}, {'id': 'os-readiness-3', 'file': 'main.c'}, {'id': 'os-ipc-2', 'file': 'main.c'}, {'id': 'os-ipc-3', 'file': 'main.c'}, {'id': 'os-loopback-1', 'file': 'main.c'}, {'id': 'os-loopback-2', 'file': 'main.c'}, {'id': 'os-loopback-3', 'file': 'main.c'}], 'args': ['--package=4'], 'package': 4, 'mutablePaths': 22}], 'ne5': [{'key': 'ne5', 'script': 'tests/native-advanced-guest.cjs', 'family': 'advanced', 'routes': [{'id': 'atomics-1', 'file': 'main.c'}, {'id': 'atomics-2', 'file': 'main.c'}, {'id': 'atomics-3', 'file': 'main.c'}, {'id': 'atomics-4', 'file': 'main.c'}, {'id': 'multi-client-1', 'file': 'main.c'}, {'id': 'multi-client-3', 'file': 'queue.h'}, {'id': 'isolation-1', 'file': 'main.c'}], 'args': ['--package=5'], 'package': 5, 'mutablePaths': 13}], 'ne6': [{'key': 'ne6', 'script': 'tests/native-advanced-guest.cjs', 'family': 'advanced', 'routes': [{'id': 'typed-transactions-1', 'file': 'main.c'}, {'id': 'typed-transactions-3', 'file': 'main.c'}, {'id': 'bounded-coordinator-1', 'file': 'main.c'}, {'id': 'bounded-coordinator-2', 'file': 'main.c'}, {'id': 'bounded-coordinator-3', 'file': 'main.c'}, {'id': 'snapshot-workers-1', 'file': 'main.c'}, {'id': 'snapshot-workers-2', 'file': 'main.c'}], 'args': ['--package=6'], 'package': 6, 'mutablePaths': 194}], 'ne7': [{'key': 'ne7', 'script': 'tests/native-advanced-guest.cjs', 'family': 'advanced', 'routes': [{'id': 'service-frames-1', 'file': 'main.c'}, {'id': 'service-frames-2', 'file': 'main.c'}, {'id': 'service-frames-3', 'file': 'main.c'}, {'id': 'local-db-service-1', 'file': 'main.c'}, {'id': 'local-db-service-2', 'file': 'main.c'}, {'id': 'local-db-service-3', 'file': 'main.c'}, {'id': 'local-db-service-4', 'file': 'main.c'}], 'args': ['--package=7'], 'package': 7, 'mutablePaths': 172}]}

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
    need(len(lock["bundles"]) == 13 and len(lock["chain"]) == 47 and len(lock["manifests"]) == 15, "missing or extra bundle/commit/manifest")
    need([b["evidence"] for b in lock["bundles"]] == BUNDLE_OWNERS, "wrong bundle evidence provenance")
    need([m["evidence"] for m in lock["manifests"]] == MANIFEST_OWNERS, "wrong manifest evidence provenance")
    need(lock["source_only"] == {"id": SOURCE_ONLY_ID, "receiptSha256": SOURCE_ONLY_RECEIPT, "files": 258, "bytes": 56766943, "commit": TARGET, "date": "2026-12-06", "siteFingerprint": SOURCE_ONLY_SITE}, "source-only receipt lock mismatch")
    need(len(lock["inputs"]) == 55, "missing immutable build/source inputs")
    need(lock["groups"] == GROUPS, "exact group/suite coverage lock mismatch")
    routes = [r["id"] for suites in GROUPS.values() for suite in suites for r in suite["routes"]]
    need(len(routes) == len(set(routes)) == 63 and
         not set(routes) & {"multi-client-2","isolation-2","isolation-3","files-bytes-7","ship-8"},
         "worked-route union mismatch")
    variants=lock["host_variants"]
    need(isinstance(variants,list) and len(variants)==129 and len({(x["example"],x["variant"]) for x in variants})==129,
         "fixed independent host variant inventory mismatch")
    need({x["example"] for x in variants}=={r["id"] for g,suites in GROUPS.items() if g!="prior20" for suite in suites for r in suite["routes"]},
         "fixed host route union mismatch")
    prior_ids={r["id"] for suite in GROUPS["prior20"] for r in suite["routes"]}
    prior_cards=lock["prior_cards"]
    need(isinstance(prior_cards,list) and len(prior_cards)==40 and
         {(x["example"],x["slot"]) for x in prior_cards}=={(id,slot) for id in prior_ids for slot in ("starter","current")},
         "fixed prior20 literal card inventory mismatch")
    primary_variants=[x for x in variants if x["variant"] in ("starter","edited")]
    need(len(primary_variants)==86 and {(x["example"],x["variant"]) for x in primary_variants}==
         {(id,variant) for id in set(routes)-prior_ids for variant in ("starter","edited")},
         "fixed advanced literal card inventory mismatch")
    for x in [*prior_cards,*primary_variants]:
        need(isinstance(x.get("stdout"),str) and type(x.get("exit")) is int and
             isinstance(x.get("presentation"),str) and bool(x["presentation"]) and "\n" not in x["presentation"],
             "missing fixed exact literal raw/presentation expectation")
        if "sourceSha256" in x:
            need(re.fullmatch(r"[0-9a-f]{64}",x["sourceSha256"]) and x["file"] in ("main.c","queue.h"),
                 "fixed card selected-source identity mismatch")
    need({(x["example"],x["slot"]) for x in prior_cards if "sourceSha256" in x}==
         {(r["id"],slot) for suite in GROUPS["prior20"] if suite["family"]=="ne2" for r in suite["routes"] for slot in ("starter","current")},
         "fixed NE2 source/hash card inventory mismatch")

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
    for owner in EVIDENCE:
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
    print("PASS thirteen immutable bundles, all locked pieces and forty-seven exact successor commit/tree/parent identities. Local detached checkout only.", flush=True)

def logged(evidence_location, name, *command):
    print("+", *command, flush=True)
    with (evidence_location / (name + ".log")).open("w") as log:
        process = subprocess.Popen(command, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, bufsize=1)
        for line in process.stdout:
            print(line, end="", flush=True)
            log.write(line)
            log.flush()
        need(process.wait() == 0, name + " failed; experiment is not qualified")

def source_provenance(lock, evidence_location, keep_preview=False):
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
        if keep_preview:
            preview = Path(".build/site")
            need(not preview.exists(), "unexpected pre-existing generated site")
            preview.parent.mkdir(parents=True, exist_ok=True)
            shutil.copytree(site, preview)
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
         "FOUNDRY_NATIVE_WORKER_LAUNCH_V4" in guest["transcript"], "missing actual retained guest transcript/ready control")
    diagnostics = guest.get("diagnostics")
    need(isinstance(diagnostics, dict) and diagnostics.get("ready") is True, "actual guest diagnostics missing")
    boot = diagnostics.get("boot")
    integer = lambda value: type(value) is int
    need(isinstance(boot, dict) and integer(boot.get("shellReadyAt")) and integer(boot.get("startedAt")) and
         0 <= boot["startedAt"] <= boot["shellReadyAt"] and boot.get("error") is None, "missing actual boot timing")
    lifecycle = diagnostics.get("startup")
    need(isinstance(lifecycle, dict) and lifecycle.get("kind") == "native-startup" and
         lifecycle.get("expectedVersion") == "4" and lifecycle.get("launched") is True and
         lifecycle.get("available") is True and lifecycle.get("reason") == "worker-marker-observed" and
         lifecycle.get("lastMarker") == "4", "actual one-time worker startup observation missing")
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
         observed.get("mode") == "starter" and observed.get("expectedVersion") == "4" and
         observed.get("probeCreated") is True and receipt.get("kind") == "probe-receipt" and
         receipt.get("id") == nonce and receipt.get("example") == example and receipt.get("file") == "main.c" and
         receipt.get("mode") == observed["mode"] and receipt.get("version") == observed["expectedVersion"] and
         receipt.get("action") == "run" and receipt.get("compiler") == "gcc" and
         receipt.get("marker") == "4", "actual first guest did not confirm exact current starter ownership")
    inode = receipt.get("inode")
    need(isinstance(inode, dict) and all(isinstance(inode.get(key), str) and re.fullmatch(r"[0-9]{1,24}", inode[key]) for key in ("device","number")),
         "actual guest probe inode identity missing")
    startup = receipt.get("startup")
    need(isinstance(startup, dict), "actual guest startup timestamp missing")
    imports = startup.get("moduleImports")
    modules = ["json","base64","hashlib","sys","os","selectors","signal","stat","re","shutil","subprocess","tempfile","pathlib"]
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
    marker = "foundry-native-example-v4.ready"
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
            need(event["detail"] == 1, "actual v4 marker write was not one byte")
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



def route_name(example):
    chapter, topic = example.rsplit("-", 1)
    return chapter + "/" + topic


def suite_runs(group):
    need(group in GROUPS, "unknown actual qualification lane")
    for offline in (False, True):
        for suite in GROUPS[group]:
            yield suite, offline, "guest-" + suite["key"] + ("-offline" if offline else "-online")


def card_expectation(lock, suite, example, slot):
    """Literal independent expectations; no inference from observed guest text."""
    if suite["family"]=="advanced":
        variant="starter" if slot=="starter" else "edited"
        matches=[x for x in lock["host_variants"] if x["example"]==example and x["variant"]==variant]
        need(len(matches)==1 and matches[0]["build"] is True,"missing recognized advanced card expectation")
        return {**matches[0],"stderr":""}
    matches=[x for x in lock["prior_cards"] if x["example"]==example and x["slot"]==slot]
    need(len(matches)==1,"missing recognized prior20 card expectation")
    return matches[0]


def verify_card(card, want, slot, seen_runs):
    """Exact concatenated DOM text contract from the pinned source test scripts.

    No synthetic positive claim: card text must be present in the actual raw
    suite log. Known successful output is completely matched, not substrings.
    V4 reports a 12-hex display prefix, not a full per-run request nonce.
    """
    heading="Starter" if slot=="starter" else "Edited / current source"
    need(card.startswith(heading),"actual card heading missing or reordered")
    rest=card[len(heading):]
    compiler=want.get("compiler")
    if compiler:
        match=re.match(r"Compiler: "+re.escape(compiler)+r" — ([^\n]{1,240}?)(?=Run [0-9a-f]{12} · )",rest)
        need(match is not None and match[1].startswith(compiler+" "),"actual compiler identity/version missing or wrong")
        rest=rest[match.end():]
    run_prefix=None
    if "sourceSha256" in want:
        match=re.match(r"Run ([0-9a-f]{12}) · "+re.escape(want["file"])+
                       r" · source SHA-256 "+re.escape(want["sourceSha256"]),rest)
        need(match is not None,"actual card selected source file/hash/run identity missing or wrong")
        run_prefix=match[1]
        need(run_prefix not in seen_runs,"duplicate actual card run display identity")
        seen_runs.add(run_prefix)
        rest=rest[match.end():]
    presentation=want["presentation"]
    stdout=want["stdout"];stderr=want["stderr"]
    if presentation=="schedule-bounded":
        # This program actually measures scheduling. Require the same canonical
        # count in summary and stderr, bounded by completed updates, not a fixed
        # arbitrary scheduling outcome.
        match=re.fullmatch(r".*stderrobserved_busy_attempts=(0|[1-9][0-9]{0,3})\n",rest,re.DOTALL)
        need(match is not None and int(match[1])<=want["busyMax"],"actual busy observation missing or out of workload bound")
        count=match[1]
        presentation="Completed updates: "+str(want["busyMax"])+" · forced busy attempts: 1 · observed busy attempts (this schedule): "+count
        stderr="observed_busy_attempts="+count+"\n"
    exit_label=want.get("exitLabel","completed" if want["exit"]==0 else "nonzero program exit")
    expected=(presentation+"Program exit "+str(want["exit"])+" · "+exit_label+
              "Actual program outputstdout"+(stdout or "(empty)")+"stderr"+(stderr or "(empty)"))
    # No extra lines, unassociated/stale headings, truncation, unexpected
    # compiler diagnostics, or unrelated output can masquerade as this card.
    need(rest==expected,"actual card literal streams/status/presentation mismatch")
    return {"sha256":sha(card.encode()),"runDisplayPrefix":run_prefix}


def require_route_coverage(lock, evidence_location, name, suite, offline, seen_runs=None):
    """Strict ordered raw card and suite-completion gate; no marker-only pass."""
    seen_runs=set() if seen_runs is None else seen_runs
    raw=(evidence_location/(name+".log")).read_text()
    need(raw.endswith("\n"),"truncated actual suite log")
    lines=raw[:-1].split("\n")
    family=suite["family"]
    if family=="pilot":
        prefix="PASS full guest live native pair "
        final="PASS mutable guest source tree unchanged after pilot runs"+(" in fresh saved offline copy" if offline else "")
    elif family=="rollout":
        prefix="PASS actual full guest "
        final="PASS private header rebuild/compile failure/repair and original mutable guest source tree preserved"+(" in fresh offline guest" if offline else "")
    elif family=="ne2":
        prefix="PASS actual v4 guest "
        final="PASS actual v4 guest mutable workspace preserved, all nine routes"+(" fresh full offline" if offline else " online")
    else:
        need(family=="advanced","unrecognized fixed suite")
        prefix="PASS actual v4 NE"+str(suite["package"])+" "
        final=("PASS actual v4 guest "+str(len(suite["routes"]))+" routes "+
               ("fresh saved offline" if offline else "online")+"; original mutable files "+
               str(suite["mutablePaths"])+" preserved. Raw CP results are not checkpoint qualification.")
    # Actual suites emit one startup/ownership receipt before the first
    # measured pair; the completion marker is last after negative controls
    # and mutable-tree verification. The separate startup oracle still
    # validates all the contents and timing of that receipt.
    ready=[i for i,line in enumerate(lines) if line.startswith("NATIVE_GUEST_READY_RECEIPT ")]
    need(ready==[0],"missing/reordered/duplicate first actual readiness receipt for "+name)
    need(not any(line.startswith("NATIVE_GUEST_FAILURE_DIAGNOSTIC") for line in lines),
         "actual failure diagnostic present in claimed successful suite "+name)
    expected=[]
    for width in ((390,) if offline else (390,768)):
        for item in suite["routes"]:
            route=route_name(item["id"])
            marker=prefix+route+(" "+item["file"] if family=="rollout" else "")+" width "+str(width)
            expected.append((marker,item["id"],route,width))
    observed=[(i,line) for i,line in enumerate(lines) if line.startswith("PASS ")]
    need([line for _,line in observed]==[row[0] for row in expected]+[final] and observed[0][0]==1 and observed[-1][0]==len(lines)-1,
         "actual canonical route/width order or final completion mismatch for "+name)
    rows=[]
    for index,(_,example,route,width) in enumerate(expected):
        start=observed[index][0]+1;end=observed[index+1][0]
        block="\n".join(lines[start:end])
        delimiter="\nEdited / current source"
        need(block.startswith("Starter") and block.count(delimiter)==1,
             "missing/duplicated/reordered actual starter/edited raw cards for "+route)
        starter,separated=block.split(delimiter,1)
        current="Edited / current source"+separated
        first=verify_card(starter,card_expectation(lock,suite,example,"starter"),"starter",seen_runs)
        second=verify_card(current,card_expectation(lock,suite,example,"current"),"current",seen_runs)
        rows.append({"route":route,"width":width,"offline":offline,"starterCard":first,"currentCard":second})
    rows.sort(key=lambda row:(row["route"],row["width"]))
    (evidence_location/(name+"-coverage.json")).write_text(json.dumps(rows,indent=2)+"\n")
    print("PASS actual independent literal raw card/pair coverage "+name+": "+str(len(rows)),flush=True)
    return rows


def verify_site(expected, evidence_location, output):
    after = subprocess.check_output(["python3", ".github/scripts/pages_ci.py", "verify-site"], text=True,
                                    env={**os.environ, "EXPECTED_SITE": expected.removeprefix("site=")}).strip()
    need(after == expected, "site changed during experiment")
    (evidence_location / output).write_text(after + "\n")
    need(text("diff", "--name-only") == "", "tracked source changed during experiment")


def prior_preflight(evidence_location):
    """All common local/controlled checks once, not once per actual guest lane."""
    first_failure = None
    try:
        logged(evidence_location,"host-native","python3","tests/native-example-worker.py")
        logged(evidence_location,"controlled-exchange","node","tests/native-exchange.cjs")
        logged(evidence_location,"host-rollout-summary","node","tests/native-rollout-summary.cjs")
        logged(evidence_location,"host-ne2-summary","node","tests/native-ne2-summary.cjs",str(evidence_location/"ne2-host.json"))
        logged(evidence_location,"host-advanced","node","tests/native-advanced-host.cjs",str(evidence_location/"advanced-host.json"))
        logged(evidence_location,"exact-shared-runtime","node","tests/shared-runtime-audit.cjs")
        logged(evidence_location,"original-archive","python3","tests/linux-work-archive.py")
        logged(evidence_location,"archive-download","node","tests/linux-archive-download.cjs")
        for name,script in (("source-browser-pilot","tests/native-lesson-browser.cjs"),
                            ("source-browser-rollout","tests/native-rollout-browser.cjs"),
                            ("source-browser-ne2","tests/native-ne2-browser.cjs"),
                            ("source-browser-advanced","tests/native-advanced-browser.cjs")):
            logged(evidence_location,name,"node",script)
        logged(evidence_location,"source-presentation-ne2","node","tests/native-ne2-presentation-browser.cjs",str(evidence_location/"ne2-host.json"))
        logged(evidence_location,"source-presentation-advanced","node","tests/native-advanced-presentation-browser.cjs",str(evidence_location/"advanced-host.json"))
    except Exception as failure:
        first_failure = failure
        (evidence_location/"preflight-first-failure.txt").write_text(str(failure)+"\n")
    finally:
        try:
            verify_site("site="+SOURCE_ONLY_SITE,evidence_location,"source-only-site-after.txt")
        except Exception as integrity_failure:
            (evidence_location/"source-only-site-after-failure.txt").write_text(str(integrity_failure)+"\n")
            if first_failure is None:
                first_failure=integrity_failure
    if first_failure is not None:
        raise first_failure


def qualify(lock, evidence_location, group):
    need(os.environ.get("GITHUB_REPOSITORY") == REPO and os.environ.get("GITHUB_REF") == TRIGGER, "wrong experiment branch")
    need(group in GROUPS, "wrong actual lane")
    need(text("rev-parse", "HEAD") == TARGET and text("rev-parse", "HEAD^{tree}") == TARGET_TREE, "wrong exact candidate")
    need(text("status", "--porcelain") == "", "candidate checkout changed")
    evidence_location.mkdir(parents=True, exist_ok=True)
    (evidence_location/"lane-start.json").write_text(json.dumps({"group":group,"target":lock["target"]},indent=2)+"\n")
    logged(evidence_location,"source-bundle","python3","tools/build_browser_linux.py","--check")
    source_provenance(lock,evidence_location,keep_preview=(group=="prior20"))
    if group=="prior20":
        prior_preflight(evidence_location)
    logged(evidence_location,"build-full-guest","npm","run","build")
    need(text("diff","--name-only")=="","generated build changed tracked source")
    (evidence_location/"release.json").write_bytes(Path(".build/site/release.json").read_bytes())
    site = subprocess.check_output(["python3",".github/scripts/pages_ci.py","fingerprint"],text=True).strip()
    need(re.fullmatch(r"site=[0-9a-f]{64}",site),"invalid full generated site receipt")
    need(site!="site="+SOURCE_ONLY_SITE,"actual full site must differ from source-only preview")
    (evidence_location/"site-before.txt").write_text(site+"\n")
    first_failure=None
    seen_nonces=set(); seen_runs=set(); coverage=[]
    try:
        for suite,offline,name in suite_runs(group):
            args=[*suite["args"],*(["--offline"] if offline else [])]
            logged(evidence_location,name,"node",suite["script"],*args)
            require_ownership_receipt(evidence_location,name,suite["routes"][0]["id"],seen_nonces)
            coverage.extend(require_route_coverage(lock,evidence_location,name,suite,offline,seen_runs))
    except Exception as failure:
        first_failure=failure
        (evidence_location/"first-test-failure.txt").write_text(str(failure)+"\n")
    finally:
        try:
            verify_site(site,evidence_location,"site-after.txt")
        except Exception as integrity_failure:
            (evidence_location/"site-after-failure.txt").write_text(str(integrity_failure)+"\n")
            print("Post-test site verification failed: "+str(integrity_failure),flush=True)
            if first_failure is None:
                first_failure=integrity_failure
    if first_failure is not None:
        raise first_failure
    (evidence_location/"lane-pass.json").write_text(json.dumps({
        "group":group,"target":lock["target"],"site":site,
        "suites":[name for _,_,name in suite_runs(group)],"coverage":coverage,
        "firstReadyReceipts":len(seen_nonces)},indent=2)+"\n")
    print("PASS actual exact v4 lane "+group+"; union acceptance remains separate.",flush=True)


def check_full_release(path):
    raw=path.read_bytes();release=json.loads(raw)
    need(type(release.get("schema")) is int and release["schema"]==1 and release.get("commit")==TARGET and release.get("date")=="2026-12-06" and
         isinstance(release.get("id"),str) and re.fullmatch(r"[0-9a-f]{64}",release["id"]),
         "full release commit/identity mismatch")
    files=release.get("files")
    need(isinstance(files,list) and len(files)>258 and all(isinstance(x,dict) and
         isinstance(x.get("path"),str) and type(x.get("bytes")) is int and x["bytes"]>=0 and
         isinstance(x.get("sha256"),str) and re.fullmatch(r"[0-9a-f]{64}",x["sha256"]) for x in files),
         "invalid full release inventory")
    paths={x["path"] for x in files}
    need(len(paths)==len(files) and sum(x["bytes"] for x in files)==release.get("bytes") and
         release["bytes"]>56766943 and {"linux/runtime/parts.json","linux/runtime/libv86.mjs",
         "linux/runtime/v86.wasm","linux/runtime/guest-00.bin"} <= paths,
         "actual full guest release assets missing")
    return sha(raw),release["id"],len(files),release["bytes"]


def check_host_preflight(lock,path,required_logs):
    need((path/"source-only-site-after.txt").read_text().strip()=="site="+SOURCE_ONLY_SITE,
         "common source-only preflight post-site missing")
    need(all((path/(name+".log")).is_file() and (path/(name+".log")).stat().st_size>0 for name in required_logs),
         "common prior/source/host preflight evidence incomplete")
    markers={
        "host-advanced": ("PASS all 43 exact worker route pairs, independent variants, source receipt/cleanup and full original native tree 129 actual runs",
                          "PASS controlled actual-host v4 envelopes: 43 recognized NE3/5 observations, 25 OS raw, 42 CP raw provenance HOLD, 6278 negative identity/capture/stale controls; no guest acceptance"),
        "host-ne2-summary": ("PASS actual independent checker positive/nonzero, stale value/WAL, exact identity, and 358 individual shape-only negative controls; no actual guest simulated.",),
        "exact-shared-runtime": ("PASS shared runtime inventory: 4915 current rows (2700 controlled state fields), 188 controlled states, 25 scopes, 40 exact source regions; omission/state/template controls",),
        "source-browser-advanced": ("PASS independently intercepted actual manifest abort, wrong flags and valid retry with service workers blocked; no guest",
                                    "PASS exact63 enrollment, all43 fresh saved offline source/manifest/drafts and54 manual anchors; no guest execution"),
        "source-presentation-advanced": ("PASS actual Chromium controlled presentation of actual host receipts: recognized NE3, OS raw, NE6/7 CP raw, distinct stale/identity/truncated raw, combined mismatch precedence and early failure; no guest",)
    }
    for name,expected in markers.items():
        lines=(path/(name+".log")).read_text().splitlines()
        need(all(lines.count(line)==1 for line in expected),"missing exact common preflight marker "+name)
    expected={(x["example"],x["variant"]):x for x in lock["host_variants"]}
    measured=json.loads((path/"advanced-host.json").read_bytes());seen=set();ids=set()
    need(isinstance(measured,list) and len(measured)==129,"actual host variant receipt count mismatch")
    def complete(c):
        return isinstance(c,dict) and all(c.get(k) is False for k in ("timedOut","cancelled","stdoutTruncated","stderrTruncated")) and type(c.get("exit")) is int and isinstance(c.get("stdout"),str) and isinstance(c.get("stderr"),str)
    for item in measured:
        key=(item.get("example"),item.get("variant"));need(key in expected and key not in seen,"unexpected/repeated actual host variant")
        want=expected[key];seen.add(key);r=item.get("result");text_source=item.get("source")
        need(isinstance(r,dict) and isinstance(text_source,str) and sha(text_source.encode())==want["sourceSha256"] and
             item.get("package")==want["package"] and item.get("mode")==want["mode"],"actual host source/variant mismatch")
        nonce=r.get("id");need(isinstance(nonce,str) and re.fullmatch(r"[0-9a-f]{32}",nonce) and nonce not in ids,"duplicate/malformed host request identity");ids.add(nonce)
        path_name="native/examples/"+want["example"]+"/"+want["file"]
        submitted=None if want["mode"]=="starter" else want["sourceSha256"]
        selected={"file":want["file"],"sourcePath":path_name,"submittedSourceSha256":submitted,"executedSourceSha256":want["sourceSha256"]}
        need(r.get("example")==want["example"] and r.get("mode")==want["mode"] and r.get("compilerName")=="gcc" and
             all(k in r and r[k]==v for k,v in selected.items()) and r.get("sourceFiles")==[selected] and complete(r.get("build")),
             "actual host receipt identity or build capture mismatched")
        if want["build"]:
            need(r.get("status")=="ran" and r["build"]["exit"]==0 and complete(r.get("run")) and
                 r["run"]["exit"]==want["exit"] and r["run"]["stdout"]==want["stdout"] and r["run"]["stderr"]=="",
                 "actual host program receipt disagrees with fixed independent expectation")
        else:
            need(r.get("status")=="build-failed" and r["build"]["exit"]!=0 and "run" not in r,
                 "actual host expected compiler failure not measured")
    need(seen==set(expected),"actual host independent variant union incomplete")
    ne2=json.loads((path/"ne2-host.json").read_bytes())
    need(isinstance(ne2.get("runs"),dict) and set(ne2["runs"])=={r["id"] for suite in GROUPS["prior20"] if suite["key"]=="ne2" for r in suite["routes"]} and
         isinstance(ne2.get("checker"),dict),"actual NE2 host receipts incomplete")


def aggregate(lock, artifact_root, output):
    """Fail-closed independent cross-lane raw evidence union; not a deploy."""
    need(os.environ.get("GITHUB_REPOSITORY")==REPO and os.environ.get("GITHUB_REF")==TRIGGER, "wrong union branch")
    output.mkdir(parents=True,exist_ok=True)
    problems=[];seen_nonces=set();seen_runs=set();all_pairs=set();lane_receipts={};sites=set();releases=set()
    expected_dirs={"native-all63-evidence-"+group for group in GROUPS}
    found={p.name for p in artifact_root.iterdir() if p.is_dir()} if artifact_root.is_dir() else set()
    if found!=expected_dirs:problems.append("actual artifact lane set differs: "+str(sorted(found)))
    if os.environ.get("MATRIX_RESULT")!="success":problems.append("one or more actual lanes did not complete successfully")
    expected_import={"base":lock["base"],"evidence":lock["evidence"],"target":lock["target"],
                     "chain":lock["chain"],"bundle_sha256":[b["sha256"] for b in lock["bundles"]]}
    required_preflight=["source-bundle","host-native","controlled-exchange","host-rollout-summary",
        "host-ne2-summary","host-advanced","exact-shared-runtime","original-archive","archive-download",
        "source-browser-pilot","source-browser-rollout","source-browser-ne2","source-browser-advanced",
        "source-presentation-ne2","source-presentation-advanced"]
    for group in GROUPS:
        path=artifact_root/("native-all63-evidence-"+group)
        try:
            need(path.is_dir() and not path.is_symlink(),"missing actual lane artifact")
            need(json.loads((path/"exact-import.json").read_bytes())==expected_import,"exact import receipt mismatched")
            need(json.loads((path/"locked-inputs.json").read_bytes())==lock["inputs"],"locked input receipts mismatched")
            need(sha((path/"source-only-release.json").read_bytes())==SOURCE_ONLY_RECEIPT and
                 (path/"source-only-site.txt").read_text().strip()=="site="+SOURCE_ONLY_SITE,
                 "source-only lane receipt mismatched")
            if group=="prior20":
                check_host_preflight(lock,path,required_preflight)
            before=(path/"site-before.txt").read_text().strip();after=(path/"site-after.txt").read_text().strip()
            need(re.fullmatch(r"site=[0-9a-f]{64}",before) and before==after and before!="site="+SOURCE_ONLY_SITE,
                 "actual lane full-site before/after missing or mismatched")
            full=check_full_release(path/"release.json")
            bundle_lines=(path/"source-bundle.log").read_text().splitlines()
            need(bundle_lines.count("PASS browser Linux bundle: 1520 files, 1875656 bytes, reproducible and source-only")==1,
                 "actual exact source-bundle validation log missing")
            build_lines=(path/"build-full-guest.log").read_text().splitlines()
            builds=[re.fullmatch(r"Built C Foundry: ([0-9]+) verified files, ([0-9]+\.[0-9]) MB\.",line) for line in build_lines if line.startswith("Built C Foundry: ")]
            need(len(builds)==1 and builds[0] is not None and int(builds[0].group(1))==full[2],
                 "actual full-build raw inventory count missing or mismatched")
            lane=json.loads((path/"lane-pass.json").read_bytes())
            need(lane.get("group")==group and lane.get("target")==lock["target"] and lane.get("site")==before and
                 lane.get("suites")==[name for _,_,name in suite_runs(group)],"actual lane final receipt mismatched")
            need(not (path/"first-test-failure.txt").exists() and not (path/"site-after-failure.txt").exists() and
                 not (path/"preflight-first-failure.txt").exists() and not (path/"source-only-site-after-failure.txt").exists(),
                 "actual lane records a failure")
            coverage=[];before_nonces=len(seen_nonces)
            for suite,offline,name in suite_runs(group):
                require_ownership_receipt(path,name,suite["routes"][0]["id"],seen_nonces)
                coverage.extend(require_route_coverage(lock,path,name,suite,offline,seen_runs))
            need(lane.get("coverage")==coverage and lane.get("firstReadyReceipts")==len(seen_nonces)-before_nonces,
                 "lane declared coverage differs from independent raw log coverage")
            for row in coverage:
                key=(row["route"],row["width"],row["offline"])
                need(key not in all_pairs,"duplicate actual route/width/offline receipt across lanes")
                all_pairs.add(key)
            sites.add(before);releases.add(full)
            lane_receipts[group]={"site":before,"fullReleaseSha256":full[0],"fullReleaseId":full[1],"fullReleaseFiles":full[2],"fullReleaseBytes":full[3],
                                  "pairCount":len(coverage),"firstReadyReceipts":len(seen_nonces)-before_nonces}
        except Exception as failure:
            problems.append(group+": "+str(failure))
    expected={(route_name(r["id"]),width,offline) for suites in GROUPS.values() for suite in suites for r in suite["routes"]
              for offline in (False,True) for width in ((390,) if offline else (390,768))}
    if len(expected)!=189 or all_pairs!=expected:problems.append("actual independent route-width union incomplete")
    if len(seen_nonces)!=16:problems.append("actual first ownership receipt union incomplete")
    if len(seen_runs)!=312:problems.append("actual unique v4 card run display prefix union incomplete")
    if len(sites)!=1 or len(releases)!=1:problems.append("actual common full site/release differed or was missing")
    receipt={"scope":"read-only actual all63 experiment, not deployment or canonical acceptance","target":lock["target"],
             "status":"hold" if problems else "passed","expectedUniqueRoutes":63,"expectedPairReceipts":189,
             "actualPairReceipts":len(all_pairs),"expectedFirstReadyReceipts":16,"actualFirstReadyReceipts":len(seen_nonces),
             "expectedV4CardRunDisplayPrefixes":312,"actualV4CardRunDisplayPrefixes":len(seen_runs),
             "lanes":lane_receipts,"problems":problems}
    (output/"all63-union.json").write_text(json.dumps(receipt,indent=2)+"\n")
    need(not problems,"Actual all63 union HOLD: "+"; ".join(problems))
    print("PASS independent actual union: all63 unique routes,189 online/offline pairs,16 actual first ownership receipts and common immutable full-site/release; not canonical acceptance.",flush=True)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("action",choices=("import","qualify","aggregate"))
    parser.add_argument("--lock",type=Path,required=True)
    parser.add_argument("--lock-sha256",required=True)
    parser.add_argument("--staging",type=Path,required=True)
    parser.add_argument("--evidence-dir",type=Path,required=True)
    parser.add_argument("--group")
    args=parser.parse_args()
    raw=args.lock.read_bytes()
    need(sha(raw)==args.lock_sha256,"locked input bytes changed")
    lock=json.loads(raw);validate_lock(lock)
    if args.action=="import":
        import_exact(lock,args.staging.resolve(),args.evidence_dir.resolve())
    elif args.action=="qualify":
        qualify(lock,args.evidence_dir.resolve(),args.group)
    else:
        aggregate(lock,args.staging.resolve(),args.evidence_dir.resolve())


if __name__=="__main__":
    main()
