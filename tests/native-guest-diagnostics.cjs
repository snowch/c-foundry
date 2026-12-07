// Read-only test instrumentation, invoked only after a real guest assertion
// fails. Never retries learner runs, starts a replacement guest or changes
// source files, and never substitutes a diagnostic for measured output.
const {expect}=require('playwright/test'),assert=require('node:assert/strict');
function attach(page){
 const events=[];
 const add=entry=>{events.push(entry);if(events.length>40)events.shift();};
 const at=()=>Date.now();
 page.on('pageerror',error=>add({kind:'pageerror',at:at(),message:String(error.message).slice(0,300)}));
 page.on('requestfailed',request=>add({kind:'requestfailed',at:at(),url:request.url().split('?')[0],message:request.failure()?.errorText||''}));
 page.on('console',message=>{if(message.type()==='error'||message.type()==='warning')add({kind:'console-'+message.type(),at:at(),message:message.text().slice(0,300)});});
 return events;
}
async function snapshot(frame){
 try{return await frame.evaluate(()=>({
  url:location.href,terminalStatus:document.querySelector('#status')?.textContent,
  commandReady:document.querySelector('#terminal-command')?.disabled===false,
  diagnostics:globalThis.foundryLinux?.getNativeDiagnostics?.()??null,
  transcript:(globalThis.foundryLinux?.getTranscript?.()||'').slice(-16000)
 }));}catch(error){return {unavailable:String(error.message).slice(0,300)};}
}
async function capture(page,phase,events){
 const outer=await page.evaluate(()=>({
  hash:location.hash,lessonStatus:document.querySelector('[data-native-status]')?.textContent,
  guestStatus:document.querySelector('#linux-session-status')?.textContent,
  iframe:document.querySelector('#linux-terminal iframe')?.src??null,
  result:[...document.querySelectorAll('[data-native-result]')].map(node=>node.textContent.slice(0,800))
 })).catch(error=>({outerUnavailable:String(error.message).slice(0,300)}));
 const handle=await page.locator('#linux-terminal iframe').elementHandle({timeout:2000}).catch(()=>null);
 const frame=handle&&await handle.contentFrame();
 console.error('NATIVE_GUEST_FAILURE_DIAGNOSTIC_BEFORE '+JSON.stringify({phase,hostCapturedAt:Date.now(),outer,events,guest:frame?await snapshot(frame):{unavailable:'No retained frame was available'}}));
 if(!frame)return;
 const before=await snapshot(frame);
 if(!before.commandReady){
  console.error('NATIVE_GUEST_FAILURE_DIAGNOSTIC_PRIVATE_CHECK_SKIPPED '+JSON.stringify({reason:'Existing guest shell not ready; no new guest started',phase}));
  return;
 }
 // Expose this same retained terminal only after the learner flow failed.
 // All commands are bounded read-only observations of actual worker state.
 await page.evaluate(()=>{location.hash='#/linux';});
 await expect(page.locator('#linux-view')).toBeVisible({timeout:10000});
 const retained=await page.locator('#linux-terminal iframe').elementHandle({timeout:5000});
 if(await retained.contentFrame()!==frame)throw Error('Existing guest frame changed; independent diagnostic stopped');
 const begin='__NATIVE_FAILURE_DIAGNOSTIC_BEGIN__',end='__NATIVE_FAILURE_DIAGNOSTIC_END__';
 const lines=[
  "printf '\\n"+begin+"\\n'",
  'echo WORKER_FILE; ls -l /usr/local/lib/foundry/native_example_worker.py',
  'echo PROCESS_LIST; ps | head -60',
  'echo GUEST_UPTIME; cat /proc/uptime',
  'echo WORKER_LIFECYCLE; cat /tmp/native-example-worker.lifecycle',
  'echo WORKER_PROCESS_STATUS; if read -r worker_pid </tmp/native-example-worker.pid; then if test -d "/proc/$worker_pid"; then grep -E "^(Name|State|Pid|PPid|Threads|VmRSS):" "/proc/$worker_pid/status"; cat "/proc/$worker_pid/stat"; cat "/proc/$worker_pid/wchan"; echo; fi; fi',
  'echo READY_MARKERS; ls -l /exchange/foundry-native-example-v*.ready',
  'echo PROBE_FILES; ls -l /exchange/foundry-native-example-*.probe',
  'for marker in /exchange/foundry-native-example-v*.ready; do if test -f "$marker"; then echo "$marker"; stat -c "%y %s" "$marker"; od -An -tx1 "$marker"; fi; done',
  'echo WORKER_IMPORT_TIMING; grep "^import time:" /tmp/native-example-worker.log | tail -32',
  'echo WORKER_PHASES; grep "^Native worked-example worker" /tmp/native-example-worker.log',
  'echo WORKER_BUILD_CAPACITY; grep "^Native worked-example build capacity " /tmp/native-example-worker.log | tail -4',
  'echo WORKER_LOG_TAIL; tail -c 2048 /tmp/native-example-worker.log',
  'echo WORKER_EXIT; cat /tmp/native-example-worker.exit',
  "printf '\\n"+end+"\\n'"
 ];
 await frame.locator('#terminal-command').fill(lines.join('; '));
 await frame.locator('#send-command').click();
 let completed=true;
 try{await frame.waitForFunction(marker=>globalThis.foundryLinux?.getTranscript?.().includes('\n'+marker+'\r\n'),end,{timeout:30000});}
 catch(_){completed=false;}
 console.error('NATIVE_GUEST_FAILURE_DIAGNOSTIC_AFTER '+JSON.stringify({phase,hostCapturedAt:Date.now(),completed,guest:await snapshot(frame)}));
}
async function readiness(page,phase){
 const handle=await page.locator('#linux-terminal iframe').elementHandle({timeout:5000});
 const frame=await handle.contentFrame();
 if(!frame)throw Error('Actual ready guest frame unavailable');
 const actual=await snapshot(frame);
 console.log('NATIVE_GUEST_READY_RECEIPT '+JSON.stringify({phase,guest:actual}));
 if(!actual.diagnostics?.ready||!Number.isFinite(actual.diagnostics.boot?.shellReadyAt)||
   !actual.diagnostics.startup?.available||actual.diagnostics.startup.reason!=='worker-marker-observed'||
   actual.diagnostics.startup.elapsedMs>=60000||actual.diagnostics.startup.lastMarker!=='4'||
   !actual.diagnostics.startup.observations.some(record=>record.marker==='expected')||
   !actual.diagnostics.requests.every(record=>record.hostStartedAt>=actual.diagnostics.startup.hostFinishedAt)||
   !actual.diagnostics.requests.some(record=>record.kind==='native-readiness'&&record.available&&record.reason==='matching-worker-receipt-observed'&&record.probeReceipt?.version==='4'&&record.probeReceipt?.marker==='4'&&record.probeReceipt?.startup?.moduleImports?.map(entry=>entry.module).join(',')==='json,base64,hashlib,sys,os,selectors,signal,stat,re,shutil,subprocess,tempfile,pathlib')||
   !actual.transcript.includes('LAB_READY')||!actual.transcript.includes('FOUNDRY_NATIVE_WORKER_LAUNCH_V4'))
  throw Error('Actual guest readiness receipt is incomplete; do not qualify this run without startup evidence.');
 return actual;
}
async function completedOutput(card,expected){
 // The run button has become enabled: no further result must arrive for
 // this completed request. Inspect immediately, not a 480s output poll.
 const actual=await card.textContent({timeout:5000});
 assert.ok(actual.includes(expected),'Expected actual completed program result '+JSON.stringify(expected)+'; received '+JSON.stringify(actual));
}
module.exports={attach,capture,readiness,completedOutput};
