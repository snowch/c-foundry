import {Terminal} from './vendor/xterm.mjs';
import {FitAddon} from './vendor/addon-fit.mjs';
import {V86} from './runtime/libv86.mjs';
import {runNativeAfterStartup,waitNativeStartup,nativeStartupLimit} from './native-exchange.mjs';
const $=id=>document.getElementById(id),term=new Terminal({convertEol:true,fontSize:16,scrollback:4000,theme:{background:'#101d1b',foreground:'#e0ece7'}}),fit=new FitAddon();
term.loadAddon(fit);term.open($('terminal'));
let transcript='';
const nativeDiagnostics=[],nativeShareEvents=[];
let nativeProbeWriteObserver=null,nativeMarkerWriteObserver=null,nativeStartupPromise=null,nativeStartup=null;
const bootDiagnostics={startedAt:Date.now(),shellReadyAt:null,error:null};
globalThis.foundryLinux={getTranscript:()=>transcript,getNativeDiagnostics:()=>({boot:{...bootDiagnostics},ready,startup:nativeStartup&&{...nativeStartup},requests:nativeDiagnostics.map(record=>({...record})),shareEvents:nativeShareEvents.map(record=>({...record})),unconfirmedProbes:nativeUnconfirmedProbes}),getTerminalSize:()=>({cols:term.cols,rows:term.rows,pager}),getScreenText:()=>{const b=term.buffer.active;return Array.from({length:Math.max(0,term.rows-1)},(_,i)=>b.getLine(b.viewportY+i)?.translateToString(true)||'').join('\n');}};
let vm,ready=false,pager=false,pagerReady=false,pagerClosing=false,findBusy=false,pagerSession=0,focusView=false,serialLine='',counter=0,resizeSerial=0,resizeTimer,pagerReadyTimer,dimensions='';const encoder=new TextEncoder();
let uploading = false, activeSession = true, nativeRequest = null, nativeAbandoned = false, nativeCancelled = false, nativeCanCancel = false, nativeAccepted = false, nativeDecision = null, nativeUnconfirmedProbes = 0;
const lessonBoot=location.hash==='#lesson';
addEventListener('pagehide',()=>{activeSession=false;});
const notify=(type,detail={})=>{if(parent!==self)parent.postMessage({channel:'foundry-linux',type,...detail},location.origin)};
function status(message){$('status').textContent=message;notify('status',{message})}
const quote=s=>"'"+s.replaceAll("'","'\\''")+"'";
async function download(name){const data=await vm.read_file(name),url=URL.createObjectURL(new Blob([data]));const a=document.createElement('a');a.href=url;a.download=name.replace(/^export-\d+-/,'');a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function updateUploadControl() {
 $('upload').disabled = !ready || pager || uploading;
}
function handleSerialLine(line) {
 const exported = line.match(/^__FOUNDRY_EXPORT__:(export-\d+-[A-Za-z0-9_.-]+)$/);
 if (exported) download(exported[1]).catch(error => status('Export failed: ' + error.message));
}
async function copyUpload(file) {
 const id = crypto.randomUUID().replaceAll('-', '');
 const exchange = 'foundry-upload-' + id;
 const destination = '/root/' + file.name;
 await vm.create_file(exchange + '.data', new Uint8Array(await file.arrayBuffer()));
 const reportDelay = () => status('Linux is still confirming ' + destination + '. Wait for the result or stop this Linux session to cancel.');
 try {
  await vm.create_file(exchange + '.request', encoder.encode(file.name));
 } catch {
  // The request may already be visible to the guest. Keep this transfer owned.
  reportDelay();
 }
 const deadline = Date.now() + 60000;
 let delayReported = false;
 const decoder = new TextDecoder();
 while (true) {
  let result;
  try {
   result = JSON.parse(decoder.decode(await vm.read_file(exchange + '.result')));
  } catch {
   // The worker has not published a complete result yet.
  }
  if (result?.id === id) {
   if (result.status === 'ok') return;
   if (result.status === 'failed') {
    throw Error('Could not upload ' + destination + '. Check the destination in Linux.');
   }
  }
  if (!delayReported && Date.now() >= deadline) {
   reportDelay();
   delayReported = true;
  }
  await new Promise(resolve => setTimeout(resolve, 200));
 }
}
function pagerState(active){
 clearTimeout(pagerReadyTimer);pager=active;pagerReady=false;pagerClosing=false;findBusy=false;pagerSession++;document.body.classList.toggle('manual-active',active);$('pager-tools').hidden=!active;$('manual-search-form').hidden=!active;
 $('terminal-command').disabled=!ready||active;$('send-command').disabled=!ready||active;$('interrupt').disabled=!ready;
 updateUploadControl();
 $('command-help').textContent=active?'Close manual to enter another command. Your Linux files stay open.':'Enter commands here. Use the terminal itself for interactive programs.';
 updatePagerControls();notify('pager',{active});resize();
}
function updatePagerControls(){
 document.body.dataset.pagerLayout=pager&&!pagerReady?'pending':'ready';
 $('quit-pager').disabled=!pager||pagerClosing;for(const id of ['page-up','page-down'])$(id).disabled=!pagerReady||pagerClosing||findBusy;
 $('manual-search-form').querySelector('button').disabled=!pagerReady||pagerClosing||findBusy;
 $('manual-search-form').querySelector('button').textContent=findBusy?'Finding…':'Find';
 $('pager-help').textContent='Swipe inside the manual, or use the page buttons. Close manual returns to the command prompt.';
}
// BusyBox less positions its prompt on the last screen row after it is ready.
// Observe that cursor command without changing xterm's normal rendering.
term.parser.registerCsiHandler({final:'H'},params=>{if(pager&&!pagerReady&&params[0]>=Math.max(3,term.rows-2)){clearTimeout(pagerReadyTimer);const session=pagerSession;pagerReadyTimer=setTimeout(()=>{if(pager&&session===pagerSession){pagerReady=true;updatePagerControls();}},350);}return false;});
term.parser.registerOscHandler(777,data=>{if(data==='foundry-man;open'||data==='foundry-man;closed'){pagerState(data.endsWith(';open'));return true;}return false;});
function resize(){clearTimeout(resizeTimer);resizeTimer=setTimeout(async()=>{fit.fit();if(!ready||!vm)return;const size=Math.min(120,Math.max(6,term.rows))+' '+Math.min(240,Math.max(18,term.cols));if(size===dimensions)return;if(pager){clearTimeout(pagerReadyTimer);pagerReady=false;updatePagerControls();}try{await vm.create_file('tty-size-'+(++resizeSerial),encoder.encode(size));dimensions=size;}catch(_){dimensions='';}},100);}
new ResizeObserver(resize).observe($('terminal'));resize();
const sendKey=key=>{if(ready&&vm)vm.serial0_send(key);};
$('quit-pager').onclick=async()=>{if(!pager||pagerClosing)return;pagerClosing=true;findBusy=false;pagerSession++;updatePagerControls();try{await vm.create_file('man-quit-'+(++counter),encoder.encode('close'));}catch(_){pagerClosing=false;sendKey('q');updatePagerControls();}};
$('page-up').onclick=()=>{if(pager)sendKey('b');else term.scrollPages(-1);};
$('page-down').onclick=()=>{if(pager)sendKey(' ');else term.scrollPages(1);};
$('manual-search-form').onsubmit=async event=>{
 event.preventDefault();const query=$('pager-query').value.replace(/[\x00-\x1f\x7f]/g,'').trim();if(!pager||!pagerReady||findBusy||!query)return;
 const session=pagerSession;findBusy=true;updatePagerControls();sendKey('/');
 await new Promise(resolve=>setTimeout(resolve,100));
 for(const char of query){if(!pager||pagerSession!==session)return;sendKey(char);await new Promise(resolve=>setTimeout(resolve,25));}
 if(pager&&pagerSession===session){sendKey('\r');findBusy=false;updatePagerControls();}
};
$('command-form').onsubmit=event=>{event.preventDefault();const command=$('terminal-command').value.replace(/[\r\n\x00]/g,'').trim();if(!ready||pager||!command)return;sendKey(command+'\n');$('terminal-command').value='';};
$('interrupt').onclick=()=>sendKey('\x03');
addEventListener('keydown',event=>{if(event.key==='Escape'){notify('exit-expanded');}if(event.key==='Tab'&&focusView){const controls=[...document.querySelectorAll('button,input,summary,textarea')].filter(el=>!el.disabled&&el.getClientRects().length);if(event.shiftKey&&event.target===controls[0]||!event.shiftKey&&event.target===controls.at(-1)){event.preventDefault();notify('focus-exit');}}});
let touchY;
$('terminal').addEventListener('pointerdown',event=>{if(pager&&pagerReady&&event.pointerType==='touch'){touchY=event.clientY;$('terminal').setPointerCapture(event.pointerId);}});
$('terminal').addEventListener('pointermove',event=>{if(!pager||!pagerReady||touchY===undefined||event.pointerType!=='touch')return;const delta=touchY-event.clientY;if(Math.abs(delta)>=24){sendKey((delta>0?'j':'k').repeat(Math.min(5,Math.floor(Math.abs(delta)/24))));touchY=event.clientY;event.preventDefault();}});
for(const type of ['pointerup','pointercancel'])$('terminal').addEventListener(type,()=>touchY=undefined);
$('terminal').addEventListener('wheel',event=>{if(pager&&pagerReady){event.preventDefault();sendKey((event.deltaY>0?'j':'k').repeat(3));}},{passive:false});
async function boot(){
 try{
  status('Loading Linux files…');const r=await fetch('./runtime/parts.json');if(!r.ok)throw Error('Linux manifest is missing');const manifest=await r.json(),image=new Uint8Array(manifest.bytes);let loaded=0;
  for(let i=0;i<manifest.parts.length;i+=3)await Promise.all(manifest.parts.slice(i,i+3).map(async(name,j)=>{const r=await fetch('./runtime/'+name);if(!r.ok)throw Error('Linux file could not load: '+name);const b=new Uint8Array(await r.arrayBuffer());image.set(b,(i+j)*16777216);loaded+=b.length;status('Loading Linux files · '+Math.round(loaded*100/image.length)+'%')}));
  if(loaded!==image.length)throw Error('Linux image is incomplete');status('Starting Linux…');
  vm=new V86({wasm_path:'./runtime/v86.wasm',bios:{url:'./runtime/seabios.bin'},vga_bios:{url:'./runtime/vgabios.bin'},bzimage:{url:'./runtime/vmlinuz-virt'},initrd:{buffer:image.buffer},cmdline:'console=ttyS0,115200 rdinit=/init rootfstype=ramfs nokaslr panic=1 quiet',memory_size:manifest.memory_mib*1048576,filesystem:{},autostart:true,disable_keyboard:true,disable_mouse:true});
  // The pinned v86 runtime emits these from actual virtio-9p create/write
  // handlers. Record names/timestamps only; never infer a program result.
  for(const kind of ['9p-create','9p-write-end'])vm.add_listener(kind,detail=>{
   if(!Array.isArray(detail)||typeof detail[0]!=='string'||!/^foundry-native-example-(?:v4\.ready|[a-f0-9]{32}\.probe)$/.test(detail[0]))return;
   nativeShareEvents.push({kind,name:detail[0],detail:typeof detail[1]==='number'?detail[1]:null,hostAt:Date.now()});
   if(nativeShareEvents.length>128)nativeShareEvents.shift();
   if(kind==='9p-write-end'&&typeof detail[1]==='number'&&detail[1]>0){nativeProbeWriteObserver?.(detail[0]);nativeMarkerWriteObserver?.(detail[0]);}
  });
  let recent='';vm.add_listener('serial0-output-byte',byte=>{
   term.write(Uint8Array.of(byte));transcript=(transcript+String.fromCharCode(byte)).slice(-200000);const c=String.fromCharCode(byte);recent=(recent+c).slice(-500);
   if(!ready&&recent.includes('LAB_READY')&&recent.includes('foundry:~# ')){ready=true;bootDiagnostics.shellReadyAt=Date.now();beginNativeStartup();status('Linux is ready.');notify('ready');pagerState(false);resize();if(!lessonBoot)term.focus()}
   if(recent.includes('LAB_EXCHANGE_FAILED'))status('Linux could not prepare its file share. Reload this terminal to retry.');
   if(byte===10){handleSerialLine(serialLine.trim());serialLine='';}else if(byte!==13)serialLine=(serialLine+c).slice(-500);
  });
  term.onData(data=>vm.serial0_send(data));
 }catch(error){bootDiagnostics.error=String(error?.message??error).slice(0,200);status('Could not start Linux. '+error.message+' Your browser drafts are kept.');$('retry').hidden=false;if(document.hasFocus()&&document.activeElement===document.body)$('retry').focus();notify('error',{message:error.message})}
}
$('retry').onclick=()=>location.reload();
$('upload').onchange = async event => {
 const input = event.target;
 const files = [...input.files];
 input.value = '';
 if (!ready || pager || uploading || !files.length) return;
 uploading = true;
 updateUploadControl();
 status('Uploading files to Linux…');
 const confirmed = [];
 try {
  for (const file of files) {
   if (file.size > 32*1024*1024) throw Error('Choose a file no larger than 32 MB.');
   if (!/^[A-Za-z0-9_. ()-]{1,255}$/.test(file.name) || ['.', '..'].includes(file.name)) {
    throw Error('Use a filename containing letters, numbers, spaces, dots, hyphens or underscores.');
   }
  }
  for (const file of files) {
   await copyUpload(file);
   confirmed.push(file.name);
  }
  status(confirmed.length === 1 ? 'File uploaded to /root.' : 'Uploaded to /root: ' + confirmed.join(', ') + '.');
 } catch (error) {
  status((confirmed.length ? 'Uploaded to /root: ' + confirmed.join(', ') + '. ' : '') + error.message);
 } finally {
  uploading = false;
  updateUploadControl();
 }
};
// Native worked examples use the same v86 file exchange, never a serial command.
const nativeExamples=new Map([
 ['files-bytes-1','main.c'],['typed-transactions-2','main.c'],['reliability-1','main.c'],
 ['os-mapping-1','main.c'],['os-mapping-2','main.c'],
 ['threads-1','main.c'],['threads-2','main.c'],['threads-3','main.c'],
 ['coordination-1','main.c'],['coordination-2','queue.h'],['coordination-3','main.c'],
 ['persistence-3','main.c'],['persistence-4','main.c'],['persistence-6','main.c'],['recovery-4','main.c'],
 ['concurrent-storage-1','main.c'],['concurrent-storage-2',['main.c','queue.h']],['concurrent-storage-3','main.c'],['concurrent-storage-4','main.c'],['maintenance-2','main.c'],
 // NE3
 ['ship-5','main.c'],['ship-6','main.c'],['ship-7','main.c'],['c-guarantees-8','main.c'],['c-guarantees-9','main.c'],['c-guarantees-10','main.c'],['portable-c-1','main.c'],['portable-c-4','main.c'],['portable-c-9','main.c'],['hardening-tinydb-2','main.c'],
 // NE4
 ['os-processes-1','main.c'],['os-processes-2','main.c'],['os-fd-io-1','main.c'],['os-fd-io-2','main.c'],['os-readiness-1','main.c'],['os-readiness-2','main.c'],['os-readiness-3','main.c'],['os-ipc-2','main.c'],['os-ipc-3','main.c'],['os-loopback-1','main.c'],['os-loopback-2','main.c'],['os-loopback-3','main.c'],
 // NE5
 ['atomics-1','main.c'],['atomics-2','main.c'],['atomics-3','main.c'],['atomics-4','main.c'],['multi-client-1','main.c'],['multi-client-3','queue.h'],['isolation-1','main.c'],
 // NE6
 ['typed-transactions-1','main.c'],['typed-transactions-3','main.c'],['bounded-coordinator-1','main.c'],['bounded-coordinator-2','main.c'],['bounded-coordinator-3','main.c'],['snapshot-workers-1','main.c'],['snapshot-workers-2','main.c'],
 // NE7
 ['service-frames-1','main.c'],['service-frames-2','main.c'],['service-frames-3','main.c'],['local-db-service-1','main.c'],['local-db-service-2','main.c'],['local-db-service-3','main.c'],['local-db-service-4','main.c']
]);
// Connect exactly the active readiness observer to the already registered
// pinned v86 9p listener. Do not accumulate listeners across learner runs.
function observeNativeProbeWrites(listener){
 nativeProbeWriteObserver=listener;
 return ()=>{if(nativeProbeWriteObserver===listener)nativeProbeWriteObserver=null;};
}
function beginNativeStartup(){
 // Start exactly once, at real independent shell readiness. This does not
 // withhold terminal, archive or ordinary shell controls.
 if(nativeStartupPromise)return;
 const launched=/(?:^|[\r\n])FOUNDRY_NATIVE_WORKER_LAUNCH_V4(?:[\r\n]|$)/.test(transcript);
 nativeStartup={kind:'native-startup',launched,available:false,reason:launched?'initializing':'no-worker-launch',hostStartedAt:bootDiagnostics.shellReadyAt,deadline:bootDiagnostics.shellReadyAt+nativeStartupLimit};
 nativeStartupPromise=waitNativeStartup({vm,launched,active:()=>activeSession,observeMarkerWrites:listener=>{
  nativeMarkerWriteObserver=listener;
  return ()=>{if(nativeMarkerWriteObserver===listener)nativeMarkerWriteObserver=null;};
 }}).then(record=>nativeStartup=record);
}
async function runNativeExample(d){
 if(nativeRequest)throw Error('A worked example is already running. Wait for its result.');
 if(nativeUnconfirmedProbes>=8)throw Error('Eight private worker handshakes in this guest remain unconfirmed. Save your Linux work and restart this guest before retrying.');
 const allowed=nativeExamples.get(d.example),selected=Array.isArray(allowed)?allowed.includes(d.file):allowed===d.file;
 const action=d.action===undefined?'run':d.action,compiler=d.compiler===undefined?'gcc':d.compiler,isVerify=action==='verify-checkpoint';
 const validSource=value=>typeof value==='string'&&encoder.encode(value).byteLength<=1048576;
 const validDrafts=(d.drafts===undefined&&!(d.example==='concurrent-storage-2'&&d.mode==='current'))||(d.example==='concurrent-storage-2'&&d.mode==='current'&&d.drafts&&Object.keys(d.drafts).sort().join(',')==='main.c,queue.h'&&d.drafts[d.file]===d.source&&Object.values(d.drafts).every(validSource));
 if(!allowed||!selected||!/^([a-f0-9]{32})$/.test(d.id)||!['gcc',...(d.example==='concurrent-storage-1'?['clang']:[])].includes(compiler)||
    (isVerify?(d.example!=='maintenance-2'||d.file!=='main.c'||d.mode!=='verify'||d.source!==null||!/^([a-f0-9]{32})$/.test(d.receiptId)||!Number.isInteger(d.expectedValue)||d.expectedValue<0||d.expectedValue>0xffffffff||![0,7].includes(d.expectedWalBytes)||!Array.isArray(d.files)||d.files.length!==2||d.files.some(f=>!f||typeof f.base64!=='string'||f.base64.length>87384)):
     action!=='run'||!['starter','current'].includes(d.mode)||(d.mode==='starter'?d.source!==null:!validSource(d.source))||!validDrafts))throw Error('Invalid worked-example request.');
 const request={id:d.id,example:d.example,file:d.file,mode:d.mode,source:d.source,action,compiler};
 if(d.drafts!==undefined&&!isVerify)request.drafts=d.drafts;
 if(isVerify)Object.assign(request,{receiptId:d.receiptId,expectedValue:d.expectedValue,expectedWalBytes:d.expectedWalBytes,files:d.files});
 nativeRequest=d.id;nativeAbandoned=false;nativeCancelled=false;nativeAccepted=false;nativeDecision=null;nativeCanCancel=/^local-db-service-[1-4]$/.test(request.example)&&request.file==='main.c'&&action==='run'&&compiler==='gcc';
 let result,confirmed=false,probeStarted=false;
 try{
  if(nativeStartup?.reason==='initializing')notify('native-progress',{id:d.id,stage:'initializing-worker'});
  result=await runNativeAfterStartup({startup:nativeStartupPromise,beforeProbe:()=>{probeStarted=true;},vm,request,active:()=>activeSession,aborted:()=>nativeAbandoned,cancelled:()=>nativeCancelled,decideResult:nativeCanCancel?result=>new Promise(resolve=>{
   if(!activeSession||nativeRequest!==d.id||nativeAbandoned||nativeCancelled){resolve('reject');return;}
   nativeDecision={id:d.id,resolve};notify('native-candidate',{id:d.id,result});
  }):null,observeProbeWrites:observeNativeProbeWrites,progress:stage=>notify('native-progress',{id:d.id,stage}),diagnostic:record=>{confirmed=record.available;nativeDiagnostics.push({example:d.example,mode:d.mode,...record});if(nativeDiagnostics.length>32)nativeDiagnostics.shift();}});
 }catch(error){
  // A matching explicit cancellation before any source request is a local
  // lifecycle outcome, never a claimed worker program result.
  if(nativeCancelled&&error.message==='Private run cancelled before source submission. Your guest and draft are kept.')result={id:d.id,status:'cancelled',message:error.message};
  else throw error;
 }finally{if(probeStarted)nativeUnconfirmedProbes=confirmed?0:nativeUnconfirmedProbes+1;nativeDecision=null;nativeRequest=null;nativeCanCancel=false;nativeAccepted=false;}
 notify('native-result',{id:d.id,result});
}
addEventListener('message',async event=>{if(event.origin!==location.origin||event.source!==parent||event.data?.channel!=='foundry-linux')return;const d=event.data;if(d.type==='focus-last'){const controls=[...document.querySelectorAll('button,input,summary,textarea')].filter(el=>!el.disabled&&el.getClientRects().length);controls.at(-1)?.focus();return;}if(d.type==='expanded'){focusView=d.active;resize();return;}if(d.type==='native-abandon'){if(nativeRequest===d.id){nativeAbandoned=true;nativeDecision?.resolve('reject');nativeDecision=null;}return;}if(d.type==='native-cancel'){if(nativeRequest===d.id&&nativeCanCancel&&!nativeAccepted){nativeCancelled=true;nativeDecision?.resolve('reject');nativeDecision=null;}return;}if(d.type==='native-decision'){if(nativeRequest===d.id&&nativeDecision?.id===d.id&&nativeCanCancel&&['accept','observe','reject'].includes(d.decision)){const decide=nativeDecision;nativeDecision=null;const decision=nativeAbandoned||nativeCancelled?'reject':d.decision;nativeAccepted=decision==='accept';decide.resolve(decision);}return;}try{if(!ready)throw Error('Wait until Linux is ready.');if(pager&&['apply','command'].includes(d.type))throw Error('Close the manual before running another command.');if(d.type==='native-run'){await runNativeExample(d);}else if(d.type==='apply'){if(typeof d.path!=='string'||!/^\/root\/work\/[A-Za-z0-9_./-]+$/.test(d.path)||d.path.split('/').includes('..')||typeof d.source!=='string'||d.source.length>1048576||typeof d.command!=='string'||d.command.length>8000)throw Error('Invalid editor transfer');const name='editor-'+(++counter);await vm.create_file(name,encoder.encode(d.source));vm.serial0_send('cp '+quote('/exchange/'+name)+' '+quote(d.path)+' && '+d.command+'\n');status('Editor source sent to Linux. Inspect the terminal output.');notify('submitted',{id:d.id,path:d.path})}else if(d.type==='key'&&['q','b',' ','j','k','\x03'].includes(d.key))sendKey(d.key);else if(d.type==='command'&&typeof d.command==='string'&&d.command.length<=8000){if(pager)throw Error('Close the manual before running another command.');vm.serial0_send(d.command+'\n');}}catch(error){notify('error',{id:d.id,message:error.message});status(error.message)}});
boot();
