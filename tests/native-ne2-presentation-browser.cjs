// Real Chromium source-only presentation of independently measured host receipts.
// No guest boot, no mocked program success, no source submission. A detached
// presentation fixture uses the exact production render functions and inputs.
const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFileSync}=require('node:child_process');
(async()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'native-ne2-presentation-'));
 let server,browser;
 try{
  const evidencePath=process.argv[2]||path.join(tmp,'actual-host.json');
  if(!process.argv[2])execFileSync('node',['tests/native-ne2-summary.cjs',evidencePath],{stdio:'inherit'});
  const evidence=JSON.parse(fs.readFileSync(evidencePath,'utf8'));
  const source=fs.readFileSync('dist/browser-linux.js','utf8'),slice=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i);assert.ok(i>=0&&j>i);return source.slice(i,j);};
  const code=slice('  function pilotSummary(','  function validPilotResult(')+
   slice('  function checkerReceiptBound(','  async function verifyNativeIdentity(')+
   slice('  function renderArtifactHistory(','  function pilotPanel(');
  const started=await start({root:'.build/site'});server=started.server;
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
  const context=await browser.newContext({viewport:{width:390,height:850},hasTouch:true}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(started.url+'#/chapter/maintenance/2');await expect(page.locator('[data-native-run="current"]')).toBeEnabled();
  await page.evaluate(({code,evidence})=>{
   const fixture=document.createElement('section');fixture.id='host-presentation-fixture';
   fixture.innerHTML='<h2>Controlled presentation of actual host-native receipts — not guest evidence</h2><section data-native-result="current"></section><section data-native-artifact-history></section>';
   document.body.append(fixture);
   const configure=new Function('fixture','evidence', `
      const ne2=window.nativeNE2,advanced=window.nativeAdvancedRoutes||{};
      const runPilot=()=>{throw Error('Controlled presentation must never submit a guest run');};
      const pilotProgress={},renderPilot=()=>{},pilotPanel=()=>null;
      ${code}
      const c=evidence.checker,record={id:c.run.id,mode:c.run.mode,sha:c.run.executedSourceSha256,files:c.run.artifacts.files,absent:c.run.artifacts.absent,unavailable:c.run.artifacts.unavailable,value:'17',wal:'7',view:false,check:{result:c.good,binding:c.binding,message:'Actual host checker receipt; presentation only.'}};
      const state={history:[record],busy:false};
      renderArtifactHistory(fixture,state);
      window.controlledHostPresentation={
       program(label,mutate=false){
        const r=structuredClone(evidence.counterexamples[label]);
        if(mutate)delete r.run.cancelled;
        pilotResult(fixture,'concurrent-storage-1','current',{source:'host fixture',result:r},'host fixture','original',{});
       },
       checker(kind){
        const r=structuredClone(c.good),binding=structuredClone(c.binding);
        if(kind==='truncated')r.check.stdoutTruncated=true;
        if(kind==='malformed')delete r.check.stderrTruncated;
        if(kind==='wrong'){Object.assign(r,c.wrong);binding.requestId=c.wrong.id;binding.expectedWalBytes=0;}
        if(kind==='cancelled'){Object.assign(r,c.cancelled);binding.requestId=c.cancelled.id;}
        record.value='17';record.wal=kind==='wrong'?'0':'7';record.check={result:r,binding,message:'Controlled presentation of actual host receipt'+(kind==='truncated'||kind==='malformed'?' with one shape-only mutation':'')};
        renderArtifactHistory(fixture,state);
       }
      };
   `);
   configure(fixture,evidence);
  },{code,evidence});
  const fixture=page.locator('#host-presentation-fixture'),row=fixture.locator('[data-native-receipt]'),out=row.locator('[data-native-checker-output]');
  await expect(out).toContainText('Checker exit 0 · passed for submitted predictions');
  await expect(out).toContainText('value 17, WAL 7 bytes');
  const raw=await out.locator('pre').nth(0).textContent();assert.equal(raw,evidence.checker.good.check.stdout);
  const value=row.getByLabel('Your predicted checkpoint value'),wal=row.getByLabel('Your predicted WAL byte length');
  await value.fill('31');
  await expect(out).toContainText('Prior checker exit 0 · current predictions not verified');
  await expect(out).not.toContainText('passed for submitted predictions');assert.equal(await out.locator('pre').nth(0).textContent(),raw);
  assert.equal(await value.evaluate(el=>el===document.activeElement),true,'prediction edit keeps keyboard focus');
  await value.fill('17');await wal.selectOption('0');
  await expect(out).toContainText('Prior checker exit 0 · current predictions not verified');
  await expect(out).not.toContainText('passed for submitted predictions');assert.equal(await out.locator('pre').nth(0).textContent(),raw);
  await wal.selectOption('7');await expect(out).toContainText('Checker exit 0 · passed for submitted predictions');
  console.log('PASS actual Chromium source-only changed value/WAL immediately marks actual prior checker receipt stale, preserves raw output and focus');
  for(const [kind,want] of [['truncated','incomplete truncated checker output'],['malformed','Malformed or contradictory checker receipt'],['wrong','mismatch or checker failure'],['cancelled','Checker cancelled']]){
   await page.evaluate(k=>window.controlledHostPresentation.checker(k),kind);
   await expect(out).toContainText(want);await expect(out).not.toContainText('passed for submitted predictions');
   await expect(out.locator('pre')).toHaveCount(2);
   if(kind==='truncated')await expect(out).toContainText('stdout (first 64 KiB; truncated)');
   if(kind==='malformed')await expect(out).toContainText('stderr (capture completeness unknown)');
   console.log('PASS actual Chromium source-only checker raw presentation '+kind+' (host receipt / shape control only)');
  }
  const card=fixture.locator('[data-native-result="current"]');
  for(const [label,exit] of [['extra-nonzero',7],['extra-zero',0],['recognized-nonzero',7]]){
   await page.evaluate(l=>window.controlledHostPresentation.program(l),label);
   await expect(card).toContainText('No lesson-specific summary');await expect(card).toContainText('Program exit '+exit);
   await expect(card).not.toContainText('Joined result: 42');
   assert.equal(await card.locator('pre').nth(0).textContent(),evidence.counterexamples[label].run.stdout);
  }
  await page.evaluate(()=>window.controlledHostPresentation.program('extra-zero',true));
  await expect(card).toContainText('Malformed or contradictory run receipt');await expect(card).not.toContainText('Joined result: 42');
  assert.equal(await card.locator('pre').nth(2).textContent(),evidence.counterexamples['extra-zero'].run.stdout);
  await expect(page.locator('#linux-terminal iframe')).toHaveCount(0);assert.deepEqual(errors,[]);
  console.log('PASS actual Chromium source-only raw output for three measured host counterexamples and malformed capture; no guest submitted');
 }finally{
  if(browser)await browser.close();if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}
  fs.rmSync(tmp,{recursive:true,force:true});
 }
})().catch(e=>{console.error(e);process.exitCode=1});
