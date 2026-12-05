// Run the real guest from the course UI with every off-project request denied.
const {chromium}=require('playwright');
const {createGuestJourney}=require('./guest-journey-plan.cjs');
const {startProjectProfile,startProjectObjectCache,collectProjectProfile}=require('./guest-project-profile.cjs');
const {verifyGuestInputLibraries}=require('./guest-input-libraries.cjs');
const {command:tsanProbe,classify:classifyTsan}=require('./tsan-probe.cjs');
const {runCacheGeometry}=require('./cache-geometry-guest-evidence.cjs');
const {runTlbGuest}=require('./tlb-guest-evidence.cjs');
const {verifyGuestOsPhases}=require('./guest-os-phases.cjs');
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs/promises'),path=require('node:path');
const {runTinydbStage,restoredModules,verifyCheckpoint7,verifyCheckpoint8,verifyCheckpoint9,verifyCheckpoint10,verifyCheckpoint11,verifyCheckpoint12,verifyCheckpoint13,verifyCheckpoint14,verifyCheckpoint15,verifyJournalOwner,verifyCheckpoint16,verifyTinydbReferences,verifyRestoredTinydb}=require('./tinydb-guest-evidence.cjs');

(async()=>{
 const kind=process.argv[2],mode=process.argv[3]||'all',journey=createGuestJourney(kind,mode),root=path.resolve('.build/site'),types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.wasm':'application/wasm','.woff2':'font/woff2'};
 const offline = {active: false, requestsRejected: [], responsesServed: [], checkpoints: []};
 const probePrefix = '/__offline-probe/';
 let nextProbe = 0;
 const server = http.createServer(async (req, res) => {
  res.on('finish', () => {
   if (offline.active) offline.responsesServed.push(req.url);
  });
  const rejectOfflineRequest = () => {
   if (!offline.active) return false;
   offline.requestsRejected.push(req.url);
   req.socket.destroy();
   return true;
  };
  if (rejectOfflineRequest()) return;
  if (req.url.startsWith(probePrefix)) {
   res.setHeader('Cache-Control', 'no-store');
   res.end(req.url);
   return;
  }
  try {
   let name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
   if (name.endsWith('/')) name += 'index.html';
   const file = path.resolve(root, '.' + name);
   if (!file.startsWith(root + path.sep)) throw new Error('Path outside test site');
   const body = await fs.readFile(file);
   if (rejectOfflineRequest()) return;
   res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
   res.end(body);
  } catch {
   if (rejectOfflineRequest()) return;
   res.writeHead(404);
   res.end();
  }
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';let browser,fresh;
 async function probeConnectivity(target, phase) {
  const probe = probePrefix + (++nextProbe) + '/release.json';
  const observation = await target.evaluate(async probe => {
   const online = navigator.onLine;
   try {
    // Release metadata requests bypass the worker's release cache. A new URL
    // for every probe also prevents reuse of any earlier result.
    const response = await fetch(probe, {cache: 'no-store', signal: AbortSignal.timeout(8000)});
    return {online, status: response.status, body: await response.text()};
   } catch (error) {
    return {online, error: error.name};
   }
  }, probe);
  const sample = {phase, probe, ...observation};
  offline.checkpoints.push(sample);
  console.log('Offline recovery connectivity:', JSON.stringify(sample));
  return sample;
 }
 function assertOffline(sample) {
  assert.equal(sample.error, 'TypeError', 'Uncached network probe must fail during offline recovery');
  assert.deepEqual(offline.responsesServed, [], 'Origin must serve no network responses during offline recovery');
 }
 const blocked=[],failed=[],errors=[];
 const restoredTinydb = {stages: [], lastCompleted: null};
 let failure;
 try{
  journey.begin('bootstrap');
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
  const context=await browser.newContext({acceptDownloads:true});
  await context.route('**/*',route=>{if(!route.request().url().startsWith(base)){blocked.push(route.request().url());return route.abort()}return route.continue()});
  context.on('response',r=>{if(r.status()>=400)failed.push([r.status(),r.url()])});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+(kind==='c'?'#/linux':''));
  const marker=kind==='go'?'Hello, self-hosted source!':'C self-hosted source!';
  if(kind==='go'){
   await page.waitForFunction(()=>document.querySelector('#source-file').options.length>0);
   const original=await page.locator('#source').inputValue();await page.locator('#source').fill(original.replace('Hello, Go!',marker)+'\n// café 漢字 $(touch /tmp/SHOULD_NOT_EXIST)\n');
   await page.locator('#source').dispatchEvent('input');await page.locator('#run-source').click();
  }else{
   await page.locator('#linux-source-tools').evaluate(e=>e.open=true);
   await page.waitForFunction(()=>!document.querySelector('#linux-source-file').disabled);
   await page.locator('#linux-source-file').selectOption('native/demos/counter.c');
   await page.locator('#linux-source-code').fill('#include <stdio.h>\n/* café 漢字 $(touch /tmp/SHOULD_NOT_EXIST) */\nint main(void) { puts("'+marker+'"); return 0; }\n');
   await page.locator('#linux-source-code').dispatchEvent('input');await page.locator('[data-linux-copy="linux-source-apply"]').click();
  }
  const target=page.locator(kind==='go'?'#terminal iframe':'#linux-terminal iframe');await target.waitFor();const frame=await target.elementHandle().then(e=>e.contentFrame());
  const output=()=>frame.evaluate(()=>foundryLinux.getTranscript());
  await frame.waitForFunction(marker=>globalThis.foundryLinux?.getTranscript().includes(marker),marker,{timeout:300000});
  console.log('PASS '+kind+' actual edited source transferred and executed without manual paste');
  const command=kind==='go'?'cd /root/work/go-foundry && ./run channels && ./run db-insert && ./run db-read':'cd /root/work/c-foundry && make counter CC=clang NATIVE_BUILD=.build/clang-bridge && gdb -batch -ex "break main" -ex run -ex continue .build/native/counter';
  await page.evaluate(({selector,command})=>document.querySelector(selector).contentWindow.postMessage({channel:'foundry-linux',type:'command',command:command+'; result=$?; if test -e /tmp/SHOULD_NOT_EXIST; then result=99; fi; printf "\\n__REAL_GUEST_CHECK_EXIT:%s\\n" "$result"'},location.origin),{selector:kind==='go'?'#terminal iframe':'#linux-terminal iframe',command});
  await frame.waitForFunction(()=>foundryLinux.getTranscript().includes('__REAL_GUEST_CHECK_EXIT:0'),null,{timeout:420000});
  const text=await output();if(kind==='go'){assert(text.includes('sum 29'));assert(text.includes('7 | Ada | 42'))}else{assert(text.includes('clang'));assert(text.includes('Breakpoint 1'))}
  console.log('PASS '+kind+' real compiler/runtime checks; shell metacharacters in editor text did not execute');
  if(kind==='c'){
   const send=command=>page.evaluate(command=>document.querySelector('#linux-terminal iframe').contentWindow.postMessage({channel:'foundry-linux',type:'command',command},location.origin),command);
   await verifyGuestInputLibraries(send,frame);
  }
  journey.complete();
  if(kind==='c'){
   const send=command=>page.evaluate(command=>document.querySelector('#linux-terminal iframe').contentWindow.postMessage({channel:'foundry-linux',type:'command',command},location.origin),command);
   await journey.run('simd-foundations',async()=>{
   const simdReport={stages:[],lastCompleted:null};
   for(const cc of ['gcc','clang']){
    await runTinydbStage(send,frame,simdReport,'simd_foundations_'+cc,'python3 -u tools/check_simd_foundations.py --guest --compiler '+cc,420000,{compiler:cc},'test-results/simd-foundations-guest.json',lines=>{
     for(const id of ['simd-lanes-1','simd-lanes-2','simd-compiler-1','simd-compiler-2','simd-memory-1','simd-memory-2','simd-reductions-1','simd-reductions-2'])assert.equal(lines.filter(line=>line==='PASS SIMD original and literal edit: '+id).length,1);
     assert.equal(lines.filter(line=>line==='PASS SIMD independent equality, index-base and tail negative controls').length,1);
     assert.equal(lines.filter(line=>line==='PASS SIMD selected widths, wrong lane, leftover and narrow sum').length,1);
     assert.equal(lines.filter(line=>line==='PASS SIMD full-array original, edit, nonuniform and interior control').length,1);
     assert.equal(lines.filter(line=>line==='PASS SIMD documented original and edited listing bridge').length,1);
     assert.equal(lines.filter(line=>line.startsWith('Interior control:')).length,6);
     assert.equal(lines.filter(line=>line==='Mode: guest: O2 + O0/O2/O3 compiler chapters').length,1);
     assert.equal(lines.filter(line=>line.startsWith('LISTING ')).length,6);
    });
    await runTinydbStage(send,frame,simdReport,'simd_applications_'+cc,'python3 -u tools/check_simd_applications.py --guest --compiler '+cc,420000,{compiler:cc},'test-results/simd-foundations-guest.json',lines=>{
     for(const id of ['simd-layout-1','simd-layout-2','simd-selection-1','simd-selection-2','simd-dispatch-1','simd-dispatch-2','simd-dispatch-3'])assert.equal(lines.filter(line=>line==='PASS SIMD applications original and literal edit: '+id).length,1);
     assert.equal(lines.filter(line=>line==='PASS SIMD applications forced fallback, all/none/empty/odd and wrong base/equality/tail/order controls').length,1);
     assert.equal(lines.filter(line=>line.startsWith('Actual layout:')).length,1);
     for(const n of [1,2,3]){
      const prefix='simd-dispatch-'+n+' ';
      // Guest is i586; no packed path is available. Require actual zero entries.
      assert.equal(lines.filter(line=>line===prefix+'capability=portable scalar packed-auto=0 packed-forced=0').length,2);
      assert.equal(lines.filter(line=>line===prefix+'PASS signed exact-size prefix automatic and forced (guest; no sanitizer)').length,1);
      assert.equal(lines.filter(line=>line===prefix+'PASS signedness negative control').length,1);
      assert.equal(lines.filter(line=>line===prefix+'packed-dispatch negative control not applicable: no supported packed path').length,1);
     }
    });
    await runTinydbStage(send,frame,simdReport,'simd_depth_'+cc,'python3 -u tools/check_compiler_simd_depth.py --guest --compiler '+cc,720000,{compiler:cc},'test-results/simd-foundations-guest.json',lines=>{
     for(const id of ['simd-compiler-3','simd-selection-3','simd-selection-4','simd-dispatch-4','simd-dispatch-5'])assert.equal(lines.filter(line=>line==='PASS independent original and edit: '+id).length,1);
     for(const marker of ['Mode: guest O2 portable/guarded correctness','Independent AVX512F runtime capability: False','SKIP AVX512F specialized execution and specialized mutants: unavailable','PASS exhaustive live mask, raw wide mask, permutation, exact bounds and mutation controls','PASS native separate architecture caller/callee at -O2 guest','SKIP native SVE runtime: requires compatible AArch64 Linux host and compiler','PASS recorded full listing source hashes and available browser mirror','PASS compiler/SIMD depth native correctness'])assert.equal(lines.filter(line=>line===marker).length,1);
     for(const limit of [0,1,-2147483648,2147483647])assert.equal(lines.filter(line=>line==='AVX512F limit='+limit+' capability=portable scalar packed-auto=0 packed-forced=0').length,1);
    });
   }
   console.log('PASS real guest GCC/Clang SIMD originals, edits, controls and compiler invocations');
   });
   await journey.run('performance',async()=>{
   const perfReport={stages:[],lastCompleted:null};
   for(const cc of ['gcc','clang']){
    await runTinydbStage(send,frame,perfReport,'performance_'+cc,'python3 -u tools/check_performance.py --guest --compiler '+cc,420000,{compiler:cc},'test-results/performance-guest.json',lines=>{
     for(const id of ['perf-method-1','perf-method-2','perf-method-3','perf-compiler-1','perf-compiler-2','perf-locality-1','perf-locality-2'])assert.equal(lines.filter(line=>line==='PASS independent original/edit O2 guest count-only: '+id).length,1);
     assert.equal(lines.filter(line=>line==='PASS separate-TU independent counts and checksums, rotating order, invalid input and omission/partial/wrong sample controls').length,1);
     assert.equal(lines.filter(line=>line==='PASS shared kernel untimed logical coordinates and exact once-only coverage').length,1);
     assert.equal(lines.filter(line=>line==='PASS scan contract: invalid inputs preserve output and reject before logical visits; size_t bits=32 sum-bound=implicit').length,1);
     assert.equal(lines.filter(line=>line==='sum-bound negative control not applicable: all representable counts fit').length,1);
     for(const mutant of ['row-for-column','wrong tile order','duplicate/omission'])assert.equal(lines.filter(line=>line==='PASS coordinate negative control: '+mutant+' aggregate accepted, coordinates rejected').length,1);
     assert.equal(lines.filter(line=>line.startsWith('perf-compiler-1 -O2 ')).length,2);
     assert.equal(lines.filter(line=>line.startsWith('Optional elapsed experiment')||line.startsWith('clock=CLOCK_MONOTONIC')||line.includes('samples_ns=')).length,0);
    });
    await runTinydbStage(send,frame,perfReport,'performance_d2_'+cc,'python3 -u tools/check_performance_d2.py --guest --compiler '+cc,420000,{compiler:cc},'test-results/performance-guest.json',lines=>{
     for(const id of ['perf-counters-1','perf-counters-2','perf-scaling-1','perf-scaling-2','perf-intensity-1','perf-intensity-2'])assert.equal(lines.filter(line=>line==='PASS D2 independent original/edit: '+id).length,1);
     for(const marker of ['PASS D2 reversed min/max negative control','PASS D2 thread negative control: wrong partition','PASS D2 thread negative control: duplicate worker','PASS D2 thread negative control: duplicate contribution','PASS D2 actual POSIX locked/local ranges, empty/tails, partial join and independent worker results','PASS D2 counter availability parser negative controls'])assert.equal(lines.filter(line=>line===marker).length,1);
     assert.equal(lines.filter(line=>line.startsWith('Optional native POSIX')||line.includes('samples_ns=')||line.startsWith('Actual process-wide counter')).length,0);
    });
    await runTinydbStage(send,frame,perfReport,'performance_depth_'+cc,'python3 -u tools/check_performance_depth.py --guest --sweep --max-mib 1 --compiler '+cc,240000,{compiler:cc,scope:'count-only'},'test-results/performance-guest.json',lines=>{
     assert.equal(lines.filter(line=>line==='PASS edited eight-stack, bounded look-ahead, positive denominator and strict raw-stack parser fixtures').length,1);
     assert.equal(lines.filter(line=>line==='PASS wrong bank negative control; different seeded bank result rejected').length,1);
     assert.ok(lines.some(line=>line==='clock=none count-only'));
     assert.ok(lines.some(line=>line.includes('bank=1')&&line.includes('checksum=')));
     assert.equal(lines.filter(line=>line.startsWith('clock=CLOCK_MONOTONIC')||line.includes(' elapsed_ns=')||line.includes('useful requested B/s:')).length,0);
    });
    await runTinydbStage(send,frame,perfReport,'advanced_c_'+cc,'python3 -u tools/check_advanced_c.py --guest --compiler '+cc,420000,{compiler:cc},'test-results/performance-guest.json',lines=>{
     for(const id of ['advanced-declarations-1','advanced-declarations-2','advanced-objects-1','advanced-objects-2','advanced-interfaces-1','advanced-interfaces-2'])assert.equal(lines.filter(line=>line==='PASS E1 independent original/edit: '+id).length,1);
     for(const name of ['pointer shape','pointee const','pointer const','unsupported generic','opaque type'])assert.equal(lines.filter(line=>line==='PASS E1 compile-only diagnostic: '+name).length,1);
     for(const marker of ['PASS E1 controlled allocation failure retains output','PASS E1 separate translation units and opaque caller','PASS E1 static archive link','PASS E1 opaque first/last, rejected indices and zero-length owner','PASS E1 safe wrong-status setter rejected','PASS E1 opaque controlled allocation failure and exact release accounting'])assert.equal(lines.filter(line=>line===marker).length,1);
    });
    await runTinydbStage(send,frame,perfReport,'os_processes_'+cc,'python3 -u tools/check_os_processes.py --compiler '+cc,180000,{compiler:cc},'test-results/performance-guest.json',lines=>{
     for(const marker of ['PASS E2 independent original/edit: os-processes-1','PASS E2 independent original/edit: os-processes-2','PASS E2 controlled fork/exec failure and truncated pipe rejection','PASS E2 signal child rejection and removed WIFEXITED guard: os-processes-1','PASS E2 signal child rejection and removed WIFEXITED guard: os-processes-2'])assert.equal(lines.filter(line=>line===marker).length,1);
    });
    await runTinydbStage(send,frame,perfReport,'os_fd_io_'+cc,'python3 -u tools/check_os_fd_io.py --compiler '+cc,240000,{compiler:cc},'test-results/performance-guest.json',lines=>{
     for(const marker of ['PASS E2.2 actual pipe original/edit, short reads, EOF and invalid descriptor','PASS E2.2 scripted write original/edit and literal accepted bytes','PASS E2.2 five safe wrong-offset/interruption/partial/status/zero mutations rejected','PASS E2.2 actual short-positive truncated frame and wrong-read-advance rejection','PASS E2.2 exact symbolic success/EIO/EAGAIN result and wrong-error rejection'])assert.equal(lines.filter(line=>line===marker).length,1);
    });
    await runTinydbStage(send,frame,perfReport,'os_mapping_'+cc,'python3 -u tools/check_os_mapping.py --compiler '+cc,240000,{compiler:cc},'test-results/performance-guest.json',lines=>{
     for(const marker of ['PASS E2.3 shared mapping original/edit and bounded rejections','PASS E2.3 actual mapping and synchronization failures','PASS E2.3 private original/edit and shared discriminator','PASS E2.3 actual learner CLI accepts both edits, rejects wrong bytes, preserves sources'])assert.equal(lines.filter(line=>line===marker).length,1);
    });
    await verifyGuestOsPhases(send,frame,perfReport,cc);
   }
   await runTinydbStage(send,frame,perfReport,'restored_object_pilot_controls','python3 -u tools/check_project_object_reuse.py',420000,{compiler:'gcc',scope:'isolated-controls'},'test-results/performance-guest.json',lines=>{
    assert.equal(lines.filter(line=>line.startsWith('PASS restored object pilot: exact hits, independent fresh runtime, source/transitive/system changes')).length,1);
   });
   console.log('PASS real guest GCC/Clang count-only performance originals, edits and separate-TU correctness');
   });
   await journey.run('architecture',async()=>{
   await send('cd /root/work/c-foundry && python3 tools/check_machine_build.py --compiler gcc && python3 tools/check_machine_build.py --compiler clang && echo __BUILD_ARTIFACTS_PASSED__');
   await frame.waitForFunction(()=>/(?:^|[\r\n])__BUILD_ARTIFACTS_PASSED__\r?(?:\n|$)/.test(foundryLinux.getTranscript()),null,{timeout:180000});
   console.log('PASS actual guest GCC and Clang separate preprocessing, assembly, object relocation, link/ELF, default and edited stdout and omitted-provider rejection');
   await send('cd /root/work/c-foundry && python3 tools/check_machine_call.py --compiler gcc && python3 tools/check_machine_call.py --compiler clang && echo __CALL_ARTIFACTS_PASSED__');
   await frame.waitForFunction(()=>/(?:^|[\r\n])__CALL_ARTIFACTS_PASSED__\r?(?:\n|$)/.test(foundryLinux.getTranscript()),null,{timeout:180000});
   console.log('PASS actual guest GCC/Clang separate calls and return values at two optimization levels');
   await send('cd /root/work/c-foundry && python3 tools/check_machine_loop.py --compiler gcc && python3 tools/check_machine_loop.py --compiler clang && echo __LOOP_ARTIFACTS_PASSED__');
   await frame.waitForFunction(()=>/(?:^|[\r\n])__LOOP_ARTIFACTS_PASSED__\r?(?:\n|$)/.test(foundryLinux.getTranscript()),null,{timeout:180000});
   console.log('PASS actual guest GCC/Clang bounded loop outputs at three optimization levels');
   await send('cd /root/work/c-foundry && python3 tools/check_machine_layout.py --compiler gcc && python3 tools/check_machine_layout.py --compiler clang && echo __LAYOUT_ARTIFACTS_PASSED__');
   await frame.waitForFunction(()=>/(?:^|[\r\n])__LAYOUT_ARTIFACTS_PASSED__\r?(?:\n|$)/.test(foundryLinux.getTranscript()),null,{timeout:180000});
   console.log('PASS actual guest GCC/Clang member layout and six field loads at two optimization levels');
   for(const cc of ['gcc','clang']){
    await send(`cd /root/work/c-foundry && python3 tools/check_machine_locality.py --compiler ${cc} && echo __LOCALITY_${cc}_PASSED__`);
    await frame.waitForFunction(cc=>new RegExp('(?:^|[\\r\\n])__LOCALITY_'+cc+'_PASSED__\\r?(?:\\n|$)').test(foundryLinux.getTranscript()),cc,{timeout:240000}).catch(async error=>{console.error((await output()).slice(-6000));throw error;});
   }
   console.log('PASS actual guest GCC/Clang row/column traversal with original, edited and boundary C results; no physical cache timing');
   for(const cc of ['gcc','clang']){
    await send(`cd /root/work/c-foundry && python3 tools/check_machine_pipeline.py --compiler ${cc} && echo __PIPELINE_${cc}_PASSED__`);
    await frame.waitForFunction(cc=>new RegExp('(?:^|[\\r\\n])__PIPELINE_'+cc+'_PASSED__\\r?(?:\\n|$)').test(foundryLinux.getTranscript()),cc,{timeout:240000}).catch(async error=>{console.error((await output()).slice(-6000));throw error;});
   }
   console.log('PASS actual guest GCC/Clang equivalent one/two accumulator reductions, empty/one/even/odd/wrap and edited values; no physical timing');
   const schedulerReport={stages:[],lastCompleted:null};
   for(const cc of ['gcc','clang']){
    await runTinydbStage(send,frame,schedulerReport,'scheduler_'+cc,'python3 tools/check_machine_scheduler.py --compiler '+cc,240000,{compiler:cc},'test-results/scheduler-guest.json',lines=>assert.equal(lines.filter(line=>line==='PASS original, literal edit, zero, wrap and two independent wrong-result controls').length,2));
   }
   console.log('PASS actual guest GCC/Clang scheduler C results at both optimization levels; no physical timing');
   const multicoreReport={stages:[],lastCompleted:null};
   for(const cc of ['gcc','clang']){
    await runTinydbStage(send,frame,multicoreReport,'multicore_'+cc,'python3 tools/check_machine_multicore.py --compiler '+cc+' --anchor-only',240000,{compiler:cc},'test-results/multicore-guest.json',lines=>{for(const name of ['threads-1','coordination-2','atomics-2'])assert.equal(lines.filter(line=>line==='PASS multicore original and literal edit: '+name).length,1);assert.equal(lines.filter(line=>line==='PASS multicore independent wrong-result control').length,1);});
   }
   console.log('PASS real guest GCC/Clang multicore anchor original and edited results; no topology or physical timing');


   for(const cc of ['gcc','clang']){
    await send(`cd /root/work/c-foundry && python3 tools/check_machine_virtual.py --compiler ${cc} && echo __VIRTUAL_${cc}_PASSED__`);
    await frame.waitForFunction(cc=>new RegExp('(?:^|[\\r\\n])__VIRTUAL_'+cc+'_PASSED__\\r?(?:\\n|$)').test(foundryLinux.getTranscript()),cc,{timeout:240000}).catch(async error=>{console.error((await output()).slice(-6000));throw error;});
   }
   console.log('PASS actual guest GCC/Clang automatic and allocated arrays, original and literal edited outputs');
   for(const cc of ['gcc','clang']){
    await send(`cd /root/work/c-foundry && python3 tools/check_machine_simd.py --compiler ${cc} && echo __SIMD_${cc}_PASSED__`);
    await frame.waitForFunction(cc=>new RegExp('(?:^|[\\r\\n])__SIMD_'+cc+'_PASSED__\\r?(?:\\n|$)').test(foundryLinux.getTranscript()),cc,{timeout:240000}).catch(async error=>{console.error((await output()).slice(-6000));throw error;});
    assert.match(await output(),/threshold=90: backend=[^\r\n]+; tail=0 2 4 5; multi-tail=0 2 5 6 8/);
    assert.match(await output(),/threshold=100: backend=[^\r\n]+; tail=4; multi-tail=6/);
   }
   console.log('PASS actual guest GCC/Clang SIMD filter checker on the selected backend, original and edited ordered C results');
   for(const cc of ['gcc','clang']){
    await send(`cd /root/work/c-foundry && python3 tools/check_machine_coherence.py --compiler ${cc} && echo __COHERENCE_${cc}_PASSED__`);
    await frame.waitForFunction(cc=>new RegExp('(?:^|[\\r\\n])__COHERENCE_'+cc+'_PASSED__\\r?(?:\\n|$)').test(foundryLinux.getTranscript()),cc,{timeout:240000}).catch(async error=>{console.error((await output()).slice(-6000));throw error;});
    assert.match(await output(),/totals=3,3 before=0 after=42/);
    assert.match(await output(),/totals=5,5 before=0 after=17/);
   }
   console.log('PASS actual guest GCC/Clang atomic RMW and publication original/edited results');
   for(const cc of ['gcc','clang']){
    await send(`cd /root/work/c-foundry && python3 tools/check_machine_predictor.py --compiler ${cc} && echo __PREDICTOR_${cc}_PASSED__`);
    await frame.waitForFunction(cc=>new RegExp('(?:^|[\\r\\n])__PREDICTOR_'+cc+'_PASSED__\\r?(?:\\n|$)').test(foundryLinux.getTranscript()),cc,{timeout:240000}).catch(async error=>{console.error((await output()).slice(-6000));throw error;});
    assert.match(await output(),/threshold=50 outcomes=TTTNTTTN count=6/);
    assert.match(await output(),/threshold=80 outcomes=NNNNTTNN count=2/);
   }
   console.log('PASS actual guest GCC/Clang predicate scan default, edited and boundary control; no physical prediction claim');
   await runCacheGeometry(send, frame, []);
   console.log('PASS actual guest GCC/Clang cache geometry C scans, original/edited sums and source visits; no physical cache claim');
   await runTlbGuest(send,frame,[]);




   // Run lab in Linux uses RUN_ONLY=1 and prints stdout. The normal
   // check target instead prints only PASS after comparing stdout internally.
   await send('cd /root/work/c-foundry && make example EXAMPLE=threads-3 RUN_ONLY=1 CC=gcc && echo __TSAN_FIXTURE_ORIGINAL__');
   await frame.waitForFunction(()=>/(?:^|[\r\n])__TSAN_FIXTURE_ORIGINAL__\r?(?:\n|$)/.test(foundryLinux.getTranscript())&&/(?:^|[\r\n])separate=1 whole=2 expected=2\r?(?:\n|$)/.test(foundryLinux.getTranscript()),null,{timeout:120000}).catch(async error=>{console.error((await output()).slice(-6000));throw error;});
   await send(`cd /root/work/c-foundry && scratch=$(mktemp -d) && sed 's/int increment = 1;/int increment = 2;/' native/examples/threads-3/main.c > "$scratch/main.c" && gcc -std=c17 -Wall -Wextra -Wpedantic -Werror -pthread "$scratch/main.c" -o "$scratch/demo" && "$scratch/demo" && echo __TSAN_FIXTURE_EDITED__`);
   await frame.waitForFunction(()=>/(?:^|[\r\n])__TSAN_FIXTURE_EDITED__\r?(?:\n|$)/.test(foundryLinux.getTranscript())&&/(?:^|[\r\n])separate=2 whole=4 expected=4\r?(?:\n|$)/.test(foundryLinux.getTranscript()),null,{timeout:120000}).catch(async error=>{console.error((await output()).slice(-6000));throw error;});
   await send(tsanProbe);
   await frame.waitForFunction(()=>/(?:^|[\r\n])__TSAN_PROBE_DONE__\r?(?:\n|$)/.test(foundryLinux.getTranscript()),null,{timeout:120000}).catch(async error=>{console.error((await output()).slice(-6000));throw error;});
   const tsanResult=classifyTsan(await output());
   assert.equal(tsanResult.outcome,'missing-link-support','Guest TSan probe requires investigation: '+JSON.stringify(tsanResult));
   console.log('Guest TSan capability evidence: '+JSON.stringify(tsanResult));
   console.log('PASS actual synchronized original and edited lost-update output; current guest TSan unavailable as documented');


   });
   let cumulativeProfile;
   const learnerOnly=mode==='tinydb-learner';
   await journey.run('tinydb',async()=>{
   cumulativeProfile=await startProjectProfile(send,frame);
   // The full seven-variant mutation suite runs in required native CI. In the
   // slower guest, verify the actual untouched starter and separate reference
   // for each compiler, with separate time budgets and diagnostic output.
   for(const cc of ['gcc','clang']){
    await send(`cd /root/work/c-foundry && (make project PROJECT=tinydb CC=${cc} >/tmp/tinydb-${cc}-starter.log 2>&1; result=$?; cat /tmp/tinydb-${cc}-starter.log; test "$result" -ne 0 && grep -Fq 'db_insert(&db, 4, input, 0) == DB_OK' /tmp/tinydb-${cc}-starter.log${learnerOnly?'':` && make project PROJECT=tinydb REFERENCE=1 CC=${cc}`}) && echo __TINYDB_${cc}_PASSED__`);
    await frame.waitForFunction(cc=>new RegExp('(?:^|[\\r\\n])__TINYDB_'+cc+'_PASSED__\\r?(?:\\n|$)').test(foundryLinux.getTranscript()),cc,{timeout:180000}).catch(async error=>{console.error((await output()).slice(-6000));throw error;});
   }
   // Only this fresh, isolated test guest is edited. The course source and any real learner data remain untouched.
   await send("cd /root/work/c-foundry && cp native/projects/tinydb/.reference/table.c native/projects/tinydb/table.c && printf '\\n/* checkpoint verification edit */\\n' >> native/projects/tinydb/table.c && make project PROJECT=tinydb CC=gcc && echo __TINYDB_EDIT_PASSED__");
   await frame.waitForFunction(()=>/(?:^|[\r\n])__TINYDB_EDIT_PASSED__\r?(?:\n|$)/.test(foundryLinux.getTranscript()),null,{timeout:120000});
   const moduleDownload=page.waitForEvent('download',{timeout:90000});
   await send('export_file ~/work/c-foundry/native/projects/tinydb/table.c');
   const moduleFile=await moduleDownload;assert.equal(moduleFile.suggestedFilename(),'table.c');
   const moduleText=await fs.readFile(await moduleFile.path(),'utf8');
   assert.equal(moduleText,(await fs.readFile('native/projects/tinydb/.reference/table.c','utf8'))+'\n/* checkpoint verification edit */\n');
   console.log('PASS '+('actual guest GCC/Clang checkpoint starter/reference, isolated edited module build and separate source download'.replace('starter/reference',learnerOnly?'starter':'starter/reference')));
   for(const cc of ['gcc','clang']){
    await send(`cd /root/work/c-foundry && (make project PROJECT=tinydb-query CC=${cc} >/tmp/query-${cc}-starter.log 2>&1; result=$?; cat /tmp/query-${cc}-starter.log; test "$result" -ne 0 && grep -Fq 'db_parse("INSERT INTO people VALUES' /tmp/query-${cc}-starter.log${learnerOnly?'':` && make project PROJECT=tinydb-query REFERENCE=1 CC=${cc}`}) && echo __QUERY_${cc}_PASSED__`);
    await frame.waitForFunction(cc=>new RegExp('(?:^|[\\r\\n])__QUERY_'+cc+'_PASSED__\\r?(?:\\n|$)').test(foundryLinux.getTranscript()),cc,{timeout:180000}).catch(async error=>{console.error((await output()).slice(-6000));throw error;});
   }
   // This guest already has the isolated checkpoint-1 edit. Keep it intact.
   await send("cd /root/work/c-foundry && cp native/projects/tinydb/.reference/query.c native/projects/tinydb/query.c && printf '\\n/* query verification edit */\\n' >> native/projects/tinydb/query.c && make project PROJECT=tinydb-query CC=gcc && echo __QUERY_EDIT_PASSED__");
   await frame.waitForFunction(()=>/(?:^|[\r\n])__QUERY_EDIT_PASSED__\r?(?:\n|$)/.test(foundryLinux.getTranscript()),null,{timeout:120000});
   const queryDownload=page.waitForEvent('download',{timeout:90000});
   await send('export_file ~/work/c-foundry/native/projects/tinydb/query.c');
   const queryFile=await queryDownload;assert.equal(queryFile.suggestedFilename(),'query.c');
   const queryText=await fs.readFile(await queryFile.path(),'utf8');
   assert.equal(queryText,(await fs.readFile('native/projects/tinydb/.reference/query.c','utf8'))+'\n/* query verification edit */\n');
   console.log('PASS '+('actual guest checkpoint 2 starter/reference, edited student using existing table and separate query download'.replace('starter/reference',learnerOnly?'starter':'starter/reference')));
   for(const cc of ['gcc','clang']){
    await send(`cd /root/work/c-foundry && (make project PROJECT=tinydb-persistence CC=${cc} >/tmp/persistence-${cc}-starter.log 2>&1; result=$?; cat /tmp/persistence-${cc}-starter.log; test "$result" -ne 0 && grep -Fq 'db_save(&source, "saved.tdb") == FILE_OK' /tmp/persistence-${cc}-starter.log${learnerOnly?'':` && make project PROJECT=tinydb-persistence REFERENCE=1 CC=${cc}`}) && echo __PERSISTENCE_${cc}_PASSED__`);
    await frame.waitForFunction(cc=>new RegExp('(?:^|[\\r\\n])__PERSISTENCE_'+cc+'_PASSED__\\r?(?:\\n|$)').test(foundryLinux.getTranscript()),cc,{timeout:240000}).catch(async error=>{console.error((await output()).slice(-6000));throw error;});
   }
   await send("scratch=$(mktemp -d) && printf '\\124\\104\\102\\063\\001\\001\\000\\000\\001\\002\\012\\003Lin' > \"$scratch/row.tdb\" && od -An -tx1 \"$scratch/row.tdb\" && echo __PERSISTENCE_BYTES__");
   await frame.waitForFunction(()=>/(?:^|[\r\n])__PERSISTENCE_BYTES__\r?(?:\n|$)/.test(foundryLinux.getTranscript()),null,{timeout:90000});
   assert.match(await output(),/54 44 42 33 01 01 00 00 01 02 0a 03 4c 69 6e/);
   await send("cd /root/work/c-foundry && cp native/projects/tinydb/.reference/persistence.c native/projects/tinydb/persistence.c && printf '\\n/* persistence verification edit */\\n' >> native/projects/tinydb/persistence.c && make project PROJECT=tinydb-persistence CC=gcc && echo __PERSISTENCE_EDIT_PASSED__");
   await frame.waitForFunction(()=>/(?:^|[\r\n])__PERSISTENCE_EDIT_PASSED__\r?(?:\n|$)/.test(foundryLinux.getTranscript()),null,{timeout:180000});
   const persistenceDownload=page.waitForEvent('download',{timeout:90000});
   await send('export_file ~/work/c-foundry/native/projects/tinydb/persistence.c');
   const persistenceFile=await persistenceDownload;assert.equal(persistenceFile.suggestedFilename(),'persistence.c');
   assert.equal(await fs.readFile(await persistenceFile.path(),'utf8'),(await fs.readFile('native/projects/tinydb/.reference/persistence.c','utf8'))+'\n/* persistence verification edit */\n');
   console.log('PASS '+('actual guest checkpoint 3 starter/reference, independent bytes, edited student with both prior modules and separate persistence download'.replace('starter/reference',learnerOnly?'starter':'starter/reference')));
   for(const cc of ['gcc','clang']){
    await send(`cd /root/work/c-foundry && (make project PROJECT=tinydb-pager CC=${cc} >/tmp/pager-${cc}-starter.log 2>&1; result=$?; cat /tmp/pager-${cc}-starter.log; test "$result" -ne 0 && grep -Fq 'db_pack_pages(&source, &pager) == PAGER_OK' /tmp/pager-${cc}-starter.log${learnerOnly?'':` && make project PROJECT=tinydb-pager REFERENCE=1 CC=${cc}`}) && echo __PAGER_${cc}_PASSED__`);
    await frame.waitForFunction(cc=>new RegExp('(?:^|[\\r\\n])__PAGER_'+cc+'_PASSED__\\r?(?:\\n|$)').test(foundryLinux.getTranscript()),cc,{timeout:240000}).catch(async error=>{console.error((await output()).slice(-6000));throw error;});
    if(!learnerOnly)assert.match(await output(),/PASS independent page\/slot offsets: 27, 5, 121/);
   }
   await send("cd /root/work/c-foundry && cp native/projects/tinydb/.reference/pager.c native/projects/tinydb/pager.c && printf '\\n/* pager verification edit */\\n' >> native/projects/tinydb/pager.c && make project PROJECT=tinydb-pager CC=gcc && echo __PAGER_EDIT_PASSED__");
   await frame.waitForFunction(()=>/(?:^|[\r\n])__PAGER_EDIT_PASSED__\r?(?:\n|$)/.test(foundryLinux.getTranscript()),null,{timeout:180000});
   const pagerDownload=page.waitForEvent('download',{timeout:90000});
   await send('export_file ~/work/c-foundry/native/projects/tinydb/pager.c');
   const pagerFile=await pagerDownload;assert.equal(pagerFile.suggestedFilename(),'pager.c');
   assert.equal(await fs.readFile(await pagerFile.path(),'utf8'),(await fs.readFile('native/projects/tinydb/.reference/pager.c','utf8'))+'\n/* pager verification edit */\n');
   console.log('PASS '+('actual guest checkpoint 4 starter/reference, exact-fit and page-slot offsets, edited student with all prior modules and separate pager download'.replace('starter/reference',learnerOnly?'starter':'starter/reference')));
   for(const cc of ['gcc','clang']){
    await send(`cd /root/work/c-foundry && (make project PROJECT=tinydb-index CC=${cc} >/tmp/index-${cc}-starter.log 2>&1; result=$?; cat /tmp/index-${cc}-starter.log; test "$result" -ne 0 && grep -Fq 'db_index_build(&snapshot, &index) == DB_OK' /tmp/index-${cc}-starter.log${learnerOnly?'':` && make project PROJECT=tinydb-index REFERENCE=1 CC=${cc}`}) && echo __INDEX_${cc}_PASSED__`);
    await frame.waitForFunction(cc=>new RegExp('(?:^|[\\r\\n])__INDEX_'+cc+'_PASSED__\\r?(?:\\n|$)').test(foundryLinux.getTranscript()),cc,{timeout:240000}).catch(async error=>{console.error((await output()).slice(-6000));throw error;});
    if(!learnerOnly)assert.match(await output(),/PASS independent separators 5,30,45/);
   }
   await send("cd /root/work/c-foundry && cp native/projects/tinydb/.reference/index.c native/projects/tinydb/index.c && printf '\\n/* index verification edit */\\n' >> native/projects/tinydb/index.c && make project PROJECT=tinydb-index CC=gcc && echo __INDEX_EDIT_PASSED__");
   await frame.waitForFunction(()=>/(?:^|[\r\n])__INDEX_EDIT_PASSED__\r?(?:\n|$)/.test(foundryLinux.getTranscript()),null,{timeout:180000});
   const indexDownload=page.waitForEvent('download',{timeout:90000});
   await send('export_file ~/work/c-foundry/native/projects/tinydb/index.c');
   const indexFile=await indexDownload;assert.equal(indexFile.suggestedFilename(),'index.c');
   assert.equal(await fs.readFile(await indexFile.path(),'utf8'),(await fs.readFile('native/projects/tinydb/.reference/index.c','utf8'))+'\n/* index verification edit */\n');
   console.log('PASS '+('actual guest checkpoint 5 starter/reference, independent separators and locators, edited student with all prior modules and separate index download'.replace('starter/reference',learnerOnly?'starter':'starter/reference')));
   for(const cc of ['gcc','clang']){
    await send(`cd /root/work/c-foundry && (make project PROJECT=tinydb-planner CC=${cc} >/tmp/planner-${cc}-starter.log 2>&1; result=$?; cat /tmp/planner-${cc}-starter.log; test "$result" -ne 0 && grep -Fq 'db_plan_create(&index, 1, 1, DB_PLAN_AUTO, &plan) == DB_OK' /tmp/planner-${cc}-starter.log${learnerOnly?'':` && make project PROJECT=tinydb-planner REFERENCE=1 CC=${cc}`}) && echo __PLANNER_${cc}_PASSED__`);
    await frame.waitForFunction(cc=>new RegExp('(?:^|[\\r\\n])__PLANNER_'+cc+'_PASSED__\\r?(?:\\n|$)').test(foundryLinux.getTranscript()),cc,{timeout:240000}).catch(async error=>{console.error((await output()).slice(-6000));throw error;});
    if(!learnerOnly)assert.match(await output(),/PASS independent estimates 9\/8, 9\/9, 9\/16/);
    if(!learnerOnly)assert.match(await output(),/PASS independent observed point\/range calls, no scan or stale calls/);
   }
   await send("cd /root/work/c-foundry && cp native/projects/tinydb/.reference/planner.c native/projects/tinydb/planner.c && printf '\\n/* planner verification edit */\\n' >> native/projects/tinydb/planner.c && make project PROJECT=tinydb-planner CC=gcc && echo __PLANNER_EDIT_PASSED__");
   await frame.waitForFunction(()=>/(?:^|[\r\n])__PLANNER_EDIT_PASSED__\r?(?:\n|$)/.test(foundryLinux.getTranscript()),null,{timeout:180000});
   const plannerDownload=page.waitForEvent('download',{timeout:90000});
   await send('export_file ~/work/c-foundry/native/projects/tinydb/planner.c');
   const plannerFile=await plannerDownload;assert.equal(plannerFile.suggestedFilename(),'planner.c');
   assert.equal(await fs.readFile(await plannerFile.path(),'utf8'),(await fs.readFile('native/projects/tinydb/.reference/planner.c','utf8'))+'\n/* planner verification edit */\n');
   console.log('PASS '+('actual guest checkpoint 6 starter/reference, independent estimates and ordered results, edited student with all prior modules and separate planner download'.replace('starter/reference',learnerOnly?'starter':'starter/reference')));
   await verifyCheckpoint7(send,frame,{stages:[],lastCompleted:null},'test-results/tinydb-checkpoint7-framed-guest.json',learnerOnly?'learner':'all');
   const recoveryDownload = page.waitForEvent('download', {timeout:90000});
   await send('export_file ~/work/c-foundry/native/projects/tinydb/recovery.c');
   const recoveryFile = await recoveryDownload;
   assert.equal(recoveryFile.suggestedFilename(), 'recovery.c');
   assert.equal(await fs.readFile(await recoveryFile.path(), 'utf8'),
     (await fs.readFile('native/projects/tinydb/.reference/recovery.c', 'utf8')) + '\n/* recovery verification edit */\n');
   console.log('PASS guest checkpoint 7 GCC/Clang starter rejection, '+(learnerOnly?'':'literal reference and ')+'edited student, and exact module download');
   await verifyCheckpoint8(send,frame,{stages:[],lastCompleted:null},undefined,learnerOnly?'learner':'all');
   const appDownload=page.waitForEvent('download',{timeout:90000});
   await send('export_file ~/work/c-foundry/native/projects/tinydb/app.c');
   const appFile=await appDownload;
   assert.equal(appFile.suggestedFilename(),'app.c');
   assert.equal(await fs.readFile(await appFile.path(),'utf8'),
     (await fs.readFile('native/projects/tinydb/.reference/app.c','utf8'))+'\n/* app verification edit */\n');
   console.log('PASS guest checkpoint 8 GCC/Clang starter rejection, '+(learnerOnly?'':'literal reference, ')+'edited app journey and exact module download');
   await verifyCheckpoint9(send,frame,{stages:[],lastCompleted:null},undefined,learnerOnly?'learner':'all');
   const columnDownload=page.waitForEvent('download',{timeout:90000});
   await send('export_file ~/work/c-foundry/native/projects/tinydb/column.c');
   const columnFile=await columnDownload;
   assert.equal(columnFile.suggestedFilename(),'column.c');
   assert.equal(await fs.readFile(await columnFile.path(),'utf8'),
     (await fs.readFile('native/projects/tinydb/.reference/column-portable.c','utf8'))+'\n/* column verification edit */\n');
   console.log('PASS guest checkpoint 9 GCC/Clang starter rejection, '+(learnerOnly?'':'ordered reference and ')+'portable-only edited column journey and exact module download');
   await verifyCheckpoint10(send,frame,{stages:[],lastCompleted:null},undefined,learnerOnly?'learner':'all');
   const analyticsDownload=page.waitForEvent('download',{timeout:90000});
   await send('export_file ~/work/c-foundry/native/projects/tinydb/analytics.c');
   const analyticsFile=await analyticsDownload;
   assert.equal(analyticsFile.suggestedFilename(),'analytics.c');
   assert.equal(await fs.readFile(await analyticsFile.path(),'utf8'),
     (await fs.readFile('native/projects/tinydb/.reference/analytics.c','utf8'))+'\n/* analytics verification edit */\n');
   console.log('PASS guest checkpoint 10 actual composed range, row oracle, and exact module download');
   await verifyCheckpoint11(send,frame,{stages:[],lastCompleted:null},undefined,learnerOnly?'learner':'all');
   const operatorsDownload=page.waitForEvent('download',{timeout:90000});
   await send('export_file ~/work/c-foundry/native/projects/tinydb/operators.c');
   const operatorsFile=await operatorsDownload;
   assert.equal(operatorsFile.suggestedFilename(),'operators.c');
   assert.equal(await fs.readFile(await operatorsFile.path(),'utf8'),
     (await fs.readFile('native/projects/tinydb/.reference/operators.c','utf8'))+'\n/* operators verification edit */\n');
   console.log('PASS guest checkpoint 11 actual typed selection and three joins, independent oracle, and exact module download');
   for(const [module,verify] of [['transaction',verifyCheckpoint12],['coordinator',verifyCheckpoint13],['versions',verifyCheckpoint14],['journal',verifyCheckpoint15]]){
    await verify(send,frame,{stages:[],lastCompleted:null},undefined,learnerOnly?'learner':'all');
    const download=page.waitForEvent('download',{timeout:90000});
    await send('export_file ~/work/c-foundry/native/projects/tinydb/'+module+'.c');
    const source=await download;
    assert.equal(source.suggestedFilename(),module+'.c');
    assert.equal(await fs.readFile(await source.path(),'utf8'),
      (await fs.readFile('native/projects/tinydb/.reference/'+module+'.c','utf8'))+'\n/* '+module+' verification edit */\n');
   }
   console.log('PASS guest transaction and POSIX owner '+(learnerOnly?'learner':'reference/learner')+' journeys and byte-exact source downloads');
   await verifyJournalOwner(send,frame,{stages:[],lastCompleted:null},undefined,learnerOnly?'learner':'all');
   console.log('PASS guest retained versions, journal and same POSIX owner '+(learnerOnly?'learner':'reference/learner')+' journeys and exact source downloads');
   await verifyCheckpoint16(send,frame,{stages:[],lastCompleted:null},undefined,learnerOnly?'learner':'all');
   const serviceDownload=page.waitForEvent('download',{timeout:90000});
   await send('export_file ~/work/c-foundry/native/projects/tinydb/service.c');
   const serviceFile=await serviceDownload;
   assert.equal(serviceFile.suggestedFilename(),'service.c');
   assert.equal(await fs.readFile(await serviceFile.path(),'utf8'),(await fs.readFile('native/projects/tinydb/.reference/service.c','utf8'))+'\n/* service verification edit */\n');
   console.log('PASS guest actual bounded local service '+(learnerOnly?'learner':'reference/learner')+', wire bytes, restart and exact module download');









   });
   if(cumulativeProfile)await collectProjectProfile(page,send,cumulativeProfile,restoredModules,learnerOnly?'learner':'cumulative');
   await journey.run('tinydb-reference',async()=>{
    const referenceProfile=await startProjectProfile(send,frame);
    await verifyTinydbReferences(send,frame);
    await collectProjectProfile(page,send,referenceProfile,restoredModules,'reference');
   });
   await journey.run('manual',async()=>{
   await send('cd /root/work/c-foundry && make example EXAMPLE=c-guarantees-8 CC=gcc && make example EXAMPLE=c-guarantees-10 CC=gcc && make example EXAMPLE=c-guarantees-8 CC=clang && make example EXAMPLE=c-guarantees-10 CC=clang && echo __FLOAT_CONTRACT_PASSED__');
   await frame.waitForFunction(()=>/(?:^|[\r\n])__FLOAT_CONTRACT_PASSED__\r?(?:\n|$)/.test(foundryLinux.getTranscript()),null,{timeout:180000});
   await send('cd /root/work/c-foundry && make debug-gdb LAB=basics GDB_STATIC=1');
   await frame.waitForFunction(()=>{
    const terminal=foundryLinux.getTranscript().replace(/\x1b\[[0-?]*[ -/]*[@-~]/g,'');
    return /Breakpoint 1,\s+sum_values/.test(terminal)&&terminal.endsWith('(gdb) ');
   },null,{timeout:120000});
   const debuggerInput=frame.locator('.xterm-helper-textarea');
   for(const command of ['print *values@count','backtrace','frame 1','frame 0','delete breakpoints',
    'tbreak native/debugging/basics/main.c:10','run','print i','print total','print values[i]']){
    const prompts=(await output()).match(/\(gdb\) /g).length;
    await debuggerInput.focus();
    await debuggerInput.pressSequentially(command,{delay:25});
    await debuggerInput.press('Enter');
    await frame.waitForFunction(count=>(foundryLinux.getTranscript().match(/\(gdb\) /g)||[]).length>count,prompts,{timeout:90000});
   }
   const debuggerOutput=(await output()).replace(/\x1b\[[0-?]*[ -/]*[@-~]/g,'');
   assert.match(debuggerOutput,/\$\d+ = \{4, 8, 12\}/);
   assert.match(debuggerOutput,/Temporary breakpoint \d+,\s+sum_values/);
   assert.match(debuggerOutput,/print i[\r\n]+\$\d+ = 1/);
   assert.match(debuggerOutput,/print total[\r\n]+\$\d+ = 0/);
   assert.match(debuggerOutput,/print values\[i\][\r\n]+\$\d+ = 8/);
   await debuggerInput.pressSequentially('quit',{delay:25});
   await debuggerInput.press('Enter');
   await frame.waitForFunction(()=>/foundry:[^\r\n]*#\s*$/.test(foundryLinux.getTranscript().replace(/\x1b\[[0-?]*[ -/]*[@-~]/g,'')),null,{timeout:90000});
   console.log('PASS real guest GDB breakpoints, caller frame and first loop contribution');
   await send('man 3 printf | grep -q "RETURN VALUE" && man 3 fgets | grep -q "RETURN VALUE" && man -k printf && echo __MAN_CONTRACT_CHECK_PASSED__');
   await frame.waitForFunction(()=>foundryLinux.getTranscript().includes('printf.3 -')&&/(?:^|[\r\n])__MAN_CONTRACT_CHECK_PASSED__\r?(?:\n|$)/.test(foundryLinux.getTranscript()),null,{timeout:90000});
   console.log('PASS real guest manual contracts and keyword lookup');
   await send('man 3 printf');await frame.waitForFunction(()=>/printf\(3\)[^\r\n]*Library Functions Manual/.test(foundryLinux.getTranscript()),null,{timeout:90000}).catch(async error=>{console.error((await output()).slice(-6000));throw error;});
   await frame.waitForFunction(()=>!document.querySelector('#manual-search-form button').disabled);await frame.locator('.xterm-helper-textarea').focus();await frame.locator('.xterm-helper-textarea').pressSequentially('/RETURN VALUE',{delay:25});await frame.locator('.xterm-helper-textarea').press('Enter');await frame.waitForFunction(()=>foundryLinux.getTranscript().includes('Upon successful return'),null,{timeout:90000}).catch(async error=>{console.error((await output()).slice(-6000));throw error;});await frame.locator('.xterm-helper-textarea').press('q');await frame.waitForFunction(()=>!foundryLinux.getTerminalSize().pager);
   await send('echo __MAN_PAGER_RETURNED_TO_SHELL__');await frame.waitForFunction(()=>/(?:^|[\r\n])__MAN_PAGER_RETURNED_TO_SHELL__\r?(?:\n|$)/.test(foundryLinux.getTranscript()),null,{timeout:90000}).catch(async error=>{console.error((await output()).slice(-6000));throw error;});
   console.log('PASS bundled printf/fgets manual contracts, keyword search and interactive pager search/quit in real Browser Linux');
   });
  }
  await journey.run('archive',async()=>{
  const downloaded=page.waitForEvent('download',{timeout:90000});
  await page.locator(kind==='go'?'#copy-save':'[data-linux-copy="linux-save"]').click();
  const archive=await downloaded;const backup=path.resolve('test-results/'+kind+'-work.tar.gz');await fs.mkdir(path.dirname(backup),{recursive:true});await archive.saveAs(backup);assert((await fs.stat(backup)).size>100);
  if(kind==='go'){
   await page.locator('#linux-stop').click();await page.locator('#confirm-stop').click();await page.locator('#linux-start').click();
  }else{
   page.once('dialog',d=>d.accept());await page.locator('#linux-stop').click();
   await page.locator('#app-status-open').click();await page.locator('#download-update').waitFor();await page.locator('#download-update').click();
   try{await page.waitForFunction(()=>document.querySelector('#version-status').textContent.includes('Downloaded and ready')||!document.querySelector('#restart-update').hidden||!!document.querySelector('#app-status-error').textContent.trim(),null,{timeout:360000});}catch(error){console.error('Offline save state:',await page.locator('#app-status-dialog').innerText());await page.screenshot({path:'test-results/c-offline-save-failure.png',fullPage:true});throw error;}
   assert.equal(await page.locator('#app-status-error').textContent(),'','Offline save must finish without an error');
   if(await page.locator('#restart-update').isVisible()){await page.locator('#restart-update').click();await page.waitForLoadState('domcontentloaded');}else await page.locator('#app-status-close').click();
   const connected = await probeConnectivity(page, 'Before offline transition');
   assert.equal(connected.status, 200);
   assert.equal(connected.body, connected.probe);
   assert.throws(() => assertOffline(connected), {message: /^Uncached network probe must fail during offline recovery/});
   await context.setOffline(true);
   await probeConnectivity(page, 'Browser offline emulation before origin disconnect');
   // Keep the listener as an oracle while dropping every connection to the
   // origin. This also covers requests made by service workers and new frames.
   offline.active = true;
   server.closeAllConnections();
   await page.reload({waitUntil:'domcontentloaded'});
   assertOffline(await probeConnectivity(page, 'After offline reload'));
   await page.goto(base+'#/chapter/coordination/1');await page.locator('.topic-content').waitFor();await page.goto(base+'#/linux');
   await page.locator('#linux-start').click();
  }
  fresh=await page.locator(kind==='go'?'#terminal iframe':'#linux-terminal iframe').elementHandle().then(e=>e.contentFrame());
  await fresh.waitForFunction(()=>document.querySelector('#status').textContent==='Linux is ready.',null,{timeout:300000});
  if (kind === 'c') assertOffline(await probeConnectivity(fresh, 'Fresh guest ready'));
  const uploadName=kind==='go'?'go-foundry-work.tar.gz':'c-foundry-work.tar.gz';
  const bytes=await fs.readFile(backup);
  async function uploadFile(name,buffer,expected){
   if(kind==='c')await fresh.evaluate(()=>{
    window.__uploadStates=[];
    window.__uploadObserver=new MutationObserver(records=>{for(const record of records)for(const node of record.addedNodes)window.__uploadStates.push(node.textContent);});
    window.__uploadObserver.observe(document.querySelector('#status'),{childList:true});
   });
   await fresh.locator('#upload').setInputFiles({name,mimeType:'application/gzip',buffer});
   await fresh.waitForFunction(expected=>{
    const input=document.querySelector('#upload');
    return !input.disabled&&input.files.length===0&&document.querySelector('#status').textContent===expected;
   },expected,{timeout:90000});
   if(kind==='c'){
    const states=await fresh.evaluate(()=>{window.__uploadObserver.disconnect();return window.__uploadStates;});
    assert.ok(states.includes('Uploading files to Linux…'),'each upload must show a fresh in-progress status');
    assert.ok(states.includes(expected),'each upload must publish a fresh completion/error status');
   }
  }
  if(kind==='c'){
   await page.locator('.linux-backup details > summary').click();
   // The actual UI upload rejects an oversized file before copying it to the guest.
   await uploadFile('oversized-work.tar.gz',Buffer.alloc(32*1024*1024+1),'Choose a file no larger than 32 MB.');
   // Browser-renamed downloads upload successfully but cannot satisfy the fixed restore path.
   await uploadFile('c-foundry-work (1).tar.gz',bytes,'File uploaded to /root.');
   page.once('dialog',d=>d.accept());await page.locator('[data-linux-copy="linux-restore"]').click();
   await fresh.waitForFunction(()=>/No such file or directory|Cannot open.*c-foundry-work/.test(foundryLinux.getTranscript()),null,{timeout:90000});
   await page.evaluate(()=>document.querySelector('#linux-terminal iframe').contentWindow.postMessage({channel:'foundry-linux',type:'command',command:"test -f '/root/c-foundry-work (1).tar.gz' && test ! -e /root/c-foundry-work.tar.gz && echo __RENAMED_ARCHIVE_NOT_RESTORABLE__"},location.origin));
   await fresh.waitForFunction(()=>/(?:^|[\r\n])__RENAMED_ARCHIVE_NOT_RESTORABLE__\r?(?:\n|$)/.test(foundryLinux.getTranscript()),null,{timeout:90000});
   console.log('PASS actual guest upload limit rejects >32 MiB; renamed archive uploads but fixed-name restore fails');
  }
  // Follow the documented recovery: upload the intended archive under the exact name.
  await uploadFile(uploadName,bytes,'File uploaded to /root.');
  if(kind==='c'){
   await page.evaluate(()=>document.querySelector('#linux-terminal iframe').contentWindow.postMessage({channel:'foundry-linux',type:'command',command:'test -s /root/c-foundry-work.tar.gz && echo __EXPECTED_ARCHIVE_PRESENT__'},location.origin));
   await fresh.waitForFunction(()=>/(?:^|[\r\n])__EXPECTED_ARCHIVE_PRESENT__\r?(?:\n|$)/.test(foundryLinux.getTranscript()),null,{timeout:90000});
  }
  page.once('dialog',d=>d.accept());await page.locator(kind==='go'?'#copy-restore':'[data-linux-copy="linux-restore"]').click();
  if(kind==='c')await page.locator('[data-linux-copy="linux-command"]').click();
  await fresh.waitForFunction(expected=>foundryLinux.getTranscript().includes(expected),kind==='go'?'7 | Ada | 42':marker,{timeout:180000}).catch(async error=>{console.error((await fresh.evaluate(()=>foundryLinux.getTranscript())).slice(-6000));throw error;});
  if(kind==='c'){
   assertOffline(await probeConnectivity(page, 'Before restored contracts'));
   const sendRestored = command => page.evaluate(command => {
    document.querySelector('#linux-terminal iframe').contentWindow.postMessage({
     channel: 'foundry-linux', type: 'command', command,
    }, location.origin);
   }, command);
   const restoredProfile=await startProjectProfile(sendRestored,fresh);
   let restoredCache;
   await verifyRestoredTinydb(sendRestored, fresh, restoredTinydb, undefined, async()=>{
    restoredCache=await startProjectObjectCache(sendRestored,fresh);
   });
   assert.match(restoredCache,/^foundry-restored-objects-[0-9a-f]{32}$/,'Fresh restored cache was not initialized');
   await collectProjectProfile(page,sendRestored,restoredProfile,restoredModules,'restored',undefined,{expectedScope:restoredCache});
   await sendRestored('unset FOUNDRY_RESTORED_OBJECT_DIR');
   assertOffline(await probeConnectivity(fresh, 'After restored contracts'));
   console.log(`PASS fresh offline guest restored the exported archive and passed all ${restoredModules.length} edited TinyDB module contracts and same-owner extension with no origin responses`);
  } else {
   console.log('PASS '+kind+' genuine archive export, fresh guest upload and restored work');
  }

  });
  journey.verify();
  assert.deepEqual(blocked,[],'No request may leave the project');assert.deepEqual(failed,[],'All required local assets must load');assert.deepEqual(errors,[]);
 }catch(error){
  failure = error;
  throw error;
 }finally{
  try {
   await fs.mkdir('test-results',{recursive:true});
   await fs.writeFile('test-results/'+kind+'-'+mode+'-journey.json',JSON.stringify(journey.report(failure),null,2));
   if (fresh || offline.checkpoints.length) {
    const output = fresh ? await fresh.evaluate(() => foundryLinux.getTranscript()).catch(error => {
     if (!failure) throw error;
     return 'Guest transcript unavailable: ' + error.message;
    }) : '';
    const evidence = {date: new Date().toISOString(), kind, blocked, failed, errors, offline, restoredTinydb, output};
    if (failure) {
     evidence.failure = failure.message;
     console.error(output.slice(-6000));
    }
    await fs.mkdir('test-results', {recursive: true});
    await fs.writeFile('test-results/'+kind+'-self-hosted.json', JSON.stringify(evidence, null, 2));
   }
  } catch (evidenceError) {
   if (!failure) throw evidenceError;
   console.error('Could not record the restored guest transcript:', evidenceError);
  } finally {
   await browser?.close();
   await new Promise(r => server.close(r));
  }
 }
})().catch(error=>{console.error(error);process.exitCode=1});
