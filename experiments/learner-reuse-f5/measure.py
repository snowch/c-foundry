"""Current actual guest process host monotonic elapsed time, never an outcome cache."""
import subprocess,time,json
from pathlib import Path
started=time.monotonic_ns()
result=subprocess.run(["node","tests/learner-104-run.cjs","c","tinydb-learner"])
elapsed=(time.monotonic_ns()-started+999999)//1000000
output=Path("test-results/learner-104")
output.mkdir(parents=True,exist_ok=True)
(output/"host-wall.json").write_text(json.dumps({"elapsed_ms":elapsed,"exit":result.returncode})+"\n")
raise SystemExit(result.returncode)
