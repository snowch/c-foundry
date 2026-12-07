/* Actual guest-only helper upload, scoped role ledger and cleanup.
   Baseline site and authored learner sources remain unchanged. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {randomBytes,createHash}=require('node:crypto');
const {runTinydbStage,restoredModules}=require('./tinydb-guest-evidence.cjs');
const {verifyProfile,expectedRecords}=require('./guest-project-profile.cjs');
const {verifyLane,sha}=require('./learner-104-verify-profile.cjs');
const ROLE='FOUNDRY_LEARNER_OBJECT_TRIAL_ROLE',SCOPE='FOUNDRY_LEARNER_OBJECT_TRIAL_DIR';
const OUT='test-results/learner-104';
const LOCK='ebfaad8e21e05c33cd79469a5f0dbd80ca70ca8865be8b25b7790933a4cfbc4e';
const GUEST_LOCK='FOUNDRY_LEARNER_GUEST_LOCK',SITE='FOUNDRY_LEARNER_SITE';
function expectedLedger(historical){return expectedRecords(restoredModules,'learner').map(r=>[r.project,r.compiler,r.pass?'edited':'starter']);}
function plannedCalls(command){
 const calls=[...command.matchAll(/\bmake project PROJECT=(tinydb(?:-[a-z-]+)?) CC=(gcc|clang)\b/g)];
 const raw=[...command.matchAll(/\bmake project PROJECT=/g)];
 assert.equal(calls.length,raw.length,'Unexpected project command, compiler, or reference variant in learner experiment');
 if(!calls.length)return [];
 const role=command.includes('starter.log')?'starter':'edited';
 return calls.map(m=>[m[1],m[2],role]);
}
function createExperiment(page,frame,rawSend){
 const lane=process.env.LEARNER_104_LANE;assert.ok(['uncached','reuse'].includes(lane));
 const nonce=randomBytes(16).toString('hex'),scope=lane==='reuse'?'foundry-learner-trial-'+nonce:null;
 const report={stages:[],lastCompleted:null};let active=false,historical,ledger=[],original,restoredHelper,uploaded=[];
 const controls=async(label,body,verify=()=>{})=>runTinydbStage(rawSend,frame,report,label,body,90000,{},OUT+'/controls.json',verify);
 async function upload(name,buffer){
  assert.match(name,/^foundry-learner-[a-f0-9]{32}-(profile|proof)\.py$/);
  await frame.evaluate(()=>{
   window.__learnerUploadStates=[];
   window.__learnerUploadObserver=new MutationObserver(records=>{for(const record of records)for(const node of record.addedNodes)window.__learnerUploadStates.push(node.textContent);});
   window.__learnerUploadObserver.observe(document.querySelector('#status'),{childList:true});
  });
  await frame.locator('#upload').setInputFiles({name,mimeType:'application/octet-stream',buffer});
  await frame.waitForFunction(()=>{const input=document.querySelector('#upload');return !input.disabled&&input.files.length===0&&document.querySelector('#status').textContent==='File uploaded to /root.';},null,{timeout:90000});
  const states=await frame.evaluate(()=>{window.__learnerUploadObserver.disconnect();return window.__learnerUploadStates;});
  assert.ok(states.includes('Uploading files to Linux…')&&states.includes('File uploaded to /root.'),'No fresh actual helper upload state');
 }
 function checkDigest(digest,file){assert.match(digest,/^[a-f0-9]{64}$/);assert.match(file,/^[/a-zA-Z0-9_.-]+$/);return `printf '%s  %s\\n' '${digest}' '${file}' | sha256sum -c -`;}
 async function persistent(command,label){
  const token=randomBytes(16).toString('hex'),prefix='__LEARNER104_'+label+'_',marker=prefix+token+'__';
  await rawSend(command+`; printf '\\n%s%s\\n' '${prefix}' '${token}__'`);
  await frame.waitForFunction(marker=>foundryLinux.getTranscript().split('\n').slice(0,-1).some(l=>l.replace(/\r$/,'')===marker),marker,{timeout:30000});
 }
 async function begin(){
  assert.equal(active,false);await fs.mkdir(OUT,{recursive:true});
  historical=JSON.parse(await fs.readFile(process.env.LEARNER_104_HISTORICAL,'utf8'));
  verifyProfile(historical.records.map(JSON.stringify).join('\n')+'\n',restoredModules,'learner');
  assert.equal(sha(await fs.readFile('tools/local-linux/assets.json')),LOCK,'Locked guest input identity changed');
  const site=process.env.LEARNER_104_SITE;assert.match(site,/^[a-f0-9]{64}$/);
  original=sha(await fs.readFile('tools/project_profile.py'));
  restoredHelper=sha(await fs.readFile('tools/project_object_reuse.py'));
  await controls('original_helpers',checkDigest(original,'tools/project_profile.py')+' && '+checkDigest(restoredHelper,'tools/project_object_reuse.py')+` && test ! -e tools/learner_object_trial.py && test -z "${'$'+SCOPE}" && test -z "${'$'+ROLE}" && test -z "$FOUNDRY_RESTORED_OBJECT_DIR" && test -z "$${GUEST_LOCK}" && test -z "$${SITE}"`);
  if(lane==='reuse'){
   const dir=process.env.LEARNER_104_HELPERS;
   for(const [kind,file,target] of [['profile','scratch_project_profile.py','tools/project_profile.py'],['proof','learner_object_trial.py','tools/learner_object_trial.py']]){
    const buffer=await fs.readFile(path.join(dir,file)),digest=sha(buffer),name='foundry-learner-'+nonce+'-'+kind+'.py';
    await upload(name,buffer); uploaded.push({name,digest,target});
   }
   const saved='/tmp/foundry-learner-original-'+nonce+'.py',cache='/tmp/'+scope;
   await controls('install_experimental_helpers',[
    checkDigest(original,'tools/project_profile.py'),checkDigest(restoredHelper,'tools/project_object_reuse.py'),
    ...uploaded.map(x=>checkDigest(x.digest,'/root/'+x.name)),
    'test ! -e '+saved,'test ! -e '+cache,'cp tools/project_profile.py '+saved,
    'mkdir -m 700 '+cache,'test -z "$(ls -A '+cache+')"',
    ...uploaded.map(x=>'cp /root/'+x.name+' '+x.target),
    ...uploaded.map(x=>checkDigest(x.digest,x.target)),
    'rm -rf tools/__pycache__','test ! -e tools/__pycache__',
    checkDigest(restoredHelper,'tools/project_object_reuse.py')
   ].join(' && '));
   await persistent(`export ${SCOPE}='${cache}' ${GUEST_LOCK}='${LOCK}' ${SITE}='${site}'; unset ${ROLE}`,'scope');
   await controls('private_learner_scope',`test "$${SCOPE}" = '${cache}' && test -z "$${ROLE}" && test -z "$FOUNDRY_RESTORED_OBJECT_DIR" && test "$${GUEST_LOCK}" = '${LOCK}' && test "$${SITE}" = '${site}' && test -z "$(ls -A '${cache}')"`);
  }
  active=true;
 }
 async function bindProfile(file){
  assert.equal(active,true);
  assert.match(file,/^\/tmp\/foundry-project-profile-[a-f0-9]{32}\.jsonl$/);
  // Both lanes create the original current profile privately before first
  // make invocation; candidate uses only earlier compiler receipt fields.
  await controls('private_admission_profile',`test "$FOUNDRY_PROJECT_PROFILE_FILE" = '${file}' && python3 -c 'import os,sys,stat; p=sys.argv[1]; fd=os.open(p,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600); os.close(fd); s=os.lstat(p); assert stat.S_ISREG(s.st_mode) and stat.S_IMODE(s.st_mode)==0o600 and s.st_uid==os.getuid() and s.st_nlink==1' '${file}'`);
 }
 async function send(command){
  if(!active)return rawSend(command);
  const calls=plannedCalls(command);
  if(!calls.length)return rawSend(command);
  const expected=expectedLedger(historical);
  assert.deepEqual(calls,expected.slice(ledger.length,ledger.length+calls.length),'Wrong exact learner command role/order');
  assert.ok(calls.every(c=>c[2]===calls[0][2]),'Mixed learner roles in one shell frame');
  ledger.push(...calls);
  if(lane==='reuse')return rawSend(`export ${ROLE}='${calls[0][2]}'; `+command);
  return rawSend(command);
 }
 async function finish(profile){
  assert.equal(active,true);active=false;
  assert.deepEqual(ledger,expectedLedger(historical),'Not all actual learner calls dispatched exactly once');
  const {signature,totals}=verifyLane(profile,historical,lane,scope);
  if(lane==='reuse'){
   const saved='/tmp/foundry-learner-original-'+nonce+'.py',cache='/tmp/'+scope;
   await controls('restore_original_helpers',[
    checkDigest(original,saved),checkDigest(restoredHelper,'tools/project_object_reuse.py'),
    'cp '+saved+' tools/project_profile.py', 'rm tools/learner_object_trial.py '+saved+' '+uploaded.map(x=>'/root/'+x.name).join(' '),
    'rm -rf tools/__pycache__ '+cache,
    checkDigest(original,'tools/project_profile.py'),checkDigest(restoredHelper,'tools/project_object_reuse.py'),
    'test ! -e tools/learner_object_trial.py','test ! -e tools/__pycache__','test ! -e '+cache
   ].join(' && '));
   await persistent(`unset ${SCOPE} ${ROLE} ${GUEST_LOCK} ${SITE}`,'cleanup');
  }
  await controls('original_archive_helpers',checkDigest(original,'tools/project_profile.py')+' && '+checkDigest(restoredHelper,'tools/project_object_reuse.py')+` && test ! -e tools/learner_object_trial.py && test -z "$${SCOPE}" && test -z "$${ROLE}" && test -z "$FOUNDRY_RESTORED_OBJECT_DIR" && test -z "$${GUEST_LOCK}" && test -z "$${SITE}"`);
  await fs.writeFile(OUT+'/profile-verified.json',JSON.stringify({lane,scope,ledger,signature,totals,guestLock:LOCK,site:process.env.LEARNER_104_SITE,original,restoredHelper,uploaded,controls:report.stages.map(s=>[s.label,s.exitCode])},null,2));
  console.log('Optional learner reuse trial completed all actual fresh learner links/tests '+JSON.stringify(totals));
 }
 return {begin,bindProfile,send,finish};
}
module.exports={createExperiment,plannedCalls,expectedLedger};
