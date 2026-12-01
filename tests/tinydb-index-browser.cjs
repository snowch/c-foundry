const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  await page.goto(url+'#/part/6');const entry=page.getByRole('link',{name:'Continue your TinyDB project: checkpoints 4, 5 and 6'});await entry.focus();await page.keyboard.press('Enter');await page.waitForURL('**/#/capstone');
  const cap=page.locator('#capstone-view'),checkpoint=cap.locator('[aria-labelledby="tinydb-checkpoint-five"]');
  await expect(cap.getByRole('heading',{name:'5. Find rows by key — available'})).toBeVisible();
  const disclosure=checkpoint.getByText('Compare index prediction',{exact:true}),answer=checkpoint.getByText('The range [20, 50] yields',{exact:false});
  await expect(answer).toBeHidden();
  for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
   await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await disclosure.focus();await page.keyboard.press('Enter');await expect(answer).toBeVisible();await disclosure.tap();await expect(answer).toBeHidden();
  }
  const table=checkpoint.getByRole('table',{name:'Independent fixture after all nine inserts'});
  await disclosure.click();
  assert.deepEqual(await table.locator('tbody tr').evaluateAll(rows=>rows.map(row=>[...row.cells].map(cell=>cell.textContent))),[['5','5, 10, 20','6, 1, 3'],['30','30, 35, 40','0, 8, 4'],['45','45, 50, 60','7, 2, 5']]);
  const transfer=checkpoint.getByText('Compare range prediction',{exact:true});
  const transferAnswer=checkpoint.getByText('Routing 21 starts at minimum 5.',{exact:false});
  await expect(transferAnswer).toBeHidden();await transfer.click();await expect(transferAnswer).toContainText('page 7, slot 0');
  const commands=await checkpoint.locator('pre').allTextContents();
  assert.ok(commands.includes('cd ~/work/c-foundry\nmake project PROJECT=tinydb\nmake project PROJECT=tinydb-query\nmake project PROJECT=tinydb-persistence\nmake project PROJECT=tinydb-pager\nmake project PROJECT=tinydb-index'));
  assert.ok(commands.some(c=>['table.c','query.c','persistence.c','pager.c','index.c'].every(name=>c.includes('export_file ~/work/c-foundry/native/projects/tinydb/'+name))));
  await checkpoint.getByText('Separate checkpoint 5 references',{exact:true}).click();await expect(checkpoint.locator('pre').filter({hasText:'make project PROJECT=tinydb-index REFERENCE=1'})).toBeVisible();
  await checkpoint.getByRole('link',{name:'Chapter 27 on B+ trees'}).click();await page.waitForURL('**/#/chapter/bplus-trees');await page.goBack();
  await expect(checkpoint).toBeVisible();
  await checkpoint.getByRole('link',{name:'Browser Linux'}).click();const tools=page.locator('#linux-source-tools');
  if(!await tools.evaluate(el=>el.open))await tools.locator(':scope > summary').click();
  const select=page.locator('#linux-source-file'),editor=page.locator('#linux-source-code'),source='native/projects/tinydb/index.c';
  await page.waitForFunction(source=>Array.from(document.querySelector('#linux-source-file').options).some(o=>o.value===source),source);await select.selectOption(source);
  assert.equal(await editor.inputValue(),fs.readFileSync(source,'utf8'));
  const draft=(await editor.inputValue())+'\n/* retained synthetic index draft */';await editor.fill(draft);
  const exported=page.waitForEvent('download');await page.locator('#linux-source-download').click();assert.equal(fs.readFileSync(await (await exported).path(),'utf8'),draft);
  await select.selectOption('native/projects/tinydb/pager.c');await select.selectOption(source);assert.equal(await editor.inputValue(),draft);
  await page.goto(url+'#/capstone');await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await context.setOffline(true);await page.reload();await expect(checkpoint).toBeVisible();await disclosure.click();await expect(answer).toBeVisible();
  await checkpoint.getByRole('link',{name:'Browser Linux'}).click();if(!await tools.evaluate(el=>el.open))await tools.locator(':scope > summary').click();await select.selectOption(source);assert.equal(await editor.inputValue(),draft);
  assert.deepEqual(errors,[]);await context.close();console.log('PASS actual TinyDB checkpoint 5, independent key/locator and range predictions, responsive/offline controls, five-module backup guidance and draft export');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
