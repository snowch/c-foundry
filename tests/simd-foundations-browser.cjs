const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
const cases={
 'simd-lanes/1':['1,0,10,8,6',[['2, 0, 3','1, 0, 3']],'0,0,10,8,6'],
 'simd-lanes/2':['n=0 full=0 tail=0:\nn=1 full=0 tail=1: 1\nn=2 full=0 tail=2: 1 0\nn=3 full=0 tail=3: 1 0 10\nn=4 full=1 tail=0: 1 0 10 8\nn=5 full=1 tail=1: 1 0 10 8 6',[['width = 4','width = 2']],'n=0 full=0 tail=0:\nn=1 full=0 tail=1: 1\nn=2 full=1 tail=0: 1 0\nn=3 full=1 tail=1: 1 0 10\nn=4 full=2 tail=0: 1 0 10 8\nn=5 full=2 tail=1: 1 0 10 8 6'],
 'simd-compiler/1':['first=2 last=65',[['b[i] = 2','b[i] = 5']],'first=5 last=68'],
 'simd-compiler/2':['ordinary: 4 7 10\ndisjoint: 4 7 10\nin-place: 4 7 10',[['input[] = {1,','input[] = {10,']],'ordinary: 13 7 10\ndisjoint: 13 7 10\nin-place: 13 7 10'],
 'simd-memory/1':['batch at 0: 2 4 6 8\ntail 4: 10\nstride=1 distance=3',[['width = 4','width = 2']],'batch at 0: 2 4\nbatch at 2: 6 8\ntail 4: 10\nstride=1 distance=3'],
 'simd-memory/2':['n=0:\nn=1:\nn=2: 1\nn=3: 1\nn=4: mask=0xa 1 3\nn=5: mask=0xa 1 3 4',[['limit = 80','limit = 81']],'n=0:\nn=1:\nn=2:\nn=3:\nn=4: mask=0x8 3\nn=5: mask=0x8 3'],
 'simd-reductions/1':['empty=1 sum=0 unchanged=1\nsum=8589934591 min=1 max=4294967295',[['UINT32_MAX, 1, UINT32_MAX','UINT32_MAX, 2, UINT32_MAX']],'empty=1 sum=0 unchanged=1\nsum=8589934592 min=2 max=4294967295'],
 'simd-reductions/2':['left=0 right=1',[['16777216.0f','8.0f']],'left=1 right=1']
};
const answers={"simd-lanes/1":0,"simd-lanes/2":1,"simd-compiler/1":1,"simd-compiler/2":1,"simd-memory/1":1,"simd-memory/2":1,"simd-reductions/1":1,"simd-reductions/2":1};
const traces={
 'simd-lanes/2':[['0','5','none'],['0','5','1,0,10,8'],['4','1','1,0,10,8'],['4','1','1,0,10,8,6'],['5','0','1,0,10,8,6']],
 'simd-memory/2':[['0','0x0','none'],['0','0xa','none'],['0','0xa','1,3'],['4','not applicable','1,3,4']]
};
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,acceptDownloads:true});
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  const page=await context.newPage(),other=await context.newPage(),errors=[];
  for(const p of [page,other])p.on('pageerror',e=>errors.push(e.message));
  await page.goto(url+'#/part/10');await expect(page.getByRole('heading',{name:'SIMD foundations in C'})).toBeVisible();
  for(const [route,[original,edits,expected]] of Object.entries(cases)){
   await page.goto(url+'#/chapter/'+route);
   const editor=page.locator('#editor'),prediction=page.locator('#course-prediction');
   await editor.waitFor();const source=fs.readFileSync('native/examples/'+route.replace('/','-')+'.c','utf8');
   assert.equal(await editor.inputValue(),source);
   await prediction.fill('Independent prediction: '+expected.split('\n').at(-1));
   const run=async result=>{
    await page.locator('#run-button').click();
    await page.waitForFunction(()=>!document.querySelector('#editor').readOnly);
    assert.equal(await page.locator('#engine-status').textContent(),'Run finished',route+': '+await page.locator('#run-diagnostics pre').textContent());
    assert.equal((await page.locator('#output').textContent()).trim(),result,route);
   };
   await run(original);
   let edited=source;for(const [a,b] of edits){assert.ok(edited.includes(a));edited=edited.replaceAll(a,b);}
   await editor.fill(edited);await run(expected);
   if(route==='simd-compiler/1'){
    // Observe all 64 values in actual browser runs, independently of the kernel.
    const instrument=code=>{
     assert.equal(code.split('    return 0;').length,2);
     return code.replace('    return 0;',String.raw`    for (size_t i = 0; i < 64; ++i)
        printf("%s%" PRIu32, i ? "," : "values=", out[i]);
    puts("");
    return 0;`);
    };
    const values=(start,corrupt=false)=>Array.from({length:64},(_,i)=>corrupt&&i===17?0:start+i).join(',');
    for(const [code,endpoint,start] of [[source,original,2],[edited,expected,5]]){
     const whole=endpoint+'\nvalues='+values(start);
     await editor.fill(instrument(code));await run(whole);
     const correct='out[i] = (uint32_t)((uint64_t)a[i] + b[i]);';
     assert.equal(code.split(correct).length,2);
     const wrong=instrument(code.replace(correct,'out[i] = i == 17 ? 0 : (uint32_t)((uint64_t)a[i] + b[i]);'));
     const corrupted=endpoint+'\nvalues='+values(start,true);
     assert.notEqual(corrupted,whole);await editor.fill(wrong);await run(corrupted);
    }
    await expect(page.getByText('python3 tools/inspect_simd_compiler_edit.py --compiler gcc',{exact:true})).toBeVisible();
    await editor.fill(edited);await run(expected);
    console.log('PASS browser compiler original and edited full arrays and interior corruption control');
   }
   if(traces[route]){
    const model=page.locator('.source-trace'),next=model.locator('[data-trace-move="1"]'),prev=model.locator('[data-trace-move="-1"]');
    for(const theme of ['light','dark'])for(const width of [320,390,820,1440]){
     await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,route);
     const pb=await prev.boundingBox(),nb=await next.boundingBox();assert.ok(pb.height>=44&&nb.height>=44&&pb.x+pb.width<=nb.x+1);
     await next.focus();await page.keyboard.press('Enter');await expect(model).toHaveAttribute('data-trace-step','1');
     await prev.tap();await expect(model).toHaveAttribute('data-trace-step','0');
    }
    for(const [i,values] of traces[route].entries()){
     assert.deepEqual(await model.locator('.source-trace-values dd').allTextContents(),values);
     if(i+1<traces[route].length)await next.click();
    }
    assert.equal(await editor.inputValue(),edited,'Model must not overwrite learner draft');
   }
   await page.setViewportSize({width:390,height:900});
   const correct=answers[route],wrong=correct===0?1:0;
   await other.goto(url+'#/chapter/'+route);
   await other.locator('input[name="topic-check"][value="'+wrong+'"]').check();
   await other.locator('[data-topic-check]').click();await expect(other.locator('#topic-feedback')).toContainText('Not quite.');
   await expect(other.locator('[data-simd-transfer]')).toHaveText('No transfer check recorded.');
   await page.locator('input[name="topic-check"][value="'+correct+'"]').check();await page.locator('[data-topic-check]').click();
   await expect(page.locator('#topic-feedback')).toContainText('Correct.');
   await expect(other.locator('[data-simd-transfer]')).toHaveText('Transfer checked previously in this browser.');
   await expect(other.locator('#topic-feedback')).toContainText('Not quite.');assert.equal(await other.locator('input[name="topic-check"]:checked').getAttribute('value'),String(wrong));
   assert.equal(await page.locator('[data-lesson-complete]').isChecked(),false,'Transfer is not completion');
   assert.equal(await prediction.inputValue(),'Independent prediction: '+expected.split('\n').at(-1));
   await page.reload();assert.equal(await editor.inputValue(),edited);await expect(page.locator('[data-simd-transfer]')).toHaveText('Transfer checked previously in this browser.');
   if(route==='simd-memory/2'){
    const tools=page.locator('#editor-tools');if(!await tools.evaluate(e=>e.open))await tools.locator('summary').click();
    const [dl]=await Promise.all([page.waitForEvent('download'),page.locator('#download-button').click()]);assert.equal(fs.readFileSync(await dl.path(),'utf8'),edited);
   }
   console.log('PASS browser SIMD original, edit, transfer and draft: '+route);
  }
  await page.goto(url+'#/chapter/simd-memory/2');await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await context.setOffline(true);await page.reload();await expect(page.locator('[data-simd-transfer]')).toHaveText('Transfer checked previously in this browser.');
  assert.match(await page.locator('#editor').inputValue(),/limit = 81/);await page.goto(url+'#/chapter/simd-memory/practice');await expect(page.locator('.practice-content')).toBeVisible();
  assert.deepEqual(errors,[]);await context.close();console.log('PASS SIMD current-version offline route, source draft, transfer and native export');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(error=>{console.error(error);process.exitCode=1;});
