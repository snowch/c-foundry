// Actual browser source and ownership only; no guest result is simulated.
const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),cases=require('./native-rollout-cases.json');
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:800},hasTouch:true,acceptDownloads:true}),page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const editor=page.locator('[data-native-pilot] textarea'),run=page.locator('[data-native-run="current"]');
  for(const c of cases){
   const path='native/examples/'+c.route.replace('/','-')+'/'+c.file,original=fs.readFileSync(path,'utf8'),edited=original.replace(c.from,c.to);
   await page.goto(url+'#/chapter/'+c.route);await expect(editor).toHaveValue(original);await expect(run).toBeEnabled();
   await expect(page.locator('[data-native-pilot] label')).toHaveText('Editable '+c.file);
   assert.equal(await editor.evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),c.selection,c.route+' intended selection');
   assert.notEqual(await page.evaluate(()=>document.activeElement?.id),'native-pilot-source');
   assert.equal(await page.locator('#linux-terminal iframe').count(),0);
   // The actual in-lesson change instructions do not require switching pages.
   const topic=page.locator('.worked-example');
   const change=topic.locator('h3').filter({hasText:'Try a change'});
   const instruction=await change.locator('xpath=following-sibling::p[1]').textContent();
   assert.match(instruction,/Run|run|Compare/);assert.doesNotMatch(instruction,/In Browser Linux select|run make example|RUN_ONLY/);
   if(c.file==='queue.h'){
    await expect(page.locator('[data-native-pilot]')).toContainText('rebuilds both shipped C files with that header');
   }
   for(const width of [320,390,768,1024]){
    await page.setViewportSize({width,height:800});await page.locator('[data-native-locate]').click();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),c.route+' overflow '+width);
    assert.equal(await editor.evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),c.selection);
    await editor.focus();await editor.press('Shift+Tab');assert.notEqual(await page.evaluate(()=>document.activeElement?.id),'native-pilot-source');
    await run.scrollIntoViewIfNeeded();assert.ok((await run.boundingBox()).y>=0);
   }
   await editor.fill(edited);await expect(page.locator('[data-native-draft]')).toContainText('Draft saved');
   const download=page.waitForEvent('download');await page.locator('[data-native-download]').click();const file=await download;
   assert.equal(file.suggestedFilename(),path.replaceAll('/','__'));assert.equal(fs.readFileSync(await file.path(),'utf8'),edited);
   assert.equal(await page.evaluate(path=>localStorage.getItem('c-foundry-linux-source:'+path),path),edited);
   await page.locator('.native-example').getByRole('link',{name:'Open Browser Linux'}).click();
   if(!await page.locator('#linux-source-tools').evaluate(el=>el.open))await page.locator('#linux-source-tools > summary').click();
   await page.waitForFunction(path=>Array.from(document.querySelector('#linux-source-file').options).some(o=>o.value===path),path);
   if(c.file==='queue.h'){
    const main=path.replace('queue.h','main.c');
    await page.locator('#linux-source-file').selectOption(main);
    await expect(page.locator('#linux-source-code')).toHaveValue(fs.readFileSync(main,'utf8'));
    assert.equal(await page.evaluate(path=>localStorage.getItem('c-foundry-linux-source:'+path),main),null);
   }
   await page.locator('#linux-source-file').selectOption(path);
   await expect(page.locator('#linux-source-code')).toHaveValue(edited);
   await page.locator('#linux-source-code').fill(edited+'\n/* rollout shared draft */\n');
   await page.locator('#linux-return').click();await expect(editor).toHaveValue(edited+'\n/* rollout shared draft */\n');
   await page.reload();await expect(editor).toHaveValue(edited+'\n/* rollout shared draft */\n');
   await expect(page.locator('[data-native-result="starter"]')).toContainText('Not run yet');
   await expect(page.locator('[data-native-result="current"]')).toContainText('Not run yet');
   assert.equal(await page.locator('#linux-terminal iframe').count(),0);
   console.log('PASS actual source editor selection/width/traversal/export/shared ownership '+c.route+' '+c.file);
  }
  // Exact route inventory: 11 native lesson routes, no unintended enrollment.
  const enrolled=await page.evaluate(()=>{
   const ids=[];
   for(const chapter of COURSE.chapters)for(const topic of chapter.topics){
    if(chapter.status!=='ready')continue;
    const html=authoredLessons.render(chapter,topic);
    if(html.includes('data-native-pilot='))ids.push(chapter.id+'/'+topic.id);
   }
   return ids.sort();
  });
  assert.deepEqual(enrolled,['files-bytes/1','typed-transactions/2','reliability/1',...cases.map(c=>c.route),...require('./native-ne2-cases.json').map(c=>c.route),...require('./native-advanced-cases.cjs').map(c=>c.route)].sort());
  await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await page.locator('#app-status-open').click();await page.locator('#download-update').click();
  await expect(page.locator('#version-status')).toContainText('Downloaded and ready',{timeout:180000});
  await page.locator('#app-status-close').click();await context.setOffline(true);await page.reload();
  for(const c of cases){
   const original=fs.readFileSync('native/examples/'+c.route.replace('/','-')+'/'+c.file,'utf8');
   await page.goto(url+'#/chapter/'+c.route);await expect(editor).toHaveValue(original.replace(c.from,c.to)+'\n/* rollout shared draft */\n');
   await expect(run).toBeEnabled();assert.equal(await page.locator('#linux-terminal iframe').count(),0);
  }
  console.log('PASS all eight exact saved offline source drafts (header included); no guest launched');
  await context.setOffline(false);assert.deepEqual(errors,[]);
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
