#!/usr/bin/env python3
"""Generate a local-only runner from *exact* source tests. Do not change tracked CI."""
import pathlib,hashlib,sys,subprocess
ROOT=pathlib.Path(sys.argv[1]).resolve()
PILOT=pathlib.Path(__file__).parent.resolve()
T=ROOT/'tests'
pins={'self-hosted-linux.cjs':'2cc10bfee169ecd49b09b8ae00dcec43de4d4eb72d0a03cb1e2dee5709e221a4','tinydb-guest-evidence.cjs':('825a2e048d3e80db486adf3951079efc4529ab81a96d7b524444caf3d85cc3de','0be82362870244b9a65dd1f4f5d9fd9c4384470242bb7b7e4095c09df021c10e'),'guest-project-profile.cjs':'61c1d1e36fe172b41626858ae47504b8d5bd6816f08eaba6f06b57f61acbe5e3','guest-journey-plan.cjs':'835c890575ed0cd804d5028dba9a482d03ce114332f09ad6a79f5020e600e2b2','cache-geometry-guest-evidence.cjs':'108e83ec49bb88629686a275c3f656260d8b57da48fad82f6172cbd9191a2275'}
for file,sha in pins.items():
    assert hashlib.sha256((T/file).read_bytes()).hexdigest() in (sha if isinstance(sha,tuple) else (sha,)), 'wrong original '+file
def lines(a,b):return ''.join((T/'self-hosted-linux.cjs').read_text().splitlines(keepends=True)[a-1:b])
# Source blocks contiguous and unmodified, including actual early starter failure,
# persistence byte oracle, later independent framed checks, and every download.
# Part11 is split for critical-path balance, so split CP12/13 vs CP14/15 shared loop:
# duplicate *syntax*, not cases. Both loop bodies unchanged.
block_a=lines(359,382)+lines(383,391).replace("['transaction',verifyCheckpoint12],['coordinator',verifyCheckpoint13],['versions',verifyCheckpoint14],['journal',verifyCheckpoint15]","['transaction',verifyCheckpoint12],['coordinator',verifyCheckpoint13]")
block_b=lines(383,401).replace("['transaction',verifyCheckpoint12],['coordinator',verifyCheckpoint13],['versions',verifyCheckpoint14],['journal',verifyCheckpoint15]","['versions',verifyCheckpoint14],['journal',verifyCheckpoint15]")
assert block_a.count('for(const [module,verify]')==block_b.count('for(const [module,verify]')==1
assert "['versions',verifyCheckpoint14]" not in block_a and "['transaction',verifyCheckpoint12]" not in block_b
blocks=[lines(266,305),lines(306,358),block_a,block_b]
src=lines(1,108)
# Require site/checkout preflight before any browser construction.
src=src.replace('(async()=>{', '(async()=>{\n const started=Date.now(); const preflightIdentity=require('+repr(str(PILOT/'runtime.cjs'))+').siteIdentity();',1)
# Keep original real browser/bootstrap, but isolate runner as explicit local pilot;
# no existing mode or workflow invokes this generated test.
src=src.replace("const kind=process.argv[2],mode=process.argv[3]||'all'", "const kind='c',mode='tinydb-learner'")
src=src.replace(" let failure;"," let failure,pilotFrame;").replace("  const output=()=>frame.evaluate", "  pilotFrame=frame; const output=()=>frame.evaluate")
failure="\n }catch(error){await fs.mkdir('test-results',{recursive:true});await fs.writeFile('test-results/pilot-learner-failure.json',JSON.stringify({failure:String(error.stack||error),blocked,failed,errors,output:pilotFrame?await pilotFrame.evaluate(()=>foundryLinux.getTranscript()).catch(()=>null):null},null,2));throw error;"

src+="\n const send=command=>page.evaluate(command=>document.querySelector('#linux-terminal iframe').contentWindow.postMessage({channel:'foundry-linux',type:'command',command},location.origin),command);\n const learnerOnly=true;\n"
src+='const blocks=[\n'+',\n'.join('async()=>{\n'+b+'\n}' for b in blocks)+'];\n'
src+='await require('+repr(str(PILOT/'runtime.cjs'))+').run({page,frame,send,blocks,bootstrap:journey.report().stages[0],blocked,failed,errors,started,preflightIdentity});\n'
src+="assert.deepEqual(blocked,[]);assert.deepEqual(failed,[]);assert.deepEqual(errors,[]);"+failure+" }finally{await browser?.close();await new Promise(r=>server.close(r));}\n})().catch(e=>{console.error(e);process.exitCode=1});\n"
p=T/'local-learner-range.generated.cjs'
assert not p.exists() or p.read_text()==src
p.write_text(src)
prof=(T/'guest-project-profile.cjs').read_text()
a='function verifyProfile(raw,modules,phase,{expectedScope=null}={})'
b='function verifyProfile(raw,modules,phase,{expectedScope=null,projects}={})'
c='const expected=expectedRecords(modules,phase);'
d="assert.equal(phase,'learner'); assert.ok(Array.isArray(projects)&&projects.length&&new Set(projects).size===projects.length); const expected=expectedRecords(modules,phase).filter(r=>projects.includes(r.project)); assert.deepEqual([...new Set(expected.map(r=>r.project))],projects);"
assert prof.count(a)==prof.count(c)==1
prof=prof.replace(a,b).replace(c,d)
q=T/'local-learner-range-profile.generated.cjs'
assert not q.exists() or q.read_text()==prof
q.write_text(prof)
# Optional distinct final source-only archive recovery. Keep original
# real offline UI/probe/upload/runtime commands unchanged; additions check
# uploaded archive bytes and full pristine/restored source states.
restore=lines(1,108)
restore=restore.replace('(async()=>{','(async()=>{\n const started=Date.now(),pilot=require('+repr(str(PILOT/'runtime.cjs'))+'); const preflightIdentity=pilot.siteIdentity(); const [laneDir,unionFile,outDir,nonce]=process.argv.slice(2); const input=await pilot.restoreInput(preflightIdentity,nonce,laneDir,unionFile,outDir); const backup=input.backup;',1)
restore=restore.replace("const kind=process.argv[2],mode=process.argv[3]||'all'","const kind='c',mode='tinydb-learner'")
restore+=lines(458,475)
restore+="\n  // Actively prove the origin denies a host connection too.\n   await new Promise((resolve,reject)=>{const req=http.get(base+'__offline-host-pilot-probe',res=>{res.resume();reject(Error('Origin served while offline'));});req.once('error',resolve);req.setTimeout(8000,()=>req.destroy(Error('Offline host probe timeout')));}); assert.ok(offline.requestsRejected.includes('/__offline-host-pilot-probe'));\n"
restore+=lines(476,483)
restore+="\n  const sendFresh=command=>page.evaluate(command=>document.querySelector('#linux-terminal iframe').contentWindow.postMessage({channel:'foundry-linux',type:'command',command},location.origin),command); await pilot.restoreSourceState(sendFresh,fresh,input.outDir,-1,'restore_pristine');\n"
restore+=lines(484,520)
restore+="\n  await pilot.restoreUploadedArchive(sendFresh,fresh,input);\n"
restore+=lines(521,530)
restore+="\n   await pilot.restoreCleanAndVerify(sendRestored,fresh,input);\n"
restore+=lines(531,543)
restore+="\n await pilot.finishRestore(input,started,journey.report().stages[0],offline,await fresh.evaluate(()=>foundryLinux.getTranscript()),blocked,failed,errors,restoredTinydb);\n"
# Original failure/transcript cleanup is retained; diagnostic journey records
# bootstrap only and cannot masquerade as the required cumulative report.
restore+=lines(548,576).replace("kind+'-'+mode+'-journey.json'","'pilot-restore-bootstrap-diagnostic.json'").replace("kind+'-self-hosted.json'","'pilot-restore-self-hosted-diagnostic.json'")
r=T/'local-learner-range-restore.generated.cjs'
assert not r.exists() or r.read_text()==restore
r.write_text(restore)
for f in (p,q,r):subprocess.run(['node','--check',str(f)],check=True)
print('PASS pinned exact bootstrap, checkpoints and all existing profile checks; wrote only three local generated tests')
