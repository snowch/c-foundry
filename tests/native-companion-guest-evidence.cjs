// Test-only raw evidence retention/replay. Actual guest journey produces this
// evidence; the independent consumer replays it against exact source/fixtures.
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),{createHash,randomBytes}=require('node:crypto');
const capacity=require('./native-build-capacity-receipt.cjs'),companion=require('./native-companion-receipt.cjs'),frames=require('./native-guest-transcript.cjs');
const manifest=require('../native/examples/tests.json');
const sha=x=>createHash('sha256').update(x).digest('hex');
const sourcePath=c=>'native/examples/'+c.id+'/'+c.file;
const badSuffix='\n#error intentional_companion_guest_selected_failure\n',loop='int main(void) { for (;;) {} }\n';
const modules='json,base64,hashlib,sys,os,selectors,signal,stat,re,shutil,subprocess,tempfile,pathlib'.split(',');
const uint=x=>Number.isSafeInteger(x)&&x>=0;
const stamp=x=>{assert.ok(x&&['monotonicNs','wallNs'].every(k=>typeof x[k]==='string'&&/^(0|[1-9][0-9]{0,23})$/.test(x[k])));return BigInt(x.monotonicNs);};
const chronology=x=>x.forEach((n,i)=>assert.ok(!i||x[i-1]<=n));
const boundedFrame=(record,prefix,body)=>{
 assert.match(record?.begin||'',new RegExp('^'+prefix+'_BEGIN_[A-F0-9]{16}$'));
 const token=record.begin.slice((prefix+'_BEGIN_').length);
 return frames.replayFrame(record,frames.makeFrame(prefix,token,body));
};
function spec(c,variant,source,extras={}){return {c,variant,source,...extras};}
function apply(c,v){let text=fs.readFileSync(sourcePath(c),'utf8');for(const {from,to} of v.edits){assert.equal(text.split(from).length,2);text=text.replace(from,to);}return text;}
function defaultPlan(route,expiry){
 const c=require('./native-advanced-cases.cjs').find(c=>c.id===route);assert.ok(capacity.isCapacityRoute(c?.id));
 const original=apply(c,c.variants[0]),edited=apply(c,c.variants[1]);
 const make=(mode,source,variant,strategy,expectedStatus='ran')=>spec(c,variant,source,{mode,strategy,expectedStatus});
 const starter=(strategy)=>make('starter',original,'starter',strategy),current=(strategy)=>make('current',edited,'edited',strategy);
 const requests=[current('original'),starter('cold'),current('warm'),starter('warm'),make('current',edited+badSuffix,'intentional-selected-failure','warm','build-failed'),current('warm')];
 if(!expiry)requests.push(make('current',loop,'intentional-cancel-loop','warm','cancelled'));
 requests.push(current('original'));return {cases:[c],requests};
}
function advancedPlan(group,offline){
 assert.ok(group===null||[3,4,5,6,7].includes(group));
 const cases=require('./native-advanced-cases.cjs').filter(c=>group===null||c.pkg===group),requests=[];
 const append=(c,width)=>{if(capacity.isCapacityRoute(c.id))for(const v of c.variants.slice(0,2))requests.push(spec(c,v.name,apply(c,v),{mode:v.name==='starter'?'starter':'current',width}));};
 // Independent ordered raw oracle: only scoped online NE7 is route-major;
 // no fallback or expired admission can satisfy its required companion path.
 if(group===7&&!offline){for(const c of cases){append(c,390);append(c,768);}}
 else for(const width of offline?[390]:[390,768])for(const c of cases)append(c,width);
 return {cases,requests};
}
function expectedFor(owned,s){
 const result=capacity.expectation(owned,s.c,{name:s.mode==='starter'?'starter':'edited'},s.source,manifest[s.c.id][0]);
 if(s.strategy!==undefined)result.strategy=s.strategy;if(s.expectedStatus!==undefined)result.expectedStatus=s.expectedStatus;return result;
}
function selectedIdentity(s){const input=manifest[s.c.id][0].input;assert.equal(typeof input,'string');return {path:sourcePath(s.c),sourceSha256:sha(s.source),inputSha256:sha(input),inputBytes:Buffer.byteLength(input)};}
function verifyReadiness({owned,boot,startup,shareEvents},c,mode,{first=false}={}){
 const receipt=owned?.probeReceipt;
 assert.ok(owned?.kind==='native-readiness'&&owned.expectedVersion==='4'&&owned.available===true&&owned.probeCreated===true&&owned.reason==='matching-worker-receipt-observed');
 assert.equal(owned.id,receipt.id);assert.match(owned.id,/^[a-f0-9]{32}$/);assert.equal(owned.example,c.id);assert.equal(owned.mode,mode);
 assert.equal(receipt.kind,'probe-receipt');assert.deepEqual(Object.keys(receipt.inode).sort(),['device','number']);assert.ok(['device','number'].every(k=>typeof receipt.inode[k]==='string'&&/^(0|[1-9][0-9]{0,23})$/.test(receipt.inode[k])));
 assert.equal(receipt.example,c.id);assert.equal(receipt.file,c.file);assert.equal(receipt.mode,mode);assert.equal(receipt.version,'4');assert.equal(receipt.marker,'4');assert.equal(receipt.compiler,'gcc');assert.equal(receipt.action,'run');
 assert.ok(boot&&uint(boot.startedAt)&&uint(boot.shellReadyAt)&&boot.error===null&&boot.startedAt<=boot.shellReadyAt);
 assert.ok(startup&&startup.kind==='native-startup'&&startup.expectedVersion==='4'&&startup.launched===true&&startup.available===true&&startup.reason==='worker-marker-observed'&&startup.lastMarker==='4');
 const {hostStartedAt:a,hostFinishedAt:b,elapsedMs:d,deadline:e}=startup;
 assert.ok([a,b,d,e].every(uint)&&boot.shellReadyAt<=a&&a<=b&&b<e&&e===a+60000&&d===b-a&&b<boot.shellReadyAt+60000);
 assert.ok(Array.isArray(startup.observations)&&startup.observations.length===startup.attempts&&startup.attempts>=1&&startup.attempts<=128);
 let cursor=a;for(const o of startup.observations){assert.ok(uint(o.hostAt)&&uint(o.hostAfter)&&cursor<=o.hostAt&&o.hostAt<=o.hostAfter&&o.hostAfter<=b&&['expected','empty','not-found','error'].includes(o.marker));cursor=o.hostAfter;}
 assert.equal(startup.observations.at(-1).marker,'expected');assert.equal(startup.observations.filter(o=>o.marker==='expected').length,1);
 assert.ok([startup.markerWriteHints,startup.markerWakeReads,startup.markerWakeWaits].every(uint)&&startup.markerWriteHints<=8&&startup.markerWakeReads<=Math.min(startup.markerWriteHints,startup.attempts)&&startup.markerWakeWaits<=Math.min(startup.markerWakeReads,startup.attempts-1));
 for(const [field,value] of [['missingReads','not-found'],['readErrors','error']])assert.equal(startup[field],startup.observations.filter(o=>o.marker===value).length);
 const {hostStartedAt:x,hostFinishedAt:y,elapsedMs:z,observations}=owned;
 assert.ok([x,y,z].every(uint)&&b<=x&&x<=y&&z===y-x&&z<30000);
 assert.ok(Array.isArray(observations)&&observations.length>=1&&observations.length<=64&&observations.length===owned.attempts&&owned.attempts===owned.probeReads);
 cursor=x;for(const o of observations){assert.ok(uint(o.hostAt)&&uint(o.hostAfter)&&cursor<=o.hostAt&&o.hostAt<=o.hostAfter&&o.hostAfter<=y&&['expected','unexpected','not-found','timeout','error'].includes(o.marker)&&['matching-receipt','awaiting-worker','oversized','invalid-receipt','read-error'].includes(o.probe));cursor=o.hostAfter;}
 assert.equal(observations.at(-1).probe,'matching-receipt');assert.equal(observations.filter(o=>o.probe==='matching-receipt').length,1);
 const counts={missingReads:observations.filter(o=>o.marker==='not-found').length,timeoutReads:observations.filter(o=>o.marker==='timeout').length,otherReadErrors:observations.filter(o=>o.marker==='error').length,wrongVersionReads:observations.filter(o=>o.marker==='unexpected').length,probeInvalidReads:observations.filter(o=>['oversized','invalid-receipt'].includes(o.probe)).length,probeReadErrors:observations.filter(o=>o.probe==='read-error').length};
 for(const [k,v] of Object.entries(counts))assert.equal(owned[k],v);
 assert.ok([owned.probeWriteHints,owned.probeWakeReads,owned.probeWakeWaits].every(uint)&&owned.probeWriteHints<=8&&owned.probeWakeReads<=Math.min(owned.probeWriteHints,owned.attempts)&&owned.probeWakeWaits<=Math.min(owned.probeWakeReads,owned.attempts-1));
 const guestStartup=receipt.startup;
 assert.deepEqual(guestStartup.moduleImports.map(x=>x.module),modules);
 chronology([guestStartup.scriptEntry,...guestStartup.moduleImports,guestStartup.importsComplete,guestStartup.started,guestStartup.markerBefore,guestStartup.markerPublished,receipt.ackBefore].map(stamp));
 assert.ok(Array.isArray(shareEvents)&&shareEvents.length>=3&&shareEvents.length<=128);
 const marker='foundry-native-example-v4.ready',probe='foundry-native-example-'+owned.id+'.probe';
 chronology(shareEvents.map(o=>{assert.ok(uint(o.hostAt)&&uint(o.detail)&&boot.startedAt<=o.hostAt&&o.hostAt<=y);return o.hostAt;}));
 const markerRows=shareEvents.filter(o=>o.name===marker),created=markerRows.filter(o=>o.kind==='9p-create'),written=markerRows.filter(o=>o.kind==='9p-write-end'),ack=shareEvents.filter(o=>o.name===probe&&o.kind==='9p-write-end');
 assert.equal(markerRows.length,created.length+written.length);assert.ok(ack.length>=1);
 assert.ok(markerRows.every((o,i)=>shareEvents[i]===o),'retained lifecycle marker events must precede all probe writes');
 assert.ok(written.every(o=>o.detail===1&&o.hostAt<=startup.observations.at(-1).hostAfter));
 // Old marker rows may roll out of the bounded 128-event ring in the
 // all43 invocation. The first-ready proof is retained separately, and
 // the current exact nonce's writes must ALWAYS be independently present.
 if(created.length){
  assert.equal(created.length,1);assert.ok(written.length>=1);
  assert.ok(written.every(o=>o.detail===1&&shareEvents.indexOf(o)>shareEvents.indexOf(created[0])&&o.hostAt>=created[0].hostAt&&o.hostAt<=startup.observations.at(-1).hostAfter));
  assert.ok(ack.every(o=>written.every(w=>shareEvents.indexOf(o)>shareEvents.indexOf(w)&&o.hostAt>=w.hostAt)));
  const interior=written.filter(o=>a<o.hostAt&&o.hostAt<b).length,inclusive=written.filter(o=>a<=o.hostAt&&o.hostAt<=b).length;
  assert.ok(Math.min(8,interior)<=startup.markerWriteHints&&startup.markerWriteHints<=Math.min(8,inclusive));
 }else{assert.ok(!first&&shareEvents.length===128);}
 assert.ok(ack.every(o=>o.detail>0&&o.hostAt>=x&&o.hostAt<=observations.at(-1).hostAfter));
 assert.equal(owned.probeWriteHints,Math.min(8,ack.length));
 assert.ok(shareEvents.every(o=>o.name===marker||(/^foundry-native-example-[a-f0-9]{32}\.probe$/.test(o.name)&&o.kind==='9p-write-end'&&o.detail>0&&o.hostAt>=b&&(o.name===probe||(!first&&o.hostAt<=x)))));
 if(first)assert.equal(shareEvents.length,created.length+written.length+ack.length);
 return receipt;
}
function verifyOwnership(raw,s){
 const expected=expectedFor(raw.owned,s);
 assert.equal(raw.variant,s.variant);assert.equal(raw.width??null,s.width??null);assert.deepEqual(raw.expected,expected);assert.deepEqual(raw.selected,selectedIdentity(s));
 verifyReadiness(raw,s.c,s.mode);return expected;
}
async function captureRequest(frame,s){
 const d=await frame.evaluate(()=>foundryLinux.getNativeDiagnostics());assert.equal(d.ready,true);
 const raw={owned:d.requests.at(-1),boot:d.boot,startup:d.startup,shareEvents:d.shareEvents,variant:s.variant,expected:expectedFor(d.requests.at(-1),s),selected:selectedIdentity(s)};
 if(s.width!==undefined)raw.width=s.width;
 verifyOwnership(raw,s);return raw;
}
async function observeCard(card){return {text:await card.textContent(),pre:await card.locator('pre').allTextContents()};}
function verifyCard(raw,s){
 const card=raw.card,want=raw.expected;assert.ok(card&&typeof card.text==='string'&&card.text.length<=131072&&Array.isArray(card.pre)&&card.pre.every(x=>typeof x==='string'&&x.length<=65536));
 const status=s.expectedStatus||'ran';
 if(status==='cancelled'){assert.ok(card.text.includes('Cancelled')&&!card.text.includes('Program exit'));return;}
 assert.ok(card.text.includes('Run '+want.id.slice(0,12)+' · main.c · source SHA-256 '+want.sourceSha256));
 if(status==='build-failed'){assert.ok(card.text.includes('Build failed')&&card.text.includes('intentional_companion_guest_selected_failure')&&!card.text.includes('Program exit'));return;}
 const v=s.c.variants.find(v=>v.name===s.variant);assert.ok(v&&v.build===true&&v.exit===0);
 assert.ok(card.text.includes('Program exit 0')&&card.text.includes('Raw reference-linked worked example'));
 assert.equal(card.pre[0],v.stdout||'(empty)');assert.equal(card.pre[1],'(empty)');
}
function verifyFirstGuest(first,plan,suite){
 assert.ok(first&&typeof first.transcript==='string'&&first.transcript.length<=16000&&first.transcript.includes('LAB_READY')&&first.transcript.includes('FOUNDRY_NATIVE_WORKER_LAUNCH_V4'));
 const d=first.diagnostics,c=plan.cases[0],mode=suite==='default'?'current':'starter';assert.ok(d?.ready===true&&Array.isArray(d.requests)&&d.requests.length===1);
 verifyReadiness({owned:d.requests[0],boot:d.boot,startup:d.startup,shareEvents:d.shareEvents},c,mode,{first:true});return d;
}
function mutablePaths(cases){
 const paths=new Set();for(const c of cases){paths.add(sourcePath(c));for(const p of manifest[c.id][0].sources)paths.add('native/examples/'+p);for(const n of fs.readdirSync('native/examples/'+c.id))if(/\.[ch]$/.test(n))paths.add('native/examples/'+c.id+'/'+n);}
 if(cases.some(c=>c.pkg>=6))for(const p of Object.keys(require('./native-ne6-cases.json').projectFiles))paths.add(p);
 return [...paths].sort();
}
function verifyMutableFrames(records,cases){
 const names=mutablePaths(cases),rows=[];assert.equal(records.length,Math.ceil(names.length/24));
 for(let offset=0;offset<names.length;offset+=24){const batch=names.slice(offset,offset+24),f=frames.checksumFrame(batch,offset),record=records[offset/24];assert.equal(record.offset,offset);const expected=batch.map(path=>({path,sha256:sha(fs.readFileSync(path))}));
  assert.deepEqual(frames.replayFrame(record.frame,f),record.rows);assert.deepEqual(frames.verifyChecksums(record.frame.raw,f,expected),record.rows);rows.push(...record.rows);}
 return rows;
}
const workerBody="grep -E '^Native (worked-example build capacity |companion (execution |ownership |unavailable |stopped ))' /tmp/native-example-worker.log";
const advancedWorkerBody="grep -E '^Native (worked-example build capacity |companion (execution |ownership |unavailable ))' /tmp/native-example-worker.log";
const toolchainBody='command -v gcc && gcc --version | head -1 && gcc -dumpmachine && sha256sum "$(command -v gcc)"';
// Exact driver independently observed in all four actual trial receipts
// (run 47741253893), with these same immutable runtime input manifests.
// The current guest image is rebuilt from those inputs; a changed toolchain
// requires deliberate new qualification, not a generic host target match.
const guestToolchainPins={assets:'ebfaad8e21e05c33cd79469a5f0dbd80ca70ca8865be8b25b7790933a4cfbc4e',packages:'0b0b36a987819af230a8f94484f7b7691050ed3b69f9133afd4282cdd4ff291e',driver:'cd39ec5cd9de9c03672bae0fe65c6dd0f189b0c915b31c875d6989a3af6937ee',path:'/usr/bin/gcc',version:'gcc (Alpine 15.2.0) 15.2.0',target:'i586-alpine-linux-musl'};
function verifyToolchain(record,guest){
 const lines=boundedFrame(record,'NATIVE_COMPANION_TOOLCHAIN',toolchainBody);
 assert.equal(lines.length,4);assert.match(lines[0],/^\/[A-Za-z0-9_.+/-]+\/gcc$/);assert.match(lines[1],/^gcc \([^\r\n]+\) \d+\.\d+/);assert.match(lines[2],/^[A-Za-z0-9_.+-]+(?:-[A-Za-z0-9_.+-]+)+$/);
 assert.match(lines[3],/^[0-9a-f]{64}  \/[A-Za-z0-9_.+/-]+\/gcc$/);assert.equal(lines[3].slice(66),lines[0]);
 if(guest){
  assert.equal(sha(fs.readFileSync('tools/local-linux/assets.json')),guestToolchainPins.assets);assert.equal(sha(fs.readFileSync('tools/local-linux/packages.tsv')),guestToolchainPins.packages);
  assert.ok(fs.readFileSync('tools/local-linux/packages.tsv','utf8').split('\n').some(line=>line.startsWith('gcc\t15.2.0-r2\t')));
  assert.deepEqual(lines,[guestToolchainPins.path,guestToolchainPins.version,guestToolchainPins.target,guestToolchainPins.driver+'  '+guestToolchainPins.path]);
 }
 return lines;
}
function verifyDefaultTail(data,{expiry,route,expectations,result,lines,stopped}){
 assert.deepEqual(data.receipt,result);assert.deepEqual(data.stopped,stopped);assert.equal(result.companion.length,5);assert.equal(result.original.length,2);
  if(expiry){
   assert.equal(data.cancel,null);assert.deepEqual(stopped,[]);assert.deepEqual(boundedFrame(data.expiryFrame,'NATIVE_COMPANION_EXPIRY','sleep 1801'),[]);
   const cold=result.companion[0].receipt,after=result.original.at(-1).start;
   assert.ok(BigInt(after.started.monotonicNs)>=BigInt(cold.admittedNs)+1800n*1000000000n);
  }else{
   assert.equal(data.expiryFrame,null);assert.equal(stopped.length,1);const want=expectations.at(-2),record=JSON.parse(stopped[0].slice('Native companion stopped '.length));
   assert.equal(want.expectedStatus,'cancelled');assert.deepEqual(data.cancel,{id:want.id,retainedGuest:true,draftSha256:want.sourceSha256,card:data.cancel.card});
   assert.equal(data.cancel.card,data.requests.at(-2).card.text);assert.ok(data.cancel.card.includes('Cancelled')&&!data.cancel.card.includes('Program exit'));
   assert.deepEqual(record,{id:want.id,example:route,mode:'current',strategy:'warm',stage:'fresh-program',meaningful:true,status:'cancelled',admissionRevoked:true,capture:{exit:null,timedOut:false,cancelled:true,stdoutTruncated:false,stderrTruncated:false},startedNs:record.startedNs,finishedNs:record.finishedNs});
   chronology([BigInt(result.companion.at(-1).receipt.finishedNs),BigInt(result.companion.at(-1).ack.monotonicNs),BigInt(want.ackBefore),BigInt(record.startedNs),BigInt(record.finishedNs),BigInt(expectations.at(-1).ackBefore)]);assert.ok(BigInt(record.startedNs)<BigInt(record.finishedNs));
   assert.equal(lines.filter(x=>x.includes(want.id)).length,1);
  }
}
// The processed oracle binds measured guest clocks. Also independently
// require the exact raw serial log order, without accepting a reordered
// ledger merely because the individual nonce/time maps still agree.
function verifyWorkerOrder(expected,lines){
 let offset=0;
 for(const want of expected){
  const prefixes=want.expectedStatus==='cancelled'?['Native companion stopped ']:want.strategy==='original'?[capacity.prefix+'start ',capacity.prefix+'finish ']:[companion.execution,companion.ackPrefix];
  for(const prefix of prefixes){const line=lines[offset++];assert.ok(typeof line==='string'&&line.startsWith(prefix),'raw worker stage order incomplete or contradictory');assert.equal(JSON.parse(line.slice(prefix.length)).id,want.id);}
 }
 assert.equal(offset,lines.length,'unexpected extra raw worker receipt');
}
function verifyEvidence(data,{suite,route,expiry=false,offline=false,group=null},guest){
 assert.ok(suite==='default'||suite==='advanced');assert.equal(data.offline,offline);
 if(guest){assert.equal(data.controlledScope,undefined);if(suite==='default'){assert.equal(data.route,route);assert.equal(data.expiry,expiry);assert.equal(data.actualScope,'default Browser Linux learner runtime');}else{assert.equal(data.group,group);assert.equal(data.scope,'exact local-service guest companion acquisition and fresh selected/link/run');}}
 else{assert.equal(suite,'advanced');assert.equal(data.group,group);assert.equal(data.scope,'controlled host compiler and browser packets; not guest qualification');assert.equal(data.controlledScope,'host-only');assert.equal(data.actualScope,undefined);}
 const plan=suite==='default'?defaultPlan(route,expiry):advancedPlan(group,offline),first=verifyFirstGuest(data.firstReady,plan,suite);
 assert.equal(data.requests.length,plan.requests.length);const seen=new Set(),expectations=[];let previousHost=0,previousGuest=0n;
 for(const [i,raw] of data.requests.entries()){
  const want=verifyOwnership(raw,plan.requests[i]);verifyCard(raw,plan.requests[i]);assert.ok(!seen.has(want.id));seen.add(want.id);
  assert.deepEqual(raw.boot,first.boot);assert.deepEqual(raw.startup,first.startup);assert.deepEqual(raw.owned.probeReceipt.startup,first.requests[0].probeReceipt.startup);
  if(i===0&&suite==='default')assert.deepEqual(raw.owned,first.requests[0]);
  if(i===0&&suite==='advanced'){assert.notEqual(raw.owned.id,first.requests[0].id);assert.ok(raw.owned.hostStartedAt>=first.requests[0].hostFinishedAt&&BigInt(want.ackBefore)>=BigInt(first.requests[0].probeReceipt.ackBefore.monotonicNs));}
  if(suite==='advanced')assert.notEqual(raw.owned.id,first.requests[0].id);
  assert.ok(raw.owned.hostStartedAt>=previousHost&&BigInt(want.ackBefore)>=previousGuest);previousHost=raw.owned.hostFinishedAt;previousGuest=BigInt(want.ackBefore);
  if(i){assert.deepEqual(raw.boot,data.requests[0].boot);assert.deepEqual(raw.startup,data.requests[0].startup);assert.deepEqual(raw.owned.probeReceipt.startup,data.requests[0].owned.probeReceipt.startup);}
  expectations.push(want);
 }
 const lines=suite==='default'?boundedFrame(data.workerFrame,'NATIVE_COMPANION_RAW',workerBody):frames.replayFrame(data.workerFrame,frames.makeFrame('NATIVE_CAPACITY_LOG','WORKER',advancedWorkerBody));
 verifyWorkerOrder(expectations,lines);
 const stopped=lines.filter(x=>x.startsWith('Native companion stopped '));const kept=expectations.filter(x=>x.expectedStatus!=='cancelled');
 const result=companion.verifyCompanionReceipts(kept,lines.filter(x=>!x.startsWith('Native companion stopped ')));
 if(suite==='default')verifyDefaultTail(data,{expiry,route,expectations,result,lines,stopped});
 else{assert.deepEqual(stopped,[]);assert.deepEqual(data.records,result);}
 const rows=verifyMutableFrames(data.mutableFrames,plan.cases);if(suite==='default')assert.deepEqual(data.mutable,rows);
 verifyToolchain(data.toolchainFrame,guest);verifyOrigin(data.origin,offline);
 return result;
}
// Separate entrypoints: production guest never accepts a host mode switch.
function verifyRawCompanionEvidence(data,scope){return verifyEvidence(data,scope,true);}
function verifyControlledHostReplay(data,scope){return verifyEvidence(data,scope,false);}
function verifyGuestToolchain(record){return verifyToolchain(record,true);}
// Server-side request observation is independent of service-worker routing.
// No origin requests after the fresh saved site goes offline are accepted.
async function observeOrigin(server,context,url){
 const initialStorage=await context.storageState(),initialWorkers=context.serviceWorkers().length,initialPages=context.pages().length;
 const serving=server.listeners('request');assert.equal(serving.length,1,'Expected one actual course origin content handler');
 let count=0,offlineStart=null,download=null,offlineState=null,offlineBeforeReload=null,reloadStartedNs=null,reloadFinishedNs=null,offlineAfterReload=null,transition=null,postBoundary=[],denial=null,cdp=null,cdpReceipt=null,contextOfflineCalls=0;
 const clock=()=>process.hrtime.bigint().toString();
 const onlineRequest=()=>{count++;};server.prependListener('request',onlineRequest);
 await context.route('**/*',q=>q.request().url().startsWith(url)?q.continue():q.abort());
 const header=(req,name)=>typeof req.headers[name]==='string'?req.headers[name]:null;
 const bounded=async(operation,ms,label)=>{
  let timer;try{return await Promise.race([operation(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(label+' exceeded finite deadline')),ms);})]);}
  finally{clearTimeout(timer);}
 };
 const state=()=>({online:navigator.onLine,controller:!!navigator.serviceWorker.controller,url:location.origin,iframes:document.querySelectorAll('#linux-terminal iframe').length});
 return {async offline(page,status){
  assert.equal(transition,null,'offline boundary already established');download=status;let phase='prepare physical denial';
  try{
  const userAgent=await page.evaluate(()=>navigator.userAgent);
  assert.ok(typeof userAgent==='string'&&userAgent.length>0&&userAgent.length<=512);
  const nonce=randomBytes(16).toString('hex'),probePath='/c-foundry/__offline-origin-proof-'+nonce;
  transition={before:count,startedNs:clock(),after:null,confirmedNs:null,requests:[]};
  denial={activatedNs:clock(),removedContentHandlers:serving.length,probe:null,userAgent};
  const current=server.listeners('request');assert.deepEqual(current,[onlineRequest,...serving]);
  // Physically remove the origin content handler, terminate existing sockets,
  // and replace it with a listener that cannot serve any response bytes.
  server.removeListener('request',onlineRequest);server.removeListener('request',serving[0]);
  const deny=(req,res)=>{
   const socket=res.socket,bytesBefore=socket?.bytesWritten;
   const row={method:req.method,url:req.url,atNs:clock(),serviceWorker:header(req,'service-worker'),
    fetchDest:header(req,'sec-fetch-dest'),fetchMode:header(req,'sec-fetch-mode'),fetchSite:header(req,'sec-fetch-site'),
    userAgent:header(req,'user-agent'),probeHeader:header(req,'x-foundry-offline-proof'),
    headersSent:res.headersSent,bytesBefore,bytesAfter:null,destroyed:false};
   res.destroy();row.bytesAfter=socket?.bytesWritten;row.destroyed=res.destroyed;
   if(row.url===probePath&&row.probeHeader===nonce&&denial.probe===null){
    denial.probe={nonce,path:probePath,request:row,errorCode:null};
   }else{
    row.index=++count;const rows=offlineStart===null?transition.requests:postBoundary;
    if(rows.length<256)rows.push(row);
   }
  };
  server.on('request',deny);assert.deepEqual(server.listeners('request'),[deny]);
  server.closeAllConnections();server.closeIdleConnections();
  phase='context offline';contextOfflineCalls++;await context.setOffline(true);
  offlineStart=count;transition.after=count;transition.confirmedNs=clock();
  // Independent Node-owned physical-origin proof before the browser reload:
  // no HTTP response, exact unique request, immediate connection refusal.
  phase='actual physical origin probe';const errorCode=await new Promise((resolve,reject)=>{
   const request=http.get(new URL(probePath,url),{headers:{'X-Foundry-Offline-Proof':nonce}},response=>{
    response.destroy();reject(new Error('Offline origin unexpectedly served an HTTP response'));
   });
   request.on('error',error=>resolve(error.code));
   request.setTimeout(5000,()=>request.destroy(new Error('Offline origin denial probe timed out')));
  });
  assert.equal(errorCode,'ECONNRESET');assert.ok(denial.probe);denial.probe.errorCode=errorCode;
  // A resolved context network-emulation command does not guarantee that
  // navigator.onLine has propagated to this specific document yet. Wait for
  // actual browser state (once, finitely) both before and after reload.
  async function actualOfflineState(){
   const waitStartedNs=clock();
   const handle=await page.waitForFunction(()=>{
    const state={online:navigator.onLine,controller:!!navigator.serviceWorker.controller,url:location.origin,iframes:document.querySelectorAll('#linux-terminal iframe').length};
    return state.online===false&&state.controller&&state.iframes===0?state:false;
   },null,{timeout:30000,polling:100});
   try{return {state:await handle.jsonValue(),waitStartedNs,observedNs:clock()};}finally{await handle.dispose();}
  }
  // Actual hosted Chromium 151 resets navigator network state on reload even
  // when the context remains offline and origin is physically denied.
  // Attach one actual page-target session, then issue the documented target
  // network-state override exactly once after reload (not a retry or JS patch).
  phase='create page CDP session';cdpReceipt={session:{startedNs:clock(),finishedNs:null},enable:null,targetBefore:null,targetAfter:null,immediateAfter:null,override:null};
  cdp=await bounded(()=>context.newCDPSession(page),10000,phase);cdpReceipt.session.finishedNs=clock();
  const command=async(key,method,parameters)=>{
   const row={method,parameters,startedNs:clock(),finishedNs:null,result:null};cdpReceipt[key]=row;
   row.result=await bounded(()=>cdp.send(method,parameters),10000,method);row.finishedNs=clock();return row.result;
  };
  phase='enable page network domain';await command('enable','Network.enable',{});
  phase='identify page target before reload';await command('targetBefore','Target.getTargetInfo',{});
  phase='actual before-reload offline state';offlineBeforeReload=await actualOfflineState();reloadStartedNs=clock();
  phase='reload saved document';await page.reload({timeout:30000});reloadFinishedNs=clock();
  phase='actual immediate reloaded document state';cdpReceipt.immediateAfter={state:await bounded(()=>page.evaluate(state),5000,phase),observedNs:clock()};
  phase='identify same page target after reload';await command('targetAfter','Target.getTargetInfo',{});
  assert.equal(cdpReceipt.targetAfter.result.targetInfo.targetId,cdpReceipt.targetBefore.result.targetInfo.targetId,'Reload changed actual page target');
  phase='explicit page target offline network state';await command('override','Network.overrideNetworkState',{offline:true,latency:0,downloadThroughput:-1,uploadThroughput:-1});
  phase='actual after-reload offline state';offlineAfterReload=await actualOfflineState();offlineState=offlineAfterReload.state;
  // Keep the page CDP session alive for the actual guest journey; closing the
  // browser context later disposes it. Physical origin denial remains active.
  }catch(error){
   let actualState=null;try{actualState=await bounded(()=>page.evaluate(state),5000,'failed actual browser state');}catch{}
   console.error('NATIVE_OFFLINE_STATE_FAILURE '+JSON.stringify({phase,actualState,contextOfflineCalls,transition,denial,cdpReceipt,offlineBeforeReload,reloadStartedNs,reloadFinishedNs,offlineAfterReload,postBoundary}));
   throw error;
  }
 },
 evidence(){return structuredClone({initialStorage,initialWorkers,initialPages,origin:new URL(url).origin,download,offlineStart,offlineState,offlineBeforeReload,reloadStartedNs,reloadFinishedNs,offlineAfterReload,transition,postBoundary,denial,cdpReceipt,contextOfflineCalls,finalOriginRequests:count});}};
}
function verifyOrigin(record,offline){
 assert.deepEqual(Object.keys(record).sort(),['cdpReceipt','contextOfflineCalls','denial','download','finalOriginRequests','initialPages','initialStorage','initialWorkers','offlineAfterReload','offlineBeforeReload','offlineStart','offlineState','origin','postBoundary','reloadFinishedNs','reloadStartedNs','transition']);
 assert.deepEqual(record.initialStorage,{cookies:[],origins:[]});assert.equal(record.initialWorkers,0);assert.equal(record.initialPages,0);assert.match(record.origin,/^http:\/\/127\.0\.0\.1:\d+$/);assert.ok(uint(record.finalOriginRequests)&&record.finalOriginRequests>0);
 if(offline){
  assert.equal(record.contextOfflineCalls,1);
  assert.ok(typeof record.download==='string'&&record.download.includes('Downloaded and ready'));assert.ok(uint(record.offlineStart)&&record.offlineStart>0);
  const t=record.transition,d=record.denial;assert.deepEqual(Object.keys(t).sort(),['after','before','confirmedNs','requests','startedNs']);
  assert.deepEqual(Object.keys(d).sort(),['activatedNs','probe','removedContentHandlers','userAgent']);
  const ns=x=>{assert.ok(typeof x==='string'&&/^[1-9][0-9]{0,23}$/.test(x));return BigInt(x);};
  const start=ns(t.startedNs),activated=ns(d.activatedNs),confirmed=ns(t.confirmedNs);assert.ok(start<=activated&&activated<=confirmed);
  assert.equal(d.removedContentHandlers,1);assert.ok(typeof d.userAgent==='string'&&d.userAgent.length>0&&d.userAgent.length<=512);
  const keys=['atNs','bytesAfter','bytesBefore','destroyed','fetchDest','fetchMode','fetchSite','headersSent','method','probeHeader','serviceWorker','url','userAgent'];
  function denied(r,browser){
   assert.deepEqual(Object.keys(r).sort(),browser?[...keys,'index'].sort():keys);
   assert.equal(r.headersSent,false);assert.equal(r.destroyed,true);assert.equal(r.bytesBefore,0,'Fresh denied origin socket had prior bytes');assert.equal(r.bytesAfter,0,'Origin supplied bytes after physical denial');
   assert.ok(typeof r.url==='string'&&r.url.startsWith('/')&&r.url.length<=4096);assert.equal(r.method,'GET');
  }
  const p=d.probe;assert.deepEqual(Object.keys(p).sort(),['errorCode','nonce','path','request']);
  assert.match(p.nonce,/^[0-9a-f]{32}$/);assert.equal(p.path,'/c-foundry/__offline-origin-proof-'+p.nonce);assert.equal(p.errorCode,'ECONNRESET');denied(p.request,false);
  assert.equal(p.request.url,p.path);assert.equal(p.request.probeHeader,p.nonce);
  for(const k of ['serviceWorker','fetchDest','fetchMode','fetchSite','userAgent'])assert.equal(p.request[k],null);
  assert.ok(ns(p.request.atNs)>=confirmed&&ns(p.request.atNs)-confirmed<=10000000000n,'Actual denial probe exceeded finite 5s deadline plus transport margin');
  assert.ok(uint(t.before)&&t.before>0&&uint(t.after)&&t.before<=t.after);assert.equal(t.after,record.offlineStart);
  assert.ok(Array.isArray(t.requests)&&t.requests.length<=256);assert.equal(t.requests.length,t.after-t.before);
  // A denied browser-internal service-worker script update is not an
  // application fetch and cannot provide any origin bytes. Require the exact
  // browser-controlled destination/mode/site headers, not just the URL.
  function browserLifecycle(r,index,minimum,maximum){
   denied(r,true);assert.equal(r.index,index);assert.equal(r.url,'/c-foundry/sw.js');assert.equal(r.probeHeader,null);
   assert.equal(r.serviceWorker,'script');assert.equal(r.fetchDest,'serviceworker');assert.equal(r.fetchMode,'same-origin');assert.equal(r.fetchSite,'same-origin');assert.equal(r.userAgent,d.userAgent);
   const at=ns(r.atNs);assert.ok(minimum<=at&&(maximum===null||at<=maximum));return at;
  }
  let previous=activated;
  for(const [i,r] of t.requests.entries())previous=browserLifecycle(r,t.before+i+1,previous,confirmed);
  assert.ok(Array.isArray(record.postBoundary)&&record.postBoundary.length<=256);
  previous=confirmed;
  for(const [i,r] of record.postBoundary.entries())previous=browserLifecycle(r,t.after+i+1,previous,null);
  assert.equal(record.finalOriginRequests,record.offlineStart+record.postBoundary.length,'Unrecorded browser origin request after confirmed offline boundary');
  const before=record.offlineBeforeReload,after=record.offlineAfterReload;
  const exactState={online:false,controller:true,url:record.origin,iframes:0};
  // Each Playwright operation has a 30s limit; permit at most 5s of host
  // transport / handle disposal / scheduling margin in the raw observation.
  const bounded=(first,last)=>{const a=ns(first),b=ns(last);assert.ok(a<b&&b-a<=35000000000n,'Offline observation/reload exceeded finite evidence bound');};
  const handoff=(first,last,margin=5000000000n)=>{const a=ns(first),b=ns(last);assert.ok(a<=b&&b-a<=margin,'Offline observation chronology/handoff exceeded bound');};
  for(const observation of [before,after]){
   assert.deepEqual(Object.keys(observation).sort(),['observedNs','state','waitStartedNs']);assert.deepEqual(observation.state,exactState);
   bounded(observation.waitStartedNs,observation.observedNs);
  }
  assert.deepEqual(record.offlineState,after.state);
  const c=record.cdpReceipt;assert.deepEqual(Object.keys(c).sort(),['enable','immediateAfter','override','session','targetAfter','targetBefore']);
  assert.deepEqual(Object.keys(c.session).sort(),['finishedNs','startedNs']);
  const cdpBound=(first,last)=>{const a=ns(first),b=ns(last);assert.ok(a<b&&b-a<=15000000000n,'CDP receipt exceeded finite 10s command plus transport margin');};
  const command=(row,method,parameters)=>{
   assert.deepEqual(Object.keys(row).sort(),['finishedNs','method','parameters','result','startedNs']);assert.equal(row.method,method);assert.deepEqual(row.parameters,parameters);cdpBound(row.startedNs,row.finishedNs);
  };
  command(c.enable,'Network.enable',{});assert.deepEqual(c.enable.result,{});
  command(c.targetBefore,'Target.getTargetInfo',{});command(c.targetAfter,'Target.getTargetInfo',{});
  const target=row=>{assert.deepEqual(Object.keys(row.result),['targetInfo']);const info=row.result.targetInfo;
   assert.ok(/^[A-F0-9]{32}$/.test(info.targetId)&&/^[A-F0-9]{32}$/.test(info.browserContextId));assert.equal(info.type,'page');assert.equal(info.attached,true);assert.equal(new URL(info.url).origin,record.origin);return info;};
  const first=target(c.targetBefore),last=target(c.targetAfter);assert.equal(first.targetId,last.targetId);assert.equal(first.browserContextId,last.browserContextId);
  assert.deepEqual(Object.keys(c.immediateAfter).sort(),['observedNs','state']);assert.deepEqual(Object.keys(c.immediateAfter.state).sort(),['controller','iframes','online','url']);
  assert.equal(typeof c.immediateAfter.state.online,'boolean');assert.equal(typeof c.immediateAfter.state.controller,'boolean');assert.equal(c.immediateAfter.state.iframes,0);assert.equal(c.immediateAfter.state.url,record.origin);
  command(c.override,'Network.overrideNetworkState',{offline:true,latency:0,downloadThroughput:-1,uploadThroughput:-1});assert.deepEqual(c.override.result,{});
  handoff(p.request.atNs,c.session.startedNs,10000000000n); // 5s probe deadline + transport margin
  cdpBound(c.session.startedNs,c.session.finishedNs);handoff(c.session.finishedNs,c.enable.startedNs);handoff(c.enable.finishedNs,c.targetBefore.startedNs);
  handoff(c.targetBefore.finishedNs,before.waitStartedNs);handoff(before.observedNs,record.reloadStartedNs);bounded(record.reloadStartedNs,record.reloadFinishedNs);
  handoff(record.reloadFinishedNs,c.immediateAfter.observedNs,10000000000n);handoff(c.immediateAfter.observedNs,c.targetAfter.startedNs);
  handoff(c.targetAfter.finishedNs,c.override.startedNs);handoff(c.override.finishedNs,after.waitStartedNs);

 }
 else{assert.equal(record.contextOfflineCalls,0);assert.equal(record.cdpReceipt,null);assert.deepEqual(record.postBoundary,[]);assert.equal(record.download,null);assert.equal(record.offlineStart,null);assert.equal(record.offlineState,null);assert.equal(record.offlineBeforeReload,null);assert.equal(record.reloadStartedNs,null);assert.equal(record.reloadFinishedNs,null);assert.equal(record.offlineAfterReload,null);assert.equal(record.transition,null);assert.equal(record.denial,null);}
}
module.exports={badSuffix,loop,sourcePath,defaultPlan,advancedPlan,expectedFor,selectedIdentity,captureRequest,observeCard,verifyReadiness,verifyOwnership,verifyCard,verifyFirstGuest,verifyDefaultTail,verifyWorkerOrder,verifyRawCompanionEvidence,verifyControlledHostReplay,verifyGuestToolchain,verifyMutableFrames,mutablePaths,workerBody,advancedWorkerBody,toolchainBody,observeOrigin,verifyOrigin};
