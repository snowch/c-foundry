#!/usr/bin/env python3
"""Verify actual immutable inputs; bounded extraction of known ZIP/tar payloads only."""
import hashlib,json,os,pathlib,re,shutil,stat,subprocess,sys,tarfile,zipfile
P=pathlib.Path
HERE=P(__file__).resolve().parent
LOCK=json.loads((HERE/'lock.json').read_text())
def req(ok,msg):
    if not ok:raise ValueError(msg)
def sha(b):return hashlib.sha256(b).hexdigest()
def file_sha(p):
    h=hashlib.sha256()
    with P(p).open('rb') as f:
        for block in iter(lambda:f.read(1024*1024),b''):h.update(block)
    return h.hexdigest()
def doc(p):return json.loads(P(p).read_bytes())
def exact_file(p,sha256,size=None):
    p=P(p);req(p.is_file() and not p.is_symlink() and (size is None or p.stat().st_size==size) and file_sha(p)==sha256,'Immutable input mismatch '+str(p))
def fresh_dir(p):
    p=P(p);p.mkdir();return p
def write(p,b):
    with P(p).open('xb') as f:f.write(b)
def inside_name(n):
    p=pathlib.PurePosixPath(n);return not p.is_absolute() and '..' not in p.parts and p.as_posix()==n and not any(x in n for x in ('\\','\x00')) and bool(p.parts)
def zip_rows(p):
    z=zipfile.ZipFile(p);files=z.infolist()
    req(len(files)<4000 and len(set(x.filename for x in files))==len(files),'Unexpected/duplicate ZIP members')
    req(sum(x.file_size for x in files)<=32*1024*1024,'ZIP expanded bound')
    for x in files:
        mode=stat.S_IFMT(x.external_attr>>16)
        req(inside_name(x.filename) and not x.is_dir() and mode in (0,stat.S_IFREG),'Unsafe/nonregular ZIP member: '+x.filename)
    return z
def role(zip,role,identity,build):
    names=set(zip.namelist());other={'build.json','learner.json','role-receipt.json','runner.log'}
    req(other<=names and all(n in other or n.startswith(role+'/') for n in names),'Unexpected production role file scope')
    req(zip.read('build.json')==build and zip.read('learner.json')==identity,'Different official role producer')
    r=json.loads(zip.read('role-receipt.json'));req(r['role']==role and r['schema']==1 and r['identity']==json.loads(identity) and r['build_receipt']==sha(build),'Wrong official role identity')
    req(set(r['files'])==names-{'role-receipt.json'} and all(sha(zip.read(n))==d for n,d in r['files'].items()),'Wrong complete production role byte inventory')
    return names-other
def verify_inputs(root):
    s=LOCK['source'];t=LOCK['template'];p=LOCK['prior'];base=LOCK['base']
    exact_file(root/'source.bundle',s['bundleSha'],s['bundleBytes'])
    exact_file(root/'template.tar.gz',t['sha'],t['bytes'])
    exact_file(root/'prepare.zip',p['prepareArtifact']['sha'],p['prepareArtifact']['bytes'])
    exact_file(root/'continuity.zip',p['continuityArtifact']['sha'],p['continuityArtifact']['bytes'])
    template=fresh_dir(root/'template')
    with tarfile.open(root/'template.tar.gz','r:gz') as tf:
        rows=tf.getmembers();names=[m.name for m in rows]
        req(len(rows)<50 and len(names)==len(set(names)) and sum(m.size for m in rows)<1024*1024,'Unexpected template archive size')
        req(all(inside_name(m.name) and '/' not in m.name and m.type in (tarfile.REGTYPE,tarfile.AREGTYPE) and m.mode==0o644 for m in rows),'Unsafe template member')
        data={m.name:tf.extractfile(m).read() for m in rows}
    req(sha(data['MANIFEST.json'])==t['manifestSha'],'Exact reviewed template manifest')
    m=json.loads(data['MANIFEST.json']);req(set(data)=={'MANIFEST.json',*m['files']},'Unexpected template file set')
    for n,v in m['files'].items():req(sha(data[n])==v['sha256'] and len(data[n])==v['bytes'],'Changed template bytes '+n)
    for n,b in data.items():write(template/n,b)
    def adapt(source,dest,patchname,patchsha,expected,changes):
        patch=HERE/patchname;exact_file(patch,patchsha)
        shutil.copytree(source,dest)
        subprocess.run(['patch','--batch','--forward','--fuzz=0','-p1','--input',str(patch)],cwd=dest,check=True)
        wanted={**expected,**changes}
        req(set(x.name for x in dest.iterdir())==set(wanted),'Unexpected template adaptation paths')
        for n,digest in wanted.items():exact_file(dest/n,digest)
        for n,digest in expected.items():exact_file(source/n,digest)
        return wanted
    expected={n:sha(b) for n,b in data.items()}
    common=LOCK['offlineBoundary'];intermediate=root/'common-template'
    commonExpected=adapt(template,intermediate,'offline-boundary.patch',common['patchSha'],expected,common['commonFiles'])
    observer=LOCK['publishedObserver'];adapted=root/'adapted-template'
    adapt(intermediate,adapted,'published-observer.patch',observer['patchSha'],commonExpected,observer['adaptedFiles'])
    req(LOCK['source']['commit']=='6c99f2ca6a20ba28d412ef70b1418928b40e4474','Provisional adapter cannot run another source')
    prior=fresh_dir(root/'prior')
    with zip_rows(root/'prepare.zip') as z:
        b=z.read('learner.json');req(sha(b)==p['identitySha'],'Wrong production sealed learner identity');write(prior/'learner.json',b)
        build=z.read('build.json');req(sha(build)==p['buildSha'],'Wrong official build receipt');write(prior/'build.json',build)
        role(z,'prepare',b,build)
    with zip_rows(root/'continuity.zip') as z:
        names=role(z,'continuity',b,build)
        for n in sorted(names):
            target=prior/n;target.parent.mkdir(parents=True,exist_ok=True);write(target,z.read(n))
    identity=doc(prior/'learner.json');build=doc(prior/'build.json');receipt=doc(prior/'continuity/receipt.json')
    exact_file(prior/'continuity/receipt.json',p['receiptSha']);exact_file(prior/'continuity/c-work.tar.gz',p['archiveSha'])
    req(all(identity[k]==base[k] for k in ('commit','tree')) and identity['bundle_sha256']==LOCK['canonicalCoreBundleSha'] and identity['run_id']==str(p['runId']) and identity['attempt']==p['attempt'] and identity['build_receipt']==p['buildSha'] and identity['site']==p['site'] and identity['nonce']==p['nonce'],'Production prior identity mismatch')
    req(all(build[k]==identity[k] for k in ('commit','tree','site','run_id','tar_sha256','artifact','plan')) and build['producer_attempt']==identity['attempt'] and build['nonce']==identity['producer_nonce'],'Production build lineage mismatch')
    req(receipt['commit']==base['commit'] and receipt['site']==p['site'] and receipt['run']==p['nonce'] and receipt['archive']['archive']==p['archiveSha'] and receipt['rawFrameNonces']==p['rawFrames'] and len(receipt['downloads'])==p['editedModules'],'Production actual receipt mismatch')
    names={x.relative_to(prior/'continuity').as_posix() for x in (prior/'continuity').rglob('*') if x.is_file()}
    req(names=={'receipt.json',*receipt['files'],*('module-downloads/'+n for n in os.listdir(prior/'continuity/module-downloads'))},'Unexpected actual prior receipt scope')
    for n,d in receipt['files'].items():exact_file(prior/'continuity'/n,d)
    print('PASS pinned published-base source/template/actual production archive and sealed prior lineage; strict raw verifier still required')
def metadata(root):
    p=LOCK['prior'];base=LOCK['base'];r=doc(root/'prior-run.json')
    req(r['id']==p['runId'] and r['head_sha']==base['commit'] and r['head_branch']=='main' and r['event']=='push' and r['run_attempt']==p['attempt'] and r['status']=='completed' and r['conclusion']=='success','Prior production run not exact accepted successful attempt')
    for n in ('prepareArtifact','continuityArtifact'):
        a=p[n];v=doc(root/(n+'.json'));w=v['workflow_run']
        req(v['id']==a['id'] and v['name']==a['name'] and v['size_in_bytes']==a['bytes'] and v['digest']=='sha256:'+a['sha'] and v['expired'] is False and w['id']==p['runId'] and w['head_sha']==base['commit'] and w['head_branch']=='main','Prior production artifact identity unavailable/differs')
    print('PASS actual readback prior successful production and exact artifact lineage')
def git(repo,*a):return subprocess.check_output(['git','-C',str(repo),*a],text=True).strip()
def git_bytes(repo,*a):
    return subprocess.check_output(['git','-C',str(repo),*a])
def tracked(repo,allowed):
    tree={};index={}
    for row in git_bytes(repo,'ls-tree','-rz','HEAD').split(b'\0'):
        if not row:continue
        meta,name=row.split(b'\t',1);mode,kind,digest=meta.decode().split()
        req(kind=='blob' and mode in ('100644','100755','120000'),'Unexpected source Git type')
        n=os.fsdecode(name);req(inside_name(n) and n not in tree,'Unsafe source path')
        tree[n]=(mode,digest)
    for row in git_bytes(repo,'ls-files','-s','-z').split(b'\0'):
        if not row:continue
        meta,name=row.split(b'\t',1);mode,digest,stage=meta.decode().split();n=os.fsdecode(name)
        req(stage=='0' and n not in index,'Invalid source index stage')
        index[n]=(mode,digest)
    req(tree==index,'Actual source index differs from exact HEAD')
    for n,(mode,digest) in tree.items():
        path=repo/n;info=path.lstat()
        if mode=='120000':
            req(stat.S_ISLNK(info.st_mode),'Tracked link differs')
            b=os.fsencode(os.readlink(path));actual=hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
        else:
            req(stat.S_ISREG(info.st_mode) and bool(info.st_mode&0o111)==(mode=='100755'),'Tracked mode/type differs '+n)
            h=hashlib.sha1(b'blob '+str(info.st_size).encode()+b'\0')
            with path.open('rb') as f:
                for block in iter(lambda:f.read(1024*1024),b''):h.update(block)
            actual=h.hexdigest()
        req(actual==digest,'Tracked source bytes differ '+n)
    unknown=[os.fsdecode(n) for n in git_bytes(repo,'ls-files','--others','--directory','--no-empty-directory','-z').split(b'\0') if n]
    req(all(n in allowed for n in unknown),'Unexpected untracked input: '+str(unknown))
    return tree
GENERATED={'tests/local-learner-range.generated.cjs','tests/local-learner-range-profile.generated.cjs','tests/local-continuity.generated.cjs','tests/local-continuity-evidence.generated.cjs','tests/local-continuity-profile.generated.cjs'}
def checkout(repo,expected):
    req(git(repo,'rev-parse','HEAD')==expected['commit'] and git(repo,'rev-parse','HEAD^{tree}')==expected['tree'] and git(repo,'status','--porcelain','--untracked-files=no')=='','Incorrect or dirty checkout')
    tracked(repo,GENERATED if expected==LOCK['base'] else {'node_modules/','.build/','.cache/'})
    exact_file(repo/'dist/assets/c-foundry-browser.tar.gz',LOCK['canonicalCoreBundleSha'])
    exact_file(repo/'dist/linux/terminal.mjs',LOCK['publishedObserver']['terminalSha'])
def launcher(repo):
    req(git(repo,'rev-parse','HEAD')==os.environ['GITHUB_SHA'] and git(repo,'show','-s','--format=%P','HEAD')==LOCK['base']['commit'],'Launcher exact HEAD or sole parent differs')
    delta=git(repo,'diff-tree','--no-commit-id','--name-status','-r','HEAD^','HEAD').splitlines()
    names={'.github/workflows/gpu-c-provisional-guest.yml',*('epoch-218/gpu-c-provisional-guest/'+n for n in ('lock.json','launch.sh','verify-inputs.py','published-observer.patch','offline-boundary.patch'))}
    req(set(delta)=={'A\t'+n for n in names},'Launcher not exact six additive paths')
    rows=tracked(repo,set())
    print(json.dumps({'commit':os.environ['GITHUB_SHA'],'tree':git(repo,'rev-parse','HEAD^{tree}'),'leaf':{n:{'git':rows[n][1],'sha256':file_sha(repo/n)} for n in sorted(names)}},sort_keys=True))
def verify_site(repo,folder,pinfile):
    checkout(repo,LOCK['source']);site=repo/'.build/site';cfg=doc(pinfile);build=doc(folder/'build.json')
    sys.path.insert(0,str(repo/'.github/scripts'))
    import part_ci
    output_file=folder/'build-outputs.txt';output_rows=output_file.read_text().splitlines();pairs=[row.split('=',1) for row in output_rows]
    req(all(len(x)==2 for x in pairs) and len(dict(pairs))==len(pairs),'Invalid exact producer outputs')
    outputs=dict(pairs);identity,_=part_ci.context(repo,LOCK['source']['commit'])
    trusted=part_ci.trusted_build(folder/'build.json',outputs,identity,os.environ['GITHUB_RUN_ID'],int(os.environ['GITHUB_RUN_ATTEMPT']))
    req(trusted==build,'Official trusted build differs')
    fp=part_ci.fingerprint(site,LOCK['source']['commit'])
    req(build['schema']==1 and build['commit']==cfg['commit']==LOCK['source']['commit'] and build['tree']==cfg['tree']==LOCK['source']['tree'] and build['site']==cfg['siteFingerprint']==fp and build['run_id']==os.environ['GITHUB_RUN_ID'] and build['producer_attempt']==int(os.environ['GITHUB_RUN_ATTEMPT']) and build['artifact']==f"required-part-site-{build['run_id']}-{build['producer_attempt']}" and all(re.fullmatch('[a-f0-9]{64}',build[k]) for k in ('plan','nonce','tar_sha256')),'Invalid exact official build receipt')
    req(file_sha(site/'release.json')==cfg['releaseManifestSha'],'Current site release bytes differ')
    exact_file(site/'linux/terminal.mjs',LOCK['publishedObserver']['terminalSha'])
    exact_file(site/'releases'/cfg['releaseId']/'linux/terminal.mjs',LOCK['publishedObserver']['terminalSha'])
    req(cfg['bootObserver']==LOCK['publishedObserver']['mode'],'Wrong provisional boot observer')
    archive=folder/'site.tar';h=hashlib.sha256()
    with archive.open('rb') as f:
        for block in iter(lambda:f.read(1024*1024),b''):h.update(block)
    req(h.hexdigest()==build['tar_sha256'],'Actual sealed full site tar differs')
    names={x.relative_to(site).as_posix() for x in site.rglob('*') if x.is_file()}
    seen=set()
    with tarfile.open(archive,'r:') as tf:
        for m in tf:
            n=m.name;req(n in names and n not in seen and m.isfile() and m.mode==0o644 and m.uid==m.gid==m.mtime==0,'Unexpected official site tar member')
            seen.add(n);h=hashlib.sha256()
            with tf.extractfile(m) as f:
                for block in iter(lambda:f.read(1024*1024),b''):h.update(block)
            req(m.size==(site/n).stat().st_size and h.hexdigest()==file_sha(site/n),'Actual sealed site tar member differs '+n)
    req(seen==names,'Incomplete official site archive')
    print(json.dumps({'source':cfg['commit'],'tree':cfg['tree'],'site':fp,'tar':build['tar_sha256'],'buildReceipt':file_sha(folder/'build.json'),'producerOutputs':file_sha(output_file),'fileCount':len(names),'release':cfg['releaseManifestSha']},sort_keys=True))
def pin(root,repo,old,out):
    checkout(repo,LOCK['source']);checkout(old,LOCK['base'])
    site=repo/'.build/site';release=doc(site/'release.json');req(release['commit']==LOCK['source']['commit'],'Wrong provisional full release')
    fingerprint=subprocess.check_output(['python3','.github/scripts/pages_ci.py','fingerprint'],cwd=repo,text=True).strip().removeprefix('site=')
    req(re.fullmatch('[a-f0-9]{64}',fingerprint),'Invalid official site fingerprint')
    result={'repo':str(repo),'site':str(site),'commit':LOCK['source']['commit'],'tree':LOCK['source']['tree'],'siteFingerprint':fingerprint,'releaseId':release['id'],'releaseManifestSha':file_sha(site/'release.json'),'coreBundleSha':LOCK['canonicalCoreBundleSha'],'priorRepo':str(old),'priorIdentity':str(root/'prior/learner.json'),'continuity':str(root/'prior/continuity'),'priorReceiptSha':LOCK['prior']['receiptSha'],'output':str(out),'bootObserver':LOCK['publishedObserver']['mode']}
    exact_file(root/'prior/learner.json',LOCK['prior']['identitySha']);exact_file(root/'prior/continuity/receipt.json',LOCK['prior']['receiptSha'])
    req(not out.exists(),'Qualification output must be new')
    print(json.dumps(result,indent=2))
if __name__=='__main__':
    if sys.argv[1]=='launcher' and len(sys.argv)==3:launcher(P(sys.argv[2]).resolve())
    elif sys.argv[1]=='site' and len(sys.argv)==5:verify_site(*(P(s).resolve() for s in sys.argv[2:]))
    elif sys.argv[1]=='metadata' and len(sys.argv)==3:metadata(P(sys.argv[2]).resolve())
    elif sys.argv[1]=='inputs' and len(sys.argv)==3:verify_inputs(P(sys.argv[2]).resolve())
    elif sys.argv[1]=='checkout' and len(sys.argv)==4:checkout(P(sys.argv[3]).resolve(),LOCK[sys.argv[2]])
    elif sys.argv[1]=='pin' and len(sys.argv)==6:pin(*(P(s).resolve() for s in sys.argv[2:]))
    else:raise SystemExit('invalid launcher operation')
