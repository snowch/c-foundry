// Requires exact full actual guest. No stubs, substituted host output, or
// guest-project provenance assertion. Default is all43; explicit --package=N
// is a scoped group run, never equivalent to full qualification.
const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),{createHash,randomBytes}=require('node:crypto'),all=require('./native-advanced-cases.cjs');
const diagnostics=require('./native-guest-diagnostics.cjs'),manifest=require('../native/examples/tests.json');
const capacity=require('./native-build-capacity-receipt.cjs'),companion=require('./native-companion-receipt.cjs'),transcriptEvidence=require('./native-guest-transcript.cjs'),rawEvidence=require('./native-companion-guest-evidence.cjs');
const offline=process.argv.includes('--offline'),groupArg=process.argv.find(x=>x.startsWith('--package=')),group=groupArg?Number(groupArg.split('=')[1]):null;
assert.ok(group===null||[3,4,5,6,7].includes(group));const cases=all.filter(c=>group===null||c.pkg===group);
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 let page,phase='initial setup',events=[],recorded=false;const capacityExpected=[],requests=[];let firstReady=null,width=390;
 try{
  const context=await browser.newContext({viewport:{width:390,height:850},hasTouch:true,acceptDownloads:true});const origin=await rawEvidence.observeOrigin(server,context,url);page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));events=diagnostics.attach(page);
  const panel=page.locator('[data-native-pilot]'),editor=panel.locator('textarea'),run=panel.locator('[data-native-run="current"]'),startRun=panel.locator('[data-native-run="starter"]'),starter=panel.locator('[data-native-result="starter"]'),current=panel.locator('[data-native-result="current"]');
  const path=c=>'native/examples/'+c.id+'/'+c.file;
  const sha=text=>createHash('sha256').update(text).digest('hex');
  const noKeyboard=async()=>{assert.notEqual(await page.evaluate(()=>document.activeElement?.id),'native-pilot-source');assert.notEqual(await page.evaluate(()=>document.activeElement?.tagName),'IFRAME');};
  const apply=(text,variant)=>{for(const e of variant.edits){assert.equal(text.split(e.from).length,2);text=text.replace(e.from,e.to);}return text;};
  const verifyRun=async(card,button,c,v,source)=>{
   await button.tap();await noKeyboard();await expect(run).toBeEnabled({timeout:capacity.isCapacityRoute(c.id)?(v.name==='starter'?1230000:840000):480000});
   if(!v.build){
    await diagnostics.completedOutput(card,'Build failed');await expect(card).not.toContainText('Program exit');await expect(card).toContainText('source SHA-256 '+sha(source));return;
   }
   await diagnostics.completedOutput(card,'Program exit '+v.exit);
   assert.equal(await card.locator('pre').nth(0).textContent(),v.stdout||'(empty)',phase);
   assert.equal(await card.locator('pre').nth(1).textContent(),'(empty)',phase);
   await expect(card).toContainText('source SHA-256 '+sha(source));
   if(v.exit!==0)await expect(card).toContainText('nonzero program exit');
   else if(c.pkg>=6)await expect(card).toContainText('Raw reference-linked worked example');
   else if(c.pkg===4)await expect(card).toContainText('Raw actual native output');
   else if(v.summary)await expect(card).toContainText(v.summary);
   else if(['starter','edited'].includes(v.name))await expect(card).not.toContainText('No lesson-specific summary');
   assert.equal(new URL(page.url()).hash,'#/chapter/'+c.route);await expect(page.locator('#linux-terminal iframe')).toHaveCount(1);
   if(!recorded){firstReady=await diagnostics.readiness(page,phase);recorded=true;}
   if(capacity.isCapacityRoute(c.id)){
    const frame=await (await page.locator('#linux-terminal iframe').elementHandle()).contentFrame();
    const raw=await rawEvidence.captureRequest(frame,{c,variant:v.name,source,mode:v.name==='starter'?'starter':'current',width});
    const expected=raw.expected;requests.push(raw);
    await expect(card).toContainText('Run '+expected.id.slice(0,12)+' · main.c · source SHA-256 '+expected.sourceSha256);
    raw.card=await rawEvidence.observeCard(card);capacityExpected.push(expected);
   }
  };
  if(offline){
   phase='fresh full saved offline site';await page.goto(url+'#/chapter/'+cases[0].route);await expect(run).toBeEnabled({timeout:30000});
   await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
   await page.locator('#app-status-open').click();await page.locator('#download-update').click();await expect(page.locator('#version-status')).toContainText('Downloaded and ready',{timeout:480000});const saved=await page.locator('#version-status').textContent();await page.locator('#app-status-close').click();await origin.offline(page,saved);await expect(page.locator('#linux-terminal iframe')).toHaveCount(0);
  }
  // Keep each NE7 online route's responsive runs adjacent. Four cold
  // admissions in width-major order can otherwise legitimately expire before
  // that route's second edited run; the private 1800s entry TTL is unchanged.
  // All other package/offline and unscoped sequences retain their order.
  const widths=offline?[390]:[390,768];
  const journeys=group===7&&!offline
   ?cases.flatMap(c=>widths.map(width=>({c,width})))
   :widths.flatMap(width=>cases.map(c=>({c,width})));
  for(const journey of journeys){
    const c=journey.c;width=journey.width;
    await page.setViewportSize({width,height:850});
    phase=c.route+' width '+width+' starter';const original=fs.readFileSync(path(c),'utf8'),edited=apply(original,c.variants[1]);
    await page.goto(url+'#/chapter/'+c.route);await expect(run).toBeEnabled({timeout:30000});await expect(panel.locator('label[for="native-pilot-source"]')).toHaveText('Editable '+c.file);
    if(await editor.inputValue()!==original)await editor.fill(original);
    await verifyRun(starter,startRun,c,c.variants[0],original);
    phase=c.route+' width '+width+' edited';await editor.fill(edited);await verifyRun(current,run,c,c.variants[1],edited);
    await expect(starter).toContainText('Program exit 0');await noKeyboard();
    console.log('PASS actual v4 NE'+c.pkg+' '+c.route+' width '+width+'\n'+await starter.textContent()+'\n'+await current.textContent());
  }
  // Actual compiler failures and separately meaningful expected nonzero
  // variants; no arbitrary command, no fabricated result or retry.
  for(const id of ['portable-c-1','os-processes-2','multi-client-3','typed-transactions-1','service-frames-3']){
   const c=cases.find(x=>x.id===id);if(!c)continue;
   const v=c.variants.find(x=>!x.build)||c.variants.find(x=>x.build&&x.exit!==0);if(!v)continue;
   phase=c.route+' negative '+v.name;await page.goto(url+'#/chapter/'+c.route);await expect(run).toBeEnabled();
   const original=fs.readFileSync(path(c),'utf8'),bad=apply(original,v);await editor.fill(bad);await verifyRun(current,run,c,v,bad);
   const repaired=apply(original,c.variants[1]);await editor.fill(repaired);await verifyRun(current,run,c,c.variants[1],repaired);
  }
  phase='independent original mutable guest tree hashes after lesson runs';
  await page.locator('.native-example').getByRole('link',{name:'Open Browser Linux'}).click();
  const frame=await (await page.locator('#linux-terminal iframe').elementHandle()).contentFrame();
  const paths=new Set();
  for(const c of cases){paths.add(path(c));for(const p of manifest[c.id][0].sources)paths.add('native/examples/'+p);for(const name of fs.readdirSync('native/examples/'+c.id))if(/\.[ch]$/.test(name))paths.add('native/examples/'+c.id+'/'+name);}
  if(cases.some(c=>c.pkg>=6))for(const p of Object.keys(require('./native-ne6-cases.json').projectFiles))paths.add(p);
  const names=[...paths].sort(),mutableReceipts=[],mutableFrames=[];
  for(let offset=0;offset<names.length;offset+=24){
   const batch=names.slice(offset,offset+24),evidence=transcriptEvidence.checksumFrame(batch,offset);
   await frame.locator('#terminal-command').fill(evidence.command);
   await frame.locator('#send-command').tap();
   // Only the emitted whole end line can settle this batch, not serial input
   // echo. Strict parsing then requires every SHA row in this exact frame.
   await frame.waitForFunction(marker=>foundryLinux.getTranscript().replaceAll('\r\n','\n').includes('\n'+marker+'\n'),evidence.end,{timeout:90000});
   const transcript=await frame.evaluate(()=>foundryLinux.getTranscript());
   const rows=transcriptEvidence.verifyChecksums(transcript,evidence,batch.map(path=>({path,sha256:createHash('sha256').update(fs.readFileSync(path)).digest('hex')})));
   mutableReceipts.push({offset,begin:evidence.begin,end:evidence.end,rows});
   mutableFrames.push({offset,frame:transcriptEvidence.frameEvidence(transcript,evidence),rows});
  }
  const expectedMutable=rawEvidence.verifyMutableFrames(mutableFrames,cases);assert.deepEqual(expectedMutable,mutableReceipts.flatMap(x=>x.rows));
  if(cases.some(c=>capacity.isCapacityRoute(c.id))){
   phase='independent actual local-service companion and original execution receipts';
   assert.equal(capacityExpected.length,cases.filter(c=>capacity.isCapacityRoute(c.id)).length*2*(offline?1:2));
   const evidence=transcriptEvidence.makeFrame('NATIVE_CAPACITY_LOG','WORKER',rawEvidence.advancedWorkerBody);
   await frame.locator('#terminal-command').fill(evidence.command);
   await frame.locator('#send-command').tap();
   await frame.waitForFunction(marker=>foundryLinux.getTranscript().replaceAll('\r\n','\n').includes('\n'+marker+'\n'),evidence.end,{timeout:90000});
   const transcript=await frame.evaluate(()=>foundryLinux.getTranscript());
   const workerFrame=transcriptEvidence.frameEvidence(transcript,evidence),lines=transcriptEvidence.replayFrame(workerFrame,evidence);
   let measured;
   try{measured=companion.verifyCompanionReceipts(capacityExpected,lines);}
   catch(error){
    // Preserve the already captured, bounded exact worker frame before
    // outer diagnostics truncate the live terminal tail. Do not re-run or
    // accept a fallback, expired admission, or any other failed assertion.
    console.error('NATIVE_COMPANION_REJECTED_FRAME '+JSON.stringify({expected:capacityExpected,workerFrame}));
    throw error;
   }
   const toolchain=transcriptEvidence.makeFrame('NATIVE_COMPANION_TOOLCHAIN',randomBytes(8).toString('hex').toUpperCase(),rawEvidence.toolchainBody);
   await frame.locator('#terminal-command').fill(toolchain.command);await frame.locator('#send-command').tap();
   await frame.waitForFunction(marker=>foundryLinux.getTranscript().replaceAll('\r\n','\n').includes('\n'+marker+'\n'),toolchain.end,{timeout:90000});
   const toolchainFrame=transcriptEvidence.frameEvidence(await frame.evaluate(()=>foundryLinux.getTranscript()),toolchain);
   const raw={scope:'exact local-service guest companion acquisition and fresh selected/link/run',offline,group,records:measured,requests,firstReady,workerFrame,mutableFrames,toolchainFrame,origin:origin.evidence()};
   rawEvidence.verifyRawCompanionEvidence(raw,{suite:'advanced',offline,group});
   console.log('NATIVE_GUEST_BUILD_CAPACITY_RECEIPTS '+JSON.stringify(raw));
  }
  rawEvidence.verifyOrigin(origin.evidence(),offline);
  console.log('NATIVE_GUEST_MUTABLE_SOURCE_RECEIPTS '+JSON.stringify({scope:'original mutable guest source digests',offline,records:mutableReceipts,rawFrames:mutableFrames,origin:origin.evidence()}));
  assert.deepEqual(errors,[]);
  console.log('PASS actual v4 guest '+cases.length+' routes '+(offline?'fresh saved offline':'online')+'; original mutable files '+names.length+' preserved. Raw CP results are not checkpoint qualification.');
 }catch(error){if(page)try{await diagnostics.capture(page,phase,events);}catch(e){console.error('NATIVE_GUEST_FAILURE_DIAGNOSTIC_ERROR '+String(e.message).slice(0,300));}throw error;}
 finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
