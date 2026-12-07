'use strict';
// Actual historical reports + explicit unit fixtures for corrected current
// receipt shape. Never new guest proof, never workflow pass evidence.
const a=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),{randomBytes}=require('node:crypto');
const api=require('./runtime.cjs'),strict=require('./raw-integrity.cjs'),range=require('./range-runtime.cjs');
const e=require(path.join(process.cwd(),'tests/cache-geometry-guest-evidence.cjs'));
const [frames,full]=process.argv.slice(2),clone=x=>JSON.parse(JSON.stringify(x));
const read=async f=>JSON.parse(await fs.readFile(f,'utf8')),write=async(f,x)=>fs.writeFile(f,JSON.stringify(x,null,2)+'\n');
const nonce=()=>randomBytes(16).toString('hex');
const bare=s=>s.begin.match(/_([a-f0-9]{32}):BEGIN$/)[1];
function reject(name,fn){a.throws(fn);console.log('REJECT '+name);}
async function areject(name,fn){await a.rejects(fn);console.log('REJECT '+name);}
function replaceNonce(stage,n){
 const old=bare(stage);stage.begin=stage.begin.replace(old,n);stage.end=stage.end.replace(old,n);
 stage.capture=e.captureStage({begin:stage.begin,end:stage.end,transcript:stage.capture.raw.replaceAll(old,n),limit:65536});
 stage.transcriptTail=stage.transcriptTail.replaceAll(old,n);
}
function unitReport(label,t,fields,lines){
 const x=e.framedCommand('TINYDB_'+label,nonce(),'true'),text=[x.begin,...lines,x.end+'0',''].join('\r\n');
 const capture=e.captureStage({begin:x.begin,end:x.end,transcript:text});
 return {stages:[{...fields,label,begin:x.begin,end:x.end,timeout:t,exitCode:0,elapsedMs:1,capture,transcriptTail:''}],lastCompleted:{...fields,label,exitCode:0}};
}
async function hist(file){return read(path.join(frames,file));}
async function boot(dir,unique=false){
 const d=await hist('guest-input-libraries.json');if(unique)replaceNonce(d.stages[0],nonce());
 await write(path.join(dir,'guest-input-libraries.json'),d);
}
async function late(dir,plans,continuity){
 for(const {file,stages} of plans){
  const h=await hist(file);
  const selected=stages.map(([label,t])=>{
   const s=clone(h.stages.find(x=>x.label===label));
   a.ok(s,label);s.timeout=t; // current exact bound; historical old frame data only
   if(continuity&&label==='checkpoint7_edited'){
    // Original prior combined edited frame had 2 successes. The unit-only
    // continuity frame uses its final actual Clang success marker.
    const line=s.capture.lines.filter(x=>x.includes('PASS TinyDB checkpoint 7')).at(-1);
    return unitReport(label,t,strict.lateFields(label,true),[line]).stages[0];
   }
   return s; // raw actual historical capture unchanged for all other labels
  });
  const [label]=stages.at(-1);
  await write(path.join(dir,file),{stages:selected,lastCompleted:{...strict.lateFields(label,continuity),label,exitCode:0}});
 }
}
async function mutateFile(file,edit,check,name){
 const original=await read(file),x=clone(original);edit(x);await write(file,x);
 try{await areject(name,check);}finally{await write(file,original);}
}
(async()=>{
 const originalRestored=await hist('tinydb-project-profile-restored.json');
 const totals=strict.verifyRestoredProfile(originalRestored);a.equal(totals.linkedInvocations,17);a.equal(totals.translationUnits,166);
 console.log('PASS full original recomputed actual historical restored report equality including phase, all records, totals, original private scope (diagnostic only)');
 reject('actual restored profile phase contradiction raw records/totals unchanged',()=>strict.verifyRestoredProfile({...originalRestored,phase:'learner'}));
 reject('extra contradictory restored aggregate field',()=>strict.verifyRestoredProfile({...originalRestored,scope:'not-restored'}));
 let broken=clone(originalRestored);broken.totals.objectReuse.scope='foundry-restored-objects-'+'a'.repeat(32);reject('wrong reported original restored scope',()=>strict.verifyRestoredProfile(broken));
 broken=clone(originalRestored);broken.totals.linkedInvocations--;reject('wrong aggregate fresh restore links',()=>strict.verifyRestoredProfile(broken));
 const tmp=await fs.mkdtemp('/dev/shm/continuity-raw-control-');
 try{
  // Current continuity receipt shape, not actual newly executed guest proof.
  const cur=path.join(tmp,'continuity');await fs.mkdir(cur);
  await boot(cur);await late(cur,api.plans(),true);
  const m=api.manifest(full);
  for(const [label,t,marker] of api.continuityControls(m))await write(path.join(cur,label+'.json'),unitReport(label,t,{phase:'continuity'},label==='continuity_uploaded_archive'?[marker,'/root/c-foundry-work.tar.gz: OK']:[marker]));
  await write(path.join(cur,'restored-frames.json'),await hist('tinydb-restored-framed-guest.json'));
  await write(path.join(cur,'restored-profile.json'),originalRestored);
  const check=()=>api.continuityRaw(cur,m);
  const count=await check();a.equal(count,59);console.log('PASS exact continuity global bare nonce set across 59 frame stages (unit fixture only)');
  const cp8=path.join(cur,'tinydb-checkpoint8-framed-guest.json'),cp9=path.join(cur,'tinydb-checkpoint9-framed-guest.json');
  const n8=bare((await read(cp8)).stages.at(-1)),nboot=bare((await read(path.join(cur,'guest-input-libraries.json'))).stages[0]);
  await mutateFile(cp8,d=>{const s=d.stages.at(-1);s.project='tinydb-column';s.compiler='gcc';s.phase='starter';Object.assign(d.lastCompleted,{project:s.project,compiler:s.compiler,phase:s.phase,exitCode:9});},check,'actual CP8 raw unchanged contradictory project/phase/compiler and lastCompleted exit9');
  await mutateFile(cp8,d=>{d.lastCompleted.exitCode=9},check,'actual CP8 raw unchanged wrong complete lastCompleted exit');
  await mutateFile(cp8,d=>{d.stages.at(-1).compiler='gcc'},check,'actual CP8 raw unchanged wrong compiler');
  await mutateFile(cp8,d=>{delete d.stages.at(-1).compiler},check,'actual CP8 raw unchanged missing compiler metadata');
  await mutateFile(cp8,d=>{d.stages[0].compiler='clang'},check,'unexpected compiler in edit-source frame');
  await mutateFile(cp9,d=>replaceNonce(d.stages.at(-1),n8),check,'coherent different-label CP9/CP8 bare nonce replay');
  await mutateFile(path.join(cur,'guest-input-libraries.json'),d=>{d.stages[0].phase='starter';d.lastCompleted.phase='starter'},check,'actual bootstrap raw unchanged contradictory phase');
  await mutateFile(path.join(cur,'continuity_before_export.json'),d=>replaceNonce(d.stages[0],nboot),check,'coherent bootstrap/control cross-report bare nonce replay');
  await mutateFile(path.join(cur,'continuity_after_restore.json'),d=>{d.stages[0].phase='pilot';d.lastCompleted.phase='pilot'},check,'continuity control contradictory phase');
  await mutateFile(path.join(cur,'restored-frames.json'),d=>replaceNonce(d.stages.at(-1),n8),check,'coherent late/restored cross-report bare nonce replay');
  await mutateFile(path.join(cur,'restored-frames.json'),d=>{d.stages.at(-1).project='tinydb-column';d.lastCompleted.project='tinydb-column'},check,'actual restored raw unchanged contradictory project metadata');
  await mutateFile(path.join(cur,'restored-frames.json'),d=>{d.lastCompleted.compiler='gcc'},check,'restored lastCompleted unexpected compiler field');
  await mutateFile(path.join(cur,'restored-profile.json'),d=>{d.phase='learner'},check,'continuity retained restored profile wrong phase');
  // Independently exercise the read-only raw wrapper around the pinned
  // prior-range runtime. Original underlying full union/source checks remain.
  const prior=path.join(tmp,'range-out'),finalDir=path.join(tmp,'range-final');await fs.mkdir(prior);await fs.mkdir(finalDir);
  for(const p of [null,...range.lanePlans]){
   const dir=path.join(prior,p===null?'prepare':p.name);await fs.mkdir(dir);await boot(dir,true);
   for(const {file,expected} of strict.rangeControlPlan(p)){
    const {label,timeout,fields}=expected[0];await write(path.join(dir,file),unitReport(label,timeout,fields,[]));
   }
   if(p)await late(dir,range.laterFramePlans(p),false);
  }
  await boot(finalDir,true);
  for(const [label,t] of [['restore_pristine',180000],['restore_uploaded_archive',90000],['restore_clean',90000],['restore_exact_source',180000]])await write(path.join(finalDir,label+'.json'),unitReport(label,t,{phase:'pilot-restore'},[]));
  await write(path.join(finalDir,'restore-frames.json'),await hist('tinydb-restored-framed-guest.json'));await write(path.join(finalDir,'restore-profile.json'),originalRestored);
  const checkPrior=()=>strict.verifyRangeRaw(prior,finalDir);
  const countPrior=await checkPrior();a.equal(countPrior,133);console.log('PASS one separate exact retained-range global set across 133 frame stages (unit fixture only)');
  const range8=path.join(prior,'part6','tinydb-checkpoint8-framed-guest.json'),range9=path.join(prior,'part11a','tinydb-checkpoint9-framed-guest.json');
  const rangeN8=bare((await read(range8)).stages.at(-1)),prepN=bare((await read(path.join(prior,'prepare','edit_1.json'))).stages[0]);
  await mutateFile(range8,d=>{d.stages.at(-1).project='tinydb-column';d.lastCompleted.project='tinydb-column'},checkPrior,'retained actual range raw unchanged contradictory project');
  await mutateFile(range8,d=>{d.lastCompleted.exitCode=9},checkPrior,'retained actual range wrong complete lastCompleted');
  await mutateFile(range9,d=>replaceNonce(d.stages.at(-1),rangeN8),checkPrior,'coherent cross-lane different-label raw nonce replay');
  await mutateFile(range8,d=>replaceNonce(d.stages.at(-1),prepN),checkPrior,'coherent preparation/late cross-report bare nonce replay');
  await mutateFile(path.join(finalDir,'restore-frames.json'),d=>replaceNonce(d.stages.at(-1),rangeN8),checkPrior,'coherent prior range late/final restore bare nonce replay');
  await mutateFile(path.join(finalDir,'restore_clean.json'),d=>{d.stages[0].phase='continuity';d.lastCompleted.phase='continuity'},checkPrior,'retained prior final restore control phase contradiction');
  await mutateFile(path.join(finalDir,'restore-profile.json'),d=>{d.phase='learner'},checkPrior,'retained prior actual restored aggregate phase contradiction');
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
 console.log('PASS corrected integrity unit negatives only; no new guest/current range evidence invented');
})().catch(e=>{console.error(e);process.exitCode=1});
