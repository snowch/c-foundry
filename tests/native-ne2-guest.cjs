// Actual full candidate guest only. Never substitutes host or mocked results.
const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),{createHash}=require('node:crypto'),cases=require('./native-ne2-cases.json');
const diagnostics=require('./native-guest-diagnostics.cjs');
const offline=process.argv.includes('--offline');
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 let page,phase='initial setup',events=[],recorded=false;
 try{
  const context=await browser.newContext({viewport:{width:390,height:850},hasTouch:true,acceptDownloads:true});page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));events=diagnostics.attach(page);
  const panel=page.locator('[data-native-pilot]'),edit=page.locator('#native-pilot-source'),run=panel.locator('[data-native-run="current"]'),startRun=panel.locator('[data-native-run="starter"]'),starter=panel.locator('[data-native-result="starter"]'),current=panel.locator('[data-native-result="current"]');
  const path=c=>'native/examples/'+c.route.replace('/','-')+'/main.c';
  const noKeyboard=async()=>{assert.notEqual(await page.evaluate(()=>document.activeElement?.id),'native-pilot-source');assert.notEqual(await page.evaluate(()=>document.activeElement?.tagName),'IFRAME');};
  const output=async(card,want,button,route)=>{
   await button.tap();await noKeyboard();await expect(run).toBeEnabled({timeout:480000});
   await diagnostics.completedOutput(card,'Program exit 0');
   assert.equal((await card.locator('pre').nth(0).textContent()).trim(),want,phase);
   await expect(card.locator('pre').nth(1)).toHaveText('(empty)');
   assert.equal(new URL(page.url()).hash,'#/chapter/'+route);await expect(page.locator('#linux-terminal iframe')).toHaveCount(1);
   if(!recorded){await diagnostics.readiness(page,phase);recorded=true;}
  };
  if(offline){
   phase='save fresh full offline site';await page.goto(url+'#/chapter/persistence/3');await expect(run).toBeEnabled();await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
   await page.locator('#app-status-open').click();await page.locator('#download-update').click();await expect(page.locator('#version-status')).toContainText('Downloaded and ready',{timeout:480000});await page.locator('#app-status-close').click();await context.setOffline(true);await page.reload();await expect(page.locator('#linux-terminal iframe')).toHaveCount(0);
  }
  for(const width of offline?[390]:[390,768]){
   await page.setViewportSize({width,height:850});
   for(const c of cases){
    phase=c.route+' width '+width+' starter';await page.goto(url+'#/chapter/'+c.route);await expect(run).toBeEnabled();const original=fs.readFileSync(path(c),'utf8'),changed=original.replace(c.from,c.to);
    if(c.route==='concurrent-storage/2'){
     const pick=panel.locator('[data-native-file]');await pick.selectOption('queue.h');await expect(run).toBeEnabled();await edit.fill(fs.readFileSync('native/examples/concurrent-storage-2/queue.h','utf8'));await pick.selectOption('main.c');await expect(run).toBeEnabled();
    }
    if(await edit.inputValue()!==original)await edit.fill(original);
    if(c.route==='concurrent-storage/1')await panel.locator('[data-native-compiler]').selectOption('gcc');
    await output(starter,c.starter,startRun,c.route);
    phase=c.route+' width '+width+' current';await edit.fill(changed);await output(current,c.edited,run,c.route);
    await expect(starter).toContainText('Program exit 0');
    if(c.route==='concurrent-storage/1'){
     phase='47.1 compiler GCC and Clang width '+width;const choice=panel.locator('[data-native-compiler]');
     const gcc=await current.textContent();assert.match(gcc,/Compiler: gcc — .+/);await choice.selectOption('clang');
     await output(starter,c.starter,startRun,c.route);await output(current,c.edited,run,c.route);await expect(current).toContainText('Compiler: clang —');const clang=await current.textContent();
     await choice.selectOption('gcc');assert.equal(await current.textContent(),gcc);await choice.selectOption('clang');assert.equal(await current.textContent(),clang);
     await edit.fill('not valid C');await run.tap();await expect(run).toBeEnabled({timeout:480000});await diagnostics.completedOutput(current,'Build failed');await expect(current).not.toContainText('Program exit');
     await edit.fill(changed);await output(current,c.edited,run,c.route);await choice.selectOption('gcc');assert.equal(await current.textContent(),gcc);
    }
    if(c.route==='concurrent-storage/2'){
     phase='47.2 combined header/main and compile failure width '+width;const picker=panel.locator('[data-native-file]'),header=fs.readFileSync('native/examples/concurrent-storage-2/queue.h','utf8');
     await picker.selectOption('queue.h');await expect(run).toBeEnabled();await edit.fill(header.replace('WORK_CAP = 4','WORK_CAP = 3'));
     await output(current,'capacity=3 caller=12 closed_rejected=1\ncopied=7 original_admitted=1\nremaining_ids=1,2\ndrained=3 closed_empty_preserved=1',run,c.route);
     await edit.fill(header.replace('WORK_CAP = 4','WORK_CAP = 0'));await run.tap();await expect(run).toBeEnabled({timeout:480000});await diagnostics.completedOutput(current,'Build failed');await expect(current).toContainText('queue capacity must be positive');
     await edit.fill(header.replace('WORK_CAP = 4','WORK_CAP = 1'));await output(current,'capacity=1 caller=12 closed_rejected=1\ncopied=7 original_admitted=1\nremaining_ids=\ndrained=1 closed_empty_preserved=1',run,c.route);
     await picker.selectOption('main.c');await expect(edit).toHaveValue(changed);
    }
    if(c.route==='maintenance/2'){
     phase='72.2 actual retained files and independent checker width '+width;
     const rows=panel.locator('[data-native-receipt]');const initialId=await rows.nth(1).getAttribute('data-native-receipt'),editedId=await rows.nth(0).getAttribute('data-native-receipt');
     assert.notEqual(initialId,editedId);const initial=panel.locator('[data-native-receipt="'+initialId+'"]'),edited=panel.locator('[data-native-receipt="'+editedId+'"]');
     await initial.locator('[data-native-view]').click();await expect(initial).toContainText('checkpoint.db · 16 bytes');await expect(initial).toContainText('wal.log · 0 bytes');await expect(initial).toContainText('53 4e 50 31 03 00 00 00 00 00 00 00 0a 00 00 00');await expect(initial).toContainText('checkpoint.tmp: absent');
     const transfer=page.waitForEvent('download');await initial.getByRole('button',{name:'Download checkpoint.db'}).click();const download=await transfer;assert.equal(download.suggestedFilename(),initialId+'-checkpoint.db');assert.deepEqual(fs.readFileSync(await download.path()),Buffer.from('534e503103000000000000000a000000','hex'));
     await edited.locator('[data-native-view]').click();await expect(edited).toContainText('53 4e 50 31 03 00 00 00 00 00 00 00 11 00 00 00');
     const verify=async(row,value,wal,want)=>{
      await row.getByLabel('Your predicted checkpoint value').fill(String(value));await row.getByLabel('Your predicted WAL byte length').selectOption(String(wal));await row.locator('[data-native-verify]').tap();await expect(run).toBeEnabled({timeout:480000});await diagnostics.completedOutput(row,want);
     };
     await verify(initial,10,0,'Checker exit 0');
     const initialOutput=initial.locator('[data-native-checker-output]'),initialRaw=await initialOutput.locator('pre').nth(0).textContent();
     await initial.getByLabel('Your predicted checkpoint value').fill('17');
     await expect(initialOutput).toContainText('current predictions not verified');await expect(initialOutput).not.toContainText('passed for submitted predictions');
     assert.equal(await initialOutput.locator('pre').nth(0).textContent(),initialRaw);
     await initial.getByLabel('Your predicted checkpoint value').fill('10');
     await initial.getByLabel('Your predicted WAL byte length').selectOption('7');
     await expect(initialOutput).toContainText('current predictions not verified');await expect(initialOutput).not.toContainText('passed for submitted predictions');
     await initial.getByLabel('Your predicted WAL byte length').selectOption('0');
     await verify(edited,10,0,'Checker exit 1');await verify(edited,17,0,'Checker exit 0');
     await edit.fill(changed.replace('retain_log=false','retain_log=true'));await output(current,'checkpoint=17 applied_lsn=3 wal_bytes=7 wal_truncated=0',run,c.route);
     const retained=rows.nth(0);await retained.locator('[data-native-view]').click();await expect(retained).toContainText('6f 6c 64 2d 6c 6f 67');await verify(retained,17,7,'Checker exit 0');await verify(initial,10,0,'Checker exit 0');
     assert.ok(await rows.count()<=4);assert.equal(new URL(page.url()).hash,'#/chapter/maintenance/2');
    }
    console.log('PASS actual v4 guest '+c.route+' width '+width+'\n'+await starter.textContent()+'\n'+await current.textContent());
   }
  }
  phase='independent preserved mutable source and checkpoint path check';
  await page.locator('.native-example').getByRole('link',{name:'Open Browser Linux'}).click();
  const frame=await (await page.locator('#linux-terminal iframe').elementHandle()).contentFrame();
  const paths=cases.map(path).concat(['native/examples/concurrent-storage-2/queue.h','native/examples/concurrent-storage-2/queue.c']);
  await frame.locator('#terminal-command').fill('cd /root/work/c-foundry && sha256sum '+paths.join(' ')+' && for f in checkpoint.db wal.log checkpoint.tmp; do test ! -e "$f" || exit 1; done && echo NATIVE_NE2_WORKSPACE_VERIFIED');
  await frame.locator('#send-command').tap();await frame.waitForFunction(()=>foundryLinux.getTranscript().includes('\nNATIVE_NE2_WORKSPACE_VERIFIED\r\n'),null,{timeout:90000});
  const transcript=(await frame.evaluate(()=>foundryLinux.getTranscript())).replaceAll('\r','');
  for(const p of paths)assert.ok(transcript.includes(createHash('sha256').update(fs.readFileSync(p)).digest('hex')+'  '+p),p+' changed');
  assert.deepEqual(errors,[]);console.log('PASS actual v4 guest mutable workspace preserved, all nine routes'+(offline?' fresh full offline':' online'));
 }catch(error){if(page)try{await diagnostics.capture(page,phase,events);}catch(e){console.error('NATIVE_GUEST_FAILURE_DIAGNOSTIC_ERROR '+String(e.message).slice(0,300));}throw error;}
 finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
