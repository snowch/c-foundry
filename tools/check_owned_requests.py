#!/usr/bin/env python3
"""Compile and check a serialized owned-request transfer and cleanup fixture."""
import argparse
from pathlib import Path
import shlex
import subprocess
import tempfile

root=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compiler',default='gcc')
parser.add_argument('--sanitize',action='store_true')
args=parser.parse_args()
flags=shlex.split(args.compiler)+['-std=c17','-Wall','-Wextra','-Wpedantic','-Werror','-O1','-g']
if args.sanitize: flags+=['-fsanitize=address,undefined','-fno-omit-frame-pointer']
with tempfile.TemporaryDirectory(prefix='c-foundry-owned-') as work:
    binary=Path(work)/'owned'
    subprocess.run(flags+[str(root/'native/owned-requests/owned.c'),'-o',str(binary)],check=True)
    result=subprocess.run([str(binary)],text=True,capture_output=True,timeout=10,check=True)
    expected=('transferred=1 full_retained=1 closed_retained=1 drained=1\n'
              'replies=1:ok:5,2:reject:5,3:ok:12\n'
              'released=1,1,1,1 exactly_once=1\n')
    assert result.stdout==expected,result.stdout
    print(result.stdout,end='')
