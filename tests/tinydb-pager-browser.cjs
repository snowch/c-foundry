const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  await page.goto(url+'#/part/6');const entry=page.getByRole('link',{name:'Continue your TinyDB project: checkpoints 4, 5 and 6'});await entry.focus();await page.keyboard.press('Enter');await page.waitForURL('**/#/capstone');
  const cap=page.locator('#capstone-view'),checkpoint=cap.locator('[aria-labelledby="tinydb-checkpoint-four"]');
  await expect(cap.getByRole('heading',{name:'4. Organize packed pages — available'})).toBeVisible();
  const disclosure=checkpoint.getByText('Compare pager prediction',{exact:true}),answer=checkpoint.getByText('Record lengths 16 and 26.',{exact:false});
  await expect(answer).toBeHidden();
  for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
   await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await disclosure.focus();await page.keyboard.press('Enter');await expect(answer).toBeVisible();await disclosure.tap();await expect(answer).toBeHidden();
  }
  const table=checkpoint.getByRole('table',{name:'Actual exact-fit fixture: one 64-byte page'});
  assert.equal(await table.locator('tbody tr').count(),5);await table.screenshot({path:'test-results/tinydb-pager-format.png'});
  const commands=await checkpoint.locator('pre').allTextContents();
  assert.ok(commands.some(c=>c.includes('1 * 64 + 57 = 121')));
  assert.ok(commands.includes('cd ~/work/c-foundry\nmake project PROJECT=tinydb\nmake project PROJECT=tinydb-query\nmake project PROJECT=tinydb-persistence\nmake project PROJECT=tinydb-pager'));
  assert.ok(commands.some(c=>['table.c','query.c','persistence.c','pager.c'].every(name=>c.includes('export_file ~/work/c-foundry/native/projects/tinydb/'+name))));
  assert.ok(commands.some(c=>c.includes('cp -i ~/pager.c')));
  await checkpoint.getByText('Separate checkpoint 4 references',{exact:true}).click();await expect(checkpoint.locator('pre').filter({hasText:'make project PROJECT=tinydb-pager REFERENCE=1'})).toBeVisible();
  await checkpoint.getByRole('link',{name:'organizing pages'}).click();await page.waitForURL('**/#/chapter/pages');await page.goBack();
  await expect(checkpoint).toBeVisible();
  await checkpoint.getByRole('link',{name:'Browser Linux'}).click();const tools=page.locator('#linux-source-tools');
  if(!await tools.evaluate(el=>el.open))await tools.locator(':scope > summary').click();
  const select=page.locator('#linux-source-file'),editor=page.locator('#linux-source-code'),source='native/projects/tinydb/pager.c';
  await page.waitForFunction(source=>Array.from(document.querySelector('#linux-source-file').options).some(o=>o.value===source),source);await select.selectOption(source);
  assert.equal(await editor.inputValue(),fs.readFileSync(source,'utf8'));
  const draft=(await editor.inputValue())+'\n/* retained synthetic pager draft */';await editor.fill(draft);
  const exported=page.waitForEvent('download');await page.locator('#linux-source-download').click();assert.equal(fs.readFileSync(await (await exported).path(),'utf8'),draft);
  await select.selectOption('native/projects/tinydb/persistence.c');await select.selectOption(source);assert.equal(await editor.inputValue(),draft);
  await page.goto(url+'#/capstone');await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await context.setOffline(true);await page.reload();await expect(checkpoint).toBeVisible();await disclosure.click();await expect(answer).toBeVisible();
  await checkpoint.getByRole('link',{name:'Browser Linux'}).click();if(!await tools.evaluate(el=>el.open))await tools.locator(':scope > summary').click();await select.selectOption(source);assert.equal(await editor.inputValue(),draft);
  assert.deepEqual(errors,[]);await context.close();console.log('PASS actual fourth TinyDB checkpoint, independent page layout, prediction, responsive/offline controls, four-module backup instructions and draft export');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
