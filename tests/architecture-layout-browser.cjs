const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),{instructions,cases,trace,ranges,values}=require('./architecture-layout-oracle.cjs');
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  await page.goto(url+'#/architecture/layout');const model=page.locator('[data-machine-model="layout"]');await expect(model).toBeVisible();
  const prompt='Choose a row and member in Model input. Predict the record offset, member offset, field address and returned value before stepping. Then calculate the unfamiliar four-row case in Independent transfer check, enter all four fields and choose Check transfer.';
  await expect(model.getByText(prompt,{exact:true})).toBeVisible();
  await expect(model.locator('[data-machine-input] option')).toHaveCount(6);
  assert.deepEqual(await model.locator('form[data-machine-transfer="layout"] input').evaluateAll(nodes=>nodes.map(n=>n.name)),['stride','offset','address','result']);
  const prev=model.locator('[data-machine-move="-1"]'),next=model.locator('[data-machine-move="1"]');
  for(const theme of ['light','dark'])for(const width of [320,390,768,1280]){
   await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
   const p=await prev.boundingBox(),n=await next.boundingBox(),c=await model.locator('.machine-controls').boundingBox();
   assert.ok(p.height>=44&&n.height>=44&&p.x+p.width<=n.x);assert.ok(Math.abs(p.x-c.x)<2&&Math.abs(n.x+n.width-c.x-c.width)<2);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await next.focus();await page.keyboard.press('Enter');await expect(model).toHaveAttribute('data-step','1');await prev.tap();await expect(model).toHaveAttribute('data-step','0');
  }
  for(const c of cases){
   await model.locator('[data-machine-input]').selectOption(c[0]);const expected=trace(c);
   await expect(model.locator('[data-machine-flow]')).toHaveText('Base + index × record stride + member offset → predicted address');
   assert.equal(0x2000+c[1]*12+c[3],parseInt(c[4],16));
   const cellBounds=()=>model.locator('[data-layout-cell]').evaluateAll(cells=>cells.map(cell=>{const r=cell.getBoundingClientRect(),parent=cell.closest('figure').getBoundingClientRect();return [Math.round(r.x-parent.x),Math.round(r.y-parent.y),Math.round(r.width),Math.round(r.height)];}));const startBounds=await cellBounds();
   for(let i=0;i<expected.length;i++){
    assert.deepEqual(await model.locator('[data-machine-value]').allTextContents(),expected[i].state.map(String));
    assert.equal(await model.locator('[aria-current="step"]').count(),i?1:0);if(i)await expect(model.locator('[aria-current="step"]')).toHaveText(instructions[expected[i].active]);
    assert.deepEqual(await model.locator('[data-layout-cell] code').allTextContents(),ranges);assert.deepEqual(await model.locator('[data-layout-cell] strong').allTextContents(),values);assert.deepEqual(await cellBounds(),startBounds,'record range boxes remain stable while stepping');
    await expect(model.locator('[data-layout-cell][data-target=true]')).toHaveAttribute('data-layout-cell',c[8]);await expect(model.locator('[data-layout-cell][data-target=true]')).toHaveAttribute('data-phase',i<2?'prediction':'read');
    assert.equal(await model.locator('[data-padding=true][data-target=true]').count(),0);
    await expect(next).toHaveAttribute('aria-disabled',String(i===3));if(i<3)await next.click();
   }
  }
  await page.goto(url+'#/chapter/structured-data/3');await expect(model).toBeVisible();const draft='// layout model draft\nint main(void){return 0;}';await page.locator('#editor').fill(draft);
  await page.evaluate(()=>{for(const id of ['pointer','branch','stride','width','build','call','loop'])localStorage.setItem('c-foundry:machine-transfers:v1:'+id,'true');});await page.reload();await expect(model.locator('[data-machine-progress]')).toContainText('7 / 13');
  await model.locator('[name=stride]').fill('9');await model.locator('[name=offset]').fill('44');await model.locator('[name=address]').fill('8236');await model.locator('[name=result]').fill('0');await model.getByRole('button',{name:'Check transfer'}).click();await expect(model.locator('.machine-feedback')).toContainText('Not yet');await expect(model.locator('[data-machine-progress]')).toContainText('7 / 13');await model.locator('[name=stride]').fill('12');await model.getByRole('button',{name:'Check transfer'}).click();await expect(model.locator('.machine-feedback')).toContainText('Correct.');
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});await context.setOffline(true);await page.reload();await expect(model.locator('[data-machine-progress]')).toContainText('8 / 13');await expect(page.locator('#editor')).toHaveValue(draft);
  assert.deepEqual(errors,[]);await context.close();console.log('PASS actual layout model states, byte ranges/padding and named fields, responsive controls, independent transfer and offline draft');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
