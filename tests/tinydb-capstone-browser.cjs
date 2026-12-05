const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  await page.goto(url+'#/chapter/tables/1');
  const draft='// separate reading draft\nint main(void){return 0;}';await page.locator('#editor').fill(draft);
  await page.goto(url+'#/part/5');const entry=page.locator('#foundry-lab-page a[href="#/capstone"]');
  await expect(entry).toHaveText('Your TinyDB project: checkpoints 1–15');await entry.focus();await page.keyboard.press('Enter');await page.waitForURL('**/#/capstone');
  const cap=page.locator('#capstone-view'),heading=cap.locator('h1'),answer=cap.getByText('Compare your prediction',{exact:true});
  await expect(heading).toBeFocused();await expect(heading).toHaveText('Build your TinyDB project');
  await expect(page.locator('#course-breadcrumbs [aria-current]')).toHaveText('Build your TinyDB project');
  await expect(cap.getByRole('heading',{name:'1. Own in-memory rows — available'})).toBeVisible();
  await expect(cap.getByRole('heading',{name:'7. Recover committed changes — available',exact:true})).toBeVisible();
  await expect(cap.getByRole('heading',{name:'8. Assemble the TinyDB application — available',exact:true})).toBeVisible();await expect(cap.getByRole('heading',{name:/planned integration/})).toHaveCount(0);
  await expect(cap.getByRole('heading',{name:'Checkpoint 7: replay complete transactions',exact:true})).toBeVisible();
  await expect(cap.getByRole('heading',{name:'Checkpoint 8: assemble your application',exact:true})).toBeVisible();
  await expect(cap.getByRole('heading',{name:'Checkpoint 9: filter copied columns',exact:true})).toBeVisible();
  const milestones=cap.locator('.milestones');
  await milestones.getByRole('link',{name:'transactions and recovery',exact:true}).click();
  await page.waitForURL('**/#/chapter/recovery');
  await page.goBack();await expect(cap).toBeVisible();
  const assemble=milestones.locator('section').filter({has:page.getByRole('heading',{name:'8. Assemble the TinyDB application — available',exact:true})}).getByRole('link',{name:'assemble and test',exact:true});
  await expect(assemble).toHaveAttribute('href','#/chapter/ship');await assemble.click();
  await page.waitForURL('**/#/chapter/ship');
  await page.goBack();await expect(cap).toBeVisible();
  assert.equal(await cap.getByText('Count 2; IDs 3, 8 in that order.',{exact:false}).isVisible(),false);
  for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
   await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await answer.focus();await page.keyboard.press('Enter');await expect(cap.getByText('Count 2; IDs 3, 8 in that order.',{exact:false})).toBeVisible();await answer.tap();
   await expect(cap.getByText('Count 2; IDs 3, 8 in that order.',{exact:false})).toBeHidden();
  }
  await cap.getByText('Separate reference after your attempt',{exact:true}).click();await expect(cap.locator('pre').filter({hasText:'make project PROJECT=tinydb REFERENCE=1'})).toBeVisible();
  const commands=await cap.locator('pre').allTextContents();
  assert.ok(commands.includes('cd ~/work/c-foundry\nmake project PROJECT=tinydb'));assert.ok(commands.includes('nano native/projects/tinydb/table.c'));assert.ok(commands.includes('export_file ~/work/c-foundry/native/projects/tinydb/table.c'));
  // Follow actual stable route destinations, including the existing foundation button.
  await cap.locator('#start-db').click();await page.waitForURL('**/#/chapter/database-foundations');await expect(page.locator('#preview-content h1')).toBeVisible();
  await page.goBack();await expect(cap).toBeVisible();await cap.locator('a[href="#/linux"]').first().click();await expect(page.locator('#linux-view h1')).toHaveText('Browser Linux');await expect(page.locator('#linux-start')).toBeVisible();
  await page.goBack();await expect(cap).toBeVisible();
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});await context.setOffline(true);
  await page.reload();await expect(heading).toBeVisible();await answer.click();await expect(cap.getByText('Count 2; IDs 3, 8 in that order.',{exact:false})).toBeVisible();
  await page.goto(url+'#/chapter/tables/1');await expect(page.locator('#editor')).toHaveValue(draft);
  assert.deepEqual(errors,[]);console.log('PASS capstone real Part 5 entry, correct route links, prediction/reference disclosure, four widths/two themes, offline route and independent draft');
  await context.close();
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
