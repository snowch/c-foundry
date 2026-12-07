#!/usr/bin/env python3
"""Actual host GCC execution of eight lesson pairs through real guest worker code."""
import importlib.util
import json
import tempfile
from pathlib import Path
import sys

base = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("worker", base / "tools/local-linux/native_example_worker.py")
worker = importlib.util.module_from_spec(spec)
spec.loader.exec_module(worker)
cases = json.loads((base / "tests/native-rollout-cases.json").read_text())
manifest = json.loads((base / "native/examples/tests.json").read_text())
receipts = []
with tempfile.TemporaryDirectory() as temp:
    exchange = Path(temp)
    startup = {"started": worker.timestamp(), "markerBefore": worker.timestamp()}
    (exchange / (worker.PREFIX + "v4.ready")).write_bytes(b"4")
    startup["markerPublished"] = worker.timestamp()
    for i, case in enumerate(cases):
        example = case["route"].replace("/", "-")
        file = case["file"]
        path = base / "native/examples" / example / file
        source = path.read_text()
        assert source.count(case["from"]) == 1
        assert worker.EDIT_FILES[example] == file
        assert manifest[example][0]["expected"].strip() == case["starter"]
        # All supplied units and headers must remain unchanged in the source tree.
        before = {p: p.read_bytes() for p in path.parent.iterdir() if p.is_file()}
        def request(mode, source, nr, chosen=file):
            id = f"{i*10+nr:032x}"
            prefix = exchange / (worker.PREFIX + id)
            Path(str(prefix)+".data").write_text(json.dumps({"id": id, "example": example, "file": chosen, "mode": mode, "source": source}))
            marker = Path(str(prefix)+".request");marker.touch()
            probe = Path(str(prefix)+".probe")
            probe.write_text(json.dumps({"kind":"probe-request","action":"run","compiler":"gcc","id":id,"version":"4","example":example,"file":chosen,"mode":mode}))
            receipt = worker.acknowledge_probe(probe,id,startup,exchange)
            worker.serve_request(exchange, marker, id, base / "native", {id:receipt})
            result = json.loads(Path(str(prefix)+".result").read_text())
            assert result["id"] == id
            assert not marker.exists() and not Path(str(prefix)+".data").exists()
            assert all(p.read_bytes() == bytes_ for p, bytes_ in before.items())
            return result
        starter = request("starter", None, 1)
        edited = request("current", source.replace(case["from"], case["to"]), 2)
        for result, key in ((starter, "starter"), (edited, "edited")):
            assert result["status"] == "ran", result
            assert result["build"]["exit"] == result["run"]["exit"] == 0
            assert result["run"]["stdout"].strip() == case[key], result
            assert not result["run"]["stderr"] and not result["run"]["stdoutTruncated"]
        receipts.append({"route": case["route"], "starter": starter, "edited": edited})
        if file == "queue.h":
            one = request("current", source.replace(case["from"], "WORK_CAP = 1"), 3)
            assert one["status"] == "ran" and one["run"]["stdout"].strip() == case["edited"].replace("capacity=3", "capacity=1")
            zero = request("current", source.replace(case["from"], "WORK_CAP = 0"), 4)
            assert zero["status"] == "build-failed" and "queue capacity must be positive" in zero["build"]["stderr"] and "run" not in zero
            wrong = request("current", source, 5, "main.c")
            assert wrong["status"] == "failed" and "selected source file" in wrong["message"]
            wrong = request("current", source, 6, "../queue.h")
            assert wrong["status"] == "failed"
            print("PASS actual header capacity 1, zero rejected at compile, wrong source file rejected")
        print("PASS actual host-native", case["route"], file, "starter/edited:", starter["run"]["stdout"].strip(), "=>", edited["run"]["stdout"].strip())
if len(sys.argv) == 2:
    Path(sys.argv[1]).write_text(json.dumps(receipts, indent=2)+"\n")
print("PASS eight actual native rollout pairs, header rebuild/negative controls and immutable originals")
