// Actual native lesson source selection, separate transfer state, and saved offline route.
// Native program execution is covered by the project and example checkers; no guest is launched here.
const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
const cases={
 'typed-transactions/1':[1,'{DB_TXN_INSERT,42,"Bo",88}','{DB_TXN_INSERT,42,"Bo",89}'],
 'typed-transactions/2':[2,'{DB_TXN_INSERT,10,"Bo",88}','{DB_TXN_INSERT,42,"Bo",88}'],
 'typed-transactions/3':[0,'db_insert(&a.table,10,"Lin",80)','db_insert(&a.table,10,"Lin",79)'],
 'bounded-coordinator/1':[1,'{DB_TXN_INSERT,42,"Bo",88}','{DB_TXN_INSERT,42,"Bo",89}'],
 'bounded-coordinator/2':[2,'offers=5','offers=3'],
 'bounded-coordinator/3':[0,'limit=2','limit=3'],
 'snapshot-workers/1':[2,'hi=90','hi=100'],
 'snapshot-workers/2':[0,'count=7','count=8']
};
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,acceptDownloads:true});
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  const page=await context.newPage(),other=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));other.on('pageerror',e=>errors.push(e.message));
  const sourceTools=page.locator('#linux-source-tools'),editor=page.locator('#linux-source-code'),selector=page.locator('#linux-source-file');
  async function showSource(path,command){
   await expect(page.locator('#linux-command')).toHaveText(command);
   if(!await sourceTools.evaluate(e=>e.open))await sourceTools.locator(':scope > summary').click();
   await expect(selector).toHaveValue(path);
   await expect(page.locator('#linux-start')).toBeVisible();
  }
  for(const [route,[correct,a,b]] of Object.entries(cases)){
   await page.goto(url+'#/chapter/'+route);await other.goto(url+'#/chapter/'+route);
   const marker=page.locator('[data-owner-transfer]'),otherMarker=other.locator('[data-owner-transfer]');
   await expect(marker).toHaveText('No transfer check recorded.');
   await expect(otherMarker).toHaveText('No transfer check recorded.');
   await expect(page.locator('input[name="topic-check"]')).toHaveCount(3);
   await other.locator('input[name="topic-check"][value="'+(correct+1)%3+'"]').check();await other.locator('[data-topic-check]').click();
   await expect(other.locator('#topic-feedback')).toContainText('Not quite.');
   await expect(otherMarker).toHaveText('No transfer check recorded.');
   assert.equal(await other.evaluate(r=>localStorage.getItem('c-foundry:owner-transfer:v1:'+r),route),null);
   await page.locator('input[name="topic-check"][value="'+correct+'"]').check();await page.locator('[data-topic-check]').click();
   await expect(page.locator('#topic-feedback')).toContainText('Correct.');
   await expect(marker).toHaveText('Transfer checked previously in this browser.');
   await expect(otherMarker).toHaveText('Transfer checked previously in this browser.');
   await expect(other.locator('#topic-feedback')).toContainText('Not quite.');
   assert.equal(await page.locator('[data-lesson-complete]').isChecked(),false);
   await page.reload();await expect(marker).toHaveText('Transfer checked previously in this browser.');
   for(const width of [320,390,820,1440]){
    await page.setViewportSize({width,height:900});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),route+' overflow '+width);
   }
   const name=route.replace('/','-'),path='native/examples/'+name+'/main.c',source=fs.readFileSync(path,'utf8');
   const open=async()=>{
    await page.locator('.native-example').getByRole('link',{name:'Open Browser Linux'}).click();
    await showSource(path,'make example EXAMPLE='+name+' RUN_ONLY=1');
   };
   await open();await expect(editor).toHaveValue(source);
   assert.ok(source.includes(a));const changed=source.replace(a,b);await editor.fill(changed);
   const download=page.waitForEvent('download');await page.locator('#linux-source-download').click();
   assert.equal(fs.readFileSync(await(await download).path(),'utf8'),changed);
   await page.goto(url+'#/chapter/'+route);await open();await expect(editor).toHaveValue(changed);
   console.log('PASS native actual lesson source/draft/export and independent cross-tab transfer '+route);
  }
  for(const [chapter,module,checkpoint,prior] of [['typed-transactions','transaction',12,'eleven'],['bounded-coordinator','coordinator',13,'twelve'],['snapshot-workers','coordinator',13,'twelve']]){
   await page.goto(url+'#/chapter/'+chapter+'/practice');
   const practice=page.locator('.practice-content');
   await expect(practice).toContainText('reference-linked comparison');
   await expect(practice).toContainText('it is not your TinyDB project');
   await expect(practice).toContainText('actual checkpoint '+checkpoint+' learner contract');
   await expect(practice).toContainText('native/projects/tinydb/'+module+'.c');
   await expect(practice).toContainText(prior+' prior edited modules');
   await expect(practice).not.toContainText('Keep RUN_ONLY=1');
   await expect(practice).not.toContainText('portable audit');
   await expect(practice.locator('a[href="#/capstone/tinydb-checkpoint-'+(checkpoint===12?'twelve':'thirteen')+'"]')).toBeVisible();
   await expect(practice.locator('.launch-command')).toHaveText('make project PROJECT=tinydb-'+module);
   for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
    await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),chapter+' practice overflow '+width+' '+theme);
   }
   const launch=practice.getByRole('link',{name:'Open Browser Linux'});
   await launch.focus();await launch.press('Enter');
   await showSource('native/projects/tinydb/'+module+'.c','make project PROJECT=tinydb-'+module);
   assert.equal(await page.locator('#linux-start').isVisible(),true);
   await expect(page.locator('#linux-return')).toHaveAttribute('href','#/chapter/'+chapter+'/practice');
   await expect(page.getByRole('button',{name:'Run edited source in Linux'})).toBeEnabled();
   console.log('PASS reference comparison distinct from actual learner practice and exact module launch '+chapter);
  }
  for(const [name,chapter,module] of [['twelve','typed-transactions','transaction'],['thirteen','snapshot-workers','coordinator']]){
   await page.goto(url+'#/capstone/tinydb-checkpoint-'+name);
   const heading='tinydb-checkpoint-'+name,block=page.locator('[aria-labelledby='+heading+']');
   await expect(page.locator('#'+heading)).toBeFocused();
   await block.getByRole('link',{name:'Browser Linux'}).click();
   const path='native/projects/tinydb/'+module+'.c';
   await showSource(path,'make project PROJECT=tinydb-'+module);
   const starter=fs.readFileSync(path,'utf8'),changed=starter+'\n/* retained learner draft */\n';
   await expect(editor).toHaveValue(starter);await editor.fill(changed);
   const download=page.waitForEvent('download');await page.locator('#linux-source-download').click();
   assert.equal(fs.readFileSync(await(await download).path(),'utf8'),changed);
  }
  await page.goto(url+'#/capstone/tinydb-checkpoint-thirteen');await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await page.locator('#app-status-open').click();await page.locator('#download-update').click();await expect(page.locator('#version-status')).toContainText('Downloaded and ready',{timeout:120000});
  await page.locator('#app-status-close').click();await context.setOffline(true);await page.reload();await expect(page.locator('#tinydb-checkpoint-thirteen')).toBeFocused();
  await page.locator('[aria-labelledby=tinydb-checkpoint-thirteen]').getByRole('link',{name:'Browser Linux'}).click();
  await showSource('native/projects/tinydb/coordinator.c','make project PROJECT=tinydb-coordinator');
  await expect(editor).toHaveValue(fs.readFileSync('native/projects/tinydb/coordinator.c','utf8')+'\n/* retained learner draft */\n');
  for(const route of ['typed-transactions/2','snapshot-workers/2']){
   await page.goto(url+'#/chapter/'+route);await expect(page.locator('[data-owner-transfer]')).toHaveText('Transfer checked previously in this browser.');
   assert.equal(await page.locator('[data-lesson-complete]').isChecked(),false);
  }
  assert.deepEqual(errors,[]);await context.close();
  console.log('PASS retained exact learner source and transfer separate from completion in saved offline copy (no guest launch)');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
})().catch(error=>{console.error(error);process.exitCode=1});
