#!/usr/bin/env python3
"""Verify actual blocked future-deadline admission closes or acquires space."""
import argparse
import errno
from pathlib import Path
import shlex
import subprocess
import tempfile

root=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compiler',default='gcc')
parser.add_argument('--sanitize',action='store_true')
parser.add_argument('--repetitions',type=int,choices=range(1,51),default=50)
args=parser.parse_args()
flags=shlex.split(args.compiler)+['-std=c17','-Wall','-Wextra','-Wpedantic','-Werror','-O1','-g','-pthread']
if args.sanitize: flags+=['-fsanitize=address,undefined','-fno-omit-frame-pointer']
source=root/'native/examples/multi-client-3'
driver=root/'native/admission-checks/waits.c'
with tempfile.TemporaryDirectory(prefix='c-foundry-admission-') as work:
    build=Path(work)
    for capacity in (4,2,1):
        for file in ('queue.h','queue.c','admission.h','admission.c'):
            text=(source/file).read_text()
            if file=='queue.h':
                assert text.count('WORK_CAP = 4')==1
                text=text.replace('WORK_CAP = 4',f'WORK_CAP = {capacity}')
            (build/file).write_text(text)
        obj=build/'admission.o'; binary=build/'waits'
        subprocess.run(flags+['-Dpthread_cond_timedwait=observed_timedwait','-c',
                       str(build/'admission.c'),'-o',str(obj)],check=True)
        subprocess.run(flags+['-I',str(build),str(driver),str(build/'queue.c'),str(obj),
                       '-o',str(binary)],check=True)
        result=subprocess.run([str(binary),'--repetitions',str(args.repetitions)],capture_output=True,text=True,timeout=45,check=True)
        expected=f'PASS capacity {capacity}: {args.repetitions} close and {args.repetitions} available-space timed waits\n'
        assert result.stdout==expected,result.stdout
        print(result.stdout,end='')
        injected=subprocess.run([str(binary),'--injected-error'],capture_output=True,text=True,timeout=10)
        assert injected.returncode==1 and injected.stdout=='' and injected.stderr==f'thread error {errno.EINVAL}\n',injected
        print(f'PASS injected non-timeout error: capacity {capacity}')
