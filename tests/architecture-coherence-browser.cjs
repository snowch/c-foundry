const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const {server,url}=await start({root:'.build/site'});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath()),headless:true});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true});
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url+'#/architecture/coherence');
  const model=page.locator('[data-machine-model=coherence]'),prev=model.getByRole('button',{name:'Previous write'}),next=model.getByRole('button',{name:'Next write'});
  await expect(model).toBeVisible();
  for(const width of [320,390,768,1280]){
   await page.setViewportSize({width,height:900});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   const a=await prev.boundingBox(),b=await next.boundingBox();assert.ok(a.height>=44&&b.height>=44&&b.x>a.x+a.width);
   for(const [input,transfers] of [['same',5],['separate',0],['grouped',1]]){
    await model.locator('[data-machine-input]').selectOption(input);
    for(let i=0;i<6;i++)await next.click();
    await expect(model.locator('[data-machine-value="0"]')).toHaveText('3');await expect(model.locator('[data-machine-value="1"]')).toHaveText('3');
    await expect(model.locator('[data-machine-value="4"]')).toHaveText(String(transfers));
    await expect(next).toHaveAttribute('aria-disabled','true');await prev.click();await expect(model).toHaveAttribute('data-step','5');
   }
  }
  await model.locator('[data-machine-input]').selectOption('same');await next.focus();await next.press('Enter');await expect(model).toHaveAttribute('data-step','1');await next.press('Space');await expect(model).toHaveAttribute('data-step','2');await prev.focus();await prev.press('Enter');await expect(model).toHaveAttribute('data-step','1');await next.click();
  await model.locator('[data-coherence-lines]').screenshot({path:'test-results/coherence-lines.png'});
  await page.goto(url+'#/chapter/atomics/1');await expect(model).toBeVisible();
  for(const [name,value] of Object.entries({same:'3',a:'3',b:'2',separate:'0'}))await model.locator('[name='+name+']').fill(value);
  await model.getByRole('button',{name:'Check transfer'}).click();await expect(model.locator('.machine-feedback')).toContainText('Not yet');
  await model.locator('[name=same]').fill('2');await model.getByRole('button',{name:'Check transfer'}).click();await expect(model.locator('.machine-feedback')).toContainText('Correct');
  await page.locator('.native-example').getByRole('link',{name:'Open Browser Linux'}).click();
  const sourceTools=page.locator('#linux-source-tools');
  if(!await sourceTools.evaluate(node=>node.open))await sourceTools.locator(':scope > summary').click();
  const path='native/examples/atomics-1/main.c',selection=page.locator('#linux-source-file'),editor=page.locator('#linux-source-code');
  await page.waitForFunction(path=>Array.from(document.querySelector('#linux-source-file').options).some(o=>o.value===path),path);
  await selection.selectOption(path);const original=fs.readFileSync(path,'utf8');assert.equal(await editor.inputValue(),original);
  const draft=original+'\n// retained synthetic atomic counter draft';await editor.fill(draft);
  const downloaded=page.waitForEvent('download');await page.locator('#linux-source-download').click();
  assert.equal(fs.readFileSync(await (await downloaded).path(),'utf8'),draft);
  await selection.selectOption('native/examples/atomics-2/main.c');await selection.selectOption(path);assert.equal(await editor.inputValue(),draft);
  await page.goto(url+'#/chapter/atomics/1');
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await context.setOffline(true);await page.reload();await expect(model.locator('.machine-feedback')).toContainText('previously checked');await page.goto(url+'#/architecture/coherence');await expect(model.locator('.machine-feedback')).toContainText('previously checked');await page.goto(url+'#/chapter/atomics/1');await page.locator('.native-example').getByRole('link',{name:'Open Browser Linux'}).click();if(!await sourceTools.evaluate(node=>node.open))await sourceTools.locator(':scope > summary').click();await selection.selectOption(path);assert.equal(await editor.inputValue(),draft);
  assert.deepEqual(errors,[]);await context.close();console.log('PASS actual coherence model, responsive controls, embedded route, independent transfer, draft export and offline progress');
 }finally{await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
