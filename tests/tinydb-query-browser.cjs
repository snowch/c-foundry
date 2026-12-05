const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  await page.goto(url+'#/chapter/tables/1');const draft='// retained table reading\nint main(void){return 0;}';await page.locator('#editor').fill(draft);
  await page.goto(url+'#/part/5');const entry=page.getByRole('link',{name:'Your TinyDB project: checkpoints 1–11'});await entry.focus();await page.keyboard.press('Enter');await page.waitForURL('**/#/capstone');
  const cap=page.locator('#capstone-view'),query=cap.locator('[aria-labelledby="tinydb-checkpoint-two"]'),answer=query.getByText('Compare query prediction',{exact:true});
  await expect(cap.getByRole('heading',{name:'1. Own in-memory rows — available'})).toBeVisible();await expect(cap.getByRole('heading',{name:'2. Parse and execute two statements — available'})).toBeVisible();await expect(cap.getByRole('heading',{name:'8. Assemble the TinyDB application — available',exact:true})).toBeVisible();await expect(cap.getByRole('heading',{name:/planned integration/})).toHaveCount(0);
  await expect(query).toContainText('Keep your completed table.c');await expect(query).toContainText('No other tables, column lists, multiple statements, comments or UPDATE/DELETE syntax yet.');
  const solution=query.getByText('The first parse and insert succeed.',{exact:false});await expect(solution).toBeHidden();
  for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
   await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await answer.focus();await page.keyboard.press('Enter');await expect(solution).toBeVisible();await answer.tap();await expect(solution).toBeHidden();
  }
  const commands=await query.locator('pre').allTextContents();assert.ok(commands.includes('cd ~/work/c-foundry\nmake project PROJECT=tinydb\nmake project PROJECT=tinydb-query'));assert.ok(commands.includes('nano native/projects/tinydb/query.c'));assert.ok(commands.includes('export_file ~/work/c-foundry/native/projects/tinydb/table.c\nexport_file ~/work/c-foundry/native/projects/tinydb/query.c'));assert.ok(commands.some(c=>c.includes('cp -i ~/query.c')));
  await query.getByText('Separate checkpoint 2 references',{exact:true}).click();await expect(query.locator('pre').filter({hasText:'make project PROJECT=tinydb-query REFERENCE=1'})).toBeVisible();
  await query.getByRole('link',{name:'tokens and literals'}).click();await page.waitForURL('**/#/chapter/parsing/1');await page.goBack();await expect(query).toBeVisible();
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});await context.setOffline(true);await page.reload();await expect(query).toBeVisible();await answer.click();await expect(solution).toBeVisible();
  await page.goto(url+'#/chapter/tables/1');await expect(page.locator('#editor')).toHaveValue(draft);assert.deepEqual(errors,[]);await context.close();console.log('PASS actual second TinyDB checkpoint, project links, grammar, prediction, separate references, two-module backup, responsive offline draft');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
