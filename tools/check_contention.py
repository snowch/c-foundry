#!/usr/bin/env python3
"""Check actual Chapter 51.1 POSIX return outcomes on native Linux."""
import argparse
import errno
from pathlib import Path
import re
import shlex
import subprocess
import tempfile

root=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument("--compiler",default="gcc")
args=parser.parse_args()
source=root/"native/examples/reliability-1/main.c"
wrapper=root/"native/contention-checks/trylock_error.c"
flags=shlex.split(args.compiler)+["-std=c17","-Wall","-Wextra","-Wpedantic",
    "-Werror","-Wshadow","-Winit-self","-Wuninitialized","-O2","-pthread"]
with tempfile.TemporaryDirectory(prefix="c-foundry-contention-") as directory:
    work=Path(directory)
    binary=work/"ordinary"
    subprocess.run(flags+[str(source),"-o",str(binary)],check=True)
    def run(binary,workers):
        result=subprocess.run([str(binary)],check=True,capture_output=True,text=True,timeout=15)
        assert result.stdout==f"controlled_requests=1 controlled_busy=1\nrequests={workers*1000} busy_bounded=1\n",result
        busy=re.fullmatch(r"observed_busy_attempts=(\d+)\n",result.stderr)
        assert busy and 0<=int(busy[1])<=workers*1000,result
        return int(busy[1])
    run(binary,4)
    single=work/"single.c"
    original=source.read_text()
    assert "WORKERS=4" in original
    single.write_text(original.replace("WORKERS=4","WORKERS=1",1))
    binary=work/"single"
    subprocess.run(flags+[str(single),"-o",str(binary)],check=True)
    assert run(binary,1)==0
    print("PASS original workload and single-worker zero-busy success path")
    binary=work/"injected"
    subprocess.run(flags+[str(source),str(wrapper),"-Wl,--wrap=pthread_mutex_trylock",
        "-o",str(binary)],check=True)
    result=subprocess.run([str(binary)],capture_output=True,text=True,timeout=15)
    assert result.returncode!=0,result
    assert result.stdout=="controlled_requests=1 controlled_busy=1\n",result
    assert result.stderr==f"thread error {errno.EINVAL}\n",result
    print("PASS injected non-EBUSY return reports status and stops before ordinary completion")
