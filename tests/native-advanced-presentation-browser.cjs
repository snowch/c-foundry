// Real Chromium, isolated controlled presentation of actually measured host
// worker receipts; no guest boot/result injection or source submission.
const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFileSync}=require('node:child_process');
(async()=>{
 const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'native-advanced-presentation-'));
 let browser,server;
 try{
  const receipt=process.argv[2]||path.join(temporary,'actual-host.json');
  if(!process.argv[2])execFileSync('node',['tests/native-advanced-host.cjs',receipt],{stdio:'inherit'});
  const actual=JSON.parse(fs.readFileSync(receipt,'utf8'));
  const source=fs.readFileSync('dist/browser-linux.js','utf8'),a=source.indexOf('  function pilotSummary('),b=source.indexOf('  function validPilotResult(',a),c=source.indexOf('  function advancedSourceReceipt('),d=source.indexOf('  async function verifyNativeIdentity(',c);assert.ok(a>=0&&b>a&&c>=0&&d>c);
  const started=await start({root:'.build/site'});server=started.server;
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
  const page=await browser.newPage({viewport:{width:390,height:850}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(started.url+'#/chapter/ship/5');await expect(page.locator('[data-native-run="current"]')).toBeEnabled({timeout:30000});
  // Only an isolated labelled test fixture; never call the actual run handler.
  await page.evaluate(async({code,actual})=>{
   const [manifest,sourceIndex]=await Promise.all(['assets/native-example-cases.json','assets/browser-linux-sources.json'].map(async p=>(await fetch(p)).json()));
   const registry=await nativeNE3NE7Adapter.createRegistry({manifest,sourceIndex});
   const fixture=document.createElement('section');fixture.id='advanced-host-presentation';
   fixture.innerHTML='<h2>Controlled presentation of actual host-native receipt, not guest evidence</h2><section data-native-result="current"></section>';
   document.body.append(fixture);
   const setup=new Function('fixture','registry','actual', `
     const ne2=window.nativeNE2,advanced=window.nativeAdvancedRoutes;
     ${code}
     window.controlledAdvancedHost=async(id,variant='edited',control='none')=>{
      const item=actual.find(x=>x.example===id&&x.variant===variant),r=structuredClone(item.result),route=registry.routes[id];
      const plan=await registry.plan({id:r.id,example:id,sourcePath:route.sourcePath,mode:item.mode,source:item.mode==='starter'?null:item.source,compilerName:'gcc'});
      if(control==='wrong-identity')r.executedSourceSha256='0'.repeat(64);
      if(control==='wrong-files')r.sourceFiles[0].executedSourceSha256='0'.repeat(64);
      if(control==='wrong-example')r.example='other';
      if(control==='wrong-file')r.file='foreign.h';
      if(control==='wrong-mode')r.mode='starter';
      if(control==='wrong-compiler')r.compilerName='clang';
      if(control.startsWith('combined-'))r.sourceFiles[0].executedSourceSha256='0'.repeat(64);
      if(control==='combined-cancelled'||control==='combined-failed'){
       r.status=control.endsWith('cancelled')?'cancelled':'failed';r.message='controlled failure shape with contradictory actual host capture';
      }
      if(control==='early-cancelled'||control==='early-failed'){
       const raw={id:r.id,status:control.endsWith('cancelled')?'cancelled':'failed',message:'controlled pre-execution request failure shape',build:r.build,run:r.run};
       for(const k of Object.keys(r))delete r[k];Object.assign(r,raw);
      }
      if(control==='truncated')r.run.stdoutTruncated=true;
      const stale=control==='stale'||control==='combined-draft'||control==='combined-cancelled'||control==='early-cancelled';
      const live=stale?item.source+'\\n/* changed draft */':item.source;
      let inspection=await inspectAdvancedReceipt(registry,plan,r,{example:id,sourcePath:route.sourcePath,source:live});
      inspection=reconcileAdvancedInspection(inspection,control!=='combined-route'&&control!=='combined-failed'&&control!=='early-failed',stale);
      pilotResult(fixture,id,'current',{source:item.source,result:r,inspection},live,'original',{});
     };
   `);
   setup(fixture,registry,actual);
  },{code:source.slice(a,b)+source.slice(c,d),actual});
  const card=page.locator('#advanced-host-presentation [data-native-result="current"]');
  await page.evaluate(()=>controlledAdvancedHost('ship-5'));
  await expect(card).toContainText('Stream closed: 1 · Rows: 2 · Equal: 1');
  await expect(card).toContainText('Program exit 0');
  await page.evaluate(()=>controlledAdvancedHost('os-processes-1'));
  await expect(card).toContainText('Raw actual native output');
  await expect(card).toContainText('parent=3 bytes=4 message=C23? child_status=9');
  await page.evaluate(()=>controlledAdvancedHost('typed-transactions-1'));
  await expect(card).toContainText('Raw reference-linked worked example');
  await expect(card).toContainText('not a learner checkpoint');
  const cp=actual.find(x=>x.example==='typed-transactions-1'&&x.variant==='edited');
  assert.equal(await card.locator('pre').nth(0).textContent(),cp.result.run.stdout);
  await page.evaluate(()=>controlledAdvancedHost('service-frames-1'));
  await expect(card).toContainText('Raw reference-linked worked example');
  await page.evaluate(()=>controlledAdvancedHost('ship-5','edited','stale'));
  await expect(card).toContainText('Earlier draft output');await expect(card).not.toContainText('Stream closed: 1 · Rows: 2 · Equal: 1');
  await page.evaluate(()=>controlledAdvancedHost('ship-5','edited','wrong-identity'));
  await expect(card).toContainText('did not match the submitted source identity');await expect(card).not.toContainText('Stream closed: 1 · Rows: 2 · Equal: 1');
  await page.evaluate(()=>controlledAdvancedHost('ship-5','edited','wrong-files'));
  await expect(card).toContainText('did not match the submitted source identity');await expect(card).toContainText('Unassociated raw response');await expect(card).toContainText('Unassociated program exit: 0');await expect(card).not.toContainText('Edited / current source');await expect(card).not.toContainText('source SHA-256');await expect(card).not.toContainText('Stream closed: 1 · Rows: 2 · Equal: 1');
  for(const control of ['wrong-example','wrong-file','wrong-mode','wrong-compiler']){
   await page.evaluate(c=>controlledAdvancedHost('ship-5','edited',c),control);
   await expect(card).toContainText('did not match the submitted source identity');await expect(card).toContainText('Unassociated raw response');await expect(card).toContainText('Unassociated program exit: 0');await expect(card).not.toContainText('Edited / current source');await expect(card).not.toContainText('source SHA-256');await expect(card).not.toContainText('Stream closed: 1 · Rows: 2 · Equal: 1');
   assert.equal(await card.locator('pre').nth(2).textContent(),actual.find(x=>x.example==='ship-5'&&x.variant==='edited').result.run.stdout);
  }
  for(const control of ['combined-draft','combined-route','combined-cancelled','combined-failed']){
   await page.evaluate(c=>controlledAdvancedHost('ship-5','edited',c),control);
   await expect(card).toContainText('Unassociated raw response');await expect(card).toContainText('Unassociated program exit: 0');
   await expect(card).not.toContainText('Edited / current source');await expect(card).not.toContainText('Earlier draft');await expect(card).not.toContainText('source SHA-256');await expect(card).not.toContainText('Program exit 0 · completed');await expect(card).not.toContainText('Stream closed: 1 · Rows: 2 · Equal: 1');
  }
  for(const control of ['early-cancelled','early-failed']){
   await page.evaluate(c=>controlledAdvancedHost('ship-5','edited',c),control);
   await expect(card).toContainText('Private request failure');await expect(card).not.toContainText('Edited / current source');await expect(card).not.toContainText('Earlier draft');await expect(card).not.toContainText('source SHA-256');await expect(card).not.toContainText('Stream closed: 1 · Rows: 2 · Equal: 1');
  }
  await page.evaluate(()=>controlledAdvancedHost('ship-5','edited','truncated'));
  await expect(card).toContainText('Captured output was truncated');await expect(card).not.toContainText('Stream closed: 1 · Rows: 2 · Equal: 1');
  await expect(page.locator('#linux-terminal iframe')).toHaveCount(0);assert.deepEqual(errors,[]);
  console.log('PASS actual Chromium controlled presentation of actual host receipts: recognized NE3, OS raw, NE6/7 CP raw, distinct stale/identity/truncated raw, combined mismatch precedence and early failure; no guest');
 }finally{if(browser)await browser.close();if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}fs.rmSync(temporary,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1});
