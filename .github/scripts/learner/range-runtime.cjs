'use strict';
const profileSchema=require('./profile-schema.cjs');
const assert=require('node:assert/strict'), fs=require('node:fs/promises'), fss=require('node:fs'), path=require('node:path');
const {execFileSync}=require('node:child_process'),{createHash,randomBytes}=require('node:crypto');
const C=process.cwd(), local=p=>path.join(C,p), sha=b=>createHash('sha256').update(b).digest('hex');
const modules=()=>require(local('tests/tinydb-guest-evidence.cjs')).restoredModules;
const original=()=>require(local('tests/guest-project-profile.cjs'));
const lanePlans=Object.freeze([
 {name:'part5',start:0,end:3},
 {name:'part6',start:3,end:8},
 {name:'part11a',start:8,end:11},
 {name:'part11b',start:11,end:13},
 {name:'part11c',start:13,end:15},
 {name:'part11d',start:15,end:16}
]);
function projects(p){
 const names=modules().slice(p.start,p.end).map(x=>x[0]);
 if(names.includes('tinydb-journal'))names.splice(names.indexOf('tinydb-journal')+1,0,'tinydb-journal-owner');
 return names;
}
function verifyPlan(){
 assert.equal(modules().length,16);
 assert.equal(lanePlans[0].start,0);
 for(let i=1;i<lanePlans.length;i++)assert.equal(lanePlans[i].start,lanePlans[i-1].end);
 assert.equal(lanePlans.at(-1).end,16);
 const expected=original().expectedRecords(modules(),'learner');
 assert.deepEqual(lanePlans.flatMap(projects),[...new Set(expected.map(x=>x.project))]);
 assert.equal(expected.length,60);
 assert.equal(expected.reduce((n,r)=>n+r.inputs.length,0),605);
}
function archiveManifest(prefix,archive){
 const args=[path.join(__dirname,'archive.py'),local('dist/assets/c-foundry-browser.tar.gz'),String(prefix)];
 if(archive)args.push(archive);
 return JSON.parse(execFileSync('python3',args,{maxBuffer:2**20,encoding:'utf8'}));
}
function siteIdentity(){
 const identity=JSON.parse(process.env.LEARNER_IDENTITY_JSON);
 const commit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
 const tree=execFileSync('git',['rev-parse','HEAD^{tree}'],{encoding:'utf8'}).trim();
 assert.equal(commit,process.env.GITHUB_SHA);assert.equal(commit,identity.commit);assert.equal(tree,identity.tree);
 assert.equal(execFileSync('git',['status','--porcelain','--untracked-files=no'],{encoding:'utf8'}).trim(),'','Tracked checkout changed');
 const site=execFileSync('python3',['.github/scripts/pages_ci.py','fingerprint'],{encoding:'utf8'}).trim().replace(/^site=/,'');
 assert.match(site,/^[a-f0-9]{64}$/);assert.equal(site,identity.site);
 const bundle=sha(fss.readFileSync(local('dist/assets/c-foundry-browser.tar.gz')));
 assert.equal(bundle,identity.bundle_sha256);
 assert.equal(sha(fss.readFileSync(local('.build/site/assets/c-foundry-browser.tar.gz'))),bundle);
 archiveManifest(0);return {commit,site};
}
function verifyRun(run){assert.match(run,/^[a-f0-9]{32}$/);}
function identityCheck(x,identity){
 for(const k of ['commit','site','run'])assert.equal(x[k],identity[k],'Mismatched identity '+k);
}
function boundArchive(dir,prefix,receipt){
 const file=path.join(dir,'prefix-'+prefix+'.tar.gz');
 assert.equal(receipt.prefix,prefix);
 const m=archiveManifest(prefix,file);
 assert.equal(receipt.state,m.state,'Wrong predecessor state');
 assert.equal(receipt.archive,m.archive,'Wrong predecessor archive bytes');
 return m;
}
function editCommand(index){
 const [,file,edit]=modules()[index],ref=file==='column.c'?'column-portable.c':file;
 return "cp native/projects/tinydb/.reference/"+ref+" native/projects/tinydb/"+file+" && printf '\\n/* "+edit+" */\\n' >> native/projects/tinydb/"+file;
}
const JSONread=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const JSONwrite=async(f,obj)=>fs.writeFile(f,JSON.stringify(obj,null,2)+'\n',{flag:'wx'});
const statePython="import pathlib,hashlib; p=pathlib.Path('.'); h=hashlib.sha256(); files=sorted(p.rglob('*'),key=lambda x:x.as_posix()); assert all(not x.is_symlink() and (x.is_dir() or x.is_file()) for x in files); [(h.update(x.as_posix().encode()+b'\\n'+hashlib.sha256(x.read_bytes()).hexdigest().encode()+b'\\n')) for x in files if x.is_file()]; print('PILOT_STATE '+h.hexdigest())";
const quote=s=>"'"+s.replace(/'/g,"'\\''")+"'";
function verifyLaneProfile(raw,p){
 profileSchema.verifyRaw(raw,'learner');
 const {verifyProfile}=require(local('tests/local-learner-range-profile.generated.cjs'));
 const report=verifyProfile(raw,modules(),'learner',{projects:projects(p)});
 const expected=original().expectedRecords(modules(),'learner').filter(r=>projects(p).includes(r.project));
 const manifests=new Map();
 for(const [i,r] of report.records.entries()){
  const want=expected[i],idx=modules().findIndex(x=>x[0]===want.project);
  const prefix=idx<0?15:idx+(want.pass?1:0);
  if(!manifests.has(prefix))manifests.set(prefix,archiveManifest(prefix).files);
  const files=manifests.get(prefix);
  for(const [k,v] of Object.entries({...r.input_sha256,...r.project_header_sha256}))assert.equal(v,files[k],'Wrong learner input: '+k);
  assert.deepEqual(Object.keys(r.project_header_sha256).sort(),Object.keys(files).filter(k=>k.startsWith('native/projects/tinydb/')&&k.endsWith('.h')).sort());
 }
 return report;
}
function validateFrame(s,label,timeout){
 const capture=require(local('tests/cache-geometry-guest-evidence.cjs')).captureStage;
 assert.equal(s.label,label);assert.equal(s.timeout,timeout);assert.equal(s.exitCode,0);assert.equal(s.failure,undefined);
 assert.match(s.begin,new RegExp('^__FOUNDRY_TINYDB_'+label+'_[a-f0-9]{32}:BEGIN$'));
 assert.equal(s.end,s.begin.replace(/:BEGIN$/,':EXIT:'));
 assert.ok(Number.isFinite(s.elapsedMs)&&s.elapsedMs>=0&&s.elapsedMs<=timeout+60000);
 const observed=capture({begin:s.begin,end:s.end,limit:65536,transcript:s.capture.raw});
 assert.deepEqual(s.capture,observed);
 assert.equal(observed.exitCode,0);
 return observed.lines;
}
const EXTENDED_LEARNER_FRAMES=new Set(['checkpoint7_edited','checkpoint11_edited_clang','checkpoint13_starter_clang','checkpoint13_edited_clang','checkpoint14_starter_clang','checkpoint14_edited_clang','checkpoint15_starter_clang','checkpoint15_edited_clang','journal_owner_edited_clang','checkpoint16_starter_gcc','checkpoint16_edited_gcc']);
const EXTENDED_SERVICE_CLANG_FRAMES=new Set(['checkpoint16_starter_clang','checkpoint16_edited_clang']);
function currentTimeout(label,originalTimeout){
 const digest=sha(fss.readFileSync(local('tests/tinydb-guest-evidence.cjs')));
 assert.equal(digest,'d67491dee3ae20c499162d0564138c24f9f39fb1a8fd8213546a26ec837feba2');
 return EXTENDED_SERVICE_CLANG_FRAMES.has(label)?480000:EXTENDED_LEARNER_FRAMES.has(label)?360000:originalTimeout;
}
function laterFramePlans(p){
 const e=require(local('tests/tinydb-guest-evidence.cjs'));
 const names=['','Recovery','App','Column','Analytics','Operators','Transaction','Coordinator','Versions','Journal','Service'];
 const out=[];
 for(let n=Math.max(7,p.start+1);n<=p.end;n++){
  const label='checkpoint'+n;
  const name=names[n-6];
  const starter=n===7?lines=>assert.ok(lines.some(x=>x.includes('db_recover(&table, path, bytes, n, &result) == expected'))):e['assert'+name+'Starter'];
  const edited=n===7?e.assertRecoveryEdited:e['assert'+name+'Journey'];
  assert.equal(typeof starter,'function');assert.equal(typeof edited,'function');
  const stages=n===7?[
   ['checkpoint7_gcc',240000,starter],['checkpoint7_clang',240000,starter],['checkpoint7_edited',240000,edited]
  ]:[
   [label+'_starter_gcc',240000,starter],[label+'_starter_clang',240000,starter],
   [label+'_edit_source',30000,()=>{}],[label+'_edited_gcc',240000,edited],[label+'_edited_clang',240000,edited]
  ];
  out.push({file:'tinydb-'+label+'-framed-guest.json',stages});
  // The same-guest journal owner journey runs right after checkpoint 15.
  if(n===15)out.push({file:'tinydb-journal-owner-framed-guest.json',stages:[
    ['journal_owner_edited_gcc',240000,e.assertJournalOwnerJourney],
    ['journal_owner_edited_clang',240000,e.assertJournalOwnerJourney]
  ]});
 }
 return out.map(x=>({...x,stages:x.stages.map(([label,timeout,verify])=>[label,currentTimeout(label,timeout),verify])}));
}
async function verifyLaterFrames(dir,p,nonces=null){
 for(const {file,stages} of laterFramePlans(p)){
  const report=await JSONread(path.join(dir,file));
  assert.equal(report.stages.length,stages.length);
  for(const [i,[label,timeout,verify]] of stages.entries()){
   const stage=report.stages[i];
   verify(validateFrame(stage,label,timeout));
   if(nonces){assert.ok(!nonces.has(stage.begin),'Duplicate actual later-stage frame');nonces.add(stage.begin);}
  }
  assert.equal(report.lastCompleted.label,stages.at(-1)[0]);
 }
}
function verifyEarlyTranscript(text,p){
 const labels=['TINYDB','QUERY','PERSISTENCE','PAGER','INDEX','PLANNER'];
 const failures=['db_insert(&db, 4, input, 0) == DB_OK','db_parse("INSERT INTO people VALUES','db_save(&source, "saved.tdb") == FILE_OK','db_pack_pages(&source, &pager) == PAGER_OK','db_index_build(&snapshot, &index) == DB_OK','db_plan_create(&index, 1, 1, DB_PLAN_AUTO, &plan) == DB_OK'];
 const lines=text.split('\n').map(x=>x.replace(/\r$/,''));
 for(let i=p.start;i<Math.min(p.end,6);i++){
  for(const cc of ['gcc','clang'])assert.ok(lines.includes('__'+labels[i]+'_'+cc+'_PASSED__'),'Missing complete actual starter marker');
  assert.ok(lines.filter(x=>x.startsWith('FAIL ')&&x.includes(failures[i])).length>=2,'Missing actual intended starter failures');
  assert.ok(lines.includes('__'+labels[i]+'_EDIT_PASSED__'),'Missing complete actual edit marker');
 }
 if(p.start<=2&&p.end>2){
  assert.ok(lines.includes('__PERSISTENCE_BYTES__'));
  assert.match(text,/54 44 42 33 01 01 00 00 01 02 0a 03 4c 69 6e/);
 }
}
function checkLineage(p,predecessor,previousState,archive){
 if(!p.start){assert.equal(predecessor,null);return;}
 assert.ok(archive,'Missing prepared predecessor archive');
 assert.deepEqual(predecessor,{prefix:p.start,state:previousState,archive:archive.archive});
 assert.equal(previousState,archive.state,'Prepared predecessor does not match preceding actual lane terminal');
}
function bootstrapEvidence(report){
 assert.equal(report.stages.length,1);const s=report.stages[0];
 const lines=validateFrame(s,'input_libraries',90000);
 assert.deepEqual(lines.filter(x=>x.startsWith('libffi ')||x.startsWith('libexpat ')),['libffi callback 42','libexpat item 42']);
 assert.equal(s.phase,'bootstrap');
 assert.match(s.transcriptTail,/C self-hosted source!/);assert.match(s.transcriptTail,/clang/);assert.match(s.transcriptTail,/Breakpoint 1/);
 assert.ok(s.transcriptTail.split('\n').map(x=>x.replace(/\r$/,'')).includes('__REAL_GUEST_CHECK_EXIT:0'));
}
async function verifyPilotStageFiles(dir,r,p,nonces){
 assert.deepEqual([r.bootstrap.name,r.bootstrap.status],['bootstrap','success']);
 assert.ok(Number.isFinite(r.bootstrap.elapsedMs)&&r.bootstrap.elapsedMs>=0);
 assert.ok(Number.isFinite(r.wallMs)&&r.wallMs>=r.bootstrap.elapsedMs);
 assert.ok(Number.isInteger(r.startedAt)&&Number.isInteger(r.completedAt)&&r.completedAt>=r.startedAt);
 assert.equal(r.wallMs,r.completedAt-r.startedAt);
 const boot=await fs.readFile(path.join(dir,'guest-input-libraries.json'));
 assert.equal(sha(boot),r.bootstrapSha);
 const bootReport=JSON.parse(boot);bootstrapEvidence(bootReport);
 assert.ok(!nonces.has(bootReport.stages[0].begin),'Duplicate bootstrap frame');nonces.add(bootReport.stages[0].begin);
 assert.match(r.guestNonce,/^[a-f0-9]{32}$/);
 const want=[['clean_bootstrap',90000],['initial_starter',180000,archiveManifest(0).state]];
 if(p===null){
  for(let i=1;i<=15;i++){want.push(['edit_'+i,90000]);if([3,8,11,13,15].includes(i))want.push(['state_export_'+i,180000,archiveManifest(i).state]);}
 }else{
  if(p.start)want.push(['uploaded_archive',90000],['actual_restored_predecessor',180000,archiveManifest(p.start).state]);
  want.push(['clean_after_actual_contracts',90000],['state_export_'+p.end,180000,archiveManifest(p.end).state]);
 }
 assert.deepEqual(r.stages.map(x=>x.name),want.map(x=>x[0]));
 for(const [i,[name,timeout,state]] of want.entries()){
  const report=await JSONread(path.join(dir,name+'.json'));
  assert.equal(report.stages.length,1);
  const stage=report.stages[0],lines=validateFrame(stage,'pilot_'+name,timeout);
  assert.equal(stage.phase,'pilot');
  assert.equal(report.lastCompleted.label,stage.label);assert.equal(report.lastCompleted.exitCode,0);
  assert.deepEqual(r.stages[i],{name,exit:0,elapsedMs:stage.elapsedMs});
  assert.ok(!nonces.has(stage.begin),'Duplicate framed result');nonces.add(stage.begin);
  if(state)assert.deepEqual(lines.filter(x=>x.startsWith('PILOT_STATE ')),['PILOT_STATE '+state]);
  if(name==='uploaded_archive')assert.deepEqual(lines.filter(x=>x.endsWith(': OK')),['/root/c-foundry-work.tar.gz: OK']);
 }
}
async function verifyDownloads(dir,p){
 const expected=modules().slice(p.start,p.end).map(x=>x[1]),files=archiveManifest(p.end).files;
 const d=path.join(dir,'module-downloads');
 assert.deepEqual((await fs.readdir(d)).sort(),[...expected].sort(),'Missing, duplicate or unexpected actual separate source download');
 const digests=[];
 for(const name of expected){
  const file=path.join(d,name),st=await fs.lstat(file);
  assert.ok(st.isFile()&&!st.isSymbolicLink());
  const digest=sha(await fs.readFile(file));
  assert.equal(digest,files['native/projects/tinydb/'+name],'Wrong actual separate learner download '+name);
  digests.push({name,sha256:digest,bytes:st.size});
 }
 return digests;
}
async function run({page,frame,send,blocks,bootstrap,blocked,failed,errors,started,preflightIdentity}){
 verifyPlan();
 const argv=process.argv.slice(2),mode=argv.shift();
 assert.ok(['prepare','lane'].includes(mode),'Expected prepare or lane');
 const lane=mode==='lane'?argv.shift():null;
 const p=mode==='lane'?lanePlans.find(x=>x.name===lane):null;
 assert.ok(mode!=='lane'||p,'Unknown lane');
 const [out,nonce,...extra]=argv;assert.equal(nonce,JSON.parse(process.env.LEARNER_IDENTITY_JSON).nonce);
 assert.equal(extra.length,0);assert.ok(out&&path.isAbsolute(out));
 verifyRun(nonce);
 const identity={...siteIdentity(),run:nonce};
 assert.deepEqual(preflightIdentity,{commit:identity.commit,site:identity.site});
 const dir=path.join(out,mode==='prepare'?'prepare':p.name);
 await fs.mkdir(out,{recursive:true});
 await fs.mkdir(dir); // no previous-pass files accepted/replaced
 assert.ok(Number.isInteger(started)&&started<=Date.now()); const stages=[];
 const evidence=require(local('tests/tinydb-guest-evidence.cjs'));
 const check=async(name,body,match=()=>{},timeout=90000)=>{
  const report={stages:[],lastCompleted:null};
  const ret=await evidence.runTinydbStage(send,frame,report,'pilot_'+name,body,timeout,{phase:'pilot'},path.join(dir,name+'.json'),match);
  stages.push({name,exit:ret.exitCode,elapsedMs:report.stages[0].elapsedMs});
  return ret;
 };
 // Clean generated output only in this disposable test guest; never in
 // a real learner workspace. Disable even the optional object reuse path.
 const reset=async name=>check(name,'rm -rf .build tools/__pycache__ && test ! -e .build && test ! -e tools/__pycache__ && test -z "${FOUNDRY_RESTORED_OBJECT_DIR:-}"');
 const guestState=async(prefix,label)=>{
  const m=archiveManifest(prefix);

  await check(label,'python3 -B -c '+quote(statePython),lines=>assert.deepEqual(lines.filter(x=>x.startsWith('PILOT_STATE ')),['PILOT_STATE '+m.state]),180000);
  return m.state;
 };
 async function exportPrefix(prefix){
  const before=Date.now(),state=await guestState(prefix,'state_export_'+prefix);
  const event=page.waitForEvent('download',{timeout:90000});
  await page.locator('[data-linux-copy="linux-save"]').click();
  const download=await event;assert.equal(download.suggestedFilename(),'c-foundry-work.tar.gz');
  const file=path.join(dir,'prefix-'+prefix+'.tar.gz');
  await download.saveAs(file);
  const m=archiveManifest(prefix,file);
  assert.equal(m.state,state);
  return {prefix,state,archive:m.archive,elapsedMs:Date.now()-before};
 }
 function requireBrowserClean(){assert.deepEqual(blocked,[]);assert.deepEqual(failed,[]);assert.deepEqual(errors,[]);}
 async function complete(data){
  requireBrowserClean();
  assert.deepEqual(siteIdentity(),{commit:identity.commit,site:identity.site});
  await fs.copyFile(local('test-results/guest-input-libraries.json'),path.join(dir,'guest-input-libraries.json'),fss.constants.COPYFILE_EXCL);
  const boot=await fs.readFile(path.join(dir,'guest-input-libraries.json'));bootstrapEvidence(JSON.parse(boot));
  const completedAt=Date.now();
  return JSONwrite(path.join(dir,'receipt.json'),{...identity,...data,bootstrap,bootstrapSha:sha(boot),stages,startedAt:started,completedAt,wallMs:completedAt-started,guestNonce:randomBytes(16).toString('hex')});
 }
 await reset('clean_bootstrap');
 await guestState(0,'initial_starter');
 if(mode==='prepare'){
  const archives=[];
  for(let i=0;i<lanePlans.at(-1).start;i++){
   await check('edit_'+(i+1),editCommand(i));
   if(lanePlans.slice(1).some(x=>x.start===i+1))archives.push(await exportPrefix(i+1));
  }
  assert.deepEqual(archives.map(x=>x.prefix),[3,8,11,13,15]);
  await complete({role:'prepare',archives});
  return;
 }
 let predecessor=null, restoreMs=0, prepCompletedAt=null, restoreStartedAt=null;
 if(p.start){
  const before=Date.now(), prep=path.join(out,'prepare');restoreStartedAt=before;
  const receipt=await JSONread(path.join(prep,'receipt.json'));
  identityCheck(receipt,identity);assert.equal(receipt.role,'prepare');
  prepCompletedAt=receipt.completedAt;
  assert.ok(Number.isInteger(prepCompletedAt)&&prepCompletedAt<=restoreStartedAt,'Predecessor export did not complete before actual restore');
  assert.deepEqual(receipt.archives.map(x=>x.prefix),[3,8,11,13,15]);
  const m=boundArchive(prep,p.start,receipt.archives.find(x=>x.prefix===p.start));
  const bytes=await fs.readFile(path.join(prep,'prefix-'+p.start+'.tar.gz'));
  assert.ok(bytes.length>100&&bytes.length<=32*1024*1024);
  const expected='File uploaded to /root.';
  await page.locator('.linux-backup details > summary').click();
  await frame.evaluate(()=>{
    window.__uploadStates=[];
    window.__uploadObserver=new MutationObserver(records=>{for(const record of records)for(const node of record.addedNodes)window.__uploadStates.push(node.textContent);});
    window.__uploadObserver.observe(document.querySelector('#status'),{childList:true});
  });
  await frame.locator('#upload').setInputFiles({name:'c-foundry-work.tar.gz',mimeType:'application/gzip',buffer:bytes});
  await frame.waitForFunction(expected=>{
    const input=document.querySelector('#upload');
    return !input.disabled&&input.files.length===0&&document.querySelector('#status').textContent===expected;
  },expected,{timeout:90000});
  const states=await frame.evaluate(()=>{window.__uploadObserver.disconnect();return window.__uploadStates;});
  assert.ok(states.includes('Uploading files to Linux…')&&states.includes(expected),'Fresh actual upload required');
  await check('uploaded_archive',"printf '%s  %s\\n' '"+m.archive+"' '/root/c-foundry-work.tar.gz' | sha256sum -c -",lines=>assert.deepEqual(lines.filter(x=>x.endsWith(': OK')),['/root/c-foundry-work.tar.gz: OK']));
  page.once('dialog',d=>d.accept());
  await page.locator('[data-linux-copy="linux-restore"]').click();
  // The next framed command is queued through the same terminal input after
  // the actual UI restore command. Its full filesystem digest cannot pass
  // on the earlier pristine starter nor stale/missing/corrupt restoration.
  const state=await guestState(p.start,'actual_restored_predecessor');
  assert.equal(state,m.state);
  predecessor={prefix:p.start,state,archive:m.archive};
  restoreMs=Date.now()-before;
 }
 const profile=await original().startProjectProfile(send,frame);
 const learnerStarted=Date.now();
 const moduleDir=path.join(dir,'module-downloads');await fs.mkdir(moduleDir);
 const expectedDownloads=modules().slice(p.start,p.end).map(x=>x[1]),pending=[],seenDownloads=new Set();
 const captureDownload=d=>{
  pending.push((async()=>{
   const name=d.suggestedFilename();
   assert.ok(expectedDownloads.includes(name)&&!seenDownloads.has(name),'Unexpected/duplicate source download '+name);seenDownloads.add(name);
   await d.saveAs(path.join(moduleDir,name));
   return name;
  })().then(name=>({name}),error=>({error})));
 };
 page.on('download',captureDownload);
 try{await blocks[lanePlans.indexOf(p)]();}finally{page.off('download',captureDownload);}
 const observed=await Promise.all(pending);
 for(const x of observed)if(x.error)throw x.error;
 assert.deepEqual(observed.map(x=>x.name),expectedDownloads,'Wrong actual source download sequence');
 const downloads=await verifyDownloads(dir,p);
 const learnerMs=Date.now()-learnerStarted;
 for(const {file} of laterFramePlans(p))await fs.copyFile(local('test-results/'+file),path.join(dir,file),fss.constants.COPYFILE_EXCL);
 await verifyLaterFrames(dir,p);
 if(p.start<6){
  const transcript=await frame.evaluate(()=>foundryLinux.getTranscript());
  verifyEarlyTranscript(transcript,p);
  await fs.writeFile(path.join(dir,'learner-transcript.txt'),transcript,{flag:'wx'});
 }
 const event=page.waitForEvent('download',{timeout:90000});
 await send('export_file '+profile);
 const download=await event;assert.equal(download.suggestedFilename(),path.basename(profile));
 const raw=await fs.readFile(await download.path(),'utf8');
 const report=verifyLaneProfile(raw,p);
 await fs.writeFile(path.join(dir,'actual-profile.jsonl'),raw,{flag:'wx'});
 await reset('clean_after_actual_contracts');
 const terminal=await exportPrefix(p.end);
 await complete({role:'lane',lane:p.name,predecessor,terminal,projects:projects(p),downloads,rawSha:sha(raw),restoreMs,prepCompletedAt,restoreStartedAt,learnerMs,totals:report.totals});
}
async function union(out,identity){
 verifyPlan();verifyRun(identity.run);
 assert.deepEqual((await fs.readdir(out)).sort(),['prepare',...lanePlans.map(x=>x.name)].sort(),'Missing/duplicate/unexpected lane directory');
 const prepDir=path.join(out,'prepare'),prep=await JSONread(path.join(prepDir,'receipt.json'));
 identityCheck(prep,identity);assert.equal(prep.role,'prepare');
 assert.deepEqual(prep.archives.map(x=>x.prefix),[3,8,11,13,15]);
 const archives=new Map(prep.archives.map(x=>[x.prefix,boundArchive(prepDir,x.prefix,x)]));
 const stageNonces=new Set();
 await verifyPilotStageFiles(prepDir,prep,null,stageNonces);
 const seen=new Set([prep.guestNonce]), raws=[],results=[];
 let lastState=archiveManifest(0).state,finalArchive=null;
 for(const p of lanePlans){
  const dir=path.join(out,p.name),r=await JSONread(path.join(dir,'receipt.json'));
  identityCheck(r,identity);assert.equal(r.role,'lane');assert.equal(r.lane,p.name);
  for(const key of ['wallMs','restoreMs','learnerMs'])assert.ok(Number.isFinite(r[key])&&r[key]>=0);
  assert.ok(r.wallMs>=r.bootstrap.elapsedMs+r.restoreMs+r.learnerMs);
  assert.equal(r.restoreMs===0,p.start===0);
  if(p.start){
   assert.equal(r.prepCompletedAt,prep.completedAt);
   assert.ok(Number.isInteger(r.restoreStartedAt)&&r.restoreStartedAt>=prep.completedAt&&r.restoreStartedAt>=r.startedAt&&r.restoreStartedAt+r.restoreMs<=r.completedAt);
  }else { assert.equal(r.prepCompletedAt,null);assert.equal(r.restoreStartedAt,null); }
  assert.match(r.guestNonce,/^[a-f0-9]{32}$/);assert.ok(!seen.has(r.guestNonce));seen.add(r.guestNonce);
  assert.deepEqual(r.projects,projects(p));
  assert.deepEqual(r.downloads,await verifyDownloads(dir,p));
  checkLineage(p,r.predecessor,lastState,archives.get(p.start));
  const terminal=boundArchive(dir,p.end,r.terminal);lastState=terminal.state;finalArchive=terminal.archive;
  const raw=await fs.readFile(path.join(dir,'actual-profile.jsonl'),'utf8');
  assert.equal(sha(raw),r.rawSha);
  const report=verifyLaneProfile(raw,p);assert.deepEqual(r.totals,report.totals);
  await verifyLaterFrames(dir,p,stageNonces);
  await verifyPilotStageFiles(dir,r,p,stageNonces);
  if(p.start<6)verifyEarlyTranscript(await fs.readFile(path.join(dir,'learner-transcript.txt'),'utf8'),p);
  raws.push(raw);results.push({lane:p.name,wallMs:r.wallMs,startedAt:r.startedAt,completedAt:r.completedAt,bootstrapMs:r.bootstrap.elapsedMs,restoreMs:r.restoreMs,learnerMs:r.learnerMs,exportMs:r.terminal.elapsedMs,totals:r.totals});
 }
 profileSchema.verifyRaw(raws.join(''),'learner');
 const full=original().verifyProfile(raws.join(''),modules(),'learner'); // unchanged serial verifier
 assert.equal(full.totals.linkedInvocations,60);assert.equal(full.totals.translationUnits,605);
 assert.equal(lastState,archiveManifest(16).state);
 const observedGuestWallMs=Math.max(prep.completedAt,...results.map(r=>r.completedAt))-Math.min(prep.startedAt,...results.map(r=>r.startedAt));
 return {...identity,scope:'learner-range-union',final:{prefix:16,state:lastState,archive:finalArchive},note:'Actual current learner range coverage; complete independent whole-work continuity and restored binding required. External setup and actual runner queue are separate.',prepareMs:prep.wallMs,prepareBootstrapMs:prep.bootstrap.elapsedMs,preparedArchiveExportMs:prep.archives.map(x=>[x.prefix,x.elapsedMs]),observedGuestWallMs,sumGuestRunnerMs:prep.wallMs+results.reduce((n,r)=>n+r.wallMs,0),results,totals:full.totals};
}
function restoredFrames(report,selected){
 const e=require(local('tests/tinydb-guest-evidence.cjs'));
 const late={ 'tinydb-app':e.assertAppJourney,'tinydb-column':e.assertColumnJourney,'tinydb-analytics':e.assertAnalyticsJourney,'tinydb-operators':e.assertOperatorsJourney,'tinydb-transaction':e.assertTransactionJourney,'tinydb-coordinator':e.assertCoordinatorJourney,'tinydb-versions':e.assertVersionsJourney,'tinydb-journal':e.assertJournalJourney,'tinydb-journal-owner':e.assertJournalOwnerJourney,'tinydb-service':e.assertServiceJourney };
 const want=modules().map(([project,file])=>['restored_edit_'+project,30000,lines=>assert.deepEqual(lines.filter(x=>x.endsWith(': OK')),['native/projects/tinydb/'+file+': OK'])]);
 const all=lanePlans.flatMap(projects);
 assert.ok(Array.isArray(selected)&&selected.length&&new Set(selected).size===selected.length);
 assert.deepEqual(all.filter(x=>selected.includes(x)),selected,'Restored shard projects must keep the original contract order');
 for(const project of selected)want.push(['restored_contract_'+project,project==='tinydb-service'?360000:240000,late[project]||(()=>{})]);
 assert.equal(report.stages.length,want.length);
 const nonces=new Set();
 for(const [i,[label,timeout,verify]] of want.entries()){
  const s=report.stages[i];verify(validateFrame(s,label,timeout));
  assert.ok(!nonces.has(s.begin));nonces.add(s.begin);
 }
 assert.equal(report.lastCompleted.label,'restored_contract_'+selected.at(-1));
}
function restoredProfile(report,selected){
 profileSchema.verifyRecords(report.records,'restored');
 // Each restored shard has its own fresh private object scope and only its own contracts.
 const {verifyProfile}=require(local('tests/local-restored-profile.generated.cjs'));
 const restored=verifyProfile(report.records.map(JSON.stringify).join('\n')+'\n',modules(),'restored',{expectedScope:report.totals.objectReuse.scope,projects:selected});
 const want=original().expectedRecords(modules(),'restored').filter(r=>selected.includes(r.project));
 assert.deepEqual(restored.totals,report.totals);
 assert.equal(restored.totals.linkedInvocations,want.length);
 assert.equal(restored.totals.translationUnits,want.reduce((n,r)=>n+r.inputs.length,0));
 assert.equal(restored.totals.objectReuse.freshLinks,want.length);
 const files=archiveManifest(16).files;
 for(const r of restored.records){
  for(const [name,digest] of Object.entries({...r.input_sha256,...r.project_header_sha256}))assert.equal(digest,files[name],'Wrong actual restored source digest '+name);
 }
 return restored.totals;
}
function offlineProof(offline,output,requireHost=true){
 assert.equal(offline.active,true);assert.deepEqual(offline.responsesServed,[]);
 const phases=['Before offline transition','Browser offline emulation before origin disconnect','After offline reload','Fresh guest ready','Before restored contracts','After restored contracts'];
 assert.deepEqual(offline.checkpoints.map(x=>x.phase),phases);
 assert.equal(offline.checkpoints[0].status,200);assert.equal(offline.checkpoints[0].body,offline.checkpoints[0].probe);
 for(const x of offline.checkpoints.slice(1))assert.equal(x.error,'TypeError');
 assert.equal(new Set(offline.checkpoints.map(x=>x.probe)).size,phases.length);
 if(requireHost)assert.ok(offline.requestsRejected.includes('/__offline-host-pilot-probe'));
 const lines=output.split('\n').map(x=>x.replace(/\r$/,''));
 for(const marker of ['__RENAMED_ARCHIVE_NOT_RESTORABLE__','__EXPECTED_ARCHIVE_PRESENT__'])assert.ok(lines.includes(marker),'Missing actual archive transfer marker '+marker);
 assert.ok(output.includes('C self-hosted source!'));
}

module.exports={run,union,verifyPlan,lanePlans,projects,archiveManifest,verifyLaneProfile,editCommand,checkLineage,laterFramePlans,verifyLaterFrames,verifyEarlyTranscript,siteIdentity,verifyPilotStageFiles,statePython,restoredFrames,restoredProfile,offlineProof,bootstrapEvidence,verifyDownloads};
