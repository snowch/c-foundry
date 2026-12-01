const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  await page.goto(url+'#/course');await page.locator('.course-offline-note a').tap();
  const setup=page.locator('#setup-view');await expect(setup).toBeVisible();await expect(setup.locator('h1')).toBeFocused();
  for(const theme of ['light','dark'])for(const width of [320,390,768,1280]){
   await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,width+' '+theme+' setup overflow');
   await expect(setup.getByRole('heading',{name:'Save an offline copy before disconnecting'})).toBeVisible();
  }
  await expect(setup).toContainText('Save offline copy');await expect(setup).toContainText('Downloaded and ready to use offline');
  await expect(setup).toContainText('32-bit pointers');await expect(setup).toContainText('1 GiB');await expect(setup).toContainText('not a complete offline runtime');
  await expect(setup).toContainText('32 MiB (33,554,432 bytes)');await expect(setup).toContainText('c-foundry-work.tar.gz');await expect(setup).toContainText('Upload and save files');await expect(setup).toContainText('Upload files to Linux');await expect(setup).toContainText('Uploading files to Linux…');await expect(setup).toContainText('ls -l ~/c-foundry-work.tar.gz');await expect(setup).toContainText('upload message alone does not verify restoration');
  await page.locator('#app-status-open').click();await expect(page.locator('#download-update')).toHaveText('Save offline copy',{timeout:120000});await page.locator('#app-status-close').click();
  await setup.getByRole('link',{name:'Man (3)'}).click();assert.equal(new URL(page.url()).hash,'#/manual/3');await expect(page.locator('#manual-section-filter')).toHaveValue('3');await page.goBack();
  await setup.getByRole('link',{name:'Browser Linux'}).click();await expect(page.locator('#linux-start')).toBeVisible();
  await expect(page.locator('[data-linux-copy="linux-command"]')).toHaveText('Run lab in Linux');
  await expect(page.locator('#linux-source-tools > summary')).toHaveText('Edit a course file in this browser');
  await expect(page.locator('[data-linux-copy="linux-save"]')).toHaveText('Export work archive');
  await expect(page.locator('.linux-backup details > summary')).toHaveText('Restore a downloaded work backup');
  await page.locator('.linux-backup details > summary').click();await expect(page.locator('.linux-backup')).toContainText('32 MiB');await expect(page.locator('.linux-backup')).toContainText('separate folder');await expect(page.locator('.linux-backup')).toContainText('verify that your edited files and data are present');
  assert.equal(await page.locator('#linux-terminal iframe').count(),0,'opening setup/guest route must not start guest without action');
  await page.goBack();
  await setup.getByRole('link',{name:'command workspace'}).click();assert.equal(new URL(page.url()).hash,'#/workspace');await expect(page.locator('#workspace-view')).toBeVisible();
  await page.goBack();await setup.getByRole('link',{name:'Finding and reading C documentation'}).click();assert.equal(new URL(page.url()).hash,'#/chapter/first-program/6');
  await page.goBack();await setup.getByRole('link',{name:'ThreadSanitizer is optional reading'}).click();assert.equal(new URL(page.url()).hash,'#/tools/threadsanitizer');
  await page.goto(url+'#/chapter/first-program/1');const draft='// retained across setup\nint main(void){return 0;}';await page.locator('#editor').fill(draft);
  await page.goto(url+'#/setup');await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await context.setOffline(true);await page.reload();await expect(setup).toBeVisible();await setup.getByRole('link',{name:'Man (3)'}).click();await expect(page.locator('#manual-section-filter')).toHaveValue('3');
  await page.goto(url+'#/chapter/first-program/1');await expect(page.locator('#editor')).toHaveValue(draft);
  assert.deepEqual(errors,[]);await context.close();console.log('PASS actual setup wayfinding, runtime/control labels, four widths/two themes, on-demand guest, offline shell/manual and retained draft');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().then(()=>require('./linux-source-editor-browser.cjs')()).catch(e=>{console.error(e);process.exitCode=1});
