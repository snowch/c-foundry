const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  await page.goto(url+'#/part/6');const entry=page.getByRole('link',{name:'Continue your TinyDB project'});await entry.focus();await page.keyboard.press('Enter');await page.waitForURL('**/#/capstone');
  const cap=page.locator('#capstone-view'),checkpoint=cap.locator('[aria-labelledby="tinydb-checkpoint-six"]');
  await expect(cap.getByRole('heading',{name:'6. Choose a row access path — available'})).toBeVisible();
  const disclosure=checkpoint.getByText('Compare plan predictions',{exact:true}),answer=checkpoint.getByText('Both forced paths must return',{exact:false});
  await expect(answer).toBeHidden();
  for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
   await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await disclosure.focus();await page.keyboard.press('Enter');await expect(answer).toBeVisible();await disclosure.tap();await expect(answer).toBeHidden();
  }
  const table=checkpoint.getByRole('table',{name:'Independent fixture predictions'});
  await disclosure.click();
  assert.deepEqual(await table.locator('tbody tr').evaluateAll(rows=>rows.map(row=>[...row.cells].map(cell=>cell.textContent))),[['[30, 30]','9','8','Index','30'],['[30, 31]','9','9','Scan','30'],['[20, 50]','9','16','Scan','20, 30, 35, 40, 45, 50']]);
  const transfer=checkpoint.getByText('Compare transfer prediction',{exact:true});
  const transferAnswer=checkpoint.getByText('For [21, 45] the keys are 30, 35, 40, 45;',{exact:false});
  await expect(transferAnswer).toBeHidden();await transfer.click();await expect(transferAnswer).toContainText('(9, 0, 4) for scan and (0, 1, 4) for index');await expect(transferAnswer).toContainText('both destination objects retain their previous values');
  const commands=await checkpoint.locator('pre').allTextContents();
  assert.ok(commands.includes('cd ~/work/c-foundry\nmake project PROJECT=tinydb\nmake project PROJECT=tinydb-query\nmake project PROJECT=tinydb-persistence\nmake project PROJECT=tinydb-pager\nmake project PROJECT=tinydb-index\nmake project PROJECT=tinydb-planner'));
  assert.ok(commands.some(c=>['table.c','query.c','persistence.c','pager.c','index.c','planner.c'].every(name=>c.includes('export_file ~/work/c-foundry/native/projects/tinydb/'+name))));
  await checkpoint.getByText('Separate checkpoint 6 references',{exact:true}).click();await expect(checkpoint.locator('pre').filter({hasText:'make project PROJECT=tinydb-planner REFERENCE=1'})).toBeVisible();
  await checkpoint.getByRole('link',{name:'Chapter 28 on query planning'}).click();await page.waitForURL('**/#/chapter/planning');await page.goBack();
  await expect(checkpoint).toBeVisible();
  await checkpoint.getByRole('link',{name:'Browser Linux'}).click();const tools=page.locator('#linux-source-tools');
  if(!await tools.evaluate(el=>el.open))await tools.locator(':scope > summary').click();
  const select=page.locator('#linux-source-file'),editor=page.locator('#linux-source-code'),source='native/projects/tinydb/planner.c';
  await page.waitForFunction(source=>Array.from(document.querySelector('#linux-source-file').options).some(o=>o.value===source),source);await select.selectOption(source);
  assert.equal(await editor.inputValue(),fs.readFileSync(source,'utf8'));
  const draft=(await editor.inputValue())+'\n/* retained synthetic planner draft */';await editor.fill(draft);
  const exported=page.waitForEvent('download');await page.locator('#linux-source-download').click();assert.equal(fs.readFileSync(await (await exported).path(),'utf8'),draft);
  await select.selectOption('native/projects/tinydb/index.c');await select.selectOption(source);assert.equal(await editor.inputValue(),draft);
  await page.goto(url+'#/capstone');await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await context.setOffline(true);await page.reload();await expect(checkpoint).toBeVisible();await disclosure.click();await expect(answer).toBeVisible();
  await checkpoint.getByRole('link',{name:'Browser Linux'}).click();if(!await tools.evaluate(el=>el.open))await tools.locator(':scope > summary').click();await select.selectOption(source);assert.equal(await editor.inputValue(),draft);
  assert.deepEqual(errors,[]);await context.close();console.log('PASS actual TinyDB checkpoint 6, independent estimates and transfer predictions, responsive/offline controls, six-module backup guidance and draft export');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
})().then(()=>require('./tinydb-recovery-browser.cjs')()).then(()=>require('./tinydb-app-browser.cjs')()).then(()=>require('./tinydb-column-browser.cjs')()).catch(e=>{console.error(e);process.exitCode=1});
