const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),{cells,inputs,oracle}=require('./architecture-locality-oracle.cjs');
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  await page.goto(url+'#/architecture/locality');const model=page.locator('[data-machine-model="locality"]');await expect(model).toBeVisible();
  const prev=model.getByRole('button',{name:'Previous access'}),next=model.getByRole('button',{name:'Next access'});
  for(const theme of ['light','dark'])for(const width of [320,390,768,1280]){
   await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
   const p=await prev.boundingBox(),n=await next.boundingBox(),c=await model.locator('.machine-controls').boundingBox();
   assert.ok(p.height>=44&&n.height>=44&&p.x+p.width<=n.x);assert.ok(Math.abs(p.x-c.x)<2&&Math.abs(n.x+n.width-c.x-c.width)<2);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await next.focus();await page.keyboard.press('Enter');await expect(model).toHaveAttribute('data-step','1');await prev.tap();await expect(model).toHaveAttribute('data-step','0');
  }
  for(const input of inputs){
   await model.locator('[data-machine-input]').selectOption(input);const expected=oracle(input);
   const bounds=()=>model.locator('[data-locality-cell],.locality-slots>div').evaluateAll(cells=>cells.map(cell=>{const r=cell.getBoundingClientRect(),f=cell.closest('figure').getBoundingClientRect();return [Math.round(r.x-f.x),Math.round(r.y-f.y),Math.round(r.width),Math.round(r.height)]}));const initial=await bounds();
   assert.deepEqual(await model.locator('.machine-instructions li').allTextContents(),expected.slice(1).map(s=>s.state[0]));
   for(const [i,s] of expected.entries()){
    assert.deepEqual(await model.locator('[data-machine-value]').allTextContents(),s.state.map(String));
    assert.deepEqual(await model.locator('[data-locality-cell] code').allTextContents(),cells.map(c=>c[0]));
    assert.equal(await model.locator('[data-locality-cell][data-target=true]').count(),i?1:0);
    if(i)await expect(model.locator('[data-locality-cell][data-target=true]')).toHaveAttribute('data-locality-cell',String(s.cell));
    assert.deepEqual(await model.locator('[data-locality-slot]').allTextContents(),s.state.slice(-2));
    assert.deepEqual(await bounds(),initial,'cell and slot geometry stays fixed');
    await expect(next).toHaveAttribute('aria-disabled',String(i===12));if(i<12)await next.click();
   }
  }
  await page.goto(url+'#/chapter/execution/1');await expect(model).toBeVisible();const draft='// locality draft\nint main(void){return 0;}';await page.locator('#editor').fill(draft);
  await page.evaluate(()=>{for(const id of ['pointer','branch','stride','width','build','call','loop','layout'])localStorage.setItem('c-foundry:machine-transfers:v1:'+id,'true');});await page.reload();await expect(model.locator('[data-machine-progress]')).toContainText('8 / 13');
  await model.locator('[name=coordinate]').selectOption('a[1][1]');await model.locator('[name=offset]').fill('12');await model.locator('[name=line]').fill('1');await model.locator('[name=misses]').fill('2');await model.locator('[name=sum]').fill('21');await model.getByRole('button',{name:'Check transfer'}).click();await expect(model.locator('.machine-feedback')).toContainText('Not yet');await expect(model.locator('[data-machine-progress]')).toContainText('8 / 13');await model.locator('[name=offset]').fill('16');await model.getByRole('button',{name:'Check transfer'}).click();await expect(model.locator('.machine-feedback')).toContainText('Correct.');
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});await context.setOffline(true);await page.reload();await expect(model.locator('[data-machine-progress]')).toContainText('9 / 13');await expect(page.locator('#editor')).toHaveValue(draft);
  assert.deepEqual(errors,[]);await context.close();console.log('PASS actual locality cache model states, stable cells/slots, responsive controls, independent transfer and offline draft');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
