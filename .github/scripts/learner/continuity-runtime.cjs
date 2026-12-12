'use strict';
const profileSchema=require('./profile-schema.cjs');
const a=require('node:assert/strict'),fs=require('node:fs/promises'),fss=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process'),{createHash}=require('node:crypto');
const range=require('./range-runtime.cjs'),strict=require('./raw-integrity.cjs'),C=process.cwd(),local=x=>path.join(C,x),sha=b=>createHash('sha256').update(b).digest('hex');
const modules=()=>require(local('tests/tinydb-guest-evidence.cjs')).restoredModules;
const original=()=>require(local('tests/guest-project-profile.cjs'));
const evidence=()=>require(local('tests/tinydb-guest-evidence.cjs'));
const read=async f=>JSON.parse(await fs.readFile(f,'utf8')),write=async(f,x)=>fs.writeFile(f,JSON.stringify(x,null,2)+'\n',{flag:'wx'});
const quote=x=>"'"+x.replace(/'/g,"'\\''")+"'";
const fullPython="import pathlib,hashlib,stat; p=pathlib.Path('.'); h=hashlib.sha256(); files=sorted([p,*p.rglob('*')],key=lambda x:x.as_posix()); assert all(not x.is_symlink() and (x.is_file() or x.is_dir()) for x in files); rows=[(x.as_posix(),'f' if x.is_file() else 'd',stat.S_IMODE(x.stat().st_mode),x.stat().st_uid,x.stat().st_gid,x.stat().st_size if x.is_file() else 0,hashlib.sha256(x.read_bytes()).hexdigest() if x.is_file() else '-') for x in files]; [h.update(('\\n'.join(map(str,r))+'\\n').encode()) for r in rows]; print('CONTINUITY_FULL '+h.hexdigest()+' '+str(sum(r[1]=='f' for r in rows))+' '+str(sum(r[1]=='d' for r in rows)))";
const initialPython="import pathlib,hashlib; p=pathlib.Path('.'); h=hashlib.sha256(); files=sorted(p.rglob('*'),key=lambda x:x.as_posix()); assert all(not x.is_symlink() and (x.is_dir() or x.is_file()) for x in files); generated={'.build/native/counter','.build/clang-bridge/counter'}; assert {x.as_posix() for x in files if x.is_file() and x.as_posix().startswith('.build/')}==generated; [h.update(x.as_posix().encode()+b'\\n'+hashlib.sha256(x.read_bytes()).hexdigest().encode()+b'\\n') for x in files if x.is_file() and x.as_posix() not in generated]; print('CONTINUITY_SOURCE '+h.hexdigest())";
function manifest(file){return JSON.parse(execFileSync('python3',['-B',path.join(__dirname,'full_archive.py'),local('dist/assets/c-foundry-browser.tar.gz'),file],{encoding:'utf8',maxBuffer:2**20}));}
function selectedRecords(records){
 const names=range.lanePlans.flatMap(range.projects);
 return names.map(project=>{const x=records.filter(r=>r.project===project&&r.test_exit===0&&!r.reference).at(-1);a.ok(x,'Missing successful edited contract '+project);return x;});
}
function verifyProfile(raw){
 profileSchema.verifyRaw(raw,'continuity');
 const v=require(local('tests/local-continuity-profile.generated.cjs'));
 const report=v.verifyProfile(raw,modules(),'learner');
 a.equal(report.totals.linkedInvocations,17);a.equal(report.totals.translationUnits,166);
 const expected=selectedRecords(original().expectedRecords(modules(),'learner').map(x=>({...x,test_exit:x.pass?0:1})));
 const manifests=new Map();
 for(const [i,r] of report.records.entries()){
  const want=expected[i];a.equal(r.project,want.project);a.deepEqual(r.compiler,[want.compiler]);
  const index=modules().findIndex(x=>x[0]===r.project),prefix=index<0?15:index+1;
  if(!manifests.has(prefix))manifests.set(prefix,range.archiveManifest(prefix).files);
  const files=manifests.get(prefix);
  for(const [name,digest] of Object.entries({...r.input_sha256,...r.project_header_sha256}))a.equal(digest,files[name],'Wrong continuity source '+name);
  a.deepEqual(Object.keys(r.project_header_sha256).sort(),Object.keys(files).filter(x=>x.startsWith('native/projects/tinydb/')&&x.endsWith('.h')).sort());
 }
 return report;
}
function logical(r){
 const keys=['schema','project','compiler','reference','sanitize','inputs','input_sha256','project_header_sha256','flags','compile_exit','test_exit'];
 return Object.fromEntries(keys.map(k=>[k,r[k]]));
}
function bindProfiles(continuity,rangeRecords){
 profileSchema.verifyRecords(continuity,'continuity');profileSchema.verifyRecords(rangeRecords,'learner');
 const selected=selectedRecords(rangeRecords);
 a.equal(continuity.length,17);a.equal(selected.length,17);
 a.deepEqual(continuity.map(logical),selected.map(logical),'Continuity last-successful invocations do not match exact independently verified range union inputs');
}
function earlyEvidence(text){
 const lines=text.split('\n').map(x=>x.replace(/\r$/,''));
 const names=['TINYDB','QUERY','PERSISTENCE','PAGER','INDEX','PLANNER'];
 for(let i=0;i<6;i++){
  a.equal(lines.filter(x=>x==='__'+names[i]+'_EDIT_PASSED__').length,1,'Missing exact early continuity edited marker');
  evidence().assertEarlyReference(modules()[i][0],lines);
 }
 a.equal(lines.filter(x=>x==='__PERSISTENCE_BYTES__').length,1);
 a.match(text,/54 44 42 33 01 01 00 00 01 02 0a 03 4c 69 6e/);
}
function plans(){
 // Only the original combined recovery frame gains margin, not the generated single Clang frame.
 return range.lanePlans.flatMap(p=>range.laterFramePlans(p)).map(x=>({...x,stages:x.stages.filter(([label])=>label==='checkpoint7_edited'||label.endsWith('_edit_source')||label.endsWith('_edited_clang')).map(([label,t,verify])=>[label,label==='checkpoint7_edited'?240000:t,label==='checkpoint7_edited'?lines=>a.equal(lines.filter(x=>x.includes('PASS TinyDB checkpoint 7: all replay prefixes, atomic rejection and new snapshot')).length,1):verify])}));
}
async function lateFrames(dir,nonces=new Set()){
 for(const {file,stages} of plans()){
  const r=await read(path.join(dir,file));
  const raw=strict.verifyReport(r,stages.map(([label,t])=>strict.entry(label,t,strict.lateFields(label,true))),nonces);
  for(const [i,[,,verify]] of stages.entries())verify(raw[i]);
 }
 return nonces;
}
function expectedFullShape(){
 return JSON.parse(execFileSync('python3',['-B',path.join(__dirname,'full_archive.py'),local('dist/assets/c-foundry-browser.tar.gz'),'--expected-shape'],{encoding:'utf8',maxBuffer:2**20}));
}
function verifyFullState(lines,expectedState=null){
 const matches=lines.filter(x=>x.startsWith('CONTINUITY_FULL '));a.equal(matches.length,1);
 a.match(matches[0],/^CONTINUITY_FULL [a-f0-9]{64} \d+ \d+$/);
 const [,state,files,dirs]=matches[0].split(' '),result={state,files:Number(files),dirs:Number(dirs)};
 const expected=expectedFullShape();a.equal(result.files,expected.files);a.equal(result.dirs,expected.dirs);
 if(expectedState!==null)a.equal(result.state,expectedState);
 return result;
}
function verifyContinuityMarker(label,lines,marker){
 if(label==='continuity_before_export'||label==='continuity_after_restore')verifyFullState(lines,marker.split(' ')[1]);
 a.equal(lines.filter(x=>x===marker).length,1);
}
function continuityControls(m){
 const {files,dirs}=expectedFullShape(),full='CONTINUITY_FULL '+m.fullState+' '+files+' '+dirs;
 return [
  ['continuity_initial',180000,'CONTINUITY_SOURCE '+range.archiveManifest(0).state],
  ['continuity_before_export',180000,full],
  ['continuity_fresh_pristine',180000,'PILOT_STATE '+range.archiveManifest(-1).state],
  ['continuity_uploaded_archive',90000,m.archive+'  /root/c-foundry-work.tar.gz'],
  ['continuity_after_restore',180000,full]
 ];
}
const learnerControls=m=>continuityControls(m).slice(0,2),restoreControls=m=>continuityControls(m).slice(2);
// The 17 restored contracts are split into contiguous shards by measured time.
// Each shard restores the same exported whole-work archive in its own fresh
// offline guest, re-checks all sixteen restored sources, and runs its contracts
// with its own fresh private object scope.
const restoredShards=Object.freeze([
 {name:'restored1',projects:['tinydb','tinydb-query','tinydb-persistence','tinydb-pager','tinydb-index','tinydb-planner','tinydb-recovery','tinydb-app','tinydb-column','tinydb-analytics']},
 {name:'restored2',projects:['tinydb-operators','tinydb-transaction','tinydb-coordinator','tinydb-versions']},
 {name:'restored3',projects:['tinydb-journal','tinydb-journal-owner','tinydb-service']}
]);
function verifyShards(){
 a.deepEqual(restoredShards.flatMap(x=>x.projects),range.lanePlans.flatMap(range.projects),'Restored shards must cover every contract exactly once, in order');
 a.deepEqual(restoredShards.flatMap(x=>x.projects),original().expectedRecords(modules(),'restored').map(r=>r.project));
}
function shard(name){verifyShards();const s=restoredShards.find(x=>x.name===name);a.ok(s,'Unknown restored shard '+name);return s;}
async function controlsRaw(out,controls,nonces){
 for(const [label,t,marker] of controls){
  const d=await read(path.join(out,label+'.json'));
  const [lines]=strict.verifyReport(d,[strict.entry(label,t,{phase:'continuity'})],nonces);
  verifyContinuityMarker(label,lines,marker);
  if(label==='continuity_uploaded_archive')a.equal(lines.filter(x=>x==='/root/c-foundry-work.tar.gz: OK').length,1);
 }
}
async function continuityRaw(out,m,nonces=new Set()){
 // One global BARE nonce set across the actual current continuity guest
 // bootstrap, every late frame and both learner-guest controls.
 const before=nonces.size;
 strict.verifyBootstrap(await read(path.join(out,'guest-input-libraries.json')),nonces);
 await lateFrames(out,nonces);
 await controlsRaw(out,learnerControls(m),nonces);
 a.equal(nonces.size-before,23,'Wrong exact current continuity raw frame inventory');
 return 23;
}
async function restoredRaw(out,m,s,nonces=new Set()){
 // The same global set also spans each separate fresh restored shard guest.
 const before=nonces.size,want=20+s.projects.length;
 strict.verifyBootstrap(await read(path.join(out,'guest-input-libraries.json')),nonces);
 await controlsRaw(out,restoreControls(m),nonces);
 strict.verifyRestoredFrames(await read(path.join(out,'restored-frames.json')),nonces,s.projects);
 strict.verifyRestoredProfile(await strict.readRestoredProfile(path.join(out,'restored-profile.json')),s.projects);
 a.equal(nonces.size-before,want,'Wrong exact current restored shard raw frame inventory '+s.name);
 return want;
}
async function beginRestored(argv){
 const [out,name,run,...extra]=argv;a.equal(extra.length,0);a.ok(path.isAbsolute(out));a.match(run,/^[a-f0-9]{32}$/);
 const s=shard(name);a.equal(path.basename(out),s.name);
 const {commit,site}=range.siteIdentity();a.equal(run,JSON.parse(process.env.LEARNER_IDENTITY_JSON).nonce);
 // The actual current continuity proof was already verified by the host before this guest starts.
 const source=path.join(path.dirname(out),'continuity'),r=await read(path.join(source,'receipt.json'));
 for(const [k,v] of Object.entries({commit,site,run}))a.equal(r[k],v,'Wrong continuity identity '+k);
 a.equal(r.scope,'continuity-whole-work');
 const backup=path.join(source,'c-work.tar.gz');a.deepEqual(manifest(backup),r.archive,'Continuity archive differs from its receipt');
 await fs.mkdir(out);
 return {out,identity:{commit,site,run},frames:[],shard:s,archive:r.archive,backup,
  expected:{state:r.archive.fullState,files:r.archive.sourceFiles+r.archive.generatedFiles,dirs:r.archive.directoryCount}};
}
async function begin(argv){
 const [out,run,...extra]=argv;a.equal(extra.length,0);a.ok(path.isAbsolute(out));a.match(run,/^[a-f0-9]{32}$/);
 const {commit,site}=range.siteIdentity();a.equal(run,JSON.parse(process.env.LEARNER_IDENTITY_JSON).nonce);
 await fs.mkdir(out);
 return {out,identity:{commit,site,run},frames:[]};
}
async function stage(input,send,frame,label,body,verify,timeout=180000){
 const r={stages:[],lastCompleted:null};
 const file=path.join(input.out,label+'.json');
 await evidence().runTinydbStage(send,frame,r,label,body,timeout,{phase:'continuity'},file,verify);
 input.frames.push(label);
 return r.stages[0].capture.lines;
}
async function initial(input,send,frame){
 const digest=range.archiveManifest(0).state;
 await stage(input,send,frame,'continuity_initial','test -x .build/native/counter && test -x .build/clang-bridge/counter && test ! -e .build/projects && test -z "${FOUNDRY_RESTORED_OBJECT_DIR:-}" && python3 -B -c '+quote(initialPython),lines=>a.deepEqual(lines.filter(x=>x.startsWith('CONTINUITY_SOURCE ')),['CONTINUITY_SOURCE '+digest]));
}
function watchDownloads(input,page){
 const dir=path.join(input.out,'module-downloads');fss.mkdirSync(dir);
 const names=modules().map(x=>x[1]),seen=new Set(),pending=[];
 const listener=d=>pending.push((async()=>{const name=d.suggestedFilename();a.ok(names.includes(name)&&!seen.has(name));seen.add(name);await d.saveAs(path.join(dir,name));return name;})().then(name=>({name}),error=>({error})));
 page.on('download',listener);
 return {async finish(){
  page.off('download',listener);const x=await Promise.all(pending);for(const r of x)if(r.error)throw r.error;
  a.deepEqual(x.map(r=>r.name),names);input.downloads=await range.verifyDownloads(input.out,{start:0,end:16});
 }};
}
async function early(input,text){earlyEvidence(text);await fs.writeFile(path.join(input.out,'continuity-early.txt'),text,{flag:'wx'});}
async function learnerProfile(input,page,send,file,learnerMs){
 const event=page.waitForEvent('download',{timeout:90000});await send('export_file '+file);const d=await event;a.equal(d.suggestedFilename(),path.basename(file));
 const raw=await fs.readFile(await d.path(),'utf8');const report=verifyProfile(raw);
 await fs.writeFile(path.join(input.out,'continuity-profile.jsonl'),raw,{flag:'wx'});
 for(const {file} of plans())await fs.copyFile(local('test-results/'+file),path.join(input.out,file),fss.constants.COPYFILE_EXCL);
 await lateFrames(input.out);input.profile={rawSha:sha(raw),totals:report.totals,learnerMs};
}
async function fullState(input,send,frame,label,expected=null){
 let result;
 await stage(input,send,frame,label,'python3 -B -c '+quote(fullPython),lines=>{
  result=verifyFullState(lines);
  if(expected)a.deepEqual(result,expected,'Actual restored whole-work bytes/metadata differ from actual exported guest state');
 });
 return result;
}
function verifyArchiveAgainstSnapshot(m,before){a.deepEqual(before,{state:m.fullState,files:m.sourceFiles+m.generatedFiles,dirs:m.directoryCount});}
async function exported(input,backup,before){
 const m=manifest(backup);verifyArchiveAgainstSnapshot(m,before);
 const file=path.join(input.out,'c-work.tar.gz');await fs.copyFile(backup,file,fss.constants.COPYFILE_EXCL);
 a.deepEqual(manifest(file),m);input.archive=m;
}
async function pristine(input,send,frame){
 const digest=range.archiveManifest(-1).state;
 await stage(input,send,frame,'continuity_fresh_pristine','python3 -B -c '+quote(range.statePython),lines=>a.deepEqual(lines.filter(x=>x.startsWith('PILOT_STATE ')),['PILOT_STATE '+digest]));
}
async function uploaded(input,send,frame){
 const m=input.archive;
 await stage(input,send,frame,'continuity_uploaded_archive',"printf '%s  %s\\n' '"+m.archive+"' '/root/c-foundry-work.tar.gz' | sha256sum -c - && sha256sum /root/c-foundry-work.tar.gz",lines=>{
  a.equal(lines.filter(x=>x==='/root/c-foundry-work.tar.gz: OK').length,1);
  a.equal(lines.filter(x=>x===m.archive+'  /root/c-foundry-work.tar.gz').length,1);
 },90000);
}
async function finish(input,started,archiveStarted,bootstrap,blocked,failed,errors){
 a.deepEqual(blocked,[]);a.deepEqual(failed,[]);a.deepEqual(errors,[]);
 a.deepEqual(range.siteIdentity(),{commit:input.identity.commit,site:input.identity.site});
 await fs.copyFile(local('test-results/guest-input-libraries.json'),path.join(input.out,'guest-input-libraries.json'),fss.constants.COPYFILE_EXCL);
 range.bootstrapEvidence(await read(path.join(input.out,'guest-input-libraries.json')));
 const rawFrameNonces=await continuityRaw(input.out,input.archive);
 const completedAt=Date.now();
 const files={};for(const f of await fs.readdir(input.out))if(f!=='module-downloads')files[f]=sha(await fs.readFile(path.join(input.out,f)));
 await write(path.join(input.out,'receipt.json'),{...input.identity,scope:'continuity-whole-work',archive:input.archive,downloads:input.downloads,profile:input.profile,frames:input.frames,rawFrameNonces,bootstrap,startedAt:started,completedAt,wallMs:completedAt-started,archiveExportMs:completedAt-archiveStarted,files});
}
async function finishRestored(input,started,archiveStarted,bootstrap,offline,output,blocked,failed,errors,restoredTinydb){
 a.deepEqual(blocked,[]);a.deepEqual(failed,[]);a.deepEqual(errors,[]);
 a.deepEqual(range.siteIdentity(),{commit:input.identity.commit,site:input.identity.site});
 const s=input.shard;
 range.offlineProof(offline,output);range.restoredFrames(restoredTinydb,s.projects);
 const rp=await strict.readRestoredProfile(local('test-results/tinydb-project-profile-restored.json')),restored=strict.verifyRestoredProfile(rp,s.projects);
 await fs.copyFile(local('test-results/guest-input-libraries.json'),path.join(input.out,'guest-input-libraries.json'),fss.constants.COPYFILE_EXCL);
 range.bootstrapEvidence(await read(path.join(input.out,'guest-input-libraries.json')));
 await write(path.join(input.out,'restored-offline.json'),{offline,output,blocked,failed,errors});
 await write(path.join(input.out,'restored-frames.json'),restoredTinydb);await write(path.join(input.out,'restored-profile.json'),rp);
 const rawFrameNonces=await restoredRaw(input.out,input.archive,s);
 const completedAt=Date.now();
 const files={};for(const f of await fs.readdir(input.out))files[f]=sha(await fs.readFile(path.join(input.out,f)));
 await write(path.join(input.out,'receipt.json'),{...input.identity,scope:'continuity-restored-shard',shard:s.name,projects:s.projects,archive:input.archive,restored,frames:input.frames,rawFrameNonces,bootstrap,startedAt:started,completedAt,wallMs:completedAt-started,archiveRestoreMs:completedAt-archiveStarted,files});
}
async function verifyContinuity(out,identity,nonces=new Set()){
 const r=await read(path.join(out,'receipt.json'));for(const k of ['commit','site','run'])a.equal(r[k],identity[k]);
 a.equal(r.scope,'continuity-whole-work');
 a.deepEqual([r.bootstrap.name,r.bootstrap.status],['bootstrap','success']);
 a.equal(r.wallMs,r.completedAt-r.startedAt);
 for(const v of [r.wallMs,r.archiveExportMs,r.profile.learnerMs,r.bootstrap.elapsedMs])a.ok(Number.isFinite(v)&&v>=0);
 a.ok(r.wallMs>=r.archiveExportMs+r.profile.learnerMs+r.bootstrap.elapsedMs);
 const expectedFiles=['c-work.tar.gz','continuity-profile.jsonl','continuity-early.txt','guest-input-libraries.json',...plans().map(x=>x.file),...['continuity_initial','continuity_before_export'].map(x=>x+'.json')];
 a.deepEqual(Object.keys(r.files).sort(),expectedFiles.sort());
 a.deepEqual((await fs.readdir(out)).sort(),['receipt.json','module-downloads',...Object.keys(r.files)].sort());
 for(const [name,digest] of Object.entries(r.files))a.equal(digest,sha(await fs.readFile(path.join(out,name))));
 a.deepEqual(manifest(path.join(out,'c-work.tar.gz')),r.archive);
 a.deepEqual(r.downloads,await range.verifyDownloads(out,{start:0,end:16}));
 const raw=await fs.readFile(path.join(out,'continuity-profile.jsonl'),'utf8');a.equal(sha(raw),r.profile.rawSha);
 const profile=verifyProfile(raw);a.deepEqual(profile.totals,r.profile.totals);
 earlyEvidence(await fs.readFile(path.join(out,'continuity-early.txt'),'utf8'));await lateFrames(out);
 range.bootstrapEvidence(await read(path.join(out,'guest-input-libraries.json')));
 a.deepEqual(r.frames,learnerControls(r.archive).map(x=>x[0]));
 a.equal(r.rawFrameNonces,await continuityRaw(out,r.archive,nonces),'Wrong complete current continuity bare nonce count');
 return {receipt:r,records:profile.records};
}
async function verifyRestored(out,identity,name,continuityReceipt,nonces=new Set()){
 const s=shard(name),r=await read(path.join(out,'receipt.json'));for(const k of ['commit','site','run'])a.equal(r[k],identity[k]);
 a.equal(r.scope,'continuity-restored-shard');a.equal(r.shard,s.name);a.deepEqual(r.projects,s.projects);
 a.deepEqual(r.archive,continuityReceipt.archive,'Restored shard did not restore the exact current continuity archive');
 a.deepEqual([r.bootstrap.name,r.bootstrap.status],['bootstrap','success']);
 a.equal(r.wallMs,r.completedAt-r.startedAt);
 for(const v of [r.wallMs,r.archiveRestoreMs,r.bootstrap.elapsedMs])a.ok(Number.isFinite(v)&&v>=0);
 a.ok(r.wallMs>=r.archiveRestoreMs+r.bootstrap.elapsedMs);
 a.ok(r.startedAt>=continuityReceipt.completedAt,'Restored shard started before the continuity export completed');
 const expectedFiles=['guest-input-libraries.json','restored-offline.json','restored-frames.json','restored-profile.json',...restoreControls(r.archive).map(x=>x[0]+'.json')];
 a.deepEqual(Object.keys(r.files).sort(),expectedFiles.sort());
 a.deepEqual((await fs.readdir(out)).sort(),['receipt.json',...expectedFiles].sort());
 for(const [file,digest] of Object.entries(r.files))a.equal(digest,sha(await fs.readFile(path.join(out,file))));
 range.bootstrapEvidence(await read(path.join(out,'guest-input-libraries.json')));
 const o=await read(path.join(out,'restored-offline.json'));a.deepEqual(o.blocked,[]);a.deepEqual(o.failed,[]);a.deepEqual(o.errors,[]);range.offlineProof(o.offline,o.output);
 a.deepEqual(strict.verifyRestoredProfile(await strict.readRestoredProfile(path.join(out,'restored-profile.json')),s.projects),r.restored);
 a.deepEqual(r.frames,restoreControls(r.archive).map(x=>x[0]));
 a.equal(r.rawFrameNonces,await restoredRaw(out,r.archive,s,nonces),'Wrong complete current restored shard bare nonce count');
 return r.restored;
}

module.exports={restoredShards,verifyShards,shard,beginRestored,finishRestored,verifyRestored,restoredRaw,learnerControls,restoreControls,begin,initial,watchDownloads,early,learnerProfile,fullState,exported,pristine,uploaded,finish,verifyContinuity,verifyProfile,bindProfiles,selectedRecords,earlyEvidence,plans,lateFrames,fullPython,initialPython,manifest,verifyArchiveAgainstSnapshot,continuityRaw,continuityControls,expectedFullShape,verifyFullState,verifyContinuityMarker};
