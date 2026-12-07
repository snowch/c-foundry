#!/usr/bin/env python3
"""Disposable actual guest trial driver, separately uploaded (not runtime enablement)."""
import base64, hashlib, json, os, pathlib, sys, time, zlib
import native_companion_trial_helper as h
P=pathlib.Path
STARTER=P('/usr/local/lib/foundry/native-example-starter')
MUTABLE=P('/root/work/c-foundry/native')
CONFIG=P('/root/native_companion_trial_config.json')
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def now():return time.monotonic_ns()
def emit(kind,value):
    data=json.dumps(value,sort_keys=True,separators=(',',':'),default=lambda x: {'b64':base64.b64encode(x).decode('ascii')} if isinstance(x,bytes) else (_ for _ in ()).throw(TypeError(type(x)))).encode()
    check(len(data)<=1024*1024,'raw record bound')
    payload=base64.b64encode(zlib.compress(data,6)).decode('ascii')
    chunks=[payload[i:i+960] for i in range(0,len(payload),960)]
    for i,part in enumerate(chunks):
        print(f'TRIAL_RECORD {nonce} {kind} zlib {i+1}/{len(chunks)} {part}',flush=True)
        # Pace raw evidence transmission, not measured compile phases; the
        # browser composes overlapping bounded serial transcript snapshots.
        if (i+1)%8==0:time.sleep(.1)
def mark(stage):
    global last_stage
    last_stage=stage
    print(f'TRIAL_PROGRESS {nonce} {phase} {now()} {stage}',flush=True)
def check(value,msg):
    if not value:raise RuntimeError(msg)
def capture(phase_name,fn):
    global phase
    phase=phase_name;t=now();mark('request-begin')
    value=fn();end=now();mark('request-end')
    emit(phase,{'startNs':str(t),'finishNs':str(end),'value':value})
    return value
def rejected(fn,token):
    try:fn()
    except h.TrialFailure as e:
        check(token in str(e),'unexpected rejection '+str(e));return {'rejected':str(e),'capture':e.capture}
    raise RuntimeError('expected rejection absent')
def main():
    global phase
    route=config['route'];case=config['case']
    check(route in h.MANIFESTS and case['id']==route,'wrong fixed route')
    check(h.digest(config['context'])==config['contextSha256'],'context digest mismatch')
    check(os.uname().machine in ('i386','i486','i586','i686'),'not actual x86 guest')
    check('alpine' in P('/etc/os-release').read_text().lower(),'not actual Alpine guest')
    before=[h.input_tree(root,route) for root in (STARTER,MUTABLE)]
    check(before==[h.INPUT_PINS[route]]*2,'immutable starter/mutable route mismatch')
    original=(STARTER/'examples'/route/'main.c').read_text();edited=original
    for edit in case['variants'][1]['edits']:
        check(edited.count(edit['from'])==1,'literal edit unavailable')
        edited=edited.replace(edit['from'],edit['to'])
    check(h.sha(original.encode())==config['starterSha256'] and h.sha(edited.encode())==config['editedSha256'],'actual selected source mismatch')
    emit('guest',{'route':route,'context':config['context'],'contextSha256':config['contextSha256'],
         'osRelease':P('/etc/os-release').read_text(),'uname':list(os.uname()),'kernelSha256':sha(P('/proc/version')),
         'helperSha256':sha(P(h.__file__)),'driverSha256':sha(P(__file__)),'configSha256':sha(CONFIG),
         'before':before,'manifestSha256':h.MANIFESTS[route],'starterSha256':h.sha(original.encode()),'editedSha256':h.sha(edited.encode())})
    # Observe actual subprocess calls without substituting any outcome or
    # bypassing the exact helper's integrity readbacks. The separate raw
    # original/split reference bytes and streams are qualification evidence.
    original_capture=h.raw_capture
    original_regular=h.regular;original_tool=h.tool_identity;original_dependency=h.dependency_identity
    observed=[];identity_processes=[];tool_detail=None;dependency_details=[];detail_current=None
    def observed_regular(path,limit=None,budget=None):
        resolved,value=original_regular(path,limit,budget)
        if detail_current is not None:
            row={'path':str(path),'resolved':resolved,'sha256':h.sha(value) if isinstance(value,bytes) else value}
            if str(path).endswith('/identity.d') and isinstance(value,bytes):row['bytes']=value
            detail_current['readbacks'].append(row)
        return resolved,value
    def observed_tool(root,env,budget,guest_context,progress,gcc_path):
        nonlocal detail_current,tool_detail
        if phase!='cold' or tool_detail is not None:return original_tool(root,env,budget,guest_context,progress,gcc_path)
        detail_current={'queries':[],'readbacks':[],'cwd':str(root.resolve()),'environment':h.digest(env),
              'platform':list(os.uname()),'guestContext':guest_context}
        try:
            value=original_tool(root,env,budget,guest_context,progress,gcc_path)
            detail_current['identity']=value;tool_detail=detail_current
            return value
        finally:detail_current=None
    def observed_dependency(root,source,flags,env,budget,tool,route_identity,progress,gcc_path):
        nonlocal detail_current
        if phase!='cold' or len(dependency_details)>=16:return original_dependency(root,source,flags,env,budget,tool,route_identity,progress,gcc_path)
        detail_current={'queries':[],'readbacks':[],'source':source,'cwd':str(root.resolve()),'flags':list(flags),
              'routeIdentity':route_identity,'toolchain':tool}
        try:
            value=original_dependency(root,source,flags,env,budget,tool,route_identity,progress,gcc_path)
            detail_current['identity']=value;dependency_details.append(detail_current)
            return value
        finally:detail_current=None
    h.regular=observed_regular;h.tool_identity=observed_tool;h.dependency_identity=observed_dependency
    def object_readback(cwd,path,budget):
        expected=P(cwd)/path
        resolved,contents=original_regular(expected,h.MAX_OBJECT,budget)
        check(P(resolved)==expected.absolute() and not expected.is_symlink() and contents.startswith(b'\x7fELF'),'actual private object readback mismatch')
        return {'path':path,'resolved':resolved,'bytes':len(contents),'sha256':h.sha(contents),'magic':contents[:4].hex(),'regular':True}
    def observed_capture(argv,cwd,env,budget,cap,limit=h.MAX_STREAM,input_data=b'',executable=None):
        stage=last_stage;t=now()
        link_inputs=[object_readback(cwd,path,budget) for path in argv if path.startswith('objects/') and path.endswith('.o')] if stage=='fresh-link' else None
        binary_path=P(argv[0]) if len(argv)==1 and argv[0].endswith('/example') else None
        binary_before=sha(binary_path) if binary_path else None
        result=original_capture(argv,cwd,env,budget,cap,limit,input_data,executable=executable)
        end=now()
        if detail_current is not None:
            query={'argv':argv,'startNs':str(t),'finishNs':str(end),'stdoutSha256':h.sha(result['stdout']),'stderrSha256':h.sha(result['stderr']),
                   **{k:result[k] for k in ('exit','timedOut','cancelled','stdoutTruncated','stderrTruncated')}}
            if '-E' not in argv and argv not in (['gcc','-dumpspecs'],['gcc','-print-search-dirs']):query['stdout']=result['stdout']
            detail_current['queries'].append(query)
        if stage=='toolchain-identity' or stage.startswith('preprocess-companion '):
            query={'phase':phase,'stage':stage,'argv':argv,'cwd':str(cwd),'startNs':str(t),'finishNs':str(end),
                   'stdoutSha256':h.sha(result['stdout']),'stderrSha256':h.sha(result['stderr']),
                   **{k:result[k] for k in ('exit','timedOut','cancelled','stdoutTruncated','stderrTruncated')}}
            if argv[0]=='gcc':query['executable']=executable
            # Stable actual component/loader output allows independent
            # normalization of fresh toolchain dynamic library locations.
            if stage=='toolchain-identity' and argv not in (['gcc','-dumpspecs'],['gcc','-print-search-dirs']):query['stdout']=result['stdout']
            identity_processes.append(query)
        if argv[0]=='gcc':
            check(executable==trial.gcc_path,'actual GCC executable not pinned')
            if ('-c' in argv or '-o' in argv) and '-E' not in argv:
                row={'phase':phase,'stage':stage,'argv':argv,'executable':executable,'cwd':str(cwd),'startNs':str(t),'finishNs':str(end),'capture':result}
                if '-c' in argv and h.complete(result) and result['exit']==0:row['objectAfter']=object_readback(cwd,argv[-1],budget)
                if stage=='fresh-link':row['linkInputs']=link_inputs
                observed.append(row)
            elif argv in (['gcc','--version'],['gcc','-dumpmachine']):
                observed.append({'phase':phase,'stage':stage,'argv':argv,'executable':executable,'cwd':str(cwd),'startNs':str(t),'finishNs':str(end),'capture':result})
        elif binary_path:
            observed.append({'phase':phase,'stage':stage,'argv':argv,'cwd':str(cwd),'startNs':str(t),'finishNs':str(end),
                 'beforeSha256':binary_before,'afterSha256':sha(binary_path),'inputSha256':h.sha(input_data),'capture':result})
        return result
    h.raw_capture=observed_capture
    with h.CompanionTrial(STARTER,config['contextSha256'],progress=mark) as trial:
        session=trial.session
        emit('session',{'path':str(session),'createdNs':str(trial.created),'mode':session.stat().st_mode&0o777,'gccPath':trial.gcc_path})
        capture('unadmitted',lambda:rejected(lambda:trial.run(route,'current',edited),'no independently shadow-admitted'))
        def run(mode,source=None,**kwargs):
            result=trial.run(route,mode,source,**kwargs)
            check(not list(session.iterdir()),'private request paths retained')
            return result
        cold=capture('cold',lambda:run('starter',shadow=True));check(cold.get('status')=='ran' and cold.get('currentReferenceVerified') is True,'cold shadow HOLD')
        admission=trial.admissions[route];entry=trial.cache[route]
        emit('admission',{'admittedNs':str(admission[0]),'keyDigest':admission[1],'objectSha256':list(admission[2]),'shadowBinarySha256':admission[3],
             'objects':[{'bytes':len(data),'sha256':h.sha(data)} for data,_ in entry['objects']],
             'cacheKeys':sorted(entry),'routeCount':len(trial.cache),'admissionCount':len(trial.admissions),'requestTreeEmpty':not list(session.iterdir())})
        warm=capture('warm-shadow',lambda:run('current',edited,verify_reference=True));check(warm.get('status')=='ran' and warm.get('currentReferenceVerified') is True,'warm shadow HOLD')
        plain=capture('warm',lambda:run('current',edited));check(plain.get('status')=='ran','warm actual HOLD')
        broken=capture('compile-negative',lambda:run('current',edited+'\n#error intentional_trial_selected_failure\n'));check(broken.get('status')=='build-failed','negative compile unexpectedly passed')
        trial.admissions[route]=(0,*admission[1:])
        capture('stale',lambda:rejected(lambda:trial.run(route,'current',edited),'stale companion identity'))
        trial.admissions[route]=admission
        # Deliberately change a private expected identity, not the real guest
        # project or sysheaders. Fresh actual preprocessing must reject it.
        import copy
        invalid=copy.deepcopy(entry['keys']);invalid[0]['dependencySha256']='0'*64
        trial.cache[route]={'keys':invalid,'objects':entry['objects']}
        capture('identity-negative',lambda:rejected(lambda:trial.run(route,'current',edited),'stale companion identity'))
        trial.cache[route]=entry
        other=next(r for r in h.MANIFESTS if r!=route)
        capture('cross-route',lambda:rejected(lambda:trial.run(other,'current',edited),'no independently shadow-admitted'))
        # Private copy dependency mutation after initial identity, before
        # selected compile. Real fresh pre-link GCC dependency pass detects it.
        def change_private(stage):
            mark(stage)
            if stage=='compile-selected':
                header=session/route/'native/projects/tinydb/table.h'
                header.write_bytes(header.read_bytes()+b'\n/* controlled trial private dependency change */\n')
        trial.progress=change_private
        capture('dependency-negative',lambda:rejected(lambda:trial.run(route,'current',edited),'companion identity changed before fresh link'))
        trial.progress=mark
        check(not list(session.iterdir()),'negative request tree retained')
    check(not session.exists() and not trial.cache and not trial.admissions,'private trial cleanup failed')
    h.raw_capture=original_capture;h.regular=original_regular;h.tool_identity=original_tool;h.dependency_identity=original_dependency
    emit('subprocesses',observed);emit('identity-processes',identity_processes)
    check(tool_detail is not None and len(dependency_details)==16,'actual detailed identities incomplete')
    emit('toolchain-detail',tool_detail);emit('dependency-detail',dependency_details)
    # Separate fresh session cannot reuse former cache. No new cold run.
    with h.CompanionTrial(STARTER,config['contextSha256'],progress=mark) as fresh:
        capture('new-session',lambda:rejected(lambda:fresh.run(route,'current',edited),'no independently shadow-admitted'))
        fresh_path=str(fresh.session)
    after=[h.input_tree(root,route) for root in (STARTER,MUTABLE)]
    check(after==before,'original guest source changed')
    emit('cleanup',{'sessionRemoved':not session.exists(),'cacheEmpty':not trial.cache,'admissionsEmpty':not trial.admissions,
         'freshSession':fresh_path,'freshRemoved':not P(fresh_path).exists(),'after':after})
if __name__=='__main__':
    config=json.loads(CONFIG.read_bytes());nonce=config['nonce'];phase='setup'
    check(len(nonce)==32 and all(ch in '0123456789abcdef' for ch in nonce),'nonce malformed')
    try:main()
    except Exception as e:
        emit('failure',{'type':type(e).__name__,'message':str(e),'capture':getattr(e,'capture',None)})
        raise
