#!/usr/bin/env python3
"""Fail-closed exact checkout, external archive and isolated actual guest artifact guards."""
import hashlib, io, json, os, pathlib, re, stat, subprocess, sys, tarfile
HERE=pathlib.Path(__file__).resolve().parent
LOCK=json.loads((HERE/'lock.json').read_bytes());SOURCE=LOCK['source'];PKG=LOCK['launcherPackage']
PREFIX='epoch-220/library164-actual-guest/'
WORKFLOW='.github/workflows/library164-actual-guest.yml'
PATHS={WORKFLOW}|{PREFIX+x for x in ('README.md','launch.sh','verify-inputs.py','lock.json','launcher.tar.gz')}
def need(ok,reason):
    if not ok:raise AssertionError(reason)
def record_bytes(data):return dict(bytes=len(data),sha256=hashlib.sha256(data).hexdigest())
def record_file(path):
    need(path.is_file() and not path.is_symlink(),'missing/linked exact file '+str(path))
    with path.open('rb') as f:h=hashlib.file_digest(f,'sha256').hexdigest()
    return dict(bytes=path.stat().st_size,sha256=h)
def safe(root,name):
    rel=pathlib.PurePosixPath(name)
    need(name and not rel.is_absolute() and '..' not in rel.parts and str(rel)==name,'unsafe exact relative path '+name)
    p=root/name
    need(p.is_file() and not p.is_symlink() and p.resolve().is_relative_to(root.resolve()),'nonregular exact path '+name)
    need(all(not x.is_symlink() for x in p.parents if x.is_relative_to(root)),'linked parent '+name)
    return p
def git(root,*args):
    env={k:v for k,v in os.environ.items() if not k.startswith('GIT_')}
    env.update(GIT_NO_REPLACE_OBJECTS='1',GIT_NO_LAZY_FETCH='1',GIT_CONFIG_NOSYSTEM='1',GIT_CONFIG_GLOBAL='/dev/null',GIT_TERMINAL_PROMPT='0')
    return subprocess.check_output(['git','-C',str(root),*args],env=env,stderr=subprocess.PIPE)
def g(root,*args):return git(root,*args).decode().strip()
def guard_launcher(root,commit):
    need(re.fullmatch('[a-f0-9]{40}',commit) and g(root,'rev-parse','HEAD')==commit,'wrong exact dedicated launcher checkout')
    base=LOCK['launcherParent']
    need(g(root,'show','-s','--format=%P',commit)==base and g(root,'rev-parse',base+'^{tree}')==LOCK['launcherParentTree'],
         'dedicated launcher must have sole actual accepted parent')
    # Exactly additive test-only launcher paths; no modifications to product,
    # ordinary workflows, role policy or source branch.
    delta=git(root,'diff-tree','--no-commit-id','--name-status','-r','-z',base,commit).split(b'\0')[:-1]
    need(len(delta)%2==0,'invalid launcher path delta')
    changes={delta[i+1].decode():delta[i].decode() for i in range(0,len(delta),2)}
    need(len(changes)*2==len(delta) and changes=={p:'A' for p in PATHS},'non-isolated launcher path delta')
    rows={}
    for name in sorted(PATHS):
        p=safe(root,name);need(p.read_bytes()==git(root,'show',commit+':'+name),'dedicated launcher file bytes drift '+name)
        rows[name]=record_file(p)
    need(rows[PKG['path']]=={k:PKG[k] for k in ('bytes','sha256')},'dedicated launcher tar exact identity')
    return {'commit':commit,'tree':g(root,'rev-parse',commit+'^{tree}'),'parent':base,'paths':rows}
def guard_source(root):
    source=SOURCE['commit'];base=LOCK['launcherParent']
    need(g(root,'rev-parse','HEAD')==source and g(root,'rev-parse','HEAD^{tree}')==SOURCE['tree']
         and g(root,'show','-s','--format=%P',source)==SOURCE['parent'],'wrong exact ordinary source checkout')
    need(g(root,'rev-parse',base+'^{tree}')==LOCK['launcherParentTree'],'wrong actual accepted source ancestor')
    need(g(root,'merge-base',base,source)==base,'ordinary source is not descended from accepted base')
    tree=git(root,'ls-tree','-rz','--full-tree',source).split(b'\0')[:-1]
    index=git(root,'ls-files','--stage','-z').split(b'\0')[:-1]
    expected=[];size=0
    for row in tree:
        meta,raw=row.split(b'\t',1);mode,kind,blob=meta.split()
        name=os.fsdecode(raw);need(kind==b'blob' and mode in (b'100644',b'100755'),'unsupported ordinary source mode '+name)
        path=safe(root,name);s=path.stat()
        need(bool(s.st_mode&stat.S_IXUSR)==(mode==b'100755'),'ordinary source mode drift '+name)
        h=hashlib.sha1(b'blob '+str(s.st_size).encode()+b'\0')
        with path.open('rb') as f:
            for b in iter(lambda:f.read(1024*1024),b''):h.update(b)
        need(h.hexdigest().encode()==blob,'ordinary source Git bytes drift '+name)
        expected.append(mode+b' '+blob+b' 0\t'+raw);size+=s.st_size
    need(sorted(index)==sorted(expected),'ordinary source index drift')
    need(not git(root,'ls-files','--others','--exclude-standard','-z'),'ordinary source untracked path')
    need(not git(root,'ls-files','--others','--ignored','--exclude-standard','-z','--','dist'),'ordinary source ignored path under dist')
    core=safe(root,'dist/assets/c-foundry-browser.tar.gz')
    need(record_file(core)=={'bytes':SOURCE['coreBytes'],'sha256':SOURCE['coreSha256']}
         and g(root,'rev-parse',source+':dist/assets/c-foundry-browser.tar.gz')==SOURCE['coreGitBlob'],'ordinary exact current core pin')
    return {'candidate':source,'tree':SOURCE['tree'],'parent':SOURCE['parent'],'acceptedBase':base,'trackedPaths':len(tree),'trackedBytes':size,
            'core':{'bytes':SOURCE['coreBytes'],'sha256':SOURCE['coreSha256'],'members':SOURCE['coreMembers'],'gitBlob':SOURCE['coreGitBlob']}}
def archive_payload(archive):
    need(record_file(archive)=={k:PKG[k] for k in ('bytes','sha256')},'external launcher tar exact pin')
    raw=archive.read_bytes()
    need(raw[:2]==b'\x1f\x8b' and raw[4:8]==bytes(4),'external launcher gzip deterministic timestamp')
    files={}
    with tarfile.open(fileobj=io.BytesIO(raw),mode='r:gz') as t:
        for m in t:
            prefix='library-guest-launcher/'
            rel=m.name.removeprefix(prefix);p=pathlib.PurePosixPath(rel)
            need(m.name.startswith(prefix) and rel and str(p)==rel and not p.is_absolute() and '..' not in p.parts
                 and m.isfile() and m.mode==0o600 and m.uid==m.gid==m.mtime==0 and rel not in files,
                 'noncanonical/unsafe/duplicate external launcher member '+m.name)
            need(m.size<=PKG['bytes']*2,'external launcher member size bound')
            files[rel]=t.extractfile(m).read()
    need(len(files)==PKG['files'],'wrong external launcher member count')
    return files
def check_members(files):
    need(record_bytes(files['manifest.json'])=={'bytes':PKG['manifestBytes'],'sha256':PKG['manifestSha256']},'external launcher manifest exact SHA')
    manifest=json.loads(files['manifest.json'])
    need(manifest['schema']==1 and manifest['requiredStages']==LOCK['required']['stages']
         and manifest['requiredGuestSourceHashes']==LOCK['required']['onlineSourceHashes']==LOCK['required']['offlineSourceHashes']
         and manifest['selectedSourceReceipts']==LOCK['required']['selectedReceipts'] and manifest['archiveMemberReceipts']==LOCK['required']['archiveMembers']
         and manifest['rawReceiptSchema']==LOCK['required']['rawSchema'] and manifest['maxInteractiveCommandBytes']==LOCK['required']['maxInteractiveCommandBytes'],'external launcher receipt requirements')
    rows={}
    for row in manifest['files']:
        rel=row['path'];need(set(row)=={'path','bytes','sha256'} and rel not in rows and rel!='manifest.json','invalid/duplicate external launcher manifest row')
        want={k:row[k] for k in ('bytes','sha256')}
        need(rel in files and record_bytes(files[rel])==want,'external launcher member bytes drift '+rel);rows[rel]=want
    need(len(rows)==PKG['manifestRows'] and set(files)==set(rows)|{'manifest.json'},'external launcher manifest/member inventory')
    raw=files['current-source-config.json']
    need(record_bytes(raw)=={'bytes':PKG['configBytes'],'sha256':PKG['configSha256']},'external exact current source configuration')
    c=json.loads(raw);x=c['current'];p=c['previousProduction']
    need((x['candidate'],x['tree'],x['parent'],x['acceptedBase'],x['core']['bytes'],x['core']['sha256'],x['core']['members'],x['core']['gitBlob'])
         ==(SOURCE['commit'],SOURCE['tree'],SOURCE['parent'],LOCK['launcherParent'],SOURCE['coreBytes'],SOURCE['coreSha256'],SOURCE['coreMembers'],SOURCE['coreGitBlob']),
         'external launcher current input differs from workflow source lock')
    need(len(x['ordinaryCorrectionInputs'])==manifest['ordinaryCorrectionPathCount']==SOURCE['ordinaryCorrectionPathCount'],
         'external exact ordinary correction path count differs')
    need(p['commit']==LOCK['launcherParent'] and p['tree']==LOCK['launcherParentTree'] and
         all(x[k] is None for k in ('currentFullRelease','currentFullImage','currentHostedRun')),'wrong previous production/current prebuild roles')
    need(set(p['filePins']).issubset(rows) and all(rows[k]==v for k,v in p['filePins'].items()),'previous production separate retention')
    return {'archive':{k:PKG[k] for k in ('bytes','sha256')},'manifest':record_bytes(files['manifest.json']),
            'sourceConfig':record_bytes(raw),'members':len(rows),'candidate':SOURCE['commit'],'previousProduction':p['release']}
def unpack(archive,dest):
    files=archive_payload(archive);receipt=check_members(files)
    need(not dest.exists() and not dest.is_symlink(),'external launcher extraction requires fresh destination')
    dest.mkdir(parents=True,mode=0o700)
    for name,data in files.items():
        path=dest/name;path.parent.mkdir(parents=True,exist_ok=True)
        with path.open('xb') as f:f.write(data)
    need(check_extracted(dest)==receipt,'external launcher extraction replay mismatch')
    return receipt
def check_extracted(dest):
    need(dest.is_dir() and not dest.is_symlink(),'missing/linked extracted launcher')
    files={}
    for p in dest.rglob('*'):
        need(not p.is_symlink(),'linked extracted launcher member')
        if p.is_dir():continue
        name=p.relative_to(dest).as_posix();files[name]=safe(dest,name).read_bytes()
    return check_members(files)
def site_guard(root,siteproof,fingerprint,run_id,attempt):
    outputs={}
    for line in safe(siteproof,'build-outputs.txt').read_text().splitlines():
        k,v=line.split('=',1);need(k not in outputs,'duplicate site producer output');outputs[k]=v
    build=json.loads(safe(siteproof,'build.json').read_bytes());tar=record_file(safe(siteproof,'site.tar'))
    need(set(outputs)=={'site','receipt','plan','commit','artifact'} and outputs=={
        'site':fingerprint,'receipt':record_file(safe(siteproof,'build.json'))['sha256'],
        'plan':build['plan'],'commit':SOURCE['commit'],'artifact':'required-part-site-%s-%s'%(run_id,attempt)},'exact current site producer output identity')
    need(build['schema']==1 and build['commit']==SOURCE['commit'] and build['tree']==SOURCE['tree']
         and build['site']==fingerprint and build['tar_sha256']==tar['sha256'] and build['run_id']==run_id
         and build['producer_attempt']==int(attempt) and build['artifact']==outputs['artifact']
         and re.fullmatch('[a-f0-9]{64}',build['nonce']),'exact current site producer receipt')
    return {'source':SOURCE['commit'],'tree':SOURCE['tree'],'site':fingerprint,'archive':tar,'build':record_file(safe(siteproof,'build.json'))}
def gate(evidence):
    pin= safe(evidence,'library-guest-pin.json').read_bytes()
    for p in ('library-guest/pin-before.json','library-guest/pin-after.json','pin-postflight.json'):
        need(safe(evidence,p).read_bytes()==pin,'actual guest exact final before/after/postflight pin drift '+p)
    current=json.loads(pin);raw=json.loads(safe(evidence,'library-guest/actual-library-guest.json').read_bytes());archive=safe(evidence,'library-guest/c-foundry-work.tar.gz')
    replay=[x for x in safe(evidence,'replay.log').read_text().splitlines() if x.startswith('PASS independent replay of actual library guest raw evidence ')]
    need(len(replay)==1,'missing independent actual full guest replay PASS')
    replay=json.loads(replay[0].removeprefix('PASS independent replay of actual library guest raw evidence '))
    need(raw['schema']==LOCK['required']['rawSchema'] and raw['kind']=='actual-full-browser-linux' and raw['pass'] is True
         and raw['candidate']==current['candidate']==SOURCE['commit'] and raw['tree']==current['tree']==SOURCE['tree']
         and raw['guestStarted'] is True and raw['offlineGuestStarted'] is True
         and len(raw['stages'])==len(raw['completed'])==LOCK['required']['stages']
         and len(raw['sourceHashes'])==LOCK['required']['selectedReceipts'] and len(raw['archive']['members'])==LOCK['required']['archiveMembers'],
         'incomplete actual guest or raw evidence counts')
    need(all('command' not in stage or len(stage['command'].encode('utf-8'))+1<=LOCK['required']['maxInteractiveCommandBytes'] for stage in raw['stages']),
         'actual raw stage exceeds measured exact interactive frame bound')
    need(replay=={'candidate':SOURCE['commit'],'release':current['release']['id'],'stages':LOCK['required']['stages'],
                  'archiveSha256':record_file(archive)['sha256']},'independent raw actual replay identity drift')
    need(safe(evidence,'site-before.json').read_bytes()==safe(evidence,'site-postflight.json').read_bytes() and
         safe(evidence,'source-before.json').read_bytes()==safe(evidence,'source-postflight.json').read_bytes(),'actual site/source mutated during qualification')
    return {'scope':'actual exact current library guest qualification only; not ordinary CI or deployment',
            'candidate':SOURCE['commit'],'tree':SOURCE['tree'],'release':current['release']['id'],'stageCount':LOCK['required']['stages'],
            'artifactArchive':record_file(archive),'launcherManifestSha256':PKG['manifestSha256']}
def main():
    mode=sys.argv[1];args=sys.argv[2:]
    if mode=='launcher':result=guard_launcher(pathlib.Path(args[0]).resolve(),args[1])
    elif mode=='source':result=guard_source(pathlib.Path(args[0]).resolve())
    elif mode=='unpack':result=unpack(pathlib.Path(args[0]).resolve(),pathlib.Path(args[1]).resolve())
    elif mode=='extracted':result=check_extracted(pathlib.Path(args[0]).resolve())
    elif mode=='site':result=site_guard(pathlib.Path(args[0]).resolve(),pathlib.Path(args[1]).resolve(),*args[2:])
    elif mode=='gate':result=gate(pathlib.Path(args[0]).resolve())
    else:raise AssertionError('unknown launcher guard mode')
    print(json.dumps(result,sort_keys=True,indent=2))
if __name__=='__main__':main()
