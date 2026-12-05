#!/usr/bin/env python3
"""Optional native host timing, not a Browser Linux or CI performance gate."""
import argparse
from pathlib import Path
import platform
import os
import shlex
import subprocess
import tempfile

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compiler',default='gcc')
parser.add_argument('--reference',action='store_true')
args=parser.parse_args()
root=Path(__file__).resolve().parent.parent
project=root/'native/projects/tinydb'
modules=('table','query','persistence','pager','index','planner','recovery','app','column','analytics','operators')
source=project/'.reference' if args.reference else project
compiler=shlex.split(args.compiler)
flags=['-std=c17','-Wall','-Wextra','-Wpedantic','-Werror','-O2','-I',str(project)]
print('Host:',platform.system(),platform.release(),platform.machine(),'visible_cpus='+str(os.cpu_count()),'reference='+str(args.reference),flush=True)
subprocess.run(compiler+['-dumpmachine'],check=True)
subprocess.run(compiler+['--version'],check=True)
print('Flags:',' '.join(flags),flush=True)
with tempfile.TemporaryDirectory(prefix='c-foundry-operators-bench-') as tmp:
    binary=Path(tmp)/'bench'
    subprocess.run(compiler+flags+[str(source/(n+'.c')) for n in modules]+
                   [str(project/'operators-bench.c'),'-o',str(binary)],check=True)
    subprocess.run([str(binary)],cwd=tmp,check=True,timeout=120)
