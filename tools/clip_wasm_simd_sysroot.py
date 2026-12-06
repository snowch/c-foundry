#!/usr/bin/env python3
"""Reproduce the pinned C-only SIMD profile archive from its exact package asset.

No network access: supply package/assets/bin/sysroot.tar.gz extracted from the
pinned @live-codes/clang-wasm@0.3.0 tarball, and a new output path. The checked-in
archive is not regenerated implicitly during a site or guest build.
"""
import argparse
import gzip
import hashlib
import tarfile
from pathlib import Path

SOURCE_BYTES = 5_401_380
SOURCE_SHA = '195e8083bace1baf86014f134a210db354cd77825988eaac7d262161cf496c4f'
OUTPUT_BYTES = 4_233_032
OUTPUT_SHA = '8571eebea9f32ca78e50bd397711fb844587096155a9537e07b4dbd1bd9f163e'
REQUIRED_DIRS = {'include/c++/v1', 'include/c++/v1/ext'}


def check(path: Path, size: int, digest: str) -> None:
    content = path.read_bytes()
    assert len(content) == size, f'{path} length does not match receipt'
    assert hashlib.sha256(content).hexdigest() == digest, f'{path} SHA-256 does not match receipt'


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    check(args.source, SOURCE_BYTES, SOURCE_SHA)
    retained = 0
    with tarfile.open(args.source, 'r:gz') as source, args.output.open('xb') as raw:
        with gzip.GzipFile(filename='', fileobj=raw, mode='wb', mtime=0, compresslevel=9) as zipped:
            with tarfile.open(fileobj=zipped, mode='w|', format=tarfile.USTAR_FORMAT) as archive:
                for entry in source:
                    if entry.name.startswith('include/c++/') and entry.name not in REQUIRED_DIRS:
                        continue
                    # Preserve mode and actual unmodified retained file bytes.
                    entry.uid = entry.gid = 0
                    entry.uname = entry.gname = ''
                    entry.mtime = 0
                    archive.addfile(entry, source.extractfile(entry) if entry.isfile() else None)
                    retained += 1
    assert retained == 251, retained
    check(args.output, OUTPUT_BYTES, OUTPUT_SHA)
    print(f'PASS reproducible C-only SIMD sysroot: {retained} entries, {OUTPUT_BYTES} bytes, {OUTPUT_SHA}')


if __name__ == '__main__':
    main()
