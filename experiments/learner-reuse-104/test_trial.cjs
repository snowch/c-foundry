/* Local verifier and exact generated command-dispatch fixture only. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {plannedCalls,expectedLedger,createExperiment}=require('./learner-104-transport.cjs');
const {verifyLane,sha}=require('./learner-104-verify-profile.cjs');
const evidence=require('./learner-104-evidence.cjs');
const sorted=x=>Array.isArray(x)?x.map(sorted):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,sorted(x[k])])):x;
const digest=x=>sha(JSON.stringify(sorted(x)));
const vid=(role,r,u)=>({role,input:u.input,input_sha256:r.input_sha256[u.input],flags:r.flags,cwd:'/root/work/c-foundry',target:u.target,toolchain_sha256:u.toolchain_sha256,dependency_count:u.dependency_count,dependency_sha256:u.dependency_sha256,preprocessed_sha256:u.preprocessed_sha256});
function fixture(original,scope){
 const c=structuredClone(original);
 for(const r of c.records){
  const p=r.learner_object_proof;delete r.learner_object_proof;r.learner_object_trial=p;
  delete p.validation_only;p.trial_only=true;p.scope=scope;if(p.mode==='fallback')continue;
  p.receipt_read_ms=0;
  for(const u of p.units){
   delete u.fresh_shadow_sha256;
   if(u.admitted)u.admission_identity_sha256=digest({...vid(p.role,r,u),scope,key:u.key,environment_sha256:u.environment_sha256,object_sha256:u.object_sha256});
   if(u.status==='hit')u.validated_identity_sha256=digest(vid(p.role,r,u));
  }
 }
 return c;
}
(async()=>{
 const historical=JSON.parse(await fs.readFile(process.argv[2],'utf8'));
 const prior=JSON.parse(await fs.readFile(process.argv[3],'utf8'));
 const baseline=JSON.parse(await fs.readFile(process.argv[4],'utf8'));
 const local=process.argv[5],editFiles=process.argv[6],helpers=process.argv[7];
 const scope='foundry-learner-trial-'+'b'.repeat(32);
 const candidate=fixture(prior,scope);
 const a=verifyLane(baseline,historical,'uncached',null),b=verifyLane(candidate,historical,'reuse',scope);
 assert.equal(a.signature,b.signature);assert.equal(a.totals.physicalCompilations,537);
 assert.equal(b.totals.hits,134);assert.equal(b.totals.shadows,0);assert.equal(b.totals.physicalCompilations,403);
 const bad=fn=>{const c=structuredClone(candidate);fn(c);assert.throws(()=>verifyLane(c,historical,'reuse',scope));};
 for(const mutate of [
  c=>{delete c.records[0].learner_object_trial;},
  c=>{c.records[0].learner_object_trial.role='edited';},
  c=>{c.records[0].learner_object_trial.scope='foundry-learner-trial-'+'a'.repeat(32);},
  c=>{c.records[1].learner_object_trial.preprocess_attempts=1;},
  c=>{c.records[0].input_sha256[c.records[0].inputs[0]]='a'.repeat(64);},
  c=>{const u=c.records.flatMap(r=>r.learner_object_trial.units).find(u=>u.status==='hit');delete u.admission_identity_sha256;},
  c=>{const u=c.records.flatMap(r=>r.learner_object_trial.units).find(u=>u.status==='hit');u.validated_identity_sha256='a'.repeat(64);},
  c=>{const r=c.records.find(r=>r.learner_object_trial.units.some(u=>u.status==='hit')),p=r.learner_object_trial,u=p.units.find(u=>u.status==='hit');u.object_sha256='a'.repeat(64);u.admission_identity_sha256=digest({...vid(p.role,r,u),scope,key:u.key,environment_sha256:u.environment_sha256,object_sha256:u.object_sha256});},
  c=>{const u=c.records.flatMap(r=>r.learner_object_trial.units).find(u=>u.status==='hit');u.fresh_shadow_sha256=u.object_sha256;},
  c=>{c.records.pop();}
 ])bad(mutate);
 assert.throws(()=>verifyLane(candidate,historical,'uncached',null));
 assert.throws(()=>plannedCalls('make project PROJECT=tinydb REFERENCE=1 CC=gcc'));
 // Reuse original actual generated cumulative callback in recording transport.
 const source=await fs.readFile('tests/learner-104-run.cjs','utf8');
 const start=source.indexOf("   await journey.run('tinydb',async()=>{");
 const end=source.indexOf('   if(cumulativeProfile){',start);
 assert.ok(start>=0&&end>start);
 const body=source.slice(start,end);assert.match(body,/await experiment.bindProfile\(cumulativeProfile\)/);
 const oracle=JSON.parse(await fs.readFile(path.join(local,'serial-outputs.json'),'utf8'));
 const expected=expectedLedger(historical),actual=[],commands=[];
 let pending=null,cur=[],raw='',downloads=[];
 const send=async(command)=>{
  commands.push(command);const calls=plannedCalls(command);
  assert.deepEqual(calls,expected.slice(actual.length,actual.length+calls.length));
  cur=calls.flatMap((_,i)=>oracle[actual.length+i].trimEnd().split('\n'));actual.push(...calls);
  if(command.startsWith('export_file ')){
   assert.ok(pending);const name=path.basename(command);downloads.push(name);
   pending({suggestedFilename:()=>name,path:async()=>path.join(editFiles,name)});pending=null;
  }
 };
 const frame={
  async waitForFunction(fn,markers){if(!markers?.begin)return {};raw=[markers.begin,...cur,markers.end+'0',''].join('\r\n');return {jsonValue:async()=>fn({...markers,transcript:raw}),dispose:async()=>{}};},
  async evaluate(){return raw;}
 };
 const page={waitForEvent(name){assert.equal(name,'download');assert.equal(pending,null);return new Promise(r=>pending=r);}};
 const args=['journey','experiment','startProjectProfile','send','frame','output','page','fs','assert','learnerOnly','cumulativeProfile',
  'verifyCheckpoint7','verifyCheckpoint8','verifyCheckpoint9','verifyCheckpoint10','verifyCheckpoint11','verifyCheckpoint12','verifyCheckpoint13','verifyCheckpoint14','verifyCheckpoint15','verifyJournalOwner','console'];
 const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
 const run=new AsyncFunction(...args,body);
 await run({run:async(name,fn)=>{assert.equal(name,'tinydb');await fn();}},{begin:async()=>{},bindProfile:async f=>assert.equal(f,'/tmp/fixture')},async()=>'/tmp/fixture',send,frame,
  async()=> '54 44 42 33 01 01 00 00 01 02 0a 03 4c 69 6e',page,fs,assert,true,null,
  ...Array.from({length:9},(_,i)=>evidence['verifyCheckpoint'+(i+7)]),evidence.verifyJournalOwner,{log(){}});
 assert.deepEqual(actual,expected);assert.deepEqual(downloads,evidence.restoredModules.map(([,file])=>file));
 // New transport setup/current private profile/role cleanup command fixture.
 process.env.LEARNER_104_LANE='reuse';process.env.LEARNER_104_HISTORICAL=process.argv[2];process.env.LEARNER_104_HELPERS=helpers;
 const sent=[],uploads=[];let controlRaw='';
 const fakeFrame={
  locator(){return {setInputFiles:async file=>{uploads.push(file);}};},
  async waitForFunction(fn,markers){if(!markers?.begin)return {};controlRaw=[markers.begin,markers.end+'0',''].join('\r\n');return {jsonValue:async()=>fn({...markers,transcript:controlRaw}),dispose:async()=>{}};},
  async evaluate(fn){if(String(fn).includes('__learnerUploadObserver.disconnect'))return ['Uploading files to Linux…','File uploaded to /root.'];if(String(fn).includes('foundryLinux.getTranscript'))return controlRaw;}
 };
 const exp=createExperiment({},fakeFrame,async command=>{sent.push(command);});
 await exp.begin();await exp.bindProfile('/tmp/foundry-project-profile-'+'d'.repeat(32)+'.jsonl');
 const setup=sent.join('\n'),m=setup.match(/export FOUNDRY_LEARNER_OBJECT_TRIAL_DIR='\/tmp\/(foundry-learner-trial-[0-9a-f]{32})'/);
 assert.ok(m);assert.equal(uploads.length,2);assert.ok(setup.includes('os.O_EXCL')&&setup.includes('0o600'));
 const before=sent.length;for(const command of commands)await exp.send(command);
 assert.deepEqual(sent.slice(before).flatMap(plannedCalls),expected);
 await exp.finish(fixture(prior,m[1]));
 assert.ok(sent.join('\n').includes('unset FOUNDRY_LEARNER_OBJECT_TRIAL_DIR FOUNDRY_LEARNER_OBJECT_TRIAL_ROLE'));
 console.log('PASS local prior-profile verifier fixture (not new actual result), coherent wrong receipt rejected, exact generated 56/15 dispatch, private admission setup and helper cleanup; NOT guest/performance evidence');
})().catch(e=>{console.error(e);process.exitCode=1});
