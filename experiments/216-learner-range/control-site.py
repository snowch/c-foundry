#!/usr/bin/env python3
"""Transport controls on a tiny synthetic release, never an actual Linux site."""
import importlib.util,sys,pathlib,tempfile,os,json,hashlib,tarfile,io,shutil
import site_bundle as b
spec=importlib.util.spec_from_file_location("actual_pages_ci",sys.argv[1]); pages=importlib.util.module_from_spec(spec);spec.loader.exec_module(pages)
def require_failure(name,action):
    try:action()
    except (ValueError,FileNotFoundError,tarfile.TarError) as e:
        print('REJECT',name,str(e)[:150]);return
    raise AssertionError('unexpected pass: '+name)
os.environ.update(GITHUB_RUN_ID='1',GITHUB_RUN_ATTEMPT='2',GITHUB_SHA='a'*40,SOURCE_SHA='1ddfd405ad73c67124773b62ab621124b25cd73f')
# This is a *synthetic* small site to exercise transport shape. Validate
# against exact real pages_ci.site_identity without bypassing that verifier.
with tempfile.TemporaryDirectory(dir='/dev/shm') as d:
    root=pathlib.Path(d);s=root/'test-site';s.mkdir()
    release='b'*64
    files={'index.html':b'<html>control</html>','linux/guest-00.bin':b'control bytes','assets/source.tar.gz':b'fake control bytes'}
    metadata={'schema':1,'id':release,'commit':os.environ['SOURCE_SHA'],'bytes':sum(map(len,files.values())),'files':[]}
    for name,data in files.items():
        metadata['files'].append({'path':name,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest()})
        for rel in (name,'releases/'+release+'/'+name):
            p=s/rel;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(data)
    for rel in ('release.json','releases/'+release+'/release.json'):
        (s/rel).write_text(json.dumps(metadata))
    (s/'sw.js').write_text('// control')
    b.SITE=s
    # The transport's Git and site fingerprint are independent in real run.
    # The fixture factor replaces only checkout identity, not site oracle.
    b.fingerprint=lambda:(os.environ['SOURCE_SHA'],pages.site_identity(b.SITE,os.environ['SOURCE_SHA']))
    b.pack(root/'bundle1');b.pack(root/'bundle2')
    one=root/'bundle1';two=root/'bundle2'
    m=json.loads((one/'site-bundle.json').read_text());site=m['site'];sha=m['tar_sha']
    assert b.sha(one/'site.tar')==b.sha(two/'site.tar')==sha
    print('PASS deterministic uncompressed exact-byte site transport on control fixture')
    b.SITE=root/'unpacked';b.unpack(one,site,sha);assert b.fingerprint()[1]==site
    print('PASS exact original site_identity verifies all unpacked control files')
    require_failure('preexisting site',lambda:b.unpack(one,site,sha))
    b.SITE=root/'wrong-run';os.environ['GITHUB_RUN_ATTEMPT']='3';require_failure('wrong attempt',lambda:b.unpack(one,site,sha));os.environ['GITHUB_RUN_ATTEMPT']='2'
    require_failure('wrong expected site',lambda:b.unpack(one,'0'*64,sha))
    require_failure('wrong expected tar',lambda:b.unpack(one,site,'0'*64))
    extra=one/'extra';extra.write_text('extra')
    require_failure('unexpected common artifact member',lambda:b.unpack(one,site,sha));extra.unlink()
    tar=one/'site.tar'
    original=tar.read_bytes();tar.write_bytes(original[:-1]+bytes([original[-1]^1]));require_failure('changed archive byte',lambda:b.unpack(one,site,sha));tar.write_bytes(original)
    # Test malformed archive shape with freshly recomputed transport hash;
    # even then the exact member and independent site oracle fails closed.
    def malformed(filename,duplicate=False,kind=None):
        with tarfile.open(tar,'w') as t:
            i=tarfile.TarInfo(filename);i.size=1
            if kind is not None:i.type=kind;i.size=0;i.linkname='index.html'
            t.addfile(i,io.BytesIO(b'x'))
            if duplicate:t.addfile(i,io.BytesIO(b'x'))
        bad={**m,'tar_sha':b.sha(tar),'tar_bytes':tar.stat().st_size}
        (one/'site-bundle.json').write_text(json.dumps(bad))
        return bad['tar_sha']
    for index,(label,filename,opt) in enumerate([
       ('traversal','../outside',{}),('absolute','/outside',{}),('duplicate','index.html',{'duplicate':True}),('link','inside',{'kind':tarfile.SYMTYPE})]):
        b.SITE=root/f'malformed-{index}';badsha=malformed(filename,**opt)
        require_failure(label,lambda:b.unpack(one,site,badsha))
print('PASS local transport controls only, not a new actual site')
