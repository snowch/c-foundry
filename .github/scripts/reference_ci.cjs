// Exact-source required reference range adapter. Original checked-in runner and helpers
// are never edited. Only selection and profile evidence export are adapted in
// this disposable Node process; all real guest/bootstrap/frame callbacks stay.
const assert=require('node:assert/strict'),fs=require('node:fs'),fsp=require('node:fs/promises');
const path=require('node:path'),os=require('node:os'),Module=require('node:module');
const {createHash}=require('node:crypto');
const GROUPS=['core-parts5-6','advanced-query-transaction','advanced-coordination-versions','advanced-journal-service'];
const FILES={
 frames:'tinydb-reference-framed-guest.json', profile:'tinydb-project-profile-reference.json',
 raw:'tinydb-project-profile-reference.json.raw.jsonl', origin:'tinydb-project-profile-reference.json.origin.json',
 commands:'reference-commands.jsonl', journey:'c-tinydb-reference-journey.json',
 bootstrap:'guest-input-libraries.json', log:'reference-runner.log'
};
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const json=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const read=(root,file,lock)=>{
 const p=path.resolve(root,file),bytes=fs.readFileSync(p);
 assert.equal(sha(bytes),lock.sources[file],'Wrong exact adapter source: '+file);
 return bytes.toString('utf8');
};
function replaceOne(source,before,after){
 assert.equal(source.split(before).length,2,'Expected exactly one reviewed adapter anchor: '+before.slice(0,100));
 return source.replace(before,()=>after);
}
function loadLock(file,expected){
 const data=fs.readFileSync(file);assert.match(expected,/^[0-9a-f]{64}$/);assert.equal(sha(data),expected,'Wrong exact range lock');
 const lock=JSON.parse(data);assert.equal(lock.schema,1);assert.deepEqual(Object.keys(lock.groups),GROUPS);
 assert.deepEqual(lock.full,{invocations:34,translation_units:332,headers:816});
 return lock;
}
function compileSource(file,source,cache=false){
 const m=new Module(file,module);m.filename=file;m.paths=Module._nodeModulePaths(path.dirname(file));
 if(cache){assert.equal(require.cache[file],undefined,'Unexpected preloaded exact module');require.cache[file]=m;}
 m._compile(source,file);m.loaded=true;return m.exports;
}
function adaptEvidence(source){
 // The original reference body and all actual callback arguments remain
 // byte-identical. Only choose whole independent project callbacks.
 let out=replaceOne(source,
  "async function verifyTinydbReferences(send,frame,file='test-results/tinydb-reference-framed-guest.json'){\n const report={stages:[],lastCompleted:null};",
  "async function verifyTinydbReferences(send,frame,file='test-results/tinydb-reference-framed-guest.json',projects){\n assert.ok(Array.isArray(projects)&&projects.length>0);\n const selected=new Set(projects);assert.equal(selected.size,projects.length);\n const report={stages:[],lastCompleted:null};");
 out=replaceOne(out," for(const [project] of earlyReferenceOracles)for(const cc of ['gcc','clang']){",
  " for(const [project] of earlyReferenceOracles)if(selected.has(project))for(const cc of ['gcc','clang']){");
 const later=[[7,'recovery'],[8,'app'],[9,'column'],[10,'analytics'],[11,'operators'],[12,'transaction'],[13,'coordinator'],[14,'versions'],[15,'journal'],['owner','journal-owner'],[16,'service']];
 for(const [n,name] of later){
  const call="await "+(n==='owner'?'verifyJournalOwner':'verifyCheckpoint'+n)+"(send,frame,report,file,'reference');";
  out=replaceOne(out," "+call," if(selected.has('tinydb-"+name+"'))"+call);
 }
 return out;
}
function adaptProfile(source){
 let out=replaceOne(source,
  'function verifyProfile(raw,modules,phase,{expectedScope=null}={}){',
  'function verifyProfile(raw,modules,phase,{expectedScope=null,referenceProjects=null}={}){');
 out=replaceOne(out,' const expected=expectedRecords(modules,phase);',
  " const fullExpected=expectedRecords(modules,phase);\n let expected=fullExpected;\n if(referenceProjects!==null){\n  assert.equal(phase,'reference');assert.equal(expectedScope,null);assert.ok(Array.isArray(referenceProjects)&&referenceProjects.length);\n  const fullProjects=[...new Set(fullExpected.map(r=>r.project))];\n  assert.deepEqual(referenceProjects,fullProjects.filter(project=>referenceProjects.includes(project)),'Wrong ordered full-prefix reference selection');\n  expected=fullExpected.filter(r=>referenceProjects.includes(r.project));\n }");
 out=replaceOne(out,
  " const raw=await fs.readFile(await download.path(),'utf8');\n const report=verifyProfile(raw,modules,phase,options);",
  " const raw=await fs.readFile(await download.path(),'utf8');\n if(options.referenceProjects!==undefined){\n  assert.equal(phase,'reference');\n  await fs.mkdir(path.dirname(output),{recursive:true});\n  await fs.writeFile(output+'.raw.jsonl',raw,{flag:'wx'});\n  await fs.writeFile(output+'.origin.json',JSON.stringify({profileFile:file,downloadName:download.suggestedFilename(),projects:options.referenceProjects},null,2),{flag:'wx'});\n }\n const report=verifyProfile(raw,modules,phase,options);");
 return out;
}
function adaptRunner(source,projects){
 const original="    const referenceProfile=await startProjectProfile(send,frame);\n    await verifyTinydbReferences(send,frame);\n    await collectProjectProfile(page,send,referenceProfile,restoredModules,'reference');";
 const adapted="    const referenceProfile=await startProjectProfile(send,frame);\n"+
  "    const referenceProjects=Object.freeze("+JSON.stringify(projects)+");\n"+
  "    await fs.mkdir('test-results',{recursive:true});\n"+
  "    await fs.writeFile('test-results/reference-commands.jsonl','',{flag:'wx'});\n"+
  "    const rangeSend=async command=>{await fs.appendFile('test-results/reference-commands.jsonl',JSON.stringify({command})+'\\n');await send(command);};\n"+
  "    await verifyTinydbReferences(rangeSend,frame,undefined,referenceProjects);\n"+
  "    await collectProjectProfile(page,send,referenceProfile,restoredModules,'reference',undefined,{referenceProjects});";
 return replaceOne(source,original,adapted);
}
function modules(root,lock,adapted=false,cache=false){
 const evidencePath=path.resolve(root,'tests/tinydb-guest-evidence.cjs');
 const profilePath=path.resolve(root,'tests/guest-project-profile.cjs');
 const ev=read(root,'tests/tinydb-guest-evidence.cjs',lock);
 const pr=read(root,'tests/guest-project-profile.cjs',lock);
 const evidence=adapted?compileSource(evidencePath,adaptEvidence(ev),cache):require(evidencePath);
 const profile=adapted?compileSource(profilePath,adaptProfile(pr),cache):require(profilePath);
 return {evidence,profile};
}
function validatePlan(lock,evidence,profile){
 const all=profile.expectedRecords(evidence.restoredModules,'reference');
 const rows=GROUPS.flatMap(group=>lock.groups[group].stages);
 assert.equal(all.length,34);assert.equal(rows.length,34);
 assert.equal(all.reduce((a,r)=>a+r.inputs.length,0),332);
 assert.deepEqual(rows.map(r=>[r.project,r.compiler,r.phase]),all.map(r=>[r.project,r.compiler,'reference']));
 assert.equal(new Set(rows.map(r=>r.label)).size,34);
 for(const group of GROUPS){
  const g=lock.groups[group],selected=all.filter(r=>g.projects.includes(r.project));
  assert.deepEqual(g.projects,[...new Set(selected.map(r=>r.project))]);
  assert.equal(g.stages.length,selected.length);
  assert.equal(g.translation_units,selected.reduce((a,r)=>a+r.inputs.length,0));
 }
}
function nonceOf(stage){
 const prefix='__FOUNDRY_TINYDB_'+stage.label+'_';
 assert.ok(stage.begin.startsWith(prefix));const nonce=stage.begin.slice(prefix.length,-6);
 assert.match(nonce,/^[0-9a-f]{32}$/);
 assert.equal(stage.begin,prefix+nonce+':BEGIN');assert.equal(stage.end,prefix+nonce+':EXIT:');
 return nonce;
}
function verifyFrames(lock,group,report,commands,captureStage){
 const expected=lock.groups[group].stages;
 assert.deepEqual(Object.keys(report).sort(),['lastCompleted','stages']);
 assert.equal(report.stages.length,expected.length);
 assert.equal(commands.length,expected.length);
 const nonces=[];
 for(let i=0;i<expected.length;i++){
  const want=expected[i],actual=report.stages[i];
  for(const [k,v] of Object.entries(want))assert.equal(actual[k],v,'Wrong framed reference identity: '+k);
  assert.equal(actual.exitCode,0);assert.equal(actual.failure,undefined);
  assert.ok(Number.isFinite(actual.elapsedMs)&&actual.elapsedMs>=0);
  assert.equal(typeof actual.transcriptTail,'string');
  const nonce=nonceOf(actual);nonces.push(nonce);
  const recaptured=captureStage({begin:actual.begin,end:actual.end,limit:65536,transcript:actual.capture.raw});
  assert.deepEqual(recaptured,actual.capture,'Incomplete/wrong actual framed capture');
  assert.equal(recaptured.exitCode,0);
  assert.deepEqual(Object.keys(commands[i]),['command']);assert.equal(typeof commands[i].command,'string');
  assert.equal(commands[i].command.split(nonce).length,3,'Wrong actual command frame nonce');
  assert.ok(!commands[i].command.includes(actual.begin)&&!commands[i].command.includes(actual.end),'Echo contains complete marker');
 }
 assert.equal(new Set(nonces).size,nonces.length,'Repeated frame nonce');
 const last=expected.at(-1);
 assert.deepEqual(report.lastCompleted,{project:last.project,phase:'reference',compiler:last.compiler,label:last.label,exitCode:0});
 return nonces;
}
function verifyBootstrap(report,captureStage){
 assert.deepEqual(Object.keys(report).sort(),['lastCompleted','stages']);
 assert.equal(report.stages.length,1);
 const stage=report.stages[0];
 assert.equal(stage.label,'input_libraries');assert.equal(stage.phase,'bootstrap');
 assert.equal(stage.timeout,90000);assert.equal(stage.exitCode,0);assert.equal(stage.failure,undefined);
 assert.equal(stage.project,undefined);assert.equal(stage.compiler,undefined);
 assert.ok(Number.isFinite(stage.elapsedMs)&&stage.elapsedMs>=0);
 const nonce=nonceOf(stage);
 const actual=captureStage({begin:stage.begin,end:stage.end,limit:65536,transcript:stage.capture.raw});
 assert.deepEqual(actual,stage.capture);assert.equal(actual.exitCode,0);
 assert.deepEqual(actual.lines.filter(line=>line.startsWith('libffi ')||line.startsWith('libexpat ')),
  ['libffi callback 42','libexpat item 42']);
 assert.deepEqual(report.lastCompleted,{phase:'bootstrap',label:'input_libraries',exitCode:0});
 return {stage,nonce};
}
function verifyActualLog(log,bootstrap,stages,journey,profile){
 const lines=log.split('\n').map(s=>s.replace(/\r$/,''));
 const markers=[
  'PASS c actual edited source transferred and executed without manual paste',
  'PASS c real compiler/runtime checks; shell metacharacters in editor text did not execute',
  'PASS actual guest libffi callback and libexpat XML parsing'
 ];
 let previous=-1;
 for(const marker of markers){
  assert.equal(lines.filter(line=>line===marker).length,1,'Missing/duplicate actual bootstrap marker');
  const index=lines.indexOf(marker);assert.ok(index>previous,'Out-of-order actual bootstrap');previous=index;
 }
 const framed=lines.filter(line=>/^TinyDB [^:]+: exit=/.test(line));
 assert.deepEqual(framed,[bootstrap,...stages].map(stage=>`TinyDB ${stage.label}: exit=0 elapsed=${stage.elapsedMs} ms`),
  'Raw actual runner frame timing/exit order differs');
 const journeys=lines.filter(line=>line.startsWith('Guest journey stage: ')).map(line=>JSON.parse(line.slice('Guest journey stage: '.length)));
 assert.deepEqual(journeys,journey.stages,'Raw actual runner journey stage differs');
 const profiles=lines.filter(line=>line.startsWith('TinyDB actual project profile ')).map(line=>JSON.parse(line.slice('TinyDB actual project profile '.length)));
 assert.deepEqual(profiles,[{phase:'reference',invocations:profile.records.length,...profile.totals}],
  'Raw actual runner profile receipt differs');
}
function normalize(command,nonce){
 assert.equal(command.split(nonce).length,3,'Wrong expected command nonce');
 return command.split(nonce).join('<fresh-nonce>');
}
async function replay(helper,stages,commands,captureStage,projects=null){
 // Re-run original callbacks against immutable actual captured lines. This is
 // an oracle replay, NOT a guest execution/timing or substitute for one.
 const tmp=await fsp.mkdtemp(path.join(os.tmpdir(),'reference-oracle-'));
 let index=0,active=null;
 const fakeSend=async expected=>{
  assert.equal(active,null);assert.ok(index<stages.length,'Extra original callback dispatch');
  const actual=stages[index],nonce=nonceOf(actual);
  const match=expected.match(/'([0-9a-f]{32}):BEGIN'/);assert.ok(match,'Missing original frame nonce');
  assert.equal(normalize(commands[index].command,nonce),normalize(expected,match[1]),'Actual command differs from original callback');
  active={actual,nonce:match[1]};
 };
 const frame={
  async waitForFunction(fn,args,options){
   assert.ok(active);const {actual,nonce}=active;
   assert.equal(fn,captureStage,'Wrong original capture oracle');
   const prefix='__FOUNDRY_TINYDB_'+actual.label+'_';
   assert.deepEqual(args,{begin:prefix+nonce+':BEGIN',end:prefix+nonce+':EXIT:',limit:65536});
   assert.deepEqual(options,{timeout:actual.timeout,polling:250});
   active=null;index++;
   return {jsonValue:async()=>actual.capture,dispose:async()=>{}};
  },
  async evaluate(){return stages[index-1]?.transcriptTail||'';}
 };
 const log=console.log;console.log=()=>{};
 try{
  const file=path.join(tmp,'oracle.json');
  if(projects)await helper(fakeSend,frame,file,projects);else await helper(fakeSend,frame,file);
  assert.equal(index,stages.length,'Original callback omitted actual reference evidence');
  assert.equal(active,null);
 }finally{console.log=log;await fsp.rm(tmp,{recursive:true,force:true});}
}
function jsonl(file){
 const raw=fs.readFileSync(file,'utf8');assert.ok(raw.endsWith('\n'),'Incomplete raw evidence '+file);
 return raw.slice(0,-1).split('\n').map(line=>JSON.parse(line));
}
// Current pinned tools/project.py + project_profile.py emit this exact
// reference record schema. The original oracle checks all exact profile
// semantics, but coherent extra raw+report fields would otherwise survive.
const RAW_REFERENCE_KEYS=Object.freeze([
 'compile_exit','compile_link_ms','compiler','flags','input_sha256','inputs',
 'project','project_header_sha256','reference','sanitize','schema','test_exit','test_run_ms'
]);
function verifyRawReferenceSchema(raw){
 assert.ok(raw.endsWith('\n'),'Incomplete raw reference JSONL');
 const rows=raw.slice(0,-1).split('\n').map(line=>JSON.parse(line));
 assert.ok(rows.length>0,'Empty raw reference profile');
 for(const row of rows){
  assert.ok(row&&Object.getPrototypeOf(row)===Object.prototype,'Raw reference row must be an object');
  assert.deepEqual(Object.keys(row).sort(),RAW_REFERENCE_KEYS,'Wrong exact current raw reference profile keys');
  assert.equal(row.schema,1);assert.equal(row.reference,true);assert.equal(row.sanitize,false);
  assert.equal(row.compile_exit,0);assert.equal(row.test_exit,0);
  for(const key of ['compile_link_ms','test_run_ms'])assert.ok(Number.isFinite(row[key])&&row[key]>=0);
  assert.ok(typeof row.project==='string'&&row.project.length>0);
  assert.ok(Array.isArray(row.compiler)&&row.compiler.length===1&&['gcc','clang'].includes(row.compiler[0]));
  for(const key of ['inputs','flags'])assert.ok(Array.isArray(row[key])&&row[key].length>0&&row[key].every(v=>typeof v==='string'));
  for(const key of ['input_sha256','project_header_sha256']){
   const hashes=row[key];assert.ok(hashes&&Object.getPrototypeOf(hashes)===Object.prototype);
   for(const digest of Object.values(hashes))assert.match(digest,/^[0-9a-f]{64}$/);
  }
 }
}
async function verifyLane(root,lock,group,dir,{replayCallbacks=true}={}){
 assert.ok(GROUPS.includes(group),'Unknown exact range');
 const {evidence,profile}=modules(root,lock,true);
 const captureStage=require(path.resolve(root,'tests/cache-geometry-guest-evidence.cjs')).captureStage;
 validatePlan(lock,evidence,profile);
 const g=lock.groups[group],report=json(path.join(dir,FILES.frames)),commands=jsonl(path.join(dir,FILES.commands));
 const nonces=verifyFrames(lock,group,report,commands,captureStage);
 const boot=verifyBootstrap(json(path.join(dir,FILES.bootstrap)),captureStage);
 assert.ok(!nonces.includes(boot.nonce),'Bootstrap nonce repeated as reference frame');
 const journey=json(path.join(dir,FILES.journey));
 assert.equal(journey.kind,'c');assert.equal(journey.mode,'tinydb-reference');assert.equal(journey.failure,undefined);
 assert.deepEqual(journey.expected,['bootstrap','tinydb-reference']);assert.deepEqual(journey.completed,journey.expected);
 assert.deepEqual(journey.stages.map(r=>[r.name,r.status]),[['bootstrap','success'],['tinydb-reference','success']]);
 assert.ok(journey.stages.every(r=>Number.isFinite(r.elapsedMs)&&r.elapsedMs>=0&&r.error===undefined));
 const origin=json(path.join(dir,FILES.origin));
 assert.deepEqual(Object.keys(origin).sort(),['downloadName','profileFile','projects']);
 assert.match(origin.profileFile,/^\/tmp\/foundry-project-profile-[0-9a-f]{32}\.jsonl$/);
 assert.equal(origin.downloadName,path.basename(origin.profileFile));assert.deepEqual(origin.projects,g.projects);
 const profileNonce=origin.profileFile.match(/([0-9a-f]{32})\.jsonl$/)[1];
 assert.ok(!nonces.includes(profileNonce)&&boot.nonce!==profileNonce,'Profile nonce reused as frame nonce');
 const raw=fs.readFileSync(path.join(dir,FILES.raw),'utf8');
 verifyRawReferenceSchema(raw);
 const checked=profile.verifyProfile(raw,evidence.restoredModules,'reference',{referenceProjects:g.projects});
 await profile.verifyReferenceInputs(checked);
 assert.deepEqual(checked,json(path.join(dir,FILES.profile)),'Raw profile differs from actual runner validated report');
 assert.equal(checked.totals.linkedInvocations,g.stages.length);
 assert.equal(checked.totals.translationUnits,g.translation_units);
 assert.equal(checked.totals.projectHeaderSnapshots,g.stages.length*24);
 assert.deepEqual(checked.records.map(r=>[r.project,r.compiler[0]]),report.stages.map(r=>[r.project,r.compiler]));
 verifyActualLog(fs.readFileSync(path.join(dir,FILES.log),'utf8'),boot.stage,report.stages,journey,checked);
 if(replayCallbacks)await replay(evidence.verifyTinydbReferences,report.stages,commands,captureStage,g.projects);
 return {raw,stages:report.stages,commands,nonces:[boot.nonce,...nonces,profileNonce],totals:checked.totals};
}
async function verifyUnion(root,lock,dirs){
 assert.deepEqual(Object.keys(dirs),GROUPS,'Wrong exact range union');
 const selected=[];
 for(const group of GROUPS)selected.push(await verifyLane(root,lock,group,dirs[group],{replayCallbacks:false}));
 const allNonces=selected.flatMap(r=>r.nonces);
 assert.equal(allNonces.length,42);assert.equal(new Set(allNonces).size,42,'Repeated actual frame/profile nonce across fresh guests');
 const {evidence,profile}=modules(root,lock);
 const captureStage=require(path.resolve(root,'tests/cache-geometry-guest-evidence.cjs')).captureStage;
 validatePlan(lock,evidence,profile);
 const stages=selected.flatMap(r=>r.stages),commands=selected.flatMap(r=>r.commands);
 // Full unmodified original reference callbacks and full unmodified profile
 // oracle validate the exact union of actual separately captured evidence.
 await replay(evidence.verifyTinydbReferences,stages,commands,captureStage);
 const fullRaw=selected.map(r=>r.raw).join('');
 verifyRawReferenceSchema(fullRaw);
 const full=profile.verifyProfile(fullRaw,evidence.restoredModules,'reference');
 await profile.verifyReferenceInputs(full);
 assert.equal(full.totals.linkedInvocations,34);assert.equal(full.totals.translationUnits,332);
 assert.equal(full.totals.projectHeaderSnapshots,816);
 console.log('PASS actual raw reference range union, original full callback/profile/source/header oracle (replay only):',JSON.stringify(full.totals));
 return full.totals;
}
function run(root,lock,group){
 assert.ok(GROUPS.includes(group),'Unknown exact reference range');
 const {evidence,profile}=modules(root,lock,true,true);
 validatePlan(lock,evidence,profile);
 const file=path.resolve(root,'tests/self-hosted-linux.cjs');
 const exact=read(root,'tests/self-hosted-linux.cjs',lock);
 process.argv=[process.argv[0],file,'c','tinydb-reference'];
 compileSource(file,adaptRunner(exact,lock.groups[group].projects));
}
async function main(){
 const [action,file,digest,arg,extra]=process.argv.slice(2);
 const lock=loadLock(file,digest),root=process.cwd();
 if(action==='run'){assert.equal(extra,undefined);run(root,lock,arg);}
 else if(action==='lane'){const out=await verifyLane(root,lock,arg,path.resolve(extra));console.log('PASS exact raw range '+arg+': '+JSON.stringify(out.totals));}
 else if(action==='union'){assert.equal(extra,undefined);await verifyUnion(root,lock,JSON.parse(arg));}
 else throw Error('Unknown adapter action');
}
if(require.main===module)main().catch(error=>{console.error(error);process.exitCode=1;});
module.exports={GROUPS,FILES,loadLock,adaptEvidence,adaptProfile,adaptRunner,modules,validatePlan,verifyFrames,verifyLane,verifyUnion,replay,nonceOf,verifyRawReferenceSchema};
