#!/usr/bin/env python3
"""Check independent expected bytes of the isolated SNP1/WAL teaching files."""
import argparse
from pathlib import Path

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('directory',type=Path)
parser.add_argument('--value',type=int,default=10)
parser.add_argument('--wal-bytes',type=int,choices=(0,7),default=0)
args=parser.parse_args()
if not 0<=args.value<=0xffffffff: parser.error('value must fit uint32_t')
snapshot=b'SNP1'+(3).to_bytes(8,'little')+args.value.to_bytes(4,'little')
wal=b'old-log' if args.wal_bytes else b''
for name,want in [('checkpoint.db',snapshot),('wal.log',wal)]:
    with (args.directory/name).open('rb') as file:
        actual=file.read(len(want)+1)
    if actual!=want: raise SystemExit('FAIL independent fixture: '+name)
print(f'PASS independent checkpoint bytes and WAL length: value={args.value} LSN=3 WAL={len(wal)}')
