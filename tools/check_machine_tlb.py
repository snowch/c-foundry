#!/usr/bin/env python3
"""Observe actual safe POSIX mapping and literal edited results, not TLB timing."""
import argparse
import hashlib
import json
import re
import shlex
import subprocess
import sys
import tempfile
from pathlib import Path

root=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument("--compiler",default="gcc")
parser.add_argument("--record",action="store_true")
args=parser.parse_args()
cc=shlex.split(args.compiler)
source=root/"native/architecture/tlb-mapping.c"
strict=["-std=c17","-Wall","-Wextra","-Wpedantic","-Werror"]
version=subprocess.check_output(cc+["--version"],text=True).splitlines()[0]
target=subprocess.check_output(cc+["-dumpmachine"],text=True).strip()
build=root/".build/machine-tlb"
build.mkdir(parents=True,exist_ok=True)
supported=sys.platform.startswith("linux") or sys.platform=="darwin"
levels={}
page_size=None
for level in ("-O0","-O2"):
    exe=build/("mapping"+level)
    asm=build/("mapping"+level+".s")
    subprocess.run(cc+strict+[level,"-S",str(source),"-o",str(asm)],check=True)
    outputs={}
    for value in (17,23,0,255):
        subprocess.run(cc+strict+[level,f"-DFIRST={value}",str(source),"-o",str(exe)],check=True)
        output=subprocess.check_output([str(exe)],text=True)
        if supported:
            match=re.fullmatch(r"page bytes=(\d+) first=(\d+) last=(\d+)\n",output)
            assert match,output
            page,first,last=map(int,match.groups())
            assert page>=2 and first==value and last==29,output
            assert page_size is None or page_size==page
            page_size=page
        else:
            assert output=="SKIP anonymous POSIX mapping example on this target\n",output
        outputs[str(value)]=output
        print(version,target,level,output,sep="\n")
    levels[level]={"assembly":asm.read_text(),"outputs":outputs}
if supported:
    with tempfile.TemporaryDirectory(prefix="foundry-mapping-") as tmp:
        tmp=Path(tmp)
        raw=source.read_text()
        assert raw.count("#define FIRST 17")==1
        edited=tmp/"edited.c"
        edited.write_text(raw.replace("#define FIRST 17","#define FIRST 23"))
        exe=tmp/"edited"
        subprocess.run(cc+strict+["-O1",str(edited),"-o",str(exe)],check=True)
        assert subprocess.check_output([str(exe)],text=True)==f"page bytes={page_size} first=23 last=29\n"
    print("PASS safe native mapping original, literal edited and byte boundaries")
else:
    print("SKIP POSIX-only mapping; no mapping execution is claimed")
if args.record:
    assert supported and target=="x86_64-linux-gnu" and "gcc" in version.lower()
    data={"version":version,"target":target,"flags":" ".join(strict),"pageSize":page_size,
          "source":{"path":"native/architecture/tlb-mapping.c","text":source.read_text(),
                    "sha256":hashlib.sha256(source.read_bytes()).hexdigest()},"levels":levels}
    (root/"dist/tlb-evidence.js").write_text("window.TLB_EVIDENCE = "+json.dumps(data,indent=2)+";\n")
