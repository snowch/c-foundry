const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const {server,url}=await start({root:'.build/site'});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath()),headless:true});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true});
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url+'#/architecture/simd');
  const model=page.locator('[data-machine-model=simd]'),prev=model.getByRole('button',{name:'Previous stage'}),next=model.getByRole('button',{name:'Next stage'});
  await expect(model).toBeVisible();
  for(const width of [320,390,768,1280]){
   await page.setViewportSize({width,height:900});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   const a=await prev.boundingBox(),b=await next.boundingBox();
   assert.ok(a.height>=44&&b.height>=44&&b.x>a.x+a.width);
   for(const [input,n,final,mask] of [['six',5,'0, 2, 4, 5',5],['edit',5,'4',0],['multi',6,'0, 2, 5, 6, 8',5],['high',4,'1, 2, 4',6],['short',4,'0, 2',null],['empty',1,'none',null]]){
    await model.locator('[data-machine-input]').selectOption(input);
    await expect(model.locator('[data-machine-value="4"]')).toHaveText('none');
    await next.click();
    if(mask!==null)await expect(model.locator('[data-simd-caption]')).toHaveText('Batch base = 0; vector mask = '+mask+' (decimal).');
    else await expect(model.locator('[data-simd-caption]')).toHaveText('No active vector batch.');
    for(let i=1;i<n;i++){await next.click();if(input==='multi'&&i===2){await expect(model.locator('[data-simd-caption]')).toHaveText('Batch base = 4; vector mask = 6 (decimal).');await expect(model.locator('[data-machine-value="6"]')).toHaveText('4');}if(input==='multi'&&i===3)await expect(model.locator('[data-machine-value="4"]')).toHaveText('0, 2, 5, 6');}
    await expect(model.locator('[data-machine-value="4"]')).toHaveText(final);
    await expect(next).toHaveAttribute('aria-disabled','true');
    await prev.click();await expect(model).toHaveAttribute('data-step',String(n-1));
   }
  }
  await model.locator('[data-machine-input]').selectOption('high');await next.click();
  await model.locator('[data-simd-lanes]').screenshot({path:'test-results/simd-lanes.png'});
  await page.goto(url+'#/chapter/execution/2');await expect(model).toBeVisible();
  const editor=page.locator('#inline-editor-host #editor');await editor.waitFor();
  const original=await editor.inputValue(),draft=original+'\n// retained learner filter draft';
  await editor.fill(draft);
  const tools=page.locator('#editor-tools');if(!await tools.evaluate(el=>el.open))await tools.locator('summary').click();
  const wait=page.waitForEvent('download');await page.locator('#download-button').click();
  const exported=fs.readFileSync(await (await wait).path(),'utf8');assert.equal(exported,draft);
  await editor.fill(original.replace('threshold = 90','threshold = 80'));
  await page.locator('#run-button').click();await page.waitForFunction(()=>!document.querySelector('#editor').readOnly,null,{timeout:120000});
  await expect(page.locator('#engine-status')).toHaveText('Run finished');
  const output=await page.locator('#output').textContent();
  assert.match(output,/Grace/);assert.match(output,/examined=3 matched=3/);
  await editor.fill(exported);
  for(const [name,value] of Object.entries({mask:'4',tail:'3',count:'3',last:'5'}))await model.locator('[name='+name+']').fill(value);
  await model.getByRole('button',{name:'Check transfer'}).click();await expect(model.locator('.machine-feedback')).toContainText('Not yet');
  await model.locator('[name=mask]').fill('5');await model.getByRole('button',{name:'Check transfer'}).click();await expect(model.locator('.machine-feedback')).toContainText('Correct');
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await context.setOffline(true);await page.reload();await expect(model.locator('.machine-feedback')).toContainText('previously checked');
  assert.equal(await editor.inputValue(),draft);await page.goto(url+'#/architecture/simd');await expect(model.locator('.machine-feedback')).toContainText('previously checked');
  assert.deepEqual(errors,[]);await context.close();console.log('PASS actual SIMD model, responsive stage controls, original C filter edit, export/restore, transfer and offline draft');
 }finally{await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
