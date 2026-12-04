const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try {
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true}),page=await context.newPage(),other=await context.newPage(),errors=[];
  for(const p of [page,other])p.on('pageerror',e=>errors.push(e.message));
  const cases=[['1','parent=3 bytes=4 message=C17! child_status=7',1],['2','child_status=9 exec_demo_ok=1',0]];
  for(const [id,output,correct] of cases){
   const route=url+'#/chapter/os-processes/'+id;
   await page.goto(route);await other.goto(route);
   const root=page.locator('.topic-content');
   await expect(root).toBeVisible();await expect(root.locator('.original-output')).not.toHaveAttribute('open','');
   await expect(root.locator('.coding-panel')).toHaveCount(0);
   const source=root.locator('.native-source');await source.locator('summary').click();
   assert.equal(await source.locator('pre code').textContent(),fs.readFileSync('native/examples/os-processes-'+id+'/main.c','utf8'));
   await root.locator('.original-output summary').tap();await expect(root.locator('.original-output pre')).toHaveText(output);
   await page.locator('input[name="topic-check"][value="'+(correct===0?1:0)+'"]').check();await page.locator('[data-topic-check]').click();
   await expect(page.locator('#topic-feedback')).toContainText('Not quite.');await expect(other.locator('[data-advanced-transfer]')).toHaveText('No transfer check recorded.');
   await page.locator('input[name="topic-check"][value="'+correct+'"]').focus();await page.keyboard.press('Space');
   await page.locator('[data-topic-check]').focus();await page.keyboard.press('Enter');
   await expect(other.locator('[data-advanced-transfer]')).toHaveText('Transfer checked previously in this browser.');
   await expect(page.locator('[data-lesson-complete]')).not.toBeChecked();
   await page.reload();await expect(page.locator('[data-advanced-transfer]')).toHaveText('Transfer checked previously in this browser.');
   await page.getByRole('link',{name:'Open Browser Linux'}).click();
   await expect(page.locator('#linux-command')).toHaveText('make example EXAMPLE=os-processes-'+id+' RUN_ONLY=1');assert.equal(await page.locator('iframe').count(),0);
  }
  await page.goto(url+'#/chapter/os-processes/1');
  for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
   await page.setViewportSize({width,height:900});await page.emulateMedia({colorScheme:theme});
   const table=page.locator('.topic-content table').first();await expect(table).toBeVisible();await expect(table.locator('caption')).toHaveText('Three independent observations');
   assert.deepEqual(await table.locator('tbody tr').allTextContents(),['Parent valueParent local object3','MessagePipe bytesC17!','Statuswaitpid and WEXITSTATUS7']);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal document overflow at '+width);
  }
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await context.setOffline(true);await page.reload();await expect(page.locator('[data-advanced-transfer]')).toHaveText('Transfer checked previously in this browser.');
  await page.goto(url+'#/chapter/os-processes/practice');await expect(page.locator('.practice-content')).toBeVisible();await expect(page.locator('.practice-content')).toContainText('check_os_processes.py');
  await expect(page.locator('[data-project-complete]')).not.toBeChecked();assert.deepEqual(errors,[]);
  await context.close();console.log('PASS E2 process routes, exact native source/command, independent transfer, responsive table and offline practice');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(error=>{console.error(error);process.exitCode=1});
