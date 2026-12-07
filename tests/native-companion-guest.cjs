// Actual Browser Linux default runner qualification; no host or trial helper
// injection. Run separately for each exact route online and fresh saved offline.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createHash,randomBytes}=require('node:crypto'),{chromium}=require('playwright');
const {expect}=require('playwright/test'),{start}=require('./server.cjs');
const capacity=require('./native-build-capacity-receipt.cjs'),companion=require('./native-companion-receipt.cjs'),frames=require('./native-guest-transcript.cjs');
const route=process.argv.find(a=>a.startsWith('--route='))?.slice(8),offline=process.argv.includes('--offline'),expiry=process.argv.includes('--expiry');
assert.ok(capacity.isCapacityRoute(route),'Specify exact --route=local-db-service-1..4');
const c=require('./native-ne7-cases.json').cases.find(x=>x.id===route),manifest=require('../native/examples/tests.json')[route][0],sourcePath='native/examples/'+route+'/main.c';
const original=fs.readFileSync(sourcePath,'utf8'),sha=x=>createHash('sha256').update(x).digest('hex');
let edited=original;for(const e of c.variants[1].edits){assert.equal(edited.split(e.from).length,2);edited=edited.replace(e.from,e.to);}
const bad=edited+'\n#error intentional_companion_guest_selected_failure\n',loop='int main(void) { for (;;) {} }\n';
(async()=>{
 const {server,url}=await start({root:path.resolve('.build/site')});let browser,context,page,frame,phase='initial';const expected=[],errors=[];
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
  context=await browser.newContext({viewport:{width:390,height:850}});
  await context.route('**/*',q=>q.request().url().startsWith(url)?q.continue():q.abort());
  page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));
  const lesson=url+'#/chapter/local-db-service/'+route.at(-1);
  await page.goto(lesson);
  if(offline){
   phase='fresh full saved offline';await page.evaluate(()=>navigator.serviceWorker.ready);
   await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
   await page.locator('#app-status-open').click();await page.locator('#download-update').click();
   await expect(page.locator('#version-status')).toContainText('Downloaded and ready',{timeout:480000});await page.locator('#app-status-close').click();
   await context.setOffline(true);await page.reload();await expect(page.locator('#linux-terminal iframe')).toHaveCount(0);
  }
  const panel=page.locator('[data-native-pilot="'+route+'"]'),editor=panel.locator('textarea'),run=panel.locator('[data-native-run="current"]'),starter=panel.locator('[data-native-run="starter"]'),cancel=panel.locator('[data-native-cancel]'),status=panel.locator('[data-native-status]');
  const cards={starter:panel.locator('[data-native-result="starter"]'),current:panel.locator('[data-native-result="current"]')};
  await expect(run).toBeEnabled({timeout:30000});await expect(cancel).toBeHidden();
  const currentFrame=async()=>await (await page.locator('#linux-terminal iframe').elementHandle()).contentFrame();
  async function ownership(mode,source,variant,strategy,expectedStatus='ran'){
   frame=await currentFrame();const owned=await frame.evaluate(()=>foundryLinux.getNativeDiagnostics().requests.at(-1));
   // Bind the real receipt to the actual selected source and literal mode.
   const want=capacity.expectation(owned,{...c,file:'main.c'},{name:mode==='starter'?'starter':'edited'},source,manifest);
   want.strategy=strategy;want.expectedStatus=expectedStatus;return want;
  }
  async function invoke(mode,source,variant,strategy,expectedStatus='ran'){
   phase=route+' '+mode+' '+strategy+' '+expectedStatus;
   if(mode==='current')await editor.fill(source);
   await (mode==='starter'?starter:run).click();await expect(cancel).toBeVisible({timeout:30000});
   await expect(run).toBeEnabled({timeout:mode==='starter'?1230000:840000});
   await expect(cancel).toBeHidden();
   const card=cards[mode];const want=await ownership(mode,source,variant,strategy,expectedStatus);
   await expect(card).toContainText('source SHA-256 '+sha(source));
   if(expectedStatus==='ran'){
    await expect(card).toContainText('Program exit 0');
    assert.equal(await card.locator('pre').nth(0).textContent(),variant.stdout||'(empty)');
    assert.equal(await card.locator('pre').nth(1).textContent(),'(empty)');
    await expect(card).toContainText('Raw reference-linked worked example');
   }else{
    await expect(card).toContainText('Build failed');await expect(card).toContainText('intentional_companion_guest_selected_failure');await expect(card).not.toContainText('Program exit');
   }
   assert.equal(new URL(page.url()).hash,'#/chapter/local-db-service/'+route.at(-1));
   assert.notEqual(await page.evaluate(()=>document.activeElement?.tagName),'IFRAME');
   expected.push(want);console.log('PASS actual default '+phase+'\n'+await card.textContent());
   return want;
  }
  // No starter prerequisite: first arbitrary edited current source must
  // actually execute one full original GCC command, not seed a cache.
  await invoke('current',edited,c.variants[1],'original');
  const iframe=await page.locator('#linux-terminal iframe').elementHandle();
  await invoke('starter',original,c.variants[0],'cold');assert.equal(await editor.inputValue(),edited);
  await invoke('current',edited,c.variants[1],'warm');
  await invoke('starter',original,c.variants[0],'warm');assert.equal(await editor.inputValue(),edited);
  await invoke('current',bad,c.variants[1],'warm','build-failed');
  await invoke('current',edited,c.variants[1],'warm');
  async function terminalFrame(prefix,body,timeout=90000){
   frame=await currentFrame();const token=randomBytes(8).toString('hex').toUpperCase(),f=frames.makeFrame(prefix,token,body);
   await frame.locator('#terminal-command').fill(f.command);await frame.locator('#send-command').click();
   await frame.waitForFunction(marker=>foundryLinux.getTranscript().replaceAll('\r\n','\n').includes('\n'+marker+'\n'),f.end,{timeout});
   return frames.frameLines(await frame.evaluate(()=>foundryLinux.getTranscript()),f);
  }
  let cancelId=null,cancelWant=null;
  if(expiry){
   phase='actual guest entry expiry';await terminalFrame('NATIVE_COMPANION_EXPIRY','sleep 1801',2000000);
   await invoke('current',edited,c.variants[1],'original');
  }else{
   phase='actual private program cancellation without stopping guest';await editor.fill(loop);await run.click();
   await expect(status).toContainText('Running the native program',{timeout:540000});await expect(cancel).toBeEnabled();
   await cancel.click();await expect(run).toBeEnabled({timeout:45000});await expect(cancel).toBeHidden();
   cancelWant=await ownership('current',loop,c.variants[1],'warm','cancelled');cancelId=cancelWant.id;
   await expect(cards.current).toContainText('Cancelled');await expect(cards.current).not.toContainText('Program exit');
   assert.equal(await editor.inputValue(),loop);assert.ok(await iframe.evaluate(node=>node.isConnected),'Cancel must retain same live guest');
   await invoke('current',edited,c.variants[1],'original');
  }
  phase='actual original mutable guest source inventory';const names=new Set([sourcePath,...manifest.sources.map(x=>'native/examples/'+x)]);
  for(const p of Object.keys(require('./native-ne6-cases.json').projectFiles))names.add(p);
  for(const name of fs.readdirSync('native/examples/'+route))if(/\.[ch]$/.test(name))names.add('native/examples/'+route+'/'+name);
  const list=[...names].sort(),mutable=[];
  for(let offset=0;offset<list.length;offset+=24){
   const batch=list.slice(offset,offset+24),f=frames.checksumFrame(batch,offset);frame=await currentFrame();
   await frame.locator('#terminal-command').fill(f.command);await frame.locator('#send-command').click();
   await frame.waitForFunction(marker=>foundryLinux.getTranscript().replaceAll('\r\n','\n').includes('\n'+marker+'\n'),f.end,{timeout:90000});
   mutable.push(...frames.verifyChecksums(await frame.evaluate(()=>foundryLinux.getTranscript()),f,batch.map(path=>({path,sha256:sha(fs.readFileSync(path))}))));
  }
  phase='actual companion worker receipts';
  const lines=await terminalFrame('NATIVE_COMPANION_RAW',"grep -E '^Native (worked-example build capacity |companion (execution |ownership |unavailable |stopped ))' /tmp/native-example-worker.log");
  const stopped=lines.filter(x=>x.startsWith('Native companion stopped '));
  if(cancelId){
   assert.equal(stopped.length,1);const r=JSON.parse(stopped[0].slice('Native companion stopped '.length));
   assert.equal(r.id,cancelId);assert.equal(r.example,route);assert.equal(r.mode,'current');assert.equal(r.strategy,'warm');
   assert.equal(r.stage,'fresh-program');assert.equal(r.meaningful,true);assert.equal(r.status,'cancelled');assert.equal(r.admissionRevoked,true);
   assert.deepEqual(r.capture,{exit:null,timedOut:false,cancelled:true,stdoutTruncated:false,stderrTruncated:false});
   assert.ok(BigInt(cancelWant.ackBefore)<=BigInt(r.startedNs)&&BigInt(r.startedNs)<BigInt(r.finishedNs));
   assert.ok(!lines.some(x=>x.includes(cancelId)&&!x.startsWith('Native companion stopped ')),'Cancel must not launch original fallback or admit a result');
  }else assert.deepEqual(stopped,[]);
  const receipt=companion.verifyCompanionReceipts(expected,lines.filter(x=>!x.startsWith('Native companion stopped ')));
  assert.equal(receipt.companion.length,5);assert.equal(receipt.original.length,2);
  if(expiry){
   const cold=receipt.companion[0].receipt,after=receipt.original.at(-1).start;
   assert.ok(BigInt(after.started.monotonicNs)>=BigInt(cold.admittedNs)+1800n*1000000000n,'actual guest entry has not expired');
  }
  assert.deepEqual(errors,[]);
  console.log('NATIVE_COMPANION_DEFAULT_RECEIPTS '+JSON.stringify({route,offline,expiry,receipt,stopped,mutable,actualScope:'default Browser Linux learner runtime'}));
  console.log('PASS actual scoped default Browser Linux companion guest',route,offline?'fresh saved offline':'online',expiry?'real entry expiry':'cancel and retained guest');
 }catch(e){
  console.error('Actual native companion phase',phase);if(frame)try{console.error(JSON.stringify(await frame.evaluate(()=>({diagnostics:foundryLinux.getNativeDiagnostics(),transcript:foundryLinux.getTranscript().slice(-12000)}))));}catch{}
  throw e;
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
