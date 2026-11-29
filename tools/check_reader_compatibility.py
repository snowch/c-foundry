#!/usr/bin/env python3
"""Compare the larger CLI and bounded portability reader on independent TDB1 fixtures."""
import argparse
from pathlib import Path
import shlex
import subprocess
import tempfile

root = Path(__file__).resolve().parent.parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compiler', default='gcc')
args = parser.parse_args()
flags = shlex.split(args.compiler) + ['-std=c17','-Wall','-Wextra','-Wpedantic','-Werror','-O1']
core = root / 'native/portability'

def fixture(count, name=b'Ada'):
    return bytes([0x54,0x44,0x42,0x31,1,40,count,0]) + b''.join(
        i.to_bytes(4,'little') + name.ljust(32,b'\0') + (90).to_bytes(4,'little')
        for i in range(1,count+1))

with tempfile.TemporaryDirectory(prefix='c-foundry-reader-check-') as work:
    work = Path(work)
    cli, audit = work/'tinydb-cli', work/'audit-reader'
    subprocess.run(flags + [str(root/'native/cli/tinydb.c'),'-o',str(cli)],check=True)
    subprocess.run(flags + [str(core/'reader-check.c'),str(core/'codec.c'),'-o',str(audit)],check=True)
    suffix = bytearray(fixture(1))
    suffix[16] = 0x58  # Ada, NUL, ordinary ASCII X; visible name is still Ada.
    version = bytearray(fixture(1)); version[4] = 2
    cases = [
        ('canonical-empty',fixture(0),0,True,True),
        ('canonical-one',fixture(1),1,True,True),
        ('canonical-eight',fixture(8),8,True,True),
        ('canonical-nine',fixture(9),9,True,False),
        ('canonical-128',fixture(128),128,True,False),
        ('noncanonical-padding',bytes(suffix),1,True,False),
        ('malformed-utf8',fixture(1,b'\xc2'),1,False,False),
        ('unknown-version',bytes(version),1,False,False),
    ]
    for label,data,count,cli_ok,audit_ok in cases:
        path = work/(label+'.tdb'); path.write_bytes(data)
        rows = ''.join(f'{i} | Ada | 90\n' for i in range(1,count+1))
        legacy = subprocess.run([str(cli),str(path),'--execute','SELECT * FROM people;'],
                                text=True,capture_output=True,timeout=10)
        assert legacy.returncode == (0 if cli_ok else 3), (label,legacy)
        if cli_ok: assert legacy.stdout == rows + f"{count} row{'' if count == 1 else 's'}\n", (label,legacy.stdout)
        bounded = subprocess.run([str(audit),str(path)],text=True,capture_output=True,timeout=10)
        assert bounded.returncode == (0 if audit_ok else 2), (label,bounded)
        expected = f'accepted count={count}\n'+rows if audit_ok else 'rejected preserved=1\n'
        assert bounded.stdout == expected, (label,bounded.stdout)
        assert path.read_bytes() == data, label
        print(f'PASS {label}: CLI {"accept" if cli_ok else "reject"}; audit {"accept" if audit_ok else "reject/preserve"}')
