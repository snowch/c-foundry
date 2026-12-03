const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
const cases={
  "simd-layout/1": [
    "30:90 10:20 50:90\nrow stride equals sizeof row: 1",
    [
      [
        "{10,20}",
        "{10,80}"
      ]
    ],
    "30:90 10:80 50:90\nrow stride equals sizeof row: 1"
  ],
  "simd-layout/2": [
    "block 0: 30 10 50 20\nblock 4: 40 60 70 80\ntail 8: 90\ntail 0:",
    [
      [
        "width = 4",
        "width = 2"
      ]
    ],
    "block 0: 30 10\nblock 2: 50 20\nblock 4: 40 60\nblock 6: 70 80\ntail 8: 90\ntail 0:"
  ],
  "simd-selection/1": [
    "mask 0=0x5: 0 2\nmask 4=0xb: 4 5 7\ntail: 8\ntail:",
    [
      [
        "limit = 80",
        "limit = 81"
      ]
    ],
    "mask 0=0x5: 0 2\nmask 4=0x9: 4 7\ntail:\ntail:"
  ],
  "simd-selection/2": [
    "ids: 30 50 40 60 80 90 count=6 sum=525\nids: count=0 sum=0\ninvalid rejected=1",
    [
      [
        "limit = 80",
        "limit = 81"
      ]
    ],
    "ids: 30 50 40 80 count=4 sum=365\nids: count=0 sum=0\ninvalid rejected=1"
  ],
  "simd-dispatch/1": [
    "n=0:\nn=1: 0\nn=2: 0\nn=3: 0 2\nn=4: 0 2\nn=5: 0 2 4\nn=6: 0 2 4 5\nn=7: 0 2 4 5\nn=8: 0 2 4 5 7\nn=9: 0 2 4 5 7 8",
    [
      [
        "limit = 80",
        "limit = 81"
      ]
    ],
    "n=0:\nn=1: 0\nn=2: 0\nn=3: 0 2\nn=4: 0 2\nn=5: 0 2 4\nn=6: 0 2 4\nn=7: 0 2 4\nn=8: 0 2 4 7\nn=9: 0 2 4 7"
  ],
  "simd-dispatch/2": [
    "n=0:\nn=1: 0\nn=2: 0\nn=3: 0 2\nn=4: 0 2\nn=5: 0 2 4\nn=6: 0 2 4 5\nn=7: 0 2 4 5\nn=8: 0 2 4 5 7\nn=9: 0 2 4 5 7 8",
    [
      [
        "limit = 80",
        "limit = 81"
      ]
    ],
    "n=0:\nn=1: 0\nn=2: 0\nn=3: 0 2\nn=4: 0 2\nn=5: 0 2 4\nn=6: 0 2 4\nn=7: 0 2 4\nn=8: 0 2 4 7\nn=9: 0 2 4 7"
  ],
  "simd-dispatch/3": [
    "n=0:\nn=1: 0\nn=2: 0\nn=3: 0 2\nn=4: 0 2\nn=5: 0 2 4\nn=6: 0 2 4 5\nn=7: 0 2 4 5\nn=8: 0 2 4 5 7\nn=9: 0 2 4 5 7 8",
    [
      [
        "limit = 80",
        "limit = 81"
      ]
    ],
    "n=0:\nn=1: 0\nn=2: 0\nn=3: 0 2\nn=4: 0 2\nn=5: 0 2 4\nn=6: 0 2 4\nn=7: 0 2 4\nn=8: 0 2 4 7\nn=9: 0 2 4 7"
  ]
};
const answers={"simd-layout/1": 0, "simd-layout/2": 1, "simd-selection/1": 1, "simd-selection/2": 1, "simd-dispatch/1": 1, "simd-dispatch/2": 1, "simd-dispatch/3": 1};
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
   if(route.startsWith('simd-dispatch/')){
    // Observe the actual inline compiler target path; no instruction claim from a successful scalar output.
    await editor.fill('#define REPORT_PATH 1\n'+source);
    await page.locator('#run-button').click();
    await page.waitForFunction(()=>!document.querySelector('#editor').readOnly);
    assert.equal(await page.locator('#engine-status').textContent(),'Run finished');
    const observed=(await page.locator('#output').textContent()).trim(),split=observed.lastIndexOf('\n');
    assert.equal(observed.slice(0,split),original);
    const report=observed.slice(split+1);
    const fallback='capability=portable scalar packed-auto=0 packed-forced=0';
    assert.ok([fallback,...(route==='simd-dispatch/2'?['capability=Wasm SIMD target packed-auto=8 packed-forced=0']:[])].includes(report),report);
    console.log('Inline compiler '+route+' '+report);
    await editor.fill('#define REPORT_PATH 1\n#define FORCE_PORTABLE 1\n'+source);
    await run(original+'\n'+fallback);
   }
   let edited=source;for(const [a,b] of edits){assert.ok(edited.includes(a));edited=edited.replaceAll(a,b);}
   await editor.fill(edited);await run(expected);
   if(route==='simd-layout/2'){
    await editor.fill(source.replace('width = 4','width = 0'));await run('width must be positive\nwidth must be positive');
    await editor.fill(edited);await run(expected);
   }
   for(const theme of ['light','dark'])for(const width of [320,390,820,1440]){
    await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,route+' overflow '+width);
   }
   if(route==='simd-selection/1'){
    const model=page.locator('.source-trace'),next=model.locator('[data-trace-move="1"]'),prev=model.locator('[data-trace-move="-1"]');
    for(const theme of ['light','dark'])for(const width of [320,390,820,1440]){
     await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
     const pb=await prev.boundingBox(),nb=await next.boundingBox();
     assert.ok(pb.height>=44&&nb.height>=44&&pb.x+pb.width<=nb.x+1);
     await next.focus();await page.keyboard.press('Enter');await expect(model).toHaveAttribute('data-trace-step','1');
     await prev.tap();await expect(model).toHaveAttribute('data-trace-step','0');
    }
    const steps=[['0','0x0','none'],['0','0x5','none'],['0','0x5','0,2'],['4','0xb','0,2'],['4','0xb','0,2,4,5,7'],['8','not applicable','0,2,4,5,7,8']];
    for(const [i,v] of steps.entries()){
     assert.deepEqual(await model.locator('.source-trace-values dd').allTextContents(),v);
     if(i+1<steps.length)await next.click();
    }
    assert.equal(await editor.inputValue(),edited);
    const wrong=source.replace('printf(" %zu", i+k)','printf(" %zu", k)');
    await editor.fill(wrong);await run('mask 0=0x5: 0 2\nmask 4=0xb: 0 1 3\ntail: 8\ntail:');
    await editor.fill(edited);await run(expected);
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
   if(route==='simd-selection/2'){
    const tools=page.locator('#editor-tools');if(!await tools.evaluate(e=>e.open))await tools.locator('summary').click();
    const [dl]=await Promise.all([page.waitForEvent('download'),page.locator('#download-button').click()]);assert.equal(fs.readFileSync(await dl.path(),'utf8'),edited);
   }
   console.log('PASS browser SIMD original, edit, transfer and draft: '+route);
  }
  // This small literal engine probe is not a compiled C lesson or a physical CPU claim.
  // Module: (param i32) local.get 0; i8x16.splat; i8x16.bitmask; end.
  const feature=await page.evaluate(()=>{
   const bytes=new Uint8Array([0,97,115,109,1,0,0,0,1,6,1,96,1,127,1,127,3,2,1,0,7,8,1,4,109,97,115,107,0,0,10,10,1,8,0,32,0,253,15,253,100,11]);
   if(!WebAssembly.validate(bytes))return {supported:false};
   const fn=new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports.mask;
   return {supported:true,negative:fn(-1),zero:fn(0)};
  });
  if(feature.supported)assert.deepEqual(feature,{supported:true,negative:65535,zero:0});
  console.log('Browser WebAssembly SIMD engine probe (separate from C target): '+JSON.stringify(feature));
  await page.goto(url+'#/chapter/simd-selection/2');await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await context.setOffline(true);await page.reload();await expect(page.locator('[data-simd-transfer]')).toHaveText('Transfer checked previously in this browser.');
  assert.match(await page.locator('#editor').inputValue(),/limit = 81/);await page.goto(url+'#/chapter/simd-selection/practice');await expect(page.locator('.practice-content')).toBeVisible();
  assert.deepEqual(errors,[]);await context.close();console.log('PASS SIMD current-version offline route, source draft, transfer and native export');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(error=>{console.error(error);process.exitCode=1;});
