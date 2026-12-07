// Exact full guest only. No mocked transport or native outputs.
const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),{createHash}=require('node:crypto'),cases=require('./native-rollout-cases.json');
const nativeDiagnostics=require('./native-guest-diagnostics.cjs');
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 let page,events=[],phase='initial setup',recordedBoot=false;
 try{
  const context=await browser.newContext({viewport:{width:390,height:800},hasTouch:true,acceptDownloads:true});page=await context.newPage();const errors=[];events=nativeDiagnostics.attach(page);
  page.on('pageerror',error=>errors.push(error.message));
  const editor=page.locator('[data-native-pilot] textarea'),run=page.locator('[data-native-run="current"]'),starter=page.locator('[data-native-result="starter"]'),current=page.locator('[data-native-result="current"]');
  const noKeyboard=async()=>{
   assert.notEqual(await page.evaluate(()=>document.activeElement?.id),'native-pilot-source');
   assert.notEqual(await page.evaluate(()=>document.activeElement?.tagName),'IFRAME');
  };
  const offline=process.argv.includes('--offline');
  if(offline){phase='save full offline copy and fresh restart';
   await page.goto(url+'#/chapter/os-mapping/1');await expect(run).toBeEnabled();
   await page.evaluate(()=>navigator.serviceWorker.ready);
   await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
   await page.locator('#app-status-open').click();await page.locator('#download-update').click();
   await expect(page.locator('#version-status')).toContainText('Downloaded and ready',{timeout:480000});
   await page.locator('#app-status-close').click();await context.setOffline(true);await page.reload();
   await expect(page.locator('#linux-terminal iframe')).toHaveCount(0);
  }
  for(const width of offline?[390]:[390,768]){
   await page.setViewportSize({width,height:850});
   for(const c of cases){
    phase=c.route+' width '+width+' starter';
    const original=fs.readFileSync('native/examples/'+c.route.replace('/','-')+'/'+c.file,'utf8');
    await page.goto(url+'#/chapter/'+c.route);await expect(run).toBeEnabled();
    await expect(page.locator('[data-native-pilot] label')).toHaveText('Editable '+c.file);
    if(await editor.inputValue()!==original)await editor.fill(original);
    await page.locator('[data-native-run="starter"]').tap();await noKeyboard();await expect(run).toBeEnabled({timeout:480000});
    await nativeDiagnostics.completedOutput(starter,c.starterSummary);
    if(!recordedBoot){await nativeDiagnostics.readiness(page,phase);recordedBoot=true;}await expect(starter).toContainText('Program exit 0');
    assert.equal((await starter.locator('pre').nth(0).textContent()).trim(),c.starter);
    await expect(starter.locator('pre').nth(1)).toHaveText('(empty)');
    assert.equal(new URL(page.url()).hash,'#/chapter/'+c.route);
    phase=c.route+' width '+width+' edited';
    await editor.fill(original.replace(c.from,c.to));await run.tap();await noKeyboard();await expect(run).toBeEnabled({timeout:480000});
    await nativeDiagnostics.completedOutput(current,c.editedSummary);await expect(current).toContainText('Program exit 0');
    assert.equal((await current.locator('pre').nth(0).textContent()).trim(),c.edited);
    await expect(current.locator('pre').nth(1)).toHaveText('(empty)');
    await nativeDiagnostics.completedOutput(starter,c.starterSummary);
    assert.equal(new URL(page.url()).hash,'#/chapter/'+c.route);
    await expect(page.locator('#linux-terminal iframe')).toHaveCount(1);await noKeyboard();
    console.log('PASS actual full guest '+c.route+' '+c.file+' width '+width+'\n'+await starter.textContent()+'\n'+await current.textContent());
   }
  }
  phase='queue header capacity-one/zero/repair';
  // Explicit header rebuild and compiler failure/repair in this lesson only.
  const queue=cases.find(c=>c.file==='queue.h'),path='native/examples/coordination-2/queue.h';
  await page.goto(url+'#/chapter/'+queue.route);await expect(run).toBeEnabled();
  const original=fs.readFileSync(path,'utf8');
  await editor.fill(original.replace(queue.from,'WORK_CAP = 1'));await run.tap();await expect(run).toBeEnabled({timeout:480000});
  await nativeDiagnostics.completedOutput(current,'Capacity: 1 · received: 8 · FIFO flag: 1 · sum: 36');
  assert.equal((await current.locator('pre').nth(0).textContent()).trim(),queue.edited.replace('capacity=3','capacity=1'));
  await editor.fill(original.replace(queue.from,'WORK_CAP = 0'));await run.tap();await expect(run).toBeEnabled({timeout:480000});
  await nativeDiagnostics.completedOutput(current,'Build failed');await expect(current).toContainText('queue capacity must be positive');await expect(current).not.toContainText('Program exit');
  await editor.fill(original.replace(queue.from,queue.to));await run.tap();await expect(run).toBeEnabled({timeout:480000});
  await nativeDiagnostics.completedOutput(current,queue.editedSummary);await expect(current).toContainText('Program exit 0');
  assert.equal(new URL(page.url()).hash,'#/chapter/'+queue.route);await noKeyboard();
  phase='independent retained mutable source check';
  // Independent workspace preservation instrumentation after lesson flows.
  await page.locator('.native-example').getByRole('link',{name:'Open Browser Linux'}).click();
  const frame=await (await page.locator('#linux-terminal iframe').elementHandle()).contentFrame();
  const paths=cases.map(c=>'native/examples/'+c.route.replace('/','-')+'/'+c.file).concat(['native/examples/coordination-2/main.c','native/examples/coordination-2/queue.c']);
  await frame.locator('#terminal-command').fill('cd /root/work/c-foundry && sha256sum '+paths.join(' ')+' && echo NATIVE_ROLLOUT_WORKSPACE_VERIFIED');
  await frame.locator('#send-command').tap();
  await frame.waitForFunction(()=>foundryLinux.getTranscript().includes('\nNATIVE_ROLLOUT_WORKSPACE_VERIFIED\r\n'),null,{timeout:90000});
  const transcript=(await frame.evaluate(()=>foundryLinux.getTranscript())).replaceAll('\r','');
  for(const path of paths){
   const digest=createHash('sha256').update(fs.readFileSync(path)).digest('hex');
   assert.ok(transcript.includes(digest+'  '+path),path+' mutable guest source unexpectedly changed');
  }
  console.log('PASS private header rebuild/compile failure/repair and original mutable guest source tree preserved'+(offline?' in fresh offline guest':''));
  assert.deepEqual(errors,[]);
 }catch(error){
  if(page)try{await nativeDiagnostics.capture(page,phase,events);}catch(diagnosticError){console.error('NATIVE_GUEST_FAILURE_DIAGNOSTIC_ERROR '+String(diagnosticError.message).slice(0,300));}
  throw error;
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
