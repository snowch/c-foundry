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
  const run=async (code,files)=>page.evaluate(({code,files})=>new Promise((resolve,reject)=>{
   const worker=window.simdTestWorker,t=performance.now(),stages=[];
   worker.onmessage=({data})=>{
    if(data.type==='stage'){stages.push(data.stage);return;}
    if(data.type==='done'||data.type==='error')resolve({...data,elapsedMs:performance.now()-t,stages,artifactBytes:data.artifactBytes?Array.from(data.artifactBytes):null});
   };worker.onerror=reject;worker.postMessage({profile:'wasm-simd128',code,files});
  }),{code,files});
  const inspect=result=>{
   assert.equal(result.type,'done',JSON.stringify(result));assert.equal(result.diagnostics,'');
   assert.equal(result.target.engine,true,'A supporting Chromium must use the actual SIMD compiler, not silently fallback');
   assert.equal(result.target.profile,'wasm-simd128');assert.equal(result.target.compiler,'Clang/LLD 22.1.8');assert.equal(result.target.triple,'wasm32-wasi');
   assert.deepEqual(result.target.flags,['-target-feature','+simd128','-std=c17','-O0','-Wall','-Wextra','-fno-common']);
   const bytes=Buffer.from(result.artifactBytes);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),result.target.sha256);
   const module=wabt.readWasm(bytes,{readDebugNames:true,simd:true});
   try{module.generateNames();module.applyNames();const wat=module.toText({foldExprs:false,inlineExport:false});assert.match(wat,/\(memory \$memory \d+ 2048\)/,'Actual linked guest memory maximum, in Wasm pages');return wat;}finally{module.destroy();}
  };
  const isPacked=wat=>/\bi32x4\.ge_s\b/.test(wat)&&/\bi32x4\.bitmask\b/.test(wat)&&/\bv128\.load\b/.test(wat);
  const report='#define REPORT_PATH 1\n';
  const a=await run(report+source);assert.ok(isPacked(inspect(a)));assert.equal(a.results[0].actual,original+'\n'+packed);
  console.log(`PASS Chromium current-source SIMD compare/mask/tails, cold ${a.elapsedMs.toFixed(1)}ms, ${a.artifactBytes.length} B module ${a.target.sha256}`);
  // Independently verify the actual frontend's predefined macros, not the
  // wrapper's target label alone, and run the wholly unchanged source too.
  const compilerIdentity=await run('#include <stdio.h>\nint main(void){printf("clang=%d.%d.%d target-wasm32=%d target-simd128=%d pointer-bytes=%zu C-version=%ld\\n",__clang_major__,__clang_minor__,__clang_patchlevel__,__wasm32__,__wasm_simd128__,sizeof(void *),(long)__STDC_VERSION__);return 0;}');
  inspect(compilerIdentity);assert.equal(compilerIdentity.results[0].actual,'clang=22.1.8 target-wasm32=1 target-simd128=1 pointer-bytes=4 C-version=201710');
  const unchanged=await run(source);assert.ok(isPacked(inspect(unchanged)));assert.equal(unchanged.results[0].actual,original);
  console.log('PASS actual compiler macros and unchanged original source');

  const edit=source.replace('limit = 80','limit = 81');assert.notEqual(edit,source);
  const b=await run(report+edit);assert.ok(isPacked(inspect(b)));assert.equal(b.results[0].actual,changed+'\n'+packed);assert.notEqual(a.target.sha256,b.target.sha256);
  const c=await run(report+'#define FORCE_PORTABLE 1\n'+edit);assert.equal(isPacked(inspect(c)),false);assert.equal(c.results[0].actual,changed+'\n'+portable);
  const wrong=source.replace('wasm_i32x4_ge(', 'wasm_i32x4_gt(');assert.notEqual(wrong,source);
  const bad=await run(report+wrong);assert.equal(bad.type,'error','Boundary equality regression must fail scalar oracle');assert.equal(bad.runtimeLoad,false);
  const disabled=source.replace('#elif defined(__wasm_simd128__) && !defined(FORCE_PORTABLE)','#elif 0');assert.notEqual(disabled,source);
  const d=await run(report+disabled);assert.equal(isPacked(inspect(d)),false);assert.equal(d.results[0].actual,original+'\n'+portable);assert.notEqual(d.results[0].actual,original+'\n'+packed,'Disabled vector fails required path evidence despite right values');
  const broken=await run('#error deliberate_compiler_failure\n'+source);assert.equal(broken.type,'error');assert.equal(broken.runtimeLoad,false);assert.match(broken.diagnostics,/deliberate_compiler_failure/);
  // Modern profile accepts exactly one source. Supplying a header must be
  // rejected before mounting anything; a later warm missing-header compile
  // must fail exactly as a fresh worker's compile does.
  const requiresHeader='#include "review_config.h"\n#include <stdio.h>\nint main(void){printf("%d\\n",REVIEW_NUMBER);return 0;}';
  const rejected=await run(requiresHeader,{'main.c':requiresHeader,'review_config.h':'#define REVIEW_NUMBER 17\n'});
  assert.equal(rejected.type,'error');assert.equal(rejected.runtimeLoad,false);assert.match(rejected.message,/one C source file/);
  const missingWarm=await run(requiresHeader);assert.equal(missingWarm.type,'error');assert.match(missingWarm.diagnostics,/review_config\.h.*not found/);
  await page.evaluate(()=>{window.simdTestWorker.terminate();const base=new URL('.',document.querySelector('script[src$="course-controls.js"]').src);window.simdTestWorker=new Worker(new URL('compiler/worker.js',base));});
  const missingFresh=await run(requiresHeader);assert.equal(missingFresh.type,'error');assert.match(missingFresh.diagnostics,/review_config\.h.*not found/);
  const trapped=await run('#include <stdio.h>\n#include <stdlib.h>\nint main(void){puts("before abort");fflush(stdout);abort();}');
  assert.equal(trapped.type,'error');assert.equal(trapped.runtimeLoad,false);assert.match(trapped.output,/before abort/);
  const recovered=await run(report+edit);assert.ok(isPacked(inspect(recovered)));assert.equal(recovered.results[0].actual,changed+'\n'+packed);
  // Dedicated actual SIMD sequence. The test's literal inputs/results are independent
  // of the learner implementation and do not reuse its scalar helper.
  const lines=(n,body)=>Array.from({length:10},(_,i)=>body(i)).join('\n');
  const addExpected=first=>lines(10,n=>`n=${n}:`+(n?' '+[first,0,10,8,6,16,0,5,9].slice(0,n).join(' '):''))+'\noffset: 6 8 10 12';
  const maskExpected=edit=>lines(10,n=>`n=${n} signed=0x${(edit?[0,0,0,4,12,12,44,44,172,172]:[0,0,2,6,14,14,46,46,174,430])[n].toString(16).padStart(3,'0')} unsigned=0x${[0,1,3,3,3,19,19,83,83,339][n].toString(16).padStart(3,'0')}`);
  const selectionExpected=edit=>{
   const ids=edit?[[],[30],[30],[30],[30,20],[30,20,40],[30,20,40],[30,20,40,70],[30,20,40,70],[30,20,40,70,90]]:[[],[30],[30,10],[30,10],[30,10,20],[30,10,20,40],[30,10,20,40],[30,10,20,40,70],[30,10,20,40,70,80],[30,10,20,40,70,80,90]];
   const sums=edit?[0,2147483647,2147483647,2147483647,2147483647,4294967294,4294967294,4294967299,4294967299,4294967300]:[0,2147483647,2147483646,2147483646,2147483646,4294967293,4294967293,4294967298,4294967297,4294967298];
   return lines(10,n=>`n=${n} ids:`+(n&&ids[n].length?' '+ids[n].join(' '):'')+` count=${ids[n].length} sum=${sums[n]}`);
  };
  const sequence=[
   [4, '2,0,3,UINT32_MAX','1,0,3,UINT32_MAX', addExpected(1),addExpected(0),9,['v128.load','v128.store','i32x4.add'],'wasm_i32x4_add(','wasm_i32x4_sub('],
   [5, 'signed_limit = -1','signed_limit = 0', maskExpected(false),maskExpected(true),8,['v128.load','i32x4.ge_s','i32x4.ge_u','i32x4.bitmask'],'wasm_i32x4_ge(','wasm_i32x4_gt('],
   [6, 'limit = -1','limit = 0', selectionExpected(false),selectionExpected(true),8,['v128.load','i32x4.ge_s','i32x4.bitmask','v128.and','v128.load32x2_s','i64x2.add'],'wasm_v128_and(','wasm_v128_or(']
  ];
  for(const [id,from,to,expected,editedExpected,batches,instructions,wrongFrom,wrongTo] of sequence){
   const src=fs.readFileSync(`native/examples/simd-dispatch-${id}.c`,'utf8'),edit=src.replace(from,to);assert.notEqual(edit,src);
   const packedPath=`SIMD128 compiled=1 vector batches=${batches}`,scalarPath='SIMD128 compiled=0 vector batches=0';
   const checks=wat=>instructions.every(op=>wat.includes(op));
   const plain=await run(src);assert.ok(checks(inspect(plain)),`Unchanged source missing instructions for topic ${id}`);assert.equal(plain.results[0].actual,expected);
   const v=await run(report+src);assert.ok(checks(inspect(v)),`Missing instructions for topic ${id}`);assert.equal(v.results[0].actual,expected+'\n'+packedPath);
   const e=await run(report+edit);assert.ok(checks(inspect(e)));assert.equal(e.results[0].actual,editedExpected+'\n'+packedPath);assert.notEqual(v.target.sha256,e.target.sha256);
   const f=await run(report+'#define FORCE_PORTABLE 1\n'+edit);assert.equal(checks(inspect(f)),false);assert.equal(f.results[0].actual,editedExpected+'\n'+scalarPath);
   const wrong=src.replace(wrongFrom,wrongTo);assert.notEqual(wrong,src);const w=await run(report+wrong);assert.equal(w.type,'error',`wrong intrinsic must fail independent oracle ${id}`);assert.equal(w.runtimeLoad,false);
   const disabled=src.replace('#if defined(__wasm_simd128__) && !defined(FORCE_PORTABLE)','#if 0');assert.notEqual(disabled,src);const z=await run(report+disabled);assert.equal(checks(inspect(z)),false);assert.equal(z.results[0].actual,expected+'\n'+scalarPath);assert.notEqual(z.results[0].actual,expected+'\n'+packedPath);
   console.log(`PASS topic ${id} exact lengths/outputs, unchanged+reported original+edit+fallback, WABT ${instructions.join(', ')}, wrong-result and disabled-vector controls; modules ${v.target.sha256} ${e.target.sha256}`);
  }
  const maskSource=fs.readFileSync('native/examples/simd-dispatch-5.c','utf8');
  const allMask=await run(report+maskSource.replace('signed_limit = -1','signed_limit = INT32_MIN').replace('UINT32_C(2147483648)','UINT32_C(0)'));
  inspect(allMask);assert.equal(allMask.results[0].actual,lines(10,n=>{const bits=((1<<n)-1).toString(16).padStart(3,'0');return `n=${n} signed=0x${bits} unsigned=0x${bits}`;})+'\nSIMD128 compiled=1 vector batches=8');
  const filterSource=fs.readFileSync('native/examples/simd-dispatch-6.c','utf8');
  const allFilter=await run(report+filterSource.replace('limit = -1','limit = INT32_MIN'));inspect(allFilter);
  const allIds=[30,10,50,20,40,60,70,80,90],allScores=[2147483647,-1,-2147483648,0,2147483647,-2,5,-1,1];
  const allOutput=lines(10,n=>`n=${n} ids:`+(n?' '+allIds.slice(0,n).join(' '):'')+` count=${n} sum=${allScores.slice(0,n).reduce((a,b)=>a+b,0)}`);
  assert.equal(allFilter.results[0].actual,allOutput+'\nSIMD128 compiled=1 vector batches=8');
  const noneFilter=await run(report+filterSource.replaceAll('INT32_MAX','8').replace('limit = -1','limit = 9'));inspect(noneFilter);
  assert.equal(noneFilter.results[0].actual,lines(10,n=>`n=${n} ids: count=0 sum=0`)+'\nSIMD128 compiled=1 vector batches=8');
  console.log('PASS all-lane masks, all-selected and no-selected exact row/aggregation controls');
  await page.evaluate(()=>window.simdTestWorker.terminate());
  console.log(`PASS edit, independent WABT instruction evidence, forced fallback, wrong-result/path negatives, compiler failure recovery; warm ${b.elapsedMs.toFixed(1)}ms, edited ${b.target.sha256}`);
  // Actual normal learner UI: editor source, independent literal output, label,
  // draft recovery/export, keyboard/touch and both themes.
  const editor=page.locator('#editor');assert.equal(await editor.inputValue(),source);
  await editor.fill(report+edit);await page.locator('#run-button').click();await expect(page.locator('#engine-status')).toHaveText('Run finished',{timeout:120000});
  assert.equal((await page.locator('#output').textContent()).trim(),changed+'\n'+packed);
  await expect(page.locator('#output-context')).toContainText('Clang/LLD 22.1.8');await expect(page.locator('#output-context')).toContainText('Module SHA-256: '+b.target.sha256);
  // Export exact newly linked module, not a pre-recorded/reference artifact.
  const [compiledDownload]=await Promise.all([page.waitForEvent('download'),page.locator('#simd-artifact-download').click()]);
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(await compiledDownload.path())).digest('hex'),b.target.sha256);
  const recorded=page.getByRole('link',{name:'Recorded compiler instruction evidence'});await expect(recorded).toBeVisible();
  const [recordedDownload]=await Promise.all([page.waitForEvent('download'),recorded.click()]);assert.match(fs.readFileSync(await recordedDownload.path(),'utf8'),/i32x4\.ge_s/);
  await editor.fill(report+source);await expect(page.locator('#simd-artifact-download')).toBeHidden();await expect(page.locator('#output-context')).toContainText('earlier code');
  await editor.fill(report+edit);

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
  await expect(page.locator('#output-context')).toContainText(b.target.sha256);
  // Navigate from the registered chapter to a new actual SIMD topic offline.
  await page.goto(url+'#/chapter/simd-dispatch/6');await editor.waitFor();const finalSource=fs.readFileSync('native/examples/simd-dispatch-6.c','utf8');assert.equal(await editor.inputValue(),finalSource);
  await editor.fill(report+finalSource.replace('limit = -1','limit = 0'));await page.locator('#run-button').tap();await expect(page.locator('#engine-status')).toHaveText('Run finished',{timeout:120000});assert.equal((await page.locator('#output').textContent()).trim(),selectionExpected(true)+'\nSIMD128 compiled=1 vector batches=8');
  await page.locator('[data-lesson-complete]').check();await page.reload();await expect(page.locator('[data-lesson-complete]')).toBeChecked();assert.match(await editor.inputValue(),/limit = 0/);
  await expect(page.locator('#simd-artifact-download')).toBeHidden();
  const editorTools=page.locator('#editor-tools');if(!await editorTools.evaluate(e=>e.open))await editorTools.locator('summary').tap();
  await expect(page.locator('#workspace-button')).toHaveText('Copy to portable command workspace');
  await page.locator('#workspace-button').tap();await expect(page.getByRole('heading',{name:'Command workspace'})).toBeVisible();
  await expect(page.locator('#ws-target-profile')).toContainText('does not copy its compiler profile');
  await expect(page.locator('#ws-command')).toHaveValue('cc main.c -o program');
  await page.locator('#ws-run').click();await expect(page.locator('#ws-status')).toContainText('Built program',{timeout:120000});
  await page.locator('#ws-command').fill('./program');await page.locator('#ws-run').click();await expect(page.locator('#ws-status')).toContainText('Exited with status 0',{timeout:120000});
  await expect(page.locator('#ws-output')).toContainText('SIMD128 compiled=0 vector batches=0');
  console.log('PASS exact module export/current-draft invalidation and explicitly labelled real portable workspace transfer');

  assert.deepEqual(errors,[]);
  await context.close();console.log('PASS current-version editor/export, theme/width, fresh offline actual SIMD compile and execution');
  // Simulate only the unsupported-engine decision. This is not a claim to have
  // run on an actual old browser. The real Chromium runs above cannot fall back.
  const unsupported=await browser.newContext({serviceWorkers:'block'}),old=await unsupported.newPage();
  await old.route('**/compiler/simd-profile.js',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text())+'\nsupportsWasmSimd128=()=>false;\n'});});
  // Worker importScripts is fetched by Chromium; if request routing does not
  // intercept it on a specific browser, inject the simulation at worker entry.
  await old.route('**/compiler/worker.js',async route=>{const response=await route.fetch();const body=(await response.text()).replace("'simd-profile.js');","'simd-profile.js');\nsupportsWasmSimd128=()=>false;\n");await route.fulfill({response,body});});
  await old.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));await old.goto(url+'#/chapter/simd-dispatch/4');
  const oldEditor=old.locator('#editor'),oldSource=fs.readFileSync('native/examples/simd-dispatch-4.c','utf8');assert.equal(await oldEditor.inputValue(),oldSource);
  await oldEditor.fill(report+oldSource.replace('2,0,3,UINT32_MAX','1,0,3,UINT32_MAX'));await old.locator('#run-button').click();await expect(old.locator('#engine-status')).toHaveText('Run finished',{timeout:120000});
  assert.equal((await old.locator('#output').textContent()).trim(),addExpected(0)+'\nSIMD128 compiled=0 vector batches=0');await expect(old.locator('#output-context')).toContainText('cannot validate standard SIMD128');
  await unsupported.close();console.log('PASS explicitly simulated unsupported-engine decision compiles the actual edited C with the portable legacy compiler');
  // Before a release SW controls the page, a corrupt online response must be
  // diagnosed as a runtime load error, and retry must use real pinned bytes.
  const integrity=await browser.newContext({serviceWorkers:'block'}),ip=await integrity.newPage();let corrupt=true,tampered=0;
  await integrity.route('**/compiler/simd/wasm_simd128.h',async route=>{
   if(!corrupt){await route.continue();return;}
   const response=await route.fetch(),body=Buffer.from(await response.body());body[body.length-1]^=1;corrupt=false;tampered++;
   await route.fulfill({response,body});
  });
  await ip.goto(url+'#/chapter/simd-dispatch/4');await ip.evaluate(()=>{const base=new URL('.',document.querySelector('script[src$="course-controls.js"]').src);window.integrityWorker=new Worker(new URL('compiler/worker.js',base));});
  const probe=profile=>ip.evaluate(({profile,source})=>new Promise(resolve=>{window.integrityWorker.onmessage=({data})=>{if(data.type==='done'||data.type==='error')resolve(data);};window.integrityWorker.postMessage({profile,code:source});}),{profile,source:report+fs.readFileSync('native/examples/simd-dispatch-4.c','utf8')});
  const ordinary=await probe(undefined);assert.equal(ordinary.type,'done');assert.equal(tampered,0,'ordinary scalar path never fetches modern profile assets');
  const damaged=await probe('wasm-simd128');assert.equal(tampered,1);assert.equal(damaged.type,'error');assert.equal(damaged.runtimeLoad,true);assert.match(damaged.message,/did not match its pinned bytes/);
  const repaired=await probe('wasm-simd128');assert.equal(repaired.type,'done');assert.equal(repaired.results[0].actual,addExpected(1)+'\nSIMD128 compiled=1 vector batches=9');
  await integrity.close();console.log('PASS pre-service-worker online asset SHA-256 rejection and same-worker recovery; scalar does not fetch modern profile');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(error=>{console.error(error);process.exitCode=1;});
