const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true}),page=await context.newPage(),errors=[];let workers=0;page.on('pageerror',e=>errors.push(e.message));page.on('worker',()=>workers++);
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  await page.goto(url+'#/chapter/first-program/6');const draft='// retained optional-reading draft\nint main(void){return 0;}';await page.locator('#editor').fill(draft);await page.locator('[data-lesson-complete]').check();
  const marks=await page.evaluate(()=>lessonCompletion.total());const practices=await page.evaluate(()=>practiceCompletion.total());
  await page.goto(url+'#/setup');const entry=page.locator('#setup-view a[href="#/tools/threadsanitizer"]');await entry.focus();await page.keyboard.press('Enter');await page.waitForURL('**/#/tools/threadsanitizer');
  const root=page.locator('#preview-content'),heading=root.locator('h1'),prediction=root.getByText('Predict a different increment',{exact:true}),answer=root.getByText('Compare your prediction',{exact:true}),result=root.getByText('separate=2 whole=4 expected=4',{exact:true});
  await expect(heading).toBeFocused();await expect(heading).toHaveText('What ThreadSanitizer can tell you');await expect(root).toContainText('Optional reading · no lab to complete');await expect(root).toContainText('at least one non-atomic');
  await expect(root.locator('[data-lesson-complete], [data-project-complete], .coding-panel')).toHaveCount(0);assert.equal(await page.locator('iframe').count(),0);
  for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
   await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await prediction.focus();await page.keyboard.press('Enter');await expect(answer).toBeVisible();await answer.tap();await expect(result).toBeVisible();await answer.tap();await expect(result).toBeHidden();await prediction.tap();await expect(answer).toBeHidden();
  }
  const links=root.locator('a[target="_blank"]');assert.equal(await links.count(),2);for(const link of await links.all()){await expect(link).toContainText('online, internet required, new tab');await expect(link).toHaveAttribute('rel','noopener noreferrer');}
  await root.getByRole('link',{name:'lost-update example'}).click();await page.waitForURL('**/#/chapter/threads/3');
  const launch=page.getByRole('link',{name:'Open Browser Linux'});await expect(launch).toBeVisible();await launch.click();await expect(page.locator('#linux-view h1')).toHaveText('Browser Linux');await expect(page.locator('#linux-command')).toHaveText('make example EXAMPLE=threads-3 RUN_ONLY=1');await expect(page.locator('#linux-start')).toBeVisible();assert.equal(await page.locator('iframe').count(),0);
  await page.goBack();await page.goBack();await expect(heading).toBeVisible();
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});await context.setOffline(true);await page.reload();await expect(heading).toBeVisible();await prediction.click();await answer.click();await expect(result).toBeVisible();
  assert.deepEqual(await page.evaluate(()=>lessonCompletion.total()),marks);assert.deepEqual(await page.evaluate(()=>practiceCompletion.total()),practices);
  await page.goto(url+'#/chapter/first-program/6');await expect(page.locator('#editor')).toHaveValue(draft);await expect(page.locator('[data-lesson-complete]')).toBeChecked();assert.equal(workers,0);assert.deepEqual(errors,[]);await context.close();console.log('PASS actual optional TSan reading route, keyboard/touch prediction, source/guest links, no required runtime or marks, responsive offline draft');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
