const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),{fixtures}=require('./architecture-scheduler-oracle.cjs');
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  // Separate fresh same-origin tabs, with no existing scheduler or pipeline completion.
  const syncContext=await browser.newContext();
  const a=await syncContext.newPage(),b=await syncContext.newPage();
  await Promise.all([a.goto(url+'#/architecture/pipeline'),b.goto(url+'#/chapter/execution/5')]);
  const component=p=>p.locator('[data-scheduler-model]'),feedback=p=>component(p).locator('[data-scheduler-feedback]'),transfer=p=>component(p).locator('[data-scheduler-transfer]');
  await expect(feedback(a)).toHaveText('');await expect(feedback(b)).toHaveText('');
  const pipeline=b.locator('[data-machine-model=pipeline] .machine-feedback'),pipelineBefore=await pipeline.textContent();
  await transfer(b).locator('[name=c]').fill('4'); // Active unsubmitted input must survive the storage event.
  for(const [name,value] of Object.entries({c:'2',d:'7',fifo:'9',sum:'18'}))await transfer(a).locator('[name='+name+']').fill(value);
  await transfer(a).getByRole('button').click();await expect(feedback(a)).toContainText('Correct.');
  await expect(feedback(b)).toHaveText('Transfer previously checked.');
  await expect(transfer(b).locator('[name=c]')).toHaveValue('4');await expect(pipeline).toHaveText(pipelineBefore);
  await transfer(b).getByRole('button').click();await expect(feedback(b)).toContainText('Not yet');
  const wrong=await feedback(b).textContent();
  // A second actual true storage event (isolated test context) must not overwrite active feedback.
  await b.evaluate(()=>{window.schedulerEventSeen=false;addEventListener('storage',e=>{if(e.key==='c-foundry:scheduler-transfer:v1'&&e.newValue==='true')window.schedulerEventSeen=true;});});
  await a.evaluate(()=>localStorage.removeItem('c-foundry:scheduler-transfer:v1'));
  await transfer(a).getByRole('button').click();await b.waitForFunction(()=>window.schedulerEventSeen);
  await expect(feedback(b)).toHaveText(wrong);await expect(transfer(b).locator('[name=c]')).toHaveValue('4');
  await b.goto(url+'#/architecture');await expect(b.locator('[data-machine-progress]')).toHaveText('0 / 16 machine transfer checks passed (separate from C lesson completion)');
  await b.goto(url+'#/chapter/execution/5');await expect(feedback(b)).toHaveText('Transfer previously checked.');
  await b.reload();await expect(feedback(b)).toHaveText('Transfer previously checked.');
  await syncContext.close();
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,acceptDownloads:true}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url+'#/architecture/pipeline');const model=page.locator('[data-scheduler-model]');await expect(model).toBeVisible();
  const prev=model.getByRole('button',{name:'Previous cycle'}),next=model.getByRole('button',{name:'Next cycle'}),reset=model.getByRole('button',{name:'Reset',exact:true}),input=model.locator('[data-scheduler-input]');
  fs.mkdirSync('test-results',{recursive:true});
  for(const theme of ['light','dark'])for(const width of [320,390,820,1440]){
   await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
   await input.selectOption('out-of-order');
   const p=await prev.boundingBox(),n=await next.boundingBox(),c=await model.locator('.scheduler-controls').boundingBox();
   assert.ok(p.height>=44&&n.height>=44&&p.x+p.width<=n.x);assert.ok(Math.abs(p.x-c.x)<2&&Math.abs(n.x+n.width-c.x-c.width)<2);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   const geometry=()=>model.locator('[data-scheduler-row]').evaluateAll(rows=>rows.map(row=>[Math.round(row.getBoundingClientRect().width),Math.round(row.getBoundingClientRect().height)]));
   const initial=await geometry();await next.focus();await page.keyboard.press('Enter');await expect(model).toHaveAttribute('data-scheduler-step','1');await prev.tap();await expect(model).toHaveAttribute('data-scheduler-step','0');
   for(let i=0;i<=8;i++){assert.deepEqual(await geometry(),initial,'stable rows '+theme+' '+width+' '+i);if(i<8)await next.tap();}
   if(width===390)await model.locator('.scheduler-table').screenshot({path:'test-results/scheduler-'+theme+'-390.png'});
   await reset.tap();await expect(model).toHaveAttribute('data-scheduler-step','0');
  }
  for(const [id,rows] of Object.entries(fixtures)){
   await input.selectOption(id);const values=id.endsWith('-edit')?[20,22,9,31]:[7,9,9,18],end=rows[3][2];
   for(let cycle=0;cycle<=end;cycle++){
    const active=rows.findIndex(r=>r[0]===cycle);assert.deepEqual(await model.locator('[data-scheduler-source-line][aria-current=step]').evaluateAll(nodes=>nodes.map(n=>n.dataset.schedulerSourceLine)),active<0?[]:[['A','B','C','D'][active]]);
    for(const [sel,k] of [['issue',0],['ready',1],['retire',2]])assert.deepEqual(await model.locator('[data-sch-'+sel+']').allTextContents(),rows.map(r=>r[k]<=cycle?String(r[k]):'—'));
    assert.deepEqual(await model.locator('[data-sch-value]').allTextContents(),rows.map((r,i)=>r[1]<=cycle?String(values[i]):'—'));
    await expect(model.locator('[data-scheduler-result]')).toHaveText(cycle===end?String(values[3]):'not retired');
    if(cycle<end)await next.click();
   }
  }
  await page.goto(url+'#/chapter/execution/5');await expect(model).toBeVisible();
  await expect(page.locator('[data-machine-model=pipeline]')).toBeVisible();
  const original=fs.readFileSync('native/architecture/scheduler-driver.c','utf8');
  assert.ok((await model.locator('pre code').allTextContents()).includes(original));
  await input.selectOption('out-of-order-edit');const prediction=model.locator('[data-scheduler-prediction]');
  await prediction.locator('[name=c]').fill('3');await prediction.locator('[name=d]').fill('8');await prediction.getByRole('button').click();await expect(model.locator('[data-scheduler-prediction-feedback]')).toContainText('Not yet');
  await prediction.locator('[name=c]').fill('2');await prediction.getByRole('button').click();await expect(model.locator('[data-scheduler-prediction-feedback]')).toContainText('Correct');
  for(let i=0;i<8;i++)await next.click();await expect(model.locator('[data-scheduler-result]')).toHaveText('31');
  const draft='// scheduler draft\nint main(void){return 0;}';await page.locator('#editor').fill(draft);
  const form=model.locator('[data-scheduler-transfer]');
  for(const [name,value] of Object.entries({c:'2',d:'7',fifo:'8',sum:'18'}))await form.locator('[name='+name+']').fill(value);
  await form.getByRole('button').click();await expect(model.locator('[data-scheduler-feedback]')).toContainText('Not yet');
  await form.locator('[name=fifo]').fill('9');await form.getByRole('button').click();await expect(model.locator('[data-scheduler-feedback]')).toContainText('Correct.');
  await model.locator('.machine-evidence summary').click();await model.getByRole('link',{name:'Open Browser Linux'}).click();
  const tools=page.locator('#linux-source-tools');if(!await tools.evaluate(e=>e.open))await tools.locator(':scope > summary').click();
  const path='native/architecture/scheduler-driver.c',select=page.locator('#linux-source-file'),editor=page.locator('#linux-source-code');
  await select.selectOption(path);const edited=original.replace('#define FIRST UINT32_C(7)','#define FIRST UINT32_C(20)');
  assert.equal(await editor.inputValue(),original);await editor.fill(edited);
  const download=page.waitForEvent('download');await page.locator('#linux-source-download').click();assert.equal(fs.readFileSync(await(await download).path(),'utf8'),edited);
  await page.goto(url+'#/chapter/execution/5');
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});await context.setOffline(true);await page.reload();
  await expect(model.locator('[data-scheduler-feedback]')).toContainText('previously checked');await expect(page.locator('#editor')).toHaveValue(draft);await expect(model.locator('[data-scheduler-cycle]')).toHaveText('Cycle 0 · before issue');
  await input.selectOption('out-of-order-transfer');for(let i=0;i<7;i++)await next.click();await expect(model.locator('[data-scheduler-result]')).toHaveText('18');
  await model.locator('.machine-evidence summary').click();await model.getByRole('link',{name:'Open Browser Linux'}).click();if(!await tools.evaluate(e=>e.open))await tools.locator(':scope > summary').click();await select.selectOption(path);assert.equal(await editor.inputValue(),edited);
  assert.deepEqual(errors,[]);await context.close();console.log('PASS actual scheduler routes, literal cycles, responsive keyboard/touch, independent prediction and transfer, offline lesson and guest source drafts, exact source export');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(error=>{console.error(error);process.exitCode=1});
