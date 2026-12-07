// Real browser source editor tests. No fabricated guest result or runtime success.
const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
const cases=[
 ['files-bytes/1','fseek(file, 0, SEEK_SET)','fseek(file, -1, SEEK_SET)','0'],
 ['typed-transactions/2','DB_TXN_INSERT,10,','DB_TXN_INSERT,42,','10'],
 ['reliability/1','WORKERS=4','WORKERS=2','4']
];
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:800},hasTouch:true,acceptDownloads:true}),page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const editor=page.locator('[data-native-pilot] textarea'),run=page.locator('[data-native-run="current"]');
  // Source retry, no runtime or fake result.
  await page.route('**/assets/browser-linux-sources.json',route=>route.abort());
  await page.goto(url+'#/chapter/files-bytes/1');
  await expect(page.locator('[data-native-source-retry]')).toBeVisible();
  await expect(run).toBeDisabled();
  await page.unroute('**/assets/browser-linux-sources.json');await page.locator('[data-native-source-retry]').click();
  await expect(run).toBeEnabled();
  for(const [route,from,to,selected] of cases){
   const path='native/examples/'+route.replace('/','-')+'/main.c',original=fs.readFileSync(path,'utf8'),edited=original.replace(from,to);
   await page.goto(url+'#/chapter/'+route);await expect(editor).toHaveValue(original);
   await expect(run).toBeEnabled();
   assert.equal(await editor.evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),selected,route+' intended selection');
   assert.notEqual(await page.evaluate(()=>document.activeElement?.id),'native-pilot-source','opening editor must not show keyboard');
   assert.equal(await page.locator('#linux-terminal iframe').count(),0);
   for(const width of [320,390,768,1024]){
    await page.setViewportSize({width,height:800});
    await page.locator('[data-native-locate]').click();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),route+' page overflow at '+width);
    assert.ok(await editor.evaluate(el=>el.scrollTop>0||el.value.slice(0,el.selectionStart).split('\n').length<4));
    await editor.focus();await editor.press('Shift+Tab');
    assert.notEqual(await page.evaluate(()=>document.activeElement?.id),'native-pilot-source','ordinary keyboard traversal leaves editor');
    await run.scrollIntoViewIfNeeded();
    assert.ok((await run.boundingBox()).y>=0);
   }
   await editor.fill(edited);
   await expect(page.locator('[data-native-draft]')).toContainText('Draft saved');
   const download=page.waitForEvent('download');await page.locator('[data-native-download]').click();
   assert.equal(fs.readFileSync(await(await download).path(),'utf8'),edited);
   assert.equal(await page.evaluate(path=>localStorage.getItem('c-foundry-linux-source:'+path),path),edited);
   await page.locator('.native-example').getByRole('link',{name:'Open Browser Linux'}).click();
   if(!await page.locator('#linux-source-tools').evaluate(el=>el.open))await page.locator('#linux-source-tools > summary').click();
   await expect(page.locator('#linux-source-file')).toHaveValue(path);
   await expect(page.locator('#linux-source-code')).toHaveValue(edited);
   // Terminal editor's further draft edit belongs to the same file.
   await page.locator('#linux-source-code').fill(edited+'\n/* shared draft test */\n');
   await page.locator('#linux-return').click();
   await expect(editor).toHaveValue(edited+'\n/* shared draft test */\n');
   await page.reload();
   await expect(editor).toHaveValue(edited+'\n/* shared draft test */\n');
   await expect(page.locator('[data-native-result="starter"]')).toContainText('Not run yet');
   await expect(page.locator('[data-native-result="current"]')).toContainText('Not run yet');
   assert.equal(await page.locator('#linux-terminal iframe').count(),0);
   console.log('PASS actual inline source/editor focus/width/draft/export/shared ownership '+route);
  }
  // Verified saved copy, origin unavailable: actual source/draft recovery only.
  await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await page.locator('#app-status-open').click();
  await page.locator('#download-update').click();
  await expect(page.locator('#version-status')).toContainText('Downloaded and ready',{timeout:180000});
  await page.locator('#app-status-close').click();
  await context.setOffline(true);await page.reload();
  for(const [route,from,to] of cases){
   const original=fs.readFileSync('native/examples/'+route.replace('/','-')+'/main.c','utf8');
   await page.goto(url+'#/chapter/'+route);
   await expect(editor).toHaveValue(original.replace(from,to)+'\n/* shared draft test */\n');
   await expect(run).toBeEnabled();
   await expect(page.locator('[data-native-result="starter"]')).toContainText('Not run yet');
   assert.equal(await page.locator('#linux-terminal iframe').count(),0);
  }
  console.log('PASS fresh saved offline source-only route and exact shared draft recovery (no guest launched)');
  await context.setOffline(false);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
