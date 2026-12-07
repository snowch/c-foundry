// Test-only raw evidence retention/replay. Actual guest journey produces this
// evidence; the independent consumer replays it against exact source/fixtures.
const assert=require('node:assert/strict'),fs=require('node:fs'),{createHash}=require('node:crypto');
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
 for(const width of offline?[390]:[390,768])for(const c of cases)if(capacity.isCapacityRoute(c.id))for(const v of c.variants.slice(0,2))requests.push(spec(c,v.name,apply(c,v),{mode:v.name==='starter'?'starter':'current',width}));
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
 let count=0,offlineStart=null,download=null,offlineState=null,transition=null,postBoundary=[];
 const clock=()=>process.hrtime.bigint().toString();
 server.prependListener('request',req=>{
  count++;
  if(transition!==null){
   const row={index:count,method:req.method,url:req.url,atNs:clock()};
   const rows=offlineStart===null?transition.requests:postBoundary;
   if(rows.length<256)rows.push(row); // excess still increments count and fails strict verification
  }
 });
 await context.route('**/*',q=>q.request().url().startsWith(url)?q.continue():q.abort());
 return {async offline(page,status){
  assert.equal(transition,null,'offline boundary already established');download=status;
  transition={before:count,startedNs:clock(),after:null,confirmedNs:null,requests:[]};
  // A request during the asynchronous online -> offline transition is not
  // evidence of network access after confirmed offline mode. Preserve both
  // counts and the raw transition rows; zero requests after this boundary.
  await context.setOffline(true);
  offlineStart=count;transition.after=count;transition.confirmedNs=clock();
  await page.reload();
  offlineState=await page.evaluate(()=>({online:navigator.onLine,controller:!!navigator.serviceWorker.controller,url:location.origin,iframes:document.querySelectorAll('#linux-terminal iframe').length}));
 },
 evidence(){return structuredClone({initialStorage,initialWorkers,initialPages,origin:new URL(url).origin,download,offlineStart,offlineState,transition,postBoundary,finalOriginRequests:count});}};
}
function verifyOrigin(record,offline){
 assert.deepEqual(Object.keys(record).sort(),['download','finalOriginRequests','initialPages','initialStorage','initialWorkers','offlineStart','offlineState','origin','postBoundary','transition']);
 assert.deepEqual(record.initialStorage,{cookies:[],origins:[]});assert.equal(record.initialWorkers,0);assert.equal(record.initialPages,0);assert.match(record.origin,/^http:\/\/127\.0\.0\.1:\d+$/);assert.ok(uint(record.finalOriginRequests)&&record.finalOriginRequests>0);
 assert.deepEqual(record.postBoundary,[],'Actual origin request after confirmed offline boundary');
 if(offline){
  assert.ok(typeof record.download==='string'&&record.download.includes('Downloaded and ready'));assert.ok(uint(record.offlineStart)&&record.offlineStart>0);
  const t=record.transition;assert.deepEqual(Object.keys(t).sort(),['after','before','confirmedNs','requests','startedNs']);
  const ns=x=>{assert.ok(typeof x==='string'&&/^[1-9][0-9]{0,23}$/.test(x));return BigInt(x);};
  const start=ns(t.startedNs),confirmed=ns(t.confirmedNs);assert.ok(start<=confirmed);
  assert.ok(uint(t.before)&&t.before>0&&uint(t.after)&&t.before<=t.after);assert.equal(t.after,record.offlineStart);
  assert.ok(Array.isArray(t.requests)&&t.requests.length<=256);assert.equal(t.requests.length,t.after-t.before);
  let previous=start;
  for(const [i,r] of t.requests.entries()){
   assert.deepEqual(Object.keys(r).sort(),['atNs','index','method','url']);assert.equal(r.index,t.before+i+1);
   assert.ok(typeof r.method==='string'&&/^[A-Z]+$/.test(r.method));
   assert.ok(typeof r.url==='string'&&r.url.startsWith('/')&&r.url.length<=4096);
   const at=ns(r.atNs);assert.ok(previous<=at&&at<=confirmed);previous=at;
  }
  assert.equal(record.finalOriginRequests,record.offlineStart,'Actual origin request after confirmed offline boundary');
  assert.deepEqual(record.offlineState,{online:false,controller:true,url:record.origin,iframes:0});
 }
 else{assert.equal(record.download,null);assert.equal(record.offlineStart,null);assert.equal(record.offlineState,null);assert.equal(record.transition,null);}
}
module.exports={badSuffix,loop,sourcePath,defaultPlan,advancedPlan,expectedFor,selectedIdentity,captureRequest,observeCard,verifyReadiness,verifyOwnership,verifyCard,verifyFirstGuest,verifyDefaultTail,verifyWorkerOrder,verifyRawCompanionEvidence,verifyControlledHostReplay,verifyGuestToolchain,verifyMutableFrames,mutablePaths,workerBody,advancedWorkerBody,toolchainBody,observeOrigin,verifyOrigin};
