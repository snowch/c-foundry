#!/usr/bin/env python3
"""Read-only exact-source NE6/NE7 capacity and mutable-frame QA; no remote mutation, deployment or release claim."""
from pathlib import Path, PurePosixPath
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
TRIGGER = 'refs/heads/experiment/216-native-ne6-ne7'
BASE = 'cda543055b36840c1630209bb026e9f912623132'
BASE_TREE = '4f363c7f7638aa261f6a720cbe11b42e52d1a96e'
EVIDENCE = {'p2': {'sha': '6dc85b4b963e9919c1ca9c96af4f13b9e81fcf69', 'tree': '8dd9669e788093dba798be8fd63d6041aa5f47ce'}, 'downstream': {'sha': '4253727f9f132bbe1ac46c47032240b7ad334b97', 'tree': '617b1ae0e20ea38d7e31608990525ef83d1659cc'}, 'native': {'sha': 'ae31cfde90182fcdc67580ba861acb4a5b578df7', 'tree': 'aefbd2c64767adfdbf786aae6bb20f7bcb460cb3'}, 'diagnostic': {'sha': 'a49161d7a55771e3c9fe27cbc29dc32a25c3c4af', 'tree': '29635ffc9a40884e6f9962ddf8f147c7a177e396'}, 'ownership': {'sha': '5737a0bd6836ff69dc3ce04d12a410e53693c8b8', 'tree': 'fe32740f3288ca4cc0c3e1513cf8879dec456963'}, 'event': {'sha': 'ccf511af6048a9d5d39e053413fab1097a9d6fcb', 'tree': '9189a96762590424d23b561784a8fcb5bfdd4034'}, 'event_audit': {'sha': 'bd343fbe680bbf8919ded31f954f689ff7b3fbdd', 'tree': '565950ec5256883eda3b7610c587b339baab0c09'}, 'startup': {'sha': '3ef774766013b7defb7e410a650560ad53333809', 'tree': '4910cb9a8452d42b389f1111459681183713bca8'}, 'v4_prepared': {'sha': 'bb98c67369e1fbc2461a2cbc8660ac56e63ef923', 'tree': '4601b0a382852ac484a4bf66b98b6a673c70d68c'}, 'all63': {'sha': 'f387f40fa62e05c9deaa96726d905af03e6a8101', 'tree': '55731ccfd2dba46aaa18dfd91496e826df52cf44'}, 'all63_raw': {'sha': 'f573216ad7041c7ae9822deb8eb449cf2fe825c1', 'tree': '436c82d3d1b4119bf8d87887a51a3b132ae20233'}, 'all63_combined': {'sha': '853d330ca4dcd6cdfc39487d12f550b8963ef269', 'tree': '1bdce59742a91c462740e12aa1e65a7e6c97ca0d'}, 'cp_capacity': {'sha': '03573d230d1a8f3eef1d05d63e4d341198c2a588', 'tree': 'b57e5db1a53ef22ddb988e07c7d50dd92ea5972f'}, 'mutable_framing': {'sha': 'd4c9d5630ac8a3d014cdd8bcc4368c4053ae87e1', 'tree': 'ae57c1fc4f63c5843c7c8f71d34e55a78329df09'}}
LAUNCH_PARENT = {'sha': '8cdf94ae43813f8f3b47092409cac3baf832cdc6', 'tree': 'e87bc5cfbdd2d758c4094f0ec1a20d21491ccb7b'}
TARGET = 'd3ebfde968c98a54d26310692eb038c8e46d7f00'
TARGET_TREE = 'a634159aa35bf3b6c7c02afd7bb5ba3450a4d138'
SOURCE_ONLY_ID = 'e4fca81404e99e729608e7a1406c61b881343d0fd83383760571cb9d50359c1c'
SOURCE_ONLY_RECEIPT = 'cdf4919698b8ddb0d89023aa366873e244e31ae87f486b438d31b3714fc1cffd'
SOURCE_ONLY_SITE = '2e62406b51459b69233405372ce0006516b22c9178b4121ffe9a7647f00bfbbb'
BUNDLE_OWNERS = ['p2', 'downstream', 'native', 'diagnostic', 'ownership', 'event', 'event_audit', 'startup', 'v4_prepared', 'v4_prepared', 'all63', 'all63_raw', 'all63_combined', 'cp_capacity', 'cp_capacity', 'mutable_framing']
MANIFEST_OWNERS = ['p2', 'downstream', 'downstream', 'native', 'diagnostic', 'ownership', 'event', 'event_audit', 'startup', 'v4_prepared', 'v4_prepared', 'v4_prepared', 'all63', 'all63_raw', 'all63_combined', 'cp_capacity', 'mutable_framing']
GROUPS = {'ne6': [{'key': 'ne6', 'script': 'tests/native-advanced-guest.cjs', 'family': 'advanced', 'routes': [{'id': 'typed-transactions-1', 'file': 'main.c'}, {'id': 'typed-transactions-3', 'file': 'main.c'}, {'id': 'bounded-coordinator-1', 'file': 'main.c'}, {'id': 'bounded-coordinator-2', 'file': 'main.c'}, {'id': 'bounded-coordinator-3', 'file': 'main.c'}, {'id': 'snapshot-workers-1', 'file': 'main.c'}, {'id': 'snapshot-workers-2', 'file': 'main.c'}], 'args': ['--package=6'], 'package': 6, 'mutablePaths': 194}], 'ne7': [{'key': 'ne7', 'script': 'tests/native-advanced-guest.cjs', 'family': 'advanced', 'routes': [{'id': 'service-frames-1', 'file': 'main.c'}, {'id': 'service-frames-2', 'file': 'main.c'}, {'id': 'service-frames-3', 'file': 'main.c'}, {'id': 'local-db-service-1', 'file': 'main.c'}, {'id': 'local-db-service-2', 'file': 'main.c'}, {'id': 'local-db-service-3', 'file': 'main.c'}, {'id': 'local-db-service-4', 'file': 'main.c'}], 'args': ['--package=7'], 'package': 7, 'mutablePaths': 172}]}

CAPACITY_PINS = {'local-db-service-1': {'manifestSha256': 'b738708c64d833d4833e5876754b84194319cb3e02f1b36c9cb73f3a13e1e302', 'commandSha256': '95a5e62f803b555754dd7ee6b8428504f693b15894d98f2f57906a6d5ec1dd7f', 'translationUnits': 17, 'budgetSeconds': 210}, 'local-db-service-2': {'manifestSha256': 'ce0e0583a013331313683d60699d76a6a1fdb083dfbbe6d32093d38cbedf94f0', 'commandSha256': '9f0ed7a86192ceee003d0a013b20f01ff230a72661308fef47c5dad1902334f9', 'translationUnits': 17, 'budgetSeconds': 210}, 'local-db-service-3': {'manifestSha256': '9007e31b9994bfde875204d1487dc60111b6af54f9e821cc4e2f2fc477f08ba2', 'commandSha256': '65a8dba1e6d62536b76bd3b882a62ffcc986cfb8bd90bd24e3d5edefc643bb09', 'translationUnits': 17, 'budgetSeconds': 210}, 'local-db-service-4': {'manifestSha256': '9791a276fe9c14e9fbfd9aad7072d2cb9534e537fc9839599ce3263db8c69ac9', 'commandSha256': 'efd631a0e9cfff94e743dfb41f7c288b7e79b5cfd0ccc903a9c245c3b91a4ed8', 'translationUnits': 17, 'budgetSeconds': 210}}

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
    need(lock["launcher_parent"]==LAUNCH_PARENT,"actual main launcher parent lock mismatch")
    need(lock["evidence"] == EVIDENCE, "fixed evidence owner lock mismatch")
    need(lock["target"]["sha"] == TARGET and lock["target"]["tree"] == TARGET_TREE, "candidate lock mismatch")
    need(len(lock["bundles"]) == 16 and len(lock["chain"]) == 50 and len(lock["manifests"]) == 17 and
         sum(len(b["parts"]) for b in lock["bundles"])==47 and sum(b["size"] for b in lock["bundles"])==51853508,
         "missing or extra bundle/commit/manifest")
    need([b["evidence"] for b in lock["bundles"]] == BUNDLE_OWNERS and
         [m["evidence"] for m in lock["manifests"]] == MANIFEST_OWNERS, "wrong evidence provenance")
    need(lock["source_only"] == {"id": SOURCE_ONLY_ID, "receiptSha256": SOURCE_ONLY_RECEIPT, "files": 258,
         "bytes": 56769502, "commit": TARGET, "date": "2026-12-07", "siteFingerprint": SOURCE_ONLY_SITE},
         "source-only receipt lock mismatch")
    need(len(lock["inputs"]) == 59 and len({x["path"] for x in lock["inputs"]})==59, "missing/duplicate immutable source inputs")
    need(lock["groups"] == GROUPS and lock["capacity_pins"]==CAPACITY_PINS, "exact NE6/NE7 scope mismatch")
    routes={x["id"] for suites in GROUPS.values() for x in suites[0]["routes"]}
    variants=lock["host_variants"]
    need(len(routes)==14 and len(variants)==46 and len({(x["example"],x["variant"]) for x in variants})==46 and
         {x["example"] for x in variants}==routes, "fixed NE6/NE7 literal variant inventory mismatch")
    primary=[x for x in variants if x["variant"] in ("starter","edited")]
    need(len(primary)==28 and {(x["example"],x["variant"]) for x in primary}==
         {(route,variant) for route in routes for variant in ("starter","edited")}, "fixed NE6/NE7 pair inventory mismatch")
    for x in primary:
        need(x["build"] is True and type(x["exit"]) is int and x["exit"]==0 and x["file"]=="main.c" and
             x["mode"]==("starter" if x["variant"]=="starter" else "current") and
             re.fullmatch(r"[0-9a-f]{64}",x["sourceSha256"]) and isinstance(x["stdout"],str) and
             x["presentation"]=="Raw reference-linked worked example. The actual private project/companion provenance is not independently qualified; this is not a learner checkpoint.",
             "fixed raw NE6/NE7 card expectation mismatch")
    mutable=lock["mutable_files"]
    need(set(mutable)==set(GROUPS),"missing exact scope mutable source inventories")
    for group,suites in GROUPS.items():
        rows=mutable[group]
        need(len(rows)==suites[0]["mutablePaths"] and [r["path"] for r in rows]==sorted({r["path"] for r in rows}),
             "wrong exact mutable source path inventory")
        for r in rows:
            need(set(r)=={"path","size","sha256","blob"} and
                 re.fullmatch(r"native/[A-Za-z0-9_./-]+",r["path"]) and ".." not in r["path"] and
                 type(r["size"]) is int and r["size"]>=0 and re.fullmatch(r"[0-9a-f]{64}",r["sha256"]) and
                 re.fullmatch(r"[0-9a-f]{40}",r["blob"]),"invalid locked mutable source identity")
    previous = BASE
    for record in lock["chain"]:
        need(record["parent"] == previous, "chain is not exact ordered sole-parent sequence")
        previous = record["sha"]
    need(previous == TARGET and lock["chain"][-1] == lock["target"], "candidate missing from ordered chain")
    previous = BASE
    for bundle in lock["bundles"]:
        need(bundle["prerequisite"] == previous, "bundle prerequisite order mismatch")
        previous = bundle["head"]
    need(previous == TARGET, "bundle sequence does not reach candidate")


def import_exact(lock, location, evidence_location):
    need(os.environ.get("GITHUB_REPOSITORY") == REPO and os.environ.get("GITHUB_REF") == TRIGGER,
         "not the exact branch-only experiment")
    need(text("rev-parse", "HEAD") == os.environ.get("GITHUB_SHA"), "launcher checkout does not match event SHA")
    need(text("show","-s","--format=%P","HEAD")==LAUNCH_PARENT["sha"],"launcher does not have exact actual main sole parent")
    identity(LAUNCH_PARENT)
    expected_paths={".github/workflows/native-ne6-ne7-experiment.yml","experiments/native-ne6-ne7/README.md",
                    "experiments/native-ne6-ne7/run.py","experiments/native-ne6-ne7/lock.json"}
    changes=text("diff-tree","--no-commit-id","--name-status","-r","HEAD").splitlines()
    need(len(changes)==4 and set(changes)=={"A\t"+path for path in expected_paths},
         "launcher modifies paths outside the exact four branch-only additions")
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
        "base": lock["base"], "launcherParent":lock["launcher_parent"], "evidence": lock["evidence"], "target": lock["target"],
        "chain": lock["chain"], "bundle_sha256": [bundle["sha256"] for bundle in lock["bundles"]]
    }, indent=2) + "\n")
    print("PASS sixteen immutable bundles, all forty-seven locked pieces and fifty exact successor commit/tree/parent identities. Local detached checkout only.", flush=True)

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
    for group,rows in lock["mutable_files"].items():
        for record in rows:
            verified_blob(TARGET, record)
            data=Path(record["path"]).read_bytes()
            need(len(data)==record["size"] and sha(data)==record["sha256"] and blob_hash(data)==record["blob"],
                 "exact mutable source input changed: "+group+" "+record["path"])
    (evidence_location/"locked-mutable-files.json").write_text(json.dumps(lock["mutable_files"],indent=2)+"\n")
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
    return nonce, receipt["ackBefore"]["monotonicNs"]



def verify_site(expected, evidence_location, output):
    after = subprocess.check_output(["python3", ".github/scripts/pages_ci.py", "verify-site"], text=True,
                                    env={**os.environ, "EXPECTED_SITE": expected.removeprefix("site=")}).strip()
    need(after == expected, "site changed during experiment")
    (evidence_location / output).write_text(after + "\n")
    need(text("diff", "--name-only") == "", "tracked source changed during experiment")


def check_full_release(path):
    """Independent artifact inventory gate, not a substitute for site byte checks."""
    raw=path.read_bytes();release=json.loads(raw)
    need(isinstance(release,dict) and type(release.get("schema")) is int and release["schema"]==1 and
         release.get("commit")==TARGET and release.get("date")=="2026-12-07" and
         isinstance(release.get("id"),str) and re.fullmatch(r"[0-9a-f]{64}",release["id"]) and
         release["id"]!=SOURCE_ONLY_ID,"full release commit/identity mismatch or source-only identity")
    # Mirror the pinned shared release-contract's canonical relative grammar,
    # reserve its generated root/namespace paths, and retain the independent
    # pages_ci site verifier's POSIX canonicality constraints. This raw gate
    # only has the manifest, not the full site; actual byte checks remain in
    # the built site's before/after fingerprint verification.
    files=release.get("files")
    max_safe=9007199254740991
    need(isinstance(files,list) and 258<len(files)<=10000,"invalid full release inventory count")
    paths=set();total=0
    for item in files:
        need(isinstance(item,dict) and isinstance(item.get("path"),str) and
             type(item.get("bytes")) is int and 0<=item["bytes"]<=max_safe and
             isinstance(item.get("sha256"),str) and re.fullmatch(r"[0-9a-f]{64}",item["sha256"]),
             "invalid full release asset record")
        name=item["path"];posix=PurePosixPath(name)
        need(re.fullmatch(r"(?:[a-zA-Z0-9_-]+/)*[a-zA-Z0-9_.-]+",name) and
             not posix.is_absolute() and all(part not in (".","..") for part in name.split("/")) and
             posix.as_posix()==name and name not in paths and name not in ("release.json","sw.js","releases") and
             not name.startswith("releases/"),"noncanonical, reserved or duplicate full release asset path")
        paths.add(name);total+=item["bytes"]
        need(total<=max_safe,"unsafe full release total byte count")
    # A real site cannot have a file and its child path coexist.
    for name in paths:
        need(not any(parent.as_posix() in paths for parent in PurePosixPath(name).parents if parent.as_posix()!="."),
             "contradictory full release file/directory path")
    need(type(release.get("bytes")) is int and 56769502<release["bytes"]<=max_safe and total==release["bytes"] and
         "index.html" in paths,"actual full guest release assets or exact total missing")
    # The independently pinned exact source-only release provides a trusted
    # path inventory. Full-site HTML may differ after build-ID substitution;
    # this checks presence, not equality of all asset bytes. The actual site
    # fingerprint remains the separate byte-integrity gate.
    source_raw=path.with_name("source-only-release.json").read_bytes()
    need(sha(source_raw)==SOURCE_ONLY_RECEIPT,"exact source-only inventory receipt changed")
    source=json.loads(source_raw)
    need(source.get("id")==SOURCE_ONLY_ID and source.get("commit")==TARGET and
         source.get("date")=="2026-12-07" and source.get("bytes")==56769502 and
         isinstance(source.get("files"),list) and len(source["files"])==258,
         "exact source-only inventory identity mismatch")
    source_paths={row["path"] for row in source["files"]}
    need(len(source_paths)==258 and source_paths<=paths,"full release omitted exact source-only asset paths")
    extras=paths-source_paths
    # Names derived from the pinned tools/local-linux/build.py recipe and
    # split-image.py. Only those fixed notice/runtime assets and its
    # canonical contiguous guest chunks can be added to the source-only site.
    notices={"linux/notices/"+name for name in (
        "assets.json","packages.tsv","rebuild.sh","init","newc.py","lz4-legacy.py",
        "split-image.py","export_file","upload_worker.py","native_example_worker.py",
        "work_archive.py","support.py","build.py","fetch-and-build-seabios.sh",
        "seabios.config","seabios-debug.config","COPYING.LESSER","SOURCES.md")}
    runtime={"linux/runtime/"+name for name in (
        "libv86.mjs","v86.wasm","v86-LICENSE.txt","seabios.bin","vgabios.bin",
        "vmlinuz-virt","COPYING.LESSER","parts.json","image.json")}
    chunks={}
    for name in extras-notices-runtime:
        match=re.fullmatch(r"linux/runtime/guest-([0-9]{2,})\.bin",name)
        need(match is not None,"foreign full release generated asset path")
        index=int(match[1])
        need(name=="linux/runtime/guest-"+f"{index:02d}"+".bin" and index not in chunks,
             "noncanonical or duplicate guest chunk index")
        chunks[index]=name
    need((notices|runtime)<=extras and chunks and sorted(chunks)==list(range(len(chunks))),
         "missing exact generated notice/runtime assets or noncontiguous guest chunks")
    by_path={item["path"]:item for item in files}
    block=16*1024**2
    need(all(by_path[chunks[index]]["bytes"]==block for index in range(len(chunks)-1)) and
         0<by_path[chunks[len(chunks)-1]]["bytes"]<=block and
         all(by_path[name]["bytes"]>0 for name in notices|runtime),
         "guest chunk sizes or fixed generated assets contradict the split/build recipe")
    return sha(raw),release["id"],len(files),release["bytes"]



def route_name(example):
    chapter, topic=example.rsplit("-",1)
    return chapter+"/"+topic


def variant(lock, example, mode):
    key="starter" if mode=="starter" else "edited"
    matches=[x for x in lock["host_variants"] if x["example"]==example and x["variant"]==key]
    need(len(matches)==1,"missing exact independently prepared NE7 literal")
    return matches[0]


def verify_card(card, want, slot, seen_runs):
    heading="Starter" if slot=="starter" else "Edited / current source"
    match=re.match(re.escape(heading)+r"Run ([0-9a-f]{12}) · main\.c · source SHA-256 "+re.escape(want["sourceSha256"]),card)
    need(match is not None,"actual raw card selected source/file/run display identity missing")
    run=match[1]
    need(run not in seen_runs,"duplicate actual v4 card run display prefix")
    seen_runs.add(run)
    expected=want["presentation"]+"Program exit 0 · completedActual program outputstdout"+(want["stdout"] or "(empty)")+"stderr(empty)"
    need(card[match.end():]==expected,"actual complete NE7 card literal streams/raw HOLD/exit mismatch")
    return {"sha256":sha(card.encode()),"runDisplayPrefix":run}


def stamp(value):
    need(isinstance(value,dict) and set(value)=={"monotonicNs","wallNs"} and
         all(isinstance(value[k],str) and re.fullmatch(r"0|[1-9][0-9]{0,23}",value[k]) for k in value),
         "missing or noncanonical actual guest monotonic/wall stamp")
    return int(value["monotonicNs"])


def decimal(value):
    need(isinstance(value,str) and re.fullmatch(r"0|[1-9][0-9]{0,23}",value),
         "noncanonical actual guest duration/ack monotonic value")
    return int(value)


def capacity_base(lock, example, mode, request_id):
    want=variant(lock,example,mode)
    return {"id":request_id,"example":example,"mode":mode,"file":"main.c","compiler":"gcc",
            "sourceSha256":want["sourceSha256"],**lock["capacity_pins"][example]}


def verify_capacity_finish(start, finish):
    need(isinstance(start,dict) and isinstance(finish,dict),"actual stage receipt not object")
    first=stamp(start.get("started"));last=stamp(finish.get("finished"))
    elapsed=decimal(finish.get("elapsedNs"))
    need(0<elapsed<=212000000000 and last-first==elapsed,"actual compiler monotonic interval missing/contradictory/outside bound")
    need(type(finish.get("exit")) is int and finish["exit"]==0 and finish.get("timedOut") is False and finish.get("cancelled") is False,
         "actual build did not complete successfully")
    need(finish=={**start,"finished":finish["finished"],"elapsedNs":finish["elapsedNs"],"exit":0,"timedOut":False,"cancelled":False},
         "actual build start/finish identity or shape contradictory")
    return first,last


def verify_capacity(lock, payload, ordered_pairs, offline, seen_capacity_ids, first_guest_ack):
    """Independent raw stage oracles; actual source test records ackBefore only.

    Full per-run ownership packet is validated by exact guest test; this raw
    line records its guest-monotonic stamp, not a second complete probe log.
    The separate first-ready oracle checks full first ownership in each suite.
    """
    need(isinstance(payload,dict) and set(payload)=={"scope","offline","records"} and
         payload["scope"]=="exact local-service guest full fresh compile" and
         payload["offline"] is offline and isinstance(payload["records"],list), "wrong raw capacity scope")
    expected=[(row["example"], mode, row[card]["runDisplayPrefix"]) for row in ordered_pairs if row["example"] in CAPACITY_PINS
              for mode,card in (("starter","starterCard"),("current","currentCard"))]
    records=payload["records"]
    need(len(expected)==len(records)==(8 if offline else 16),"actual stage pair count missing/extra")
    previous=decimal(first_guest_ack)
    for (example,mode,run),record in zip(expected,records):
        need(isinstance(record,dict) and set(record)=={"ackBefore","start","finish"},"actual stage pair shape malformed")
        start,finish=record["start"],record["finish"]
        need(isinstance(start,dict) and isinstance(finish,dict),"actual stage missing")
        request_id=start.get("id")
        need(isinstance(request_id,str) and re.fullmatch(r"[0-9a-f]{32}",request_id) and
             request_id[:12]==run and request_id not in seen_capacity_ids,"actual stage nonce foreign, repeated or mismatched to card")
        seen_capacity_ids.add(request_id)
        want=capacity_base(lock,example,mode,request_id)
        need(start=={**want,"started":start.get("started")} and type(start.get("translationUnits")) is int and
             type(start.get("budgetSeconds")) is int,"actual stage route/source/manifest/command/capacity identity mismatch")
        first,last=verify_capacity_finish(start,finish)
        ack=decimal(record["ackBefore"])
        need(previous<=ack and ack<=first,"actual serial guest ownership/compile chronology overlaps or reverses")
        previous=last
    return records


def verify_mutable(lock,payload,group,offline):
    need(isinstance(payload,dict) and set(payload)=={"scope","offline","records"} and
         payload["scope"]=="original mutable guest source digests" and payload["offline"] is offline and
         isinstance(payload["records"],list),"wrong actual mutable source receipt scope")
    expected=lock["mutable_files"][group]
    batches=[(offset,expected[offset:offset+24]) for offset in range(0,len(expected),24)]
    records=payload["records"]
    need(len(records)==len(batches),"missing/extra actual mutable checksum batch")
    for record,(offset,batch) in zip(records,batches):
        want={"offset":offset,"begin":"NATIVE_ADVANCED_ORIGINAL_BEGIN_"+str(offset),
              "end":"NATIVE_ADVANCED_ORIGINAL_END_"+str(offset),
              "rows":[r["sha256"]+"  "+r["path"] for r in batch]}
        need(isinstance(record,dict) and type(record.get("offset")) is int and record==want,
             "actual framed mutable SHA row count/path/order/digest/marker mismatch")
    return records


def require_route_coverage(lock,path,name,group,offline,seen_runs,seen_capacity_ids,first_receipt):
    raw=(path/(name+".log")).read_text()
    need(raw.endswith("\n"),"truncated actual suite log")
    lines=raw[:-1].split("\n")
    ready=[i for i,line in enumerate(lines) if line.startswith("NATIVE_GUEST_READY_RECEIPT ")]
    need(ready==[0],"missing or reordered actual first readiness")
    need(not any(line.startswith("NATIVE_GUEST_FAILURE_DIAGNOSTIC") for line in lines),
         "actual failure diagnostic present in claimed successful suite")
    mutable_prefix="NATIVE_GUEST_MUTABLE_SOURCE_RECEIPTS "
    stage_prefix="NATIVE_GUEST_BUILD_CAPACITY_RECEIPTS "
    mutables=[i for i,line in enumerate(lines) if line.startswith(mutable_prefix)]
    stages=[i for i,line in enumerate(lines) if line.startswith(stage_prefix)]
    need(mutables==[len(lines)-(3 if group=="ne7" else 2)] and stages==([len(lines)-2] if group=="ne7" else []),
         "actual mutable/capacity raw receipts missing, reordered, duplicate or foreign")
    suite=GROUPS[group][0]
    final="PASS actual v4 guest 7 routes "+("fresh saved offline" if offline else "online")+"; original mutable files "+str(suite["mutablePaths"])+" preserved. Raw CP results are not checkpoint qualification."
    expected=[]
    for width in ((390,) if offline else (390,768)):
        for item in suite["routes"]:
            expected.append(("PASS actual v4 NE"+str(suite["package"])+" "+route_name(item["id"])+" width "+str(width),item["id"],width))
    observed=[(i,line) for i,line in enumerate(lines) if line.startswith("PASS ")]
    need([line for _,line in observed]==[row[0] for row in expected]+[final] and
         observed[0][0]==1 and observed[-1][0]==len(lines)-1,"actual canonical route/width order or final completion mismatch")
    pairs=[]
    for index,(_,example,width) in enumerate(expected):
        begin=observed[index][0]+1
        end=observed[index+1][0] if index+1<len(expected) else mutables[0]
        block="\n".join(lines[begin:end])
        delimiter="\nEdited / current source"
        need(block.startswith("Starter") and block.count(delimiter)==1,"missing/duplicated/reordered actual raw starter/current cards")
        starter,rest=block.split(delimiter,1)
        a=verify_card(starter,variant(lock,example,"starter"),"starter",seen_runs)
        b=verify_card("Edited / current source"+rest,variant(lock,example,"current"),"current",seen_runs)
        pairs.append({"example":example,"route":route_name(example),"width":width,"offline":offline,"starterCard":a,"currentCard":b})
    first_nonce,first_guest_ack=first_receipt
    need(pairs[0]["starterCard"]["runDisplayPrefix"]==first_nonce[:12],"first actual ready nonce not bound to first starter card")
    mutable_payload=json.loads(lines[mutables[0]][len(mutable_prefix):])
    mutable_valid=verify_mutable(lock,mutable_payload,group,offline)
    stages_valid=[]
    if group=="ne7":
        payload=json.loads(lines[stages[0]][len(stage_prefix):])
        stages_valid=verify_capacity(lock,payload,pairs,offline,seen_capacity_ids,first_guest_ack)
    (path/(name+"-coverage.json")).write_text(json.dumps(pairs,indent=2)+"\n")
    (path/(name+"-mutable-receipts.json")).write_text(json.dumps(mutable_valid,indent=2)+"\n")
    if group=="ne7":(path/(name+"-capacity-receipts.json")).write_text(json.dumps(stages_valid,indent=2)+"\n")
    print("PASS actual raw "+group+" pairs "+str(len(pairs))+", exact mutable batches "+str(len(mutable_valid))+
          " and actual compiler capacity stage pairs "+str(len(stages_valid))+" "+name,flush=True)
    return pairs,mutable_valid,stages_valid


def check_host_preflight(lock,path):
    for name in ("source-bundle","host-native-capacity","controlled-exchange","exact-shared-runtime","actual-host-transcript"):
        need((path/(name+".log")).is_file() and (path/(name+".log")).stat().st_size>0,"missing common focused preflight "+name)
    bundle=(path/"source-bundle.log").read_text().splitlines()
    need(bundle.count("PASS browser Linux bundle: 1520 files, 1877344 bytes, reproducible and source-only")==1,
         "exact source-bundle validation log missing")
    controls=(path/"controlled-exchange.log").read_text().splitlines()
    for line in (
        "PASS exact four heavy GCC result windows (270s), ordinary240s, unchanged30s wrong ownership, single cancel/no retry",
        "PASS 28 independent wrong/stale/malformed/late/cancelled/timeout stage receipt shape controls; no guest output simulated",
        "PASS 25 independent serial chronology/positive-duration/expected metadata/raw ownership negatives; coherent overlapping stages rejected"):
        need(controls.count(line)==1,"missing focused exact transport/stage controls")
    runtime=(path/"exact-shared-runtime.log").read_text().splitlines()
    need(runtime.count("PASS shared runtime inventory: 4937 current rows (2700 controlled state fields), 188 controlled states, 25 scopes, 40 exact source regions; omission/state/template controls")==1,
         "missing exact runtime provenance")
    terminal=(path/"actual-host-transcript.log").read_text().splitlines()
    for line in ("PASS actual host terminal PTY echoed command, non-echoable framed 24 real SHA-256 rows, exact digest/path order",
                 "PASS 22 independent partial echo/missing/duplicate/reordered/malformed/mismatched checksum frame controls and actual final-short/capacity PTY framing; no guest success simulated"):
        need(terminal.count(line)==1,"missing exact actual host PTY/negative frame control")
    host=(path/"host-native-capacity.log").read_text().splitlines()
    need(host.count("PASS exactly four fixed manifest capacities, 28 wrong manifest/file/compiler controls, actual compile failure, timeout/cancel not run, copied manifest mismatch rejected")==1 and
         host.count("PASS real host-native pilot compiler/output/exit and request isolation")==1 and
         host.count("PASS bounded continuous stdout/stderr drain and actual process-group timeout/cancel/exit cleanup")==1,
         "missing actual host fresh build/negative/cleanup proof")
    prefix="HOST_NATIVE_BUILD_CAPACITY_RECEIPT "
    records=[json.loads(line[len(prefix):]) for line in host if line.startswith(prefix)]
    expected=[(example,mode) for example in CAPACITY_PINS for mode in ("starter","current")]
    need(len(records)==len(expected)==8,"missing/extra measured host capacity records")
    ids=set()
    for (example,mode),record in zip(expected,records):
        nonce=record.get("id")
        need(isinstance(nonce,str) and re.fullmatch(r"[0-9a-f]{32}",nonce) and nonce not in ids,"bad measured host request identity")
        ids.add(nonce)
        start={**capacity_base(lock,example,mode,nonce),"started":record.get("started")}
        verify_capacity_finish(start,record)
        need(sum(line.startswith("PASS actual scoped full 17-TU host GCC "+example+" "+mode+" build cap210 run cap30 ") for line in host)==1,
             "missing actual host complete fresh program assertion")



def suite_runs(group):
    need(group in GROUPS,"unknown targeted lane")
    return ((False,"guest-"+group+"-online"),(True,"guest-"+group+"-offline"))


def qualify(lock,path,group):
    need(os.environ.get("GITHUB_REPOSITORY")==REPO and os.environ.get("GITHUB_REF")==TRIGGER,"wrong experiment branch")
    need(group in GROUPS,"wrong actual lane")
    need(text("rev-parse","HEAD")==TARGET and text("rev-parse","HEAD^{tree}")==TARGET_TREE,"wrong exact candidate")
    need(text("status","--porcelain")=="","candidate checkout changed")
    path.mkdir(parents=True,exist_ok=True)
    (path/"lane-start.json").write_text(json.dumps({"group":group,"target":lock["target"]},indent=2)+"\n")
    logged(path,"source-bundle","python3","tools/build_browser_linux.py","--check")
    source_provenance(lock,path)
    # Common exact host/PTY/controlled preflight once, not twice.
    if group=="ne7":
        logged(path,"host-native-capacity","python3","tests/native-example-worker.py")
        logged(path,"controlled-exchange","node","tests/native-exchange.cjs")
        logged(path,"exact-shared-runtime","node","tests/shared-runtime-audit.cjs")
        logged(path,"actual-host-transcript","node","tests/native-guest-transcript-test.cjs")
        check_host_preflight(lock,path)
    logged(path,"build-full-guest","npm","run","build")
    need(text("diff","--name-only")=="","generated build changed tracked source")
    (path/"release.json").write_bytes(Path(".build/site/release.json").read_bytes())
    site=subprocess.check_output(["python3",".github/scripts/pages_ci.py","fingerprint"],text=True).strip()
    need(re.fullmatch(r"site=[0-9a-f]{64}",site) and site!="site="+SOURCE_ONLY_SITE,"invalid actual full generated site receipt")
    (path/"site-before.txt").write_text(site+"\n")
    first_failure=None;seen_nonces=set();seen_runs=set();seen_capacity_ids=set();pairs=[];mutable=[];stages=[]
    try:
        suite=GROUPS[group][0]
        for offline,name in suite_runs(group):
            args=["--package="+str(suite["package"]),*(["--offline"] if offline else [])]
            logged(path,name,"node","tests/native-advanced-guest.cjs",*args)
            first=require_ownership_receipt(path,name,suite["routes"][0]["id"],seen_nonces)
            p,m,r=require_route_coverage(lock,path,name,group,offline,seen_runs,seen_capacity_ids,first)
            pairs.extend(p);mutable.extend(m);stages.extend(r)
        batches=2*((suite["mutablePaths"]+23)//24)
        need(len(pairs)==21 and len(seen_runs)==42 and len(mutable)==batches and
             sum(len(x["rows"]) for x in mutable)==2*suite["mutablePaths"] and
             len(stages)==len(seen_capacity_ids)==(24 if group=="ne7" else 0) and len(seen_nonces)==2,
             "targeted actual pair/mutable/stage/first-ready union incomplete")
    except Exception as failure:
        first_failure=failure
        (path/"first-test-failure.txt").write_text(str(failure)+"\n")
    finally:
        try:verify_site(site,path,"site-after.txt")
        except Exception as failure:
            (path/"site-after-failure.txt").write_text(str(failure)+"\n")
            if first_failure is None:first_failure=failure
    if first_failure is not None:raise first_failure
    (path/"lane-pass.json").write_text(json.dumps({"group":group,"target":lock["target"],"site":site,
        "coverage":pairs,"mutableReceipts":mutable,"capacityStages":stages,"firstReadyReceipts":len(seen_nonces)},indent=2)+"\n")
    print("PASS actual targeted "+group+" lane; independent raw artifact union remains required.",flush=True)


def verify(lock,artifact_root,output):
    """Read artifact independently; never overwrite original raw log/receipt files."""
    need(os.environ.get("GITHUB_REPOSITORY")==REPO and os.environ.get("GITHUB_REF")==TRIGGER,"wrong verification branch")
    output.mkdir(parents=True,exist_ok=True)
    problems=[];all_pairs=set();seen_nonces=set();seen_runs=set();seen_capacity_ids=set()
    sites=set();releases=set();lanes={};all_mutable=all_rows=all_stages=0
    expected_dirs={"native-ne6-ne7-evidence-"+group for group in GROUPS}
    found={p.name for p in artifact_root.iterdir() if p.is_dir()} if artifact_root.is_dir() else set()
    if found!=expected_dirs:problems.append("actual artifact lane set mismatch")
    if os.environ.get("QUALIFY_RESULT")!="success":problems.append("one or more actual qualification jobs did not complete successfully")
    expected_import={"base":lock["base"],"launcherParent":lock["launcher_parent"],"evidence":lock["evidence"],
                     "target":lock["target"],"chain":lock["chain"],"bundle_sha256":[b["sha256"] for b in lock["bundles"]]}
    for group,suites in GROUPS.items():
        path=artifact_root/("native-ne6-ne7-evidence-"+group)
        checks=output/(group+"-recomputed");checks.mkdir(exist_ok=True)
        try:
            need(path.is_dir() and not path.is_symlink(),"missing actual evidence artifact")
            need(json.loads((path/"exact-import.json").read_bytes())==expected_import,"exact import receipt mismatched")
            need(json.loads((path/"locked-inputs.json").read_bytes())==lock["inputs"] and
                 json.loads((path/"locked-mutable-files.json").read_bytes())==lock["mutable_files"],
                 "locked source/mutable input receipts mismatched")
            need(sha((path/"source-only-release.json").read_bytes())==SOURCE_ONLY_RECEIPT and
                 (path/"source-only-site.txt").read_text().strip()=="site="+SOURCE_ONLY_SITE,"source-only receipt mismatched")
            bundle=(path/"source-bundle.log").read_text().splitlines()
            need(bundle.count("PASS browser Linux bundle: 1520 files, 1877344 bytes, reproducible and source-only")==1,
                 "exact source-bundle validation missing")
            if group=="ne7":check_host_preflight(lock,path)
            before=(path/"site-before.txt").read_text().strip();after=(path/"site-after.txt").read_text().strip()
            need(re.fullmatch(r"site=[0-9a-f]{64}",before) and before==after and before!="site="+SOURCE_ONLY_SITE,
                 "actual full-site before/after missing or mismatched")
            full=check_full_release(path/"release.json")
            build=(path/"build-full-guest.log").read_text().splitlines()
            builds=[re.fullmatch(r"Built C Foundry: ([0-9]+) verified files, ([0-9]+\.[0-9]) MB\.",line) for line in build if line.startswith("Built C Foundry: ")]
            need(len(builds)==1 and builds[0] is not None and int(builds[0].group(1))==full[2],"actual full-build raw inventory mismatch")
            need(not any((path/name).exists() for name in ("first-test-failure.txt","site-after-failure.txt")),"actual lane records failure")
            pairs=[];mutable=[];stages=[];before_nonces=len(seen_nonces);suite=suites[0]
            for offline,name in suite_runs(group):
                shutil.copyfile(path/(name+".log"),checks/(name+".log"))
                first=require_ownership_receipt(checks,name,suite["routes"][0]["id"],seen_nonces)
                p,m,r=require_route_coverage(lock,checks,name,group,offline,seen_runs,seen_capacity_ids,first)
                pairs.extend(p);mutable.extend(m);stages.extend(r)
                suffixes=["-ownership-receipt.json","-coverage.json","-mutable-receipts.json"]
                if group=="ne7":suffixes.append("-capacity-receipts.json")
                else:need(not (path/(name+"-capacity-receipts.json")).exists(),"foreign NE6 capacity receipt")
                for suffix in suffixes:
                    need((checks/(name+suffix)).read_bytes()==(path/(name+suffix)).read_bytes(),
                         "saved actual receipt differs from independent raw recomputation")
            lane=json.loads((path/"lane-pass.json").read_bytes())
            need(lane=={"group":group,"target":lock["target"],"site":before,"coverage":pairs,"mutableReceipts":mutable,
                        "capacityStages":stages,"firstReadyReceipts":len(seen_nonces)-before_nonces},
                 "lane declared actual receipt mismatch")
            expected={(route_name(x["id"]),width,offline) for x in suite["routes"] for offline in (False,True)
                      for width in ((390,) if offline else (390,768))}
            current={(p["route"],p["width"],p["offline"]) for p in pairs}
            batches=2*((suite["mutablePaths"]+23)//24);row_count=sum(len(x["rows"]) for x in mutable)
            need(len(pairs)==21 and current==expected and not current&all_pairs and len(mutable)==batches and
                 row_count==2*suite["mutablePaths"] and len(stages)==(24 if group=="ne7" else 0) and
                 len(seen_nonces)-before_nonces==2,"independent actual scoped route/mutable/stage/first-ready union incomplete")
            all_pairs.update(current);all_mutable+=len(mutable);all_rows+=row_count;all_stages+=len(stages)
            sites.add(before);releases.add(full)
            lanes[group]={"site":before,"fullReleaseSha256":full[0],"fullReleaseId":full[1],"pairs":len(pairs),
                          "mutableBatches":len(mutable),"mutableRows":row_count,"capacityStagePairs":len(stages),"firstReadyReceipts":2}
        except Exception as failure:problems.append(group+": "+str(failure))
    need_expected={(route_name(x["id"]),width,offline) for suites in GROUPS.values() for x in suites[0]["routes"]
                   for offline in (False,True) for width in ((390,) if offline else (390,768))}
    if len(all_pairs)!=42 or all_pairs!=need_expected or len(seen_runs)!=84 or len(seen_nonces)!=4 or all_mutable!=34 or all_rows!=732 or all_stages!=24 or len(seen_capacity_ids)!=24:
        problems.append("targeted independent actual 14-route/42-pair/34-frame/732-row/24-capacity/4-ownership union incomplete")
    if len(sites)!=1 or len(releases)!=1:problems.append("actual common full site/release differed or missing")
    receipt={"scope":"read-only exact targeted NE6/NE7 experiment; not all63 or canonical acceptance","target":lock["target"],
             "status":"hold" if problems else "passed","actualPairs":len(all_pairs),"expectedPairs":42,
             "actualMutableBatches":all_mutable,"expectedMutableBatches":34,"actualMutableRows":all_rows,"expectedMutableRows":732,
             "actualCapacityStagePairs":all_stages,"expectedCapacityStagePairs":24,"actualFirstReadyReceipts":len(seen_nonces),"expectedFirstReadyReceipts":4,
             "lanes":lanes,"problems":problems}
    (output/"targeted-verdict.json").write_text(json.dumps(receipt,indent=2)+"\n")
    need(not problems,"Targeted actual NE6/NE7 HOLD: "+"; ".join(problems))
    print("PASS independent targeted actual 14 routes/42 raw pairs,34 mutable frames/732 SHA rows,24 compiler stage pairs,84 displayed prefixes,4 first-ready receipts; not all63.",flush=True)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("action",choices=("import","qualify","verify"))
    parser.add_argument("--lock",type=Path,required=True);parser.add_argument("--lock-sha256",required=True)
    parser.add_argument("--staging",type=Path,required=True);parser.add_argument("--evidence-dir",type=Path,required=True)
    parser.add_argument("--group")
    args=parser.parse_args()
    raw=args.lock.read_bytes();need(sha(raw)==args.lock_sha256,"locked bytes changed")
    lock=json.loads(raw);validate_lock(lock)
    if args.action=="import":import_exact(lock,args.staging.resolve(),args.evidence_dir.resolve())
    elif args.action=="qualify":qualify(lock,args.evidence_dir.resolve(),args.group)
    else:verify(lock,args.staging.resolve(),args.evidence_dir.resolve())


if __name__=="__main__":
    main()
