'use strict';
// Unit and historical diagnostic only. No actual new guest/pass evidence.
const a=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const api=require('./runtime.cjs'),ct=require(path.join(process.cwd(),'tests/local-continuity-evidence.generated.cjs'));
const [profile,frames,full]=process.argv.slice(2);
const read=async f=>JSON.parse(await fs.readFile(f,'utf8')),clone=x=>JSON.parse(JSON.stringify(x)),raw=r=>r.map(JSON.stringify).join('\n')+'\n';
function reject(name,f){a.throws(f);console.log('REJECT '+name);}
(async()=>{
 const p=await read(profile),selected=api.selectedRecords(p.records),r=api.verifyProfile(raw(selected));api.bindProfiles(r.records,p.records);
 console.log('PASS historical last-successful original selected profile (diagnostic)',r.totals.linkedInvocations,r.totals.translationUnits,(r.totals.compileLinkMs/60000).toFixed(2)+' min');
 a.deepEqual(r.records.map(x=>x.compiler[0]),[...Array(6).fill('gcc'),...Array(11).fill('clang')]);
 reject('omitted continuity invocation',()=>api.verifyProfile(raw(selected.slice(1))));
 reject('duplicate continuity invocation',()=>api.verifyProfile(raw([selected[0],...selected])));
 let bad=clone(selected);bad[6].compiler=['gcc'];reject('wrong final-successful compiler',()=>api.verifyProfile(raw(bad)));
 bad=clone(selected);bad[8].input_sha256[bad[8].inputs[0]]='0'.repeat(64);reject('wrong exact edited source digest',()=>api.verifyProfile(raw(bad)));
 bad=clone(selected);bad[8].object_reuse={mode:'objects'};reject('learner object reuse',()=>api.verifyProfile(raw(bad)));
 bad=clone(selected);bad[8].reference=true;reject('reference-mode substitution',()=>api.verifyProfile(raw(bad)));
 bad=clone(selected);bad[8].compile_exit=1;reject('failed or absent fresh compile',()=>api.verifyProfile(raw(bad)));
 bad=clone(p.records);bad.find(x=>x.project==='tinydb-service'&&x.test_exit===0&&x.compiler[0]==='clang').input_sha256[bad.at(-1).inputs[0]]='9'.repeat(64);
 reject('continuity differs from range last-successful source identity',()=>api.bindProfiles(r.records,bad));
 bad=clone(p.records);bad.splice(bad.length-1,1);reject('continuity range final compiler absent',()=>api.bindProfiles(r.records,bad));
 const early=(await read(path.join(frames,'tinydb-checkpoint7-framed-guest.json'))).stages[0].transcriptTail;api.earlyEvidence(early);
 reject('early actual edit marker omitted',()=>api.earlyEvidence(early.replaceAll('__TINYDB_EDIT_PASSED__','missing')));
 const manifest=api.manifest(full),snap={state:manifest.fullState,files:1485,dirs:297};
 api.verifyArchiveAgainstSnapshot(manifest,snap);reject('changed generated full-state digest',()=>api.verifyArchiveAgainstSnapshot({...manifest,fullState:'1'.repeat(64)},snap));
 console.log('PASS historical full-work archive strict 1465 source +20 generated +297 dirs (diagnostic)',manifest.fullState);
 // Use actual historical oracle lines to exercise *generated command schedule*.
 // For CP7 the original combined edited stage had two compilers; select its
 // final actual Clang success marker for this unit control only.
 const tmp=await fs.mkdtemp('/dev/shm/continuity-control-');
 try{
  const observed=new Map(),commands=[],labels=[];
  for(const {file,stages} of api.plans()){
   const hist=await read(path.join(frames,file));
   for(const [label,t] of stages){
    let lines=hist.stages.find(x=>x.label===label).capture.lines;
    if(label==='checkpoint7_edited')lines=[lines.filter(x=>x.includes('PASS TinyDB checkpoint 7')).at(-1)];
    observed.set(label,{lines,t});
   }
  }
  const send=async command=>{commands.push(command);};
  const frame={waitForFunction:async(fn,arg,opt)=>{
   const label=arg.begin.match(/^__FOUNDRY_TINYDB_(.*)_[a-f0-9]{32}:BEGIN$/)[1],want=observed.get(label);
   a.ok(want,label);a.equal(opt.timeout,want.t);labels.push(label);
   const transcript=[arg.begin,...want.lines,arg.end+'0',''].join('\n');
   const cap=fn({...arg,transcript});return {jsonValue:async()=>cap,dispose:async()=>{}};
  },evaluate:async()=>''};
  const f=n=>path.join(tmp,'tinydb-checkpoint'+n+'-framed-guest.json'),rep=()=>({stages:[],lastCompleted:null});
  for(let n=7;n<=15;n++)await ct['verifyCheckpoint'+n](send,frame,rep(),f(n),'continuity');
  await ct.verifyJournalOwner(send,frame,rep(),path.join(tmp,'tinydb-journal-owner-framed-guest.json'),'continuity');
  await ct.verifyCheckpoint16(send,frame,rep(),f(16),'continuity');
  await api.lateFrames(tmp);
  a.deepEqual(labels,api.plans().flatMap(x=>x.stages.map(v=>v[0])));
  const build=commands.flatMap(c=>[...c.matchAll(/make project PROJECT=([a-z-]+) CC=(gcc|clang)/g)].map(m=>[m[1],m[2]]));
  a.equal(build.length,11);a.ok(build.every(x=>x[1]==='clang'));
  a.ok(commands.every(x=>!x.includes('REFERENCE=1')&&!x.includes('starter.log')));
  a.equal(commands.filter(x=>x.includes('cp native/projects/tinydb/.reference/')).length,10);
  console.log('PASS generated exact last-successful late command schedule, 10 edits + 11 original Clang contracts/owner, actual current finite caps (unit only)');
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
 console.log('PASS local controls only; no actual new continuity guest');
})().catch(e=>{console.error(e);process.exitCode=1});
