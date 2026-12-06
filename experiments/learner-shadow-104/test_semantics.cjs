/* Local dispatch and profile fixture only. Requires original exact baseline test
   checkout and separately provided historical/local-native source fixtures. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {plannedCalls,expectedLedger,createExperiment}=require('./learner-104-transport.cjs');
const {verifyLane}=require('./learner-104-verify-profile.cjs');
const evidence=require('./learner-104-evidence.cjs');
const {verifyProfile}=require('./guest-project-profile.cjs');
const jsonl=r=>r.map(JSON.stringify).join('\n')+'\n';
(async()=>{
 const historical=JSON.parse(await fs.readFile(process.argv[2],'utf8'));
 const local=process.argv[3],editFiles=process.argv[4];
 const loadNative=async lane=>(await fs.readFile(path.join(local,lane+'.jsonl'),'utf8')).trimEnd().split('\n').map(JSON.parse);
 const normalized=async (lane)=>{
  const records=await loadNative(lane);
  // Local proof already independently matched actual prior source/paths/flags.
  // Replace only the absolute disposable prefix for a LOCAL verifier fixture.
  for(const [i,r] of records.entries())r.flags=historical.records[i].flags;
  const original=verifyProfile(jsonl(records),evidence.restoredModules,'learner');
  return original;
 };
 const baseline=await normalized('serial'),candidate=await normalized('candidate');
 const scope=candidate.records[0].learner_object_proof.scope;
 const a=verifyLane(baseline,historical,'uncached',null),b=verifyLane(candidate,historical,'shadow',scope);
 assert.equal(a.signature,b.signature);assert.equal(b.totals.hits,134);assert.equal(b.totals.shadows,134);
 const bad=(fn)=>{const c=structuredClone(candidate);fn(c);assert.throws(()=>verifyLane(c,historical,'shadow',scope));};
 for(const mutate of [
  c=>{delete c.records[0].learner_object_proof;},
  c=>{c.records[0].learner_object_proof.role='edited';},
  c=>{c.records[0].learner_object_proof.scope='foundry-learner-proof-'+'a'.repeat(32);},
  c=>{c.records[1].learner_object_proof.preprocess_attempts=1;},
  c=>{c.records[0].input_sha256[c.records[0].inputs[0]]='a'.repeat(64);},
  c=>{const u=c.records.flatMap(r=>r.learner_object_proof.units).find(u=>u.status==='hit');u.fresh_shadow_sha256='a'.repeat(64);},
  c=>{const u=c.records.flatMap(r=>r.learner_object_proof.units).find(u=>u.status==='hit');u.key='b'.repeat(64);},
  c=>{const u=c.records.flatMap(r=>r.learner_object_proof.units).find(u=>u.status==='hit');u.admitted=false;},
  c=>{c.records.pop();}
 ])bad(mutate);
 assert.throws(()=>verifyLane(candidate,historical,'uncached',null));
 assert.throws(()=>plannedCalls('make project PROJECT=tinydb REFERENCE=1 CC=gcc'));
 assert.throws(()=>plannedCalls('make project PROJECT=tinydb CC=unknown'));
 assert.deepEqual(plannedCalls('make project PROJECT=tinydb CC=gcc && make project PROJECT=tinydb CC=clang'),[['tinydb','gcc','edited'],['tinydb','clang','edited']]);
 // Execute the actual generated original cumulative callback in a recording
 // transport with fixture oracle outputs and exact literal edit download bytes.
 // No browser, guest, compiler or runtime claim from this dispatch fixture.
 const source=await fs.readFile('tests/learner-104-run.cjs','utf8');
 const start=source.indexOf("   await journey.run('tinydb',async()=>{");
 const end=source.indexOf('   if(cumulativeProfile){',start);
 assert.ok(start>=0&&end>start);
 let body=source.slice(start,end);
 const oracle=JSON.parse(await fs.readFile(path.join(local,'serial-outputs.json'),'utf8'));
 const expected=expectedLedger(historical),actual=[],commands=[];
 let pending=null,cur=[],raw='',downloads=[];
 const send=async(command)=>{
  commands.push(command);
  const calls=plannedCalls(command);
  assert.deepEqual(calls,expected.slice(actual.length,actual.length+calls.length));
  cur=calls.flatMap((_,i)=>oracle[actual.length+i].trimEnd().split('\n'));
  actual.push(...calls);
  if(command.startsWith('export_file ')){
   assert.ok(pending);
   const name=path.basename(command);
   downloads.push(name);
   pending({suggestedFilename:()=>name,path:async()=>path.join(editFiles,name)});pending=null;
  }
 };
 const frame={
  async waitForFunction(fn,markers){
   if(!markers?.begin)return {};
   raw=[markers.begin,...cur,markers.end+'0',''].join('\r\n');
   return {jsonValue:async()=>fn({...markers,transcript:raw}),dispose:async()=>{}};
  },
  async evaluate(){return raw;}
 };
 const page={waitForEvent(name){assert.equal(name,'download');assert.equal(pending,null);return new Promise(r=>pending=r);}};
 const variables=['journey','experiment','startProjectProfile','send','frame','output','page','fs','assert','learnerOnly','cumulativeProfile',
  'verifyCheckpoint7','verifyCheckpoint8','verifyCheckpoint9','verifyCheckpoint10','verifyCheckpoint11','verifyCheckpoint12','verifyCheckpoint13','verifyCheckpoint14','verifyCheckpoint15','verifyJournalOwner','console'];
 const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
 const run=new AsyncFunction(...variables,body);
 await run({run:async(name,fn)=>{assert.equal(name,'tinydb');await fn();}},{begin:async()=>{}},async()=>'/tmp/fixture',send,frame,
  async()=> '54 44 42 33 01 01 00 00 01 02 0a 03 4c 69 6e',page,fs,assert,true,null,
  ...Array.from({length:9},(_,i)=>evidence['verifyCheckpoint'+(i+7)]),evidence.verifyJournalOwner,{log(){}});
 assert.deepEqual(actual,expected);
 assert.deepEqual(downloads,evidence.restoredModules.map(([,file])=>file));
 // Exercise actual new host transport install/role/cleanup logic against
 // a recording frame, only command semantics, not a real upload or execution.
 process.env.LEARNER_104_LANE='shadow';
 process.env.LEARNER_104_HISTORICAL=process.argv[2];
 process.env.LEARNER_104_HELPERS=process.argv[5];
 const sent=[],uploads=[];
 let controlRaw='';
 const fakeFrame={
  locator(){return {setInputFiles:async file=>{uploads.push(file);}};},
  async waitForFunction(fn,markers){
   if(!markers?.begin)return {};
   controlRaw=[markers.begin,markers.end+'0',''].join('\r\n');
   return {jsonValue:async()=>fn({...markers,transcript:controlRaw}),dispose:async()=>{}};
  },
  async evaluate(fn){
   if(String(fn).includes('__learnerUploadObserver.disconnect'))return ['Uploading files to Linux…','File uploaded to /root.'];
   if(String(fn).includes('foundryLinux.getTranscript'))return controlRaw;
   return undefined;
  }
 };
 const exp=createExperiment({},fakeFrame,async command=>{sent.push(command);});
 await exp.begin();
 const setup=sent.join('\n');
 const scopeMatch=setup.match(/export FOUNDRY_LEARNER_OBJECT_EXPERIMENT_DIR='\/tmp\/(foundry-learner-proof-[0-9a-f]{32})'/);
 assert.ok(scopeMatch);assert.equal(uploads.length,2);
 assert.ok(setup.includes('sha256sum -c -')&&setup.includes('mkdir -m 700'));
 const before=sent.length;
 for(const command of commands)await exp.send(command);
 const actualTransport=sent.slice(before).filter(c=>plannedCalls(c).length);
 assert.deepEqual(actualTransport.flatMap(plannedCalls),expected);
 for(const command of actualTransport)assert.ok(command.startsWith("export FOUNDRY_LEARNER_OBJECT_EXPERIMENT_ROLE='"+plannedCalls(command)[0][2]+"'; "));
 const normalizedScope=structuredClone(candidate);
 for(const record of normalizedScope.records)record.learner_object_proof.scope=scopeMatch[1];
 await exp.finish(normalizedScope);
 const cleanup=sent.slice(before+commands.length).join('\n');
 assert.ok(cleanup.includes('restore_original_helpers')&&cleanup.includes('tools/project_profile.py')&&cleanup.includes('unset FOUNDRY_LEARNER_OBJECT_EXPERIMENT_DIR FOUNDRY_LEARNER_OBJECT_EXPERIMENT_ROLE'));
 console.log('PASS local fixture actual original 56-call command dispatch, all 15 exact download paths, role injection/cleanup command semantics and profile/shadow negative controls; NOT guest evidence');
})().catch(e=>{console.error(e);process.exitCode=1});
