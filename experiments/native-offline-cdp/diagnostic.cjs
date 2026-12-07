// Exploratory actual Chromium diagnostic, not course/native guest acceptance.
// Every scenario uses a fresh context/saved cache and a physically non-serving
// origin. Browser network signals are read, never patched through JavaScript.
'use strict';
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),{createRequire}=require('node:module'),{createHash,randomBytes}=require('node:crypto');
const [source,out]=process.argv.slice(2);assert.ok(source&&out);
const requireSource=createRequire(path.join(source,'package.json')),{chromium}=requireSource('playwright'),playwright=requireSource('playwright/package.json');
const ns=()=>process.hrtime.bigint().toString(),sha=b=>createHash('sha256').update(b).digest('hex');
const app=`<!doctype html><meta charset="utf-8"><body>tiny diagnostic saved page<script>
window.networkEvents=[];for(const type of ['online','offline'])addEventListener(type,()=>networkEvents.push({type,online:navigator.onLine,at:performance.now()}));
(async()=>{const existing=await navigator.serviceWorker.getRegistration('/c-foundry/');
if(!existing&&navigator.onLine)await navigator.serviceWorker.register('/c-foundry/sw.js',{scope:'/c-foundry/',updateViaCache:'none'});
await navigator.serviceWorker.ready;document.body.dataset.ready='yes';})().catch(e=>document.body.dataset.error=String(e));
</script>`;
const payload='exact tiny cached payload';
const worker=`self.addEventListener('install',e=>e.waitUntil(caches.open('tiny-exact').then(c=>c.addAll(['/c-foundry/index.html','/c-foundry/payload.txt']))));self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));self.addEventListener('fetch',e=>e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request))));`;
function serverScope(){
 const online=[],denied=[];let deniedAt=null;
 const server=http.createServer((req,res)=>{
  online.push({method:req.method,url:req.url,atNs:ns()});
  const content=req.url==='/c-foundry/sw.js'?worker:req.url==='/c-foundry/index.html'?app:req.url==='/c-foundry/payload.txt'?payload:null;
  if(content===null){res.writeHead(404).end();return;}
  res.writeHead(200,{'Content-Type':req.url.endsWith('.js')?'text/javascript':req.url.endsWith('.html')?'text/html':'text/plain','Cache-Control':'no-store'});res.end(content);
 });
 return {server,online,denied,deny(){
  assert.equal(server.listeners('request').length,1);const serving=server.listeners('request')[0];server.removeListener('request',serving);
  const listener=(req,res)=>{const socket=res.socket,row={method:req.method,url:req.url,atNs:ns(),serviceWorker:req.headers['service-worker']||null,fetchDest:req.headers['sec-fetch-dest']||null,fetchMode:req.headers['sec-fetch-mode']||null,fetchSite:req.headers['sec-fetch-site']||null,ua:req.headers['user-agent']||null,probe:req.headers['x-foundry-offline-proof']||null,headersSent:res.headersSent,bytesBefore:socket?.bytesWritten,bytesAfter:null,destroyed:false};res.destroy();row.bytesAfter=socket?.bytesWritten;row.destroyed=res.destroyed;denied.push(row);};
  server.on('request',listener);assert.deepEqual(server.listeners('request'),[listener]);server.closeAllConnections();server.closeIdleConnections();deniedAt=ns();return deniedAt;
 }};
}
async function observation(page){return {atNs:ns(),...await page.evaluate(()=>({online:navigator.onLine,controller:!!navigator.serviceWorker.controller,iframes:document.querySelectorAll('iframe').length,url:location.href,ua:navigator.userAgent,events:window.networkEvents||[],ready:document.body?.dataset.ready||null,error:document.body?.dataset.error||null}))};}
async function observeBounded(page,label){
 const start=ns(),samples=[];let state;
 // Observe actual propagation, not a second offline command. Bounded 30s.
 for(let i=0;i<300;i++){state=await observation(page);if(i===0||i%10===0||state.online===false)samples.push(state);if(state.online===false&&state.controller&&state.iframes===0)break;await new Promise(r=>setTimeout(r,100));if(BigInt(ns())-BigInt(start)>=30000000000n)break;}
 return {label,start,finished:ns(),state,samples,qualified:state.online===false&&state.controller&&state.iframes===0};
}
function denialProof(url,nonce){return new Promise((resolve,reject)=>{const req=http.get(new URL('/c-foundry/__offline-origin-proof-'+nonce,url),{headers:{'X-Foundry-Offline-Proof':nonce}},res=>{res.destroy();reject(new Error('origin served response while denied'));});req.on('error',e=>resolve(e.code));req.setTimeout(5000,()=>req.destroy(new Error('probe timed out')));});}
const network={offline:true,latency:0,downloadThroughput:-1,uploadThroughput:-1};
async function scenario(browser,mode,rep){
 const scope=serverScope(),server=scope.server;await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/c-foundry/';
 let context,page,cdp,stage='fresh context';const row={mode,rep,startedNs:ns(),before:null,after:null,targetBefore:null,targetAfter:null,contextOfflineCalls:0,cdpCommands:[],probe:null,reload:null,payloadBefore:null,payloadAfter:null,errors:[],onlineRequests:null,deniedRequests:null};
 try{
  context=await browser.newContext({viewport:{width:390,height:850}});assert.deepEqual(await context.storageState(),{cookies:[],origins:[]});assert.equal(context.serviceWorkers().length,0);assert.equal(context.pages().length,0);
  await context.route('**/*',q=>q.request().url().startsWith(url)?q.continue():q.abort());
  page=await context.newPage();await page.goto(url+'index.html');await page.waitForFunction(()=>document.body.dataset.ready==='yes'&&!!navigator.serviceWorker.controller,null,{timeout:15000});
  row.payloadBefore=await page.evaluate(async()=>await(await fetch('/c-foundry/payload.txt')).text());assert.equal(row.payloadBefore,payload);
  row.onlineState=await observation(page);assert.equal(row.onlineState.online,true);assert.ok(row.onlineState.controller);
  stage='physical denial';row.deniedAt=scope.deny();row.contextOfflineCalls++;await context.setOffline(true);row.contextConfirmedNs=ns();
  const nonce=randomBytes(16).toString('hex');row.probe={nonce,errorCode:await denialProof(url,nonce)};assert.equal(row.probe.errorCode,'ECONNRESET');
  if(mode!=='context-only'){cdp=await context.newCDPSession(page);await cdp.send('Network.enable');row.cdpCommands.push({method:'Network.enable',atNs:ns()});const info=(await cdp.send('Target.getTargetInfo')).targetInfo;row.targetBefore={id:info.targetId,type:info.type};assert.equal(info.type,'page');}
  const apply=async(label,method)=>{const command={label,method,parameters:network,startedNs:ns()};row.cdpCommands.push(command);try{command.result=await cdp.send(method,network);command.finishedNs=ns();}catch(e){command.error=String(e);command.finishedNs=ns();throw e;}};
  if(mode==='target-override-before')await apply('before reload','Network.overrideNetworkState');
  if(mode==='target-emulate-before')await apply('before reload','Network.emulateNetworkConditions');
  stage='before reload';row.before=await observeBounded(page,stage);
  stage='reload';row.reload={startedNs:ns()};await page.reload({timeout:30000});row.reload.finishedNs=ns();row.immediateAfter=await observation(page);if(cdp){const info=(await cdp.send('Target.getTargetInfo')).targetInfo;row.targetAfter={id:info.targetId,type:info.type};assert.deepEqual(row.targetAfter,row.targetBefore);}
  // Deterministic separate scenario, not retrying a failed state: one
  // documented target-specific network-state command on the reloaded page.
  if(mode==='target-override-after')await apply('after reload','Network.overrideNetworkState');
  stage='after reload';row.after=await observeBounded(page,stage);
  stage='saved payload';row.payloadAfter=await page.evaluate(async()=>await(await fetch('/c-foundry/payload.txt')).text());assert.equal(row.payloadAfter,payload);
 }catch(e){row.errors.push({stage,error:String(e)});if(page)try{row.failureState=await observation(page);}catch{}}
 finally{
  row.finishedNs=ns();row.onlineRequests=scope.online;row.deniedRequests=scope.denied;
  if(cdp)await cdp.detach().catch(()=>{});if(context)await context.close();server.closeAllConnections();await new Promise(r=>server.close(r));
 }
 row.physicalDenialProven=row.probe?.errorCode==='ECONNRESET'&&row.deniedRequests.some(r=>r.probe===row.probe.nonce&&r.url.endsWith(row.probe.nonce)&&r.headersSent===false&&r.bytesBefore===0&&r.bytesAfter===0&&r.destroyed===true);
 row.allDeniedZeroBytes=row.deniedRequests.every(r=>r.headersSent===false&&r.bytesBefore===0&&r.bytesAfter===0&&r.destroyed===true);
 return row;
}
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 const evidence={scope:'actual tiny Chromium network-state diagnostic only; not native course/guest acceptance',source:'d308e30f7bfa2714afe974a10b1c6eb34b0aa128',sourceTree:'2fe8902ce0b881b99b8227a881e336fbe1ef4f5b',packageLockSha256:sha(fs.readFileSync(path.join(source,'package-lock.json'))),packageVersion:playwright.version,node:process.version,browserVersion:await browser.version(),defaultExecutable:chromium.executablePath(),explicitExecutable:process.env.CHROMIUM_PATH||null,runnerImage:{os:process.env.RUNNER_OS||null,image:process.env.ImageOS||null,version:process.env.ImageVersion||null},run:{id:process.env.GITHUB_RUN_ID||null,attempt:process.env.GITHUB_RUN_ATTEMPT||null,launcher:process.env.GITHUB_SHA||null},scenarios:[]};
 try{
  for(const mode of ['context-only','target-override-before','target-emulate-before','target-override-after'])for(let rep=1;rep<=3;rep++){
   const row=await scenario(browser,mode,rep);evidence.scenarios.push(row);
   fs.writeFileSync(path.join(out,'actual-browser-diagnostic.json'),JSON.stringify(evidence,null,2)+'\n');
   console.log(JSON.stringify({mode,rep,before:row.before?.qualified??null,immediateAfter:row.immediateAfter?.online??null,after:row.after?.qualified??null,physical:row.physicalDenialProven,zero:row.allDeniedZeroBytes,errors:row.errors}));
  }
 }finally{await browser.close();}
 assert.equal(evidence.scenarios.length,12);assert.ok(evidence.scenarios.every(x=>x.contextOfflineCalls===1&&x.physicalDenialProven&&x.allDeniedZeroBytes),'missing actual physical denial evidence');
 // Exploratory completion does not assert all network-state variants pass.
 console.log('PASS completed all 12 actual isolated browser diagnostic scenarios; review states/errors separately, no course/guest approval');
})().catch(e=>{console.error(e);process.exitCode=1});
