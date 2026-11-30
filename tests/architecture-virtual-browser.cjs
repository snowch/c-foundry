const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const {server,url}=await start({root:'.build/site'});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath()),headless:true});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true});
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await page.goto(url+'#/architecture/virtual');
  const model=page.locator('[data-machine-model="virtual"]'),prev=model.getByRole('button',{name:'Previous stage'}),next=model.getByRole('button',{name:'Next stage'});
  await expect(model).toBeVisible();
  for(const width of [320,390,768,1280]){
   await page.setViewportSize({width,height:900});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   const a=await prev.boundingBox(),b=await next.boundingBox();
   assert.ok(a.height>=44&&b.height>=44&&b.x>a.x+a.width);
   for(const [input,output] of [['read47','159'],['read48','64'],['write46','158'],['write52','no completed access'],['read64','no completed access']]){
    await model.locator('[data-machine-input]').selectOption(input);
    await expect(model.locator('[data-machine-value="6"]')).toHaveText('—');
    for(let i=0;i<4;i++)await next.tap();
    await expect(model.locator('[data-machine-value="6"]')).toHaveText(output);
    if(input==='write46'){
     await expect(model.locator('[data-virtual-page="2"]')).toHaveAttribute('data-target','true');
     await expect(model.locator('[data-machine-value="2"]')).toHaveText('2');
     await expect(model.locator('[data-machine-value="3"]')).toHaveText('14');
     await expect(model.locator('[data-machine-value="4"]')).toHaveText('9');
     await expect(model.locator('[data-machine-value="5"]')).toHaveText('read/write');
     await expect(model.locator('[data-machine-why]')).toContainText('no memory update is simulated');
     if(width===390)await model.locator('.machine-virtual').screenshot({path:'test-results/virtual-permitted-write-390.png'});
    }
    await expect(next).toHaveAttribute('aria-disabled','true');await next.dispatchEvent('click');await expect(model).toHaveAttribute('data-step','4');
    await prev.focus();await page.keyboard.press('Enter');await expect(model.locator('[data-machine-value="6"]')).toHaveText('—');
   }
   if(width===390)await model.locator('.machine-virtual').screenshot({path:'test-results/virtual-unmapped-390.png'});
  }
  const source=await model.locator('.machine-code-pair pre code').textContent();
  assert.equal(source,fs.readFileSync('native/architecture/virtual.c','utf8'));
  await page.goto(url+'#/chapter/allocation/1');
  await expect(model).toBeVisible();
  await expect(model).toContainText('run the original malloc example in Chapter 7 lesson 1');
  const editor=page.locator('#editor'),original=await editor.inputValue(),draft=original+'\n// retained allocation draft';
  await editor.fill(draft);
  await page.locator('#editor-tools summary').click();
  const downloadPromise=page.waitForEvent('download');
  await page.locator('#download-button').click();
  const download=await downloadPromise;
  const exported=fs.readFileSync(await download.path(),'utf8');
  assert.equal(exported,draft);
  await editor.fill(source);
  const run=async output=>{await page.locator('#run-button').click();await page.waitForFunction(()=>!document.querySelector('#editor').readOnly,null,{timeout:120000});await expect(page.locator('#engine-status')).toHaveText('Run finished');await expect(page.locator('#output')).toHaveText(output);};
  await run('local=10 allocated=11');
  await editor.fill(source.replace('#define FIRST 1','#define FIRST 20'));await run('local=29 allocated=30');
  if(!await page.locator('#editor-tools').evaluate(el=>el.open))await page.locator('#editor-tools summary').click();
  await page.locator('#reset-button').click();
  assert.equal(await editor.inputValue(),original);await run('15');
  await editor.fill(exported);
  for(const [name,value] of Object.entries({offset1:'31',address1:'415',offset2:'0',address2:'96'}))await model.locator('[name='+name+']').fill(value);
  await model.locator('[name=write]').selectOption('completes');await model.getByRole('button',{name:'Check transfer'}).click();await expect(model.locator('.machine-feedback')).toContainText('Not yet');
  await model.locator('[name=write]').selectOption('denied');await model.getByRole('button',{name:'Check transfer'}).click();await expect(model.locator('.machine-feedback')).toContainText('Correct');
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await context.setOffline(true);await page.reload();await expect(model.locator('.machine-feedback')).toContainText('previously checked');
  assert.equal(await editor.inputValue(),draft);await page.goto(url+'#/architecture/virtual');await expect(model.locator('.machine-feedback')).toContainText('previously checked');
  assert.deepEqual(errors,[]);await context.close();console.log('PASS actual virtual model, responsive controls, C edit/run/restore, transfer, offline draft');
 }finally{await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
