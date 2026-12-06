// Actual native lesson source selection, separate transfer state, and saved offline route.
// Native program execution is covered by the project and example checkers; no guest is launched here.
const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
const cases={
 'service-frames/1':[1,'cut=1','cut=3'],
 'service-frames/2':[2,"'Y'","'Z'"],
 'service-frames/3':[0,'{8,"Lin",10}','{8,"Lin",11}'],
 'local-db-service/1':[1,"'Lin', 10","'Lin', 11"],
 'local-db-service/2':[2,'cut=1','cut=8'],
 'local-db-service/3':[0,"'Lin', 10","'Lin', 11"],
 'local-db-service/4':[1,"'Lin', 10","'Lin', 11"]
};
(async()=>{
 const {server,url}=await start({root:process.env.SITE_ROOT||'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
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
  // Real predecessor links now exist in the cumulative E2.4/E3 registry.
  for(const [route,target,title] of [
   ['service-frames/1','os-ipc/2','Local socketpair and directional shutdown'],
   ['local-db-service/2','os-ipc/2','Local socketpair and directional shutdown'],
   ['local-db-service/2','os-readiness/2','Nonblocking flags and bounded retries'],
   ['local-db-service/3','os-loopback/1','A loopback listener and connected sockets'],
   ['journal-replay/1','recovery/4','Write-ahead logging']]){
    await page.goto(url+'#/chapter/'+route);
    const link=page.locator('.topic-content a[href="#/chapter/'+target+'"]');
    await expect(link).toBeVisible();await link.click();
    await expect(page.locator('main>section:not([hidden]) h1')).toHaveText(title);
    await expect(page).toHaveURL(url+'#/chapter/'+target);
    await page.goBack();await expect(page).toHaveURL(url+'#/chapter/'+route);
  }
  for(const [route,[correct,a,b]] of Object.entries(cases)){
   await page.goto(url+'#/chapter/'+route);await other.goto(url+'#/chapter/'+route);
   const marker=page.locator('[data-service-transfer]'),otherMarker=other.locator('[data-service-transfer]');
   await expect(marker).toHaveText('No transfer check recorded.');
   await expect(otherMarker).toHaveText('No transfer check recorded.');
   await expect(page.locator('input[name="topic-check"]')).toHaveCount(3);
   await other.locator('input[name="topic-check"][value="'+(correct+1)%3+'"]').check();await other.locator('[data-topic-check]').click();
   await expect(other.locator('#topic-feedback')).toContainText('Not quite.');
   await expect(otherMarker).toHaveText('No transfer check recorded.');
   assert.equal(await other.evaluate(r=>localStorage.getItem('c-foundry:service-transfer:v1:'+r),route),null);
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
  for(const [name,chapter,module] of [['sixteen','local-db-service','service']]){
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
  await page.goto(url+'#/capstone/tinydb-checkpoint-sixteen');await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await page.locator('#app-status-open').click();await page.locator('#download-update').click();await expect(page.locator('#version-status')).toContainText('Downloaded and ready',{timeout:120000});
  await page.locator('#app-status-close').click();await context.setOffline(true);await page.reload();await expect(page.locator('#tinydb-checkpoint-sixteen')).toBeFocused();
  await page.locator('[aria-labelledby=tinydb-checkpoint-sixteen]').getByRole('link',{name:'Browser Linux'}).click();
  await showSource('native/projects/tinydb/service.c','make project PROJECT=tinydb-service');
  await expect(editor).toHaveValue(fs.readFileSync('native/projects/tinydb/service.c','utf8')+'\n/* retained learner draft */\n');
  for(const route of ['service-frames/2','local-db-service/4']){
   await page.goto(url+'#/chapter/'+route);await expect(page.locator('[data-service-transfer]')).toHaveText('Transfer checked previously in this browser.');
   assert.equal(await page.locator('[data-lesson-complete]').isChecked(),false);
  }
  for(const [chapter,stage,comparison] of [
   ['service-frames','Finish the dispatch and local transport','Encode exact copied response fields'],
   ['local-db-service','Continue the codec','Commit versus reply delivery']
  ]){
   const route='#/chapter/'+chapter+'/practice';
   await page.goto(url+route);
   const practice=page.locator('.practice-content'),panel=practice.locator('.execution-panel');
   await expect(practice).toContainText('distinct, reference-linked comparison');
   await expect(practice).toContainText('it is not your TinyDB project');
   await expect(practice.getByRole('link',{name:comparison,exact:true})).toBeVisible();
   await expect(practice.getByRole('link',{name:'checkpoint 16',exact:true})).toHaveAttribute('href','#/capstone/tinydb-checkpoint-sixteen');
   await expect(practice).toContainText(stage);
   await expect(practice).toContainText('fifteen prior edited modules');
   await expect(panel).toContainText('actual checkpoint 16 learner contract');
   await expect(panel).toContainText('native/projects/tinydb/service.c');
   await expect(practice).toContainText('The reference comparison alone is not a checkpoint check.');
   await expect(practice).not.toContainText('Keep RUN_ONLY=1');
   await expect(panel.locator('.launch-command')).toHaveText('make project PROJECT=tinydb-service');
   for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
    await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),chapter+' practice overflow '+width+' '+theme);
   }
   const launch=panel.getByRole('link',{name:'Open Browser Linux'});
   await launch.focus();await launch.press('Enter');await showSource('native/projects/tinydb/service.c','make project PROJECT=tinydb-service');
   await expect(editor).toHaveValue(fs.readFileSync('native/projects/tinydb/service.c','utf8')+'\n/* retained learner draft */\n');
   await expect(page.locator('#linux-return')).toHaveAttribute('href',route);
   await expect(page.getByRole('button',{name:'Run edited source in Linux'})).toBeEnabled();
   console.log('PASS actual F5 practice comparison distinct from cumulative learner, responsive keyboard source launch '+chapter);
  }
  assert.deepEqual(errors,[]);await context.close();
  console.log('PASS retained exact learner source and transfer separate from completion in saved offline copy (no guest launch)');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
})().catch(error=>{console.error(error);process.exitCode=1});
