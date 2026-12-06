"""Generate untracked experiment runner directly from exact F4 checked-in harness."""
from pathlib import Path
import sys,subprocess
root=Path(sys.argv[1]).resolve()
here=Path(__file__).resolve().parent
tests=root/"tests"
def read(name):
    exact=subprocess.check_output(["git","-C",str(root),"show","HEAD:tests/"+name])
    assert exact==(tests/name).read_bytes(),"tracked exact harness changed: "+name
    return exact.decode()
def once(s,a,b):
    assert s.count(a)==1,(s.count(a),a[:100])
    return s.replace(a,b)
def write(name,s): (tests/name).write_text(s)
evidence=read("tinydb-guest-evidence.cjs")
# Bounded validation-only waits, never a change to original required harness.
# Shadow proof performs extra preprocessing and original-source compile for each hit.
evidence=once(evidence," const {begin,end,command}=framedCommand('TINYDB_'+label,",''' if(process.env.LEARNER_104_LANE==='shadow'&&fields.project&&['starter','edited'].includes(fields.phase))timeout*=2;
 const {begin,end,command}=framedCommand('TINYDB_'+label,''')
write("learner-104-evidence.cjs",evidence)
runner=read("self-hosted-linux.cjs")
runner=once(runner,"const {chromium}=require('playwright');","const {chromium}=require('playwright');\nconst {createExperiment}=require('./learner-104-transport.cjs');\nconst {createHash}=require('node:crypto');")
runner=once(runner,"require('./tinydb-guest-evidence.cjs')","require('./learner-104-evidence.cjs')")
a="""  journey.complete();
  if(kind==='c'){
   const send=command=>page.evaluate(command=>document.querySelector('#linux-terminal iframe').contentWindow.postMessage({channel:'foundry-linux',type:'command',command},location.origin),command);"""
b="""  journey.complete();
  if(kind==='c'){
   assert.equal(mode,'tinydb-learner','Isolated experiment only allows exact learner journey');
   const rawSend=command=>page.evaluate(command=>document.querySelector('#linux-terminal iframe').contentWindow.postMessage({channel:'foundry-linux',type:'command',command},location.origin),command);
   const experiment=createExperiment(page,frame,rawSend);
   const send=command=>experiment.send(command);"""
runner=once(runner,a,b)
runner=once(runner,"   cumulativeProfile=await startProjectProfile(send,frame);","   await experiment.begin();\n   cumulativeProfile=await startProjectProfile(send,frame);")
# Exact original early-stage wait budgets only doubled for validation lane.
a=runner.index("   await journey.run('tinydb',async()=>{")
b=runner.index("   await verifyCheckpoint7",a)
first=runner[a:b]
for wait in [120000,180000,240000]:
    first=first.replace("timeout:"+str(wait),"timeout:(process.env.LEARNER_104_LANE==='shadow'?"+str(wait*2)+":"+str(wait)+")")
runner=runner[:a]+first+runner[b:]
runner=once(runner,"   if(cumulativeProfile)await collectProjectProfile(page,send,cumulativeProfile,restoredModules,learnerOnly?'learner':'cumulative');",'''   if(cumulativeProfile){
    const learnerProfile=await collectProjectProfile(page,send,cumulativeProfile,restoredModules,learnerOnly?'learner':'cumulative');
    await experiment.finish(learnerProfile);
   }''')
runner=once(runner,"const archive=await downloaded;const backup=",'''const archive=await downloaded;
  assert.equal(archive.suggestedFilename(),'c-foundry-work.tar.gz','Actual learner work export filename');
  const backup=''')
# Positive independent origin refusal control, without replacing any original offline probes.
runner=once(runner,"   server.closeAllConnections();\n",'''   server.closeAllConnections();
   await assert.rejects(fetch(base+'__offline-probe/host-origin/refused',{signal:AbortSignal.timeout(8000)}));
   assert.ok(offline.requestsRejected.includes('/__offline-probe/host-origin/refused'),'Origin listener must actively refuse direct request');
''')
a="""   await fresh.waitForFunction(()=>/(?:^|[\\r\\n])__EXPECTED_ARCHIVE_PRESENT__\\r?(?:\\n|$)/.test(foundryLinux.getTranscript()),null,{timeout:90000});"""
b=a+'''
   const digest=createHash('sha256').update(bytes).digest('hex');
   const sendArchive=command=>page.evaluate(command=>document.querySelector('#linux-terminal iframe').contentWindow.postMessage({channel:'foundry-linux',type:'command',command},location.origin),command);
   await runTinydbStage(sendArchive,fresh,{stages:[],lastCompleted:null},'learner_104_uploaded_archive_sha',`printf '%s  %s\\\\n' '${digest}' '/root/c-foundry-work.tar.gz' | sha256sum -c -`,30000,{archiveSha256:digest},'test-results/learner-104/archive-sha.json');
'''
runner=once(runner,a,b)
# Original actual UI restore still runs. Remove only carried generated files
# in the newly restored disposable guest before marker rebuild, and confirm
# original helper bytes and absence of experiment state. Restored contract
# helper and scope remain unchanged.
a="""  if(kind==='c')await page.locator('[data-linux-copy="linux-command"]').click();"""
b='''  if(kind==='c'){
   const sendOwn=command=>page.evaluate(command=>document.querySelector('#linux-terminal iframe').contentWindow.postMessage({channel:'foundry-linux',type:'command',command},location.origin),command);
   const helper=createHash('sha256').update(await fs.readFile('tools/project_profile.py')).digest('hex');
   const restoredHelper=createHash('sha256').update(await fs.readFile('tools/project_object_reuse.py')).digest('hex');
   await runTinydbStage(sendOwn,fresh,{stages:[],lastCompleted:null},'learner_104_fresh_restored_helpers',`printf '%s  %s\\\\n' '${helper}' 'tools/project_profile.py' '${restoredHelper}' 'tools/project_object_reuse.py' | sha256sum -c - && test ! -e tools/learner_object_proof.py && test -z "$FOUNDRY_LEARNER_OBJECT_EXPERIMENT_DIR" && test -z "$FOUNDRY_LEARNER_OBJECT_EXPERIMENT_ROLE" && test -z "$FOUNDRY_RESTORED_OBJECT_DIR" && rm -rf .build tools/__pycache__ && test ! -e .build && test ! -e tools/__pycache__`,90000,{helper,restoredHelper},'test-results/learner-104/fresh-restored-helpers.json');
   await page.locator('[data-linux-copy="linux-command"]').click();
  }'''
runner=once(runner,a,b)
# Keep actual complete original fresh restore and object cache; no modifications
# to verifyRestoredTinydb, restored module contract calls or profile verification.
write("learner-104-run.cjs",runner)
for source,target in [("transport.cjs","learner-104-transport.cjs"),("verify-profile.cjs","learner-104-verify-profile.cjs")]:
    (tests/target).write_bytes((here/source).read_bytes())
