const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),{inputs,oracle,visibleRows}=require('./architecture-pipeline-oracle.cjs');
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  await page.goto(url+'#/architecture/pipeline');const model=page.locator('[data-machine-model="pipeline"]');await expect(model).toBeVisible();
  const prev=model.getByRole('button',{name:'Previous cycle'}),next=model.getByRole('button',{name:'Next cycle'});
  fs.mkdirSync('test-results',{recursive:true});
  for(const theme of ['light','dark'])for(const width of [320,390,768,1280]){
   await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
   const p=await prev.boundingBox(),n=await next.boundingBox(),c=await model.locator('.machine-controls').boundingBox();
   assert.ok(p.height>=44&&n.height>=44&&p.x+p.width<=n.x);assert.ok(Math.abs(p.x-c.x)<2&&Math.abs(n.x+n.width-c.x-c.width)<2);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await model.locator('[data-machine-input]').selectOption('two');
   const bounds=()=>model.locator('[data-pipeline-row]').evaluateAll(rows=>rows.map(row=>{const r=row.getBoundingClientRect(),f=row.closest('figure').getBoundingClientRect();return [Math.round(r.x-f.x),Math.round(r.y-f.y),Math.round(r.width),Math.round(r.height)]}));const initial=await bounds();
   await next.focus();await page.keyboard.press('Enter');await expect(model).toHaveAttribute('data-step','1');await prev.tap();await expect(model).toHaveAttribute('data-step','0');
   for(let i=0;i<=9;i++){
    assert.deepEqual(await bounds(),initial,'schedule geometry stays fixed '+width+' '+theme+' cycle '+i);
    if(width===390&&[0,3,9].includes(i))await model.locator('.machine-pipeline').screenshot({path:`test-results/pipeline-${theme}-390-cycle-${i}.png`});
    if(i<9)await next.tap();
   }
  }
  for(const input of inputs){
   await model.locator('[data-machine-input]').selectOption(input);const {rows,states}=oracle(input);
   await expect(model.locator('.machine-step')).toHaveText('Cycle 0 · before issue');
   assert.deepEqual(await model.locator('[data-pipeline-row]').evaluateAll(nodes=>nodes.map(row=>[...row.cells].slice(0,3).map(c=>c.textContent))),visibleRows(rows,0));
   for(const [i,s] of states.entries()){
    assert.deepEqual(await model.locator('[data-pipeline-row]').evaluateAll(nodes=>nodes.map(row=>[...row.cells].slice(0,3).map(c=>c.textContent))),visibleRows(rows,i));
    await expect(model.locator('.machine-step')).toHaveText(i===0?'Cycle 0 · before issue':'Cycle '+i+(i===states.length-1?' · final result ready':''));
    assert.deepEqual(await model.locator('[data-machine-value]').allTextContents(),s.state.map(String));
    assert.deepEqual(await model.locator('[data-pipeline-status]').allTextContents(),s.statuses);
    assert.equal(await model.locator('.machine-instructions [aria-current=step]').count(),s.active<0?0:1);
    await expect(prev).toHaveAttribute('aria-disabled',String(i===0));await expect(next).toHaveAttribute('aria-disabled',String(i===states.length-1));
    if(i<states.length-1)await next.click();
   }
  }
  await page.goto(url+'#/chapter/execution/5');await expect(model).toBeVisible();
  const originalSource=fs.readFileSync('native/architecture/pipeline-driver.c','utf8');
  await expect(model.getByRole('heading',{name:'Original C header, functions and driver (read-only)'})).toBeVisible();
  await model.locator('[data-machine-input]').selectOption('two-edit');
  await expect(model.locator('.machine-step')).toHaveText('Cycle 0 · before issue');
  await expect(model.locator('[data-pipeline-issue]').first()).toHaveText('—');await expect(model.locator('[data-pipeline-ready]').last()).toHaveText('—');
  assert.ok((await model.locator('pre code').allTextContents()).includes(originalSource));
  await expect(model).toContainText('this does not edit the original C source or trace a live program');
  await expect(model.locator('.machine-instructions li').first()).toHaveText('even += 20');
  for(let i=0;i<9;i++)await model.getByRole('button',{name:'Next cycle'}).click();
  await expect(model.locator('[data-pipeline-ready]').last()).toHaveText('9');await expect(model.locator('[data-machine-value]').last()).toHaveText('34');
  await model.getByRole('button',{name:'Previous cycle'}).click();await expect(model.locator('[data-pipeline-ready]').last()).toHaveText('—');
  await model.locator('.machine-evidence>summary').click();await expect(model.locator('.machine-evidence')).toContainText('nano native/architecture/pipeline-driver.c');await expect(model.locator('.machine-evidence')).toContainText('odd: one=34 two=34');
  const draft='// pipeline draft\nint main(void){return 0;}';await page.locator('#editor').fill(draft);
  await page.evaluate(()=>{for(const id of Object.keys(cMachine.slices).filter(id=>id!=='pipeline'))localStorage.setItem('c-foundry:machine-transfers:v1:'+id,'true');});await page.reload();await expect(model.locator('[data-machine-progress]')).toContainText('10 / 11');
  for(const [name,value] of Object.entries({second:'2',combine:'6',ready:'7',sum:'22'}))await model.locator('[name='+name+']').fill(value);
  await model.getByRole('button',{name:'Check transfer'}).click();await expect(model.locator('.machine-feedback')).toContainText('Not yet');await expect(model.locator('[data-machine-progress]')).toContainText('10 / 11');
  await model.locator('[name=ready]').fill('8');await model.getByRole('button',{name:'Check transfer'}).click();await expect(model.locator('.machine-feedback')).toContainText('Correct.');
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});await context.setOffline(true);await page.reload();await expect(model.locator('[data-machine-progress]')).toContainText('11 / 11');await expect(page.locator('#editor')).toHaveValue(draft);
  assert.deepEqual(errors,[]);await context.close();console.log('PASS actual pipeline schedules/ready states, stable diagram, responsive controls, independent transfer and offline draft');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
