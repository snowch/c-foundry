// Requires a full exact generated site (including candidate guest). No stubs.
const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),{createHash}=require('node:crypto');
const nativeDiagnostics=require('./native-guest-diagnostics.cjs');
const cases=[
 ['files-bytes/1','fseek(file, 0, SEEK_SET)','fseek(file, -1, SEEK_SET)','Read from stream: Ada','fseek reported: fseek:','Program exit 1'],
 ['typed-transactions/2','DB_TXN_INSERT,10,','DB_TXN_INSERT,42,','Ada: 90 · rows: 3','Ada: 91 · rows: 4','Program exit 0'],
 ['reliability/1','WORKERS=4','WORKERS=2','Completed updates: 4000','Completed updates: 2000','Program exit 0']
];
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
   // This is a fresh verified full offline copy, not an already active guest.
   await page.goto(url+'#/chapter/files-bytes/1');await expect(run).toBeEnabled();
   await page.evaluate(()=>navigator.serviceWorker.ready);
   await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
   await page.locator('#app-status-open').click();await page.locator('#download-update').click();
   await expect(page.locator('#version-status')).toContainText('Downloaded and ready',{timeout:480000});
   await page.locator('#app-status-close').click();await context.setOffline(true);await page.reload();
   await expect(page.locator('#linux-terminal iframe')).toHaveCount(0);
  }
  for(const width of offline?[390]:[390,768]){
   await page.setViewportSize({width,height:850});
   for(const [route,from,to,startText,editedText,exit] of cases){
    phase=route+' width '+width+' starter';
    const original=fs.readFileSync('native/examples/'+route.replace('/','-')+'/main.c','utf8');
    await page.goto(url+'#/chapter/'+route);await expect(run).toBeEnabled();
    // Restore only test draft; no shell or page switching throughout measured pair.
    if(await editor.inputValue()!==original)await editor.fill(original);
    await page.locator('[data-native-run="starter"]').tap();await noKeyboard();await expect(run).toBeEnabled({timeout:480000});
    await nativeDiagnostics.completedOutput(starter,startText);
    if(!recordedBoot){await nativeDiagnostics.readiness(page,phase);recordedBoot=true;}
    await expect(starter).toContainText('Program exit 0');
    await expect(starter).toContainText('Actual program output');
    await expect(page.locator('#linux-terminal iframe')).toHaveCount(1);
    assert.equal(new URL(page.url()).hash,'#/chapter/'+route);
    phase=route+' width '+width+' edited';
    await editor.fill(original.replace(from,to));
    await run.tap();await noKeyboard();await expect(run).toBeEnabled({timeout:480000});
    await nativeDiagnostics.completedOutput(current,editedText);
    await expect(current).toContainText(exit);
    await expect(starter).toContainText(startText);
    if(route==='files-bytes/1'){
     await expect(page.locator('[data-native-call-diagnostic]')).toContainText('fseek(file, -1, SEEK_SET): fseek:');
     await expect(current).toContainText('observed seek-error path');
     await expect(starter.locator('pre').nth(0)).toHaveText('Ada');
     await expect(starter.locator('pre').nth(1)).toHaveText('(empty)');
     await expect(current.locator('pre').nth(0)).toHaveText('(empty)');
     await expect(current.locator('pre').nth(1)).toContainText('fseek: Invalid argument');
    }
    if(route==='typed-transactions/2'){
     await expect(starter.locator('pre').nth(0)).toHaveText('duplicate=1 success=0 generation=0 score30=90 count=3 output=77');
     await expect(current.locator('pre').nth(0)).toHaveText('duplicate=0 success=1 generation=1 score30=91 count=4 output=1');
    }
    if(route==='reliability/1'){
     await expect(starter).toContainText('forced busy attempts: 1');
     await expect(current).toContainText('forced busy attempts: 1');
     assert.match(await current.textContent(),/observed busy attempts \(this schedule\): \d+/);
    }
    assert.equal(new URL(page.url()).hash,'#/chapter/'+route);
    await noKeyboard();
    console.log('PASS full guest live native pair '+route+' width '+width+'\n'+await starter.textContent()+'\n'+await current.textContent());
   }
  }
  await page.goto(url+'#/chapter/files-bytes/1');await expect(run).toBeEnabled();
  const edited=await editor.inputValue();await editor.fill(edited+'\n#error intentional_test_build_failure\n');await run.tap();await expect(run).toBeEnabled({timeout:480000});
  await nativeDiagnostics.completedOutput(current,'Build failed');await expect(current).toContainText('intentional_test_build_failure');
  await expect(current).not.toContainText('Program exit');
  await editor.fill(edited);await run.tap();await expect(run).toBeEnabled({timeout:480000});await nativeDiagnostics.completedOutput(current,'Program exit 1');
  await noKeyboard();
  phase='independent retained mutable source check';
  // Independent preservation check, after the measured in-lesson flows.
  // Opening the terminal here is test instrumentation, not a learner step.
  await page.locator('.native-example').getByRole('link',{name:'Open Browser Linux'}).click();
  const iframe=await page.locator('#linux-terminal iframe').elementHandle(),frame=await iframe.contentFrame();
  const paths=cases.map(([route])=>'native/examples/'+route.replace('/','-')+'/main.c');
  await frame.locator('#terminal-command').fill('cd /root/work/c-foundry && sha256sum '+paths.join(' ')+' && echo NATIVE_PILOT_WORKSPACE_VERIFIED');
  await frame.locator('#send-command').tap();
  await frame.waitForFunction(()=>foundryLinux.getTranscript().includes('\nNATIVE_PILOT_WORKSPACE_VERIFIED\r\n'),null,{timeout:90000});
  const transcript=(await frame.evaluate(()=>foundryLinux.getTranscript())).replaceAll('\r','');
  for(const path of paths){
   const hash=createHash('sha256').update(fs.readFileSync(path)).digest('hex');
   assert.ok(transcript.includes(hash+'  '+path),path+' mutable guest source was unexpectedly replaced');
  }
  console.log('PASS mutable guest source tree unchanged after pilot runs'+(offline?' in fresh saved offline copy':''));
  assert.deepEqual(errors,[]);
 }catch(error){
  if(page)try{await nativeDiagnostics.capture(page,phase,events);}catch(diagnosticError){console.error('NATIVE_GUEST_FAILURE_DIAGNOSTIC_ERROR '+String(diagnosticError.message).slice(0,300));}
  throw error;
 }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
