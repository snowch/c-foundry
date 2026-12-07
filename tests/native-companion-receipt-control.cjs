// Independent raw oracle controls consume actual local GCC worker receipts
// produced by native-companion-worker.py. No guest success is simulated.
const assert=require('node:assert/strict'),fs=require('node:fs'),oracle=require('./native-companion-receipt.cjs');
const input=JSON.parse(fs.readFileSync(0,'utf8'));
assert.equal(input.scope,'actual host compiler only');const {expected,lines}=input;
// Actual first original GCC fallback records from the same host worker run.
// Companion-only expectation metadata must not contaminate the strict
// original receipt, nor be used to ignore a non-success or foreign field.
const original=input.original;
assert.deepEqual(Object.keys(original).sort(),['expected','lines']);
const originalPass=oracle.verifyCompanionReceipts([original.expected],original.lines);
assert.equal(originalPass.original.length,1);assert.equal(originalPass.companion.length,0);
const mixed=oracle.verifyCompanionReceipts([original.expected,...expected],[...original.lines,...lines]);
assert.equal(mixed.original.length,1);assert.equal(mixed.companion.length,12);
for(const change of [x=>x.expectedStatus='build-failed',x=>x.strategy='warm',x=>x.unknown='foreign',x=>x.sourceSha256='0'.repeat(64)]){
 const want=structuredClone(original.expected);change(want);assert.throws(()=>oracle.verifyCompanionReceipts([want],original.lines));
}
const wrongRaw=structuredClone(original.lines),prefix='Native worked-example build capacity start ';
assert.ok(wrongRaw[0].startsWith(prefix));const rawStart=JSON.parse(wrongRaw[0].slice(prefix.length));rawStart.strategy='original';
wrongRaw[0]=prefix+JSON.stringify(rawStart);assert.throws(()=>oracle.verifyCompanionReceipts([original.expected],wrongRaw));
console.log('PASS actual first original GCC strict raw receipt + mixed companion sequence and five metadata/identity/raw negatives; host only');

const actual=oracle.verifyCompanionReceipts(expected,lines);assert.equal(actual.companion.length,12);assert.equal(actual.original.length,0);
const mutate=(label,fn)=>{const copy=structuredClone(lines);const index=copy.findIndex(x=>x.startsWith(oracle.execution)&&JSON.parse(x.slice(oracle.execution.length)).strategy==='warm');const r=JSON.parse(copy[index].slice(oracle.execution.length));fn(r,copy,index);if(copy[index]?.startsWith(oracle.execution))copy[index]=oracle.execution+JSON.stringify(r);assert.throws(()=>oracle.verifyCompanionReceipts(expected,copy),undefined,label);};
for(const [label,fn] of [
 ['wrong source',r=>r.sourceSha256='0'.repeat(64)],['wrong route',r=>r.example='local-db-service-4'],['wrong session',r=>r.sessionId='0'.repeat(64)],
 ['wrong admission',r=>r.admittedNs='1'],['wrong keys',r=>r.companionKeysSha256='0'.repeat(64)],['wrong actual hits',r=>r.cacheHits=15],
 ['wrong physical compile',r=>r.physicalCompanionCompiles=1],['missing fresh selected',r=>r.selectedFresh=false],
 ['unexpected reference claim',r=>r.referenceVerified=true],['wrong actual status',r=>r.status='build-failed'],
 ['missing measured stage',r=>r.stages.pop()],['wrong stage order',r=>r.stages.reverse()],['impossible measured duration',r=>r.stages[0].elapsedNs='999999999999999999'],
 ['contradictory timed out stage',r=>r.stages.find(x=>x.stage==='compile-selected').timedOut=true],['impossible serial time',r=>r.startedNs='1'],
 ['missing admission acknowledgement', (r,a)=>a.splice(a.findIndex(x=>x.startsWith(oracle.ackPrefix)&&JSON.parse(x.slice(oracle.ackPrefix.length)).id===r.id),1)],
 ['wrong ack route',(r,a)=>{const i=a.findIndex(x=>x.startsWith(oracle.ackPrefix)&&JSON.parse(x.slice(oracle.ackPrefix.length)).id===r.id);const x=JSON.parse(a[i].slice(oracle.ackPrefix.length));x.example='foreign';a[i]=oracle.ackPrefix+JSON.stringify(x);}],
])mutate(label,fn);
assert.throws(()=>oracle.verifyCompanionReceipts(expected,[...lines,lines[0]]));
assert.throws(()=>oracle.verifyCompanionReceipts(expected,lines.slice(1)));
// Controlled coherent timestamp mutations of actual host receipt shape only;
// these are not measured guest timing or substitute for a real receipt.
const coldOnly=actual.companion.find(x=>x.receipt.strategy==='cold'),coldWant=expected.find(x=>x.id===coldOnly.receipt.id);
function coldDuration(seconds,change=()=>{}){
 const r=structuredClone(coldOnly.receipt),ack=structuredClone(coldOnly.ack),end=BigInt(r.startedNs)+seconds*1000000000n;
 r.finishedNs=String(end);r.elapsedNs=String(seconds*1000000000n);ack.monotonicNs=String(end+1n);change(r);
 return oracle.verifyCompanionReceipts([coldWant],[oracle.execution+JSON.stringify(r),oracle.ackPrefix+JSON.stringify(ack)]);
}
assert.equal(coldDuration(840n).companion.length,1);assert.throws(()=>coldDuration(841n));
const second=1000000000n,isShadow=s=>s.phase==='post-shadow'||s.stage.startsWith('original-shadow-');
function phaseDuration(r,shadow,seconds){
 const rows=r.stages.filter(s=>isShadow(s)===shadow),preprocess=rows.filter(s=>s.stage.startsWith('preprocess-companion '));
 const others=rows.filter(s=>!preprocess.includes(s)).reduce((sum,s)=>sum+BigInt(s.elapsedNs),0n);assert.ok(seconds*second>others);
 const remaining=seconds*second-others,count=BigInt(preprocess.length);assert.ok(count>0n);
 preprocess.forEach((s,i)=>s.elapsedNs=String(remaining/count+(BigInt(i)<remaining%count?1n:0n)));
}
// Coherent outer bound and exact ACK still hold. Each inner phase must be
// independently bounded, not inferred from the total. Mutations are unit-only.
assert.equal(coldDuration(840n,r=>{phaseDuration(r,false,480n);phaseDuration(r,true,360n);}).companion.length,1);
assert.throws(()=>coldDuration(840n,r=>phaseDuration(r,false,481n)),/split exceeded/);
assert.throws(()=>coldDuration(840n,r=>phaseDuration(r,true,361n)),/shadow exceeded/);
for(const [stage,seconds] of [['toolchain-identity',64n],['compile-companion 1/16',49n],['compile-selected',49n],['fresh-link',34n],['fresh-program',34n],['original-shadow-program',34n]]){
 assert.throws(()=>coldDuration(840n,r=>{r.stages.find(s=>s.stage===stage).elapsedNs=String(seconds*second);}),/operation exceeded/);
}
// The previously observed coherent 490s toolchain row fits outer840, but
// must not be accepted as either a bounded identity or cold split phase.
assert.throws(()=>coldDuration(840n,r=>{r.stages.find(s=>s.stage==='toolchain-identity').elapsedNs=String(490n*second);}),/operation exceeded/);
const warmOnly=actual.companion.find(x=>x.receipt.strategy==='warm'&&x.receipt.example===coldOnly.receipt.example),warmWant=expected.find(x=>x.id===warmOnly.receipt.id);
function warmDuration(seconds,phaseSeconds){
 const c=coldOnly.receipt,w=structuredClone(warmOnly.receipt),ack=structuredClone(warmOnly.ack),end=BigInt(w.startedNs)+seconds*second;
 w.finishedNs=String(end);w.elapsedNs=String(seconds*second);ack.monotonicNs=String(end+1n);phaseDuration(w,false,phaseSeconds);
 return oracle.verifyCompanionReceipts([coldWant,warmWant],[oracle.execution+JSON.stringify(c),oracle.ackPrefix+JSON.stringify(coldOnly.ack),oracle.execution+JSON.stringify(w),oracle.ackPrefix+JSON.stringify(ack)]);
}
assert.equal(warmDuration(390n,360n).companion.length,2);assert.throws(()=>warmDuration(390n,361n),/split exceeded/);
console.log('PASS independent cold split480/shadow360/warm360 aggregate and exact bounded operation controls, coherent outer/ACK retained (unit only)');
// Exact equality/late admission and session boundary mutations on the
// genuine final actual receipt (no following request can mask the defect).
const final=actual.companion.at(-1).receipt;
for(const time of [BigInt(final.admittedNs)+1800n*1000000000n,BigInt(final.admittedNs)+1800n*1000000000n+1n,BigInt(final.sessionCreatedNs)+3600n*1000000000n]){
 const changed=structuredClone(lines),i=changed.findIndex(x=>x.startsWith(oracle.ackPrefix)&&JSON.parse(x.slice(oracle.ackPrefix.length)).id===final.id);
 const ack=JSON.parse(changed[i].slice(oracle.ackPrefix.length));ack.monotonicNs=String(time);changed[i]=oracle.ackPrefix+JSON.stringify(ack);
 assert.throws(()=>oracle.verifyCompanionReceipts(expected,changed));
}
// Cross-route acknowledgement chronology cannot overlap a later owned
// probe even when both individual route receipts remain live.
const earlier=actual.companion[2].receipt,later=expected[3];assert.notEqual(earlier.example,later.example);
const changed=structuredClone(lines),i=changed.findIndex(x=>x.startsWith(oracle.ackPrefix)&&JSON.parse(x.slice(oracle.ackPrefix.length)).id===earlier.id);
const ack=JSON.parse(changed[i].slice(oracle.ackPrefix.length));ack.monotonicNs=String(BigInt(later.ackBefore)+1n);changed[i]=oracle.ackPrefix+JSON.stringify(ack);
assert.throws(()=>oracle.verifyCompanionReceipts(expected,changed));
console.log('PASS actual host worker receipt oracle 12 qualified acquisitions/reuses and 23 independent malformed/identity/expiry/serial-stage/ack/duplicate controls; no guest claim');

// New evidence replay includes actual local GCC execution/ACK lines from the
// existing host worker test above, actual host PTY framing/checksums and
// controlled (explicitly NOT actual guest) browser ownership/UI/online packets.
// No actual Browser Linux guest success or extra learner program is produced.
const evidence=require('./native-companion-guest-evidence.cjs'),frames=require('./native-guest-transcript.cjs'),{spawnSync}=require('node:child_process'),{createHash}=require('node:crypto'),{mkdtempSync,rmSync,writeFileSync}=fs,os=require('node:os'),path=require('node:path');
// Independently lock the four routes' two adjacent online widths and both
// starter/current acquisitions; all seven NE7 cards are still exercised by
// the actual browser harness and exact external card oracle.
const orderedRoutes=['local-db-service-1','local-db-service-2','local-db-service-3','local-db-service-4'];
const orderedReceipts=(rows)=>rows.map(r=>[r.c.id,r.width,r.mode]);
const routeMajor=orderedRoutes.flatMap(id=>[390,768].flatMap(width=>['starter','current'].map(mode=>[id,width,mode])));
const actualOnline=orderedReceipts(evidence.advancedPlan(7,false).requests);
assert.deepEqual(actualOnline,routeMajor);
const widthMajor=[390,768].flatMap(width=>orderedRoutes.flatMap(id=>['starter','current'].map(mode=>[id,width,mode])));
for(const bad of [widthMajor,actualOnline.slice(1),[...actualOnline.slice(0,15),actualOnline[14]],[actualOnline[1],actualOnline[0],...actualOnline.slice(2)]])assert.throws(()=>assert.deepEqual(bad,routeMajor));
assert.deepEqual(orderedReceipts(evidence.advancedPlan(7,true).requests),widthMajor.filter(r=>r[1]===390));
assert.deepEqual(orderedReceipts(evidence.advancedPlan(null,false).requests),widthMajor);
console.log('PASS controlled exact NE7-online adjacent route/width companion inventory, old width-major/missing/duplicate/reordered refused; no guest claim');
const plan=evidence.advancedPlan(7,true),selected=expected.filter((_,i)=>i%3!==2),ids=new Set(selected.map(x=>x.id));
assert.equal(selected.length,8);assert.equal(plan.requests.length,8);
const allRaw=lines.filter(line=>ids.has(JSON.parse(line.slice(line.startsWith(oracle.execution)?oracle.execution.length:oracle.ackPrefix.length)).id));
assert.equal(allRaw.length,16);
const sha=x=>createHash('sha256').update(x).digest('hex'),firstAck=BigInt(selected[0].ackBefore);
const stamp=n=>({monotonicNs:String(n),wallNs:String(n)});
const imports='json,base64,hashlib,sys,os,selectors,signal,stat,re,shutil,subprocess,tempfile,pathlib'.split(',');
const start=firstAck-1000n,guestStartup={scriptEntry:stamp(start),moduleImports:imports.map((module,i)=>({module,...stamp(start+BigInt(i+1))})),importsComplete:stamp(start+20n),started:stamp(start+21n),markerBefore:stamp(start+22n),markerPublished:stamp(start+23n)};
const boot={startedAt:100,shellReadyAt:110,error:null},startup={kind:'native-startup',expectedVersion:'4',launched:true,available:true,reason:'worker-marker-observed',hostStartedAt:110,hostFinishedAt:120,deadline:60110,elapsedMs:10,attempts:1,missingReads:0,readErrors:0,markerWriteHints:1,markerWakeReads:1,markerWakeWaits:0,lastMarker:'4',observations:[{hostAt:115,hostAfter:119,marker:'expected'}]};
const marker='foundry-native-example-v4.ready',share=[{kind:'9p-create',name:marker,detail:5,hostAt:116},{kind:'9p-write-end',name:marker,detail:1,hostAt:117}];
function makeOwned(c,mode,id,ackBefore,i){
 const t=130+i*10;const o={kind:'native-readiness',id,example:c.id,mode,expectedVersion:'4',available:true,reason:'matching-worker-receipt-observed',hostStartedAt:t,hostFinishedAt:t+4,elapsedMs:4,probeWriteHints:1,probeWakeReads:1,probeWakeWaits:0,attempts:1,missingReads:0,timeoutReads:0,otherReadErrors:0,wrongVersionReads:0,lastMarker:'4',lastError:null,probeCreated:true,probeReads:1,probeInvalidReads:0,probeReadErrors:0,observations:[{hostAt:t+1,hostAfter:t+3,marker:'expected',probe:'matching-receipt'}],probeReceipt:{kind:'probe-receipt',id,version:'4',example:c.id,file:c.file,mode,action:'run',compiler:'gcc',marker:'4',inode:{device:'1',number:String(i+1)},startup:guestStartup,ackBefore:stamp(ackBefore)}};
 share.push({kind:'9p-write-end',name:'foundry-native-example-'+id+'.probe',detail:512,hostAt:t+2});return o;
}
const first=makeOwned(plan.cases[0],'starter','f'.repeat(32),firstAck-1n,0);
const firstReady={transcript:'CONTROLLED LAB_READY\r\nFOUNDRY_NATIVE_WORKER_LAUNCH_V4\r\n',diagnostics:{boot,ready:true,startup,requests:[first],shareEvents:structuredClone(share)}};
const requests=plan.requests.map((s,i)=>{
 const a=selected[i];assert.equal(s.c.id,a.example);assert.equal(s.mode,a.mode);
 const owned=makeOwned(s.c,s.mode,a.id,BigInt(a.ackBefore),i+1),expected=evidence.expectedFor(owned,s);
 assert.equal(expected.sourceSha256,a.sourceSha256);const v=s.c.variants.find(v=>v.name===s.variant);
 return {owned,boot,startup,shareEvents:structuredClone(share),variant:s.variant,width:s.width,expected,selected:evidence.selectedIdentity(s),card:{text:'Run '+a.id.slice(0,12)+' · main.c · source SHA-256 '+a.sourceSha256+' Program exit 0 Raw reference-linked worked example',pre:[v.stdout||'(empty)','(empty)']}};
});
const tmp=mkdtempSync(path.join(os.tmpdir(),'native-raw-host-control-'));
try{
 const pty=f=>{const p=spawnSync('script',['-q','-c','sh','/dev/null'],{input:f.command+'\nexit\n',encoding:'utf8',timeout:10000,maxBuffer:1048576});assert.equal(p.status,0,p.stderr);return frames.frameEvidence(p.stdout,f);};
 const ledger=path.join(tmp,'worker.log');writeFileSync(ledger,allRaw.join('\n')+'\n');
 const workerFrame=pty(frames.makeFrame('NATIVE_CAPACITY_LOG','WORKER','cat '+ledger)),toolchainFrame=pty(frames.makeFrame('NATIVE_COMPANION_TOOLCHAIN','ABCDEF1234567890',evidence.toolchainBody));
 const mutableFrames=[],names=evidence.mutablePaths(plan.cases);
 for(let offset=0;offset<names.length;offset+=24){const batch=names.slice(offset,offset+24),f=frames.checksumFrame(batch,offset,process.cwd()),frame=pty(f),rows=frames.verifyChecksums(frame.raw,f,batch.map(path=>({path,sha256:sha(fs.readFileSync(path))})));mutableFrames.push({offset,frame,rows});}
 const origin={initialStorage:{cookies:[],origins:[]},initialWorkers:0,initialPages:0,origin:'http://127.0.0.1:1234',download:'Downloaded and ready to use offline',offlineStart:10,offlineState:{online:false,controller:true,url:'http://127.0.0.1:1234',iframes:0},offlineBeforeReload:{state:{online:false,controller:true,url:'http://127.0.0.1:1234',iframes:0},waitStartedNs:'208',observedNs:'209'},reloadStartedNs:'210',reloadFinishedNs:'211',offlineAfterReload:{state:{online:false,controller:true,url:'http://127.0.0.1:1234',iframes:0},waitStartedNs:'217',observedNs:'218'},contextOfflineCalls:1,cdpReceipt:{session:{startedNs:'202',finishedNs:'203'},enable:{method:'Network.enable',parameters:{},startedNs:'204',finishedNs:'205',result:{}},targetBefore:{method:'Target.getTargetInfo',parameters:{},startedNs:'206',finishedNs:'207',result:{targetInfo:{targetId:'A'.repeat(32),browserContextId:'B'.repeat(32),type:'page',attached:true,url:'http://127.0.0.1:1234/c-foundry/'}}},immediateAfter:{state:{online:true,controller:true,url:'http://127.0.0.1:1234',iframes:0},observedNs:'212'},targetAfter:{method:'Target.getTargetInfo',parameters:{},startedNs:'213',finishedNs:'214',result:{targetInfo:{targetId:'A'.repeat(32),browserContextId:'B'.repeat(32),type:'page',attached:true,url:'http://127.0.0.1:1234/c-foundry/'}}},override:{method:'Network.overrideNetworkState',parameters:{offline:true,latency:0,downloadThroughput:-1,uploadThroughput:-1},startedNs:'215',finishedNs:'216',result:{}}},transition:{before:10,after:10,startedNs:'100',confirmedNs:'200',requests:[]},postBoundary:[],denial:{activatedNs:'101',removedContentHandlers:1,userAgent:'controlled-host-UA',probe:{nonce:'a'.repeat(32),path:'/c-foundry/__offline-origin-proof-'+'a'.repeat(32),errorCode:'ECONNRESET',request:{method:'GET',url:'/c-foundry/__offline-origin-proof-'+'a'.repeat(32),atNs:'201',serviceWorker:null,fetchDest:null,fetchMode:null,fetchSite:null,userAgent:null,probeHeader:'a'.repeat(32),headersSent:false,bytesBefore:0,bytesAfter:0,destroyed:true}}},finalOriginRequests:10};
 const data={scope:'controlled host compiler and browser packets; not guest qualification',controlledScope:'host-only',offline:true,group:7,requests,firstReady,workerFrame,mutableFrames,toolchainFrame,origin,records:oracle.verifyCompanionReceipts(requests.map(x=>x.expected),allRaw)};
 const scope={suite:'advanced',offline:true,group:7};
 assert.equal(evidence.verifyControlledHostReplay(data,scope).companion.length,8);
 assert.throws(()=>evidence.verifyRawCompanionEvidence(data,scope));
 const incompatible=structuredClone(data);delete incompatible.controlledScope;incompatible.scope='exact local-service guest companion acquisition and fresh selected/link/run';
 assert.throws(()=>evidence.verifyRawCompanionEvidence(incompatible,scope),undefined,'coherent actual host compiler and actual-schema packet must still fail strict guest driver pin');
 const rolledRing=(r,markerRow=null)=>{const events=r.shareEvents.filter(e=>e.name!==marker);const old=Array.from({length:128-events.length-(markerRow?1:0)},(_,i)=>({kind:'9p-write-end',name:'foundry-native-example-'+String((i+1).toString(16)).padStart(32,'0')+'.probe',detail:1,hostAt:events[0].hostAt-1}));return [...(markerRow?[markerRow]:[]),...old,...events];};
 const ring=structuredClone(data.requests[0]);ring.shareEvents=rolledRing(ring);evidence.verifyReadiness(ring,plan.requests[0].c,plan.requests[0].mode);
 const mutations=[
  ['missing raw request',x=>x.requests.pop()],['duplicate raw request',x=>x.requests[1]=structuredClone(x.requests[0])],['reordered requests',x=>[x.requests[0],x.requests[1]]=[x.requests[1],x.requests[0]]],
  ['wrong width',x=>x.requests[0].width=768],['wrong variant',x=>x.requests[0].variant='edited'],['wrong expected source',x=>x.requests[0].expected.sourceSha256='0'.repeat(64)],['wrong exact manifest input digest',x=>x.requests[0].selected.inputSha256='0'.repeat(64)],['wrong selected path',x=>x.requests[0].selected.path='foreign.c'],
  ['coherent stale readiness ID',x=>{const r=x.requests[1];r.owned.id=r.owned.probeReceipt.id=r.expected.id=x.requests[0].owned.id;}],
  ['coherent stale guest ack clock',x=>{const r=x.requests[1],a=x.requests[0].expected.ackBefore;r.owned.probeReceipt.ackBefore.monotonicNs=r.expected.ackBefore=String(BigInt(a)-1n);}],
  ['coherent readiness duration',x=>{const r=x.requests[0].owned;r.hostFinishedAt=r.hostStartedAt+30000;r.elapsedMs=30000;}],
  ['missing current raw share event',x=>{const r=x.requests[1];r.shareEvents=r.shareEvents.filter(e=>!e.name.includes(r.owned.id));}],
  ['contradictory wake receipts',x=>{const r=x.requests[0].owned;r.probeWakeReads=0;r.probeWakeWaits=1;}],
  ['coherent nonce reads beyond attempts',x=>{const r=x.requests[0].owned;r.probeWriteHints=r.probeWakeReads=r.probeWakeWaits=8;}],
  ['nonce wait on final sole read',x=>x.requests[0].owned.probeWakeWaits=1],
  ['coherent startup reads beyond attempts on all carriers',x=>{for(const r of [x.firstReady.diagnostics,...x.requests]){r.startup.markerWriteHints=r.startup.markerWakeReads=r.startup.markerWakeWaits=8;}}],
  ['startup wait on final sole read all carriers',x=>{for(const r of [x.firstReady.diagnostics,...x.requests])r.startup.markerWakeWaits=1;}],
  ['first noncapacity impossible wake count',x=>{const o=x.firstReady.diagnostics.requests[0];o.probeWriteHints=o.probeWakeReads=o.probeWakeWaits=8;}],
  ['first noncapacity impossible observations',x=>{const o=x.firstReady.diagnostics.requests[0];o.observations[0].hostAt=o.hostStartedAt-1;}],
  ['first noncapacity missing-read counter',x=>x.firstReady.diagnostics.requests[0].missingReads=1],
  ['first noncapacity attempts contradiction',x=>x.firstReady.diagnostics.requests[0].attempts=2],
  ['first noncapacity event hint mismatch',x=>x.firstReady.diagnostics.requests[0].probeWriteHints=2],
  ['unknown marker event on subsequent carrier',x=>{x.requests[0].shareEvents[0].kind='unknown';}],
  ['unknown marker event in full rolled ring',x=>{const r=x.requests[0];r.shareEvents=rolledRing(r,{kind:'unknown',name:marker,detail:1,hostAt:r.startup.observations.at(-1).hostAt});}],
  ['wrong retained marker size in full rolled ring',x=>{const r=x.requests[0];r.shareEvents=rolledRing(r,{kind:'9p-write-end',name:marker,detail:2,hostAt:r.startup.observations.at(-1).hostAt});}],
  ['marker after earlier probe rows',x=>{const r=x.requests[0],e=r.shareEvents;const a=e[0].hostAt;e[2].hostAt=a;e[1].hostAt=a;[e[0],e[2]]=[e[2],e[0]];}],
  ['wrong first actual route',x=>x.firstReady.diagnostics.requests[0].example='foreign'],['missing first boot transcript',x=>x.firstReady.transcript='LAB_READY'],
  ['unbound card',x=>x.requests[0].card.text=x.requests[0].card.text.replace(x.requests[0].owned.id.slice(0,12),'f'.repeat(12))],['wrong actual stdout',x=>x.requests[0].card.pre[0]='unrelated output'],
  ['missing raw worker frame',x=>delete x.workerFrame],['truncated raw worker frame',x=>x.workerFrame.raw=x.workerFrame.raw.slice(0,-4)],['duplicate raw worker frame',x=>x.workerFrame.raw+=x.workerFrame.raw],
  ['coherent reordered underlying worker rows',x=>{const a=x.workerFrame.raw.split('\r\n');assert.ok(a.length>3);[a[1],a[2]]=[a[2],a[1]];x.workerFrame.raw=a.join('\r\n');}],
  ['coherent summary ack mutation',x=>{const record=x.records.companion[0];record.ack.monotonicNs=String(BigInt(record.receipt.admittedNs)+1800n*1000000000n);}],
  ['coherent raw and summary expired ack',x=>{const record=x.records.companion[0],old=record.ack.monotonicNs;record.ack.monotonicNs=String(BigInt(record.receipt.admittedNs)+1800n*1000000000n);x.workerFrame.raw=x.workerFrame.raw.replace('"monotonicNs": "'+old+'"','"monotonicNs": "'+record.ack.monotonicNs+'"');}],
  ['missing mutable frame',x=>x.mutableFrames.pop()],['coherent changed mutable row',x=>{const r=x.mutableFrames[0],row=r.rows[0],other='0'.repeat(64)+row.slice(64);r.rows[0]=other;r.frame.raw=r.frame.raw.replace(row,other);}],
  ['missing toolchain frame',x=>delete x.toolchainFrame],['offline origin contact',x=>x.origin.finalOriginRequests++],['nonfresh origin storage',x=>x.origin.initialWorkers=1],['wrong offline controller',x=>x.origin.offlineState.controller=false],
 ];
 for(const [label,fn] of mutations){const changed=structuredClone(data);fn(changed);assert.throws(()=>evidence.verifyControlledHostReplay(changed,scope),undefined,label);}
 console.log('PASS raw replay actual host compiler/ACK lines + actual host PTY frames + '+mutations.length+' separate controlled ownership/frame/source/card/offline negatives; browser packet fixture controlled only, no actual guest assertion');
 const pinFrame=frames.makeFrame('NATIVE_COMPANION_TOOLCHAIN','ABCDEF1234567890',':'),pinRows=['/usr/bin/gcc','gcc (Alpine 15.2.0) 15.2.0','i586-alpine-linux-musl','cd39ec5cd9de9c03672bae0fe65c6dd0f189b0c915b31c875d6989a3af6937ee  /usr/bin/gcc'];
 const pinned={begin:pinFrame.begin,end:pinFrame.end,raw:[pinFrame.begin,...pinRows,pinFrame.end,''].join('\r\n')};
 evidence.verifyGuestToolchain(pinned); // Controlled shape using independently observed prior exact guest driver pin.
 for(const [label,old,value] of [['wrong path','/usr/bin/gcc','/opt/gcc'],['wrong version','gcc (Alpine 15.2.0) 15.2.0','gcc (Alpine 14.2.0) 14.2.0'],['wrong target','i586-alpine-linux-musl','x86_64-linux-gnu'],['wrong driver SHA',pinRows[3].slice(0,64),'0'.repeat(64)]]){const changed={...pinned,raw:pinned.raw.replaceAll(old,value)};assert.throws(()=>evidence.verifyGuestToolchain(changed),undefined,label);}
 assert.throws(()=>evidence.verifyGuestToolchain(toolchainFrame));
 console.log('PASS explicit host-only replay separation and exact guest driver path/version/target/SHA negative controls; no current guest asserted');
 // Direct, explicitly controlled default stop/expiry tail packets. The
 // prior actual host compile receipts supply cold admission/accepted clocks;
 // no host sleep or fake Browser Linux expiry is asserted.
 const route='local-db-service-1',prior=data.records.companion[1],ns=BigInt(prior.ack.monotonicNs),id='e'.repeat(32),shaLoop=sha(evidence.loop);
 const result={companion:[data.records.companion[0],prior,prior,prior,prior],original:[{}, {start:{started:{monotonicNs:String(BigInt(data.records.companion[0].receipt.admittedNs)+1800n*1000000000n)}}}]};
 const cancelled={id,example:route,mode:'current',strategy:'warm',stage:'fresh-program',meaningful:true,status:'cancelled',admissionRevoked:true,capture:{exit:null,timedOut:false,cancelled:true,stdoutTruncated:false,stderrTruncated:false},startedNs:String(ns+2n),finishedNs:String(ns+3n)},line='Native companion stopped '+JSON.stringify(cancelled),want={id,expectedStatus:'cancelled',sourceSha256:shaLoop,ackBefore:String(ns+1n)},tail=[want,{ackBefore:String(ns+4n)}];
 const cancel={id,retainedGuest:true,draftSha256:shaLoop,card:'Cancelled and same draft kept'},packet={receipt:result,stopped:[line],requests:[{card:{text:cancel.card}},{}],cancel,expiryFrame:null},options={expiry:false,route,expectations:tail,result,lines:[line],stopped:[line]};
 evidence.verifyDefaultTail(packet,options);
 const cancelControls=[
  ['wrong cancel owner', (p,o)=>p.cancel.id='f'.repeat(32)],['lost same guest',p=>p.cancel.retainedGuest=false],['stale draft',p=>p.cancel.draftSha256='0'.repeat(64)],['mismatched stop card',p=>p.requests[0].card.text='Other result'],
  ['coherent wrong stopped identity',(p,o)=>{const bad={...cancelled,id:'f'.repeat(32)};p.stopped=o.stopped=o.lines=['Native companion stopped '+JSON.stringify(bad)];}],
  ['unowned stale cancel clock',(p,o)=>o.expectations[0].ackBefore=String(ns-1n)],['stop after next owned request',(p,o)=>o.expectations[1].ackBefore=String(ns+2n)],
  ['coherent revoked false',(p,o)=>{const bad={...cancelled,admissionRevoked:false};p.stopped=o.stopped=o.lines=['Native companion stopped '+JSON.stringify(bad)];}],
  ['positive admission after cancel',(p,o)=>o.lines.push(oracle.ackPrefix+JSON.stringify({id,example:route,monotonicNs:String(ns+3n)}))],
 ];
 for(const [label,fn] of cancelControls){const p=structuredClone(packet),o=structuredClone(options);fn(p,o);assert.throws(()=>evidence.verifyDefaultTail(p,o),undefined,label);}
 const expiryFrame=pty(frames.makeFrame('NATIVE_COMPANION_EXPIRY','ABCDEF1234567890',':'));
 const ep={receipt:result,stopped:[],cancel:null,expiryFrame},eo={expiry:true,route,expectations:[],result,lines:[],stopped:[]};
 evidence.verifyDefaultTail(ep,eo);
 for(const [label,fn] of [['missing expiry frame',p=>delete p.expiryFrame],['partial expiry frame',p=>p.expiryFrame.raw=p.expiryFrame.raw.slice(0,-4)],['coherent unexpired original',(p,o)=>{o.result.original[1].start.started.monotonicNs=String(BigInt(o.result.companion[0].receipt.admittedNs)+1800n*1000000000n-1n);p.receipt=o.result;}],['foreign cancel in expiry',p=>p.cancel=cancel]]){const p=structuredClone(ep),o=structuredClone(eo);fn(p,o);assert.throws(()=>evidence.verifyDefaultTail(p,o),undefined,label);}
 console.log('PASS 13 controlled default cancel/expiry tail negatives, actual host accepted clocks and harmless empty PTY frame; no actual guest cancellation/expiry asserted by this control');
}finally{rmSync(tmp,{recursive:true,force:true});}

// Controlled races/headers use an actual loopback HTTP server and real
// socket-denial probe. Simulated browser packet source is explicitly not
// a guest or Chromium qualification; actual hosted browser is separate.
(async()=>{
 const http=require('node:http'),rawEvidence=require('./native-companion-guest-evidence.cjs');
 const ua='controlled-host-UA',swHeaders={'Service-Worker':'script','Sec-Fetch-Dest':'serviceworker','Sec-Fetch-Mode':'same-origin','Sec-Fetch-Site':'same-origin','User-Agent':ua};
 for(const post of ['none','lifecycle','runtime','wrong-header','never-before','never-after']){
  const server=http.createServer((req,res)=>res.end('controlled online payload'));await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const url='http://127.0.0.1:'+server.address().port;
  function request(path,headers={}){return new Promise(resolve=>{
   const r=http.get(new URL(path,url),{headers},res=>{res.resume();res.on('end',()=>resolve(res.statusCode));});r.on('error',e=>resolve(e.code));r.setTimeout(5000,()=>r.destroy(new Error('timeout')));
  });}
  try{
   let offlineCalls=0,reloads=0,waits=0,cdpCalls=[];
   const context={storageState:async()=>({cookies:[],origins:[]}),serviceWorkers:()=>[],pages:()=>[],route:async()=>{},
    setOffline:async value=>{offlineCalls++;assert.equal(value,true);assert.equal(await request('/c-foundry/sw.js',swHeaders),'ECONNRESET');},
    newCDPSession:async p=>{assert.equal(p,page);return {send:async(method,parameters)=>{
     cdpCalls.push({method,parameters,reloads});
     if(method==='Target.getTargetInfo')return {targetInfo:{targetId:'A'.repeat(32),browserContextId:'B'.repeat(32),type:'page',attached:true,url:url+'/c-foundry/'}};
     if(method==='Network.overrideNetworkState'){assert.equal(reloads,1);assert.deepEqual(parameters,{offline:true,latency:0,downloadThroughput:-1,uploadThroughput:-1});}
     else assert.equal(method,'Network.enable');return {};
    }};}};

   const vm=require('node:vm');
   const page={reload:async options=>{
    assert.deepEqual(options,{timeout:30000});reloads++;
    if(['lifecycle','runtime','wrong-header'].includes(post))assert.equal(await request(post==='runtime'?'/c-foundry/assets/runtime.bin':'/c-foundry/sw.js',post==='wrong-header'?{...swHeaders,'Sec-Fetch-Dest':'empty'}:swHeaders),'ECONNRESET');
   },evaluate:async fn=>String(fn).includes('navigator.userAgent')?ua:({online:true,controller:true,url,iframes:0}),
   waitForFunction:async(fn,arg,options)=>{
    waits++;assert.equal(arg,null);assert.deepEqual(options,{timeout:30000,polling:100});
    for(let poll=0;poll<3;poll++){
     const stuck=post==='never-before'&&reloads===0||post==='never-after'&&reloads===1;
     const state=vm.runInNewContext('('+String(fn)+')()',{navigator:{onLine:stuck||poll<2,serviceWorker:{controller:{}}},location:{origin:url},document:{querySelectorAll:()=>[]}});
     if(state){assert.equal(poll,2,'must wait through true navigator states');return {jsonValue:async()=>JSON.parse(JSON.stringify(state)),dispose:async()=>{}};}
    }
    throw new Error('controlled navigator never confirmed offline');
   }};
   const observer=await rawEvidence.observeOrigin(server,context,url);assert.equal(await request('/online'),200);
   if(post.startsWith('never-')){
    const messages=[],originalError=console.error;
    try{console.error=x=>messages.push(String(x));await assert.rejects(()=>observer.offline(page,'Downloaded and ready'),/never confirmed offline/);}finally{console.error=originalError;}
    assert.ok(messages.some(x=>x.startsWith('NATIVE_OFFLINE_STATE_FAILURE ')&&JSON.parse(x.slice('NATIVE_OFFLINE_STATE_FAILURE '.length)).actualState.online===true));
    assert.equal(offlineCalls,1);assert.equal(reloads,post==='never-before'?0:1);assert.equal(waits,post==='never-before'?1:2);assert.equal(cdpCalls.filter(x=>x.method==='Network.overrideNetworkState').length,post==='never-before'?0:1);continue;
   }
   await observer.offline(page,'Downloaded and ready');assert.equal(offlineCalls,1);assert.equal(reloads,1);assert.equal(waits,2);const rec=observer.evidence();
   assert.deepEqual(cdpCalls.map(x=>[x.method,x.reloads]),[['Network.enable',0],['Target.getTargetInfo',0],['Target.getTargetInfo',1],['Network.overrideNetworkState',1]]);
   assert.equal(rec.transition.before,1);assert.equal(rec.transition.after,2);assert.equal(rec.transition.requests[0].url,'/c-foundry/sw.js');
   assert.equal(rec.denial.probe.errorCode,'ECONNRESET');assert.equal(rec.denial.probe.request.bytesBefore,rec.denial.probe.request.bytesAfter);
   assert.equal(rec.postBoundary.length,post==='none'?0:1);
   if(post==='runtime'||post==='wrong-header')assert.throws(()=>rawEvidence.verifyOrigin(rec,true));
   else{
    rawEvidence.verifyOrigin(rec,true);
    for(const corrupt of [x=>x.transition.requests=[],x=>x.transition.requests[0].atNs='1',x=>x.transition.after++,x=>x.finalOriginRequests++,x=>x.offlineState.online=true,x=>x.offlineBeforeReload.state.online=true,x=>x.offlineBeforeReload.observedNs='1',x=>x.reloadStartedNs='1',x=>x.offlineAfterReload.observedNs='1',x=>{x.offlineAfterReload.observedNs=(BigInt(x.offlineAfterReload.waitStartedNs)+86400000000000n).toString();},x=>{const plus=t=>(BigInt(t)+86400000000000n).toString();x.offlineBeforeReload.observedNs=plus(x.offlineBeforeReload.observedNs);x.reloadStartedNs=plus(x.reloadStartedNs);x.reloadFinishedNs=plus(x.reloadFinishedNs);x.offlineAfterReload.waitStartedNs=plus(x.offlineAfterReload.waitStartedNs);x.offlineAfterReload.observedNs=plus(x.offlineAfterReload.observedNs);},x=>{const plus=t=>(BigInt(t)+86400000000000n).toString();x.reloadFinishedNs=plus(x.reloadFinishedNs);x.offlineAfterReload.waitStartedNs=plus(x.offlineAfterReload.waitStartedNs);x.offlineAfterReload.observedNs=plus(x.offlineAfterReload.observedNs);},x=>{const plus=t=>(BigInt(t)+86400000000000n).toString();x.denial.probe.request.atNs=plus(x.denial.probe.request.atNs);for(const f of ['waitStartedNs','observedNs']){x.offlineBeforeReload[f]=plus(x.offlineBeforeReload[f]);x.offlineAfterReload[f]=plus(x.offlineAfterReload[f]);}x.reloadStartedNs=plus(x.reloadStartedNs);x.reloadFinishedNs=plus(x.reloadFinishedNs);},x=>x.contextOfflineCalls=2,x=>x.cdpReceipt.override.method='Network.emulateNetworkConditions',x=>x.cdpReceipt.override.parameters.offline=false,x=>x.cdpReceipt.override.result={unexpected:true},x=>x.cdpReceipt.targetAfter.result.targetInfo.targetId='C'.repeat(32),x=>x.cdpReceipt.targetAfter.result.targetInfo.browserContextId='C'.repeat(32),x=>x.cdpReceipt.targetAfter.result.targetInfo.url='http://127.0.0.1:1/',x=>x.cdpReceipt.override.startedNs=x.reloadStartedNs,x=>x.cdpReceipt.override.finishedNs=(BigInt(x.cdpReceipt.override.startedNs)+86400000000000n).toString(),x=>delete x.cdpReceipt.override,x=>x.denial.probe.errorCode='200',x=>x.denial.probe.request.headersSent=true,x=>x.transition.requests[0].bytesAfter++,x=>{x.transition.requests[0].bytesBefore=12345;x.transition.requests[0].bytesAfter=12345;},x=>{x.denial.probe.request.bytesBefore=12345;x.denial.probe.request.bytesAfter=12345;},x=>x.transition.requests[0].serviceWorker=null,x=>x.transition.requests[0].fetchMode='cors']){
     const altered=structuredClone(rec);corrupt(altered);assert.throws(()=>rawEvidence.verifyOrigin(altered,true));
    }
   }
  }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
 }
 console.log('PASS actual loopback origin socket denial and controlled lifecycle-vs-runtime/metadata negatives; no actual browser offline claim');
 console.log('PASS controlled delayed actual-state predicate ordering before/after reload and never-offline refusal; no actual browser claim');
 console.log('PASS exact same-target post-reload CDP command order, metadata negatives and actual-state failure capture controls; no actual browser claim');
})().catch(error=>{console.error(error);process.exitCode=1;});
