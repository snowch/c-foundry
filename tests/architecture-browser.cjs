const {chromium}=require('playwright'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath()),headless:true});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  await page.goto(url+'#/course');await page.getByRole('link',{name:'Explore the machine execution path'}).click();
  await page.getByRole('heading',{name:'C and the machine that executes it'}).waitFor();
  for(const [id,anchor,inputs] of [['pointer','pointers/1',['10','-2']],['branch','control-flow/1',['3','4','0']],['stride','pointers/3',['0','2','3']],['width','values/5',['s00','u00','s7f','u7f','s80','u80','sff','uff']]]){
   await page.goto(url+'#/architecture/'+id);const host=page.locator('[data-machine-model]');
   await host.waitFor();
   for(const width of [320,390,768,1280])for(const theme of ['light','dark']){
    await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
    const prev=host.locator('[data-machine-move="-1"]'),next=host.locator('[data-machine-move="1"]');
    const p=await prev.boundingBox(),n=await next.boundingBox(),controls=await host.locator('.machine-controls').boundingBox();
    assert.ok(p.height>=44&&n.height>=44&&p.x+p.width<=n.x);
    assert.ok(Math.abs(p.x-controls.x)<2&&Math.abs(n.x+n.width-controls.x-controls.width)<2);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,id+' '+width+' '+theme+' overflow');
    await next.focus();await page.keyboard.press('Enter');assert.equal(await host.getAttribute('data-step'),'1');await prev.tap();assert.equal(await host.getAttribute('data-step'),'0');
    if(width===390){fs.mkdirSync('test-results',{recursive:true});await host.screenshot({path:'test-results/architecture-'+id+'-'+theme+'.png'});}
   }
   for(const input of inputs){
    await host.locator('[data-machine-input]').selectOption(input);
    const want=await page.evaluate(({id,input})=>cMachine.steps(id,input),{id,input});
    for(let i=0;i<want.length;i++){
     assert.deepEqual(await host.locator('[data-machine-value]').allTextContents(),want[i].state.map(String));
     assert.equal(await host.locator('[aria-current=step]').count(),i===0?0:1);
     if(i!==0)assert.equal(await host.locator('[aria-current=step]').textContent(),await page.evaluate(({id,i})=>MACHINE_EVIDENCE.listings[id].instructions[i],{id,i:want[i].active}));
     assert.equal(await host.locator('[data-machine-what]').textContent(),want[i].what);
     if(id==='stride'){
      assert.equal(await host.locator('[data-machine-array-cell][data-target=true]').getAttribute('data-machine-array-cell'),input);
      assert.equal(await host.locator('[data-machine-array-cell][data-target=true]').getAttribute('data-phase'),i===0?'prediction':'read');
      assert.deepEqual(await host.locator('[data-machine-array-cell] strong').allTextContents(),['11','22','33','44']);
     }
     if(id==='width'){
      const bits={'00':'00000000','7f':'01111111','80':'10000000','ff':'11111111'}[input.slice(1)];
      assert.equal((await host.locator('[data-machine-width-bit]').allTextContents()).join(''),bits);
      const upper=input.startsWith('s')&&bits[0]==='1'?'11111111':'00000000';
      assert.equal(await host.locator('[data-machine-width-extension]').textContent(),i===0?'not yet assigned':[upper,upper,upper].join(' '));
      assert.equal(await host.locator('[data-machine-width-low]').textContent(),i===0?'not yet assigned':bits);
     }
     if(i<want.length-1)await host.locator('[data-machine-move="1"]').click();
    }
    assert.equal(await host.locator('[data-machine-move="1"]').getAttribute('aria-disabled'),'true');
   }
   const form=host.locator('form');await form.getByRole('button',{name:'Check transfer'}).click();assert.match(await host.locator('.machine-feedback').textContent(),/Not yet/);
   if(id==='pointer'){await form.locator('[name=cell]').fill('-1');await form.locator('[name=result]').fill('-1');}
   else if(id==='branch'){await form.locator('[name=branch]').selectOption('no');await form.locator('[name=result]').fill('11');}
   else if(id==='stride'){await form.locator('[name=offset]').fill('12');await form.locator('[name=result]').fill('44');}
   else{await form.locator('[name=signed]').fill('-1');await form.locator('[name=unsigned]').fill('255');}
   await form.getByRole('button',{name:'Check transfer'}).click();assert.match(await host.locator('.machine-feedback').textContent(),/Correct/);
   await page.goto(url+'#/chapter/'+anchor);
   const editor=page.locator('#editor'),starter=await editor.inputValue(),draft=starter+'\n// retained machine path draft';
   if(anchor==='values/5'){
    // Chapters 1-2 link to the machine path instead of embedding the model.
    await editor.fill(draft);assert.equal(await page.locator('[data-machine-model]').count(),0);
    await page.locator('.machine-optional-link a[href="#/architecture/width"]').click();await page.locator('[data-machine-model]').waitFor();await page.goBack();
    assert.equal(await editor.inputValue(),draft);assert.equal(await page.locator('[data-lesson-complete]').isChecked(),false);
    await editor.fill(starter);continue;
   }
   await editor.fill(draft);await page.locator('[data-machine-model] [data-machine-move="1"]').click();
   assert.equal(await editor.inputValue(),draft);assert.equal(await page.locator('[data-lesson-complete]').isChecked(),false);
   await page.getByRole('link',{name:'Follow this machine lesson'}).click();await page.goBack();
   assert.equal(await editor.inputValue(),draft);assert.equal(await page.locator('[data-lesson-complete]').isChecked(),false);
   await editor.fill(starter);
  }
  await page.goto(url+'#/architecture');assert.match(await page.locator('[data-machine-progress]').textContent(),/4 \/ 16/);
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await context.setOffline(true);await page.reload();await page.getByRole('heading',{name:'C and the machine that executes it'}).waitFor();
  await page.getByRole('link',{name:'Pointer: address, load, add, store'}).click();await page.locator('[data-machine-move="1"]').click();assert.match(await page.locator('[data-machine-what]').textContent(),/Load four bytes/);
  assert.match(await page.locator('[data-machine-progress]').textContent(),/4 \/ 16/);assert.deepEqual(errors,[]);
  console.log('PASS actual machine path, embedded anchors, complete states per input, touch/keyboard, opposite edges, four widths/two themes, separate progress, drafts and offline reload');
  await context.close();
  // Two already-open tabs must not overwrite the independent learner checks.
  for(const order of [['pointer','branch'],['branch','pointer']]){
   const shared=await browser.newContext({serviceWorkers:'block'}),tabs={};
   for(const id of order){tabs[id]=await shared.newPage();const route=id===order[0]?'#/architecture/'+id:'#/chapter/'+(id==='pointer'?'pointers/1':'control-flow/1');await tabs[id].goto(url+route);assert.match(await tabs[id].locator('[data-machine-progress]').textContent(),/0 \/ 16/);}
   async function correct(id){
    const form=tabs[id].locator('[data-machine-transfer]');
    if(id==='pointer'){await form.locator('[name=cell]').fill('-1');await form.locator('[name=result]').fill('-1');}
    else{await form.locator('[name=branch]').selectOption('no');await form.locator('[name=result]').fill('11');}
    await form.getByRole('button',{name:'Check transfer'}).click();
   }
   await correct(order[0]);await tabs[order[1]].waitForFunction(()=>document.querySelector('[data-machine-progress]').textContent.startsWith('1 / 16'));
   await correct(order[1]);for(const id of order){
    await tabs[id].waitForFunction(()=>document.querySelector('[data-machine-progress]').textContent.startsWith('2 / 16'));
    await tabs[id].reload();assert.match(await tabs[id].locator('[data-machine-progress]').textContent(),/2 \/ 16/);assert.match(await tabs[id].locator('.machine-feedback').textContent(),/previously checked/);
   }
   await shared.close();
  }
  console.log('PASS cross-tab machine progress preserved and updated in both completion orders');
  const prior=await browser.newContext({serviceWorkers:'block'}),width=await prior.newPage();
  await prior.addInitScript(()=>{for(const id of ['pointer','branch','stride'])localStorage.setItem('c-foundry:machine-transfers:v1:'+id,'true');});
  await width.goto(url+'#/architecture/width');assert.match(await width.locator('[data-machine-progress]').textContent(),/3 \/ 16/);
  await width.locator('[name=signed]').fill('-1');await width.locator('[name=unsigned]').fill('255');await width.getByRole('button',{name:'Check transfer'}).click();
  await width.reload();assert.match(await width.locator('[data-machine-progress]').textContent(),/4 \/ 16/);assert.match(await width.locator('.machine-feedback').textContent(),/previously checked/);
  await prior.close();console.log('PASS prior three machine flags preserved and fourth transfer persists');

 }finally{await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
})().then(()=>require('./architecture-predictor-browser.cjs')()).then(()=>require('./architecture-cache-geometry-browser.cjs')()).then(()=>require('./architecture-tlb-browser.cjs')()).catch(e=>{console.error(e);process.exitCode=1;});
