const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),{instructions,trace}=require('./architecture-loop-oracle.cjs');
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  await page.goto(url+'#/architecture/loop');const model=page.locator('[data-machine-model="loop"]');await expect(model).toBeVisible();
  const prev=model.locator('[data-machine-move="-1"]'),next=model.locator('[data-machine-move="1"]');
  for(const theme of ['light','dark'])for(const width of [320,390,768,1280]){
   await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
   const p=await prev.boundingBox(),n=await next.boundingBox(),c=await model.locator('.machine-controls').boundingBox();
   assert.ok(p.height>=44&&n.height>=44&&p.x+p.width<=n.x);assert.ok(Math.abs(p.x-c.x)<2&&Math.abs(n.x+n.width-c.x-c.width)<2);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await next.focus();await page.keyboard.press('Enter');await expect(model).toHaveAttribute('data-step','1');await prev.tap();await expect(model).toHaveAttribute('data-step','0');
  }
  for(const n of [0,1,3,4]){
   await model.locator('[data-machine-input]').selectOption(String(n));const expected=trace(n);
   for(let i=0;i<expected.length;i++){
    assert.deepEqual(await model.locator('[data-machine-value]').allTextContents(),expected[i].state.map(String));
    assert.equal(await model.locator('[aria-current="step"]').count(),i?1:0);if(i){await expect(model.locator('[aria-current="step"]')).toHaveText(instructions[expected[i].active]);assert.equal(await model.locator('.machine-instructions').evaluate(list=>{const item=list.querySelector('[aria-current=step]').getBoundingClientRect(),box=list.getBoundingClientRect();return item.top>=box.top-1&&item.bottom<=box.bottom+1;}),true,'active instruction remains visible in full listing');}
    await expect(next).toHaveAttribute('aria-disabled',String(i===expected.length-1));if(i<expected.length-1)await next.click();
   }
  }
  await page.goto(url+'#/chapter/control-flow/3');await expect(model).toBeVisible();const draft='// loop model draft\nint main(void){return 0;}';await page.locator('#editor').fill(draft);
  await page.evaluate(()=>{for(const id of ['pointer','branch','stride','width','build','call'])localStorage.setItem('c-foundry:machine-transfers:v1:'+id,'true');});await page.reload();await expect(model.locator('[data-machine-progress]')).toContainText('6 / 11');
  await model.locator('[name=zfback]').fill('1');await model.locator('[name=nextback]').selectOption('addl %eax, %edx');await model.locator('[name=zfexit]').fill('1');await model.locator('[name=nextexit]').selectOption('movl %edx, %eax');await model.getByRole('button',{name:'Check transfer'}).click();await expect(model.locator('.machine-feedback')).toContainText('Not yet');await expect(model.locator('[data-machine-progress]')).toContainText('6 / 11');await model.locator('[name=zfback]').fill('0');await model.getByRole('button',{name:'Check transfer'}).click();await expect(model.locator('.machine-feedback')).toContainText('Correct.');
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});await context.setOffline(true);await page.reload();await expect(model.locator('[data-machine-progress]')).toContainText('7 / 11');await expect(page.locator('#editor')).toHaveValue(draft);
  assert.deepEqual(errors,[]);await context.close();console.log('PASS actual independent full loop traces, responsive opposite edges, keyboard/touch, draft and offline transfer');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
