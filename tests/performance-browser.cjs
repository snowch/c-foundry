const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
// Fixed independent oracle shared conceptually with the native test.
const cases={
  "perf-method/1": [
    "row=78 visits=12\ncolumn=78 visits=12",
    "11,12",
    "11,20",
    "row=86 visits=12\ncolumn=86 visits=12"
  ],
  "perf-method/2": [
    "illustrative valid=1 median=5 range=6\nwrong result accepted=0 retained=5,6\nwrong trial count accepted=0",
    "{15,5,8}",
    "{15,5,11}",
    "illustrative valid=1 median=5 range=9\nwrong result accepted=0 retained=5,9\nwrong trial count accepted=0"
  ],
  "perf-method/3": [
    "extent=1 size=12\noverflow=0 retained=12\nempty=1 size=0\nelapsed=1 ticks=5\nreversed=0 retained=5\nfailed=0 retained=5\nzero=1 ticks=0",
    "true, 10, 15",
    "true, 10, 18",
    "extent=1 size=12\noverflow=0 retained=12\nempty=1 size=0\nelapsed=1 ticks=8\nreversed=0 retained=8\nfailed=0 retained=8\nzero=1 ticks=0"
  ],
  "perf-compiler/1": [
    "ordinary=15 pairs=15\nempty=0 singleton=1",
    "{1,2,3,4,5}",
    "{7,2,3,4,5}",
    "ordinary=21 pairs=21\nempty=0 singleton=7"
  ],
  "perf-compiler/2": [
    "seed=0 visits=33153 sum=1590546",
    "seed = 0",
    "seed = 1",
    "seed=1 visits=33153 sum=1590622"
  ],
  "perf-locality/1": [
    "row: 1 2 3 4 5 6 7 8 9 10 11 12\ncolumn: 1 5 9 2 6 10 3 7 11 4 8 12\ntile: 1 2 3 5 6 7 4 8 9 10 11 12",
    "tc = 3",
    "tc = 2",
    "row: 1 2 3 4 5 6 7 8 9 10 11 12\ncolumn: 1 5 9 2 6 10 3 7 11 4 8 12\ntile: 1 2 5 6 3 4 7 8 9 10 11 12"
  ],
  "perf-locality/2": [
    "odd edges=1 visits=12\none=1 visits=12\nlarge=1 visits=12\nempty=1 visits=0\ninvalid=0 retained=0",
    "check(3,4,2,3,&n)",
    "check(3,3,2,3,&n)",
    "odd edges=1 visits=9\none=1 visits=12\nlarge=1 visits=12\nempty=1 visits=0\ninvalid=0 retained=0"
  ]
};
// Exact expected transfer answers, not derived from the authored field.
const answers=[0,1,2,1,1,1,1];
const states=[
 ['0–1','not yet selected','none'],
 ['0–1','0–2','1 2 3 5 6 7'],
 ['0–1','3','1 2 3 5 6 7'],
 ['0–1','3','1 2 3 5 6 7 4 8'],
 ['2','not yet selected','1 2 3 5 6 7 4 8'],
 ['2','0–2','1 2 3 5 6 7 4 8 9 10 11'],
 ['2','3','1 2 3 5 6 7 4 8 9 10 11 12'],
 ['done','done','1 2 3 5 6 7 4 8 9 10 11 12']
];
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,acceptDownloads:true});
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  const page=await context.newPage(),other=await context.newPage(),errors=[];
  for(const p of [page,other])p.on('pageerror',e=>errors.push(e.message));
  // Actual title-only search must discover each new subject without new routes.
  for(const [query,route] of [['LTO','perf-compiler/2'],['prefetch','perf-locality/2'],['flame','perf-counters/2'],['learner-owned TinyDB benchmark','typed-joins/4']]){
   await page.goto(url+'#/course/contents');
   const search=page.locator('#contents-search');await expect(search).toBeVisible();await search.fill(query);
   const result=page.locator('#contents-results a[href="#/chapter/'+route+'"]');
   await expect(result).toHaveCount(1);await expect(result).toBeVisible();
   await result.click();await page.waitForURL('**/#/chapter/'+route);await expect(page.locator('.topic-content')).toBeVisible();
  }
  await page.goto(url+'#/part/10');await expect(page.getByRole('heading',{name:'Performance engineering'})).toBeVisible();
  for(const [i,[route,[original,old,replacement,editedResult]]] of Object.entries(cases).entries()){
   await page.goto(url+'#/chapter/'+route);
   const editor=page.locator('#editor'),prediction=page.locator('#course-prediction');
   await editor.waitFor();const source=fs.readFileSync('native/examples/'+route.replace('/','-')+'.c','utf8');
   assert.equal(await editor.inputValue(),source);
   await prediction.fill('Independent prediction: '+editedResult.split('\n').at(-1));
   async function run(expected){
    await page.locator('#run-button').click();await page.waitForFunction(()=>!document.querySelector('#editor').readOnly);
    assert.equal(await page.locator('#engine-status').textContent(),'Run finished',route);
    assert.equal((await page.locator('#output').textContent()).trim(),expected,route);
   }
   await run(original);assert.equal(source.split(old).length,2);
   const edited=source.replace(old,replacement);await editor.fill(edited);await run(editedResult);
   if(route==='perf-compiler/2'||route==='perf-locality/2'){
    const extension=page.locator('.topic-extension');
    await extension.locator('summary').focus();await page.keyboard.press('Enter');
    await expect(extension).toBeVisible();
    await expect(extension).toContainText(route==='perf-compiler/2'?'sum=15':'not physical traffic');
    if(route==='perf-locality/2')await expect(extension).toContainText('Neither the inline example nor the sweep issues an explicit prefetch instruction.');
    for(const theme of ['light','dark'])for(const width of [320,390,820,1440]){
     await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    }
   }
   if(route==='perf-locality/1'){
    const model=page.locator('.source-trace'),next=model.locator('[data-trace-move="1"]'),prev=model.locator('[data-trace-move="-1"]');
    for(const theme of ['light','dark'])for(const width of [320,390,820,1440]){
     await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
     const pb=await prev.boundingBox(),nb=await next.boundingBox();assert.ok(pb.height>=44&&nb.height>=44&&pb.x+pb.width<=nb.x+1);
     await next.focus();await page.keyboard.press('Enter');await expect(model).toHaveAttribute('data-trace-step','1');
     await prev.tap();await expect(model).toHaveAttribute('data-trace-step','0');
    }
    for(const [j,values] of states.entries()){
     assert.deepEqual(await model.locator('.source-trace-values dd').allTextContents(),values);
     if(j+1<states.length)await next.click();
    }
    assert.equal(await editor.inputValue(),edited);
   }
   await page.setViewportSize({width:390,height:900});
   const correct=answers[i],wrong=correct===0?1:0;
   await other.goto(url+'#/chapter/'+route);
   await other.locator('input[name="topic-check"][value="'+wrong+'"]').check();await other.locator('[data-topic-check]').click();
   await expect(other.locator('#topic-feedback')).toContainText('Not quite.');await expect(other.locator('[data-perf-transfer]')).toHaveText('No transfer check recorded.');
   await page.locator('input[name="topic-check"][value="'+correct+'"]').check();await page.locator('[data-topic-check]').click();
   await expect(page.locator('#topic-feedback')).toContainText('Correct.');await expect(other.locator('[data-perf-transfer]')).toHaveText('Transfer checked previously in this browser.');
   await expect(other.locator('#topic-feedback')).toContainText('Not quite.');assert.equal(await page.locator('[data-lesson-complete]').isChecked(),false);
   await page.reload();assert.equal(await editor.inputValue(),edited);await expect(page.locator('[data-perf-transfer]')).toHaveText('Transfer checked previously in this browser.');
   if(route==='perf-locality/2'){
    await expect(page.locator('.topic-content')).toContainText('mark its flag and increment the visit count during traversal');
    await expect(page.locator('.topic-content')).toContainText('Uniqueness and the correct cardinality establish coverage.');
    const tools=page.locator('#editor-tools');if(!await tools.evaluate(e=>e.open))await tools.locator('summary').click();
    const [dl]=await Promise.all([page.waitForEvent('download'),page.locator('#download-button').click()]);assert.equal(fs.readFileSync(await dl.path(),'utf8'),edited);
   }
   console.log('PASS performance browser original/edit/transfer/draft: '+route);
  }
  await page.goto(url+'#/chapter/perf-locality/2');await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await context.setOffline(true);await page.reload();await expect(page.locator('[data-perf-transfer]')).toHaveText('Transfer checked previously in this browser.');
  assert.match(await page.locator('#editor').inputValue(),/check\(3,3,2,3,&n\)/);await page.goto(url+'#/chapter/perf-locality/practice');await expect(page.locator('.practice-content')).toBeVisible();
  assert.deepEqual(errors,[]);await context.close();console.log('PASS performance responsive source trace and current offline draft/export, transfer separate from completion');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(error=>{console.error(error);process.exitCode=1});
