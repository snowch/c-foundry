const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
async function verifyTlb(){
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath()),headless:true});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  await page.goto(url+'#/architecture/tlb');
  const model=page.locator('[data-machine-model=tlb]'),prev=model.getByRole('button',{name:'Previous access'}),next=model.getByRole('button',{name:'Next access'}),reset=model.getByRole('button',{name:'Reset',exact:true});
  await expect(model).toBeVisible();
  for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
   await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   const a=await prev.boundingBox(),b=await next.boundingBox(),c=await model.locator('.machine-controls').boundingBox();
   assert.ok(a.height>=44&&b.height>=44&&a.x>=c.x-1&&b.x+b.width<=c.x+c.width+1&&b.x>=a.x+a.width);
   await reset.click();await next.tap();await expect(model.locator('[data-machine-value="11"]')).toHaveText('0x93');
   await prev.tap();await expect(model).toHaveAttribute('data-step','0');
   await expect(model.locator('[data-tlb-residents] tr td:first-of-type').first()).toHaveText('empty');
  }
  await page.setViewportSize({width:390,height:900});
  await next.focus();await next.press('Enter');await next.press('Space');await expect(model.locator('[data-machine-value="7"]')).toHaveText('no walk');
  await next.press('Enter');await next.click();await expect(model.locator('[data-machine-value="10"]')).toHaveText('protection');
  await expect(model.locator('[data-machine-value="11"]')).toHaveText('—');
  await next.click();await expect(model.locator('[data-machine-value="10"]')).toHaveText('nonpresent leaf');
  await next.click();await expect(model.locator('[data-machine-value="7"]')).toHaveText('root only; root absent');
  for(let i=6;i<8;i++)await next.click();
  assert.deepEqual((await model.locator('[data-machine-value]').allTextContents()).slice(-4),['2','6','3','5']);
  assert.deepEqual(await model.locator('[data-tlb-residents] tr td:first-of-type').allTextContents(),['1','3']);
  await expect(next).toHaveAttribute('aria-disabled','true');await prev.click();await expect(model).toHaveAttribute('data-step','7');
  for(const [value,count,totals,entries] of [['lru',5,['2','3','0','5'],['1','3']],['denied',4,['1','3','1','3'],['3','1']],['cold-write',4,['2','2','2','2'],['2','empty']]]){
   await model.locator('[data-machine-input]').selectOption(value);await expect(model).toHaveAttribute('data-step','0');
   for(let i=0;i<count;i++)await next.click();
   assert.deepEqual((await model.locator('[data-machine-value]').allTextContents()).slice(-4),totals);
   assert.deepEqual(await model.locator('[data-tlb-residents] tr td:first-of-type').allTextContents(),entries);
   await reset.click();await expect(model).toHaveAttribute('data-step','0');
  }
  await page.goto(url+'#/chapter/allocation/1');await expect(model).toBeVisible();await expect(page.locator('[data-machine-model=virtual]')).toBeVisible();
  const draft='// retained allocation reading draft\nint main(void){return 0;}';await page.locator('#editor').fill(draft);
  for(const [name,value] of Object.entries({root:'1',leaf:'3',offset:'4',physical:'181',hits:'2',faults:'1'}))await model.locator('[name='+name+']').fill(value);
  await model.getByRole('button',{name:'Check transfer'}).click();await expect(model.locator('.machine-feedback')).toContainText('Not yet');
  assert.equal(await page.evaluate(()=>localStorage.getItem('c-foundry:machine-transfers:v1:tlb')),null);
  await model.locator('[name=physical]').fill('180');await model.getByRole('button',{name:'Check transfer'}).click();await expect(model.locator('.machine-feedback')).toContainText('Correct');
  await expect(page.locator('[data-machine-model=virtual] [data-machine-progress]')).toContainText('1 / 16');
  await model.locator('.machine-evidence summary').click();await model.getByRole('link',{name:'Open Browser Linux'}).click();
  const tools=page.locator('#linux-source-tools');if(!await tools.evaluate(e=>e.open))await tools.locator(':scope > summary').click();
  const path='native/architecture/tlb-mapping.c',select=page.locator('#linux-source-file'),editor=page.locator('#linux-source-code');
  await page.waitForFunction(p=>[...document.querySelector('#linux-source-file').options].some(o=>o.value===p),path);await select.selectOption(path);
  const original=fs.readFileSync(path,'utf8'),edited=original.replace('#define FIRST 17','#define FIRST 23');
  assert.equal(await editor.inputValue(),original);await editor.fill(edited);
  const download=page.waitForEvent('download');await page.locator('#linux-source-download').click();assert.equal(fs.readFileSync(await(await download).path(),'utf8'),edited);
  await page.goto(url+'#/chapter/allocation/1');await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await context.setOffline(true);await page.reload();await expect(model.locator('.machine-feedback')).toContainText('Transfer previously checked');await expect(page.locator('#editor')).toHaveValue(draft);
  await model.locator('.machine-evidence summary').click();await model.getByRole('link',{name:'Open Browser Linux'}).click();if(!await tools.evaluate(e=>e.open))await tools.locator(':scope > summary').click();await select.selectOption(path);assert.equal(await editor.inputValue(),edited);
  assert.deepEqual(errors,[]);await context.close();
  console.log('PASS actual TLB routes and literal faults/LRU, responsive keyboard/touch, independent transfer, offline allocation and mapping drafts, exact export');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
}
module.exports=verifyTlb;
if(require.main===module)verifyTlb().catch(e=>{console.error(e);process.exitCode=1});
