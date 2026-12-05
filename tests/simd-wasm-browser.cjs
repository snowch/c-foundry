// Actual edited C -> wasm32-wasi SIMD128 in Chromium. WABT independently
// disassembles the exact bytes passed to WebAssembly by the learner worker.
const {chromium,expect}=require('playwright/test');
const {start}=require('./server.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const root=process.env.SIMD_SITE_ROOT||'.build/site';
const source=fs.readFileSync('native/examples/simd-dispatch-2.c','utf8');
const original='n=0:\nn=1: 0\nn=2: 0\nn=3: 0 2\nn=4: 0 2\nn=5: 0 2 4\nn=6: 0 2 4 5\nn=7: 0 2 4 5\nn=8: 0 2 4 5 7\nn=9: 0 2 4 5 7 8';
const changed='n=0:\nn=1: 0\nn=2: 0\nn=3: 0 2\nn=4: 0 2\nn=5: 0 2 4\nn=6: 0 2 4\nn=7: 0 2 4\nn=8: 0 2 4 7\nn=9: 0 2 4 7';
const packed='capability=Wasm SIMD target packed-auto=8 packed-forced=0';
const portable='capability=portable scalar packed-auto=0 packed-forced=0';
(async()=>{
 const wabt=await require('wabt')();
 const {server,url}=await start({root});
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,acceptDownloads:true});
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url+'#/chapter/simd-dispatch/2');
  // The direct worker uses the same current-release URL as the normal app runner.
  await page.evaluate(()=>{const base=new URL('.',document.querySelector('script[src$="course-controls.js"]').src);window.simdTestWorker=new Worker(new URL('compiler/worker.js',base));});
  const run=async code=>page.evaluate(code=>new Promise((resolve,reject)=>{
   const worker=window.simdTestWorker,t=performance.now(),stages=[];
   worker.onmessage=({data})=>{
    if(data.type==='stage'){stages.push(data.stage);return;}
    if(data.type==='done'||data.type==='error')resolve({...data,elapsedMs:performance.now()-t,stages,artifactBytes:data.artifactBytes?Array.from(data.artifactBytes):null});
   };worker.onerror=reject;worker.postMessage({profile:'wasm-simd128',code});
  }),code);
  const inspect=result=>{
   assert.equal(result.type,'done',JSON.stringify(result));assert.equal(result.diagnostics,'');
   assert.equal(result.target.engine,true,'A supporting Chromium must use the actual SIMD compiler, not silently fallback');
   assert.equal(result.target.profile,'wasm-simd128');assert.equal(result.target.compiler,'Clang/LLD 22.1.8');assert.equal(result.target.triple,'wasm32-wasi');
   assert.deepEqual(result.target.flags,['-target-feature','+simd128','-std=c17','-O0','-Wall','-Wextra','-fno-common']);
   const bytes=Buffer.from(result.artifactBytes);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),result.target.sha256);
   const module=wabt.readWasm(bytes,{readDebugNames:true,simd:true});
   try{module.generateNames();module.applyNames();return module.toText({foldExprs:false,inlineExport:false});}finally{module.destroy();}
  };
  const isPacked=wat=>/\bi32x4\.ge_s\b/.test(wat)&&/\bi32x4\.bitmask\b/.test(wat)&&/\bv128\.load\b/.test(wat);
  const report='#define REPORT_PATH 1\n';
  const a=await run(report+source);assert.ok(isPacked(inspect(a)));assert.equal(a.results[0].actual,original+'\n'+packed);
  console.log(`PASS Chromium current-source SIMD compare/mask/tails, cold ${a.elapsedMs.toFixed(1)}ms, ${a.artifactBytes.length} B module ${a.target.sha256}`);
  const edit=source.replace('limit = 80','limit = 81');assert.notEqual(edit,source);
  const b=await run(report+edit);assert.ok(isPacked(inspect(b)));assert.equal(b.results[0].actual,changed+'\n'+packed);assert.notEqual(a.target.sha256,b.target.sha256);
  const c=await run(report+'#define FORCE_PORTABLE 1\n'+edit);assert.equal(isPacked(inspect(c)),false);assert.equal(c.results[0].actual,changed+'\n'+portable);
  const wrong=source.replace('wasm_i32x4_ge(', 'wasm_i32x4_gt(');assert.notEqual(wrong,source);
  const bad=await run(report+wrong);assert.equal(bad.type,'error','Boundary equality regression must fail scalar oracle');assert.equal(bad.runtimeLoad,false);
  const disabled=source.replace('#elif defined(__wasm_simd128__) && !defined(FORCE_PORTABLE)','#elif 0');assert.notEqual(disabled,source);
  const d=await run(report+disabled);assert.equal(isPacked(inspect(d)),false);assert.equal(d.results[0].actual,original+'\n'+portable);assert.notEqual(d.results[0].actual,original+'\n'+packed,'Disabled vector fails required path evidence despite right values');
  const broken=await run('#error deliberate_compiler_failure\n'+source);assert.equal(broken.type,'error');assert.equal(broken.runtimeLoad,false);assert.match(broken.diagnostics,/deliberate_compiler_failure/);
  const recovered=await run(report+edit);assert.ok(isPacked(inspect(recovered)));assert.equal(recovered.results[0].actual,changed+'\n'+packed);
  await page.evaluate(()=>window.simdTestWorker.terminate());
  console.log(`PASS edit, independent WABT instruction evidence, forced fallback, wrong-result/path negatives, compiler failure recovery; warm ${b.elapsedMs.toFixed(1)}ms, edited ${b.target.sha256}`);
  // Actual normal learner UI: editor source, independent literal output, label,
  // draft recovery/export, keyboard/touch and both themes.
  const editor=page.locator('#editor');assert.equal(await editor.inputValue(),source);
  await editor.fill(report+edit);await page.locator('#run-button').click();await expect(page.locator('#engine-status')).toHaveText('Run finished',{timeout:120000});
  assert.equal((await page.locator('#output').textContent()).trim(),changed+'\n'+packed);
  await expect(page.locator('#output-context')).toContainText('Clang/LLD 22.1.8');await expect(page.locator('#output-context')).toContainText('Module SHA-256: '+b.target.sha256);
  for(const theme of ['light','dark'])for(const width of [320,390,820,1440]){await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`${theme} overflow ${width}`);}
  await page.setViewportSize({width:390,height:900});const tools=page.locator('#editor-tools');if(!await tools.evaluate(e=>e.open))await tools.locator('summary').tap();
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#download-button').click()]);assert.equal(fs.readFileSync(await download.path(),'utf8'),report+edit);
  await page.locator('#course-prediction').fill('n=9 selects positions 0, 2, 4, 7.');
  await page.locator('input[name="topic-check"][value="1"]').check();await page.locator('[data-topic-check]').click();await expect(page.locator('#topic-feedback')).toContainText('Correct.');
  assert.equal(await page.locator('[data-lesson-complete]').isChecked(),false);
  // The full site's manifest verifies every asset. Offline test must be a fresh
  // worker after reload, not a module retained in the original worker.
  await page.locator('#app-status-open').click();await page.locator('#download-update').click();await expect(page.locator('#version-status')).toContainText('Downloaded and ready',{timeout:120000});await page.locator('#app-status-close').click();
  await context.setOffline(true);await page.reload();await editor.waitFor();assert.equal(await editor.inputValue(),report+edit);assert.equal(await page.locator('#course-prediction').inputValue(),'n=9 selects positions 0, 2, 4, 7.');
  await page.locator('#run-button').focus();await page.keyboard.press('Enter');await expect(page.locator('#engine-status')).toHaveText('Run finished',{timeout:120000});assert.equal((await page.locator('#output').textContent()).trim(),changed+'\n'+packed);
  await expect(page.locator('#output-context')).toContainText(b.target.sha256);assert.deepEqual(errors,[]);
  await context.close();console.log('PASS current-version editor/export, theme/width, fresh offline actual SIMD compile and execution');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(error=>{console.error(error);process.exitCode=1;});
