#!/usr/bin/env python3
"""Check only the independently specified original two-row teaching artifact."""
import argparse
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('path', type=Path)
args = parser.parse_args()
expected = (
    bytes.fromhex('54 44 42 31 01 28 02 00')
    + bytes.fromhex('01 00 00 00 41 64 61') + bytes(29)
    + bytes.fromhex('5a 00 00 00 02 00 00 00 47 72 61 63 65')
    + bytes(27) + bytes.fromhex('50 00 00 00')
)
with args.path.open('rb') as source:
    actual = source.read(len(expected) + 1)
if actual != expected:
    raise SystemExit('FAIL: file is not the independently specified original 88-byte two-row fixture')
print('PASS original TDB1 fixture: 88 bytes; ID1 Ada90; ID2 Grace80')
