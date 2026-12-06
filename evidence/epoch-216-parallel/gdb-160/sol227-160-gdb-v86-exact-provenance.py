#!/usr/bin/env python3
"""Read-only provenance check of exact actual guest failure + published v86 package.

Downloads the fixed official npm package for hash comparison only. Does not
extract files, run the package, run a guest, run a debugger or alter a repo.
"""
import argparse
import base64
import hashlib
import io
import json
from pathlib import Path
import re
import tarfile
import urllib.request
import zipfile

HERE = Path(__file__).resolve().parent
ARTIFACT_SHA = '1b51a01b068a8d98c67db7909aaf7a7475c1503d78aff49540cd26545e1ff3b0'
RELEASE_SHA = '693baaba70394b8f92a807c4693cf2f42fe5a6f0e3ce1514c848cbbb617fe5b6'
COMMIT = '3bb12fcb2552eb6549b65edf5022168fdddb6423'
RELEASE = '6ef43ade2bd59a9e266f15c3f59b28337414a290ec91c3c16ef33455687781bc'
META_URL = 'https://registry.npmjs.org/v86/0.5.473'
TARBALL_URL = 'https://registry.npmjs.org/v86/-/v86-0.5.473.tgz'
TARBALL_SHA1 = '281e7ced57fba1ee57de35a4e6700fc0f8508f52'
TARBALL_SRI = 'sha512-mNHB0DXDmfxn0CrlqCmlgMR1W7aKuD+sHmSctLcTROOwpOvbE4qsAhmaE6Vy+riQfcE4PfA2xvW59/ZXsYnHNw=='
ASSETS = {
    'libv86.mjs': {'bytes': 359819, 'sha256': 'f9f3b4cae7dafb882e10e51aae9137ec52d5aed5ffbc9026f9081c73bbaae4c8'},
    'v86.wasm': {'bytes': 2007347, 'sha256': '2f0c4150f266415b754a84a32e6f8e4c975a1d3abb94c78b047fa30027db1ef1'},
}


def sha(data):
    return hashlib.sha256(data).hexdigest()


def fetch(url, limit):
    with urllib.request.urlopen(url, timeout=30) as stream:
        assert stream.geturl() == url, 'unexpected redirect'
        data = stream.read(limit + 1)
    assert len(data) <= limit, 'bounded provenance download exceeded'
    return data


def package_receipt():
    raw_meta = fetch(META_URL, 256 * 1024)
    meta = json.loads(raw_meta)
    assert meta['name'] == 'v86' and meta['version'] == '0.5.473'
    assert meta['repository']['url'] == 'git+https://github.com/copy/v86.git'
    dist = meta['dist']
    assert (dist['tarball'], dist['shasum'], dist['integrity']) == (TARBALL_URL, TARBALL_SHA1, TARBALL_SRI)
    tar_bytes = fetch(TARBALL_URL, 8 * 1024 * 1024)
    assert hashlib.sha1(tar_bytes).hexdigest() == TARBALL_SHA1
    assert 'sha512-' + base64.b64encode(hashlib.sha512(tar_bytes).digest()).decode() == TARBALL_SRI
    with tarfile.open(fileobj=io.BytesIO(tar_bytes)) as archive:
        members = archive.getmembers()
        assert len(members) == dist['fileCount'] == 11
        assert len({member.name for member in members}) == len(members)
        matches = {}
        for name, expected in ASSETS.items():
            member = archive.getmember('package/build/' + name)
            assert member.isfile() and member.size == expected['bytes']
            data = archive.extractfile(member).read()
            assert sha(data) == expected['sha256']
            matches[name] = {'bytes': len(data), 'sha256': sha(data), 'exactPinnedRuntime': True}
        member = archive.getmember('package/Readme.md')
        assert member.isfile() and member.size < 65536
        readme = archive.extractfile(member).read()
        lines = readme.decode().splitlines()
        line = '- Single stepping (trap flag, debug registers)'
        occurrences = [n + 1 for n, value in enumerate(lines) if value.strip() == line]
        assert occurrences == [11]
        assert 'Some features are missing' in '\n'.join(lines[:11])
    return {
        'registry': META_URL, 'metadataSha256': sha(raw_meta),
        'version': meta['version'], 'repository': meta['repository']['url'],
        'publishedTarball': TARBALL_URL, 'tarballBytes': len(tar_bytes), 'tarballSha256': sha(tar_bytes),
        'tarballSha1': TARBALL_SHA1, 'verifiedPublishedIntegrity': TARBALL_SRI,
        'actualRuntimeAssetMatches': matches,
        'readme': {'path': 'package/Readme.md', 'bytes': len(readme), 'sha256': sha(readme),
                   'line': occurrences[0], 'documentedMissingFeature': line[2:]},
    }


def artifact_receipt(path):
    raw = path.read_bytes()
    assert len(raw) == 23770 and sha(raw) == ARTIFACT_SHA
    with zipfile.ZipFile(io.BytesIO(raw)) as archive:
        release_raw = archive.read('release.json')
        assert sha(release_raw) == RELEASE_SHA
        release = json.loads(release_raw)
        assert release['commit'] == COMMIT and release['id'] == RELEASE
        files = {entry['path']: entry for entry in release['files']}
        for name, expected in ASSETS.items():
            assert {k: files['linux/runtime/' + name][k] for k in expected} == expected
        report = json.loads(archive.read('guided-debugger-guest.json'))
        assert report['qualified'] is False and not any(report[k] for k in ['blocked', 'failedResponses', 'pageErrors'])
        stages = [(stage['label'], stage['exitCode'], stage['elapsedMs']) for stage in report['stages']]
        assert [(name, code) for name, code, _ in stages] == [
            ('gdb_identity', 0), ('gdb_pty_preflight', 0), ('gdb_pty_mount', 0), ('gdb_static_protocol', 1)]
        before, after = report['ptyEvidence']['preflight'], report['ptyEvidence']['post']
        assert before['devptsSupported'] is True
        assert before['nodes']['/dev/ptmx']['kind'] == 'char'
        assert (before['nodes']['/dev/ptmx']['major'], before['nodes']['/dev/ptmx']['minor']) == (5, 2)
        assert before['nodes']['/dev/pts']['kind'] == before['nodes']['/dev/pts/ptmx']['kind'] == 'missing'
        assert before['pty']['ok'] is False and before['pty']['step'] == 'openpty' and before['pty']['errno'] == 2
        assert report['ptyEvidence']['correction']['mount']['exitStatus'] == 0
        assert after['pty']['ok'] is True and after['pty']['masterToSlave'] is True and after['pty']['slaveToMaster'] is True
        lines = report['stages'][-1]['capture']['lines']
        named = [line for line in lines if line.startswith('GDB_RECEIPT ')]
        assert len(named) == 1 and named[0].startswith('GDB_RECEIPT environment ')
        environment = json.loads(named[0].split(' ', 2)[2])
        assert environment['gcc'] == 'i586-alpine-linux-musl' and environment['static'] is True
        assert environment['gdb'] == 'GNU gdb (GDB) 16.3'
        failed = [line for line in lines if line.startswith('GDB_WORKER_FAILURE ')]
        assert len(failed) == 1
        failure = json.loads(failed[0].split(' ', 1)[1])
        assert failure['id'] == 8 and failure['phase'] == 'failed' and failure['build']['exitStatus'] == 0
        assert failure['failureDetail']['stage'] == 'inferior-wait' and failure['error'].endswith('SIGSEGV')
        tail = failure['transcriptTail'].replace('\\"', '"').replace('\\n', '\n')
        assert 'line="10",arch="i386"' in tail
        for token, name, value in [(14,'count','3'),(15,'total','0'),(16,'i','1'),(17,'values[0]','4'),
                                   (18,'values[1]','8'),(19,'values[2]','12'),(20,'values[i]','8')]:
            assert re.search(r'> -data-evaluate-expression "' + re.escape(name) + r'"\n(?:\(gdb\) ?\n)?' + str(token) + r'\^done,value="' + value + '"', tail)
        assert '> -exec-next' in tail and '21^running' in tail
        assert '*stopped,reason="signal-received",signal-name="SIGSEGV"' in tail
        assert 'func="main"' in tail and 'line="15",arch="i386"' in tail
        assert '22^exit' in tail
    return {
        'artifact': str(path), 'artifactSha256': ARTIFACT_SHA, 'releaseReceiptSha256': RELEASE_SHA,
        'commit': COMMIT, 'releaseId': RELEASE, 'stages': stages, 'qualified': False,
        'environment': environment, 'ptyBefore': before['pty'], 'ptyAfter': after['pty'],
        'actualStoppedLineBeforeStep': 10, 'actualInScopeValues': {'count':'3','i':'1','total':'0','values[i]':'8'},
        'actualStepCommand': '-exec-next', 'actualStepResult': failure['failureDetail'],
        'actualUnexpectedStop': {'signal':'SIGSEGV','sourceFunction':'main','sourceLine':15},
        'namedGdbReceipts': 1, 'requiredNamedGdbReceipts': 11,
    }


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--artifact', type=Path, default=HERE/'sol226-160-guided-debugger-pty-16008400293.zip')
    args = parser.parse_args()
    result = {'actualGuest': artifact_receipt(args.artifact), 'pinnedPackage': package_receipt(),
              'conclusion': 'Pinned runtime documents missing single-step; actual GDB step failed; no guest qualification.'}
    print(json.dumps(result, indent=2))
