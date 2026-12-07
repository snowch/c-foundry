'use strict';
// Structural verifier unit controls. Synthetic source archives/handshake
// frames and historical profile/frames are never real pilot proof or inputs.
const a=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {execFileSync}=require('node:child_process'),{createHash,randomBytes}=require('node:crypto');
const api=require('./runtime.cjs');
const [profile,frames]=process.argv.slice(2),id={commit:'UNIT_CONTROL_ONLY',site:'UNIT_CONTROL_ONLY',run:'a'.repeat(32)};
const sha=b=>createHash('sha256').update(b).digest('hex'),raw=r=>r.map(JSON.stringify).join('\n')+'\n';
const json=async(f,obj)=>fs.writeFile(f,JSON.stringify(obj,null,2)+'\n');
const read=async(f)=>JSON.parse(await fs.readFile(f,'utf8'));
const clone=x=>JSON.parse(JSON.stringify(x));
const nonce=()=>randomBytes(16).toString('hex');
const e=require(path.join(process.cwd(),'tests/cache-geometry-guest-evidence.cjs'));
const syntheticArchive=(prefix,file,mtime)=>{
 const py="import sys,tarfile,io;sys.path.insert(0,sys.argv[1]);import archive;f=archive.expected(sys.argv[2],int(sys.argv[3]));t=tarfile.open(sys.argv[4],'w:gz',compresslevel=1);[(lambda i,b:(setattr(i,'size',len(b)),setattr(i,'mtime',int(sys.argv[5])),t.addfile(i,io.BytesIO(b))))(tarfile.TarInfo('c-foundry/'+k),v) for k,v in f.items()];t.close()";
 execFileSync('python3',['-B','-c',py,__dirname,path.join(process.cwd(),'dist/assets/c-foundry-browser.tar.gz'),String(prefix),file,String(mtime)]);
};
async function ar(dir,prefix,mtime){
 const file=path.join(dir,'prefix-'+prefix+'.tar.gz');syntheticArchive(prefix,file,mtime);
 const m=api.archiveManifest(prefix,file);return {prefix,state:m.state,archive:m.archive,elapsedMs:100};
}
async function stage(dir,name,timeout,lines){
 const label='pilot_'+name,frame=e.framedCommand('TINYDB_'+label,nonce(),'true');
 const text=[frame.begin,...lines,frame.end+'0',''].join('\r\n');
 const capture=e.captureStage({begin:frame.begin,end:frame.end,transcript:text});
 await json(path.join(dir,name+'.json'),{stages:[{phase:'pilot',label,begin:frame.begin,end:frame.end,timeout,exitCode:0,elapsedMs:1,capture}],lastCompleted:{phase:'pilot',label,exitCode:0}});
 return {name,exit:0,elapsedMs:1};
}
async function makeBoot(dir,original){
 const s=JSON.stringify(original),old=original.stages[0].begin.match(/_([a-f0-9]{32}):BEGIN$/)[1];
 const f=path.join(dir,'guest-input-libraries.json');await fs.writeFile(f,s.replaceAll(old,nonce()));
 return sha(await fs.readFile(f));
}
const stateLines=prefix=>['PILOT_STATE '+api.archiveManifest(prefix).state];
(async()=>{
 const tmp=await fs.mkdtemp('/dev/shm/learner-union-control-');
 try{
  const previous=await read(profile),boot=await read(path.join(frames,'guest-input-libraries.json'));
  const early=(await read(path.join(frames,'tinydb-checkpoint7-framed-guest.json'))).stages[0].transcriptTail;
  const prep=path.join(tmp,'prepare');await fs.mkdir(prep);
  const archives=[],prepStages=[await stage(prep,'clean_bootstrap',90000,[]),await stage(prep,'initial_starter',180000,stateLines(0))];
  for(let i=1;i<=13;i++){
   prepStages.push(await stage(prep,'edit_'+i,90000,[]));
   if([3,8,13].includes(i)){
    prepStages.push(await stage(prep,'state_export_'+i,180000,stateLines(i)));
    archives.push(await ar(prep,i,1));
   }
  }
  const bootstrap={name:'bootstrap',status:'success',elapsedMs:10};
  const prepReceipt={...id,role:'prepare',archives,bootstrap,bootstrapSha:await makeBoot(prep,boot),stages:prepStages,startedAt:0,completedAt:1000,wallMs:1000,guestNonce:nonce()};
  await json(path.join(prep,'receipt.json'),prepReceipt);
  const receipts=new Map();
  for(const p of api.lanePlans){
   const dir=path.join(tmp,p.name);await fs.mkdir(dir);
   const stages=[await stage(dir,'clean_bootstrap',90000,[]),await stage(dir,'initial_starter',180000,stateLines(0))];
   let predecessor=null;
   if(p.start){
    const m=archives.find(x=>x.prefix===p.start);predecessor={prefix:m.prefix,state:m.state,archive:m.archive};
    stages.push(await stage(dir,'uploaded_archive',90000,['/root/c-foundry-work.tar.gz: OK']),await stage(dir,'actual_restored_predecessor',180000,stateLines(p.start)));
   }
   stages.push(await stage(dir,'clean_after_actual_contracts',90000,[]),await stage(dir,'state_export_'+p.end,180000,stateLines(p.end)));
   for(const {file} of api.laterFramePlans(p))await fs.copyFile(path.join(frames,file),path.join(dir,file));
   if(p.start<6)await fs.writeFile(path.join(dir,'learner-transcript.txt'),early);
   const text=raw(previous.records.filter(r=>api.projects(p).includes(r.project)));
   await fs.writeFile(path.join(dir,'actual-profile.jsonl'),text);
   const terminal=await ar(dir,p.end,2);
   const md=path.join(dir,'module-downloads');await fs.mkdir(md);
   const m=require(path.join(process.cwd(),'tests/tinydb-guest-evidence.cjs')).restoredModules;
   for(const [,name] of m.slice(p.start,p.end)){
    const py="import sys,tarfile; t=tarfile.open(sys.argv[1],'r:gz');sys.stdout.buffer.write(t.extractfile('c-foundry/native/projects/tinydb/'+sys.argv[2]).read())";
    await fs.writeFile(path.join(md,name),execFileSync('python3',['-c',py,path.join(dir,'prefix-'+p.end+'.tar.gz'),name]));
   }
   const downloads=await api.verifyDownloads(dir,p);
   const r={...id,role:'lane',lane:p.name,predecessor,terminal,projects:api.projects(p),downloads,rawSha:sha(text),restoreMs:p.start?100:0,prepCompletedAt:p.start?1000:null,restoreStartedAt:p.start?1100:null,learnerMs:100,totals:api.verifyLaneProfile(text,p).totals,bootstrap,bootstrapSha:await makeBoot(dir,boot),stages,startedAt:1000,completedAt:2000,wallMs:1000,guestNonce:nonce()};
   receipts.set(p.name,r);await json(path.join(dir,'receipt.json'),r);
  }
  const report=await api.union(tmp,id);a.equal(report.totals.linkedInvocations,60);a.equal(report.totals.translationUnits,605);
  a.notEqual(receipts.get('part5').terminal.archive,archives[0].archive);a.equal(receipts.get('part5').terminal.state,archives[0].state);
  console.log('PASS synthetic unit control union structural positive only; predecessor/terminal archive metadata may differ, exact source state must match');
  async function rejectReceipt(name,lane,edit){
   const f=path.join(tmp,lane,'receipt.json'),originalReceipt=receipts.get(lane),bad=clone(originalReceipt);edit(bad);
   await json(f,bad);await a.rejects(()=>api.union(tmp,id));console.log('REJECT '+name);await json(f,originalReceipt);
  }
  await rejectReceipt('wrong run nonce','part6',r=>r.run='b'.repeat(32));
  await rejectReceipt('wrong common site','part6',r=>r.site='different');
  await rejectReceipt('wrong predecessor archive bytes','part6',r=>r.predecessor.archive='9'.repeat(64));
  await rejectReceipt('wrong predecessor edit digest','part6',r=>r.predecessor.state='8'.repeat(64));
  await rejectReceipt('wrong lane terminal source state','part5',r=>r.terminal.state='7'.repeat(64));
  await rejectReceipt('omitted stage receipt','part11a',r=>r.stages.pop());
  await rejectReceipt('duplicated actual guest nonce','part11a',r=>r.guestNonce=receipts.get('part5').guestNonce);
  await rejectReceipt('omitted project range','part11b',r=>r.projects.pop());
  await rejectReceipt('omitted separate actual download receipt','part11b',r=>r.downloads.pop());
  await rejectReceipt('wrong actual raw profile digest','part11b',r=>r.rawSha='6'.repeat(64));
  await rejectReceipt('restore occurred before prep completed','part6',r=>r.restoreStartedAt=500);
  const f=path.join(tmp,'part6','actual_restored_predecessor.json'),saved=await fs.readFile(f);await fs.unlink(f);
  await a.rejects(()=>api.union(tmp,id));console.log('REJECT missing raw predecessor frame');await fs.writeFile(f,saved);
  const bootFile=path.join(tmp,'part6','guest-input-libraries.json'),bootSaved=await fs.readFile(bootFile),old=await fs.readFile(path.join(tmp,'part5','guest-input-libraries.json'));
  await fs.writeFile(bootFile,old);await json(path.join(tmp,'part6','receipt.json'),{...receipts.get('part6'),bootstrapSha:sha(old)});
  await a.rejects(()=>api.union(tmp,id));console.log('REJECT duplicated guest bootstrap frame');
  await fs.writeFile(bootFile,bootSaved);await json(path.join(tmp,'part6','receipt.json'),receipts.get('part6'));
  // No fixture bytes leave temporary directory and no actual success receipt is emitted.
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
 console.log('PASS local union unit controls only (never actual guest evidence)');
})().catch(e=>{console.error(e);process.exitCode=1});
