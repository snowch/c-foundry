const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
async function verifyPredictor(){
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath()),headless:true});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  await page.goto(url+'#/architecture/predictor');
  const model=page.locator('[data-machine-model=predictor]'),prev=model.getByRole('button',{name:'Previous outcome'}),next=model.getByRole('button',{name:'Next outcome'}),reset=model.getByRole('button',{name:'Reset model'});
  await expect(model).toBeVisible();
  for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
   await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   const a=await prev.boundingBox(),b=await next.boundingBox();assert.ok(a.height>=44&&b.height>=44&&b.x>=a.x+a.width);
   for(const [input,one,two,state] of [['50',4,5,2],['80',6,5,0],['all-t',7,7,3],['all-n',8,8,0],['alternating',0,0,1]]){
    await model.locator('[data-machine-input]').selectOption(input);
    await expect(model.locator('[data-predictor-rows] tr').first().locator('td').first()).toHaveText('—');
    for(let i=0;i<8;i++)await next.click();
    await expect(model.locator('[data-machine-value="5"]')).toHaveText(String(one));
    await expect(model.locator('[data-machine-value="6"]')).toHaveText(String(two));
    await expect(model.locator('[data-machine-value="4"]')).toHaveText(String(state));
    await expect(next).toHaveAttribute('aria-disabled','true');await prev.tap();await expect(model).toHaveAttribute('data-step','7');
    await reset.click();await expect(model).toHaveAttribute('data-step','0');
   }
  }
  await model.locator('[data-machine-input]').selectOption('50');await next.focus();await next.press('Enter');await expect(model).toHaveAttribute('data-step','1');await next.press('Space');await expect(model.locator('[data-predictor-rows] tr').nth(1).locator('td').nth(2)).toHaveText('2 → T → 3');
  await prev.focus();await prev.press('Enter');await expect(model).toHaveAttribute('data-step','1');
  await page.setViewportSize({width:390,height:900});fs.mkdirSync('test-results',{recursive:true});await model.locator('.machine-predictor').screenshot({path:'test-results/predictor-history.png'});
  for(const topic of ['1','3']){await page.goto(url+'#/chapter/control-flow/'+topic);await expect(page.locator('a[href="#/architecture/predictor"]:visible').first()).toBeVisible();}
  await page.goto(url+'#/chapter/control-flow/4');await expect(model).toBeVisible();
  for(const [name,value] of Object.entries({one:'3',two:'3',final:'2'}))await model.locator('[name='+name+']').fill(value);
  await model.getByRole('button',{name:'Check transfer'}).click();await expect(model.locator('.machine-feedback')).toContainText('Not yet');
  await model.locator('[name=one]').fill('4');await model.getByRole('button',{name:'Check transfer'}).click();await expect(model.locator('.machine-feedback')).toContainText('Correct');
  await model.locator('.machine-evidence summary').click();await model.getByRole('link',{name:'Open Browser Linux'}).click();
  const tools=page.locator('#linux-source-tools');if(!await tools.evaluate(e=>e.open))await tools.locator(':scope > summary').click();
  const path='native/architecture/predictor-driver.c',select=page.locator('#linux-source-file'),editor=page.locator('#linux-source-code');
  await page.waitForFunction(p=>[...document.querySelector('#linux-source-file').options].some(o=>o.value===p),path);await select.selectOption(path);
  const original=fs.readFileSync(path,'utf8'),edited=original.replace('#define THRESHOLD 50','#define THRESHOLD 80');assert.equal(await editor.inputValue(),original);await editor.fill(edited);
  const download=page.waitForEvent('download');await page.locator('#linux-source-download').click();assert.equal(fs.readFileSync(await (await download).path(),'utf8'),edited);
  await page.goto(url+'#/architecture/predictor');await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await context.setOffline(true);await page.reload();await expect(model.locator('.machine-feedback')).toContainText('Transfer previously checked');
  await model.locator('.machine-evidence summary').click();await model.getByRole('link',{name:'Open Browser Linux'}).click();if(!await tools.evaluate(e=>e.open))await tools.locator(':scope > summary').click();await select.selectOption(path);assert.equal(await editor.inputValue(),edited);
  assert.deepEqual(errors,[]);await context.close();console.log('PASS actual predictor model: literal boundaries, responsive keyboard/touch, C links, independent transfer, current-version offline progress and editable C draft export');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
}
module.exports=verifyPredictor;
if(require.main===module)verifyPredictor().catch(e=>{console.error(e);process.exitCode=1});
