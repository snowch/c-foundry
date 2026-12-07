#!/usr/bin/env python3
"""Transport one exact common site in the optional current-run experiment."""
import hashlib,json,os,pathlib,subprocess,sys,tarfile,time
ROOT=pathlib.Path.cwd()
SITE=ROOT/'.build/site'
CURRENT={'cda543055b36840c1630209bb026e9f912623132','1ddfd405ad73c67124773b62ab621124b25cd73f'}
def require(x,msg):
    if not x:raise ValueError(msg)
def sha(file):
    with open(file,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def nonce():
    # All jobs derive the same ID independently; an earlier run or retry cannot
    # be substituted even if source/site bytes happen to agree.
    data=['learner-range-v1',*[os.environ[x] for x in ['GITHUB_RUN_ID','GITHUB_RUN_ATTEMPT','GITHUB_SHA','SOURCE_SHA']]]
    return hashlib.sha256('\n'.join(data).encode()).hexdigest()[:32]
def fingerprint():
    commit=subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()
    require(commit==os.environ['SOURCE_SHA'] and commit in CURRENT,'wrong exact experiment source checkout')
    require(not subprocess.check_output(['git','status','--porcelain','--untracked-files=no'],text=True).strip(),'modified tracked source')
    s=subprocess.check_output(['python3','.github/scripts/pages_ci.py','fingerprint'],text=True).strip()
    require(s.startswith('site=') and len(s)==69,'bad independent site fingerprint')
    return commit,s[5:]
def pack(out):
    began=time.monotonic()
    commit,site=fingerprint()
    out.mkdir()
    tar=out/'site.tar'
    with tarfile.open(tar,'w',format=tarfile.PAX_FORMAT) as t:
        for p in sorted(SITE.rglob('*'),key=lambda p:p.relative_to(SITE).as_posix()):
            require(not p.is_symlink(),'site symlink')
            if p.is_dir():continue
            require(p.is_file(),'site nonregular file')
            info=tarfile.TarInfo(p.relative_to(SITE).as_posix())
            info.size=p.stat().st_size; info.mtime=0;info.uid=info.gid=0;info.mode=0o644
            with p.open('rb') as f:t.addfile(info,f)
    require(fingerprint()==(commit,site),'site changed while packaging')
    info={'scope':'exact-current-site','commit':commit,'site':site,'run':nonce(),'tar_sha':sha(tar),'tar_bytes':tar.stat().st_size,'pack_ms':round((time.monotonic()-began)*1000)}
    (out/'site-bundle.json').write_text(json.dumps(info,indent=2)+'\n')
    print(json.dumps(info))
    if os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'],'a') as f:f.write(f"site={site}\ntar_sha={info['tar_sha']}\n")
def unpack(src,expected_site,expected_tar):
    began=time.monotonic()
    require(set(p.name for p in src.iterdir())=={'site.tar','site-bundle.json'},'missing/extra common site artifact files')
    m=json.loads((src/'site-bundle.json').read_text());tar=src/'site.tar'
    require(m['scope']=='exact-current-site' and m['commit']==os.environ['SOURCE_SHA'] and m['run']==nonce(),'wrong current run/source identity')
    require(m['site']==expected_site and m['tar_sha']==expected_tar and sha(tar)==expected_tar,'common site transport digest mismatch')
    require(m['tar_bytes']==tar.stat().st_size,'common site byte size mismatch')
    require(not SITE.exists(),'pre-existing site not allowed')
    SITE.mkdir(parents=True)
    seen=set()
    with tarfile.open(tar,'r:') as t:
        for a in t:
            p=pathlib.PurePosixPath(a.name)
            require(a.isfile() and p.as_posix()==a.name and not p.is_absolute() and '..' not in p.parts and not a.name in seen,'unsafe/duplicate site member '+a.name)
            seen.add(a.name);dest=SITE/a.name;dest.parent.mkdir(parents=True,exist_ok=True)
            with dest.open('xb') as f: 
                import shutil
                shutil.copyfileobj(t.extractfile(a),f)
    commit,site=fingerprint();require(commit==m['commit'] and site==expected_site,'unpacked site differs from independently checked original manifest')
    print(json.dumps({'site':site,'tar_bytes':m['tar_bytes'],'tar_sha':expected_tar,'unpack_verify_ms':round((time.monotonic()-began)*1000)}))
if __name__=='__main__':
    action,*args=sys.argv[1:]
    if action=='nonce':print(nonce())
    elif action=='pack':pack(pathlib.Path(args[0]))
    elif action=='unpack':unpack(pathlib.Path(args[0]),args[1],args[2])
    else:raise ValueError('unknown action')
