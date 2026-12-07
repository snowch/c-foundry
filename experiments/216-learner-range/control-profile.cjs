'use strict';
const a=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const api=require('./runtime.cjs');
const [profile,frames]=process.argv.slice(2);
const raw=r=>r.map(JSON.stringify).join('\n')+'\n';
const clone=x=>JSON.parse(JSON.stringify(x));
function rejects(name,fn){a.throws(fn);console.log('REJECT '+name);}
async function areject(name,fn){await a.rejects(fn);console.log('REJECT '+name);}
(async()=>{
 api.verifyPlan();
 const previous=JSON.parse(await fs.readFile(profile,'utf8'));
 const totals=[0,0,0];
 const early=JSON.parse(await fs.readFile(path.join(frames,'tinydb-checkpoint7-framed-guest.json'),'utf8')).stages[0].transcriptTail;
 for(const p of api.lanePlans){
  const records=previous.records.filter(r=>api.projects(p).includes(r.project)),result=api.verifyLaneProfile(raw(records),p);
  totals[0]+=result.totals.linkedInvocations;totals[1]+=result.totals.translationUnits;totals[2]+=result.totals.compileLinkMs;
  await api.verifyLaterFrames(frames,p);
  if(p.start<6)api.verifyEarlyTranscript(early,p);
  console.log('PASS historical actual profile/available assertions (diagnostic only)',p.name,result.totals.linkedInvocations,result.totals.translationUnits,(result.totals.compileLinkMs/60000).toFixed(2)+' min');
  rejects(p.name+' omitted invocation',()=>api.verifyLaneProfile(raw(records.slice(1)),p));
  rejects(p.name+' duplicate invocation',()=>api.verifyLaneProfile(raw([records[0],...records]),p));
  for(const [name,edit] of [
   ['changed actual source digest',r=>r.input_sha256[r.inputs[0]]='f'.repeat(64)],
   ['changed header digest',r=>r.project_header_sha256[Object.keys(r.project_header_sha256)[0]]='0'.repeat(64)],
   ['reference substitution',r=>r.reference=true],
   ['old object reuse',r=>r.object_reuse={mode:'objects'}],
   ['wrong compiler',r=>r.compiler=['cc']],
   ['skipped/failed fresh compile',r=>r.compile_exit=1],
   ['wrong starter success',r=>r.test_exit=0],
   ['wrong flags',r=>r.flags.push('-DNDEBUG')]
  ]){
   const bad=clone(records);edit(bad[0]);rejects(p.name+' '+name,()=>api.verifyLaneProfile(raw(bad),p));
  }
  if(p.start){
   const state=api.archiveManifest(p.start).state,archive={state,archive:'1'.repeat(64)},pre={prefix:p.start,state,archive:archive.archive};
   api.checkLineage(p,pre,state,archive);
   rejects(p.name+' missing predecessor',()=>api.checkLineage(p,null,state,archive));
   rejects(p.name+' missing prepared archive',()=>api.checkLineage(p,pre,state,undefined));
   rejects(p.name+' wrong predecessor prefix',()=>api.checkLineage(p,{...pre,prefix:p.start+1},state,archive));
   rejects(p.name+' wrong raw archive digest',()=>api.checkLineage(p,{...pre,archive:'2'.repeat(64)},state,archive));
   rejects(p.name+' wrong prior lane terminal digest',()=>api.checkLineage(p,pre,'f'.repeat(64),archive));
  }
 }
 const unchanged=require(path.join(process.cwd(),'tests/guest-project-profile.cjs')).verifyProfile(
   raw(previous.records),require(path.join(process.cwd(),'tests/tinydb-guest-evidence.cjs')).restoredModules,'learner');
 a.equal(unchanged.totals.linkedInvocations,60);a.equal(unchanged.totals.translationUnits,605);
 a.deepEqual(totals.slice(0,2),[60,605]);console.log('PASS exact historical union',totals);
 const tmp=await fs.mkdtemp(path.join('/dev/shm','learner-control-'));
 try{
  for(const p of api.lanePlans.slice(0,-1))await fs.mkdir(path.join(tmp,p.name));
  await fs.mkdir(path.join(tmp,'prepare'));
  const identity={run:'a'.repeat(32),commit:'TEST_ONLY',site:'TEST_ONLY'};
  await areject('missing lane',()=>api.union(tmp,identity));
  await fs.mkdir(path.join(tmp,'part11b'));
  await fs.mkdir(path.join(tmp,'part11b-duplicate'));
  await areject('duplicate/unexpected lane',()=>api.union(tmp,identity));
  const file='tinydb-checkpoint16-framed-guest.json';
  const observed=JSON.parse(await fs.readFile(path.join(frames,file),'utf8'));
  await fs.copyFile(path.join(frames,'tinydb-checkpoint14-framed-guest.json'),path.join(tmp,'tinydb-checkpoint14-framed-guest.json'));
  await fs.copyFile(path.join(frames,'tinydb-checkpoint15-framed-guest.json'),path.join(tmp,'tinydb-checkpoint15-framed-guest.json'));
  await fs.copyFile(path.join(frames,'tinydb-journal-owner-framed-guest.json'),path.join(tmp,'tinydb-journal-owner-framed-guest.json'));
  observed.stages.pop();
  await fs.writeFile(path.join(tmp,file),JSON.stringify(observed));
  await areject('omitted checkpoint16 actual frame',()=>api.verifyLaterFrames(tmp,api.lanePlans.at(-1)));
  const journal=JSON.parse(await fs.readFile(path.join(frames,'tinydb-checkpoint16-framed-guest.json'),'utf8'));
  journal.stages[3].capture.lines=journal.stages[3].capture.lines.filter(x=>!x.startsWith('service streams:'));
  journal.stages[3].capture.raw=journal.stages[3].capture.raw.replace(/^service streams:.*\r?\n/m,'');
  await fs.writeFile(path.join(tmp,file),JSON.stringify(journal));
  await areject('omitted literal independent service oracle',()=>api.verifyLaterFrames(tmp,api.lanePlans.at(-1)));
  rejects('early intended failure text removed',()=>api.verifyEarlyTranscript(early.replaceAll('db_insert(&db, 4, input, 0) == DB_OK','wrong assertion'),api.lanePlans[0]));
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
 console.log('PASS local historical and negative controls only; no newly run sharded guest pass');
})().catch(e=>{console.error(e);process.exitCode=1});
