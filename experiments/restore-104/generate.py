"""Generate scratch-only experiment from exact immutable baseline runner/checks."""
import pathlib, subprocess, sys
root=pathlib.Path(sys.argv[1]).resolve()
tests=root/"tests"
def source(name):
    p=tests/name
    raw=subprocess.check_output(["git","-C",str(root),"show","HEAD:tests/"+name])
    assert raw==p.read_bytes(), f"changed exact baseline {name}"
    return raw.decode()
def once(s,a,b):
    assert s.count(a)==1,a
    return s.replace(a,b)
def part(s,a,b):
    assert s.count(a)==1,a
    q=s.split(a,1)[1]
    assert b in q,b
    return a+q.split(b,1)[0]
def write(name,s): (tests/name).write_text(s)
profile=source("guest-project-profile.cjs")
profile=once(profile,"{expectedScope=null}={}){","{expectedScope=null,projects=null}={}){")
profile=once(profile," const expected=expectedRecords(modules,phase);",''' let expected=expectedRecords(modules,phase);
 if(projects!==null){
  assert.equal(phase,'restored');
  assert.ok([expected.map(r=>r.project).slice(0,11),expected.map(r=>r.project).slice(11)].some(p=>JSON.stringify(p)===JSON.stringify(projects)),'Invalid named restored profile shard');
  expected=expected.filter(record=>projects.includes(record.project));
  assert.deepEqual(expected.map(record=>record.project),projects);
 }''')
write("restore-104-profile.cjs",profile)
evidence=source("tinydb-guest-evidence.cjs")
evidence=once(evidence,"beforeContracts=null) {", """beforeContracts=null,selected) {
 const all=[...restoredModules.map(([p])=>p),'tinydb-journal-owner'];
 assert.ok([all.slice(0,11),all.slice(11)].some(p=>JSON.stringify(p)===JSON.stringify(selected)),'Invalid named restored contract shard');""")
evidence=once(evidence," for (const [project] of restoredModules) {\n  await runTinydbStage(send,frame,report,'restored_contract_", " for (const [project] of restoredModules.filter(([p])=>selected.includes(p))) {\n  await runTinydbStage(send,frame,report,'restored_contract_")
evidence=once(evidence," if(restoredModules.some(([project])=>project==='tinydb-journal'))await runTinydbStage(send,frame,report,'restored_contract_", " if(selected.includes('tinydb-journal-owner'))await runTinydbStage(send,frame,report,'restored_contract_")
write("restore-104-evidence.cjs",evidence)
runner=source("self-hosted-linux.cjs")
# Preserve original server, probes, browser setup, release-save and upload controls.
prefix=runner.split(" try{\n  journey.begin('bootstrap');",1)[0]
prefix=once(prefix,"require('./guest-project-profile.cjs')","require('./restore-104-profile.cjs')")
prefix=once(prefix,"require('./tinydb-guest-evidence.cjs')","require('./restore-104-evidence.cjs')")
prefix=once(prefix,"const kind=process.argv[2],mode=process.argv[3]||'all',journey=createGuestJourney(kind,mode),root=", "const kind='c',mode=process.argv[2],root=")
setup=part(runner,"  browser=await chromium.launch", "  const marker=kind===")
save=part(runner,"   await page.locator('#app-status-open').click();","  }\n  fresh=await page.locator")
save=once(save,"   server.closeAllConnections();\n",'''   server.closeAllConnections();
   await assert.rejects(fetch(base + '__offline-probe/host-origin/refused', {signal:AbortSignal.timeout(8000)}));
   assert.ok(offline.requestsRejected.includes('/__offline-probe/host-origin/refused'),'Origin listener did not refuse direct request');
''')
start_fresh=part(runner,"  fresh=await page.locator","  const bytes=await fs.readFile(backup);")
upload=part(runner,"  async function uploadFile(name,buffer,expected){","  if(kind==='c'){\n   await page.evaluate")
# This stops just after actual fixed-name upload, before old existence-only check.
preamble='''
 const projectList=[...restoredModules.map(([p])=>p),'tinydb-journal-owner'];
 assert.ok(['early','late'].includes(mode),'Only named restore shard allowed');
 const selected=mode==='early'?projectList.slice(0,11):projectList.slice(11);
 const metadata=JSON.parse(await fs.readFile(process.argv[3],'utf8'));
 const bytes=await fs.readFile(process.argv[4]);
 const sha=x=>require('node:crypto').createHash('sha256').update(x).digest('hex');
 assert.equal(sha(bytes),metadata.lock.archive_sha256);
 assert.equal(bytes.length,metadata.lock.archive_bytes);
 assert.deepEqual(metadata.projects,projectList);
 const outputDir='test-results/restore-104';
 await fs.mkdir(outputDir,{recursive:true});
 const stageFile=outputDir+'/frames.json';
 const identity={run:process.env.GITHUB_RUN_ID,attempt:process.env.GITHUB_RUN_ATTEMPT,shard:mode};
'''
prefix=once(prefix,' const server = http.createServer',preamble+' const server = http.createServer')
write("restore-104-run.cjs",prefix+'''
 try{
'''+setup+'''
  // No previous guest or edits in this browser context.
  assert.equal(await page.locator('#linux-terminal iframe').count(),0);
'''+save+start_fresh+'''
 const send=command=>page.evaluate(command=>document.querySelector('#linux-terminal iframe').contentWindow.postMessage({channel:'foundry-linux',type:'command',command},location.origin),command);
 const starter=sha(await fs.readFile('native/projects/tinydb/table.c'));
 await runTinydbStage(send,fresh,restoredTinydb,'fresh_starter',`printf '%s  %s\\\\n' '${starter}' 'native/projects/tinydb/table.c' | sha256sum -c - && test ! -e /root/c-foundry-work.tar.gz`,30000,{},stageFile);
'''+upload+'''
  await runTinydbStage(send,fresh,restoredTinydb,'uploaded_archive_sha',`printf '%s  %s\\\\n' '${metadata.lock.archive_sha256}' '/root/c-foundry-work.tar.gz' | sha256sum -c -`,30000,{},stageFile);
  // Exact original UI restore action, not a host extraction.
  page.once('dialog',d=>d.accept());
  await page.locator('[data-linux-copy="linux-restore"]').click();
  // Confirm actual restoration via marker source digest and REMOVE only archived
  // generated build and bytecode before doing any project/marker execution.
  const markerSource=metadata.source_files['native/demos/counter.c'].sha256;
  await runTinydbStage(send,fresh,restoredTinydb,'fresh_marker_build',`printf '%s  %s\\\\n' '${markerSource}' 'native/demos/counter.c' | sha256sum -c - && rm -rf .build tools/__pycache__ && test ! -e .build && test ! -e tools/__pycache__ && make counter CC=gcc && test ! -e /tmp/SHOULD_NOT_EXIST`,180000,{},stageFile,lines=>{
   assert.equal(lines.filter(s=>s==='C self-hosted source!').length,1);
  });
  assertOffline(await probeConnectivity(page,'Before restored contracts'));
  const profileFile=await startProjectProfile(send,fresh);
  let cache;
  await verifyRestoredTinydb(send,fresh,restoredTinydb,stageFile,async()=>{
   cache=await startProjectObjectCache(send,fresh);
  },selected);
  const profile=await collectProjectProfile(page,send,profileFile,restoredModules,'restored',outputDir+'/profile.json',{expectedScope:cache,projects:selected});
  for(const record of profile.records){
   for(const [file,digest] of Object.entries({...record.input_sha256,...record.project_header_sha256}))
    assert.equal(digest,metadata.source_files[file].sha256,'Actual restored guest input changed: '+file);
  }
  await send('unset FOUNDRY_RESTORED_OBJECT_DIR');
  assertOffline(await probeConnectivity(fresh,'After restored contracts'));
  assert.deepEqual(blocked,[]); assert.deepEqual(failed,[]); assert.deepEqual(errors,[]);
  const expectedStages=['fresh_starter','uploaded_archive_sha','fresh_marker_build',...projectList.slice(0,15).map(p=>'restored_edit_'+p),...selected.map(p=>'restored_contract_'+p)];
  assert.deepEqual(restoredTinydb.stages.map(s=>[s.label,s.exitCode]),expectedStages.map(p=>[p,0]));
  await fs.writeFile(outputDir+'/passed.json',JSON.stringify({identity,source:metadata.lock,archive:sha(bytes),site:process.env.EXPECTED_SITE,projects:selected,scope:cache,offline,stages:expectedStages,totals:profile.totals},null,2));
 }catch(error){
  failure=error;throw error;
 }finally{
  try{
   await fs.writeFile(outputDir+'/diagnostics.json',JSON.stringify({identity,blocked,failed,errors,offline,failure:failure?.message,tail:fresh?await fresh.evaluate(()=>foundryLinux.getTranscript()).catch(()=>null):null},null,2));
  }finally{await browser?.close();await new Promise(r=>server.close(r));}
 }
})().catch(error=>{console.error(error);process.exitCode=1});
''')
