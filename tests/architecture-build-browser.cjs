const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  await page.goto(url+'#/chapter/first-program/1');const draft='// build-path draft\nint main(void){return 0;}';await page.locator('#editor').fill(draft);
  // Lesson 1.1 no longer carries the build aside; the build path is opened from its own route.
  await expect(page.getByRole('link',{name:'Follow a complete native C build'})).toHaveCount(0);await expect(page.locator('[data-machine-model]')).toHaveCount(0);
  await page.goto(url+'#/architecture/build');
  const model=page.locator('[data-machine-model="build"]');await expect(model).toBeVisible();
  await expect(model.getByRole('heading',{name:'Complete C files and header'})).toBeVisible();
  const prev=model.locator('[data-machine-move="-1"]'),next=model.locator('[data-machine-move="1"]');
  for(const theme of ['light','dark'])for(const width of [320,390,768,1280]){
   await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
   const p=await prev.boundingBox(),n=await next.boundingBox(),c=await model.locator('.machine-controls').boundingBox();
   assert.ok(p.height>=44&&n.height>=44&&p.x+p.width<=n.x);assert.ok(Math.abs(p.x-c.x)<2&&Math.abs(n.x+n.width-c.x-c.width)<2);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,width+' '+theme+' overflow');
   await next.focus();await page.keyboard.press('Enter');await expect(model).toHaveAttribute('data-step','1');await prev.tap();await expect(model).toHaveAttribute('data-step','0');
  }
  for(const [input,prefix,base,out,missing] of [['starter','starter','4','7',false],['edited','edited','9','12',false],['missing','starter','4','not run',true]]){
   await model.locator('[data-machine-input]').selectOption(input);
   const expected=[
    [base,'build-main.c','build-rows.c','not inspected','not inspected','not built','not run'],
    [base,prefix+'-main.i',prefix+'-rows.i','declaration visible','definition visible','not built','not run'],
    [base,prefix+'-main.s',prefix+'-rows.s','call reference','function listing','not built','not run'],
    [base,prefix+'-main.o',prefix+'-rows.o','U row_count','T row_count','not linked','not run'],
    [base,prefix+'-main.o',prefix+'-rows.o',missing?'unresolved row_count':'resolved row_count',missing?'not supplied to linker':'included',missing?'link failed; no executable':'ELF executable','not run']
   ];
   if(!missing)expected.push([base,prefix+'-main.o',prefix+'-rows.o','resolved row_count','included','ELF executable',out]);
   for(let i=0;i<expected.length;i++){
    assert.deepEqual(await model.locator('[data-machine-value]').allTextContents(),expected[i]);
    assert.equal(await model.locator('[aria-current="step"]').count(),i?1:0);
    await expect(next).toHaveAttribute('aria-disabled',String(i===expected.length-1));
    if(i<expected.length-1)await next.click();
   }
   await next.evaluate(el=>el.click());await expect(model).toHaveAttribute('data-step',String(expected.length-1));
   if(missing){await expect(model.locator('[data-machine-why]')).toContainText('creates no executable');await expect(model.locator('[aria-current="step"]')).toHaveText('Link the objects');}
  }
  await model.getByText('Actual C compiler, object and link evidence',{exact:true}).click();
  await expect(model).toContainText('R_X86_64_PLT32');await expect(model).toContainText('Position-Independent Executable');await expect(model).toContainText('undefined reference');
  await page.goBack();await expect(page.locator('#editor')).toHaveValue(draft);
  await page.goto(url+'#/chapter/larger-programs/1');await expect(model.getByRole('heading',{name:'How these C files become a program'})).toBeVisible();
  await page.evaluate(()=>{for(const id of ['pointer','branch','stride','width'])localStorage.setItem('c-foundry:machine-transfers:v1:'+id,'true');});await page.reload();await expect(model.locator('[data-machine-progress]')).toContainText('4 / 16');
  await model.locator('[name=provider]').selectOption('rows.o');await model.locator('[name=result]').fill('12');await model.getByRole('button',{name:'Check transfer'}).click();await expect(model.locator('.machine-feedback')).toContainText('Correct.');
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await context.setOffline(true);await page.reload();await expect(model.locator('[data-machine-progress]')).toContainText('5 / 16');await expect(model.locator('.machine-feedback')).toContainText('previously checked');
  assert.deepEqual(errors,[]);await context.close();console.log('PASS three actual build model scenarios, two anchors, four widths/two themes, opposite edges, draft, separate transfer and offline restore');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
