"""Generate untracked experiment runner directly from exact current F5 checked-in harness."""
from pathlib import Path
import sys,subprocess,hashlib,ast,json,re
root=Path(sys.argv[1]).resolve()
assert subprocess.check_output(["git","-C",str(root),"rev-parse","HEAD"]).decode().strip()=="cda543055b36840c1630209bb026e9f912623132"
here=Path(__file__).resolve().parent
tests=root/"tests"
approved_bytes=(here/"approved-identities.json").read_bytes()
assert hashlib.sha256(approved_bytes).hexdigest()=="82ae2c61b7f2d7e212f612f57226cda78aad8f81131dffc06599d95db0a1be7c"
approved=json.loads(approved_bytes);assert len(approved)==len(set(approved))==43
helper=(here/"helpers/learner_object_trial.py").read_text()
match=re.search(r"^APPROVED = frozenset\((.*)\)$",helper,re.M)
assert match and ast.literal_eval(match[1])==approved
verify=(here/"learner-104-verify-profile.cjs").read_text()
match=re.search(r"^const APPROVED=new Set\((.*)\);$",verify,re.M)
assert match and json.loads(match[1])==approved
# The uploaded profile runner preserves exact original compile/test behavior
# apart from dispatch to the private current learner helper.
profile=(here/"helpers/scratch_project_profile.py").read_text()
start=profile.index('            if destination and os.environ.get("FOUNDRY_LEARNER_OBJECT_TRIAL_DIR"):')
end=profile.index('            elif destination and os.environ.get("FOUNDRY_RESTORED_OBJECT_DIR"):',start)
original=profile[:start]+profile[end:].replace('            elif destination and os.environ.get("FOUNDRY_RESTORED_OBJECT_DIR"):','            if destination and os.environ.get("FOUNDRY_RESTORED_OBJECT_DIR"):',1)
assert original==(root/"tools/project_profile.py").read_text()
LOCK={
 "tests/self-hosted-linux.cjs":"2cc10bfee169ecd49b09b8ae00dcec43de4d4eb72d0a03cb1e2dee5709e221a4",
 "tests/tinydb-guest-evidence.cjs":"825a2e048d3e80db486adf3951079efc4529ab81a96d7b524444caf3d85cc3de",
 "tests/guest-project-profile.cjs":"61c1d1e36fe172b41626858ae47504b8d5bd6816f08eaba6f06b57f61acbe5e3",
 "tools/project_profile.py":"b4367b30190b410fa37e7121bdcebe1080c94300d1e062227ab0402a6f638dee",
 "tools/project_object_reuse.py":"464e1221dec8fe36f12f675b5d86a55f89c6fba0a6445a1baecbbbe3d54b489c",
 "tools/local-linux/assets.json":"ebfaad8e21e05c33cd79469a5f0dbd80ca70ca8865be8b25b7790933a4cfbc4e"}
for rel,digest in LOCK.items():
    actual=(root/rel).read_bytes()
    assert hashlib.sha256(actual).hexdigest()==digest
    assert actual==subprocess.check_output(["git","-C",str(root),"show","HEAD:"+rel])

def read(name):
    exact=subprocess.check_output(["git","-C",str(root),"show","HEAD:tests/"+name])
    assert exact==(tests/name).read_bytes(),"tracked exact harness changed: "+name
    return exact.decode()
def once(s,a,b):
    assert s.count(a)==1,(s.count(a),a[:100])
    return s.replace(a,b)
def write(name,s): (tests/name).write_text(s)
evidence=read("tinydb-guest-evidence.cjs")
# Bounded optional qualification waits, never a change to required harness.
# Both lanes use the same finite doubled learner-only waits; fresh restore is unchanged.
evidence=once(evidence," const {begin,end,command}=framedCommand('TINYDB_'+label,",''' if(fields.project&&['starter','edited'].includes(fields.phase))timeout*=2;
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
runner=once(runner,"   cumulativeProfile=await startProjectProfile(send,frame);","   await experiment.begin();\n   cumulativeProfile=await startProjectProfile(send,frame);\n   await experiment.bindProfile(cumulativeProfile);")
# Exact original early-stage wait budgets doubled once for both optional lanes.
a=runner.index("   await journey.run('tinydb',async()=>{")
b=runner.index("   await verifyCheckpoint7",a)
first=runner[a:b]
first,n=re.subn(r"timeout:(120000|180000|240000)",lambda m:"timeout:"+str(2*int(m[1])),first)
assert n>0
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
   await runTinydbStage(sendOwn,fresh,{stages:[],lastCompleted:null},'learner_104_fresh_restored_helpers',`printf '%s  %s\\\\n' '${helper}' 'tools/project_profile.py' '${restoredHelper}' 'tools/project_object_reuse.py' | sha256sum -c - && test ! -e tools/learner_object_trial.py && test -z "$FOUNDRY_LEARNER_OBJECT_TRIAL_DIR" && test -z "$FOUNDRY_LEARNER_OBJECT_TRIAL_ROLE" && test -z "$FOUNDRY_RESTORED_OBJECT_DIR" && test -z "$FOUNDRY_LEARNER_GUEST_LOCK" && test -z "$FOUNDRY_LEARNER_SITE" && rm -rf .build tools/__pycache__ && test ! -e .build && test ! -e tools/__pycache__`,90000,{helper,restoredHelper},'test-results/learner-104/fresh-restored-helpers.json');
   await page.locator('[data-linux-copy="linux-command"]').click();
  }'''
runner=once(runner,a,b)
# Keep actual complete original fresh restore and object cache; no modifications
# to verifyRestoredTinydb, restored module contract calls or profile verification.
write("learner-104-run.cjs",runner)
for source,target in [("learner-104-transport.cjs","learner-104-transport.cjs"),("learner-104-verify-profile.cjs","learner-104-verify-profile.cjs")]:
    (tests/target).write_bytes((here/source).read_bytes())
