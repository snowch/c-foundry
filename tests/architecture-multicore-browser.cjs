const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),o=require('./architecture-multicore-oracle.cjs');
(async()=>{const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,acceptDownloads:true}),a=await context.newPage(),b=await context.newPage(),errors=[];for(const p of [a,b])p.on('pageerror',e=>errors.push(e.message));
  await a.goto(url+'#/architecture/multicore');await expect(a.getByRole('heading',{name:'Multicore: execution, memory placement and ordering'})).toBeVisible();await expect(a.locator('[data-multicore]')).toHaveCount(3);
  const ids={contexts:'threads/1',placement:'coordination/2',buffers:'atomics/2'},answers={contexts:{admit:'5',finish:'6',sum:'12'},placement:{p:'1',q:'0',remote:'2'},buffers:{a:'0',b:'1',y:'1'}};
  for(const [id,route] of Object.entries(ids)){
   await b.goto(url+'#/chapter/'+route);const model=a.locator('[data-multicore='+id+']'),embed=b.locator('[data-multicore='+id+']'),input=model.locator('[data-mc-input]'),prev=model.locator('[data-mc-move="-1"]'),next=model.locator('[data-mc-move="1"]');await expect(embed).toBeVisible();
   for(const theme of ['light','dark'])for(const width of [320,390,820,1440]){
    await a.setViewportSize({width,height:900});await a.evaluate(t=>document.documentElement.dataset.theme=t,theme);
    assert.equal(await a.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);const p=await prev.boundingBox(),n=await next.boundingBox(),c=await model.locator('.machine-controls').boundingBox();assert.ok(p.height>=44&&n.height>=44&&p.x+p.width<=n.x);assert.ok(Math.abs(p.x-c.x)<2&&Math.abs(n.x+n.width-c.x-c.width)<2);
    await next.focus();await a.keyboard.press('Enter');await expect(model).toHaveAttribute('data-mc-step','1');await prev.tap();await expect(model).toHaveAttribute('data-mc-step','0');
   }
   const traces=o[id];for(const [variant,states] of Object.entries(traces)){
    await input.selectOption(variant);
    for(let i=0;i<states.length;i++){
     await expect(model).toHaveAttribute('data-mc-step',String(i));const values=await model.locator('tbody td').allTextContents();
     if(id==='contexts')assert.equal(values[0].replaceAll(' / ','/'),states[i]);else if(id==='placement')assert.deepEqual([values[1],values[2],values[4],values[5]],states[i].map(v=>v===null?'—':String(v)));else assert.deepEqual(values.slice(1),states[i].map(v=>v===null?'—':String(v)));
     if(i<states.length-1)await next.click();
    }
    await model.locator('[data-mc-reset]').click();
   }
   const form=model.locator('[data-mc-transfer]'),other=embed.locator('[data-mc-transfer]'),feedback=model.locator('[data-mc-feedback]'),otherFeedback=embed.locator('[data-mc-feedback]');
   await expect(otherFeedback).toHaveText('');const first=Object.keys(answers[id])[0];await other.locator('[name='+first+']').fill('99');await form.getByRole('button').click();await expect(feedback).toContainText('Not yet');
   for(const [key,value] of Object.entries(answers[id]))await form.locator('[name='+key+']').fill(value);await form.getByRole('button').click();await expect(feedback).toContainText('Correct.');await expect(otherFeedback).toHaveText('Transfer previously checked.');await expect(other.locator('[name='+first+']')).toHaveValue('99');
   await other.getByRole('button').click();await expect(otherFeedback).toContainText('Not yet');const wrong=await otherFeedback.textContent();await b.evaluate(id=>{window.multicoreEventSeen=false;addEventListener('storage',e=>{if(e.key==='c-foundry:multicore-transfer:v1:'+id&&e.newValue==='true')window.multicoreEventSeen=true;});},id);await a.evaluate(id=>localStorage.removeItem('c-foundry:multicore-transfer:v1:'+id),id);await form.getByRole('button').click();await b.waitForFunction(()=>window.multicoreEventSeen);await expect(otherFeedback).toHaveText(wrong);await expect(other.locator('[name='+first+']')).toHaveValue('99');
   await b.goto(url+'#/architecture');await expect(b.locator('[data-machine-progress]')).toHaveText('0 / 16 machine transfer checks passed (separate from C lesson completion)');await b.goto(url+'#/chapter/'+route);await expect(otherFeedback).toHaveText('Transfer previously checked.');
  }
  await b.goto(url+'#/linux');const tools=b.locator('#linux-source-tools');if(!await tools.evaluate(e=>e.open))await tools.locator(':scope > summary').click();const name='native/examples/threads-1/main.c',select=b.locator('#linux-source-file'),editor=b.locator('#linux-source-code'),original=fs.readFileSync(name,'utf8'),edited=original.replace('(Job){i + 1, 0}','(Job){i + 2, 0}');await select.selectOption(name);assert.equal(await editor.inputValue(),original);await editor.fill(edited);const dl=b.waitForEvent('download');await b.locator('#linux-source-download').click();assert.equal(fs.readFileSync(await(await dl).path(),'utf8'),edited);
  await b.goto(url+'#/architecture/multicore');await b.evaluate(()=>navigator.serviceWorker.ready);await b.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});await context.setOffline(true);await b.reload();for(const id of Object.keys(ids))await expect(b.locator('[data-multicore='+id+'] [data-mc-feedback]')).toHaveText('Transfer previously checked.');await b.goto(url+'#/linux');if(!await tools.evaluate(e=>e.open))await tools.locator(':scope > summary').click();await select.selectOption(name);assert.equal(await editor.inputValue(),edited);
  assert.deepEqual(errors,[]);await context.close();console.log('PASS actual multicore standalone and three embedded routes, literal schedules/state, responsive keyboard/touch, cross-tab transfer, current-version offline and exact learner source export');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(error=>{console.error(error);process.exitCode=1;});
