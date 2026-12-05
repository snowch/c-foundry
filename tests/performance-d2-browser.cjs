const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
// Fixed independent oracle shared conceptually with the native test.
const cases={
  "perf-counters/1": [
    "illustrative IPC=1 value=2.00\nevents per unit=1 value=15.00\nzero denominator=0 retained=15.00",
    "ratio(120,60",
    "ratio(150,60",
    "illustrative IPC=1 value=2.50\nevents per unit=1 value=15.00\nzero denominator=0 retained=15.00"
  ],
  "perf-counters/2": [
    "synthetic leaves scan=3 parse=2 plan=1\nroot inclusive=6\ninvalid=0 retained=6",
    "SCAN,PARSE,SCAN,PLAN,SCAN,PARSE",
    "SCAN,PARSE,SCAN,SCAN,SCAN,PARSE",
    "synthetic leaves scan=4 parse=2 plan=0\nroot inclusive=6\ninvalid=0 retained=6"
  ],
  "perf-scaling/1": [
    "modeled p=1 speedup=4/4\nmodeled p=2 speedup=8/5\nmodeled p=4 speedup=16/7\nmodeled p=8 speedup=32/11\ninvalid=0 retained=32/11",
    "{1,2,4,8}",
    "{1,2,4,16}",
    "modeled p=1 speedup=4/4\nmodeled p=2 speedup=8/5\nmodeled p=4 speedup=16/7\nmodeled p=16 speedup=64/19\ninvalid=0 retained=64/19"
  ],
  "perf-scaling/2": [
    "worker=0 range=0..6 visits=6 sum=21\nworker=1 range=6..12 visits=6 sum=57\nworker=2 range=12..18 visits=6 sum=93\nworker=3 range=18..23 visits=5 sum=105\ntotal visits=23 sum=276\nzero workers rejected=1",
    "run(23,4)",
    "run(23,3)",
    "worker=0 range=0..8 visits=8 sum=36\nworker=1 range=8..16 visits=8 sum=100\nworker=2 range=16..23 visits=7 sum=140\ntotal visits=23 sum=276\nzero workers rejected=1"
  ],
  "perf-intensity/1": [
    "synthetic low=1 intensity=0.25 bound=1.00\nsynthetic high=1 intensity=2.00 bound=8.00\nzero bytes=0 retained=2.00/8.00",
    "roof(16,64",
    "roof(32,64",
    "synthetic low=1 intensity=0.50 bound=2.00\nsynthetic high=1 intensity=2.00 bound=8.00\nzero bytes=0 retained=2.00/8.00"
  ],
  "perf-intensity/2": [
    "low sum=24 ops=8 model bytes=32\nhigh sum=80 ops=16 model bytes=32",
    "{1,2,3,4}",
    "{1,2,3,5}",
    "low sum=26 ops=8 model bytes=32\nhigh sum=86 ops=16 model bytes=32"
  ]
};
const answers=[1,1,0,1,1,1];
const tableRows={
 "perf-counters/1":[["IPC","120 instructions","60 cycles","2"],["Event rate","45 events","3 time units","15"],["IPC invalid","120 instructions","0 cycles","Unavailable"]],
 "perf-scaling/1":[["1","4/4","1.00"],["2","8/5","1.60"],["4","16/7","2.29"],["8","32/11","2.91"],["16","64/19","3.37"]],
 "perf-intensity/1":[["16","64","1/4","1","1"],["32","64","1/2","2","2"],["128","64","2","8","8"]]
};
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,acceptDownloads:true});
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  const page=await context.newPage(),other=await context.newPage(),errors=[];
  for(const p of [page,other])p.on('pageerror',e=>errors.push(e.message));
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
   if(route==='perf-counters/2'){
    const table=page.locator('.topic-content table').first();
    await expect(table.locator('caption')).toContainText('Separate seven-stack synthetic fixture');
    assert.deepEqual(await table.locator('tbody tr').evaluateAll(rows=>rows.map(row=>[...row.cells].map(cell=>cell.textContent))),
     [['root','7','1','7/7'],['root > plan','2','0','2/7'],['root > plan > scan','2','2','2/7'],
      ['root > execute','4','0','4/7'],['root > execute > scan','3','3','3/7'],['root > execute > emit','1','1','1/7']]);
    const extension=page.locator('.topic-extension');
    await extension.locator('summary').focus();await page.keyboard.press('Enter');
    await expect(extension).toContainText('scan widths 2/8 and 3/8');
    for(const theme of ['light','dark'])for(const width of [320,390,820,1440]){
     await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    }
   }
   if(route==='perf-counters/1'||route==='perf-scaling/1'||route==='perf-intensity/1'){
    const table=page.locator('.topic-content table').first();
    await expect(table).toBeVisible();await expect(table.locator('caption')).toContainText(/Synthetic|model/i);
    assert.deepEqual(await table.locator('tbody tr').evaluateAll(rows=>rows.map(row=>[...row.cells].map(cell=>cell.textContent))),tableRows[route]);
    for(const theme of ['light','dark'])for(const width of [320,390,820,1440]){
     await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    }
   }
   await page.setViewportSize({width:390,height:900});
   const correct=answers[i],wrong=correct===0?1:0;
   await other.goto(url+'#/chapter/'+route);
   if(route==='perf-counters/1'){await other.locator('input[name="topic-check"][value="'+wrong+'"]').tap();await other.locator('[data-topic-check]').tap();}
   else {await other.locator('input[name="topic-check"][value="'+wrong+'"]').check();await other.locator('[data-topic-check]').click();}
   await expect(other.locator('#topic-feedback')).toContainText('Not quite.');await expect(other.locator('[data-perf-transfer]')).toHaveText('No transfer check recorded.');
   if(route==='perf-counters/1'){await page.locator('input[name="topic-check"][value="'+correct+'"]').focus();await page.keyboard.press('Space');await page.locator('[data-topic-check]').focus();await page.keyboard.press('Enter');}
   else {await page.locator('input[name="topic-check"][value="'+correct+'"]').check();await page.locator('[data-topic-check]').click();}
   await expect(page.locator('#topic-feedback')).toContainText('Correct.');await expect(other.locator('[data-perf-transfer]')).toHaveText('Transfer checked previously in this browser.');
   await expect(other.locator('#topic-feedback')).toContainText('Not quite.');assert.equal(await page.locator('[data-lesson-complete]').isChecked(),false);
   await page.reload();assert.equal(await editor.inputValue(),edited);await expect(page.locator('[data-perf-transfer]')).toHaveText('Transfer checked previously in this browser.');
   if(route==='perf-intensity/2'){
    const tools=page.locator('#editor-tools');if(!await tools.evaluate(e=>e.open))await tools.locator('summary').click();
    const [dl]=await Promise.all([page.waitForEvent('download'),page.locator('#download-button').click()]);assert.equal(fs.readFileSync(await dl.path(),'utf8'),edited);
   }
   console.log('PASS D2 browser original/edit/transfer/draft: '+route);
  }
  await page.goto(url+'#/chapter/perf-intensity/2');await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await context.setOffline(true);await page.reload();await expect(page.locator('[data-perf-transfer]')).toHaveText('Transfer checked previously in this browser.');
  assert.match(await page.locator('#editor').inputValue(),/\{1,2,3,5\}/);await page.goto(url+'#/chapter/perf-intensity/practice');await expect(page.locator('.practice-content')).toBeVisible();
  assert.deepEqual(errors,[]);await context.close();console.log('PASS D2 responsive model tables and current offline draft/export, transfer separate from completion');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(error=>{console.error(error);process.exitCode=1});
