const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
const cases=[
 ['os-readiness/1','empty_timeout=1 ready=1 drained=C17! eof=1',1,'Pipe readiness and consumption','poll-contract'],
 ['os-readiness/2','would_block=1 bytes=OK eof=1 scripted=OK timeout_error_budget=1',2,'Progress in the event script','fcntl-contract'],
 ['os-readiness/3','before=1 flag_set=1 restart_requested=0',0,'Notification and normal control flow','sigaction-contract'],
 ['os-ipc/1','frames=C17!,OK max16=1 zero_rejected=1 overlong=1 truncated=1',1,'Frame decoder state by chunk',null],
 ['os-ipc/2','frames=C17!,OK request_eof=1 reply=Y reply_eof=1 epipe=1',0,'Half-close preserves the opposite direction','socketpair-contract'],
 ['os-ipc/3','actual=OK timeout=1 error=1 short_eof=1 budget=1 closed=10',2,'Bounded lifecycle outcome table','poll-contract']
];
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true});
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  const page=await context.newPage(),other=await context.newPage(),errors=[];
  for(const p of [page,other])p.on('pageerror',e=>errors.push(e.message));
  const visit=route=>page.goto(url+'#/chapter/'+route);
  let edited;
  for(const [route,output,correct,caption,ref] of cases){
   const example=route.replace('/','-'),sourceText=fs.readFileSync('native/examples/'+example+'/main.c','utf8');
   await visit(route);await other.goto(url+'#/chapter/'+route);
   const root=page.locator('.topic-content');await expect(root).toBeVisible();
   await expect(root.locator('.original-output')).not.toHaveAttribute('open','');
   if(route==='os-ipc/1'){
    const editor=page.locator('#editor');
    await expect(editor).toHaveValue(sourceText);
    const run=async expected=>{
     await page.locator('#run-button').click();
     await page.waitForFunction(()=>!document.querySelector('#editor').readOnly,null,{timeout:120000});
     await expect(page.locator('#engine-status')).toHaveText('Run finished');
     assert.equal((await page.locator('#output').textContent()).trim(),expected);
    };
    await page.locator('#course-prediction').fill('Two complete frames only, not a short second frame.');
    await run(output);
    edited=sourceText.replace("{4,'C','1','7','!',2,'O','K'}","{4,'C','2','3','?',2,'N','O'}");
    assert.notEqual(edited,sourceText);
    await editor.fill(edited);
    await run('frames=C23?,NO max16=1 zero_rejected=1 overlong=1 truncated=1');
    await root.locator('.native-alternative > summary').tap();
   }else await expect(root.locator('.coding-panel')).toHaveCount(0);
   const source=root.locator('.native-source');await source.locator('summary').tap();
   assert.equal(await source.locator('pre code').textContent(),sourceText);
   if(ref){
    await root.locator('.lesson-references > summary').click();
    await expect(root.locator('.lesson-references a[href="#/reference/'+ref+'"]').first()).toBeVisible();
   }
   await root.locator('.original-output summary').tap();
   await expect(root.locator('.original-output pre')).toHaveText(output);
   await page.locator('input[name="topic-check"][value="'+(correct===0?1:0)+'"]').check();
   await page.locator('[data-topic-check]').click();
   await expect(page.locator('#topic-feedback')).toContainText('Not quite.');
   await expect(other.locator('[data-advanced-transfer]')).toHaveText('No transfer check recorded.');
   await page.locator('input[name="topic-check"][value="'+correct+'"]').focus();await page.keyboard.press('Space');
   await page.locator('[data-topic-check]').focus();await page.keyboard.press('Enter');
   await expect(other.locator('[data-advanced-transfer]')).toHaveText('Transfer checked previously in this browser.');
   await expect(page.locator('[data-lesson-complete]')).not.toBeChecked();
   const table=root.locator('table').first();
   for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
    await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
    await expect(table).toBeVisible();await expect(table.locator('caption')).toHaveText(caption);
    assert.ok(await table.locator('tbody tr').count()>=4);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),route+' document overflow at '+width+' '+theme);
   }
   await page.setViewportSize({width:390,height:900});
   await page.getByRole('link',{name:'Open Browser Linux'}).click();
   await expect(page.locator('#linux-command')).toHaveText('make example EXAMPLE='+example+' RUN_ONLY=1');
   assert.equal(await page.locator('iframe').count(),0);
  }
  await visit('os-ipc/1');await expect(page.locator('#editor')).toHaveValue(edited);
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await context.setOffline(true);await page.reload();await expect(page.locator('#editor')).toHaveValue(edited);
  await expect(page.locator('#course-prediction')).toHaveValue('Two complete frames only, not a short second frame.');
  await expect(page.locator('[data-advanced-transfer]')).toHaveText('Transfer checked previously in this browser.');
  for(const id of ['poll-contract','fcntl-contract','sigaction-contract','socketpair-contract','shutdown-contract']){
   await page.goto(url+'#/reference/'+id);await expect(page.locator('.manual-reader')).toContainText('not a bundled');
  }
  for(const chapter of ['readiness','ipc']){
   await visit('os-'+chapter+'/practice');await expect(page.locator('.practice-content')).toBeVisible();
   await expect(page.locator('.practice-content')).toContainText('python3 tools/check_os_e24.py --compiler gcc --chapter '+chapter+' --learner-edited');
   await expect(page.locator('.practice-content')).toContainText('do not run it on edited work or restore over your drafts');
   await expect(page.locator('[data-project-complete]')).not.toBeChecked();
   await page.getByRole('link',{name:'Open Browser Linux'}).click();
   await expect(page.locator('#linux-command')).toHaveText('python3 tools/check_os_e24.py --compiler gcc --chapter '+chapter+' --learner-edited');
  }
  assert.deepEqual(errors,[]);await context.close();
  console.log('PASS E2.4 six routes, literal inline C original/edit, exact POSIX source and commands, separate transfer, six responsive tables, current-version offline edits and practice');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(error=>{console.error(error);process.exitCode=1});
