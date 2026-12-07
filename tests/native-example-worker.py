#!/usr/bin/env python3
"""Actual native compiler and exchange protocol checks, not guest qualification."""
import importlib.util
import json
import tempfile
import sys
import time
from pathlib import Path

root = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("worker", root / "tools/local-linux/native_example_worker.py")
worker = importlib.util.module_from_spec(spec)
spec.loader.exec_module(worker)

with tempfile.TemporaryDirectory() as temp:
    exchange = Path(temp)
    startup = {"started": worker.timestamp(), "markerBefore": worker.timestamp()}
    (exchange / (worker.PREFIX + "v4.ready")).write_bytes(b"4")
    startup["markerPublished"] = worker.timestamp()
    for index, (example, before, after) in enumerate([
        ("files-bytes-1", "fseek(file, 0, SEEK_SET)", "fseek(file, -1, SEEK_SET)"),
        ("typed-transactions-2", "DB_TXN_INSERT,10,", "DB_TXN_INSERT,42,"),
        ("reliability-1", "WORKERS=4", "WORKERS=2"),
    ]):
        path = root / "native/examples" / example / "main.c"
        original = path.read_text()
        assert original.count(before) == 1
        def request(mode, source, n):
            id = f"{index * 10+n:032x}"
            prefix = exchange / (worker.PREFIX + id)
            Path(str(prefix)+".data").write_text(json.dumps({"id": id, "example": example, "file": "main.c", "mode": mode, "source": source}))
            marker = Path(str(prefix)+".request")
            marker.touch()
            probe = Path(str(prefix)+".probe")
            probe.write_text(json.dumps({"kind":"probe-request","action":"run","compiler":"gcc","id":id,"version":"4","example":example,"file":"main.c","mode":mode}))
            receipt = worker.acknowledge_probe(probe,id,startup,exchange)
            worker.serve_request(exchange, marker, id, root / "native", {id:receipt})
            result = json.loads(Path(str(prefix)+".result").read_text())
            assert result["id"] == id
            assert not marker.exists()
            assert not Path(str(prefix)+".data").exists()
            assert path.read_text() == original
            return result
        starter = request("starter", None, 1)
        edited = request("current", original.replace(before, after), 2)
        assert starter["status"] == edited["status"] == "ran", (starter, edited)
        a, b = starter["run"], edited["run"]
        if example == "files-bytes-1":
            assert a["stdout"].strip() == "Ada" and a["stderr"] == "" and a["exit"] == 0
            assert b["stdout"] == "" and b["stderr"].startswith("fseek:") and b["exit"] == 1
        elif example == "typed-transactions-2":
            assert "duplicate=1 success=0 generation=0 score30=90 count=3 output=77" in a["stdout"]
            assert "duplicate=0 success=1 generation=1 score30=91 count=4 output=1" in b["stdout"]
            assert a["exit"] == b["exit"] == 0
        else:
            for result, count in ((a, 4000), (b, 2000)):
                assert result["exit"] == 0
                assert "controlled_requests=1 controlled_busy=1" in result["stdout"]
                assert f"requests={count} busy_bounded=1" in result["stdout"]
                assert 0 <= int(result["stderr"].split("=")[1]) <= count
        broken = request("current", original + "\n#error pilot_test_build_failure\n", 3)
        assert broken["status"] == "build-failed" and "pilot_test_build_failure" in broken["build"]["stderr"]
        assert "run" not in broken
        print(example, "starter", a["stdout"].strip(), a["stderr"].strip(), "exit", a["exit"])
        print(example, "edited", b["stdout"].strip(), b["stderr"].strip(), "exit", b["exit"])
        print(example, "compiler error kept separate")
    # Request claiming and exact mode/identity rejection must not produce a fake run.
    invalid = worker.execute({"example": "files-bytes-1", "file": "main.c", "mode": "starter", "source": None}, root / "native")
    assert invalid["status"] == "ran"
    try:
        worker.execute({"example": "not-a-pilot", "file": "main.c", "mode": "starter", "source": None}, root / "native")
    except ValueError:
        pass
    else:
        raise AssertionError("An unknown example was accepted")
# Actual harmless output, timeout and descendant cleanup checks.
with tempfile.TemporaryDirectory() as temp:
    root = Path(temp)
    loud = worker.capture([sys.executable, "-c",
        "import sys; sys.stdout.write('x'*200000); sys.stderr.write('y'*190000)"], root, 3)
    assert loud["exit"] == 0 and not loud["timedOut"]
    assert loud["stdout"] == "x" * worker.MAX_OUTPUT and loud["stderr"] == "y" * worker.MAX_OUTPUT
    assert loud["stdoutTruncated"] and loud["stderrTruncated"]
    marker = root / "child-finished"
    child = f"import time,pathlib; time.sleep(1); pathlib.Path({str(marker)!r}).touch()"
    parent = f"import subprocess,sys,time; subprocess.Popen([sys.executable,'-c',{child!r}]); print('started',flush=True); time.sleep(10)"
    timed = worker.capture([sys.executable,"-c",parent],root,0.3)
    assert timed["timedOut"] and timed["exit"] is None and timed["stdout"].strip()=="started"
    time.sleep(1.2)
    assert not marker.exists(), "timed-out process group left a child running"
    # A naturally completed parent may leave descendants holding its pipes.
    orphan = f"import subprocess,sys; subprocess.Popen([sys.executable,'-c',{child!r}]); print('parent complete',flush=True)"
    done=worker.capture([sys.executable,"-c",orphan],root,3)
    assert done["exit"]==0 and not done["timedOut"] and done["stdout"].strip()=="parent complete"
    time.sleep(1.2)
    assert not marker.exists(), "completed request left a child running"
    start=time.monotonic()
    cancelled=worker.capture([sys.executable,"-c",parent],root,5,cancelled=lambda:time.monotonic()-start>0.3)
    assert cancelled["cancelled"] and not cancelled["timedOut"] and cancelled["exit"] is None
    time.sleep(1.2)
    assert not marker.exists(), "cancelled request left a child running"
    transfer="a"*32;prefix=worker.PREFIX+transfer
    for suffix in (".request",".data",".cancel",".abandon",".result"):
        (root/(prefix+suffix)).touch()
    worker.cleanup(root,transfer,"abandon")
    assert not list(root.glob(prefix+"*"))
    print("PASS bounded continuous stdout/stderr drain and actual process-group timeout/cancel/exit cleanup")
print("PASS real host-native pilot compiler/output/exit and request isolation")

# Actual regular-file challenge/response contract, independent of any mocked
# browser result. The browser creates this inode in the shared filesystem.
with tempfile.TemporaryDirectory() as temporary:
    exchange = Path(temporary)
    marker = exchange / (worker.PREFIX + "v4.ready")
    startup = {"started": worker.timestamp(), "markerBefore": worker.timestamp()}
    marker.write_bytes(b"4")
    startup["markerPublished"] = worker.timestamp()
    identity = "a" * 32
    prefix = worker.PREFIX + identity
    probe = exchange / (prefix + ".probe")
    request = {"kind": "probe-request", "action": "run", "compiler": "gcc", "id": identity, "version": "4",
               "example": "coordination-2", "file": "queue.h", "mode": "current"}
    probe.write_text(json.dumps(request))
    inode = probe.stat().st_ino
    worker.acknowledge_probe(probe, identity, startup, exchange)
    actual = json.loads(probe.read_text())
    assert probe.stat().st_ino == inode, "worker replaced host-owned inode"
    assert actual["inode"] == {"device": str(probe.stat().st_dev), "number": str(inode)}
    assert actual["kind"] == "probe-receipt" and actual["marker"] == "4"
    assert all(actual[key] == request[key] for key in ("id", "version", "example", "file", "mode", "action", "compiler"))
    stamps = [startup["started"], startup["markerBefore"], startup["markerPublished"], actual["ackBefore"]]
    assert list(map(lambda t: int(t["monotonicNs"]), stamps)) == sorted(int(t["monotonicNs"]) for t in stamps)
    # No new receipt for wrong version, nonce, route/file, invalid JSON, or
    # a marker that the actual guest worker cannot independently read.
    for changed in ({**request, "version": "2"}, {**request, "id": "b"*32},
                    {**request, "file": "main.c"}, {**request, "example": "unknown"}):
        before = json.dumps(changed); probe.write_text(before)
        worker.acknowledge_probe(probe, identity, startup, exchange)
        assert probe.read_text() == before
    probe.write_text("partial")
    worker.acknowledge_probe(probe, identity, startup, exchange)
    assert probe.read_text() == "partial"
    marker.write_bytes(b"2")
    probe.write_text(json.dumps(request))
    worker.acknowledge_probe(probe, identity, startup, exchange)
    assert json.loads(probe.read_text()) == request
    # Probe symlinks must not be opened or overwritten.
    probe.unlink(); target = exchange / "unrelated"; target.write_text("keep")
    probe.symlink_to(target)
    try:
        worker.acknowledge_probe(probe, identity, startup, exchange)
    except OSError:
        pass
    else:
        raise AssertionError("probe symlink was accepted")
    assert target.read_text() == "keep"
    probe.unlink(); probe.write_text(json.dumps(request))
    (exchange/(prefix+".probe-ack")).touch()
    worker.cleanup(exchange, identity, "probe-ack")
    assert not probe.exists() and not (exchange/(prefix+".probe-ack")).exists()
    assert target.read_text() == "keep"
    marker.write_bytes(b"4")
    repo = Path(__file__).resolve().parent.parent
    source = (repo / "native/examples/coordination-2/queue.h").read_text()
    payload = {"id": identity, "example":"coordination-2", "file":"queue.h", "mode":"current", "source":source}
    request_path = exchange/(prefix+".request")
    data_path = exchange/(prefix+".data")
    result_path = exchange/(prefix+".result")
    data_path.write_text(json.dumps(payload)); request_path.touch()
    worker.serve_request(exchange, request_path, identity, repo/"native", {})
    result = json.loads(result_path.read_text())
    assert result["status"] == "failed" and "ownership receipt" in result["message"]
    probe.write_text(json.dumps(request))
    receipt = worker.acknowledge_probe(probe,identity,startup,exchange)
    # Change the path to a different actual inode with identical bytes.
    replaced = probe.with_suffix(".replaced")
    probe.rename(replaced); probe.write_text(json.dumps(receipt))
    assert probe.stat().st_ino != replaced.stat().st_ino
    data_path.write_text(json.dumps(payload));request_path.touch()
    worker.serve_request(exchange,request_path,identity,repo/"native",{identity:receipt})
    result=json.loads(result_path.read_text())
    assert result["status"]=="failed" and "inode changed" in result["message"] and "run" not in result
    print("PASS actual same-inode guest probe writeback, exact timestamp/nonce/version/route, malformed/wrong marker/ownership rejection and cleanup")

# Actual separate interpreter lifecycle and live nonce acknowledgement on
# ordinary host files. No synthetic execution and no use of /exchange.
import subprocess
with tempfile.TemporaryDirectory() as temp:
    exchange = Path(temp)
    launch = time.monotonic_ns()
    log_path = exchange / "worker.log"
    code = ("import importlib.util,sys; from pathlib import Path; "
            "spec=importlib.util.spec_from_file_location('worker',sys.argv[1]); "
            "worker=importlib.util.module_from_spec(spec); spec.loader.exec_module(worker); "
            "worker.EXCHANGE=Path(sys.argv[2]); worker.main()")
    with log_path.open("wb") as log:
        process = subprocess.Popen([sys.executable, "-u", "-X", "importtime", "-c", code,
                                    str(Path(__file__).resolve().parent.parent / "tools/local-linux/native_example_worker.py"), temp],
                                   stdout=log, stderr=subprocess.STDOUT)
        try:
            marker = exchange / (worker.PREFIX + "v4.ready")
            deadline = time.monotonic() + 10
            while not marker.exists() or marker.read_bytes() != b"4":
                assert process.poll() is None and time.monotonic() < deadline
                time.sleep(0.02)
            transfer = "e" * 32
            probe = exchange / (worker.PREFIX + transfer + ".probe")
            probe.write_text(json.dumps({"kind": "probe-request", "action": "run", "compiler": "gcc", "id": transfer, "version": "4",
                                          "example": "files-bytes-1", "file": "main.c", "mode": "starter"}))
            inode = probe.stat().st_ino
            receipt = None
            while receipt is None:
                assert process.poll() is None and time.monotonic() < deadline
                try:
                    packet = json.loads(probe.read_text())
                    if packet.get("kind") == "probe-receipt":
                        receipt = packet
                except ValueError:
                    pass
                if receipt is None:
                    time.sleep(0.02)
            startup = receipt["startup"]
            assert receipt["id"] == transfer and receipt["inode"]["number"] == str(inode)
            assert receipt["version"] == "4" and receipt["marker"] == "4" and receipt["action"] == "run" and receipt["compiler"] == "gcc"
            assert startup["scriptEntry"] and startup["importsComplete"]
            imports = startup["moduleImports"]
            assert [entry["module"] for entry in imports] == ["json","base64","hashlib","sys","os","selectors","signal","stat","re","shutil","subprocess","tempfile","pathlib"]
            stamps = [startup["scriptEntry"], *imports, startup["importsComplete"], startup["started"], startup["markerBefore"], startup["markerPublished"], receipt["ackBefore"]]
            times = [int(stamp["monotonicNs"]) for stamp in stamps]
            assert times == sorted(times) and times[0] >= launch
            print("PASS actual live host interpreter phase and marker/nonce lifecycle, startup intervalNs", times[-2] - times[0])
            assert "import time:" in log_path.read_text() and "ready marker published" in log_path.read_text()
        finally:
            process.terminate()
            process.wait(timeout=3)

# Scoped 17-TU capacity correction: actual host fresh GCC builds and separate
# controlled timeout/cancel/manifest negatives. No successful guest invented.
import copy
import hashlib
import io
from contextlib import redirect_stdout
repo = Path(__file__).resolve().parent.parent
manifest = json.loads((repo / "native/examples/tests.json").read_text())
prepared = json.loads((repo / "tests/native-ne7-cases.json").read_text())["cases"]
heavy = [case for case in prepared if case["id"] in worker.HEAVY_BUILD_MANIFESTS]
assert len(heavy) == 4
for example, tests in manifest.items():
    if example in worker.HEAVY_BUILD_MANIFESTS:
        assert worker.build_capacity(example, "main.c", "gcc", tests[0]) == (
            360, worker.HEAVY_BUILD_MANIFESTS[example])
    elif example in worker.EDIT_FILES:
        assert worker.build_capacity(example, "main.c", "gcc", tests[0]) == (180, None)
for case in heavy:
    example = case["id"]
    test = manifest[example][0]
    mutations = []
    for key, value in (("sources", test["sources"][:-1]), ("sources", list(reversed(test["sources"]))),
                       ("flags", test["flags"][:-1]), ("input", "different"), ("expected", "stale")):
        changed = copy.deepcopy(test)
        changed[key] = value
        mutations.append((example, "main.c", "gcc", changed))
    mutations += [(example, "queue.h", "gcc", test), (example, "main.c", "clang", test)]
    for args in mutations:
        try:
            worker.build_capacity(*args)
        except ValueError:
            pass
        else:
            raise AssertionError("Unpinned heavy manifest, file or compiler accepted")

actual_capture = worker.capture
def measure(request, expect_capture=None):
    calls = []
    output = io.StringIO()
    def measured(argv, cwd, timeout, input_text=None, cancelled=lambda: False):
        calls.append((list(argv), timeout, Path(cwd)))
        if expect_capture:
            return expect_capture(argv, cwd, timeout)
        return actual_capture(argv, cwd, timeout, input_text, cancelled)
    worker.capture = measured
    try:
        with redirect_stdout(output):
            result = worker.execute(request, repo / "native")
    finally:
        worker.capture = actual_capture
    lines = output.getvalue().splitlines()
    assert len(lines) == 2 and lines[0].startswith("Native worked-example build capacity start ") and lines[1].startswith("Native worked-example build capacity finish ")
    begin, end = [json.loads(line.split(" capacity ", 1)[1].split(" ", 1)[1]) for line in lines]
    assert begin["id"] == end["id"] == request["id"]
    assert begin["example"] == request["example"] and begin["file"] == "main.c" and begin["mode"] == request["mode"] and begin["compiler"] == "gcc"
    assert 0 < begin["budgetSeconds"] <= 360 and begin["translationUnits"] == 17
    assert begin["sourceSha256"] == hashlib.sha256((request["source"] if request["mode"] == "current" else (repo / "native/examples" / request["example"] / "main.c").read_text()).encode()).hexdigest()
    assert begin["manifestSha256"] == worker.HEAVY_BUILD_MANIFESTS[request["example"]]
    command = ["gcc", "-std=c17", "-Wall", "-Wextra", "-Wpedantic", "-Werror", "-O1", "-g",
               *manifest[request["example"]][0]["flags"], *["native/examples/" + p for p in manifest[request["example"]][0]["sources"]], "-o", "example"]
    assert calls[0][:2] == (command, begin["budgetSeconds"])
    assert begin["commandSha256"] == hashlib.sha256(json.dumps(command, separators=(",", ":")).encode()).hexdigest()
    assert end["started"] == begin["started"]
    assert int(end["elapsedNs"]) == int(end["finished"]["monotonicNs"]) - int(begin["started"]["monotonicNs"]) >= 0
    assert not calls[0][2].exists(), "private build directory retained"
    return result, calls, end
serial = 1000
for case in heavy:
    example = case["id"]
    original = (repo / "native/examples" / example / "main.c").read_text()
    for variant in case["variants"][:2]:
        source = original
        for edit in variant["edits"]:
            assert source.count(edit["from"]) == 1
            source = source.replace(edit["from"], edit["to"])
        mode = "starter" if variant["name"] == "starter" else "current"
        serial += 1
        result, calls, record = measure({"id": f"{serial:032x}", "example": example, "file": "main.c", "mode": mode,
                                          "compiler": "gcc", "source": None if mode == "starter" else source,
                                          "timeout": 999999, "budgetSeconds": 999999})
        assert result["status"] == "ran" and result["run"]["exit"] == variant["exit"] == 0
        assert result["run"]["stdout"] == variant["stdout"] and result["run"]["stderr"] == ""
        assert result["executedSourceSha256"] == hashlib.sha256(source.encode()).hexdigest()
        assert record["exit"] == 0 and not record["timedOut"] and not record["cancelled"]
        assert len(calls) == 2 and calls[1][1] == 30, "fresh full compiler and actual unchanged program capture required"
        assert (repo / "native/examples" / example / "main.c").read_text() == original
        print("HOST_NATIVE_BUILD_CAPACITY_RECEIPT " + json.dumps(record, ensure_ascii=True))
        print("PASS actual scoped full 17-TU host GCC", example, mode, "bounded full original build cap360 run cap30", record["elapsedNs"], "ns")
example = "local-db-service-4"
original = (repo / "native/examples" / example / "main.c").read_text()
request = {"id": "a" * 32, "example": example, "file": "main.c", "mode": "current", "compiler": "gcc",
           "source": original + "\n#error intentional_capacity_compile_failure\n"}
broken, calls, record = measure(request)
assert broken["status"] == "build-failed" and "intentional_capacity_compile_failure" in broken["build"]["stderr"]
assert "run" not in broken and len(calls) == 1 and record["exit"] != 0
for status in ("timeout", "cancelled"):
    def failed_capture(argv, cwd, timeout):
        return {"exit": None, "timedOut": status == "timeout", "cancelled": status == "cancelled",
                "stdout": "", "stderr": "", "stdoutTruncated": False, "stderrTruncated": False}
    result, calls, record = measure({**request, "source": original}, failed_capture)
    assert result["status"] == ("build-failed" if status == "timeout" else "cancelled") and "run" not in result
    assert len(calls) == 1 and record["exit"] is None and record["timedOut"] == (status == "timeout") and record["cancelled"] == (status == "cancelled")
# Tampered immutable manifest row must fail closed before any compiler call.
with tempfile.TemporaryDirectory() as temporary:
    import shutil
    changed = Path(temporary) / "native"
    shutil.copytree(repo / "native", changed)
    bad_manifest = copy.deepcopy(manifest)
    bad_manifest[example][0]["sources"].pop()
    (changed / "examples/tests.json").write_text(json.dumps(bad_manifest))
    worker.capture = lambda *a, **k: (_ for _ in ()).throw(AssertionError("compiler called for unpinned manifest"))
    try:
        try:
            worker.execute(request, changed)
        except ValueError:
            pass
        else:
            raise AssertionError("tampered 17-TU manifest accepted")
    finally:
        worker.capture = actual_capture
print("PASS exactly four fixed manifest capacities, 28 wrong manifest/file/compiler controls, actual compile failure, timeout/cancel not run, copied manifest mismatch rejected")
