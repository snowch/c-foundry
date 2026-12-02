const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
async function verifyCacheGeometry(){
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath()),headless:true});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  await page.goto(url+'#/architecture/cache-geometry');
  const model=page.locator('[data-machine-model=cache-geometry]'),prev=model.getByRole('button',{name:'Previous access'}),next=model.getByRole('button',{name:'Next access'}),reset=model.getByRole('button',{name:'Reset',exact:true});
  await expect(model).toBeVisible();
  for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
   await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   const a=await prev.boundingBox(),b=await next.boundingBox(),c=await model.locator('.machine-controls').boundingBox();
   assert.ok(a.height>=44&&b.height>=44&&a.x>=c.x-1&&b.x+b.width<=c.x+c.width+1&&b.x>=a.x+a.width);
   await reset.click();await next.tap();await expect(model.locator('[data-machine-value="5"]')).toHaveText('cold');await prev.tap();
   await expect(model).toHaveAttribute('data-step','0');await expect(model.locator('[data-cache-shadow]')).toHaveText('empty');
  }
  await page.setViewportSize({width:390,height:900});
  await next.focus();await next.press('Enter');await next.press('Space');await expect(model.locator('[data-cache-residents] td').first()).toHaveText('1, 0');
  await next.press('Enter');await expect(model.locator('[data-cache-residents] td').first()).toHaveText('0, 1');
  await next.click();await expect(model.locator('[data-machine-value="6"]')).toHaveText('block 2 (tag 1)');
  await next.click();await expect(model.locator('[data-machine-value="5"]')).toHaveText('conflict');
  for(let i=5;i<9;i++)await next.click();await expect(model.locator('[data-machine-value="5"]')).toHaveText('capacity');
  assert.deepEqual((await model.locator('[data-machine-value]').allTextContents()).slice(-4),['1','6','1','1']);
  await expect(next).toHaveAttribute('aria-disabled','true');await prev.click();await expect(model).toHaveAttribute('data-step','8');
  for(const [input,count,totals] of [['direct',9,['2','6','0','1']],['rows',24,['18','6','0','0']],['columns',24,['0','6','0','18']]]){
   await model.locator('[data-machine-input]').selectOption(input);await expect(model).toHaveAttribute('data-step','0');
   for(let i=0;i<count;i++)await next.click();
   assert.deepEqual((await model.locator('[data-machine-value]').allTextContents()).slice(-4),totals);
   await expect(next).toHaveAttribute('aria-disabled','true');
   await reset.click();await expect(model).toHaveAttribute('data-step','0');
  }
  await page.goto(url+'#/chapter/structured-data/3');await expect(model).toBeVisible();await expect(page.locator('[data-machine-model=layout]')).toBeVisible();
  const draft='// retained layout reading draft\nint main(void){return 0;}';await page.locator('#editor').fill(draft);
  for(const [name,value] of Object.entries({within:'0',set:'1',fit:'4',conflict:'3'}))await model.locator('[name='+name+']').fill(value);
  await model.getByRole('button',{name:'Check transfer'}).click();await expect(model.locator('.machine-feedback')).toContainText('Not yet');
  assert.equal(await page.evaluate(()=>localStorage.getItem('c-foundry:machine-transfers:v1:cache-geometry')),null);
  await model.locator('[name=within]').fill('15');await model.getByRole('button',{name:'Check transfer'}).click();await expect(model.locator('.machine-feedback')).toContainText('Correct');
  await expect(page.locator('[data-machine-model=layout] [data-machine-progress]')).toContainText('1 / 16');
  await model.locator('.machine-evidence summary').click();await model.getByRole('link',{name:'Open Browser Linux'}).click();
  const tools=page.locator('#linux-source-tools');if(!await tools.evaluate(e=>e.open))await tools.locator(':scope > summary').click();
  const path='native/architecture/cache-geometry-driver.c',select=page.locator('#linux-source-file'),editor=page.locator('#linux-source-code');
  await page.waitForFunction(p=>[...document.querySelector('#linux-source-file').options].some(o=>o.value===p),path);await select.selectOption(path);
  const original=fs.readFileSync(path,'utf8'),edited=original.replace('#define LAST 24','#define LAST 40');
  assert.equal(await editor.inputValue(),original);await editor.fill(edited);
  const download=page.waitForEvent('download');await page.locator('#linux-source-download').click();assert.equal(fs.readFileSync(await (await download).path(),'utf8'),edited);
  await page.goto(url+'#/chapter/structured-data/3');await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await context.setOffline(true);await page.reload();await expect(model.locator('.machine-feedback')).toContainText('Transfer previously checked');await expect(page.locator('#editor')).toHaveValue(draft);
  await model.locator('.machine-evidence summary').click();await model.getByRole('link',{name:'Open Browser Linux'}).click();if(!await tools.evaluate(e=>e.open))await tools.locator(':scope > summary').click();await select.selectOption(path);assert.equal(await editor.inputValue(),edited);
  assert.deepEqual(errors,[]);await context.close();console.log('PASS actual cache geometry routes, model boundaries, responsive keyboard/touch, independent transfer, current-version offline progress and both C drafts');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
}
module.exports=verifyCacheGeometry;
if(require.main===module)verifyCacheGeometry().catch(e=>{console.error(e);process.exitCode=1});
