const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
const cases=[
 ['1','loopback=1 assigned_port=1 accepted=1 byte=Y closed=3',0,'One listener, two connected endpoints','pending-connect-contract',"sent = 'Y'","sent = 'Z'"],
 ['2','frames=C17!,OK request_eof=1 reply=Y reply_eof=1 closed=3',1,'TCP bytes and frame boundaries','poll-contract',"{4,'C','1','7','!',2,'O','K'}","{4,'C','2','3','?',2,'N','O'}"],
 ['3','complete=C17! frames=1 incomplete=1 reply=N closed=3',2,'EOF classification and owner cleanup','accepted-socket-contract',"{4,'C','1','7','!',3,'X'}","{4,'C','2','3','?',3,'X'}"]
];
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,acceptDownloads:true}),page=await context.newPage(),other=await context.newPage(),errors=[];
  for(const p of [page,other])p.on('pageerror',e=>errors.push(e.message));
  const drafts=new Map();
  const visit=id=>page.goto(url+'#/chapter/os-loopback/'+id);
  async function openEditor(id){
   const main='native/examples/os-loopback-'+id+'/main.c';
   await page.getByRole('link',{name:'Open Browser Linux'}).click();
   await expect(page.locator('#linux-command')).toHaveText('make example EXAMPLE=os-loopback-'+id+' RUN_ONLY=1');
   assert.equal(await page.locator('iframe').count(),0);
   const tools=page.locator('#linux-source-tools');
   if(!await tools.evaluate(e=>e.open))await tools.locator('summary').first().tap();
   await expect(page.locator('#linux-source-file')).toHaveValue(main);
   const editor=page.locator('#linux-source-code');await expect(editor).toBeEnabled();
   return {main,editor};
  }
  for(const [id,output,correct,caption,ref,old,changed] of cases){
   const route=url+'#/chapter/os-loopback/'+id;await visit(id);await other.goto(route);
   const root=page.locator('.topic-content');await expect(root).toBeVisible();
   await expect(root.locator('.coding-panel')).toHaveCount(0);
   if(id==='1'){
    await expect(root.locator('a[href="#/chapter/os-readiness/2"]')).toBeVisible();
    await expect(root.locator('a[href="#/chapter/os-readiness/3"]')).toBeVisible();
    await expect(root).toContainText('not authentication');
    await expect(root).toContainText('A different local peer causes failure and cleanup');
   }
   if(id==='2'){
    await expect(root).toContainText('local_read reports IO_TIMEOUT, IO_BUDGET and IO_ERROR separately');
    await expect(root).toContainText('groups those into TRANSFER_ERROR');
    await expect(root).toContainText('LIMIT_REACHED');
   }
   await expect(root.locator('.original-output')).not.toHaveAttribute('open','');
   await root.locator('.lesson-references > summary').click();
   await expect(root.locator('.lesson-references a[href="#/reference/'+ref+'"]').first()).toBeVisible();
   const source=root.locator('.native-source');await source.locator('summary').first().tap();
   const names=['main.c',...(id==='1'?['local.c','local.h']:['frame.h','framed.h','local.c','local.h'])];
   assert.deepEqual(await source.locator('pre code').allTextContents(),names.map(name=>fs.readFileSync('native/examples/os-loopback-'+id+'/'+name,'utf8')));
   await root.locator('.original-output summary').tap();await expect(root.locator('.original-output pre')).toHaveText(output);
   await page.locator('input[name="topic-check"][value="'+(correct===0?1:0)+'"]').check();
   await page.locator('[data-topic-check]').click();await expect(page.locator('#topic-feedback')).toContainText('Not quite.');
   await expect(other.locator('[data-advanced-transfer]')).toHaveText('No transfer check recorded.');
   await page.locator('input[name="topic-check"][value="'+correct+'"]').focus();await page.keyboard.press('Space');
   await page.locator('[data-topic-check]').focus();await page.keyboard.press('Enter');
   await expect(other.locator('[data-advanced-transfer]')).toHaveText('Transfer checked previously in this browser.');
   await expect(page.locator('[data-lesson-complete]')).not.toBeChecked();
   const table=root.locator('table').first();
   for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
    await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
    await expect(table).toBeVisible();await expect(table.locator('caption')).toHaveText(caption);
    assert.equal(await table.locator('tbody tr').count(),6);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'document overflow at '+width+' '+theme);
   }
   await page.setViewportSize({width:390,height:900});
   const {main,editor}=await openEditor(id),original=fs.readFileSync(main,'utf8');
   await expect(editor).toHaveValue(original);
   const edited=original.replace(old,changed);assert.notEqual(edited,original);
   await editor.fill(edited);drafts.set(main,edited);
   const status=page.locator('#linux-source-status');
   async function savedDraft(){
    await expect(editor).toHaveValue(edited);
    await expect.poll(()=>page.evaluate(file=>localStorage.getItem('c-foundry-linux-source:'+file),main)).toBe(edited);
    // A late details toggle can redisplay the just-saved draft; either
    // truthful state is meaningful, but exact persisted bytes are required.
    await expect(status).toHaveText(/^(Draft saved here|Browser draft restored)\. Choose Run edited source in Linux to apply it and run the displayed command\.$/);
   }
   await savedDraft();
   if(id==='1'){
    // Controlled actual UI event ordering: re-run the open details toggle
    // handler after the input. It must restore exactly the saved draft.
    await page.locator('#linux-source-tools').evaluate(details=>{
     if(!details.open)throw new Error('source details unexpectedly closed');
     details.dispatchEvent(new Event('toggle'));
    });
    await expect(status).toContainText('Browser draft restored');
    await savedDraft();
   }
   const common='native/examples/os-loopback-'+id+'/local.c';
   await page.locator('#linux-source-file').selectOption(common);
   await expect(editor).toHaveValue(fs.readFileSync(common,'utf8'));
   await page.locator('#linux-source-file').selectOption(main);await expect(editor).toHaveValue(edited);
   assert.equal(await page.locator('iframe').count(),0);
  }
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await page.locator('#app-status-open').click();
  await page.locator('#download-update').click();
  await expect(page.locator('#version-status')).toContainText('Downloaded and ready',{timeout:120000});
  await page.locator('#app-status-close').click();
  await context.setOffline(true);
  await page.reload();
  for(const [id] of cases){
   await visit(id);await expect(page.locator('[data-advanced-transfer]')).toHaveText('Transfer checked previously in this browser.');
   const {main,editor}=await openEditor(id);await expect(editor).toHaveValue(drafts.get(main));
   if(id==='3'){
    const exported=page.waitForEvent('download');await page.locator('#linux-source-download').tap();
    const file=await exported;assert.equal(fs.readFileSync(await file.path(),'utf8'),drafts.get(main));
   }
  }
  for(const id of ['loopback-bind-contract','pending-connect-contract','accepted-socket-contract']){
   await page.goto(url+'#/reference/'+id);await expect(page.locator('.manual-reader')).toContainText('not a bundled');
  }
  await visit('practice');await expect(page.locator('.practice-content')).toContainText('python3 tools/check_os_loopback.py --compiler gcc --learner-edited');
  await expect(page.locator('.practice-content')).toContainText('Transfer each main.c edit');
  await expect(page.locator('[data-project-complete]')).not.toBeChecked();
  await page.getByRole('link',{name:'Open Browser Linux'}).click();
  await expect(page.locator('#linux-command')).toHaveText('python3 tools/check_os_loopback.py --compiler gcc --learner-edited');
  assert.equal(await page.locator('iframe').count(),0);
  assert.deepEqual(errors,[]);await context.close();
  console.log('PASS E3 three routes, exact multi-file source and commands, independent transfer, responsive tables, current-version offline source drafts and practice without guest startup');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(error=>{console.error(error);process.exitCode=1});
