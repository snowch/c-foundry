import {checkCount} from './contract.mjs';
import {computeVector, Unavailable} from './gpu.mjs';

const el = id => document.getElementById(id);
const show = (id, text) => { el(id).textContent = text; };
const hostEditor = el('host'), shaderEditor = el('shader'), countInput = el('count');
const controls = ['reference-run','gpu-run','restore'];
const storageKey = 'c-foundry-phase0-prototype:source:v1';
let starterHost, starterShader, reference, current, completed, initialized = false;

async function source(name) {
  const response = await fetch(name);
  if (!response.ok) throw Error(`Cannot load ${name} (HTTP ${response.status}).`);
  return response.text();
}
function saveDraft() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({host:hostEditor.value, shader:shaderEditor.value,
      count:countInput.value}));
    show('storage', 'Prototype source draft saved in this browser.');
  } catch {
    show('storage', 'Prototype source draft could not be saved.');
  }
}
function ui() {
  for (const id of controls) el(id).disabled = !initialized || Boolean(current);
  el('stop').disabled = !current;
  hostEditor.readOnly = shaderEditor.readOnly = Boolean(current);
  countInput.disabled = Boolean(current);
}
show('availability', `Secure context: ${isSecureContext ? 'yes' : 'no'}; navigator.gpu: ${navigator.gpu ? 'present' : 'absent'}. Adapter/device not yet checked.`);
try {
  [starterHost, starterShader, reference] = await Promise.all(['host.c','kernel.wgsl','reference.c'].map(source));
  hostEditor.value = starterHost;
  shaderEditor.value = starterShader;
  show('reference', reference);
  try {
    const draft = JSON.parse(localStorage.getItem(storageKey));
    if (typeof draft?.host === 'string' && typeof draft.shader === 'string') {
      hostEditor.value = draft.host;
      shaderEditor.value = draft.shader;
      countInput.value = draft.count ?? '9';
    }
  } catch { show('storage', 'Stored draft unavailable.'); }
  initialized = true;
  show('status', 'Ready. No compiler or GPU workload started.');
} catch (error) {
  show('status', error.message);
}
ui();
for (const editor of [hostEditor,shaderEditor,countInput]) editor.addEventListener('input',saveDraft);

function exchange(worker, request, signal, timeout) {
  return new Promise((resolve,reject) => {
    let timer;
    const clear = () => {
      clearTimeout(timer);
      worker.removeEventListener('message', message);
      worker.removeEventListener('error', error);
      worker.removeEventListener('messageerror', malformed);
      signal.removeEventListener('abort', stop);
    };
    const finish = (fn, value) => { clear(); fn(value); };
    const message = e => finish(resolve,e.data);
    const error = e => finish(reject,Error(e.message || 'Worker failed.'));
    const malformed = () => finish(reject,Error('Worker response could not be decoded.'));
    const stop = () => finish(reject,signal.reason);
    if (signal.aborted) return stop();
    worker.addEventListener('message',message);
    worker.addEventListener('error',error);
    worker.addEventListener('messageerror',malformed);
    signal.addEventListener('abort',stop,{once:true});
    timer = setTimeout(() => finish(reject,Error('C worker deadline exceeded.')),timeout);
    try { worker.postMessage(request); } catch (error) { finish(reject,error); }
  });
}
function vector(values) { return Array.from(values).join(', ') || '(empty)'; }
function markPrevious() {
  if (completed) show('result-title', 'Last completed result (earlier attempt)');
}
function stop() {
  if (!current) return;
  const job = current;
  current = null;
  job.controller.abort(Error('Stopped; pending or stale results discarded.'));
  job.worker?.terminate();
  show('status', 'Stopped; pending results discarded. Submitted GPU work may still finish.');
  ui();
}
el('stop').addEventListener('click',stop);
window.addEventListener('pagehide',stop);
el('restore').addEventListener('click',() => {
  hostEditor.value = starterHost;
  shaderEditor.value = starterShader;
  countInput.value = '9';
  saveDraft();
});

async function run(gpu) {
  if (!initialized || current) return;
  let count;
  try {
    if (!countInput.value.trim()) throw Error('Enter an integer vector length.');
    count = checkCount(countInput.valueAsNumber);
  } catch (error) {
    show('status',error.message);
    return;
  }
  const job = {controller:new AbortController()};
  current = job;
  const live = () => current === job && !job.controller.signal.aborted;
  const signal = job.controller.signal;
  const host = hostEditor.value, shader = shaderEditor.value;
  markPrevious();
  show('compiler-diagnostics','');
  show('planned','');
  show('capabilities','');
  show('shader-diagnostics','');
  ui();
  try {
    show('status','Compiling edited C host and independent reference locally…');
    job.worker = new Worker('compiler-worker.js');
    const plan = await exchange(job.worker, {type:'build',count,host,reference},signal,120000);
    if (!live()) return;
    show('compiler-diagnostics', [
      plan.toolchain, plan.commands?.join('\n'),
      plan.diagnostics || (plan.type === 'planned' ? 'C compiler/linker reported no messages.' : '')
    ].filter(Boolean).join('\n\n'));
    if (plan.type !== 'planned') throw Error(plan.message || 'Unexpected compiler response.');
    show('planned',`a = ${vector(plan.a)}\nb = ${vector(plan.b)}\nC reference = ${vector(plan.expected)}`);
    if (!gpu) {
      show('status','C reference compiled and ran. No GPU work requested.');
      show('result-title','Last completed result — C reference only');
      show('result',`C reference = ${vector(plan.expected)}\nGPU output: not requested.`);
      completed = true;
      return;
    }

    show('status','Checking WebGPU capability and submitting if available…');
    const result = await computeVector(plan,shader,starterShader,signal,update => {
      if (!live()) return;
      if (update.capability) show('capabilities',JSON.stringify({capability:update.capability,adapter:update.adapter ?? null},null,2));
      if (update.shaderDiagnostics) show('shader-diagnostics',update.shaderDiagnostics);
    });
    if (!live()) return;
    const checked = await exchange(job.worker,{type:'readback',values:result.values},signal,5000);
    if (!live()) return;
    if (checked.type !== 'checked') throw Error(checked.message || 'Unexpected C comparison response.');
    // Don't report only a C return code; independently compare all displayed values
    // to the independent scalar C array too.
    const index = result.values.findIndex((value,i) => value !== plan.expected[i]);
    if (checked.mismatch !== index + 1) throw Error('C readback comparison disagrees with displayed C reference.');
    const comparison = index < 0 ? 'All values match C reference.' : `First mismatch at index ${index}.`;
    show('status',comparison);
    show('result-title','Last completed result — ' + result.backend);
    show('result',`${count ? 'GPU' : 'Host'} output = ${vector(result.values)}\nC reference = ${vector(plan.expected)}\n${comparison}`);
    completed = true;
  } catch (error) {
    if (live()) show('status',(error instanceof Unavailable ? 'Unsupported: ' : 'Attempt failed: ') + error.message);
  } finally {
    job.worker?.terminate();
    if (current === job) { current = null; ui(); }
  }
}
el('reference-run').addEventListener('click',() => run(false));
el('gpu-run').addEventListener('click',() => run(true));

el('offline').addEventListener('click',async () => {
  const button = el('offline');
  button.disabled = true;
  try {
    if (!('serviceWorker' in navigator)) throw Error('Service workers unavailable.');
    show('offline-status','Preparing and checking prototype files…');
    await navigator.serviceWorker.register('offline.js');
    const registration = await navigator.serviceWorker.ready;
    const channel = new MessageChannel();
    const result = await new Promise((resolve,reject) => {
      const deadline = setTimeout(() => { channel.port1.close(); reject(Error('Offline preparation timed out.')); },120000);
      channel.port1.onmessage = event => { clearTimeout(deadline); channel.port1.close(); resolve(event.data); };
      registration.active.postMessage({type:'prepare'},[channel.port2]);
    });
    if (!result.ok) throw Error(result.message);
    show('offline-status',`Saved and SHA-256 checked ${result.entries} exact files (${result.bytes} bytes). Test a fresh offline tab.`);
  } catch (error) {
    show('offline-status','Offline copy not confirmed: ' + error.message);
  } finally { button.disabled = false; }
});
