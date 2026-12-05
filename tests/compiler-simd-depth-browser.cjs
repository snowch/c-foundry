const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
const prefixes=ids=>Array.from({length:18},(_,n)=>'n='+n+':'+ids.filter(i=>i<n).map(i=>' '+i).join('')).join('\n');
const counts=ids=>Array.from({length:10},(_,n)=>'n='+n+' count='+ids.filter(i=>i<n).length).join('\n');
const cases={
 'simd-compiler/3':['stored=17 returned=17','value = 10','value = 30','stored=37 returned=37',0],
 'simd-selection/3':['8 live: 4\n5 live: 2\n0 live: 0\ninvalid width preserves count: 0','0xa5','0xff','8 live: 8\n5 live: 5\n0 live: 0\ninvalid width preserves count: 0',0],
 'simd-selection/4':['shuffle: 33 11 44 22\nscatter: 44 11 22 33\nafter rejected maps: 44 11 22 33\nempty succeeds','{2,0,3,1}','{1,3,0,2}','shuffle: 22 44 11 33\nscatter: 11 44 33 22\nafter rejected maps: 11 44 33 22\nempty succeeds',1],
 'simd-dispatch/4':[prefixes([1,2,5,6,8,10,11,13,15,16]),'limit = 0','limit = 1',prefixes([2,5,8,10,13,16]),0],
 'simd-dispatch/5':[counts([1,2,5,6,8]),'fixture[] = {-1,','fixture[] = {0,',counts([0,1,2,5,6,8]),1]
};
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,acceptDownloads:true});
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  const page=await context.newPage(),other=await context.newPage(),errors=[];
  for(const p of [page,other])p.on('pageerror',e=>errors.push(e.message));
  await page.goto(url+'#/part/9');
  const titles=['Same C, two ISAs and ABIs','Live-mask population count','Shuffle, scatter and collision policy','AVX512F masked-tail runtime dispatch','Scalable SVE and Wasm compiler evidence'];
  for(const [index,route] of Object.keys(cases).entries()){
   // Actual course outline lists each meaningful new topic title.
   const [chapter]=route.split('/');
   await page.goto(url+'#/chapter/'+chapter);
   await expect(page.locator('.topic-list a[href="#/chapter/'+route+'"]')).toHaveText(titles[index]);
  }
  await page.goto(url+'#/architecture/call');
  await expect(page.getByRole('link',{name:'Compare actual x86-64 and AArch64 listings at -O0 and -O2'})).toBeVisible();
  const run=async(result,route)=>{
   await page.locator('#run-button').click();
   await page.waitForFunction(()=>!document.querySelector('#editor').readOnly);
   assert.equal(await page.locator('#engine-status').textContent(),'Run finished',route+': '+await page.locator('#run-diagnostics pre').textContent());
   assert.equal((await page.locator('#output').textContent()).trim(),result,route);
  };
  for(const [route,[original,from,to,expected,answer]] of Object.entries(cases)){
   await page.goto(url+'#/chapter/'+route);
   const editor=page.locator('#editor'),prediction=page.locator('#course-prediction');
   await editor.waitFor();
   const source=fs.readFileSync('native/examples/'+route.replace('/','-')+'.c','utf8');
   assert.equal(await editor.inputValue(),source);
   await prediction.fill('Independent prediction: '+expected.split('\n').at(-1));
   await run(original,route);
   if(route==='simd-dispatch/4'){
    const fallback='\ncapability=portable scalar packed-auto=0 packed-forced=0';
    await editor.fill('#define REPORT_PATH 1\n'+source);await run(original+fallback,route);
    await editor.fill('#define REPORT_PATH 1\n#define FORCE_PORTABLE 1\n'+source);await run(original+fallback,route);
    console.log('PASS inline actual AVX512F capability and forced portable fallback; no specialized execution claimed');
   }
   if(route==='simd-compiler/3'||route==='simd-dispatch/5'){
    const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('link',{name:/Download complete actual Clang/}).click()]);
    assert.deepEqual(fs.readFileSync(await download.path()),fs.readFileSync('native/architecture/compiler-depth/clang-19-listings.txt'));
   }
   assert.equal(source.split(from).length,2);
   const edited=source.replace(from,to);
   await editor.fill(edited);await run(expected,route);
   for(const theme of ['light','dark'])for(const width of [320,390,820,1440]){
    await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,route+' overflow '+width);
    if(route==='simd-selection/4'){
     const model=page.locator('.source-trace'),next=model.locator('[data-trace-move="1"]'),prev=model.locator('[data-trace-move="-1"]');
     const pb=await prev.boundingBox(),nb=await next.boundingBox();
     assert.ok(pb.height>=44&&nb.height>=44&&pb.x+pb.width<=nb.x+1);
     await next.focus();await page.keyboard.press('Enter');await expect(model).toHaveAttribute('data-trace-step','1');
     await prev.tap();await expect(model).toHaveAttribute('data-trace-step','0');
    }
   }
   if(route==='simd-selection/4'){
    const model=page.locator('.source-trace'),states=[
     ['valid scatter','—, —, —, 33','not yet initialized'],
     ['valid scatter','44, 11, 22, 33','not yet initialized'],
     ['valid scatter','44, 11, 22, 33','44, 11, 22, 33'],
     ['duplicate scatter','—, 11, —, 33','44, 11, 22, 33']
    ];
    for(const [i,state] of states.entries()){
     assert.deepEqual(await model.locator('.source-trace-values dd').allTextContents(),state);
     if(i+1<states.length)await model.locator('[data-trace-move="1"]').click();
    }
    assert.equal(await editor.inputValue(),edited);
   }
   await page.setViewportSize({width:390,height:900});
   const wrong=answer===0?1:0;
   await other.goto(url+'#/chapter/'+route);
   await other.locator('input[name="topic-check"][value="'+wrong+'"]').check();
   await other.locator('[data-topic-check]').click();await expect(other.locator('#topic-feedback')).toContainText('Not quite.');
   await expect(other.locator('[data-simd-transfer]')).toHaveText('No transfer check recorded.');
   await page.locator('input[name="topic-check"][value="'+answer+'"]').check();
   await page.locator('[data-topic-check]').click();await expect(page.locator('#topic-feedback')).toContainText('Correct.');
   await expect(other.locator('[data-simd-transfer]')).toHaveText('Transfer checked previously in this browser.');
   await expect(other.locator('#topic-feedback')).toContainText('Not quite.');
   assert.equal(await other.locator('input[name="topic-check"]:checked').getAttribute('value'),String(wrong));
   assert.equal(await page.locator('[data-lesson-complete]').isChecked(),false);
   assert.equal(await prediction.inputValue(),'Independent prediction: '+expected.split('\n').at(-1));
   await page.reload();assert.equal(await editor.inputValue(),edited);
   await expect(page.locator('[data-simd-transfer]')).toHaveText('Transfer checked previously in this browser.');
   if(route==='simd-selection/4'){
    const tools=page.locator('#editor-tools');if(!await tools.evaluate(e=>e.open))await tools.locator('summary').click();
    const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#download-button').click()]);
    assert.equal(fs.readFileSync(await download.path(),'utf8'),edited);
   }
   console.log('PASS browser compiler/SIMD depth original, edit, transfer and draft: '+route);
  }
  // This separate literal instruction module is only an engine feature probe:
  // it says nothing about a compiled C lesson or physical hardware.
  const feature=await page.evaluate(()=>{
   const bytes=new Uint8Array([0,97,115,109,1,0,0,0,1,6,1,96,1,127,1,127,3,2,1,0,7,8,1,4,109,97,115,107,0,0,10,10,1,8,0,32,0,253,15,253,100,11]);
   if(!WebAssembly.validate(bytes))return {supported:false};
   const fn=new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports.mask;
   return {supported:true,negative:fn(-1),zero:fn(0)};
  });
  if(feature.supported)assert.deepEqual(feature,{supported:true,negative:65535,zero:0});
  console.log('Separate WebAssembly engine probe: '+JSON.stringify(feature));
  await page.goto(url+'#/chapter/simd-selection/4');await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await context.setOffline(true);await page.reload();
  await expect(page.locator('[data-simd-transfer]')).toHaveText('Transfer checked previously in this browser.');
  assert.match(await page.locator('#editor').inputValue(),/\{1,3,0,2\}/);
  await page.goto(url+'#/chapter/simd-dispatch/5');await expect(page.locator('.topic-content')).toBeVisible();
  assert.deepEqual(errors,[]);await context.close();
  console.log('PASS compiler/SIMD depth responsive no-guest browser, current-version offline draft, transfer and native export');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(error=>{console.error(error);process.exitCode=1;});
