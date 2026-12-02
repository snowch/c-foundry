const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  await page.goto(url+'#/architecture/call');const model=page.locator('[data-machine-model="call"]');await expect(model).toBeVisible();
  const prev=model.locator('[data-machine-move="-1"]'),next=model.locator('[data-machine-move="1"]');
  for(const theme of ['light','dark'])for(const width of [320,390,768,1280]){
   await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
   const p=await prev.boundingBox(),n=await next.boundingBox(),c=await model.locator('.machine-controls').boundingBox();
   assert.ok(p.height>=44&&n.height>=44&&p.x+p.width<=n.x);assert.ok(Math.abs(p.x-c.x)<2&&Math.abs(n.x+n.width-c.x-c.width)<2);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await next.focus();await page.keyboard.press('Enter');await expect(model).toHaveAttribute('data-step','1');await prev.tap();await expect(model).toHaveAttribute('data-step','0');
  }
  for(const [x,v,r] of [['3','4','8'],['7','8','16'],['-2','-1','-2']]){
   await model.locator('[data-machine-input]').selectOption(x);
   const want=[['not yet assigned','0x1008'],['not yet assigned','0x1000'],['not yet assigned','0x0ff8'],[v,'0x0ff8'],[v,'0x1000'],[v,'0x1008'],[r,'0x1008'],[r,'0x1010']];
   for(let i=0;i<want.length;i++){assert.deepEqual((await model.locator('[data-machine-value]').allTextContents()).slice(1,3),want[i]);await expect(next).toHaveAttribute('aria-disabled',String(i===7));if(i<7)await next.click();}
  }
  await page.goto(url+'#/chapter/functions/2');await expect(model).toBeVisible();const draft='// call-model draft\nint main(void){return 0;}';await page.locator('#editor').fill(draft);
  await page.evaluate(()=>{for(const id of ['pointer','branch','stride','width','build'])localStorage.setItem('c-foundry:machine-transfers:v1:'+id,'true');});await page.reload();await expect(model.locator('[data-machine-progress]')).toContainText('5 / 14');
  await model.locator('[name=callrsp]').fill('12288');await model.locator('[name=retrsp]').fill('12288');await model.locator('[name=resume]').selectOption('addq $8, %rsp');await model.locator('[name=live]').selectOption('outer only');await model.getByRole('button',{name:'Check transfer'}).click();await expect(model.locator('.machine-feedback')).toContainText('Not yet');await expect(model.locator('[data-machine-progress]')).toContainText('5 / 14');await model.locator('[name=callrsp]').fill('12280');await model.getByRole('button',{name:'Check transfer'}).click();await expect(model.locator('.machine-feedback')).toContainText('Correct.');
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});await context.setOffline(true);await page.reload();await expect(model.locator('[data-machine-progress]')).toContainText('6 / 14');await expect(page.locator('#editor')).toHaveValue(draft);
  assert.deepEqual(errors,[]);await context.close();console.log('PASS actual call states, four widths/two themes, opposite-edge controls, draft and offline progress');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
