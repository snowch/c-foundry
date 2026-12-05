/* Reproducible Phase 0 tests. GPU test rows run only on a real available adapter. */
import assert from 'node:assert/strict';
import {readFile, writeFile, mkdtemp, rm} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {start} from './server.mjs';
import {checkCount, checkShader, words} from './contract.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const starter = await readFile(join(here,'host.c'),'utf8');
const shader = await readFile(join(here,'kernel.wgsl'),'utf8');
const edited = starter.replace('UINT32_C(3)','UINT32_C(9)').replace('REFERENCE_OPERATION 0u','REFERENCE_OPERATION 1u');
const multiply = shader.replace('a[i] + b[i]','a[i] * b[i]');
assert.notEqual(starter, edited);
assert.notEqual(shader, multiply);
const counts = [0,3,9,32,257];
const expected = (count,edit = false) => Array.from({length:count},(_,i) =>
  i === 1 ? edit ? 4294967294 : 1 : edit ? 9 + 19*i + 2*i*i : 4 + 3*i);
const vector = values => values.join(', ') || '(empty)';

assert.equal(checkShader(multiply,shader),multiply);
assert.throws(()=>checkShader(shader.replace('@workgroup_size(8)','@workgroup_size(256)'),shader),/only/);
assert.throws(()=>checkShader(shader.replace('a[i] + b[i]','a[i]; loop {}'),shader),/only/);
for (const value of [-1,258,1.5,NaN]) assert.throws(()=>checkCount(value),/Integer count/);
const memory = new WebAssembly.Memory({initial:1});
assert.equal(words(memory,65532,1).length,1);
for (const [pointer,count] of [[1,1],[-4,1],[65532,2]]) assert.throws(()=>words(memory,pointer,count),/pointer/);

const temp = await mkdtemp(join(tmpdir(),'c-foundry-phase0-'));
try {
  for (const [edit,host] of [[false,starter],[true,edited]]) {
    await writeFile(join(temp,'host.c'),host);
    const binary = join(temp,'check');
    const compiler = process.env.CC || 'cc';
    const build = spawnSync(compiler,['-std=c17','-O2','-Wall','-Wextra','-Werror','-pedantic',
      '-DCASE_EDITED=' + Number(edit),join(temp,'host.c'),join(here,'reference.c'),join(here,'check-native.c'),'-o',binary],
      {encoding:'utf8'});
    assert.equal(build.status,0,build.stdout + build.stderr);
    const run = spawnSync(binary,[],{encoding:'utf8'});
    assert.equal(run.status,0,run.stdout + run.stderr);
    process.stdout.write(run.stdout);
  }
} finally {await rm(temp,{recursive:true,force:true});}

const {server,url,entries,version} = await start();
const path = process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : chromium.executablePath());
const browser = await chromium.launch({headless:true,executablePath:path}); // no GPU-enabling/unsafe flags
const context = await browser.newContext({viewport:{width:390,height:844}});
const page = await context.newPage();
const errors = [], requests = [];
context.on('request',r=>requests.push(r.url()));
page.on('pageerror',error=>errors.push(error.message));
const read = id => page.locator(id).textContent();
const waitReady = async (p = page) => p.waitForFunction(()=>!document.querySelector('#reference-run').disabled,null,{timeout:130000});
const clickRun = async (kind,p = page) => {await p.locator(kind).click(); await waitReady(p);};
try {
  await page.goto(url);
  await waitReady();
  assert.equal(requests.filter(url=>url.endsWith('.gz')).length,0,'Compiler must remain lazy until explicit action.');
  assert.ok(await page.evaluate(()=>isSecureContext));
  console.log('Browser:',await page.evaluate(()=>navigator.userAgent));
  console.log('Prototype files:',entries.length,entries.reduce((n,e)=>n+e.size,0),'bytes; manifest',version);

  for (const [edit,host] of [[false,starter],[true,edited]]) {
    await page.locator('#host').fill(host);
    await page.locator('#shader').fill(edit ? multiply : shader);
    for (const count of counts) {
      await page.locator('#count').fill(String(count));
      await clickRun('#reference-run');
      assert.match(await read('#status'),/No GPU work requested/);
      assert.equal(await read('#result'),`C reference = ${vector(expected(count,edit))}\nGPU output: not requested.`);
      assert.match(await read('#compiler-diagnostics'),/clang version 8\.0\.1/);
      assert.match(await read('#compiler-diagnostics'),/LLD 8\.0\.1/);
      assert.match(await read('#compiler-diagnostics'),/--no-entry/);
    }
  }
  console.log('PASS actual local C compilation and reference for starter and literal C edit, counts',counts.join(','));

  // Direct protocol exercise: explicit synthetic readback, not GPU output/evidence.
  const abi = await page.evaluate(async ({host,wanted})=>{
    const ref = await (await fetch('reference.c')).text(), worker = new Worker('compiler-worker.js');
    const receive = data => new Promise((resolve,reject)=>{
      worker.onmessage=e=>resolve(e.data); worker.onerror=e=>reject(Error(e.message)); worker.postMessage(data);
    });
    try {
      const plan = await receive({type:'build',host,reference:ref,count:wanted.length});
      const values = new Uint32Array(wanted);
      values[4] ^= 1;
      const check = await receive({type:'readback',values});
      return {imports:plan.imports,exports:plan.exports,expected:[...plan.expected],check};
    } finally {worker.terminate();}
  },{host:edited,wanted:expected(9,true)});
  assert.deepEqual(abi.imports,[{module:'env',name:'gpu_submit',kind:'function'}]);
  assert.deepEqual(abi.expected,expected(9,true));
  assert.deepEqual(abi.check,{type:'checked',mismatch:5});
  console.log('PASS actual Wasm C ABI and synthetic interior-readback corruption control (not GPU evidence).');

  const saved = await read('#result');
  await page.locator('#host').fill(edited.replace('active_count = count;','active_count = ;'));
  await clickRun('#reference-run');
  assert.match(await read('#status'),/Attempt failed/);
  assert.match(await read('#compiler-diagnostics'),/error:/);
  assert.equal(await read('#result'),saved);
  await page.locator('#host').fill(edited + '\nvoid reference(const uint32_t *a, const uint32_t *b, uint32_t *r, uint32_t n, uint32_t op) {(void)a;(void)b;(void)r;(void)n;(void)op;}');
  await clickRun('#reference-run');
  assert.match(await read('#status'),/Attempt failed/);
  assert.match(await read('#compiler-diagnostics'),/duplicate symbol/);
  assert.equal(await read('#result'),saved);
  await page.locator('#host').fill(edited);
  await page.locator('#count').fill('9');
  await page.locator('#reference-run').click();
  await page.locator('#stop').click();
  await waitReady();
  assert.match(await read('#status'),/Stopped/);
  assert.equal(await read('#result'),saved);
  await clickRun('#reference-run');
  assert.equal(await read('#result'),`C reference = ${vector(expected(9,true))}\nGPU output: not requested.`);
  console.log('PASS actual compiler diagnostics, Stop during compilation, previous-result retention and fresh run.');

  // Real feature detection. No substituted GPU object or CPU fallback.
  await page.locator('#count').fill('0');
  await clickRun('#gpu-run');
  assert.match(await read('#result-title'),/Host only — empty; no GPU work/);
  assert.match(await read('#result'),/Host output = \(empty\)/);
  await page.locator('#count').fill('9');
  await clickRun('#gpu-run');
  const actualStatus = await read('#status');
  const gpuAvailable = actualStatus === 'All values match C reference.';
  const adapter = await read('#capabilities');
  console.log('WebGPU attempt:',actualStatus,adapter);
  const fallbackProbe = await page.evaluate(async()=>{
    if (!navigator.gpu) return {available:false};
    try {
      const adapter=await navigator.gpu.requestAdapter({forceFallbackAdapter:true});
      return {available:!!adapter,isFallbackAdapter:adapter?.info?.isFallbackAdapter ?? adapter?.isFallbackAdapter ?? null};
    } catch (error) {return {available:false,error:error.message};}
  });
  console.log('Explicit fallback adapter query (diagnostic only, never selected for computation):',fallbackProbe);
  if (gpuAvailable) {
    assert.match(await read('#result'),new RegExp('GPU output = ' + vector(expected(9,true)).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
    for (const [edit,host] of [[false,starter],[true,edited]]) {
      await page.locator('#host').fill(host);
      await page.locator('#shader').fill(edit ? multiply : shader);
      for (const count of counts.filter(n=>n>0)) {
        await page.locator('#count').fill(String(count));
        await clickRun('#gpu-run');
        assert.equal(await read('#status'),'All values match C reference.');
        assert.equal(await read('#result'),`GPU output = ${vector(expected(count,edit))}\nC reference = ${vector(expected(count,edit))}\nAll values match C reference.`);
      }
    }
    await page.locator('#count').fill('9');
    await page.locator('#shader').fill(shader); // edited reference still expects multiply
    await clickRun('#gpu-run');
    assert.match(await read('#status'),/First mismatch at index/);
    await page.locator('#shader').fill(shader.replace('a[i] + b[i]','a[i] +'));
    await clickRun('#gpu-run');
    assert.match(await read('#status'),/WGSL compilation failed/);
    assert.match(await read('#shader-diagnostics'),/error:/);
    // Deliberate destruction and Stop after real submission. These are lifecycle
    // controls, not a simulation of real driver failure or proof of GPU interruption.
    const lifecycle = await page.evaluate(async()=>{
      const {computeVector}=await import('./gpu.mjs');
      const starter=await(await fetch('kernel.wgsl')).text();
      const request={count:3,a:new Uint32Array([3,4,5]),b:new Uint32Array([1,3,5])};
      async function exercise(destroy) {
        const control=new AbortController();
        try {
          await computeVector(request,starter,starter,control.signal,()=>{},device=>{
            if (destroy) {device.destroy();return device.lost;}
            control.abort(Error('Requested Stop after submit.'));
          });
          return 'Unexpected completed result';
        } catch (error) {return error.message;}
      }
      const loss=await exercise(true),stop=await exercise(false);
      const good=await computeVector(request,starter,starter,new AbortController().signal);
      return {loss,stop,good:[...good.values]};
    });
    assert.match(lifecycle.loss,/Device lost.*destroyed/i);
    assert.match(lifecycle.stop,/Requested Stop after submit/);
    assert.deepEqual(lifecycle.good,[4,7,10]);
    console.log('PASS real WebGPU starter/multiply outputs, mismatch, actual shader diagnostics, deliberate device destruction, Stop and fresh-device recovery.',lifecycle);
  } else {
    assert.match(actualStatus,/^Unsupported:/,'Actual GPU errors are not treated as a skip.');
    assert.equal(await read('#shader-diagnostics'),'');
    assert.match(await read('#result-title'),/earlier attempt/);
    console.log('OPEN GPU output, shader diagnostics, adapter/device limits, post-submit Stop and loss/recovery: no supported adapter in this environment.');
  }

  // Actual insecure opaque origin: separate feature check, not a physical alternate browser.
  const opaque = await context.newPage();
    const insecure = await opaque.evaluate(()=>({url:location.href,origin:location.origin,secure:isSecureContext,gpu:!!navigator.gpu}));
  assert.equal(insecure.secure,false);
  console.log('Opaque-origin capability:',insecure);
  await opaque.close();

  // Responsive browser layout; not Android hardware or actual touch usability evidence.
  for (const width of [320,390,768,1440]) {
    await page.setViewportSize({width,height:844});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth > innerWidth),false);
    assert.ok(await page.locator('#gpu-run').evaluate(el=>el.getBoundingClientRect().height >= 44));
  }
  console.log('PASS responsive layout and minimum control height at 320/390/768/1440 CSS px.');

  await page.locator('#host').fill(edited);
  await page.locator('#shader').fill(multiply);
  await page.locator('#count').fill('9');
  await page.locator('#offline').click();
  await page.waitForFunction(()=>!document.querySelector('#offline').disabled,null,{timeout:130000});
  assert.match(await read('#offline-status'),/Saved and SHA-256 checked 17 exact files/);
  await context.setOffline(true);
  const fresh = await context.newPage();
  fresh.on('pageerror',error=>errors.push(error.message));
  await fresh.goto(url);
  await waitReady(fresh);
  assert.equal(await fresh.locator('#host').inputValue(),edited);
  assert.equal(await fresh.locator('#shader').inputValue(),multiply);
  await clickRun('#reference-run',fresh);
  assert.equal(await fresh.locator('#result').textContent(),`C reference = ${vector(expected(9,true))}\nGPU output: not requested.`);
  if (gpuAvailable) {
    await clickRun('#gpu-run',fresh);
    assert.equal(await fresh.locator('#status').textContent(),'All values match C reference.');
    console.log('PASS fresh offline tab actual edited C + WGSL WebGPU execution.');
  } else console.log('PASS fresh offline tab actual edited C reference; GPU offline execution OPEN.');
  assert.ok(requests.every(request=>request.startsWith(url)||request.startsWith('data:')),'Unexpected external request.');
  assert.deepEqual(errors,[]);
  if (process.argv.includes('--require-gpu')) assert.ok(gpuAvailable,'Physical/software WebGPU adapter required for this run.');
} finally {
  await browser.close();
  await new Promise(resolve=>server.close(resolve));
}
