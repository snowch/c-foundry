#!/usr/bin/env python3
"""Exact source extraction for separate continuity-only guest. No required edits."""
import pathlib,sys,hashlib,subprocess,re
ROOT=pathlib.Path(sys.argv[1]).resolve(); HERE=pathlib.Path(__file__).resolve().parent; T=ROOT/'tests'
pins={'self-hosted-linux.cjs':'f02cd0b06dfc827301fb013305187cca63f110a2942f7d9c9540b7baed30bc67','tinydb-guest-evidence.cjs':'d67491dee3ae20c499162d0564138c24f9f39fb1a8fd8213546a26ec837feba2','guest-project-profile.cjs':'61c1d1e36fe172b41626858ae47504b8d5bd6816f08eaba6f06b57f61acbe5e3','guest-journey-plan.cjs':'f0efe392c41bdfdbae6c3f6606b11e55665c98cab109bab24c6d99623d803105','cache-geometry-guest-evidence.cjs':'108e83ec49bb88629686a275c3f656260d8b57da48fad82f6172cbd9191a2275'}
for name,sha in pins.items():assert hashlib.sha256((T/name).read_bytes()).hexdigest()==sha,'wrong original '+name
def write(name,content):
 p=T/name;assert not p.exists() or p.read_text()==content;p.write_text(content);subprocess.run(['node','--check',str(p)],check=True)
def lines(a,b):return ''.join((T/'self-hosted-linux.cjs').read_text().splitlines(keepends=True)[a-1:b])
# Derive a *separate* exact helper variant selecting only the existing last
# successful edited invocation. Original helper remains untouched.
helper=(T/'tinydb-guest-evidence.cjs').read_text()
# The original combined recovery frame needs margin; this generated single
# Clang continuity variant retains its historical 240s bound and exact role.
combined="  assert.deepEqual(fields,{project:'tinydb-recovery',phase:'edited'},'Unexpected combined recovery frame identity');\n  return 360000;"
single="  assert.deepEqual(fields,{project:'tinydb-recovery',phase:'edited',compiler:'clang'},'Unexpected single-Clang continuity recovery frame identity');\n  return timeout;"
assert helper.count(combined)==1;helper=helper.replace(combined,single,1)
helper=helper.replace("['all','learner','reference'].includes(role)","['all','learner','reference','continuity'].includes(role)",1)
for name in ['verifyCheckpoint7','verifyCheckpoint8','verifyCheckpoint9','verifyCheckpoint10','verifyCheckpoint11','verifyF3Checkpoint','verifyJournalOwner']:
 start=helper.index('async function '+name+'(')
 end=helper.index('\n}',start)+2
 body=helper[start:end]
 token="for(const cc of ['gcc','clang'])"
 if name=='verifyCheckpoint7':
  assert body.count(token)==1
  body=body.replace(token,"if(role!=='continuity')"+token,1)
  old="&& make project PROJECT=tinydb-recovery CC=gcc && make project PROJECT=tinydb-recovery CC=clang"
  # Only recovery historically combined both edited compilers in one frame.
  # Keep the original exact edit and last-successful Clang command.
  assert body.count(old)==1
  body=body.replace(old,"&& make project PROJECT=tinydb-recovery CC=clang",1)
  # Continuity helper is never used for the original all/learner role; fail
  # closed on accidental alternate role to avoid weakening that role here.
  body=body.replace('validateRole(role);',"assert.equal(role,'continuity');",1)
  body=body.replace('file,assertRecoveryEdited);',"file,lines=>assert.equal(lines.filter(line=>line.includes(passText)).length,1,'Current continuity Clang recovery must report success'));")
  # Original combined frame had no compiler field; generated single-Clang
  # continuity frame records its actual one compiler explicitly.
  assert body.count("{project:'tinydb-recovery',phase:'edited'}")==1
  body=body.replace("{project:'tinydb-recovery',phase:'edited'}","{project:'tinydb-recovery',phase:'edited',compiler:'clang'}")
 elif name=='verifyJournalOwner':
  assert body.count(token)==1
  body=body.replace(token,"for(const cc of role==='continuity'?['clang']:['gcc','clang'])",1)
  body=body.replace("if(role!=='learner')","if(role!=='learner'&&role!=='continuity')",1)
 else:
  assert body.count(token)==2
  body=body.replace(token,"if(role!=='continuity')"+token,1)
  pos=body.rindex(token)
  body=body[:pos]+body[pos:].replace(token,"for(const cc of role==='continuity'?['clang']:['gcc','clang'])",1)
 helper=helper[:start]+body+helper[end:]
write('local-continuity-evidence.generated.cjs',helper)
profile=(T/'guest-project-profile.cjs').read_text()
old="const expected=expectedRecords(modules,phase);"
new="""assert.equal(phase,'learner');
 const full=expectedRecords(modules,phase);
 const expected=[...new Set(full.map(r=>r.project))].map(project=>full.filter(r=>r.project===project&&r.pass).at(-1));"""
assert profile.count(old)==1;profile=profile.replace(old,new)
write('local-continuity-profile.generated.cjs',profile)
# Exact range subset profile helper used only for independently rerunning
# published current-range union on the original raw lane evidence.
range_profile=(T/'guest-project-profile.cjs').read_text()
a='function verifyProfile(raw,modules,phase,{expectedScope=null}={})'
b='function verifyProfile(raw,modules,phase,{expectedScope=null,projects}={})'
c='const expected=expectedRecords(modules,phase);'
d="assert.equal(phase,'learner'); assert.ok(Array.isArray(projects)&&projects.length&&new Set(projects).size===projects.length); const expected=expectedRecords(modules,phase).filter(r=>projects.includes(r.project)); assert.deepEqual([...new Set(expected.map(r=>r.project))],projects);"
assert range_profile.count(a)==range_profile.count(c)==1
write('local-learner-range-profile.generated.cjs',range_profile.replace(a,b).replace(c,d))

# Original bootstrap and all early actual GCC edits/downloads verbatim.
src=lines(1,108).replace('(async()=>{','(async()=>{\n const started=Date.now(),pilot=require('+repr(str(HERE/'continuity-runtime.cjs'))+'); const input=await pilot.begin(process.argv.slice(2)); const ct=require("./local-continuity-evidence.generated.cjs");',1)
src=src.replace("const kind=process.argv[2],mode=process.argv[3]||'all'","const kind='c',mode='tinydb-learner'")
src=src.replace(' let failure;',' let failure,continuityFrame;').replace('  const output=()=>frame.evaluate','  continuityFrame=frame; const output=()=>frame.evaluate')
src+="\n const send=command=>page.evaluate(command=>document.querySelector('#linux-terminal iframe').contentWindow.postMessage({channel:'foundry-linux',type:'command',command},location.origin),command);\n const learnerOnly=true;\n await pilot.initial(input,send,frame); const cumulativeProfile=await startProjectProfile(send,frame); const captures=pilot.watchDownloads(input,page); const learnerStarted=Date.now();\n"
src+=''.join(lines(a,b) for a,b in [(271,277),(284,290),(296,304),(311,316),(323,328),(336,341)])
src+="\n await pilot.early(input,await output());\n"
late=lines(343,401)
late=re.sub(r'\b(verifyCheckpoint(?:7|8|9|10|11|12|13|14|15|16)|verifyJournalOwner)\b',r'ct.\1',late)
late=late.replace("learnerOnly?'learner':'all'","'continuity'")
# Informational logs of omitted starter/reference roles would be misleading.
late='\n'.join(x for x in late.split('\n') if 'console.log(' not in x)
src+=late+"\n await captures.finish(); await pilot.learnerProfile(input,page,send,cumulativeProfile,Date.now()-learnerStarted); const archiveStarted=Date.now(); const before=await pilot.fullState(input,send,frame,'continuity_before_export');\n"
# Original genuine save. The continuity guest ends at the export; the offline
# fresh-guest restore and the restored contracts run in separate restored shards.
src+=lines(455,457)+"\n await pilot.exported(input,backup,before);\n"
src+="\n await pilot.finish(input,started,archiveStarted,journey.report().stages[0],blocked,failed,errors);\n"
src+=lines(548,576).replace('  failure = error;',"  failure = error; await fs.mkdir('test-results',{recursive:true}); await fs.writeFile('test-results/continuity-guest-failure.json',JSON.stringify({failure:String(error.stack||error),output:continuityFrame?await continuityFrame.evaluate(()=>foundryLinux.getTranscript()).catch(()=>null):null,blocked,failed,errors},null,2));").replace("kind+'-'+mode+'-journey.json'","'continuity-bootstrap-diagnostic.json'").replace("kind+'-self-hosted.json'","'continuity-offline-diagnostic.json'")
write('local-continuity.generated.cjs',src)

# Restored shard helper: the original restored sequence with an explicit contract
# subset. All sixteen restored source checks, commands, bounds and oracles are unchanged.
restored=(T/'tinydb-guest-evidence.cjs').read_text()
sig="async function verifyRestoredTinydb(send, frame, report, file='test-results/tinydb-restored-framed-guest.json',beforeContracts=null) {"
loop=" for (const [project] of restoredModules) {\n  await runTinydbStage(send,frame,report,'restored_contract_'+project,"
owner="  if(project==='tinydb-journal')await runTinydbStage(send,frame,report,'restored_contract_tinydb-journal-owner',"
assert restored.count(sig)==restored.count(loop)==restored.count(owner)==1
restored=restored.replace(sig,sig.replace("beforeContracts=null) {","beforeContracts=null,selected) {\n assert.ok(Array.isArray(selected)&&selected.length&&new Set(selected).size===selected.length,'Restored shard contract subset required');"),1)
restored=restored.replace(loop," for (const [project] of restoredModules) {\n  if(selected.includes(project))await runTinydbStage(send,frame,report,'restored_contract_'+project,",1)
restored=restored.replace(owner,"  if(project==='tinydb-journal'&&selected.includes('tinydb-journal-owner'))await runTinydbStage(send,frame,report,'restored_contract_tinydb-journal-owner',",1)
write('local-restored-evidence.generated.cjs',restored)
# Restored shard profile helper: the original restored verifier over one shard's projects.
rprof=(T/'guest-project-profile.cjs').read_text()
a='function verifyProfile(raw,modules,phase,{expectedScope=null}={})'
b='function verifyProfile(raw,modules,phase,{expectedScope=null,projects}={})'
c='const expected=expectedRecords(modules,phase);'
d="assert.equal(phase,'restored'); assert.ok(Array.isArray(projects)&&projects.length&&new Set(projects).size===projects.length); const expected=expectedRecords(modules,phase).filter(r=>projects.includes(r.project)); assert.deepEqual([...new Set(expected.map(r=>r.project))],projects);"
assert rprof.count(a)==rprof.count(c)==1
write('local-restored-profile.generated.cjs',rprof.replace(a,b).replace(c,d))
# Restored shard runner: original bootstrap, then the original offline transition,
# upload controls, whole-work restore and restored contracts, verbatim except for
# the explicit shard subset.
rs=lines(1,108).replace('(async()=>{','(async()=>{\n const started=Date.now(),pilot=require('+repr(str(HERE/'continuity-runtime.cjs'))+'); const input=await pilot.beginRestored(process.argv.slice(2)); const rt=require("./local-restored-evidence.generated.cjs"),rp=require("./local-restored-profile.generated.cjs");',1)
rs=rs.replace("const kind=process.argv[2],mode=process.argv[3]||'all'","const kind='c',mode='tinydb-learner'")
rs=rs.replace(' let failure;',' let failure,continuityFrame;').replace('  const output=()=>frame.evaluate','  continuityFrame=frame; const output=()=>frame.evaluate')
rs+="\n const backup=input.backup,archiveStarted=Date.now();\n"
rs+=lines(458,475)
rs+="\n await new Promise((resolve,reject)=>{const req=http.get(base+'__offline-host-pilot-probe',res=>{res.resume();reject(Error('Origin served while offline'));});req.once('error',resolve);req.setTimeout(8000,()=>req.destroy(Error('Origin probe timeout')));});assert.ok(offline.requestsRejected.includes('/__offline-host-pilot-probe'));\n"
rs+=lines(476,483)
rs+="\n const sendFresh=command=>page.evaluate(command=>document.querySelector('#linux-terminal iframe').contentWindow.postMessage({channel:'foundry-linux',type:'command',command},location.origin),command);await pilot.pristine(input,sendFresh,fresh);\n"
rs+=lines(484,520)+"\n await pilot.uploaded(input,sendFresh,fresh);\n"
rs+=lines(521,521)+"\n await pilot.fullState(input,sendFresh,fresh,'continuity_after_restore',input.expected);\n"
contracts=lines(522,543)
call="   await verifyRestoredTinydb(sendRestored, fresh, restoredTinydb, undefined, async()=>{\n    restoredCache=await startProjectObjectCache(sendRestored,fresh);\n   });\n"
collect="await collectProjectProfile(page,sendRestored,restoredProfile,restoredModules,'restored',undefined,{expectedScope:restoredCache});"
assert contracts.count(call)==contracts.count(collect)==1
contracts=contracts.replace(call,call.replace('await verifyRestoredTinydb(','await rt.verifyRestoredTinydb(').replace('\n   });\n','\n   },input.shard.projects);\n'))
contracts=contracts.replace(collect,"await rp.collectProjectProfile(page,sendRestored,restoredProfile,restoredModules,'restored',undefined,{expectedScope:restoredCache,projects:input.shard.projects});")
# The original summary claims every module; a shard runs only its own contracts.
contracts='\n'.join(x for x in contracts.split('\n') if 'console.log(`PASS fresh offline guest restored' not in x)
rs+=contracts
rs+="\n await pilot.finishRestored(input,started,archiveStarted,journey.report().stages[0],offline,await fresh.evaluate(()=>foundryLinux.getTranscript()),blocked,failed,errors,restoredTinydb);\n"
rs+=lines(548,576).replace('  failure = error;',"  failure = error; await fs.mkdir('test-results',{recursive:true}); await fs.writeFile('test-results/restored-guest-failure.json',JSON.stringify({failure:String(error.stack||error),output:continuityFrame?await continuityFrame.evaluate(()=>foundryLinux.getTranscript()).catch(()=>null):null,blocked,failed,errors},null,2));").replace("kind+'-'+mode+'-journey.json'","'restored-bootstrap-diagnostic.json'").replace("kind+'-self-hosted.json'","'restored-offline-diagnostic.json'")
write('local-restored.generated.cjs',rs)
print('PASS exact current source extraction; original required files untouched')
