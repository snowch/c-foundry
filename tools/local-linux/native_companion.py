#!/usr/bin/env python3
"""Exact route-private live worker companion objects; no persistent cache or outcomes.

Only four pinned immutable local-service manifests. Same private session/cwd
per route, fresh selected C compile/link/run every time. Admission requires a
fresh actual original one-command shadow and literal starter semantics.
"""
from pathlib import Path
import hashlib,json,os,re,selectors,shutil,signal,stat,subprocess,tempfile,time
from contextlib import contextmanager

MAX_SOURCE=1024*1024
MAX_STREAM=64*1024
MAX_PREPROCESS=2*1024*1024
MAX_DEPENDENCY=2*1024*1024
MAX_OBJECT=2*1024*1024
MAX_CACHE=16*1024*1024
MAX_TOOL_FILE=128*1024*1024
MAX_PRIVATE_TREE=64*1024*1024
SESSION_SECONDS=3600
ENTRY_SECONDS=1800
# Proposed finite trial envelopes, not production learner settings or a
# measured guest timing guarantee. Cold proof additionally compares actual
# original invocation in a separate bounded qualification stage.
TRIAL_SECONDS=360
COLD_TRIAL_SECONDS=480
SHADOW_SECONDS=360
PREPROCESS_SECONDS=20
COMPILE_SECONDS=45
IDENTITY_SECONDS=60
LINK_SECONDS=30
RUN_SECONDS=30
FLAGS=('-std=c17','-Wall','-Wextra','-Wpedantic','-Werror','-O1','-g',
       '-Inative/projects/tinydb','-pthread','-DDB_SERVICE_POSIX','-DDB_COORDINATOR_JOURNAL')
MANIFESTS={
 'local-db-service-1':'b738708c64d833d4833e5876754b84194319cb3e02f1b36c9cb73f3a13e1e302',
 'local-db-service-2':'ce0e0583a013331313683d60699d76a6a1fdb083dfbbe6d32093d38cbedf94f0',
 'local-db-service-3':'9007e31b9994bfde875204d1487dc60111b6af54f9e821cc4e2f2fc477f08ba2',
 'local-db-service-4':'9791a276fe9c14e9fbfd9aad7072d2cb9534e537fc9839599ce3263db8c69ac9',
}
INPUT_PINS = {'local-db-service-1': '46185af57f6d7b7916349099e215baa9fc0f2b0fc3194d7b12c6deda17f6cd0d', 'local-db-service-2': 'a0ce762876ab7ea5f1b094ab6df0dec442b9f608bd56f9e8c82bf72502bd6db8', 'local-db-service-3': 'fda44c54b49f16f945f33b5a7cdf8ac2de6c29d04205b0569b77526734a940b5', 'local-db-service-4': '9764b64868d3c37f2f2946ed7042eb0b51d2eebaa68134f685b5fa9b31123ce6'} # exact current standalone 98 project +18 route members
HEX=re.compile(r'[0-9a-f]{64}')
TOKEN=re.compile(r'[A-Za-z0-9_./+@-]+')
VOLATILE=re.compile(rb'\b__(?:DATE|TIME|TIMESTAMP)__\b')
class TrialFailure(RuntimeError):
 def __init__(self,message,capture=None):
  super().__init__(message);self.capture=capture
class BinaryIntegrityFailure(TrialFailure):
 pass
def need(value,message):
 if not value:raise TrialFailure(message)
def sha(data):return hashlib.sha256(data).hexdigest()
def digest(value):return sha(json.dumps(value,sort_keys=True,separators=(',',':'),ensure_ascii=True).encode())
def now():return time.monotonic_ns()
def regular(path,limit=None,budget=None):
 path=Path(path)
 try:
  resolved=path.resolve(strict=True)
  with resolved.open('rb') as f:
   info=os.fstat(f.fileno())
   need(stat.S_ISREG(info.st_mode),'nonregular dependency/input')
   need(info.st_size<=(MAX_TOOL_FILE if limit is None else limit),'input bound exceeded')
   if limit is None:
    h=hashlib.sha256();count=0
    for block in iter(lambda:f.read(65536),b''):
     if budget:budget.seconds(IDENTITY_SECONDS)
     count+=len(block);need(count<=MAX_TOOL_FILE,'tool file hash bound exceeded');h.update(block)
    value=h.hexdigest()
   else:
    if budget:budget.seconds(IDENTITY_SECONDS)
    value=f.read(limit+1);need(len(value)==info.st_size and len(value)<=limit,'input changed or exceeds bound')
   final=os.fstat(f.fileno())
   need((info.st_dev,info.st_ino,info.st_size,info.st_mtime_ns,info.st_ctime_ns)==
        (final.st_dev,final.st_ino,final.st_size,final.st_mtime_ns,final.st_ctime_ns),'input changed while reading')
  return str(resolved),value
 except OSError as e:raise TrialFailure('dependency/input unavailable') from e
class Budget:
 def __init__(self,seconds,cancelled=lambda:False,deadline_ns=None):
  proposed=now()+int(seconds*1e9)
  self.deadline=proposed if deadline_ns is None else min(proposed,deadline_ns)
  self.cancelled=cancelled
 def seconds(self,cap):
  need(not self.cancelled(),'private trial cancelled')
  left=(self.deadline-now())/1e9
  need(left>0,'private trial global deadline exhausted')
  return min(cap,left)

def raw_capture(argv,cwd,env,budget,cap,limit=MAX_STREAM,input_data=b'',executable=None):
 """Bounded raw-byte capture, no arbitrary shell, owned process-group cleanup."""
 deadline=min(budget.deadline,now()+int(budget.seconds(cap)*1e9))
 bufs={k:bytearray() for k in ('stdout','stderr')};trunc={k:False for k in bufs}
 timeout=cancel=False
 with tempfile.TemporaryFile() as stdin,selectors.DefaultSelector() as sel:
  stdin.write(input_data);stdin.seek(0)
  p=subprocess.Popen(argv,executable=executable,cwd=cwd,env=env,stdin=stdin,stdout=subprocess.PIPE,stderr=subprocess.PIPE,start_new_session=True)
  drain=None
  def kill():
   try:os.killpg(p.pid,signal.SIGKILL)
   except ProcessLookupError:pass
  try:
   for k,pipe in (('stdout',p.stdout),('stderr',p.stderr)):
    os.set_blocking(pipe.fileno(),False);sel.register(pipe,selectors.EVENT_READ,k)
   while True:
    t=now()
    if drain is None:
     cancel=bool(budget.cancelled());timeout=t>=deadline and not cancel
     if cancel or timeout or p.poll() is not None:kill();drain=t+1_000_000_000
    if drain is not None and (not sel.get_map() or t>=drain):break
    for key,_ in sel.select(.05):
     try:chunk=os.read(key.fd,65536)
     except BlockingIOError:continue
     if not chunk:sel.unregister(key.fileobj);continue
     k=key.data;bound=limit if k=='stdout' else MAX_STREAM
     kept=min(len(chunk),bound-len(bufs[k]));bufs[k].extend(chunk[:kept]);trunc[k]|=kept<len(chunk)
   exitcode=None if timeout or cancel else p.wait(timeout=2)
  finally:
   kill();p.stdout.close();p.stderr.close();p.wait(timeout=2)
 return {'exit':exitcode,'timedOut':timeout,'cancelled':cancel,'stdout':bytes(bufs['stdout']),'stderr':bytes(bufs['stderr']),
         'stdoutTruncated':trunc['stdout'],'stderrTruncated':trunc['stderr']}

def complete(r):return (type(r['exit']) is int and all(r[k] is False for k in ('timedOut','cancelled','stdoutTruncated','stderrTruncated')))
def silence(r):
 if not (complete(r) and r['exit']==0 and not r['stderr']):
  raise TrialFailure('identity/preprocess did not complete silently',r)
 return r['stdout']

def input_tree(starter,route,budget=None):
 """Exact shipped 98 project and18 route files; no mutable learner project."""
 native=Path(starter);records=[]
 for prefix in ('projects/tinydb','examples/'+route):
  directory=native/prefix
  need(directory.is_dir() and not directory.is_symlink(),'immutable starter directory missing')
  for p in sorted(directory.rglob('*')):
   need(not p.is_symlink(),'immutable starter contains symlink')
   if p.is_dir():continue
   resolved,value=regular(p,MAX_DEPENDENCY,budget)
   need(Path(resolved)==p.resolve(),'starter path resolution changed')
   records.append([p.relative_to(native).as_posix(),sha(value)])
 records.sort()
 need(len(records)==116 and digest(records)==INPUT_PINS[route],'immutable full route/project input map mismatch')
 return digest(records)

def tool_identity(root,env,budget,guest_context,progress,gcc_path):
 """Fresh resolved GCC driver/components/spec/search and dynamic-library bytes."""
 need(env==dict(os.environ),'trial environment changed')
 progress('toolchain-identity')
 sub=Budget(min(IDENTITY_SECONDS,budget.seconds(IDENTITY_SECONDS)),budget.cancelled,deadline_ns=budget.deadline)
 def query(args):
  r=raw_capture(args,root,env,sub,IDENTITY_SECONDS,MAX_PREPROCESS,executable=gcc_path if args[0]=='gcc' else None)
  return silence(r)
 def executable(name):
  found=shutil.which(name,path=env.get('PATH'))
  need(bool(found),'compiler component missing')
  resolved,h=regular(found,budget=sub)
  with Path(resolved).open('rb') as f:need(f.read(4)==b'\x7fELF','compiler wrapper/non-ELF unsupported')
  return [str(found),resolved,h]
 tools=[executable('gcc')]
 need(tools[0][1]==gcc_path,'resolved actual GCC path identity changed')
 for component in ('cc1','as','collect2','ld'):
  name=query(['gcc','-print-prog-name='+component]).decode('utf8').strip()
  need(TOKEN.fullmatch(name),'ambiguous compiler component')
  tools.append(executable(name))
 loader=shutil.which('ldd',path=env.get('PATH'));need(bool(loader),'loader identity unavailable')
 loader_path,loader_sha=regular(loader,budget=sub)
 deps=[]
 for _,path,_ in tools:
  rows=[]
  for line in query([loader,path]).decode('utf8').splitlines():
   line=line.strip()
   if not line or re.fullmatch(r'linux-(?:gate|vdso)\.so\.1\s+\(0x[0-9a-fA-F]+\)',line):continue
   match=re.fullmatch(r'(?:(?:[A-Za-z0-9_+.-]+)\s+=>\s+)?(/[A-Za-z0-9_./+@-]+) \(0x[0-9a-fA-F]+\)',line)
   need(match is not None,'ambiguous compiler dynamic library identity')
   resolved,h=regular(match[1],budget=sub);rows.append([match[1],resolved,h])
  need(rows,'no verified dynamic compiler libraries')
  deps.append([path,rows])
 target=query(['gcc','-dumpmachine']).decode('utf8').strip();need(TOKEN.fullmatch(target),'unknown GCC target')
 identity={'tools':tools,'libraries':deps,'loader':[loader,loader_path,loader_sha],'target':target,
           'version':sha(query(['gcc','--version'])),'specs':sha(query(['gcc','-dumpspecs'])),
           'search':sha(query(['gcc','-print-search-dirs'])),'environment':digest(env),
           'cwd':str(root.resolve()),'guestContext':guest_context,
           'platform':list(os.uname()),'osRelease':regular('/etc/os-release',budget=sub)[1],'kernel':regular('/proc/version',budget=sub)[1]}
 need(env==dict(os.environ),'trial environment changed during identity')
 return digest(identity)

def dependency_identity(root,source,flags,env,budget,tool,route_identity,progress,gcc_path):
 """Fresh actual GCC preprocessing and complete system-header dependency bytes."""
 need(TOKEN.fullmatch(source),'unsupported companion path')
 progress('preprocess-companion '+source)
 dep=root/'identity.d'
 try:
  raw=silence(raw_capture(['gcc',*flags,'-Wdate-time','-E','-MD','-MF',str(dep),'-MT','foundry-deps',source],
                          root,env,budget,PREPROCESS_SECONDS,MAX_PREPROCESS,executable=gcc_path))
  _,data=regular(dep,MAX_STREAM,budget)
  text=data.decode('utf8').replace('\\\n',' ')
  need(text.startswith('foundry-deps:'),'ambiguous dependency rule')
  names=text[len('foundry-deps:'):].split()
  # GCC legitimately lists coordinator.h more than once under these
  # exact pthread/service flags. Preserve every ordered occurrence, not
  # a lossy deduplicated key; ambiguous Make escaping is still rejected.
  need(names and names[0]==source and all(TOKEN.fullmatch(n) for n in names),'invalid complete dependencies')
  records=[]
  for name in names:
   p=Path(name);p=p if p.is_absolute() else root/p
   resolved,content=regular(p,MAX_DEPENDENCY,budget)
   need(not VOLATILE.search(content),'volatile dependency macro; no object reuse')
   records.append([name,resolved,sha(content)])
  detail={'routeIdentity':route_identity,'toolchain':tool,'cwd':str(root.resolve()),'source':source,
          'flags':list(flags),'preprocessedSha256':sha(raw),'dependencies':records}
  return {'key':digest(detail),'source':source,'dependencySha256':digest(records),'dependencyCount':len(records),
          'preprocessedSha256':detail['preprocessedSha256'],'toolchainSha256':tool}
 finally:dep.unlink(missing_ok=True)

class CompanionTrial:
 """Trial-only private session; no default worker integration or persistent objects."""
 def __init__(self,starter,guest_context,*,progress=lambda stage:None,cancelled=lambda:False):
  self.starter=Path(starter).resolve();need(isinstance(guest_context,str) and HEX.fullmatch(guest_context),'exact trial context digest required')
  self.context=guest_context;self.progress=progress;self.cancelled=cancelled
  self.env=dict(os.environ);self.created=now();self.cache={};self.admissions={}
  # Explicit trusted trial environment. Do not admit arbitrary compiler
  # search-path/plugin/loader overrides; the full remaining env is hashed.
  need(not any(self.env.get(k) for k in ('CPATH','C_INCLUDE_PATH','CPLUS_INCLUDE_PATH','GCC_EXEC_PREFIX',
       'COMPILER_PATH','LIBRARY_PATH','GCC_SPECS')) and
       not any(k.startswith('LD_') and value for k,value in self.env.items()),
       'unsupported compiler/loader environment override')
  entries=self.env.get('PATH','').split(os.pathsep)
  need(entries and all(entry and Path(entry).is_absolute() for entry in entries),'unsupported relative/empty compiler PATH entry')
  located=shutil.which('gcc',path=self.env['PATH'])
  need(located is not None and Path(located).is_absolute(),'actual GCC path unavailable')
  self.gcc_path=str(Path(located).resolve(strict=True))
  self.temporary=tempfile.TemporaryDirectory(prefix='native-companion-trial-')
  self.session=Path(self.temporary.name).resolve();need(stat.S_IMODE(self.session.stat().st_mode)==0o700,'private session mode')
 def close(self):self.cache.clear();self.admissions.clear();self.temporary.cleanup()
 def __enter__(self):return self
 def __exit__(self,*_):self.close()
 def _live(self,deadline_ns=None):
  t=now()
  need(t<self.created+SESSION_SECONDS*1_000_000_000 and not self.cancelled(),'private trial session expired/cancelled')
  if deadline_ns is not None:need(t<deadline_ns,'private trial entry/session expiry')
  need(self.env==dict(os.environ),'private trial environment changed')
 @contextmanager
 def _workspace(self,route,source,mode,budget):
  self._live();need(route in MANIFESTS and mode in ('starter','current'),'unsupported trial route/mode')
  self.progress("prepare-private-source")
  immutable=input_tree(self.starter,route,budget)
  manifest=json.loads((self.starter/'examples/tests.json').read_bytes())
  tests=manifest[route];need(isinstance(tests,list) and len(tests)==1,'invalid pinned manifest')
  test=tests[0];need(digest(test)==MANIFESTS[route] and tuple(FLAGS[7:])==tuple(test.get('flags',[])) and len(test['sources'])==17,'immutable trial manifest mismatch')
  paths=['native/examples/'+p for p in test['sources']]
  need(paths[0]=='native/examples/'+route+'/main.c' and all(p.startswith('native/examples/'+route+'/') for p in paths),'unexpected trial source selection')
  root=self.session/route
  need(not root.exists(),'private route workspace is not fresh')
  root.mkdir(mode=0o700)
  try:
   # Complete shipped native tree, bounded copy, never current mutable CP.
   count=total=0
   for p in self.starter.rglob('*'):
    budget.seconds(IDENTITY_SECONDS);need(not p.is_symlink(),'private starter symlink unsupported')
    rel=p.relative_to(self.starter);dest=root/'native'/rel
    if p.is_dir():dest.mkdir(parents=True,exist_ok=True);continue
    _,data=regular(p,MAX_DEPENDENCY,budget);count+=1;total+=len(data)
    need(count<=10000 and total<=MAX_PRIVATE_TREE,'private starter copy bound exceeded')
    dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(data)
   need(input_tree(root/'native',route,budget)==immutable,'private immutable copy mismatch')
   selected=root/paths[0]
   if mode=='starter':
    need(source is None,'starter cannot contain a draft')
    _,expected=regular(selected,MAX_SOURCE,budget)
   else:
    need(isinstance(source,str) and len(source.encode())<=MAX_SOURCE,'invalid selected source')
    expected=source.encode();selected.write_bytes(expected)
   self._selected(root,paths[0],expected,budget)
   (root/'objects').mkdir(mode=0o700)
   identity=digest({'route':route,'manifest':MANIFESTS[route],'immutableInputs':immutable,'cwd':str(root.resolve())})
   yield root,test,paths,identity,expected
  finally:shutil.rmtree(root)
 def _selected(self,root,path,expected,budget):
  self._live();budget.seconds(IDENTITY_SECONDS)
  selected=root/path
  need(not selected.is_symlink(),'selected source path changed')
  resolved,data=regular(selected,MAX_SOURCE,budget)
  need(Path(resolved)==selected.absolute() and data==expected,'selected source bytes/path changed')
 def _binary(self,root,budget,expected=None):
  # The actual executable is fresh and private. Its measured identity must
  # still describe the regular file at the exact lexical launch path, both
  # immediately before execution and before any cleanup/result acceptance.
  path=root/'example'
  try:
   self._live();budget.seconds(RUN_SECONDS)
   need(not path.is_symlink(),'private executable path changed')
   resolved,data=regular(path,MAX_OBJECT*4,budget)
   need(Path(resolved)==path.absolute() and data.startswith(b'\x7fELF'),'private executable path/format changed')
   if expected is not None:need(data==expected,'private executable bytes changed')
   return data
  except TrialFailure as failure:
   raise BinaryIntegrityFailure(str(failure),failure.capture) from failure
 def _cleanup_program(self,root,work):
  # Only this request's private paths. A contradictory cleanup must not
  # mask an executable-integrity failure and leave an unshadowed admission.
  try:
   shutil.rmtree(work)
   path=root/'example'
   if path.is_dir() and not path.is_symlink():shutil.rmtree(path)
   else:path.unlink(missing_ok=True)
  except OSError as error:
   raise BinaryIntegrityFailure('private executable/work cleanup failed') from error
 def _identities(self,root,paths,identity,budget,evidence,phase):
  start=now();tool=tool_identity(root,self.env,budget,self.context,self.progress,self.gcc_path)
  evidence.append({'stage':'toolchain-identity','phase':phase,'elapsedNs':str(now()-start),'toolchainSha256':tool})
  keys=[]
  for index,p in enumerate(paths[1:],1):
   start=now();key=dependency_identity(root,p,FLAGS,self.env,budget,tool,identity,self.progress,self.gcc_path);keys.append(key)
   evidence.append({'stage':'preprocess-companion '+str(index)+'/16','phase':phase,'elapsedNs':str(now()-start),
                    'source':p,'dependencyCount':key['dependencyCount'],'preprocessedSha256':key['preprocessedSha256']})
  return keys
 def _command(self,args,root,budget,cap,stage,input_data=b'',before=None):
  self._live();self.progress(stage)
  if before:before()
  self._live();budget.seconds(cap);start=now()
  r=raw_capture(args,root,self.env,budget,cap,MAX_STREAM,input_data,executable=self.gcc_path if args[0]=='gcc' else None)
  return r,{'stage':stage,'elapsedNs':str(now()-start),'exit':r['exit'],'timedOut':r['timedOut'],'cancelled':r['cancelled']}
 def _build_run(self,root,test,paths,objects,budget,verify_before_link,evidence,verify_selected,verify_objects):
  # Selected source physically compiled on every invocation, never cached.
  verify_selected()
  r,row=self._command(['gcc',*FLAGS,'-c',paths[0],'-o','objects/0.o'],root,budget,COMPILE_SECONDS,'compile-selected',before=verify_selected)
  evidence.append(row)
  try:verify_selected()
  except TrialFailure as failure:failure.capture=r;raise
  if not complete(r) or r['exit']!=0:return {'status':'build-failed','build':r,'stages':evidence}
  if r['stdout'] or r['stderr']:return {'status':'trial-unqualified-build-output','build':r,'stages':evidence}
  _,selected_object=regular(root/'objects/0.o',MAX_OBJECT,budget)
  need(selected_object.startswith(b'\x7fELF'),'fresh selected object not ELF')
  selected_object_sha=sha(selected_object)
  verify_before_link()
  def link_readback():
   verify_selected();verify_objects()
   need(sha(regular(root/'objects/0.o',MAX_OBJECT,budget)[1])==selected_object_sha,'fresh selected object changed before link')
  link_readback()
  r,row=self._command(['gcc',*FLAGS,'objects/0.o',*objects,'-o','example'],root,budget,LINK_SECONDS,'fresh-link',before=link_readback)
  evidence.append(row)
  if not complete(r) or r['exit']!=0:return {'status':'build-failed','build':r,'stages':evidence}
  if r['stdout'] or r['stderr']:return {'status':'trial-unqualified-build-output','build':r,'stages':evidence}
  # This actual successful link capture follows every verified silent
  # fresh compile. Preserve it as the real build capture, not a synthetic exit.
  actual_build=r
  # The linked binary is not retained outside this private request.
  binary=self._binary(root,budget)
  def verify_binary():self._binary(root,budget,binary)
  work=root/'run';work.mkdir()
  try:
   r,row=self._command([str(root/'example')],work,budget,RUN_SECONDS,'fresh-program',test['input'].encode(),before=verify_binary)
   try:verify_binary()
   except BinaryIntegrityFailure as failure:failure.capture=r;raise
  finally:self._cleanup_program(root,work)
  evidence.append(row)
  try:verify_selected()
  except TrialFailure as failure:failure.capture=r;raise
  return {'status':'ran' if complete(r) else 'run-incomplete','build':actual_build,'run':r,'binarySha256':sha(binary),'_transientBinary':binary,'stages':evidence}
 def _revoke(self,route):
  self.cache.pop(route,None);self.admissions.pop(route,None)
 def run(self,route,mode,source=None,*,shadow=False,verify_reference=False,request_deadline_ns=None):
  # A failed current reference comparison is evidence against this admission,
  # not a transient diagnostic after which unshadowed hits remain acceptable.
  try:
   result=self._run(route,mode,source,shadow=shadow,verify_reference=verify_reference,request_deadline_ns=request_deadline_ns)
  except BaseException as failure:
   if shadow or verify_reference or isinstance(failure,BinaryIntegrityFailure):self._revoke(route)
   raise
  if (shadow or verify_reference) and not (result.get('status')=='ran' and result.get('currentReferenceVerified') is True):
   self._revoke(route)
  return result
 def _run(self,route,mode,source=None,*,shadow=False,verify_reference=False,request_deadline_ns=None):
  self._live();need(route in MANIFESTS and mode in ('starter','current'),'unsupported trial route/mode')
  need(not shadow or mode=='starter','only exact starter may seed shadow admission')
  live_deadline=self.created+SESSION_SECONDS*1_000_000_000
  if request_deadline_ns is not None:
   need(type(request_deadline_ns) is int and request_deadline_ns>now(),"private request deadline exhausted")
   live_deadline=min(live_deadline,request_deadline_ns)
  receipt=None
  if not shadow:
   receipt=self.admissions.get(route);entry=self.cache.get(route)
   need(entry is not None and isinstance(receipt,tuple) and len(receipt)==4,'no independently shadow-admitted companion identity in current session')
   admitted_at=receipt[0]
   need(type(admitted_at) is int and 0<admitted_at<=now() and now()-admitted_at<ENTRY_SECONDS*1_000_000_000,
        'stale companion identity; fresh shadow admission required')
   live_deadline=min(live_deadline,admitted_at+ENTRY_SECONDS*1_000_000_000)
  self._live(live_deadline)
  budget=Budget(COLD_TRIAL_SECONDS if shadow else TRIAL_SECONDS,self.cancelled,deadline_ns=live_deadline)
  with self._workspace(route,source,mode,budget) as (root,test,paths,identity,selected_bytes):
   selected_sha=sha(selected_bytes)
   def verify_selected():self._live(live_deadline);self._selected(root,paths[0],selected_bytes,budget)
   stages=[]
   keys=self._identities(root,paths,identity,budget,stages,'initial')
   entry=self.cache.get(route);objects=[];physical=0
   if shadow:
    # A shadow is always fresh, never silently reusing prior objects.
    self._revoke(route);entry=None
    for i,path in enumerate(paths[1:],1):
     obj=f'objects/{i}.o'
     r,row=self._command(['gcc',*FLAGS,'-c',path,'-o',obj],root,budget,COMPILE_SECONDS,'compile-companion '+str(i)+'/16')
     stages.append(row)
     if not complete(r) or r['exit']!=0:return {'status':'build-failed','build':r,'stages':stages,'cacheHits':0}
     if r['stdout'] or r['stderr']:return {'status':'trial-unqualified-build-output','build':r,'stages':stages,'cacheHits':0}
     _,data=regular(root/obj,MAX_OBJECT,budget);need(data.startswith(b'\x7fELF'),'companion object not ELF')
     objects.append((obj,data,sha(data)));physical+=1
    need(self._identities(root,paths,identity,budget,stages,'post-companions')==keys,'companion inputs changed during fresh compilation')
   else:
    need(entry is not None and self.admissions.get(route)==receipt,'private admission changed before reuse')
    admitted_at,admitted_keys,admitted_shas,shadow_binary=receipt
    need(now()-admitted_at<ENTRY_SECONDS*1_000_000_000 and admitted_keys==digest(keys) and entry['keys']==keys,
         'stale companion identity; fresh shadow admission required')
    need(len(entry['objects'])==len(admitted_shas)==16 and HEX.fullmatch(shadow_binary),'incomplete private companion admission')
    for i,(data,expected) in enumerate(entry['objects'],1):
     need(expected==admitted_shas[i-1],'contradictory independent earlier shadow object admission')
     need(isinstance(data,bytes) and len(data)<=MAX_OBJECT and data.startswith(b'\x7fELF') and sha(data)==expected,'contradictory admitted object bytes')
     obj=f'objects/{i}.o';(root/obj).write_bytes(data);need(regular(root/obj,MAX_OBJECT,budget)[1]==data,'private object readback mismatch')
     objects.append((obj,data,expected))
   def verify_objects():
    self._live(live_deadline);budget.seconds(LINK_SECONDS)
    if not shadow:need(self.admissions.get(route)==receipt,'private admission changed before link')
    for path,data,h in objects:need(sha(regular(root/path,MAX_OBJECT,budget)[1])==h,'private materialized object changed before link')
   def verify_before_link():
    self._live(live_deadline);budget.seconds(LINK_SECONDS)
    need(self._identities(root,paths,identity,budget,stages,'pre-link')==keys,'companion identity changed before fresh link')
    verify_selected();verify_objects()
   result=self._build_run(root,test,paths,[item[0] for item in objects],budget,verify_before_link,stages,verify_selected,verify_objects)
   result.update(route=route,mode=mode,sourceSha256=selected_sha,
     cacheHits=0 if shadow else 16,physicalCompanionCompiles=physical,selectedFresh=True)
   split_binary=result.pop('_transientBinary',None)
   if result['status']!='ran':
    # A completed learner selected compile error is not a companion failure.
    # Retain an existing admission only after a fresh exact post-error
    # identity and materialized companion readback; never link/run or admit
    # a failed selected object.
    if not shadow and result['status']=='build-failed' and stages and stages[-1]['stage']=='compile-selected' and complete(result['build']) and result['build']['exit']!=0:
     try:
      self._live(live_deadline);budget.seconds(IDENTITY_SECONDS)
      need(self._identities(root,paths,identity,budget,stages,'post-selected-error')==keys,'companion identity changed after selected error')
      verify_selected();verify_objects()
     except TrialFailure as failure:
      failure.capture=result['build'];raise
     result['selectedErrorVerified']=True;result['companionKeys']=keys
    return result
   if shadow or verify_reference:
    # Independent actual original single command, same selected source and cwd,
    # bounded separate qualification-only phase. No cache admitted on failure.
    self._live(live_deadline);budget.seconds(RUN_SECONDS)
    proof=Budget(SHADOW_SECONDS,self.cancelled,deadline_ns=live_deadline)
    def verify_shadow_selected():self._live(live_deadline);self._selected(root,paths[0],selected_bytes,proof)
    verify_shadow_selected()
    r,row=self._command(['gcc',*FLAGS,*paths,'-o','example'],root,proof,SHADOW_SECONDS,'original-shadow-compile',before=verify_shadow_selected)
    result['stages'].append(row)
    try:verify_shadow_selected()
    except TrialFailure as failure:failure.capture=r;raise
    if not (complete(r) and r['exit']==0 and not r['stdout'] and not r['stderr']):
     return {**result,'status':'shadow-build-unqualified','referenceBuild':r,'shadowVerified':False,'currentReferenceVerified':False}
    reference_build=r
    reference=self._binary(root,proof)
    def verify_reference_binary():self._binary(root,proof,reference)
    work=root/'run';work.mkdir()
    try:
     ref,row=self._command([str(root/'example')],work,proof,RUN_SECONDS,'original-shadow-program',test['input'].encode(),before=verify_reference_binary)
     try:verify_reference_binary()
     except BinaryIntegrityFailure as failure:failure.capture=ref;raise
    finally:self._cleanup_program(root,work)
    result['stages'].append(row)
    try:verify_shadow_selected()
    except TrialFailure as failure:failure.capture=ref;raise
    if not complete(ref):
     return {**result,'status':'shadow-run-unqualified','referenceBuild':reference_build,'referenceRun':ref,'shadowVerified':False,'currentReferenceVerified':False}
    if shadow and not (ref['exit']==0 and ref['stdout'].decode('utf8').strip()==test['expected'] and not ref['stderr']):
     return {**result,'status':'shadow-starter-literal-mismatch','referenceBuild':reference_build,'referenceRun':ref,'shadowVerified':False,'currentReferenceVerified':False}
    if result['run']!=ref or split_binary!=reference:
     return {**result,'status':'shadow-byte-output-mismatch','referenceBuild':reference_build,'referenceRun':ref,'referenceBinarySha256':sha(reference),
             'shadowVerified':False,'currentReferenceVerified':False}
    # No linked binary or program result stored. Verify current inputs again
    # before accepting the exact measured companion object bytes.
    need(self._identities(root,paths,identity,proof,stages,'post-shadow')==keys,'companion inputs changed during original shadow')
    verify_shadow_selected();self._live(live_deadline);proof.seconds(IDENTITY_SECONDS)
    if not shadow:need(self.admissions.get(route)==receipt,'private admission changed during original shadow')
    if shadow:
     stored=tuple((data,h) for _,data,h in objects);size=sum(len(data) for data,h in stored)
     need(size>0 and size+sum(sum(len(data) for data,h in e['objects']) for e in self.cache.values())<=MAX_CACHE,'bounded in-memory companion quota')
     admitted_at=now()
     need(admitted_at<min(live_deadline,proof.deadline),'private trial admission deadline exhausted')
     self._live(live_deadline)
     self.cache[route]={'keys':keys,'objects':stored}
     self.admissions[route]=(admitted_at,digest(keys),tuple(h for _,h in stored),sha(reference))
    result['currentReferenceVerified']=True
    result['referenceBuild']=reference_build;result['referenceRun']=ref;result['referenceBinarySha256']=sha(reference)
   else:
    self._live(live_deadline);budget.seconds(RUN_SECONDS)
    result['currentReferenceVerified']=False
   result['shadowVerified']=shadow
   result['companionKeys']=keys
   return result
